// Svelte's own tests as a project. Its test files run unchanged in the engine, with real chai and vitest's own `expect`.
// Here is what they need from outside: the files of the pinned Svelte with the planted samples added, the compiler, and
// module names as Svelte's vitest.config.js sets them up. Nothing in the checkout is changed. What a test writes stays in
// memory.
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Resolver } from '../resolve.mjs';
import { browser_edits } from '../../gates/svelte/browser-edits.mjs';
import { is_typescript, without_types } from '../script.mjs';

const own = (name) => join(import.meta.dirname, `${name}.js`),
	modules = [join(import.meta.dirname, 'node_modules')];
/** Modules of Node's and others that are not run as they are. */
const replaced = {
	vitest: own('vitest'),
	'svelte/compiler': own('compiler'),
	tinyglobby: own('files'),
	'node:fs': own('files'),
	fs: own('files'),
	'node:fs/promises': own('files-later'),
	'node:path': own('path'),
	path: own('path'),
	'node:url': own('url'),
	'node:v8': own('collect'),
	'node:vm': own('collect'),
	'node:timers/promises': own('timers'),
	'node:async_hooks': own('context'),
	assert: own('assert'),
	esbuild: own('esbuild'),
	jsdom: own('jsdom'),
	'@playwright/test': own('playwright')
};
/** What gates/svelte/instrument.mjs adds to test files that have no samples. */
const planted_test =
	"\n(await import('vitest')).test('canary-appended', async () => {\n\tawait null;\n\t(await import('vitest')).expect(1).toBe(2);\n});\n";
const compiler_only =
	/^tests\/(compiler-errors|migrate|parser-legacy|parser-modern|preprocess|print|snapshot|sourcemaps|validator)\//;

export class SvelteTests {
	/** What tests wrote, by path. */
	written = new Map();
	/** The files that the engine has already. */
	sent = new Set();

