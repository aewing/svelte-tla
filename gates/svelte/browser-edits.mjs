// What has to change in Svelte's harness for real browsers, so that the checks made in the page are counted: for each file,
// texts and what replaces them.
const counted = (f) => {
	const name = f.split('(')[0];
	return [
		`export function ${f} {`,
		`export function ${name}(...args) {\n\tconst result = counted_${name}(...args);\n\tglobalThis.__checks = (globalThis.__checks ?? 0) + 1;\n\treturn result;\n}\n\nfunction counted_${f} {`
	];
};
export const browser_edits = {
	'assert.js': [
		'deepEqual(a, b, message)',
		'equal(a, b, message)',
		'ok(condition, message)',
		'htmlEqual(actual, expected, message)'
	].map(counted),
	'driver.js': [
		[
			'export default async function (target) {',
			'export default async function (target) {\n\tawait run(target);\n\treturn globalThis.__checks ?? 0;\n}\n\n/** @param {HTMLElement} target */\nasync function run(target) {'
		]
	],
	'test.ts': [
		['if (test_result) console.log(test_result);', '(globalThis as any).__add_checks(test_result);'],
		// These run side by side, which would mix up whose checks are whose.
		["describe.concurrent(\n\t'runtime-browser',", "describe(\n\t'runtime-browser',"],
		["describe.concurrent(\n\t'custom-elements',", "describe(\n\t'custom-elements',"]
	]
};
