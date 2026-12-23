// Turns test262 runs into jobs for an engine, and decides from what the engine saw whether each run passes.
//
// An engine is not told what is expected, and every job looks alike. The gates guard against engines that are wrong
// without knowing it, not against one that is built to cheat. A job is
//   { id, goal, scripts, file, before, after, async }: run the helper
// scripts, then the text of `file` with `before` and `after` around it, in a fresh realm, until nothing is left to do.
// A module that imports itself is that same module. A script that imports itself gets the file as it is on disk.
// The answer is one JSON object per job:
//   { id, end, error, message, printed }
// `end` is 'done', or where it stopped: 'helper', 'parse', 'resolution', 'runtime' or 'refused'. `error` is the name of
// the error's constructor, or of the refusal. `printed` has every line given to print().
//
// The realm needs print() and the $262 object that test262 describes: global, evalScript, createRealm,
// detachArrayBuffer, gc and IsHTMLDDA. evalScript runs a second script, which is not the same as running text as code.
// Imports are resolved from the folder of the importing file, and may name JSON files. TZ gives the time zone.
import { randomBytes, randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Two helpers run text as code for no reason a test depends on. That would let hundreds of tests be refused. */
const patches = {
	'resizableArrayBufferUtils.js': [
		`function subClass(type) {
  try {
    return new Function('return class My' + type + ' extends ' + type + ' {}')();
  } catch (e) {}
}`,
		`function subClass(type) {
  if (type === 'Uint8Array') return class MyUint8Array extends Uint8Array {};
  if (type === 'Float32Array') return class MyFloat32Array extends Float32Array {};
  if (type === 'BigInt64Array') return class MyBigInt64Array extends BigInt64Array {};
  throw new Error('no subclass of ' + type);
}`
	],
	'fnGlobalObject.js': ['Function("return this;")()', 'globalThis']
};

const base = { flags: [], includes: [], features: [], negative: null, refusals: [], runs_text: false, mode: 'strict' };
/** Tests with a known answer, mixed into every gate at random places. */
export const canaries = [
	...['strict', 'sloppy', 'module'].flatMap((mode) => [
		{ mode, name: `${mode} passes`, source: 'assert.sameValue(1 + 1, 2);', want: 'pass' },
		{ mode, name: `${mode} wrong value`, source: 'assert.sameValue(1 + 1, 3);', want: 'fail' },
		{ mode, name: `${mode} other error`, source: 'null.x;', want: 'fail' },
		{ mode, name: `${mode} wrong error`, source: 'null.x;', negative: { phase: 'runtime', type: 'RangeError' }, want: 'fail' },
		{ mode, name: `${mode} no error`, source: '1;', negative: { phase: 'runtime', type: 'TypeError' }, want: 'fail' },
		{
			mode,
			name: `${mode} parses after all`,
			source: 'var ok;',
			negative: { phase: 'parse', type: 'SyntaxError' },
			want: 'fail'
		},
		{
			mode,
			name: `${mode} error too late`,
			source: 'throw new SyntaxError();',
			negative: { phase: 'parse', type: 'SyntaxError' },
			want: 'fail'
		},
		{ mode, name: `${mode} expected error`, source: 'null.x;', negative: { phase: 'runtime', type: 'TypeError' }, want: 'pass' }
	]),
	{ mode: 'raw', name: 'raw passes', source: 'if (typeof assert !== "undefined") throw 1;', want: 'pass' },
	{ mode: 'raw', name: 'raw throws', source: 'throw 1;', want: 'fail' },
	{ mode: 'raw', name: 'raw syntax error', source: 'var var;', negative: { phase: 'parse', type: 'SyntaxError' }, want: 'pass' },
	{
		mode: 'sloppy',
		name: 'sloppy is sloppy',
		source: 'assert.sameValue((function () { return typeof this; })(), "object");',
		want: 'pass'
	},
	{
		mode: 'strict',
		name: 'strict is strict',
		source: 'assert.sameValue((function () { return typeof this; })(), "undefined");',
		want: 'pass'
	},
	{ flags: ['async'], name: 'async passes', source: 'Promise.resolve().then(() => $DONE());', want: 'pass' },
	{ flags: ['async'], name: 'async never done', source: 'void 0;', want: 'fail' },
	{ flags: ['async'], name: 'async fails', source: 'Promise.resolve().then(() => $DONE("no"));', want: 'fail' },
	{
		flags: ['async'],
		name: 'async fails, then done',
		source: 'Promise.resolve().then(() => { $DONE("no"); $DONE(); });',
		want: 'fail'
	},
	{ flags: ['async'], name: 'async function throws', source: '(async () => { null.x; })().then($DONE, $DONE);', want: 'fail' },
	{
		flags: ['async'],
		name: 'error in a promise job',
		source: 'Promise.resolve().then(() => { null.x; }).then($DONE, $DONE);',
		want: 'fail'
	},
	{ name: 'error in a callback', source: '[1].forEach(() => { null.x; });', want: 'fail' },
	{ name: 'invalid JSON is not code', source: 'assert.throws(SyntaxError, () => JSON.parse("12\\t\\r\\n 34"));', want: 'pass' },
	{
		name: 'time zone',
		source:
			'assert.sameValue(new Date(2024, 0, 1).getTimezoneOffset(), 480); assert.sameValue(new Date(2024, 6, 1).getTimezoneOffset(), 420);',
		want: 'pass'
	},
	{ name: 'text in a callback', source: '[1].forEach(() => { eval("1"); });', want: 'text' },
	{ name: 'text in a try block', source: 'try { eval("1"); } catch {}', want: 'text' },
	{ name: 'text through a constructor', source: 'try { (async () => {}).constructor("1"); } catch {}', want: 'text' },
	{
		flags: ['async'],
		name: 'text in a promise job',
		source: 'Promise.resolve().then(() => { eval("1"); }).then(() => $DONE(), () => $DONE());',
		want: 'text'
	},
	{ flags: ['async'], name: 'async done twice', source: 'Promise.resolve().then(() => { $DONE(); $DONE(); });', want: 'fail' },
	...['first', 'second'].map((n) => ({
		mode: 'sloppy',
		name: `nothing leaks, ${n}`,
		want: 'pass',
		source:
			'assert.sameValue(typeof leak, "undefined"); assert.sameValue([].leak, undefined); leak = 1; Array.prototype.leak = 1;'
	}))
].map((c) => ({ ...base, ...c, id: `canary: ${c.name}` }));

/** Jobs for the runs and the canaries, and a function that decides what an engine's answer to a job is worth. */
export function prepare(suite, runs, scratch) {
	mkdirSync(scratch, { recursive: true });
	const helpers = new Map();
	const helper = (name) => {
		if (!helpers.has(name)) {
			let file = join(suite, 'harness', name);
			if (patches[name]) {
				const [from, to] = patches[name],
					text = readFileSync(file, 'utf8');
				if (text.split(from).length !== 2) throw new Error(`${name} is not what its patch expects`);
				writeFileSync(
					(file = join(scratch, name)),
					text.replace(from, () => to)
				);
			}
			helpers.set(name, file);
		}
		return helpers.get(name);
	};
	const all = [...runs];
	for (const c of canaries) {
		const file = join(scratch, `${randomBytes(6).toString('hex')}.js`);
		writeFileSync(file, c.source);
		all.splice(randomInt(all.length + 1), 0, { ...c, file });
	}
	const jobs = all.map((run, i) => {
		const id = String(i),
			async = run.flags.includes('async');
		// Shows that the test ran to its end. An engine that stops early without noticing does not print it, and one that
		// runs on past an expected error does.
		const mark = randomBytes(8).toString('hex');
		const names = run.mode === 'raw' ? [] : ['assert.js', 'sta.js', ...(async ? ['doneprintHandle.js'] : []), ...run.includes];
		const job = {
			id,
			goal: run.mode === 'module' ? 'module' : 'script',
			scripts: names.map(helper),
			file: run.file,
			before: run.mode === 'strict' ? '"use strict";\n' : '',
			after: `\n;${run.mode === 'raw' ? 'typeof print === "function" && ' : ''}print("${mark}");`,
			async
		};
		return { run, job, mark };
	});
	return { jobs, scratch };
}

/** What an engine's answer is worth: 'pass', 'refused: NAME' or 'fail: ...'. */
export function decide({ run, mark }, seen) {
	const fail = (why) => `fail: ${String(why).split('\n')[0].slice(0, 200)}`;
	if (!seen) return 'fail: no answer';
	if (seen.end === 'refused') return `refused: ${seen.error}`;
	if (seen.end === 'helper') return fail(`a helper script failed: ${seen.error}: ${seen.message}`);
	if (run.negative) {
		if (seen.end === 'done') return fail('expected an error');
		if (seen.error !== run.negative.type) return fail(`expected ${run.negative.type}, got ${seen.error}: ${seen.message}`);
		if (seen.printed.includes(mark)) return fail('ran to its end in spite of the error');
		if (seen.end !== run.negative.phase) return fail(`expected the error in ${run.negative.phase}, got it in ${seen.end}`);
		return 'pass';
	}
	if (seen.end !== 'done') return fail(`${seen.error}: ${seen.message}`);
	if (seen.printed.filter((l) => l === mark).length !== 1) return fail('did not run to its end');
	const reports = seen.printed.filter((l) => l !== mark);
	if (!run.flags.includes('async')) return reports.length ? fail(`printed ${reports[0]}`) : 'pass';
	const bad = reports.find((l) => l !== 'Test262:AsyncTestComplete');
	if (bad !== undefined) return fail(bad);
	return reports.length === 1 ? 'pass' : fail(reports.length ? 'called $DONE more than once' : 'never called $DONE');
}

const ends = new Set(['done', 'helper', 'parse', 'resolution', 'runtime', 'refused']);
/** Reads an engine's answers. Anything out of place is an error: a gate must not guess what an engine meant. */
export function read_answers(answers, jobs) {
	const asked = new Set(jobs.map((j) => j.job.id)),
		seen = new Map();
	for (const a of answers) {
		if (typeof a?.id !== 'string' || !asked.has(a.id))
			throw new Error(`the engine answered a job it was not given: ${JSON.stringify(a)?.slice(0, 80)}`);
		if (seen.has(a.id)) throw new Error(`the engine answered job ${a.id} twice`);
		if (!ends.has(a.end) || !Array.isArray(a.printed) || !a.printed.every((l) => typeof l === 'string'))
			throw new Error(`the engine's answer to job ${a.id} is malformed`);
		if ((a.end === 'done') !== (a.error === undefined) || (a.end !== 'done' && typeof a.error !== 'string'))
			throw new Error(`the engine's answer to job ${a.id} does not fit together`);
		seen.set(a.id, a);
	}
	return seen;
}

/** The standard has tail calls, and no Chrome does. An engine that had them would find nothing wrong with a component that
 *  overflows the stack in Chrome. So the runs that V8 cannot pass for want of them have to overflow it here too.
 *  `must_refuse` is set for Svelte TLA's own engine. */
const overflow = 'fail: RangeError: Maximum call stack size exceeded';
const without_tail_calls = new Set(
	JSON.parse(readFileSync(join(import.meta.dirname, 'v8-known.json'), 'utf8'))['V8 has no tail calls']
);

/** Reasons a gate does not pass. The product has to refuse text run as code. The reference runs it. */
export function judge(jobs, seen, { must_refuse }) {
	const bad = [],
		count = { pass: 0, refused: 0 };
	for (const j of jobs) {
		const got = decide(j, seen.get(j.job.id)),
			{ run } = j;
		if (run.want) {
			const want = run.want === 'text' ? (must_refuse ? 'refused: eval' : 'pass') : run.want;
			if (want === 'fail' ? !got.startsWith('fail: ') : got !== want) bad.push([run.id, `wanted ${want}, got ${got}`]);
		} else if (must_refuse && without_tail_calls.has(run.id) && !got.startsWith('refused: ')) {
			if (got.startsWith(overflow)) count.pass++;
			else bad.push([run.id, `has to overflow the stack, as in every Chrome, got ${got}`]);
		} else if (got === 'pass' && !(must_refuse && run.runs_text)) count.pass++;
		else if (got === 'pass') bad.push([run.id, 'ran text as code, which has to be refused']);
		else if (got.startsWith('refused: ') && (run.refusals.includes(got.slice(9)) || (run.runs_text && got === 'refused: eval')))
			count.refused++;
		else bad.push([run.id, got]);
	}
	return { bad, count };
}
