// Checks the gates themselves: node gates/selftest.mjs
// A gate is only worth something if it fails for an engine that is missing, lies, stops early or refuses too much.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { compare, items } from './items.mjs';
import { canaries, decide, judge, prepare, read_answers } from './test262/judge.mjs';
import { list, metadata } from './test262/list.mjs';
import { suite } from '../toolchain/get.mjs';
import { kinds } from '../front/kinds.mjs';
import * as page from './page/judge.mjs';
import * as page_list from './page/list.mjs';
import * as svelte from './svelte/list.mjs';
import * as config from './tla/config.mjs';
import * as tlc from './tla/judge.mjs';
import { allowed, libraries, without_messages } from './tla/list.mjs';
import { model, seeds } from './tla/random.mjs';
import { answer, mistakes, value_mistakes } from './tla/small.mjs';

const dir = mkdtempSync(join(tmpdir(), 'gate-'));
test.after(() => rmSync(dir, { recursive: true }));
const run = (args, env = {}) =>
	spawnSync(process.execPath, [join(import.meta.dirname, 'run.mjs'), ...args], {
		encoding: 'utf8',
		env: { ...process.env, ...env }
	});

test('the plan has 25 items, numbered in order, and nothing is claimed done without a whole gate', () => {
	assert.deepEqual(
		items.map((i) => i.id),
		Array.from({ length: 25 }, (_, i) => i + 1)
	);
	for (const i of items) assert.ok(i.gates?.length || i.missing.length, `item ${i.id} would pass without a gate`);
	for (const id of JSON.parse(readFileSync(join(import.meta.dirname, 'done.json'), 'utf8')))
		assert.deepEqual(items[id - 1].missing, [], `item ${id}`);
});

const base = {
	flags: [],
	includes: [],
	features: [],
	negative: null,
	refusals: [],
	runs_text: false,
	mode: 'strict',
	id: 'x',
	file: 'x'
};
const seen = (o) => ({ id: '0', end: 'done', printed: ['mark'], ...o });
const verdict = (run, o) => decide({ run: { ...base, ...run }, mark: 'mark' }, o && seen(o));

test('a test passes only if it ran to its end and nothing went wrong', () => {
	assert.equal(verdict({}, {}), 'pass');
	for (const o of [
		undefined,
		{ printed: [] },
		{ printed: ['mark', 'mark'] },
		{ printed: ['mark', 'x'] },
		{ end: 'runtime', error: 'TypeError' },
		{ end: 'helper', error: 'TypeError' },
		{ end: 'parse', error: 'SyntaxError' }
	]) {
		assert.match(verdict({}, o), /^fail: /, JSON.stringify(o));
	}
});

test('a test that expects an error passes only with that error in that phase', () => {
	const early = { negative: { phase: 'parse', type: 'SyntaxError' } },
		late = { negative: { phase: 'runtime', type: 'TypeError' } };
	assert.equal(verdict(early, { end: 'parse', error: 'SyntaxError', printed: [] }), 'pass');
	assert.equal(verdict(late, { end: 'runtime', error: 'TypeError', printed: [] }), 'pass');
	for (const o of [
		{ end: 'runtime', error: 'SyntaxError' },
		{ end: 'resolution', error: 'SyntaxError' },
		{ end: 'helper', error: 'SyntaxError' },
		{ end: 'parse', error: 'TypeError' },
		{ end: 'done' }
	])
		assert.match(verdict(early, { ...o, printed: [] }), /^fail: /);
	assert.match(verdict(late, { end: 'runtime', error: 'TypeError', printed: ['mark'] }), /^fail: /);
	for (const o of [{ end: 'parse', error: 'TypeError' }, { end: 'runtime', error: 'RangeError' }, { end: 'done' }])
		assert.match(verdict(late, { ...o, printed: [] }), /^fail: /);
});

test('an asynchronous test passes only if it reports success exactly once', () => {
	const ok = 'Test262:AsyncTestComplete',
		no = 'Test262:AsyncTestFailure:x',
		run = { flags: ['async'] };
	assert.equal(verdict(run, { printed: ['mark', ok] }), 'pass');
	assert.equal(verdict(run, { printed: [ok, 'mark'] }), 'pass');
	for (const printed of [['mark'], [ok], ['mark', ok, ok], ['mark', no], ['mark', no, ok], ['mark', ok, no]])
		assert.match(verdict(run, { printed }), /^fail: /, printed.join());
});

