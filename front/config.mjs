// node front/config.mjs FOLDER VITE SVELTE COMPILER, started by front/project-config.mjs
// Loads what a project says in its vite.config.js and svelte.config.js (paths, or '' if there is none) and answers messages:
// { file, text } gets what Svelte's compiler is given for a component or a module, and with `style` what a style sheet becomes. The first answer is about the whole project.
// This is a process of its own because these files are programs that expect to run in the folder of the project.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, vite_config, svelte_config, compiler_path] = process.argv.slice(2),
	load = async (path) => {
		const all = await import(pathToFileURL(path).href);
		return all.default ?? all;
	},
	flat = (list) => [list ?? []].flat(Infinity).filter(Boolean);

/** Options for how a page is built, which front/component.mjs gives, and for what the compiler tells. */
const given_there = ['generate', 'dev', 'css', 'hmr', 'warningFilter', 'cssHash', 'sourcemap', 'filename', 'rootDir', 'name'];
/** What Vite does here is done here, too, or has nothing to do with one component. */
const known_plugins = /^(vite:|builtin:|native:|vite-plugin-svelte(:|-|$)|vite-plugin-sveltekit-|alias$|commonjs$)/;
/** Vite's names for its values, if nothing says otherwise. */
const usual = { BASE_URL: '/', MODE: 'production', DEV: false, PROD: true };

let vite,
	all,
	svelte = {},
	about = { alias: [], conditions: [], plugins: [], define: {} };
async function begin() {
	let env = usual;
	if (vite_config) {
		vite = await import(pathToFileURL(createRequire(join(root, 'package.json')).resolve('vite')).href);
		// As `vite build` does.
		all = await vite.resolveConfig({ root, logLevel: 'silent' }, 'build', 'production', 'production');
		const own = all.plugins.find((p) => /^vite-plugin-svelte(:|$)/.test(p.name) && p.api?.options)?.api.options,
			as_text = (x) => (typeof x === 'string' ? x : (JSON.stringify(x) ?? 'undefined'));
		// It has read svelte.config.js, too, if that counts.
		if (own !== undefined) svelte = own;
		else if (svelte_config) svelte = await load(svelte_config);
		env = all.env;
		about = {
			by_vite: true,
			alias: all.resolve.alias.map(({ find, replacement, customResolver }) => ({
				find: typeof find === 'string' ? find : undefined,
				pattern: typeof find === 'string' ? undefined : [find.source, find.flags],
				to: replacement,
				own: Boolean(customResolver)
			})),
			conditions: all.environments?.client?.resolve.conditions ?? all.resolve.conditions,
			plugins: all.plugins
				.filter((p) => (p.transform || p.load || p.resolveId) && !known_plugins.test(p.name))
				.map((p) => p.name),
			define: {
				...Object.fromEntries(
					['', 'globalThis.', 'global.'].flatMap((at) => [
						[`${at}process.env`, '{}'],
						[`${at}process.env.NODE_ENV`, '"production"']
					])
				),
				...Object.fromEntries(
					Object.entries({ ...all.define, ...all.environments?.client?.define }).map(([key, x]) => [key, as_text(x)])
				)
			}
		};
	} else {
		svelte = await load(svelte_config);
		const { files, alias } = svelte.kit ?? {};
		about.alias = Object.entries({ $lib: files?.lib ?? 'src/lib', ...alias }).map(([find, to]) => ({ find, to: join(root, to) }));
		svelte = { ...svelte, ...svelte.vitePlugin };
	}
	about.define['import.meta.env'] = JSON.stringify({ ...env, SSR: false });
	return about;
}
/** A style sheet as Vite's own plugins leave it: { code, modules }. */
async function style_with(filename, text) {
	const { code, modules } = await vite.preprocessCSS(text, filename, all);
	if (/@(tailwind|theme|apply|utility|plugin|source)\b/.test(code)) throw new Error('styles that only a Vite plugin reads');
	return { code, modules };
}
async function compile_with(filename, text) {
	let code = text;
	const is_component = filename.endsWith('.svelte'),
		// SvelteKit adds one that only warns.
		preprocessors = flat(await svelte.preprocess).filter((p) => p.name !== 'sveltekit:warnings');
	if (is_component && preprocessors.length)
		code = (await (await load(compiler_path)).preprocess(text, preprocessors, { filename })).code;
	const usual_options = { ...svelte.compilerOptions, filename, generate: 'client' },
		more = await svelte.dynamicCompileOptions?.({ filename, code, compileOptions: usual_options }),
		options = {};
	for (const [key, x] of Object.entries({ ...usual_options, ...more })) {
		if (given_there.includes(key)) continue;
		// Svelte takes a function of the file for these.
		const value = typeof x === 'function' && ['runes', 'customElement'].includes(key) ? x({ filename }) : x;
		if (typeof value === 'function') throw new Error(`a function for ${key}`);
		if (value !== undefined) options[key] = value;
	}
	return { code, options };
}

const send = (work) =>
	work.then(
		(value) => process.send({ value }),
		(e) => {
			const lines = String(e?.message ?? e)
				.split('\n')
				.filter((x) => x.trim() !== '');
			// Vite says in the first line that there are errors, and then which.
			process.send({ error: lines.slice(0, /:$/.test(lines[0]) ? 3 : 1).join(' ') });
		}
	);
process.on('disconnect', () => process.exit());
process.on('message', ({ file, text, style }) => send(style ? style_with(file, text) : compile_with(file, text)));
send(begin());
