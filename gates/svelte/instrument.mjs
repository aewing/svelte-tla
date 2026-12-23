// node gates/svelte/instrument.mjs SVELTE_CHECKOUT
// Prepares a checkout of Svelte for recording: adds the planted samples, and counts the checks each test makes.
// Changes no test of Svelte's and nothing in Svelte itself. Every edit fails if the text it expects is not there exactly once.
import { appendFileSync, cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { browser_edits } from './browser-edits.mjs';
import { compiler_only } from './list.mjs';

const root = process.argv[2],
	tests = join(root, 'packages/svelte/tests');
const edit = (file, pairs) => {
	let text = readFileSync(file, 'utf8');
	for (const [from, to] of pairs) {
		if (text.split(from).length !== 2) throw new Error(`${file}: expected once: ${from}`);
		text = text.replace(from, () => to);
	}
	writeFileSync(file, text);
};
cpSync(join(import.meta.dirname, 'canaries'), tests, { recursive: true });
cpSync(join(import.meta.dirname, 'count.js'), join(root, 'count-checks.js'));
cpSync(join(import.meta.dirname, 'unhandled.js'), join(root, 'unhandled.js'));
// Test files without samples get a mistake of their own.
const svelte = join(root, 'packages/svelte');
for (const folder of ['src', 'tests'])
	for (const f of readdirSync(join(svelte, folder), { recursive: true }).sort()) {
		const file = join(folder, f);
		const plain = f.endsWith('/test.ts') && !existsSync(join(svelte, dirname(file), 'samples'));
		if (!(f.endsWith('.test.ts') || plain) || /samples/.test(dirname(f)) || compiler_only.some((p) => p.test(file))) continue;
		appendFileSync(
			join(svelte, file),
			"\n(await import('vitest')).test('canary-appended', async () => {\n\tawait null;\n\t(await import('vitest')).expect(1).toBe(2);\n});\n"
		);
	}
edit(join(root, 'vitest.config.js'), [
	['\t\ttestTimeout: 30_000,', `\t\ttestTimeout: 30_000,\n\t\tsetupFiles: [path.resolve('count-checks.js')],`]
]);
for (const [file, changes] of Object.entries(browser_edits)) edit(join(tests, 'runtime-browser', file), changes);
