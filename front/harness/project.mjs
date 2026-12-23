// Svelte's own tests as a project. Its test files run unchanged in the engine, with real chai and vitest's own `expect`.
// Here is what they need from outside: the files of the pinned Svelte with the planted samples added, the compiler, and
// module names as Svelte's vitest.config.js sets them up. Nothing in the checkout is changed. What a test writes stays in
// memory.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, matchesGlob, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Resolver } from '../resolve.mjs';
import { is_typescript, without_types } from '../script.mjs';

const own = (name) => join(import.meta.dirname, `${name}.js`), modules = [join(import.meta.dirname, 'node_modules')];
/** Modules of Node's and others that are not run as they are. */
const replaced = {
	vitest: own('vitest'), 'svelte/compiler': own('compiler'), tinyglobby: own('files'), 'node:fs': own('files'), fs: own('files'), 'node:fs/promises': own('files-later'), 'node:path': own('path'), path: own('path'),
	'node:url': own('url'), 'node:v8': own('collect'), 'node:vm': own('collect'), 'node:timers/promises': own('timers'), 'node:async_hooks': own('context')
};
/** What gates/svelte/instrument.mjs adds to test files that have no samples. */
const planted_test = "\n(await import('vitest')).test('canary-appended', async () => {\n\tawait null;\n\t(await import('vitest')).expect(1).toBe(2);\n});\n";
const compiler_only = /^tests\/(compiler-errors|migrate|parser-legacy|parser-modern|preprocess|print|snapshot|sourcemaps|validator)\//;

export class SvelteTests {
	/** What tests wrote, by path. */
	written = new Map();
	/** The files that the engine has already. */
	sent = new Set();

