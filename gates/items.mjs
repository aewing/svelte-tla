// The 25 items of section 13 of the design, and the gate that decides when each is done.
// `gates` are functions that run a check and give { problems, summary, note }. Some can also be run with a real engine,
// their `reference`, to show that a correct engine passes. `missing` names checks that the design asks for and nobody has
// written. An item with anything missing never passes.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cache, suite } from '../toolchain/get.mjs';
import { engines, product } from './engines.mjs';
import * as page_judge from './page/judge.mjs';
import * as page_list from './page/list.mjs';
import * as svelte from './svelte/list.mjs';
import { judge, prepare, read_answers } from './test262/judge.mjs';
import { folders_left_out, list } from './test262/list.mjs';
import { find_text } from './test262/text.mjs';
import * as tlc from './tla/judge.mjs';

/** Which item runs which folder of test262. */
const test262_folders = { 4: ['language', 'harness'], 5: ['built-ins', 'annexB', 'intl402'] };

/** Differences of a real engine that are known, by cause. Some depend on the processor. */
const known_differences = (file) =>
	Object.entries(JSON.parse(readFileSync(join(import.meta.dirname, file), 'utf8'))).flatMap(([why, ids]) =>
		(/^only on (\w+):/.exec(why)?.[1] ?? process.arch) === process.arch ? ids : []
	);
/** What is wrong with a real engine's results: everything that is not a known difference, and known ones that are gone.
 *  `unsteady` are those that pass at one time and fail at another. */
export function compare(bad, known, ids, unsteady = new Set()) {
	const listed = new Set(known),
		failed = new Set(bad.map(([id]) => id)),
		problems = bad.filter(([id]) => !listed.has(id));
	for (const id of listed)
		if (ids.has(id) && !failed.has(id) && !unsteady.has(id)) problems.push([id, 'listed as a known difference, but it passes']);
	return problems;
}
const scratch_folder = () => {
	mkdirSync(cache, { recursive: true });
	return mkdtempSync(join(cache, 'gate-'));
};

const test262 = (item) =>
	Object.assign(
		async ({ engine, part, parts }) => {
			const dir = suite('test262'),
				reference = engine === 'v8';
			const claimed = new Set([...Object.values(test262_folders).flat(), ...Object.keys(folders_left_out)]);
			const stray = readdirSync(join(dir, 'test')).filter((f) => !claimed.has(f));
			if (stray.length) throw new Error(`no gate says what happens to these folders of test262: ${stray.join(', ')}`);

			const { runs: listed, left_out } = list(dir, test262_folders[item]),
				known = new Set(known_differences('test262/v8-known.json'));
			// The engine hands calls that depend on a language to V8, so it is not asked for the answers that V8 gets wrong.
			const by_host = (r) => r.id.startsWith('intl402/') && known.has(r.id) && !r.refusals.length && !r.runs_text;
			const all = reference ? listed : listed.filter((r) => !by_host(r)),
				runs = all.filter((_, i) => i % parts === part);
			if (!runs.length) throw new Error('nothing to run');
			const scratch = scratch_folder();
			try {
				const { jobs } = prepare(dir, runs, scratch);
				const seen = read_answers(await engines[engine](jobs.map((j) => j.job)), jobs);
				const { bad, count } = judge(jobs, seen, { must_refuse: !reference });
				const problems = reference ? compare(bad, known, new Set(runs.map((r) => r.id))) : bad;
				if (reference) {
					// The list of runs that have to be refused excuses an engine from them, so it is worked out again every time.
					const real = jobs.filter((j) => !j.run.want),
						found = await find_text(real, seen);
					for (const { run } of real)
						if (run.runs_text !== found.has(run.id))
							problems.push([
								run.id,
								run.runs_text ? 'listed as running text as code, but does not' : 'runs text as code, but is not listed'
							]);
				}
				const names = [...left_out]
					.sort()
					.map(([f, n]) => `${f} (${n})`)
					.join(', ');
				return {
					problems,
					summary: `${runs.length} runs, ${count.pass} passed, ${count.refused} refused as allowed, ${bad.length} not`,
					note: [
						names && `left out, not in the standard yet, and V8 passes less than half of their tests: ${names}`,
						all.length < listed.length &&
							`not asked, because V8 answers calls that depend on a language and gets these wrong: ${listed.length - all.length} runs`
					]
						.filter(Boolean)
						.join('. ')
				};
			} finally {
				rmSync(scratch, { recursive: true });
			}
		},
		{ reference: 'v8' }
	);