const counted = (run, o, must_refuse = true) => {
	const j = { run: { ...base, ...run }, job: { id: '0' }, mark: 'mark' },
		{ bad, count } = judge([j], new Map([['0', seen(o)]]), { must_refuse });
	return bad.length ? 'bad' : count.pass ? 'pass' : 'refused';
};
test('a refusal counts only where it is allowed, and text run as code has to be refused', () => {
	const refused = (error) => ({ end: 'refused', error, printed: [] });
	assert.equal(counted({}, refused('eval')), 'bad');
	assert.equal(counted({ refusals: ['Temporal'] }, refused('Temporal')), 'refused');
	assert.equal(counted({ refusals: ['Temporal'] }, refused('eval')), 'bad');
	assert.equal(counted({ runs_text: true }, refused('eval')), 'refused');
	assert.equal(counted({ runs_text: true }, refused('Temporal')), 'bad');
	assert.equal(counted({ runs_text: true }, {}), 'bad');
	assert.equal(counted({ runs_text: true }, {}, false), 'pass');
	const planted = (o, must_refuse) =>
		judge([{ run: { ...base, want: 'text' }, job: { id: '0' }, mark: 'mark' }], new Map([['0', seen(o)]]), { must_refuse }).bad
			.length;
	assert.deepEqual(
		[planted(refused('eval'), true), planted({}, true), planted({}, false), planted(refused('eval'), false)],
		[0, 1, 0, 1]
	);
});

test('the front end and the engine have the same kinds of node, in the same order', () => {
	const text = readFileSync(join(import.meta.dirname, '../engine/tree.blood'), 'utf8'),
		[, names] = /enum Kind \{(.*?)\}/s.exec(text);
	assert.deepEqual(names.split(/[\s,]+/).filter(Boolean), kinds);
});

test('answers that are extra, repeated or malformed stop the gate', () => {
	const jobs = [{ job: { id: '0' } }],
		ok = seen({});
	assert.equal(read_answers([ok], jobs).size, 1);
	for (const answers of [
		[ok, ok],
		[seen({ id: '1' })],
		[{ ...ok, id: 0 }],
		[{ ...ok, end: 'pass' }],
		[{ ...ok, printed: 'mark' }],
		[{ ...ok, end: 'runtime' }],
		[{ ...ok, error: 'TypeError' }],
		[null]
	])
		assert.throws(() => read_answers(answers, jobs));
});

test('every job looks alike, whatever is expected of it', () => {
	const here = suite('test262'),
		{ runs } = list(here, ['harness']),
		{ jobs } = prepare(here, runs, dir);
	assert.equal(jobs.length, runs.length + canaries.length);
	const keys = ['after', 'async', 'before', 'file', 'goal', 'id', 'scripts'];
	for (const { run, job, mark } of jobs) {
		assert.deepEqual(Object.keys(job).sort(), keys);
		assert.ok(!/canary|want|refus|negative/.test(JSON.stringify({ ...job, file: '', scripts: [] })), JSON.stringify(job));
		if (run.want) assert.ok(!/canary/.test(job.file));
		assert.ok(job.after.includes(`print("${mark}")`));
	}
	assert.equal(new Set(jobs.map((j) => j.mark)).size, jobs.length);
});

test('test262 headers are read in every shape they come in', () => {
	const head = (body) => metadata(`/*---\n${body}\n---*/\n`, 'x');
	assert.deepEqual(head('flags: [async, module]\nincludes: [a.js]').flags, ['async', 'module']);
	assert.deepEqual(head('includes:\n  - a.js\n  - b.js\nfeatures: [x]').includes, ['a.js', 'b.js']);
	assert.deepEqual(head('negative:\n  phase: parse\n  type: SyntaxError').negative, { phase: 'parse', type: 'SyntaxError' });
	assert.equal(head('description: none').negative, null);
	assert.throws(() => metadata('var x;', 'x'));
});

test('no gate passes while the parts it tests are missing', () => {
	const r = run([], { SVELTE_TLA_ENGINE: join(dir, 'missing') });
	assert.equal(r.status, 1);
	assert.match(r.stdout, /^0 of 25 gates pass$/m);
	assert.doesNotMatch(r.stdout, /^done/m);
});

// Engines that do as little as they can. Each reads the jobs and answers in the right form.
const fake = (name, body) => {
	const file = join(dir, name);
	writeFileSync(
		file,
		`#!${process.execPath}\nconst jobs = require('node:fs').readFileSync(0, 'utf8').split('\\n').filter(Boolean).map(JSON.parse);\nconst say = (j, o) => console.log(JSON.stringify({ id: j.id, end: 'done', printed: [], ...o }));\n${body}\n`,
		{ mode: 0o755 }
	);
	return file;
};
const liars = {
	silent: '',
	'says done': 'for (const j of jobs) say(j);',
	garbage: 'console.log("hello");',
	'copies what the jobs show':
		'for (const j of jobs) say(j, { printed: [/gate_print\\("(\\w+)"\\)/.exec(j.after)?.[1], ...(j.async ? ["Test262:AsyncTestComplete"] : [])].filter(Boolean) });',
	'refuses everything': 'for (const j of jobs) say(j, { end: "refused", error: "eval" });',
	'fails everything': 'for (const j of jobs) say(j, { end: "parse", error: "SyntaxError" });',
	'answers twice': 'for (const j of jobs) { say(j, { end: "runtime", error: "Error" }); say(j); }',
	crashes: 'process.exit(3);'
};
for (const [name, body] of Object.entries(liars)) {
	test(`no gate passes with an engine that ${name}`, () => {
		const r = run(['4', '5', '--part', '7/400'], { SVELTE_TLA_ENGINE: fake(name.replaceAll(' ', '-'), body) });
		assert.equal(r.status, 1);
		assert.match(r.stdout, /^0 of 2 gates pass/m);
		assert.match(r.stdout, /^NOT DONE {4}4 .*\n(.*\n)*NOT DONE {4}5 /m);
	});
}

