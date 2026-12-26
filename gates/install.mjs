// node gates/install.mjs [PACKAGE] [--svelte VERSION] [--without-chrome]
// Without PACKAGE, it makes one.
// Packs the tool, installs it in new projects as a user would, and checks a component with a bug and one without. Each project has
// a preprocessor that makes a third one break its rule, so it only breaks if the preprocessor runs. They say so in a
// svelte.config.js with Vite and without it, and in the vite.config.js of SvelteKit 3.
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { is_newer, tested } from '../front/versions.mjs';

/** What is said of a bug that Chrome has, too. */
const played = 'does the same, step by step',
	{ values, positionals } = parseArgs({
		allowPositionals: true,
		options: { svelte: { type: 'string', default: tested.last }, 'without-chrome': { type: 'boolean', default: false } }
	}),
	root = join(import.meta.dirname, '..'),
	folder = mkdtempSync(join(tmpdir(), 'svelte-tla-install-')),
	preprocess = "{ script: async ({ content }) => ({ code: content.replace('MOST = 1', 'MOST = 9') }) }",
	// As in a project that `sv create` makes.
	runes = "({ filename }) => (filename.split(/[/\\\\]/).includes('node_modules') ? undefined : true)",
	spec_of = (name, most) => `import { spec } from 'svelte-tla';
import Component from './${name}.svelte';
export default spec(Component, { never: ['keys'], invariants: { small: ({ state }) => state.n < ${most} } });`,
	want = [
		['Checkout.spec.ts', 1, ['✗ Violated', '✗ neverChargedTwice', played]],
		['Fixed.spec.ts', 0, ['✓ Verified', '✓ neverChargedTwice', '✓ thanksForWhatWasCharged']],
		['Changed.spec.js', 1, ['✗ Violated', '✗ small']]
	],
	projects = {
		svelte: {
			needs: ['@sveltejs/vite-plugin-svelte@7.4.0', 'vite@8.4.6', 'sass'],
			files: {
				'vite.config.js': `import { svelte } from '@sveltejs/vite-plugin-svelte';
export default { plugins: [svelte(), { name: 'adds-nothing', transform() {} }], define: { __MOST__: 9, 'import.meta.env.LEAST': '0' } };`,
				'.env': 'VITE_STEP=1',
				'svelte.config.js': `export default {
	preprocess: ${preprocess},
	vitePlugin: { dynamicCompileOptions: ({ filename }) => ({ runes: !filename.includes('Old') }) }
};`,
				// `n` is not reactive with runes.
				'src/Runes.svelte': '<script>let n = 0;</script><button onclick={() => (n = 1)}>{n}</button>',
				'src/OldRunes.svelte': '<script>let n = 0;</script><button onclick={() => (n = 1)}>{n}</button>',
				'src/Runes.spec.js': spec_of('Runes', 2),
				'src/OldRunes.spec.js': spec_of('OldRunes', 2),
				'src/Values.svelte': `<script>
	const { PROD, VITE_STEP, LEAST } = import.meta.env;
	const least = import.meta.env.LEAST;
	let n = $state(PROD ? least : 5);
</script>
<button onclick={() => { if (n < __MOST__) n += Number(import.meta.env.VITE_STEP); }}>{n}</button>`,
				'src/Values.spec.js': spec_of('Values', 9),
				// Without a ";", what a value becomes must not go on with the line before.
				'src/pays.js': `let sent = 0
export const total = () => sent
export function pay() {
	const once = () => { sent++; return () => {} }
	const go = once
	import.meta.env.PROD && twice(go)
}
const twice = (go) => { go(); go() }`,
				'src/Lines.svelte': `<script>
	import { pay, total } from './pays.js'
	let n = $state(0)
</script>
<button onclick={() => { if (n === 0) { pay(); n = total() } }}>{n}</button>`,
				'src/Lines.spec.js': spec_of('Lines', 2),
				'src/look.css': '.hidden { display: none; }',
				'src/look.scss': '$no: none; .gone { &.now { display: $no; } }',
				'src/data.json': '{ "most": 1, "not a name": 2 }',
				'src/Imports.svelte': `<script>
	import './look.css';
	import './look.scss';
	import raw from './look.css?raw';
	import address from './look.css?url';
	import picture from './picture.svg';
	import { most } from './data.json';
	class Kept { __MOST__ = 1; }
	let n = $state(0);
	const right = new Kept().__MOST__ === 1 && raw.includes('.hidden') && address.endsWith('.css') && picture.endsWith('.svg');
</script>
<a href="https://svelte.dev/" target="_blank" onclick={() => (n = right ? most - n : 9)}>{n}</a>
<button class="hidden" onclick={() => (n = 9)}>hidden</button>
<button class="gone now" onclick={() => (n = 9)}>hidden</button>`,
				'src/picture.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
				'src/Imports.spec.js': spec_of('Imports', 1),
				'src/All.spec.js': spec_of('Values', 10)
			},
			want: [
				...want,
				['Runes.spec.js', 1, ['✗ the page is out of date']],
				['OldRunes.spec.js', 0, ['✓ Verified', 'the Vite plugin adds-nothing changes nothing here']],
				['Values.spec.js', 1, ['✗ small', '9. click', played]],
				['All.spec.js', 0, ['✓ Verified']],
				['Lines.spec.js', 1, ['✗ small', played]],
				['Imports.spec.js', 1, ['✗ small', '1. click <a> 0', played]]
			]
		},
		sveltekit: {
			needs: ['@sveltejs/kit@3.7.0', '@sveltejs/vite-plugin-svelte@7.4.0', 'vite@8.4.6'],
			files: {
				'vite.config.js': `import { sveltekit } from '@sveltejs/kit/vite';
export default { plugins: [sveltekit({ compilerOptions: { runes: ${runes} }, alias: { $parts: 'src/parts' }, preprocess: ${preprocess} })] };`,
				'src/app.html': '<!doctype html><html><head>%sveltekit.head%</head><body>%sveltekit.body%</body></html>',
				'src/routes/+page.svelte': '<p>page</p>',
				'src/parts/least.js': 'export const least = 0;',
				'src/Alias.svelte': `<script>
	import { browser } from '$app/environment';
	import { least } from '$parts/least.js';
	let n = $state(least);
</script>
<button onclick={() => (n = browser ? 1 - n : 5)}>{n}</button>`,
				'src/Alias.spec.js': `import { spec } from 'svelte-tla';
import Alias from './Alias.svelte';
export default spec(Alias, { invariants: { small: ({ state }) => state.n < 2 } });`
			},
			want: [...want, ['Alias.spec.js', 0, ['✓ Verified', '✓ small']]]
		},
		// Without Vite's config, as in a library.
		library: {
			needs: [],
			files: { 'svelte.config.js': `export default { compilerOptions: { runes: true }, preprocess: ${preprocess} };` },
			want
		}
	},
	changed = {
		'src/Changed.svelte':
			'<script>const MOST = 1; let n = $state(0);</script><button onclick={() => { if (n < MOST) n++; }}>{n}</button>',
		'src/Changed.spec.js': `import { spec } from 'svelte-tla';
import Changed from './Changed.svelte';
export default spec(Changed, { invariants: { small: ({ state }) => state.n < 2 } });`
	};