const pages = (item) =>
	Object.assign(
		async ({ engine, part, parts }) => {
			const tests = page_list.list(item).filter((_, i) => i % parts === part),
				reference = engine === 'chrome';
			if (!tests.length) throw new Error('nothing to run');
			const scratch = scratch_folder(),
				seen_in_chrome = {};
			try {
				const jobs = page_judge.prepare(suite('wpt'), tests, scratch),
					ask = jobs.map((j) => j.job);
				const seen = read_answers(await engines[engine](ask, {}, 'page'), jobs),
					against = () => page_judge.judge(jobs, seen),
					unsteady = new Set(
						JSON.parse(readFileSync(join(import.meta.dirname, 'page/chrome-known.json'), 'utf8'))[page_list.unsteady]
					);
				const different = (bad) =>
					compare(bad, known_differences('page/chrome-known.json'), new Set(tests.map((t) => t.url)), unsteady);
				let { bad, count } = against(),
					problems = reference ? different(bad) : bad;
				// Some pages depend on how busy the machine is, so Chrome gets more tries. What the list says has to be what Chrome does in
				// one of them. The engine has no such excuse.
				const more = 4;
				for (let i = 0; reference && problems.length && i < more; i++) {
					const unlike = new Set(problems.map(([url]) => url)),
						again = jobs.filter((j) => unlike.has(j.test.url));
					for (const [id, a] of read_answers(await engines.chrome(again.map((j) => j.job)), again)) seen.set(id, a);
					({ bad, count } = against());
					problems = different(bad);
				}
				let as_chrome = 0;
				if (!reference) {
					// Chrome fails some pages, too. Where it does, the engine has to give exactly what Chrome gives, and Chrome is asked each time.
					// Without a Chrome to ask, nothing is excused.
					const known = JSON.parse(readFileSync(join(import.meta.dirname, 'page/chrome-known.json'), 'utf8')),
						fails = new Set(known[page_list.fails_in_chrome]),
						wrong = new Map(bad.filter(([url, why]) => fails.has(url) && why.startsWith('fail')));
					const again = process.env.CHROME ? jobs.filter((j) => wrong.has(j.test.url)) : [],
						there = again.length ? read_answers(await engines.chrome(again.map((j) => j.job)), again) : new Map();
					for (const j of again) {
						const own = seen.get(j.job.id),
							chrome = there.get(j.job.id),
							got = page_judge.failed(j, own),
							want = page_judge.failed(j, chrome),
							same = got.length === want.length && got.every((name) => want.includes(name));
						if (chrome?.end !== 'done' || !same) continue;
						// A refusal at the end leaves a page refused, and what came before that was right.
						if (own.end === 'refused') {
							const may = j.test.refuse.includes(own.error);
							wrong.set(j.test.url, may ? null : `refused: ${own.error}`);
							if (may) (count.refused++, (count.excused += j.test.asked));
						} else if (page_judge.decide(j, own) === page_judge.decide(j, chrome)) {
							wrong.set(j.test.url, null);
							as_chrome++;
						}
					}
					problems = problems.map(([url, why]) => [url, wrong.has(url) ? wrong.get(url) : why]).filter(([, why]) => why !== null);
				}
				if (reference) {
					// What a test may be refused for excuses an engine from it, so that is worked out again every time.
					const watch = async (some) =>
							read_answers(
								await engines.chrome(
									some.map((j) => j.job),
									{ watching: true }
								),
								some
							),
						verdicts = new Map(bad),
						real = jobs.filter((j) => !j.test.canary);
					const unlisted = ({ test, job }) => {
						const used = watched.get(job.id)?.used,
							listed = test.refuse;
						if (!used) return ['could not be watched'];
						return [
							...listed
								.filter((name) => !used.includes(name) && !unsteady.has(test.url))
								.map((name) => `may be refused as ${name}, but does not use it`),
							...used.filter((name) => !listed.includes(name)).map((name) => `uses what is refused as ${name}, but is not listed`)
						];
					};
					const watched = await watch(jobs);
					for (let i = 0; i < more; i++) {
						const unlike = real.filter((j) => unlisted(j).length);
						if (unlike.length) for (const [id, a] of await watch(unlike)) watched.set(id, a);
					}
					for (const j of real) {
						const { test, job, mark } = j;
						seen_in_chrome[test.url] = {
							used: watched.get(job.id)?.used ?? null,
							names: test.names,
							verdict: verdicts.get(test.url) ?? 'pass',
							failed: page_judge.failed({ test, mark }, seen.get(job.id))
						};
						for (const why of unlisted(j)) problems.push([test.url, why]);
					}
				}
				const subtests = tests.reduce((n, t) => n + t.asked, 0);
				return {
					problems,
					seen: seen_in_chrome,
					summary: `${tests.length} pages with ${subtests} subtests, ${count.pass} passed, ${count.refused} with ${count.excused} subtests refused as allowed, ${as_chrome ? `${as_chrome} failed as in Chrome, ` : ''}${problems.length} not`
				};
			} finally {
				rmSync(scratch, { recursive: true });
			}
		},
		{ reference: 'chrome' }
	);
/** An allowed refusal still leaves something unchecked, so what the engine does refuse has to be committed and reviewed. */
const refusals_reviewed = 'the committed list of pages that the engine refuses';