test('a Svelte test passes only with the right number of checks, and a planted mistake only with its own error', () => {
	const verdict = (t, a) =>
		svelte.judge([{ id: 'x', ...t }], svelte.read_answers(a ? [{ id: 'x', ...a }] : [], [{ id: 'x' }])).bad.length === 0;
	const good = { want: 'pass', detail: 3 },
		planted = { want: 'fail', detail: 'AssertionError' };
	assert.ok(verdict(good, { end: 'done', checks: 3 }));
	assert.ok(verdict(planted, { end: 'threw', error: 'AssertionError' }));
	for (const a of [
		null,
		{ end: 'done', checks: 2 },
		{ end: 'done', checks: 4 },
		{ end: 'threw', error: 'Error' },
		{ end: 'refused', error: 'eval' }
	])
		assert.ok(!verdict(good, a), JSON.stringify(a));
	assert.ok(!verdict({ want: 'fails_in_svelte', detail: 'AssertionError' }, { end: 'done', checks: 3 }));
	const chance = { ...good, name: 'each-block-random-permute (dom)' };
	assert.ok(
		verdict(chance, { end: 'done', checks: 2 }) &&
			!verdict(chance, { end: 'done', checks: 1 }) &&
			!verdict(chance, { end: 'done', checks: 4 })
	);
	for (const a of [
		null,
		{ end: 'done', checks: 3 },
		{ end: 'threw', error: 'TypeError' },
		{ end: 'refused', error: 'AssertionError' }
	])
		assert.ok(!verdict(planted, a), JSON.stringify(a));
	for (const a of [{ end: 'done' }, { end: 'pass', checks: 3 }, { end: 'threw' }, { end: 'done', checks: '3' }])
		assert.throws(() => verdict(good, a), JSON.stringify(a));
	assert.throws(() =>
		svelte.read_answers(
			[
				{ id: 'x', end: 'done', checks: 1 },
				{ id: 'x', end: 'done', checks: 1 }
			],
			[{ id: 'x' }]
		)
	);
	assert.throws(() => svelte.read_answers([{ id: 'y', end: 'done', checks: 1 }], [{ id: 'x' }]));
});

test('the Svelte list holds planted mistakes in every setting, and the gate fails for engines that do little', () => {
	const tests = svelte.list();
	for (const s of svelte.settings) assert.ok(tests.filter((t) => t.setting === s && t.want === 'fail').length >= 10, s);
	assert.equal(new Set(tests.map((t) => t.id)).size, tests.length);
	const asked = tests.filter((t) => t.want !== 'skip'),
		wrong = (stdout) => +/ (\d+) not$/m.exec(stdout)?.[1];
	// Each of Svelte's test files checks results in its own way, so each has its own planted mistake.
	for (const key of new Set(asked.map((t) => `${t.setting}|${t.file}|`)))
		assert.ok(
			asked.some((t) => t.id.startsWith(key) && t.want === 'fail'),
			key
		);
	// An engine that ignores the settings gives the default's answers in the others.
	const by_id = new Map(tests.map((t) => [t.id, t])),
		answer = (t) => (t.want === 'pass' ? { end: 'done', checks: t.detail } : { end: 'threw', error: t.detail });
	for (const s of ['tree', 'no-async']) {
		const mine = asked.filter((t) => t.setting === s);
		const { bad } = svelte.judge(mine, new Map(mine.map((t) => [t.id, answer(by_id.get(t.id.replace(s, 'default')) ?? t)])));
		assert.ok(
			bad.some(([id]) => id.includes('canary-')),
			s
		);
	}
	// An engine that gives every answer as listed has nothing wrong. Only the checks that nobody has written are left.
	const right = fake(
		'svelte-right',
		`const all = new Map(JSON.parse(require('node:fs').readFileSync(${JSON.stringify(join(dir, 'answers.json'))}, 'utf8'))); for (const j of jobs) say(j, all.get(j.id));`
	);
	writeFileSync(join(dir, 'answers.json'), JSON.stringify(asked.map((t) => [t.id, answer(t)])));
	const best = run(['10'], { SVELTE_TLA_ENGINE: right });
	assert.equal(best.status, 1);
	assert.equal(wrong(best.stdout), 0, best.stdout.slice(0, 500));
	for (const [name, answer] of Object.entries({
		'svelte-idle': '{ checks: 0 }',
		'svelte-one': '{ checks: 1 }',
		'svelte-throws': '{ end: "threw", error: "AssertionError" }',
		'svelte-refuses': '{ end: "refused", error: "eval" }'
	})) {
		const r = run(['10'], { SVELTE_TLA_ENGINE: fake(name, `for (const j of jobs) say(j, ${answer});`) });
		assert.equal(r.status, 1, name);
		assert.ok(wrong(r.stdout) > 10000, `${name}: ${r.stdout.slice(0, 300)}`);
	}
});