	constructor({ root, canaries, server = false }) {
		this.root = root;
		this.canaries = canaries;
		this.server = server;
		this.exports = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).exports;
		const files = {
			is_file: (path) => this.is_file(path), is_folder: (path) => this.is_folder(path), read: (path) => this.text(path), real: (path) => path
		};
		this.resolver = new Resolver({ conditions: ['node', 'import', 'module-sync'], modules, files });
	}

	/** Where a file really is: among the planted samples, or where it says. */
	place(path) {
		const tests = join(this.root, 'tests/');
		if (path.startsWith(tests)) {
			const planted = join(this.canaries, path.slice(tests.length));
			if (existsSync(planted) && !(statSync(planted).isDirectory() && existsSync(path))) return planted;
		}
		return path;
	}
	is_file(path) {
		if (this.written.has(path)) return true;
		const at = this.place(path);
		return existsSync(at) && statSync(at).isFile();
	}
	is_folder(path) {
		const at = this.place(path);
		return (existsSync(at) && statSync(at).isDirectory()) || [...this.written.keys()].some((f) => f.startsWith(`${path}/`));
	}
	names(path) {
		const found = new Set(), planted = join(this.canaries, relative(join(this.root, 'tests'), path));
		for (const at of [path, planted]) if (existsSync(at) && statSync(at).isDirectory()) for (const name of readdirSync(at)) found.add(name);
		for (const f of this.written.keys()) if (f.startsWith(`${path}/`)) found.add(f.slice(path.length + 1).split('/')[0]);
		return [...found].sort();
	}
	text(path) {
		if (this.written.has(path)) return this.written.get(path);
		const text = readFileSync(this.place(path), 'utf8'), name = relative(this.root, path);
		const plain = /^(src|tests)\/.*\.test\.ts$/.test(name) || (/^tests\/[^/]+\/test\.ts$/.test(name) && !existsSync(join(dirname(path), 'samples')));
		// The samples of a test file import the file while it waits for them. Vitest does not mind. In modules as browsers have
		// them that never ends, so the file does not wait, and run.js does.
		if (/^tests\/[^/]+\/test\.ts$/.test(name)) return text.replace(/^await (run\(.*\));$/gm, '(globalThis.__later ??= []).push($1);');
		return plain && !compiler_only.test(name) && !name.includes('/samples') ? text + planted_test : text;
	}

	find(name, from) {
		if (Object.hasOwn(replaced, name)) return replaced[name];
		const rest = /^svelte(\/.*)?$/.exec(name), entry = rest && this.exports[`.${rest[1] ?? ''}`];
		if (entry) return join(this.root, this.server || from.includes('_output/server') ? entry.default : entry.browser ?? entry.default);
		return this.resolver.resolve(name, from);
	}
	read(path, kind) {
		if (!this.is_file(path)) return undefined;
		const text = this.text(path);
		if (kind === 'json') return text;
		if (path.endsWith('.json')) return `export default ${text}`;
		if (!is_typescript(path)) return text;
		const names = /\b__(dirname|filename)\b/.test(text) ? `const __dirname = ${JSON.stringify(dirname(path))}, __filename = ${JSON.stringify(path)}; ` : '';
		return names + without_types(text);
	}

	/** Answers what the modules in this folder ask for. An error is given as { error }. */
	async answer(what, about) {
		try { return { value: await this[`do_${what}`](...about) }; } catch (e) { return { error: { ...e, name: e.name, message: e.message, code: e.code } }; }
	}
	missing(path) { return Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: 'ENOENT' }); }
	do_read(path) { if (!this.is_file(path)) throw this.missing(path); return this.text(path); }
	do_exists(path) { return this.is_file(path) || this.is_folder(path); }
	do_kind(path) { if (!this.do_exists(path)) throw this.missing(path); return this.is_file(path) ? 'file' : 'folder'; }
	do_names(path) { if (!this.is_folder(path)) throw this.missing(path); return this.names(path); }
	do_write(path, text) {
		if (!path.includes('/_output/')) throw new Error(`a test writes ${path}`);
		this.written.set(path, text);
	}
	/** Another test starts, without what the last one wrote. */
	do_fresh() { this.written.clear(); }
	do_remove(path) { for (const f of this.written.keys()) if (f === path || f.startsWith(`${path}/`)) this.written.delete(f); }
	/** Files below a folder that fit a pattern, relative to it. */
	do_glob(pattern, folder, ignore = []) {
		const found = [], visit = (at, name) => {
			if (this.is_file(at)) { if (matchesGlob(name, pattern) && !ignore.some((i) => matchesGlob(name, i))) found.push(name); return; }
			for (const n of this.names(at)) if (!n.startsWith('.') || pattern.startsWith('.')) visit(join(at, n), name ? `${name}/${n}` : n);
		};
		if (this.is_folder(folder)) visit(folder, '');
		return found;
	}

	/** Svelte's compiler, run from its source by Node. */
	compiler() {
		return this.loaded ??= (async () => {
			process.env.NODE_ENV = 'test';
			const node = new Resolver({ conditions: ['node', 'import', 'module-sync'], modules }), { root } = this;
			registerHooks({
				resolve(name, context, next) {
					const from = context.parentURL?.startsWith('file:') && decodeURIComponent(new URL(context.parentURL).pathname);
					if (!from || !from.startsWith(`${root}/`) || /^(\.|\/|#|node:|file:)/.test(name)) return next(name, context);
					const path = node.resolve(name, from);
					return path ? next(pathToFileURL(path).href, context) : next(name, context);
				}
			});
			return await import(pathToFileURL(join(root, 'src/compiler/index.js')).href);
		})();
	}
	/** `options` holds functions as text. They are those of Svelte's own samples. */
	async do_compile(kind, source, options) {
		const compiler = await this.compiler(), { warnings, js, css, metadata } = compiler[kind](source, revived(options));
		return { js, css, metadata, warnings: warnings.map((w) => ({ ...w, name: w.name, message: w.message, code: w.code })) };
	}
	async do_version() { return (await this.compiler()).VERSION; }
}

function revived(value) {
	if (Array.isArray(value)) return value.map(revived);
	if (!value || typeof value !== 'object') return value;
	if (typeof value.$function === 'string') {
		const text = value.$function;
		// A method is written without the word `function`.
		try { return (0, eval)(`(${text})`); } catch { return (0, eval)(`({ ${text} })`)[/^(?:async\s+)?([\w$]+)/.exec(text)[1]]; }
	}
	return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revived(v)]));
}