const conformance = async ({ engine, part, parts }) => {
	if (engine !== 'product') throw new Error('the "Svelte tests" workflow compares this gate with Svelte\'s own run');
	const harness = join(
		dirname(process.env.SVELTE_TLA_ENGINE ?? join(import.meta.dirname, '../engine/engine')),
		'../front/harness'
	);
	if (existsSync(harness) && !existsSync(join(harness, 'node_modules')))
		throw new Error(`the packages that Svelte's tests use are missing. Run npm ci in ${harness}`);
	const all = svelte.list().filter((_, i) => i % parts === part),
		tests = all.filter((t) => t.want !== 'skip'),
		// Node names files by where they really are, and the folder of the suites can be a link.
		root = realpathSync(join(suite('svelte'), 'packages/svelte'));
	if (!tests.length) throw new Error('nothing to run');
	const seen = svelte.read_answers(
		product(
			tests.map(({ id, setting, file, name }) => ({
				id,
				setting,
				root,
				file,
				name,
				canaries: join(import.meta.dirname, 'svelte/canaries')
			})),
			// Each state is written down and read back on the way, so what engine/state.blood forgets shows here.
			{ env: { STATES: '1' } },
			'svelte'
		),
		tests
	);
	const { bad, count } = svelte.judge(tests, seen);
	return {
		problems: bad,
		summary: `${tests.length} tests, ${count.pass} passed, ${count.fail} planted mistakes caught, ${count.fails_in_svelte} failed as in Svelte, ${bad.length} not`,
		note: `skipped by Svelte itself: ${all.length - tests.length}`
	};
};

/** The evaluator for TLA+ has to give the answers that TLC gave when they were recorded. The "TLA+ tests" workflow asks TLC again. */
const tla =
	(item) =>
	async ({ engine, part, parts }) => {
		if (engine !== 'product') throw new Error('the "TLA+ tests" workflow compares the recorded answers with TLC');
		const models = tlc.list(item).filter((_, i) => i % parts === part);
		if (!models.length) throw new Error('nothing to run');
		const scratch = scratch_folder();
		try {
			const jobs = await tlc.prepare(models, scratch),
				{ bad, count } = tlc.judge(
					jobs,
					tlc.read_answers(
						product(
							jobs.map((j) => j.job),
							{},
							'tla'
						),
						jobs
					)
				);
			return {
				problems: bad,
				summary: `${models.length} models, ${count.pass} as TLC says, ${count.refused} refused as allowed, ${bad.length} not`
			};
		} finally {
			rmSync(scratch, { recursive: true });
		}
	};

const none = ['the gate'];
export const items = [
	{ id: 1, title: 'Repository and gates', missing: none },
	{ id: 2, title: 'Calibration set', missing: none },
	{ id: 3, title: 'Front end', missing: none },
	{ id: 4, title: 'Engine core', gates: [test262(4)], missing: [] },
	{
		id: 5,
		title: 'Built-ins',
		gates: [test262(5), pages(5)],
		missing: ['RegExp.$1 and the like, which browsers have and test262 does not cover', refusals_reviewed]
	},
	{ id: 6, title: 'Snapshots and normalised states', missing: none },
	{ id: 7, title: 'DOM tree and HTML parsing', gates: [pages(7)], missing: [refusals_reviewed] },
	{ id: 8, title: 'Events, forms, focus, media, observers, accessible names', gates: [pages(8)], missing: [refusals_reviewed] },
	{
		id: 9,
		title: 'Time',
		gates: [pages(9)],
		missing: ['the web platform tests of CSS transitions and animations, which are not recorded yet', refusals_reviewed]
	},
	{
		id: 10,
		title: 'Svelte conformance',
		gates: [conformance],
		missing: ['the agreement check of item 6, switched on during these tests']
	},
	{ id: 11, title: 'Spec language', missing: none },
	{ id: 12, title: 'Explorer', missing: none },
	{ id: 13, title: 'Environment', missing: none },
	{ id: 14, title: 'Built-in properties and spec checks', missing: none },
	{ id: 15, title: 'Refinement and independence', missing: none },
	{
		id: 16,
		title: 'TLA+ modules',
		gates: [tla(16)],
		missing: ['components checked against TLA+ modules, in the calibration set']
	},
	{
		id: 17,
		title: 'Temporal logic',
		gates: [tla(17)],
		missing: [
			'a check of the counterexamples to temporal properties of the models that are not random',
			"the calibration set's temporal properties with and without reductions",
			'a test for each rule in 7.3 and 8.2 of the design'
		]
	},
	{ id: 18, title: 'Symbolic execution', missing: none },
	{ id: 19, title: 'Bit-level solver', missing: none },
	{ id: 20, title: 'Invariants and lists', missing: none },
	{ id: 21, title: 'Certificates', missing: none },
	{ id: 22, title: 'Replay and certify', missing: none },
	{ id: 23, title: 'Command line, reports, trace viewer', missing: none },
	{ id: 24, title: 'Fault planting', missing: none },
	{ id: 25, title: 'Documentation, packaging, performance', missing: none }
];