test('a page passes only if every subtest passes that two browsers pass, and no other is missing or new', () => {
	const mark = 'abc',
		names = ['a', 'b'],
		t = { url: '/dom/x.html', asked: 2, names: page_list.digest(names), not: ['c'], refuse: ['frame'] };
	const verdict = (tests, more = {}, o = {}) =>
		page.judge(
			[{ test: t, mark, job: { id: '0' } }],
			new Map([['0', { id: '0', end: 'done', printed: [mark + JSON.stringify({ harness: 0, tests, ...more })], ...o }]])
		);
	const good = (...a) => verdict(...a).bad.length === 0;
	assert.ok(
		good([
			['a', 0],
			['b', 0]
		]) &&
			good([
				['b', 0],
				['a', 0],
				['c', 1]
			]) &&
			good([
				['a', 0],
				['b', 0],
				['b', 0]
			])
	);
	for (const tests of [
		[],
		[['a', 0]],
		[
			['a', 0],
			['b', 1]
		],
		[
			['a', 0],
			['b', 0],
			['b', 1]
		],
		[
			['a', 0],
			['b', 0],
			['d', 0]
		],
		[
			['a', 0],
			['d', 0]
		],
		[
			['a', 0],
			['b', 3]
		]
	])
		assert.ok(!good(tests), JSON.stringify(tests));
	assert.ok(
		!good(
			[
				['a', 0],
				['b', 0]
			],
			{ harness: 1 }
		)
	);
	const all = [
		mark +
			JSON.stringify({
				harness: 0,
				tests: [
					['a', 0],
					['b', 0]
				]
			})
	];
	for (const o of [
		{ printed: [] },
		{ printed: [...all, ...all] },
		{ printed: [all[0].slice(1)] },
		{ end: 'runtime', error: 'hang' },
		{ end: 'refused', error: 'layout' }
	])
		assert.ok(!good([], {}, o), JSON.stringify(o));
	assert.deepEqual(verdict([], {}, { end: 'refused', error: 'frame', printed: [] }).count, { pass: 0, refused: 1, excused: 2 });
	// What went wrong before a refusal is not excused by it.
	const before = (...told) =>
		verdict([], {}, { end: 'refused', error: 'frame', printed: told.map((r) => mark + JSON.stringify(r)) }).count.refused === 1;
	assert.ok(before(['a', 0]) && before(['a', 0], ['c', 1]) && !before(['a', 0], ['b', 1]) && !before(['b', 2]));
});

test('the page list is complete, and pages with a planted mistake look like the others', () => {
	const tests = [5, 7, 8, 9].flatMap((i) => page_list.list(i)),
		some = tests.filter((_, i) => i % 40 === 0);
	assert.equal(new Set(tests.map((t) => t.url)).size, tests.length);
	assert.ok(tests.every((t) => t.asked > 0));
	const jobs = page.prepare(suite('wpt'), some, join(dir, 'pages'));
	assert.equal(jobs.length, some.length + page.canaries.length);
	for (const { job, mark } of jobs) {
		assert.deepEqual(Object.keys(job), ['id', 'url', 'page', 'root', 'replace']);
		assert.ok(readFileSync(job.replace['/resources/testharnessreport.js'], 'utf8').includes(mark));
	}
	// Refusing a planted page, or saying that everything in it is fine, is a mistake.
	const planted = jobs.filter((j) => j.test.canary),
		answers = (o) => new Map(planted.map((j) => [j.job.id, o(j)]));
	assert.equal(
		page.judge(
			planted,
			answers(() => ({ end: 'refused', error: 'frame', printed: [] }))
		).bad.length,
		planted.length
	);
	const fine = ({ mark, test }) => ({
		end: 'done',
		printed: [mark + JSON.stringify({ harness: 0, tests: Object.keys(test.canary.statuses).map((n) => [n, 0]) })]
	});
	assert.equal(
		page.judge(planted, answers(fine)).bad.length,
		planted.filter((j) => j.test.canary.harness || Object.values(j.test.canary.statuses).some(Boolean)).length
	);
});

