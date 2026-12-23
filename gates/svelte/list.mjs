// Svelte's own tests that run components or runtime code, and what is expected of each.
// The list is a committed file, made from a run of Svelte's own test runner by record.mjs.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Test files that only look at compiler output. The compiler runs unmodified, so there is nothing of ours in them. */
export const compiler_only = [
	/^tests\/(compiler-errors|migrate|parser-legacy|parser-modern|preprocess|print|snapshot|sourcemaps|validator)\/test\.ts$/,
	/^tests\/(compile-ast|css-hash|css-parse)\.test\.ts$/, /^src\/compiler\//, /^scripts\//
];

/** The ways Svelte's tests are run. Each changes what the compiler puts out. */
export const settings = ['default', 'no-async', 'tree'];

/** Tests that Svelte's own runner fails at the pinned commit, in a setting that Svelte does not test itself. */
export const fails_in_svelte = ['tree|tests/runtime-legacy/test.ts|attribute-casing (dom)'];

const file = join(import.meta.dirname, 'tests.json');

/** Planted samples with a known answer. All but one contain a mistake that a working engine has to notice. */
export const canary_samples = readdirSync(join(import.meta.dirname, 'canaries'));
export const canary_passes = (name) => name.startsWith('canary-pass ');

/** Every test, as { id, setting, file, name, want }. A test that Svelte skips or fails itself is listed, and
 *  nothing is asked of it. */
export function list(path = file) {
	if (!existsSync(path)) throw new Error('gates/svelte/tests.json is missing');
	const all = [];
	for (const [setting, files] of Object.entries(JSON.parse(readFileSync(path, 'utf8')).settings)) {
		for (const [name_of_file, tests] of Object.entries(files)) {
			for (const [want, names] of Object.entries(tests)) {
				for (const name of names) all.push({ id: `${setting}|${name_of_file}|${name}`, setting, file: name_of_file, name, want });
			}
		}
	}
	return all;
}

/** Reasons the gate does not pass. Results map a test's id to 'pass' or 'fail: ...'. */
export function judge(tests, results) {
	const bad = [], count = { pass: 0, fail: 0, skip: 0, fails_in_svelte: 0 };
	for (const t of tests) {
		const got = results.get(t.id) ?? 'no result';
		const asked = t.want === 'pass' || t.want === 'fail';
		if (!asked || (t.want === 'fail' ? got.startsWith('fail: ') : got === 'pass')) count[t.want]++;
		else bad.push([t.id, `wanted ${t.want}, got ${got}`]);
	}
	if (!tests.some((t) => t.want === 'fail')) bad.push(['planted samples', 'none in the list']);
	return { bad, count };
}
