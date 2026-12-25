// node recording/record.mjs
// Makes the pictures of the double charge in Chrome that /verdicts/ shows, with `svelte-tla check --film`. The checkout is that of the
// guide. Only a style sheet is added to it, so that it looks as on the first page. This needs what outputs.mjs needs.
import { execFileSync, spawnSync } from 'node:child_process';
import {
	chmodSync,
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	symlinkSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = import.meta.dirname,
	root = join(here, '../..'),
	at = mkdtempSync(join(tmpdir(), 'svelte-tla-film-')),
	src = join(at, 'src'),
	to = join(here, '../src/images/recording');
try {
	mkdirSync(src);
	symlinkSync(join(root, 'examples/node_modules'), join(at, 'node_modules'));
	writeFileSync(join(at, 'package.json'), '{ "type": "module" }');
	cpSync(join(root, 'examples/guide/Checkout.spec.ts'), join(src, 'Checkout.spec.ts'));
	writeFileSync(
		join(src, 'Checkout.svelte'),
		readFileSync(join(root, 'examples/guide/Checkout.svelte'), 'utf8').replace(/<script.*>\n/, "$&\timport './shop.css';\n")
	);
	const font = join(here, '../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2');
	writeFileSync(
		join(src, 'shop.css'),
		`@font-face { font-family: Shop; font-weight: 400 700; src: url(data:font/woff2;base64,${readFileSync(font).toString('base64')}); }\n${readFileSync(join(here, 'shop.css'), 'utf8')}`
	);
	// Twice as many points, for sharp screens.
	const chrome = join(at, 'chrome');
	writeFileSync(chrome, `#!/bin/sh\nexec '${process.env.CHROME}' --force-device-scale-factor=2 "$@"\n`);
	chmodSync(chrome, 0o755);
	const { stdout, stderr, status } = spawnSync(
		process.execPath,
		[join(root, 'cli/svelte-tla.mjs'), 'check', 'src/Checkout.spec.ts', '--film', 'pictures'],
		{ cwd: at, encoding: 'utf8', env: { ...process.env, CHROME: chrome } }
	);
	// The style sheet must not change what is found. Only the number of states can be another, because the font loads at some time.
	const steps = (text) => text.slice(text.indexOf('✗ Violated')).replace(/[\d,]+ states, [\d,]+ steps/, '');
	if (status !== 1 || steps(stdout) !== steps(readFileSync(join(here, '../outputs/Checkout.txt'), 'utf8')))
		throw new Error(`not the check of the first page: ${stdout}${stderr}`);
	rmSync(to, { recursive: true, force: true });
	mkdirSync(to, { recursive: true });
	for (const [i, name] of readdirSync(join(at, 'pictures')).entries()) cpSync(join(at, 'pictures', name), join(to, `${i}.png`));
	console.log(execFileSync('ls', ['-l', to], { encoding: 'utf8' }));
} finally {
	rmSync(at, { recursive: true, force: true });
}