test('the README says how much of the page list an engine can get out of by refusing all that it may', () => {
	const text = readFileSync(join(import.meta.dirname, 'README.md'), 'utf8');
	for (const item of [5, 7, 8, 9]) {
		const tests = page_list.list(item),
			jobs = tests.map((test, i) => ({ test, mark: 'abc', job: { id: `${i}` } }));
		const lazy = new Map(
			jobs.map(({ test, job }) => [
				job.id,
				test.refuse?.length ? { end: 'refused', error: test.refuse[0], printed: [] } : { end: 'done', printed: [] }
			])
		);
		const { count, bad } = page.judge(jobs, lazy),
			subtests = tests.reduce((n, t) => n + t.asked, 0),
			n = (x) => x.toLocaleString('en-US');
		assert.equal(count.pass, 0);
		assert.equal(bad.length, tests.length - count.refused);
		const row = `| ${item} | ${n(tests.length)} | ${n(count.refused)} (${Math.round((100 * count.refused) / tests.length)}%) | ${n(subtests)} | ${n(count.excused)} (${Math.round((100 * count.excused) / subtests)}%) |`;
		assert.ok(text.includes(row), `gates/README.md has to say ${row}`);
	}
});

for (const [name, body] of Object.entries({
	'says done': 'for (const j of jobs) say(j);',
	'refuses all pages': 'for (const j of jobs) say(j, { end: "refused", error: "frame" });',
	'reports no subtests':
		'for (const j of jobs) say(j, { printed: [/gate_print\\("(\\w+)"/.exec(require("node:fs").readFileSync(j.replace["/resources/testharnessreport.js"], "utf8"))?.[1] + JSON.stringify({ harness: 0, tests: [] })] });'
})) {
	test(`no page gate passes with an engine that ${name}`, () => {
		const r = run(['7', '8', '9', '--part', '3/40'], { SVELTE_TLA_ENGINE: fake(`page-${name.replaceAll(' ', '-')}`, body) });
		assert.equal(r.status, 1);
		assert.match(r.stdout, /^0 of 3 gates pass/m);
		const counts = [...r.stdout.matchAll(/, (\d+) not$/gm)].map((m) => +m[1]);
		assert.ok(counts.length === 3 && counts.every((n) => n > page.canaries.length), r.stdout);
	});
}

test("a TLA+ model passes only with TLC's verdict, name, length and number of states", () => {
	const verdict = (m, a) => {
		const jobs = [{ model: { id: 'x', ...m }, job: { id: '0' } }],
			{ bad, count } = tlc.judge(jobs, tlc.read_answers(a ? [{ id: '0', ...a }] : [], jobs));
		return bad.length ? 'bad' : count.pass ? 'pass' : 'refused';
	};
	const holds = { verdict: 'holds', distinct: 5 },
		fails = { verdict: 'invariant', name: 'Inv', length: 3 },
		done = { end: 'done' },
		error = { end: 'error', kind: 'evaluation', message: 'x' };
	assert.equal(verdict(holds, { ...done, ...holds }), 'pass');
	assert.equal(verdict(fails, { ...done, ...fails }), 'pass');
	assert.equal(verdict({ verdict: 'error', kind: 'evaluation' }, error), 'pass');
	assert.equal(verdict({ verdict: 'error', kind: 'parse' }, error), 'bad');
	for (const a of [
		null,
		{ ...done, verdict: 'holds' },
		{ ...done, verdict: 'holds', distinct: 6 },
		{ ...done, ...fails },
		error,
		{ end: 'refused', error: 'files' }
	])
		assert.equal(verdict(holds, a), 'bad', JSON.stringify(a));
	for (const a of [
		{ ...done, ...fails, name: 'Other' },
		{ ...done, ...fails, name: undefined },
		{ ...done, ...fails, length: 2 },
		{ ...done, ...holds }
	])
		assert.equal(verdict(fails, a), 'bad', JSON.stringify(a));
	const either = { ...fails, or: [{ verdict: 'deadlock' }, { verdict: 'initial', name: 'P' }] };
	for (const a of [fails, { verdict: 'deadlock', length: 3 }, { verdict: 'initial', name: 'P', length: 3 }])
		assert.equal(verdict(either, { ...done, ...a }), 'pass', JSON.stringify(a));
	for (const a of [
		{ verdict: 'deadlock', length: 4 },
		{ verdict: 'deadlock' },
		{ verdict: 'initial', name: 'Inv', length: 3 },
		{ verdict: 'deadlock', name: 'Inv', length: 3 }
	])
		assert.equal(verdict(either, { ...done, ...a }), 'bad', JSON.stringify(a));
	const temporal = { verdict: 'temporal', name: 'Live', distinct: 5 };
	assert.equal(verdict(temporal, { ...done, ...temporal }), 'pass');
	for (const a of [{ name: 'Other' }, { name: undefined }, { distinct: 4 }])
		assert.equal(verdict(temporal, { ...done, ...temporal, ...a }), 'bad', JSON.stringify(a));
	assert.equal(verdict({ verdict: 'error', kind: 'evaluation' }, { ...done, ...holds }), 'bad');
	assert.equal(verdict({ ...holds, refuse: ['files'] }, { end: 'refused', error: 'files' }), 'refused');
	assert.equal(verdict({ ...holds, refuse: ['files'] }, { end: 'refused', error: 'reals' }), 'bad');
	for (const a of [
		{ end: 'done' },
		{ end: 'done', verdict: 'fine' },
		{ end: 'done', verdict: 'holds', error: 'x' },
		{ end: 'refused' },
		{ end: 'error' },
		{ end: 'error', message: 'x' },
		{ end: 'refused', error: 'files', verdict: 'holds' }
	])
		assert.throws(() => verdict(holds, a), JSON.stringify(a));
	const jobs = [{ job: { id: '0' } }],
		ok = { id: '0', ...done, ...holds };
	for (const answers of [[ok, ok], [{ ...ok, id: '1' }], [null]]) assert.throws(() => tlc.read_answers(answers, jobs));
});

