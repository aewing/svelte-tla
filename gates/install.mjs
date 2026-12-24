// node gates/install.mjs
// Packs the tool, installs it in new projects as a user would, and checks a component with a bug and one without. Each project has
// a preprocessor that makes a third one break its rule, so it only breaks if the preprocessor runs: one says so in
// svelte.config.js, and one with SvelteKit 3 in vite.config.js.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'),
	folder = mkdtempSync(join(tmpdir(), 'svelte-tla-install-')),
	preprocess = "{ script: async ({ content }) => ({ code: content.replace('MOST = 1', 'MOST = 9') }) }",
	want = [
		['Checkout.spec.ts', 1, ['✗ Violated', '✗ neverChargedTwice', 'does the same, step by step']],
		['Fixed.spec.ts', 0, ['✓ Verified', '✓ neverChargedTwice', '✓ thanksForWhatWasCharged']],
		['Changed.spec.js', 1, ['✗ Violated', '✗ small']]
	],
	projects = {
		svelte: {
			needs: [],
			files: { 'svelte.config.js': `export default { compilerOptions: { runes: true }, preprocess: ${preprocess} };` },
			want
		},
		sveltekit: {
			needs: ['@sveltejs/kit@3.7.0', '@sveltejs/vite-plugin-svelte@7.4.0', 'vite@8.4.6'],
			files: {
				'vite.config.js': `import { sveltekit } from '@sveltejs/kit/vite';
export default { plugins: [sveltekit({ compilerOptions: { runes: true }, alias: { $parts: 'src/parts' }, preprocess: ${preprocess} })] };`,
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
try {
	const tool = execFileSync(process.execPath, [join(root, 'toolchain/pack.mjs'), folder], { encoding: 'utf8' }).trim(),
		{ SVELTE_TLA_ENGINE: _, ...env } = process.env;
	for (const [name, { needs, files, want }] of Object.entries(projects)) {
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
		execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', 'svelte@5.63.0', ...needs, tool], {
			cwd: project,
			stdio: 'ignore'
		});
		for (const [spec, code, texts] of want) {
			const { status, stdout, stderr } = spawnSync(join(project, 'node_modules/.bin/svelte-tla'), ['check', `src/${spec}`], {
				cwd: project,
				encoding: 'utf8',
				env
			});
			const right = status === code && texts.every((t) => stdout.includes(t));
			if (!right) failed = true;
			console.log(right ? `right  ${name}: ${spec}` : `WRONG  ${name}: ${spec}: exit code ${status}\n${stdout}${stderr}`);
		}
	}
} finally {
	rmSync(folder, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
