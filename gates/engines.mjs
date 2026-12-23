// The engines a test262 gate can be pointed at. Each takes runs and returns a Map from run id to result.
// 'product' is the only one whose result means anything about Svelte TLA. The others test the gate.
import { fork, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const binary = process.env.SVELTE_TLA_ENGINE ?? join(root, 'engine/engine');

const same = (answer) => async (suite, runs) => new Map(runs.map((r) => [r.id, answer]));

/** Svelte TLA's own engine. It reads one JSON object per line and answers with "id<TAB>result" lines. */
async function product(suite, runs) {
	if (!existsSync(binary)) throw new Error(`the engine is not built: ${binary}`);
	const input = runs.map((r) => JSON.stringify({ ...r, suite })).join('\n') + '\n';
	const child = spawnSync(binary, ['test262'], { input, encoding: 'utf8', maxBuffer: 1 << 30 });
	if (child.status !== 0) throw new Error(`the engine stopped with ${child.status ?? child.signal}: ${(child.stdout + child.stderr).trim().split('\n').at(-1)}`);
	return new Map(child.stdout.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return [l.slice(0, i), l.slice(i + 1)]; }));
}

/** Node's V8. A test that crashes or hangs its process is tried once more alone, and the rest carry on without it. */
async function v8(suite, runs, options) {
	const results = new Map(), size = 200, queue = [], quiet = 25000;
	for (let i = 0; i < runs.length; i += size) queue.push(runs.slice(i, i + size));
	const share = (tests) => new Promise((done) => {
		const child = fork(join(import.meta.dirname, 'test262/worker.mjs'), { execArgv: ['--experimental-vm-modules', '--no-warnings', '--allow-natives-syntax', '--expose-gc', '--max-old-space-size=600'], env: { ...process.env, TZ: 'America/Los_Angeles' }, stdio: ['ignore', 'ignore', process.env.SLOW ? 'inherit' : 'ignore', 'ipc'] });
		let limit;
		const wait = () => { clearTimeout(limit); limit = setTimeout(() => child.kill('SIGKILL'), quiet); };
		child.on('message', (m) => { wait(); if (m === 'ready') child.send({ suite, tests, options }); else results.set(...m); });
		child.on('close', () => { clearTimeout(limit); done(); });
		wait();
	});
	const worker = async () => {
		for (let tests; (tests = queue.shift()); ) {
			await share(tests);
			const left = tests.filter((t) => !results.has(t.id));
			if (!left.length) continue;
			if (tests.length > 1) await share([left[0]]);
			if (!results.has(left[0].id)) results.set(left[0].id, 'fail: the engine stopped or hung');
			if (left.length > 1) queue.unshift(left.slice(1));
		}
	};
	await Promise.all(Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, worker));
	return results;
}

export const engines = { product, v8, 'always-pass': same('pass'), 'always-fail': same('fail: no'), 'always-refuse': same('refused: eval') };