	constructor({ root, canaries, server = false, production = false }) {
		this.production = production;
		this.root = root;
		this.canaries = canaries;
		this.server = server;
		this.exports = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).exports;
		const files = {
			is_file: (path) => this.is_file(path),
			is_folder: (path) => this.is_folder(path),
			read: (path) => this.text(path),
			real: (path) => path
		};
		this.resolver = new Resolver({ conditions: ['node', 'import', 'module-sync', 'development'], modules, files });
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
		const found = new Set(),
			planted = join(this.canaries, relative(join(this.root, 'tests'), path));
		for (const at of [path, planted])
			if (existsSync(at) && statSync(at).isDirectory()) for (const name of readdirSync(at)) found.add(name);
		for (const f of this.written.keys()) if (f.startsWith(`${path}/`)) found.add(f.slice(path.length + 1).split('/')[0]);
		return [...found].sort();
	}
	text(path) {
		if (this.written.has(path)) return this.written.get(path);
		let text = readFileSync(this.place(path), 'utf8'),
			name = relative(this.root, path);
		const edits = /^tests\/runtime-browser\//.test(name) ? browser_edits[name.slice('tests/runtime-browser/'.length)] : undefined;
		if (edits) return edits.reduce((t, [from, to]) => t.replace(from, () => to), text);
		const plain =
			/^(src|tests)\/.*\.test\.ts$/.test(name) ||
			(/^tests\/[^/]+\/test\.ts$/.test(name) && !existsSync(join(dirname(path), 'samples')));
		// The samples of a test file import the file while it waits for them. Vitest does not mind. In modules as browsers have
		// them that never ends, so the file does not wait, and run.js does.
		if (/^tests\/[^/]+\/test(-dom\.test)?\.ts$/.test(name))
			text = text.replace(/^await (run\(.*\));$/gm, '(globalThis.__later ??= []).push($1);');
		return plain && !compiler_only.test(name) && !name.includes('/samples') ? text + planted_test : text;
	}

	/** A name may end in ?something, which makes it another module with the same text. */
	find(name, from) {
		const query = /^[./].*?(\?.*)$/.exec(name)?.[1];
		if (query) {
			const at = this.find(name.slice(0, -query.length), from);
			return at && at + query;
		}
		if (Object.hasOwn(replaced, name)) return replaced[name];
		if (name === 'esm-env' && this.production && from !== own('production')) return own('production');
		const rest = /^svelte(\/.*)?$/.exec(name),
			entry = rest && this.exports[`.${rest[1] ?? ''}`];
		if (entry)
			return join(this.root, this.server || from.includes('_output/server') ? entry.default : (entry.browser ?? entry.default));
		return this.resolver.resolve(name, from);
	}
	/** Vite gives undefined for a name that a module does not export, where browsers give an error. One sample needs that. */
	loosely(text, path) {
		return text.replace(/^import \{ (\w+) \} from '(\.\/[^']+\.svelte)';$/gm, (line, name, from) => {
			const other = this.find(from, path);
			if (
				!other ||
				!this.is_file(other) ||
				new RegExp(`\\bexport\\s+(?:const|let|var|function|class)\\s+${name}\\b|\\bexport\\s*\\{[^}]*\\b${name}\\b`).test(
					this.text(other)
				)
			)
				return line;
			return `import * as $$of_${name} from '${from}'; const ${name} = $$of_${name}.${name};`;
		});
	}
	read(path, kind) {
		path = path.replace(/\?.*$/, '');
		if (!this.is_file(path)) return undefined;
		let text = this.text(path);
		if (kind === 'json') return text;
		if (path.includes('/_output/')) text = this.loosely(text, path).replaceAll('import.meta.hot', 'globalThis.__host.hot');
		if (path.endsWith('.json')) return `export default ${text}`;
		if (!is_typescript(path)) return text;
		text = text.replaceAll('import.meta.dirname', JSON.stringify(dirname(path)));
		const names = /\b__(dirname|filename)\b/.test(text)
			? `const __dirname = ${JSON.stringify(dirname(path))}, __filename = ${JSON.stringify(path)}; `
			: '';
		return names + without_types(text);
	}

	/** Answers what the modules in this folder ask for. An error is given as { error }. */
	async answer(what, about) {
		try {
			return { value: await this[`do_${what}`](...about) };
		} catch (e) {
			return { error: { ...e, name: e.name, message: e.message, code: e.code } };
		}
	}
	missing(path) {
		return Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: 'ENOENT' });
	}
	do_read(path) {
		if (!this.is_file(path)) throw this.missing(path);
		return this.text(path);
	}
	do_exists(path) {
		return this.is_file(path) || this.is_folder(path);
	}
	do_kind(path) {
		if (!this.do_exists(path)) throw this.missing(path);
		return this.is_file(path) ? 'file' : 'folder';
	}
	do_names(path) {
		if (!this.is_folder(path)) throw this.missing(path);
		return this.names(path);
	}
	do_write(path, text) {
		if (!path.includes('/_output/')) throw new Error(`a test writes ${path}`);
		this.written.set(path, text);
	}
	/** Another test starts, without what the last one wrote. */
	do_fresh() {
		this.written.clear();
	}
	do_remove(path) {
		for (const f of this.written.keys()) if (f === path || f.startsWith(`${path}/`)) this.written.delete(f);
	}
	/** Files below a folder that fit a pattern, relative to it. */
	do_glob(pattern, folder, ignore = []) {
		const found = [],
			visit = (at, name) => {
				if (this.is_file(at)) {
					if (matchesGlob(name, pattern) && !ignore.some((i) => matchesGlob(name, i))) found.push(name);
					return;
				}
				for (const n of this.names(at))
					if (!n.startsWith('.') || pattern.startsWith('.')) visit(join(at, n), name ? `${name}/${n}` : n);
			};
		if (this.is_folder(folder)) visit(folder, '');
		return found;
	}

	/** Svelte's compiler, run from its source by Node. */
	compiler() {
		return (this.loaded ??= (async () => {
			process.env.NODE_ENV = 'test';
			const node = new Resolver({ conditions: ['node', 'import', 'module-sync'], modules }),
				{ root } = this,
				// Node names files by where they really are, and the folder of the suites can be a link.
				real = realpathSync(root);
			registerHooks({
				resolve(name, context, next) {
					const from = context.parentURL?.startsWith('file:') && decodeURIComponent(new URL(context.parentURL).pathname);
					if (!from || !from.startsWith(`${real}/`) || /^(\.|\/|#|node:|file:)/.test(name)) return next(name, context);
					const path = node.resolve(name, from);
					return path ? next(pathToFileURL(path).href, context) : next(name, context);
				}
			});
			return await import(pathToFileURL(join(root, 'src/compiler/index.js')).href);
		})());
	}
	/** `options` holds functions as text. They are those of Svelte's own samples. */
	async do_compile(kind, source, options) {
		const compiler = await this.compiler(),
			{ warnings, js, css, metadata } = compiler[kind](source, { rootDir: join(this.root, '../..'), ...revived(options) });
		return { js, css, metadata, warnings: warnings.map((w) => ({ ...w, name: w.name, message: w.message, code: w.code })) };
	}
	/** Starts esbuild, and gives the first question of a plugin or the result. */
	async do_bundle(options, hooks) {
		const { build } = await import('esbuild');
		this.questions = new Map();
		this.asked = [];
		const question = (kind, hook, args) =>
			new Promise((done) => {
				const { with: _, pluginData, ...plain } = args;
				this.questions.set(this.questions.size, done);
				this.tell({ question: this.questions.size - 1, kind, hook, args: plain });
			});
		const elsewhere = (path) =>
			this.is_file(path) &&
			(this.place(path) !== path || browser_edits[relative(join(this.root, 'tests/runtime-browser'), path)]);
		const planted = (folder) => folder.startsWith(`${this.root}/tests/`) && this.place(folder) !== folder;
		const theirs = {
			name: 'theirs',
			setup: (b) => {
				hooks.resolve.forEach(({ filter, namespace }, i) =>
					b.onResolve(
						{ filter: new RegExp(filter), namespace },
						async (args) => (await question('resolve', i, args)) ?? undefined
					)
				);
				hooks.load.forEach(({ filter, namespace }, i) =>
					b.onLoad({ filter: new RegExp(filter), namespace }, async (args) => (await question('load', i, args)) ?? undefined)
				);
			}
		};
		// The planted samples are not where they seem to be.
		const ours = {
			name: 'ours',
			setup: (b) => {
				b.onResolve({ filter: /./ }, ({ path, resolveDir, kind }) => {
					const named = options.alias?.[path] ?? path,
						at = resolve(resolveDir, named);
					if (/^[./]/.test(named))
						return [at, `${at}.js`, `${at}.ts`]
							.filter((f) => elsewhere(f) || (planted(resolveDir) && this.is_file(f)))
							.map((f) => ({ path: f }))[0];
					return planted(resolveDir) ? b.resolve(named, { resolveDir: join(this.root, 'tests'), kind }) : undefined;
				});
				b.onLoad({ filter: /./, namespace: 'file' }, ({ path }) =>
					elsewhere(path) ? { contents: this.text(path), resolveDir: dirname(path), loader: 'default' } : undefined
				);
			}
		};
		build({
			...options,
			plugins: [theirs, ours],
			nodePaths: modules,
			logLevel: 'silent',
			absWorkingDir: join(this.root, '../..')
		}).then(
			(made) => this.tell({ files: made.outputFiles.map((f) => f.text) }),
			(error) => this.tell({ error })
		);
		return this.next_step();
	}
	tell(step) {
		this.asked.push(step);
		this.heard?.();
	}
	async next_step() {
		if (!this.asked.length)
			await new Promise((done) => {
				this.heard = done;
			});
		const step = this.asked.shift();
		if (step.error) throw step.error;
		return step;
	}
	do_bundle_answer(id, answer) {
		this.questions.get(id)(answer);
		return this.next_step();
	}
	async do_version() {
		return (await this.compiler()).VERSION;
	}
}

function revived(value) {
	if (Array.isArray(value)) return value.map(revived);
	if (!value || typeof value !== 'object') return value;
	if (typeof value.$function === 'string') {
		const text = value.$function;
		// A method is written without the word `function`.
		try {
			return (0, eval)(`(${text})`);
		} catch {
			return (0, eval)(`({ ${text} })`)[/^(?:async\s+)?([\w$]+)/.exec(text)[1]];
		}
	}
	return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revived(v)]));
}
