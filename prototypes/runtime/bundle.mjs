import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { readFile } from 'node:fs/promises';
// Private fields become ordinary fields so that a walker written in JavaScript can see them.
const open = (code) => code.replace(/(?<![\w'"`/&])#([A-Za-z_]\w*)/g, 'priv_$1');
export async function bundle(component) {
	const r = await build({
		entryPoints: ['entry.js'],
		bundle: true,
		write: false,
		format: 'iife',
		platform: 'neutral',
		conditions: ['svelte-custom-renderer', 'production'],
		mainFields: ['module', 'main'],
		legalComments: 'none',
		plugins: [
			{
				name: 'svelte',
				setup(b) {
					b.onResolve({ filter: /^\.\/Component\.svelte$/ }, () => ({ path: process.cwd() + '/' + component }));
					b.onLoad({ filter: /\.svelte$/ }, async (a) => ({
						resolveDir: process.cwd(),
						contents: compile(await readFile(a.path, 'utf8'), {
							filename: a.path,
							generate: 'client',
							experimental: { customRenderer: true, async: true }
						}).js.code
					}));
					b.onLoad({ filter: /svelte\/src\/internal\/client\/.*\.js$/ }, async (a) => ({
						contents: open(await readFile(a.path, 'utf8'))
					}));
				}
			}
		]
	});
	return r.outputFiles[0].text;
}
if (process.argv[1].endsWith('bundle.mjs')) {
	const code = await bundle('Checkout.svelte');
	console.log('bundle bytes', code.length, 'lines', code.split('\n').length);
}
