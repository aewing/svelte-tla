// The 25 items of section 13 of the design, and the gate that decides when each is done.
// `missing` names checks that the design asks for and nobody has written. An item with anything missing never passes.
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { cache, suite } from '../toolchain/get.mjs';
import { engines, product } from './engines.mjs';
import * as svelte from './svelte/list.mjs';
import { judge, prepare, read_answers } from './test262/judge.mjs';
import { folders_left_out, list } from './test262/list.mjs';
import { find_text } from './test262/text.mjs';

/** Which item runs which folder of test262. */
const test262_folders = { 4: ['language', 'harness'], 5: ['built-ins', 'annexB'] };
const test262_missing = { intl402: 5 };

const test262 = (item) => async ({ engine, part, parts, known }) => {
	const dir = suite('test262'), reference = engine === 'v8';
	const claimed = new Set([...Object.values(test262_folders).flat(), ...Object.keys(test262_missing), ...Object.keys(folders_left_out)]);
	const stray = readdirSync(join(dir, 'test')).filter((f) => !claimed.has(f));
	if (stray.length) throw new Error(`no gate says what happens to these folders of test262: ${stray.join(', ')}`);

	const { runs: all, left_out } = list(dir, test262_folders[item]), runs = all.filter((_, i) => i % parts === part);
	if (!runs.length) throw new Error('nothing to run');
	mkdirSync(cache, { recursive: true });
	const scratch = mkdtempSync(join(cache, 'gate-'));
	try {
		const { jobs } = prepare(dir, runs, scratch);
		const seen = read_answers(await engines[engine](jobs.map((j) => j.job)), jobs);
		const { bad, count } = judge(jobs, seen, { must_refuse: !reference });
		const listed = new Set(reference ? known : []), failed = new Set(bad.map(([id]) => id)), ids = new Set(runs.map((r) => r.id));
		const problems = bad.filter(([id]) => !listed.has(id));
		for (const id of listed) if (ids.has(id) && !failed.has(id)) problems.push([id, 'listed as a known difference, but it passes']);
		if (reference) {
			// The list of runs that have to be refused excuses an engine from them, so it is worked out again every time.
			const real = jobs.filter((j) => !j.run.want), found = await find_text(real, seen);
			for (const { run } of real) if (run.runs_text !== found.has(run.id)) problems.push([run.id, run.runs_text ? 'listed as running text as code, but does not' : 'runs text as code, but is not listed']);
		}
		const names = [...left_out].sort().map(([f, n]) => `${f} (${n})`).join(', ');
		return {
			problems, summary: `${runs.length} runs, ${count.pass} passed, ${count.refused} refused as allowed, ${bad.length} not`,
			note: names && `left out, not in the standard yet, and V8 passes less than half of their tests: ${names}`
		};
	} finally { rmSync(scratch, { recursive: true }); }
};

const conformance = async ({ engine, part, parts }) => {
	if (engine !== 'product') throw new Error('the "Svelte tests" workflow compares this gate with Svelte\'s own run');
	const all = svelte.list().filter((_, i) => i % parts === part), tests = all.filter((t) => t.want !== 'skip'), root = join(suite('svelte'), 'packages/svelte');
	if (!tests.length) throw new Error('nothing to run');
	const seen = svelte.read_answers(product('svelte', tests.map(({ id, setting, file, name }) => ({ id, setting, root, file, name, canaries: join(import.meta.dirname, 'svelte/canaries') }))), tests);
	const { bad, count } = svelte.judge(tests, seen);
	return {
		problems: bad,
		summary: `${tests.length} tests, ${count.pass} passed, ${count.fail} planted mistakes caught, ${count.fails_in_svelte} failed as in Svelte, ${bad.length} not`,
		note: `skipped by Svelte itself: ${all.length - tests.length}`
	};
};

const none = ['the gate'];
export const items = [
	{ id: 1, title: 'Repository and gates', missing: none },
	{ id: 2, title: 'Calibration set', missing: none },
	{ id: 3, title: 'Front end', missing: none },
	{ id: 4, title: 'Engine core', gate: test262(4), missing: [] },
	{ id: 5, title: 'Built-ins', gate: test262(5), missing: ['the URL platform tests', 'test262 for Intl (intl402)', 'RegExp.$1 and the like, which browsers have and test262 does not cover'] },
	{ id: 6, title: 'Snapshots and normalised states', missing: none },
	{ id: 7, title: 'DOM tree and HTML parsing', missing: none },
	{ id: 8, title: 'Events, forms, focus, media, observers, accessible names', missing: none },
	{ id: 9, title: 'Time', missing: none },
	{ id: 10, title: 'Svelte conformance', gate: conformance, missing: ['the agreement check of item 6, switched on during these tests'] },
	{ id: 11, title: 'Spec language', missing: none },
	{ id: 12, title: 'Explorer', missing: none },
	{ id: 13, title: 'Environment', missing: none },
	{ id: 14, title: 'Built-in properties and spec checks', missing: none },
	{ id: 15, title: 'Refinement and independence', missing: none },
	{ id: 16, title: 'TLA+ modules', missing: none },
	{ id: 17, title: 'Temporal logic', missing: none },
	{ id: 18, title: 'Symbolic execution', missing: none },
	{ id: 19, title: 'Bit-level solver', missing: none },
	{ id: 20, title: 'Invariants and lists', missing: none },
	{ id: 21, title: 'Certificates', missing: none },
	{ id: 22, title: 'Replay and certify', missing: none },
	{ id: 23, title: 'Command line, reports, trace viewer', missing: none },
	{ id: 24, title: 'Fault planting', missing: none },
	{ id: 25, title: 'Documentation, packaging, performance', missing: none }
];
