// Svelte's own tests that run components or runtime code, and what is expected of each.
// The list is a committed file, made from a run of Svelte's own test runner by record.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Test files that only look at compiler output. The compiler runs unmodified, so there is nothing of ours in them. */
export const compiler_only = [
	/^tests\/(compiler-errors|migrate|parser-legacy|parser-modern|preprocess|print|snapshot|sourcemaps|validator)\/test\.ts$/,
	/^tests\/(compile-ast|css-hash|css-parse)\.test\.ts$/,
	/^src\/compiler\//,
	/^scripts\//
];

/** The ways Svelte's tests are run. Each changes what the compiler puts out. */
export const settings = ['default', 'no-async', 'tree'];

/** Tests that Svelte's own runner fails at the pinned commit, in a setting that Svelte does not test itself. The compiler
 *  gives the wrong component there, so an engine that runs it faithfully fails too, with the same error. */
export const fails_in_svelte = ['tree|tests/runtime-legacy/test.ts|attribute-casing (dom)'];

/** This one shuffles a list at random. If the first list comes out empty, it makes one check fewer. The list holds the
 *  larger number. */
export const one_fewer_by_chance = /^each-block-random-permute \(/;

/** Planted samples with a known answer, as { file, name }. Most contain a mistake that a working engine has to notice.
 *  Each of Svelte's harnesses has some, because each checks results in its own way. */
const planted = join(import.meta.dirname, 'canaries');
export const canary_samples = readdirSync(planted, { recursive: true })
	.filter((f) => /samples\/[^/]+$/.test(f))
	.map((f) => ({ file: `tests/${f.split('/')[0]}/test.ts`, name: f.split('/').at(-1) }));
/** Two of them pass in one setting only. An engine that ignores the settings gets them wrong. */
export const canary_passes = (name, setting) =>
	name.startsWith('canary-pass ') ||
	name.startsWith(`canary-passes-${{ tree: 'with-tree', 'no-async': 'without-async' }[setting]} `);
export const is_canary = (name) => /(^| > )canary-/.test(name);

/** Every test, as { id, setting, file, name, want, detail }. `detail` is the number of checks a passing test makes, or
 *  the error a failing one gives. A test that Svelte skips is listed, and an engine is not given it. */
export function list(recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'tests.json'), 'utf8'))) {
	const all = [];
	for (const setting of settings) {
		if (!recorded.settings[setting]) throw new Error(`no list for the setting ${setting}`);
		for (const [file, tests] of Object.entries(recorded.settings[setting])) {
			for (const [want, names] of Object.entries(tests)) {
				for (const [name, detail] of Object.entries(names)) {
					all.push({ id: `${setting}|${file}|${name}`, setting, file, name, want, detail });
				}
			}
		}
	}
	return all;
}

/** Reads an engine's answers: { id, end, checks, error, message } for each test. Anything out of place is an error. */
export function read_answers(answers, tests) {
	const asked = new Set(tests.map((t) => t.id)),
		seen = new Map();
	for (const a of answers) {
		if (!asked.has(a?.id)) throw new Error(`the engine answered a test it was not given: ${JSON.stringify(a)?.slice(0, 80)}`);
		if (seen.has(a.id)) throw new Error(`the engine answered ${a.id} twice`);
		const well_formed =
			a.end === 'done' ? Number.isInteger(a.checks) : ['threw', 'refused'].includes(a.end) && typeof a.error === 'string';
		if (!well_formed) throw new Error(`the engine's answer to ${a.id} is malformed`);
		seen.set(a.id, a);
	}
	return seen;
}

/** Reasons the gate does not pass. A test passes if it ended without an error after exactly as many checks as in
 *  Svelte's own run. A failed check is not counted, so an engine that loses its error gets the number wrong, and so does
 *  one that leaves out a check without noticing. No refusal is allowed. */
export function judge(tests, seen) {
	const bad = [],
		count = { pass: 0, fail: 0, fails_in_svelte: 0 };
	for (const t of tests) {
		if (t.want === 'skip') continue;
		const a = seen.get(t.id);
		const got = !a ? 'no answer' : a.end === 'done' ? `${a.checks} checks` : `${a.end}: ${a.error}: ${a.message}`;
		const ok =
			t.want === 'pass'
				? a?.end === 'done' && (a.checks === t.detail || (one_fewer_by_chance.test(t.name) && a.checks === t.detail - 1))
				: a?.end === 'threw' && a.error === t.detail;
		if (ok) count[t.want]++;
		else
			bad.push([
				t.id,
				`wanted ${t.want === 'pass' ? `${t.detail} checks` : `to fail with ${t.detail}`}, got ${got}`.slice(0, 200)
			]);
	}
	return { bad, count };
}
