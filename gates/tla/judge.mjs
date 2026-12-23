// Compares an engine's answers about TLA+ models with TLC's. A job is { id, module, config, libraries }: check the model in
// the file `module` as `config` says. Modules it uses are beside it, in the folders `libraries`, or standard.
// The answer is one of
//   { id, end: 'done', verdict, name, length, distinct }
//   { id, end: 'refused', error }     with the name of what is not supported
//   { id, end: 'error', message }     the model makes no sense: it does not parse, or a value has the wrong kind
// `verdict` is 'holds', 'invariant', 'step property', 'deadlock', 'temporal', 'assumption', 'postcondition', or 'possible' if
// something in the configuration's POSSIBLE never happens. `name` is the invariant, property or postcondition that fails,
// `length` the number of states up to the failure, and `distinct` how many states there are.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pins } from '../../toolchain/get.mjs';
import { candidates, libraries } from './list.mjs';
import { model } from './random.mjs';

const verdicts = ['holds', 'invariant', 'step property', 'deadlock', 'temporal', 'assumption', 'postcondition', 'possible'];

/** The models of one item, with TLC's answers. */
export function list(item, recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'models.json'), 'utf8'))) {
	if (recorded.tlc !== pins.tools.tlc.any.sha256) throw new Error('gates/tla/models.json was made with another TLC');
	return Object.entries(recorded.models).filter(([, m]) => m.item === item).map(([id, m]) => ({ id, ...m }));
}

export async function prepare(models, scratch) {
	const files = new Map(candidates().all.map((c) => [c.id, c])), libs = await libraries();
	mkdirSync(scratch, { recursive: true });
	return models.map((m, i) => {
		let at = files.get(m.id);
		if (m.id.startsWith('random/')) {
			const { name, module, config } = model(+m.id.slice(7));
			at = { module: join(scratch, `${name}.tla`), config: join(scratch, `${name}.cfg`) };
			writeFileSync(at.module, module), writeFileSync(at.config, config);
		}
		if (!at) throw new Error(`${m.id} is listed, but there is no such model`);
		return { model: m, job: { id: String(i), module: at.module, config: at.config, libraries: libs } };
	});
}

/** The answers by job. One for every job, and nothing else. */
export function read_answers(answers, jobs) {
	const asked = new Set(jobs.map((j) => j.job.id)), seen = new Map();
	for (const a of answers) {
		if (!asked.has(a?.id)) throw new Error(`the engine answered a job it was not given: ${JSON.stringify(a)?.slice(0, 80)}`);
		if (seen.has(a.id)) throw new Error(`the engine answered job ${a.id} twice`);
		const fits = a.end === 'done' ? verdicts.includes(a.verdict) && a.error === undefined : a.verdict === undefined && typeof (a.end === 'refused' ? a.error : a.end === 'error' ? a.message : null) === 'string';
		if (!fits) throw new Error(`the engine's answer to job ${a.id} does not fit together`);
		seen.set(a.id, a);
	}
	return seen;
}

/** 'pass', 'refused: NAME' or 'fail: WHY'. */
export function decide(m, a) {
	if (!a) return 'fail: no answer';
	if (a.end === 'refused') return `refused: ${a.error}`;
	const got = a.end === 'error' ? 'error' : a.verdict;
	if (got !== m.verdict) return `fail: ${got}${a.message ? ` (${a.message})` : ''}, but TLC says ${m.verdict}`.slice(0, 200);
	for (const key of ['name', 'length', 'distinct']) if (m[key] !== undefined && a[key] !== m[key]) return `fail: ${key} ${a[key]}, but TLC says ${m[key]}`;
	return 'pass';
}

export function judge(jobs, seen) {
	const bad = [], count = { pass: 0, refused: 0 };
	for (const { model: m, job } of jobs) {
		const got = decide(m, seen.get(job.id));
		if (got === 'pass') count.pass++;
		else if (got.startsWith('refused: ') && m.refuse?.includes(got.slice(9))) count.refused++;
		else bad.push([m.id, got]);
	}
	return { bad, count };
}
