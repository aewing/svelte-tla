// What a project says to Svelte in its Vite config, and its preprocessors. Both are asynchronous, and the engine waits for each
// answer, so this is a process of its own.
//
// node front/config.mjs options FOLDER                         writes what the Vite config in this folder gives to Svelte, as JSON
// node front/config.mjs preprocess CONFIG SVELTE FILE < source writes a component as the preprocessors leave it. CONFIG is a
//                                                              svelte.config.js, or a folder with a Vite config
import { readFileSync, writeSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [what, config, svelte, filename] = process.argv.slice(2),
	load = (path) => import(pathToFileURL(path).href),
	// What others print is not a part of the result.
	log = (...list) => console.error(...list);
Object.assign(console, { log, info: log, debug: log });

/** Vite's own answer, with what its plugins changed. Svelte's plugin tells its options to others. */
async function from_vite(root) {
	const vite = await load(createRequire(join(root, 'package.json')).resolve('vite'));
	process.chdir(root);
	const all = await vite.resolveConfig({ root, logLevel: 'silent' }, 'build', 'production'),
		options = all.plugins.find((p) => /^vite-plugin-svelte(:|$)/.test(p.name) && p.api?.options)?.api.options;
	return { all, options };
}
const flat = (list) => [list ?? []].flat(Infinity);

let out;
if (what === 'options') {
	const { all, options } = await from_vite(config),
		compiler = options?.compilerOptions ?? {},
		// SvelteKit adds one that only warns.
		preprocessors = flat(options?.preprocess).filter((p) => p.name !== 'sveltekit:warnings');
	out = JSON.stringify({
		found: options !== undefined,
		options: compiler,
		functions: Object.keys(compiler).filter((key) => typeof compiler[key] === 'function'),
		preprocesses: preprocessors.length > 0,
		alias: all.resolve.alias.filter((a) => typeof a.find === 'string').map((a) => [a.find, a.replacement])
	});
} else {
	const compiler = await load(svelte),
		by_svelte = /svelte\.config\.\w+$/.test(config),
		{ preprocess } = by_svelte ? (await load(config)).default : (await from_vite(config)).options;
	out = (await (compiler.default ?? compiler).preprocess(readFileSync(0, 'utf8'), preprocess, { filename })).code;
}
for (let rest = Buffer.from(out); rest.length;) rest = rest.subarray(writeSync(1, rest));
// Some keep a process going.
process.exit(0);