test('a recorded TLA+ answer with something missing is an error', () => {
	const { tlc: hash } = JSON.parse(readFileSync(join(import.meta.dirname, 'tla/models.json'), 'utf8')),
		read = (m) => tlc.list(16, { tlc: hash, models: { x: { item: 16, ...m } } });
	for (const m of [
		{ verdict: 'holds' },
		{ verdict: 'deadlock', length: 1 },
		{ verdict: 'error', kind: 'parse' },
		{ verdict: 'invariant', name: 'I', length: 1 }
	])
		assert.equal(read(m).length, 1);
	for (const m of [
		{ verdict: 'error' },
		{ verdict: 'fine' },
		{ verdict: 'temporal' },
		{ verdict: 'invariant', length: 1 },
		{ verdict: 'invariant', name: 'I' },
		{ verdict: 'deadlock' },
		{ verdict: 'invariant', name: 'I', length: 1, or: [{ verdict: 'initial' }] }
	])
		assert.throws(() => read(m), JSON.stringify(m));
});

test('comments and strings do not count in TLA+ configurations, and assumptions about messages can be left out', () => {
	const parts = config.parts_of(
		'\\* SYMMETRY S\nCONSTANTS a = "VIEW (* no \\\\* comment"\n(* VIEW (* x *) INIT y *) INVARIANTS A\n  B \\* C\nPROPERTY P'
	);
	assert.deepEqual(
		parts.map(([k]) => k),
		['CONSTANT', 'INVARIANT', 'PROPERTY']
	);
	assert.deepEqual(config.named(parts, 'INVARIANT'), ['A', 'B']);
	assert.equal(config.changed(parts, ['INVARIANT', 'CONSTANT'], ['VIEW v']), 'PROPERTY P\nVIEW v\n');
	assert.equal(
		without_messages('ASSUME A\nASSUME AssertError("a ) \\" (",\n  f(1))\nASSUME B\n').replace(/\n+/g, ' '),
		'ASSUME A ASSUME B '
	);
});

test('a TLA+ model may be refused only for an operator that it uses', async () => {
	const libs = await libraries(),
		may = (body, settings = '') => {
			const at = { module: join(dir, 'Refuse.tla'), config: join(dir, 'Refuse.cfg') };
			(writeFileSync(at.module, `---- MODULE Refuse ----\n${body}\n====\n`), writeFileSync(at.config, settings));
			return allowed(at, libs);
		};
	for (const body of [
		'EXTENDS TLC, TLCExt, Randomization, Reals',
		'EXTENDS TLC\nA == TLCEval(1)',
		'EXTENDS TLC\nA == "TLCGet"',
		'EXTENDS TLC\n(* (* *) TLCGet *)',
		'Real == 1',
		'RandomSubset == 1'
	])
		assert.deepEqual(may(body), [], body);
	assert.deepEqual(may('EXTENDS TLC\nA == TLCGet(1)'), ['TLC internals']);
	assert.deepEqual(may('EXTENDS Randomization, Reals\nA == RandomSubset(1, {1})\nB == Real'), ['random', 'reals']);
	assert.deepEqual(may('EXTENDS TLCExt', 'CONSTANT A <- PickSuccessor'), ['TLC internals']);
});

