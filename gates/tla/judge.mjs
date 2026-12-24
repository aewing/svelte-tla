// Compares an engine's answers about TLA+ models with TLC's. A job is { id, module, config, libraries }: check the model in
// the file `module` as `config` says. Modules it uses are beside it, in the folders `libraries`, or standard.
// The answer is one of
//   { id, end: 'done', verdict, name, length, distinct, states, back }
//   { id, end: 'refused', error }           with the name of what is not supported
//   { id, end: 'error', kind, message }     the model makes no sense. `kind` is 'parse' if a module does not parse or uses names
//                                           and levels wrongly, 'configuration' if the configuration does not fit the module,
//                                           and 'evaluation' if there is no value: of the wrong kind, outside a domain, nothing
//                                           to choose, or a variable that a step leaves open.
// `verdict` is one of these. They are looked for in this order, and only the first kind of failure that there is counts.
//   'assumption'      An ASSUME is false. `name` is "MODULE line N", where the false expression starts. The first one counts.
//   'initial', 'invariant', 'step property', 'deadlock', 'assert'
//                     Something goes wrong after finitely many steps. `length` is the number of states up to there, and has to
//                     be the least there is. With 'step property' it includes the state after the step. 'assert' is a false
//                     Assert, and `length` counts up to the state in which it is evaluated. If several things go wrong at
//                     that length, any of them is right.
//   'temporal'        A behaviour without end is fair and does not have a property.
//   'postcondition'   What the configuration names as POSTCONDITION is false after the search.
//   'possible'        Something named as _POSSIBLE never happens.
//   'holds'           None of these.
// `name` is what fails, as the configuration names it: an invariant, property, postcondition or possible condition. If
// several fail, any of them is right. 'deadlock' and 'assert' have no name.
// A PROPERTY fails as 'initial', 'invariant' or 'step property' if one of the parts that it joins with /\ does: a formula
// about one state, [] of such a formula, or [][A]_v. All other parts are temporal, even if a finite behaviour breaks them.
// `distinct` is how many states there are. It is needed for 'holds' and 'temporal', even if the failure shows before all are found,
// unless there is no end of them.
// For 'temporal', `states` is a counterexample: a list of { VARIABLE: VALUE }, with each value written in TLA+ and tuples as
// <<a, b>>. After the last state it goes on with the one at `back`, counted from 1.
//
// With CONSTRAINT and ACTION_CONSTRAINT an engine has to do as TLC does. A state that breaks the first, or that is only reached
// by steps that break the second, is not counted, and nothing after it is looked at. But invariants and step properties have
// to hold for such steps and the states after them too, and a state is no deadlock because all of its steps are cut off.
// Temporal properties are only about behaviours that stay inside, while fairness is still decided with all steps. So a
// property can hold because every behaviour that breaks it leaves.
// SYMMETRY and VIEW do not change what is right for a model with a PROPERTY.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pins } from '../../toolchain/get.mjs';
import { candidates, libraries } from './list.mjs';
import { model } from './random.mjs';
import { not_a_counterexample } from './small.mjs';

const verdicts = [
		'holds',
		'initial',
		'invariant',
		'step property',
		'deadlock',
		'assert',
		'temporal',
		'assumption',
		'postcondition',
		'possible'
	],
	kinds = ['parse', 'configuration', 'evaluation'];
const nameless = ['holds', 'deadlock', 'assert'];

/** The models of one item, with TLC's answers. */
export function list(item, recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'models.json'), 'utf8'))) {
	if (recorded.tlc !== pins.suites[pins.tools.tlc.source].commit)
		throw new Error('gates/tla/models.json was made with another TLC');
	const models = Object.entries(recorded.models)
		.filter(([, m]) => m.item === item)
		.map(([id, m]) => ({ id, ...m }));
	// What is missing here could not be compared, and nobody would notice.
	for (const m of models) {
		const complete =
			m.verdict === 'error'
				? kinds.includes(m.kind)
				: verdicts.includes(m.verdict) &&
					[m, ...(m.or ?? [])].every((f) => nameless.includes(f.verdict) || f.name) &&
					(!['initial', 'invariant', 'step property', 'deadlock', 'assert'].includes(m.verdict) || m.length > 0);
		if (!complete) throw new Error(`what is recorded about ${m.id} is not complete`);
	}
	return models;
}

export async function prepare(models, scratch) {
	const files = new Map(candidates().all.map((c) => [c.id, c])),
		libs = await libraries();
	mkdirSync(scratch, { recursive: true });
	return models.map((m, i) => {
		let at = files.get(m.id),
			beside = [];
		if (m.id.startsWith('random/')) {
			const { name, module, config } = model(+m.id.slice(7));
			at = { module: join(scratch, `${name}.tla`), config: join(scratch, `${name}.cfg`) };
			(writeFileSync(at.module, module), writeFileSync(at.config, config));
		}
		if (!at) throw new Error(`${m.id} is listed, but there is no such model`);
		if (at.text) {
			const dir = join(scratch, `changed-${i}`);
			mkdirSync(dir);
			beside = [dirname(at.module)];
			at = { ...at, module: join(dir, basename(at.module)) };
			writeFileSync(at.module, at.text);
		}
		return { model: m, job: { id: String(i), module: at.module, config: at.config, libraries: [...beside, ...libs] } };
	});
}

/** The answers by job. One for every job, and nothing else. */
export function read_answers(answers, jobs) {
	const asked = new Set(jobs.map((j) => j.job.id)),
		seen = new Map();
	for (const a of answers) {
		if (!asked.has(a?.id)) throw new Error(`the engine answered a job it was not given: ${JSON.stringify(a)?.slice(0, 80)}`);
		if (seen.has(a.id)) throw new Error(`the engine answered job ${a.id} twice`);
		const fits =
			a.end === 'done'
				? verdicts.includes(a.verdict) && a.error === undefined
				: a.verdict === undefined &&
					(a.end === 'refused'
						? typeof a.error === 'string'
						: a.end === 'error' && kinds.includes(a.kind) && typeof a.message === 'string');
		if (!fits) throw new Error(`the engine's answer to job ${a.id} does not fit together`);
		seen.set(a.id, a);
	}
	return seen;
}

/** 'pass', 'refused: NAME' or 'fail: WHY'. */
export function decide(m, a) {
	if (!a) return 'fail: no answer';
	if (a.end === 'refused') return `refused: ${a.error}`;
	const say = (f) => [f.verdict ?? 'error', f.kind, f.name].filter(Boolean).join(' '),
		right = [m, ...(m.or ?? [])];
	if (!right.some((f) => say(f) === say(a)))
		return `fail: ${say(a)}${a.message ? ` (${a.message})` : ''}, but TLC says ${right.map(say).join(' or ')}`.slice(0, 300);
	for (const key of ['length', 'distinct'])
		if (m[key] !== undefined && a[key] !== m[key]) return `fail: ${key} ${a[key]}, but TLC says ${m[key]}`;
	const wrong = m.verdict === 'temporal' && m.id.startsWith('random/') && not_a_counterexample(+m.id.slice(7), a);
	return wrong ? `fail: its counterexample is none: ${wrong}` : 'pass';
}

export function judge(jobs, seen) {
	const bad = [],
		count = { pass: 0, refused: 0 };
	for (const { model: m, job } of jobs) {
		const got = decide(m, seen.get(job.id));
		if (got === 'pass') count.pass++;
		else if (got.startsWith('refused: ') && m.refuse?.includes(got.slice(9))) count.refused++;
		else bad.push([m.id, got]);
	}
	return { bad, count };
}
