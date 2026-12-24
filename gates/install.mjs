// node gates/install.mjs
// Packs the tool, installs it in a new Svelte project as a user would, and checks a component with a bug and one without. The project has a
// preprocessor that makes a third one break its rule, so it only breaks if the preprocessor runs.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'),
	project = mkdtempSync(join(tmpdir(), 'svelte-tla-install-')),
	want = [
		['Checkout.spec.ts', 1, ['✗ Violated', '✗ neverChargedTwice', 'does the same, step by step']],
		['Fixed.spec.ts', 0, ['✓ Verified', '✓ neverChargedTwice', '✓ thanksForWhatWasCharged']],
		['Changed.spec.js', 1, ['✗ Violated', '✗ small']]
	];
let failed = false;
try {
	const tool = execFileSync(process.execPath, [join(root, 'toolchain/pack.mjs'), project], { encoding: 'utf8' }).trim();
	writeFileSync(join(project, 'package.json'), '{ "name": "shop", "private": true, "type": "module" }');
	writeFileSync(
		join(project, 'svelte.config.js'),
		`const script = async ({ content }) => ({ code: content.replace('MOST = 1', 'MOST = 9') });
export default { compilerOptions: { runes: true }, preprocess: { script } };`
	);
	cpSync(join(root, 'examples/checkout'), join(project, 'src'), { recursive: true });
	writeFileSync(
		join(project, 'src/Changed.svelte'),
		'<script>const MOST = 1; let n = $state(0);</script><button onclick={() => { if (n < MOST) n++; }}>{n}</button>'
	);
	writeFileSync(
		join(project, 'src/Changed.spec.js'),
		`import { spec } from 'svelte-tla';
import Changed from './Changed.svelte';
export default spec(Changed, { invariants: { small: ({ state }) => state.n < 2 } });`
	);
	execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', 'svelte@5.63.0', tool], {
		cwd: project,
		stdio: 'ignore'
	});
	const { SVELTE_TLA_ENGINE: _, ...env } = process.env;
	for (const [spec, code, texts] of want) {
		const { status, stdout, stderr } = spawnSync(join(project, 'node_modules/.bin/svelte-tla'), ['check', `src/${spec}`], {
			cwd: project,
			encoding: 'utf8',
			env
		});
		const right = status === code && texts.every((t) => stdout.includes(t));
		if (!right) failed = true;
		console.log(right ? `right  ${spec}` : `WRONG  ${spec}: exit code ${status}\n${stdout}${stderr}`);
	}
} finally {
	rmSync(project, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