let failed = false;
/** Runs a program without holding up the others. */
const run = (path, list, options) =>
	new Promise((done) =>
		execFile(path, list, { encoding: 'utf8', ...options }, (e, stdout, stderr) =>
			done({ status: e ? e.code : 0, stdout, stderr })
		)
	);
try {
	const tool = positionals[0]
			? resolve(positionals[0])
			: execFileSync(process.execPath, [join(root, 'toolchain/pack.mjs'), folder], { encoding: 'utf8' }).trim(),
		{ SVELTE_TLA_ENGINE: _, ...env } = process.env;
	const check = async ([name, { needs, files, want }]) => {
		const project = join(folder, name);
		cpSync(join(root, 'examples/checkout'), join(project, 'src'), { recursive: true });
		for (const [path, text] of Object.entries({
			'package.json': '{ "private": true, "type": "module" }',
			...changed,
			...files
		})) {
			mkdirSync(join(project, path, '..'), { recursive: true });
			writeFileSync(join(project, path), text);
		}
		const list = ['install', '--ignore-scripts', '--no-audit', '--no-fund', `svelte@${values.svelte}`, ...needs, tool],
			installed = await run('npm', list, { cwd: project });
		if (installed.status !== 0) throw new Error(`npm install: ${installed.stderr}`);
		for (const [spec, code, texts] of want) {
			const { status, stdout, stderr } = await run(join(project, 'node_modules/.bin/svelte-tla'), ['check', `src/${spec}`], {
				cwd: project,
				env
			});
			const right = status === code && texts.every((t) => stdout.includes(t) || (values['without-chrome'] && t === played));
			if (!right) failed = true;
			console.log(right ? `right  ${name}: ${spec}` : `WRONG  ${name}: ${spec}: exit code ${status}\n${stdout}${stderr}`);
		}
		if (name !== 'svelte') return;
		// The same files, called another version.
		const compiler = join(project, 'node_modules/svelte/compiler/index.js'),
			text = readFileSync(compiler, 'utf8'),
			{ version } = JSON.parse(readFileSync(join(project, 'node_modules/svelte/package.json'), 'utf8'));
		for (const [as, says] of [
			[version, is_newer(version) ? 'is newer than all' : ''],
			[tested.first, ''],
			['5.999.0', 'Svelte 5.999.0 is newer than all'],
			['5.1.0', 'refused: Svelte 5.1.0'],
			['6.0.0', 'refused: Svelte 6.0.0']
		]) {
			writeFileSync(compiler, text.replaceAll(version, as));
			const args = ['check', 'src/Fixed.spec.ts'],
				{ stdout } = await run(join(project, 'node_modules/.bin/svelte-tla'), args, { cwd: project, env }),
				right =
					stdout.includes(says.startsWith('refused') ? 'Refused' : '✓ Verified') &&
					stdout.includes(says) &&
					stdout.includes('is newer') === says.includes('is newer');
			if (!right) failed = true;
			console.log(right ? `right  Svelte ${as}` : `WRONG  Svelte ${as}\n${stdout}`);
		}
	};
	await Promise.all(Object.entries(projects).map(check));
} finally {
	rmSync(folder, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
