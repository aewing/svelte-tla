// node outputs.mjs [NAME...]
// Checks the specs that the pages show and keeps what was printed in outputs/, from where the pages read it. This needs the engine
// (SVELTE_TLA_ENGINE), Chrome (CHROME), and `npm ci` in front/ and examples/.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'),
	to = join(import.meta.dirname, 'outputs'),
	/** Each spec, and what else is on the command line. */
	runs = {
		Checkout: [],
		CheckoutWithoutRule: [],
		Fixed: [],
		SaveNote: [],
		SaveNoteFixed: [],
		Quantity: [],
		Search: [],
		SearchFixed: ['--states', '3000'],
		Status: [],
		SaveEnds: [],
		Tags: [],
		Menu: [],
		Price: [],
		Feedback: [],
		Comments: [],
		Counter: ['--states', '500']
	},
	names = process.argv.slice(2);

// As in a project of a reader, where they are in src/.
const project = mkdtempSync(join(tmpdir(), 'svelte-tla-outputs-'));
try {
	cpSync(join(root, 'examples/guide'), join(project, 'src'), { recursive: true });
	for (const file of ['Fixed.svelte', 'Fixed.spec.ts']) cpSync(join(root, 'examples/checkout', file), join(project, 'src', file));
	symlinkSync(join(root, 'examples/node_modules'), join(project, 'node_modules'));
	writeFileSync(join(project, 'package.json'), '{ "type": "module" }');
	mkdirSync(to, { recursive: true });
	for (const [name, more] of Object.entries(runs)) {
		if (names.length && !names.includes(name)) continue;
		const args = ['check', `src/${name}.spec.ts`, ...more],
			{ stdout, stderr, status } = spawnSync(process.execPath, [join(root, 'cli/svelte-tla.mjs'), ...args], {
				cwd: project,
				encoding: 'utf8',
				timeout: 120000
			});
		if (stderr || !stdout) throw new Error(`${name}: ${stderr || status}`);
		writeFileSync(join(to, `${name}.txt`), `$ npx svelte-tla ${args.join(' ')}\n${stdout}`);
		console.log(`${name}: ${status}`);
	}
} finally {
	rmSync(project, { recursive: true });
}