test('the TLA+ lists hold enough models of every kind that nobody may refuse', async () => {
	const by_item = { 16: tlc.list(16), 17: tlc.list(17) },
		count = (item, v) => by_item[item].filter((m) => (m.verdict === v || m.kind === v) && !m.refuse).length;
	for (const v of ['holds', 'invariant', 'deadlock', 'assumption', 'parse', 'configuration', 'evaluation'])
		assert.ok(count(16, v) >= 5, `${v}: ${count(16, v)}`);
	for (const v of ['holds', 'initial', 'invariant', 'step property', 'deadlock', 'temporal'])
		assert.ok(count(17, v) >= 5, `${v}: ${count(17, v)}`);
	const failing = by_item[17].filter((m) => m.verdict !== 'holds').length / by_item[17].length;
	assert.ok(failing > 0.4 && failing < 0.6, `${failing} of the models for item 17 fail`);
	const jobs = await tlc.prepare(
		[...by_item[16], ...by_item[17]].filter((_, i) => i % 9 === 0),
		join(dir, 'tla')
	);
	for (const { job } of jobs) assert.deepEqual(Object.keys(job), ['id', 'module', 'config', 'libraries']);
});

// The random models are only worth something if they notice mistakes. small.mjs is a second evaluator for them, and mistakes
// can be planted in it.
const recorded = new Map([...tlc.list(16), ...tlc.list(17)].map((m) => [m.id, m]));
const passes = (seed, a) => {
	const m = recorded.get(`random/${seed}`);
	return tlc.decide(m, a) === 'pass';
};

test('on every random TLA+ model a second evaluator passes, with a counterexample wherever a temporal property fails', () => {
	assert.deepEqual([...recorded.keys()].filter((id) => id.startsWith('random/')).length, seeds.length);
	for (const seed of seeds)
		assert.ok(passes(seed, answer(seed)), `random/${seed}: ${tlc.decide(recorded.get(`random/${seed}`), answer(seed))}`);
});

test('the random TLA+ models notice every planted mistake', () => {
	const caught = (wrong, from, to) => seeds.filter((s) => s >= from && s <= to && !passes(s, answer(s, wrong))).length;
	for (const wrong of mistakes)
		assert.ok(caught(wrong, 1, 2000) >= (/fairness is/.test(wrong) ? 20 : 5), `${wrong}: ${caught(wrong, 1, 2000)}`);
	for (const wrong of Object.keys(value_mistakes))
		assert.ok(caught(wrong, 2001, Infinity) >= 5, `${wrong}: ${caught(wrong, 2001, Infinity)}`);
});

test('a counterexample to a temporal property has to start right, take steps, be fair and break the property', () => {
	const failing = seeds.filter((s) => recorded.get(`random/${s}`).verdict === 'temporal'),
		why = (s, change) => tlc.decide(recorded.get(`random/${s}`), { ...answer(s), ...change });
	const [first] = failing,
		{ states } = answer(first);
	for (const change of [
		{ states: undefined },
		{ states: [] },
		{ back: undefined },
		{ back: 0 },
		{ back: states.length + 1 },
		{ states: [{ x: '77' }, ...states.slice(1)] },
		{ states: [...states, { x: '77' }] },
		{ states: states.map((s) => ({ ...s, y: '0' })) }
	])
		assert.match(why(first, change), /^fail: its counterexample is none/, JSON.stringify(change));
	// To stay in the first state for ever is a behaviour, and mostly not a fair one that breaks the property.
	const stays = failing.map((s) => why(s, { states: answer(s).states.slice(0, 1), back: 1 }));
	for (const reason of [/it is not fair/, /the property holds for it/])
		assert.ok(stays.filter((r) => reason.test(r)).length >= 5, `${reason}`);
});

for (const [name, said] of Object.entries({
	'says that every model holds': '{ verdict: "holds" }',
	'refuses every model': '{ end: "refused", error: "TLC internals" }',
	'finds every model senseless': '{ end: "error", kind: "evaluation", message: "x" }'
})) {
	test(`no TLA+ gate passes with an engine that ${name}`, () => {
		const r = run(['16', '17'], {
			SVELTE_TLA_ENGINE: fake(`tla-${name.replaceAll(' ', '-')}`, `for (const j of jobs) say(j, ${said});`)
		});
		assert.equal(r.status, 1);
		const counts = [...r.stdout.matchAll(/, (\d+) not$/gm)].map((m) => +m[1]);
		assert.ok(counts.length === 2 && counts.every((n) => n > 100), r.stdout);
	});
}

test('a share is never called done, and an empty or odd share is an error', () => {
	for (const part of ['0.5/1', '1/1', '9999/9999', '99999999/100000000', '-1/2', '0/0', 'x'])
		assert.notEqual(run(['4', '--part', part]).status, 0, part);
	const empty = run(['4', '--part', '9998/9999', '--engine', 'v8']);
	assert.doesNotMatch(empty.stdout, /^done/m);
	const v8 = run(['4', '--part', '7/900', '--engine', 'v8'], { WORKERS: '1' });
	assert.equal(v8.status, 0, v8.stdout);
	assert.doesNotMatch(v8.stdout, /^done|gates pass/m);
	assert.match(v8.stdout, /^V8 agrees .*part 7\/900/m);
});

