// node gates/svelte/instrument.mjs SVELTE_CHECKOUT
// Prepares a checkout of Svelte for recording: adds the planted samples, and counts the checks each test makes.
// Changes no test and nothing in Svelte itself. Every edit fails if the text it expects is not there exactly once.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2], tests = join(root, 'packages/svelte/tests');
const edit = (file, pairs) => {
	let text = readFileSync(file, 'utf8');
	for (const [from, to] of pairs) {
		if (text.split(from).length !== 2) throw new Error(`${file}: expected once: ${from}`);
		text = text.replace(from, () => to);
	}
	writeFileSync(file, text);
};
cpSync(join(import.meta.dirname, 'canaries'), join(tests, 'runtime-runes/samples'), { recursive: true });
cpSync(join(import.meta.dirname, 'count.js'), join(root, 'count-checks.js'));
edit(join(root, 'vitest.config.js'), [
	['\t\ttestTimeout: 30_000,', `\t\ttestTimeout: 30_000,\n\t\tsetupFiles: [path.resolve('count-checks.js')],`]
]);
edit(join(tests, 'runtime-browser/assert.js'), [
	'deepEqual(a, b, message)', 'equal(a, b, message)', 'ok(condition, message)', 'htmlEqual(actual, expected, message)'
].map((f) => [`export function ${f} {`, `export function ${f} {\n\tglobalThis.__checks = (globalThis.__checks ?? 0) + 1;`]));
edit(join(tests, 'runtime-browser/driver.js'), [[
	'export default async function (target) {',
	'export default async function (target) {\n\tawait run(target);\n\treturn globalThis.__checks ?? 0;\n}\n\n/** @param {HTMLElement} target */\nasync function run(target) {'
]]);
edit(join(tests, 'runtime-browser/test.ts'), [
	['if (test_result) console.log(test_result);', '(globalThis as any).__add_checks(test_result);'],
	// These run side by side, which would mix up whose checks are whose.
	["describe.concurrent(\n\t'runtime-browser',", "describe(\n\t'runtime-browser',"],
	["describe.concurrent(\n\t'custom-elements',", "describe(\n\t'custom-elements',"]
]);
