// node toolchain/pack.mjs FOLDER
// Builds the engine and writes what somebody needs to check components as a package for `npm install`: the command, what a spec imports, and the
// engine built for this kind of computer. Nothing is published.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = join(import.meta.dirname, '..'),
	to = resolve(process.argv[2] ?? '.'),
	at = mkdtempSync(join(tmpdir(), 'svelte-tla-pack-')),
	blood = execFileSync(process.execPath, [join(root, 'toolchain/get.mjs'), 'blood'], { encoding: 'utf8' }).trim(),
	{ dependencies } = JSON.parse(readFileSync(join(root, 'front/package.json'), 'utf8'));
execFileSync(join(blood, 'blood'), ['build', '--release'], { cwd: join(root, 'engine'), stdio: ['ignore', 'ignore', 'inherit'] });
try {
	for (const path of ['cli', 'front', 'engine/lib', 'engine/page', 'engine/check', 'engine/data', 'engine/engine', 'LICENSE'])
		cpSync(join(root, path), join(at, path), {
			recursive: true,
			filter: (from) => !/node_modules|\/front\/(harness|package)|README\.md$/.test(from)
		});
	writeFileSync(
		join(at, 'package.json'),
		JSON.stringify(
			{
				name: 'svelte-tla',
				version: '0.1.0',
				description: 'Formal verification for Svelte components',
				type: 'module',
				license: 'MIT',
				private: true,
				bin: { 'svelte-tla': './cli/svelte-tla.mjs' },
				exports: { '.': { types: './cli/svelte-tla.d.ts', default: './front/check/svelte-tla.js' } },
				os: [process.platform],
				cpu: [process.arch],
				engines: { node: '>=22.13' },
				peerDependencies: { svelte: '5.63.0' },
				dependencies
			},
			null,
			'\t'
		)
	);
	mkdirSync(to, { recursive: true });
	const said = execFileSync('npm', ['pack', '--silent', '--pack-destination', to], { cwd: at, encoding: 'utf8' });
	console.log(join(to, said.trim().split('\n').at(-1)));
} finally {
	rmSync(at, { recursive: true, force: true });
}