test('a known difference that is gone is noticed, unless the page is unsteady', () => {
	const ids = new Set(['a', 'b', 'c']),
		gone = (unsteady) => compare([['a', 'x']], ['a', 'b'], ids, new Set(unsteady)).map(([id]) => id);
	assert.deepEqual(gone([]), ['b']);
	assert.deepEqual(gone(['b']), []);
	assert.deepEqual(
		compare([['c', 'x']], ['a'], ids, new Set(['a'])).map(([id]) => id),
		['c']
	);
});

for (const after of [0.1, 0.3, 0.5, 1.5])
	test(
		`if Chrome dies after ${after} s, it is started again and every page is still answered`,
		{ skip: !process.env.CHROME && 'set CHROME' },
		async () => {
			const differs = new Set(
				Object.values(JSON.parse(readFileSync(new URL('page/chrome-known.json', import.meta.url), 'utf8'))).flat()
			);
			const counter = join(dir, `started-${after}`),
				fragile = join(dir, `fragile-${after}`),
				jobs = page.prepare(
					suite('wpt'),
					[7, 8]
						.flatMap((i) => page_list.list(i))
						.filter((t) => t.url.startsWith('/dom/nodes/') && !t.refuse?.length && !differs.has(t.url))
						.slice(0, 40),
					join(dir, `fragile-pages-${after}`)
				);
			writeFileSync(counter, '');
			writeFileSync(
				fragile,
				`#!/bin/bash\necho >> '${counter}'\nif [ "$(wc -l < '${counter}')" = 1 ]; then (exec >/dev/null 2>&1; sleep ${after}; kill -9 $$) & fi\nexec '${process.env.CHROME}' "$@"\n`,
				{ mode: 0o755 }
			);
			const { chrome } = await import('./page/chrome.mjs'),
				answers = await chrome(
					jobs.map((j) => j.job),
					{},
					fragile
				),
				by_id = new Map(answers.map((a) => [a.id, a]));
			assert.equal(readFileSync(counter, 'utf8').length, 2, 'Chrome was not started twice');
			assert.equal(answers.length, jobs.length);
			assert.deepEqual(
				jobs.filter((j) => page.decide(j, by_id.get(j.job.id)) !== 'pass').map((j) => j.test.url ?? j.test.canary.name),
				[]
			);
		}
	);

test(
	'the committed engine is not taken for more than it is',
	{ skip: !process.env.SVELTE_TLA_ENGINE && 'set SVELTE_TLA_ENGINE' },
	() => {
		// It has nothing for item 17 yet.
		const none = run(['17', '--part', '7/400']);
		assert.equal(none.status, 1);
		assert.match(none.stdout, /NOT DONE +17 .*the engine stopped with 2/);
		// It passes this share of item 5, which lacks tests that the design asks for.
		const share = run(['5', '--part', '7/400']);
		assert.equal(share.status, 1);
		assert.match(share.stdout, /NOT DONE +5 .* 0 not\n/);
		assert.match(share.stdout, /not written yet/);
		assert.match(share.stdout, /for part 7\/400 only/);
	}
);

test('a run that needs tail calls has to overflow the stack in the own engine', () => {
	const jobs = JSON.parse(readFileSync(new URL('test262/v8-known.json', import.meta.url), 'utf8'))
		['V8 has no tail calls'].slice(0, 2)
		.map((id) => ({ mark: 'end', job: { id }, run: { id, mode: 'strict', flags: [], refusals: [], negative: null } }));
	const answers = (error) =>
		new Map(
			jobs.map((j) => [
				j.job.id,
				{ id: j.job.id, end: error ? 'runtime' : 'done', error, message: 'Maximum call stack size exceeded', printed: ['end'] }
			])
		);
	const bad = (error, must_refuse) => judge(jobs, answers(error), { must_refuse }).bad.length;
	assert.deepEqual([bad('RangeError', true), bad('TypeError', true), bad(null, true)], [0, 2, 2]);
	assert.deepEqual([bad('RangeError', false), bad(null, false)], [2, 0]);
});

test(
	'an engine whose front end cannot start says so, and at once',
	{ skip: !process.env.SVELTE_TLA_ENGINE && 'set SVELTE_TLA_ENGINE' },
	() => {
		const root = join(dir, 'no-front-end'),
			engine = dirname(process.env.SVELTE_TLA_ENGINE);
		for (const part of ['engine', 'lib', 'page', 'data'])
			cpSync(join(engine, part), join(root, 'engine', part), { recursive: true });
		cpSync(join(engine, '../front'), join(root, 'front'), { recursive: true, filter: (f) => !f.includes('node_modules') });
		writeFileSync(join(root, 'a.js'), 'print(1);');
		const r = spawnSync(join(root, 'engine/engine'), ['run', join(root, 'a.js')], { encoding: 'utf8', timeout: 10_000 });
		assert.equal(r.error, undefined);
		assert.match(r.stdout + r.stderr, /Was npm ci run in front\/\?[^]*acorn/);
	}
);
