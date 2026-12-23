// The engines a test262 gate can be pointed at. Each is given jobs and returns answers. See test262/judge.mjs.
// 'product' is the only one whose result means anything about Svelte TLA. The others test the gate.
import { fork, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const binary = process.env.SVELTE_TLA_ENGINE ?? join(root, 'engine/engine');

/** Svelte TLA's own engine. It reads one job per line and writes one answer per line. */
export function product(command, jobs) {
	if (!existsSync(binary)) throw new Error(`the engine is not built: ${binary}`);
	const child = spawnSync(binary, [command], { input: jobs.map((j) => JSON.stringify(j) + '\n').join(''), encoding: 'utf8', maxBuffer: 1 << 30 });
	if (child.status !== 0) throw new Error(`the engine stopped with ${child.status ?? child.signal}: ${(child.stdout + child.stderr).trim().split('\n').at(-1)}`);
	return child.stdout.split('\n').filter(Boolean).map((line) => {
		try { return JSON.parse(line); } catch { throw new Error(`the engine wrote something that is not an answer: ${line.slice(0, 80)}`); }
	});
}

/** Node's V8. A job that crashes or hangs its process is tried once more alone, and the rest carry on without it. */
export async function v8(jobs, { watching = false } = {}) {
	const answers = new Map(), size = 200, queue = [], quiet = 25000;
	for (let i = 0; i < jobs.length; i += size) queue.push(jobs.slice(i, i + size));
	const share = (jobs) => new Promise((done) => {
		const child = fork(join(import.meta.dirname, 'test262/worker.mjs'), {
			execArgv: ['--experimental-vm-modules', '--no-warnings', '--allow-natives-syntax', '--no-compilation-cache', '--max-old-space-size=600'],
			env: { ...process.env, TZ: 'America/Los_Angeles' }, stdio: ['ignore', 'ignore', process.env.SLOW ? 'inherit' : 'ignore', 'ipc']
		});
		let limit;
		const wait = () => { clearTimeout(limit); limit = setTimeout(() => child.kill('SIGKILL'), quiet); };
		child.on('message', (m) => { wait(); if (m === 'ready') child.send({ jobs, watching }); else answers.set(m.id, m); });
		child.on('close', () => { clearTimeout(limit); done(); });
		wait();
	});
	const worker = async () => {
		for (let jobs; (jobs = queue.shift()); ) {
			await share(jobs);
			const left = jobs.filter((j) => !answers.has(j.id));
			if (!left.length) continue;
			if (jobs.length > 1) await share([left[0]]);
			if (!answers.has(left[0].id)) answers.set(left[0].id, { id: left[0].id, end: 'runtime', error: 'crash', message: 'the engine stopped or hung', printed: [] });
			if (left.length > 1) queue.unshift(left.slice(1));
		}
	};
	await Promise.all(Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, worker));
	return [...answers.values()];
}

export const engines = { product: (jobs) => product('test262', jobs), v8 };
