// A component and its spec as a project: { root, spec }. The component is compiled by the Svelte that the project itself has,
// as a build for users has it. Nothing in the project is changed.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parse_script } from 'acorn';
import { Resolver } from './resolve.mjs';
import { is_typescript, without_types } from './script.mjs';

/** Some of the checks know how Svelte works inside (DESIGN.md section 12). */
const tested = ['5.63.0'];
/** Modules of Svelte that it does not export, for front/check/again.js. */
const inside = {
	'svelte-tla:runtime': 'runtime.js',
	'svelte-tla:batch': 'reactivity/batch.js',
	'svelte-tla:constants': 'constants.js',
	'svelte-tla:context': 'context.js'
};
/** Options for how a page is built, which is given here, and for what the compiler tells. */
const given_here = ['generate', 'dev', 'css', 'hmr', 'warningFilter', 'cssHash', 'sourcemap', 'filename', 'rootDir'];
const refused = (what) => Object.assign(new Error(`refused: ${what}`), { refused: true });

/** Whether a Vite config gives nothing to Svelte's plugin, so that svelte.config.js says everything. */
function is_plain_vite(path) {
	const text = readFileSync(path, 'utf8');
	let tree;
	try {
		tree = parse_script(is_typescript(path) ? without_types(text) : text, { ecmaVersion: 'latest', sourceType: 'module' });
	} catch {
		return false;
	}
	const names = tree.body
			.filter((n) => n.type === 'ImportDeclaration' && /^@sveltejs\/(vite-plugin-svelte|kit\/vite)$/.test(n.source.value))
			.flatMap((n) => n.specifiers.filter((s) => /^svelte(kit)?$/.test(s.imported?.name)).map((s) => s.local.name)),
		calls = [];
	const look = (n) => {
		if (n === null || typeof n !== 'object') return;
		if (n.type === 'CallExpression' && names.includes(n.callee.name)) calls.push(n);
		Object.values(n).forEach(look);
	};
	look(tree);
	return calls.length > 0 && calls.every((n) => n.arguments.length === 0);
}

export class ComponentCheck {
	constructor({ root, spec, skip = [] }) {
		this.skip = skip;
		this.root = root;
		this.spec = resolve(root, spec);
		this.entry = join(root, 'svelte-tla:entry');
		this.props = join(root, 'svelte-tla:props.svelte.js');
		this.resolver = new Resolver({ conditions: ['svelte', 'browser', 'import', 'module', 'production'] });
		const require = createRequire(this.spec);
		// Required, because the engine waits for each answer.
		this.compiler = require('svelte/compiler');
		this.compiler_path = require.resolve('svelte/compiler');
		this.preprocessed = new Map();
		if (!tested.includes(this.compiler.VERSION)) throw refused(`Svelte ${this.compiler.VERSION}`);
		this.configure(require);
	}
	/** What the project says to Svelte's compiler, in the folder of its package.json or one below that is around the spec. */
	configure(require) {
		this.options = {};
		for (let at = dirname(this.spec); ; at = dirname(at)) {
			const vite = readdirSync(at).find((n) => /^vite\.config\.\w+$/.test(n));
			if (vite !== undefined && !is_plain_vite(join(at, vite))) {
				const { found, options, functions, preprocesses, alias } = JSON.parse(this.ask_config(vite, ['options', at]));
				if (found) {
					for (const name of functions) if (!given_here.includes(name)) throw refused(`${vite}: a function for ${name}`);
					this.set_options(vite, options);
					if (preprocesses) this.config = at;
					this.alias = alias.map(([key, to]) => [key, resolve(at, to)]);
					return;
				}
			}
			const name = ['svelte.config.js', 'svelte.config.mjs', 'svelte.config.ts'].find((n) => existsSync(join(at, n)));
			if (name !== undefined) {
				let config;
				try {
					config = require(join(at, name));
				} catch (e) {
					throw refused(`${name}: ${e.message.split('\n')[0]}`);
				}
				config = config.default ?? config;
				this.set_options(name, config.compilerOptions ?? {});
				if ([config.preprocess ?? []].flat(Infinity).length > 0) this.config = join(at, name);
				const lib = config.kit?.files?.lib ?? 'src/lib';
				this.alias = Object.entries({ $lib: lib, ...config.kit?.alias }).map(([key, to]) => [key, resolve(at, to)]);
				return;
			}
			if (existsSync(join(at, 'package.json')) || at === dirname(at)) return;
		}
	}
	set_options(name, options) {
		if (options.customElement) throw refused(`${name}: customElement`);
		this.options = Object.fromEntries(Object.entries(options).filter(([key]) => !given_here.includes(key)));
	}
	/** Runs front/config.mjs and gives what it writes. */
	ask_config(name, list, input = '') {
		try {
			return execFileSync(process.execPath, [join(import.meta.dirname, 'config.mjs'), ...list], {
				input,
				encoding: 'utf8',
				stdio: ['pipe', 'pipe', 'pipe'],
				maxBuffer: 2 ** 28
			});
		} catch (e) {
			throw refused(`${name}: ${/^\w*Error.*$/m.exec(e.stderr ?? '')?.[0] ?? e.message}`);
		}
	}
	/** A component as the project's preprocessors leave it. Svelte reads TypeScript by itself, and nothing else. */
	prepare(path, text) {
		if (this.preprocessed.has(path)) return this.preprocessed.get(path);
		const name = relative(this.root, path);
		const code =
			this.config === undefined
				? text
				: this.ask_config(`${name}: the preprocessors failed`, ['preprocess', this.config, this.compiler_path, path], text);
		if (code === text) {
			const lang = (tag) => [...text.matchAll(new RegExp(`<${tag}\\b[^>]*?\\blang=["']?([\\w-]+)`, 'g'))].map((m) => m[1]);
			for (const x of lang('style')) if (x !== 'css') throw refused(`${name}: styles in ${x}, and no preprocessor for them`);
			for (const x of lang('script'))
				if (!['ts', 'typescript', 'js', 'javascript'].includes(x)) throw refused(`${name}: a script in ${x}`);
		}
		this.preprocessed.set(path, code);
		return code;
	}
	find(name, from) {
		// SvelteKit, as it is in a browser after a build.
		if (/^\$app\/env(ironment)?$/.test(name)) return join(import.meta.dirname, 'check/app-environment.js');
		if (/^\$(app|env)\//.test(name)) throw refused(`${name}, which needs SvelteKit around it`);
		for (const [key, to] of this.alias ?? [])
			if (name === key || name.startsWith(`${key}/`)) return this.resolver.resolve(to + name.slice(key.length), from);
		if (name === 'svelte-tla:props') return this.props;
		if (name === 'svelte-tla') return join(import.meta.dirname, 'check/svelte-tla.js');
		if (name === 'svelte-tla:again') return join(import.meta.dirname, 'check/again.js');
		// Svelte's own are behind these two, which add what front/check/again.js needs to know.
		if (name === 'svelte-tla:client') return this.resolver.resolve('svelte/internal/client', this.spec);
		if (name === 'svelte-tla:svelte') return this.resolver.resolve('svelte', this.spec);
		if (name === 'svelte/internal/client') return join(import.meta.dirname, 'check/client.js');
		if (name === 'svelte') return join(import.meta.dirname, 'check/svelte.js');
		if (inside[name] !== undefined)
			return join(dirname(this.resolver.resolve('svelte/internal/client', this.spec)), inside[name]);
		return this.resolver.resolve(name, from);
	}
	read(path, kind) {
		if (path === this.entry)
			return `import { mount, unmount } from 'svelte'; import cell from 'svelte-tla:props'; import { noted, not_sure, out_of_date, taken } from 'svelte-tla:again'; import { active_effect } from 'svelte-tla:runtime'; import spec from ${JSON.stringify(this.spec)}; globalThis.__svelte_tla_begin(spec, (component, options) => mount(noted(component, () => active_effect), options), taken(unmount), cell, ${JSON.stringify(this.skip)}, out_of_date, not_sure);`;
		// What the parent gives and may change. The component gets it as from a parent written in Svelte that does not bind it.
		if (path === this.props)
			return this.compiler.compileModule(
				'export default (first) => { let v = $state.raw(first); return { get: () => v, set: (next) => { v = next; } }; };',
				{ filename: path, rootDir: this.root, generate: 'client', dev: false }
			).js.code;
		if (!existsSync(path)) return undefined;
		const text = readFileSync(path, 'utf8');
		if (kind === 'json' || kind === 'text' || kind === 'css') return text;
		if (path.endsWith('.json')) return `export default ${text}`;
		if (path.endsWith('.css')) throw refused('import of a style sheet');
		if (path.endsWith('.svelte')) return this.component(path, text);
		const plain = is_typescript(path) ? without_types(text) : text;
		const more = this.options.experimental && { experimental: this.options.experimental };
		return /\.svelte\.[jt]s$/.test(path) ? this.compiled('compileModule', path, plain, more) : plain;
	}
	compile(path, text) {
		return this.compiled('compile', path, text, { ...this.options, css: 'injected' });
	}
	/** What Svelte's compiler makes of it. What it has to say against it is for the user. */
	compiled(how, path, text, more = {}) {
		try {
			return this.compiler[how](text, { filename: path, rootDir: this.root, generate: 'client', dev: false, ...more }).js.code;
		} catch (e) {
			if (e?.name !== 'CompileError') throw e;
			const { line, column } = e.start ?? { line: 1, column: 0 };
			throw refused(`${relative(this.root, path)}:${line}:${column + 1} does not compile: ${e.message.split('\n')[0]}`);
		}
	}
	component(path, source) {
		const text = this.prepare(path, source),
			code = this.compile(path, text);
		const all =
			path === this.checked()
				? `${this.with_reads(path, text, code)}\nglobalThis.__svelte_tla_takes = ${JSON.stringify(this.props_of(path, text))};`
				: code;
		// Only then it makes a difference how the parent takes a component away.
		return /\$\.transition\(/.test(code) ? `${all}\nglobalThis.__svelte_tla_moves = true;` : all;
	}
	/** The component that the spec is about: what it gives to spec(). */
	checked() {
		if (this.about === undefined) {
			this.about = null;
			const text = readFileSync(this.spec, 'utf8'),
				tree = parse_script(is_typescript(this.spec) ? without_types(text) : text, {
					ecmaVersion: 'latest',
					sourceType: 'module'
				});
			const given = tree.body.find((n) => n.type === 'ExportDefaultDeclaration')?.declaration?.arguments?.[0]?.name;
			for (const n of tree.body)
				if (
					n.type === 'ImportDeclaration' &&
					n.specifiers.some((s) => s.type === 'ImportDefaultSpecifier' && s.local.name === given)
				)
					this.about = this.find(n.source.value, this.spec);
			if (!this.about?.endsWith('.svelte')) throw refused('a spec that does not import its component by name');
		}
		return this.about;
	}
	/**
	 * Lets the spec read the variables of the component by name. How a variable is read is up to Svelte, so it compiles the
	 * component once more with functions that read them. These are then put at the same place in what it made of the component as
	 * it is. Everything else is as users get it.
	 */
	with_reads(path, text, code) {
		const names = this.variables(path, text);
		if (names.length === 0) return code;
		const mark = '$$svelte_tla_reads'.replaceAll('$', '_'),
			end = this.compiler.parse(text, { modern: true, filename: path }).instance?.content.end,
			more = `\nconst ${mark} = { ${names.map((n) => `${n}: () => ${n}`).join(', ')} };\n`,
			// One that only has a script for its module gets one for itself.
			other = this.compile(
				path,
				end === undefined ? `${text}\n<script>${more}</script>` : text.slice(0, end) + more + text.slice(end)
			);
		const body_of = (source) => {
			const tree = parse_script(source, { ecmaVersion: 'latest', sourceType: 'module' }),
				f = tree.body
					.map((n) => (n.type === 'ExportDefaultDeclaration' ? n.declaration : n))
					.findLast((n) => n.type === 'FunctionDeclaration');
			return { tree, list: f.body.body, start: f.body.start + 1 };
		};
		const theirs = body_of(other),
			ours = body_of(code);
		const at = theirs.list.findIndex((n) => n.type === 'VariableDeclaration' && n.declarations.some((d) => d.id.name === mark));
		const reads = at >= 0 && theirs.list[at].declarations.length === 1 && theirs.list[at];
		if (!reads) throw refused('state: the variables of this component');
		const same = (a, b) =>
			a.length === b.length && a.every((n, i) => other.slice(n.start, n.end) === code.slice(b[i].start, b[i].end));
		if (!same(theirs.list.toSpliced(at, 1), ours.list))
			throw refused('state: this component compiles in another way when its variables are read');
		const place = at === 0 ? ours.start : ours.list[at - 1].end;
		return `${code.slice(0, place)}\nglobalThis.__svelte_tla_reads?.(${other.slice(reads.declarations[0].init.start, reads.declarations[0].init.end)});${code.slice(place)}`;
	}
	/** The names of the variables in the scripts of a component. */
	variables(path, text) {
		const names = [],
			visit = (p) => {
				if (p.type === 'Identifier') names.push(p.name);
				else if (p.type === 'ObjectPattern') p.properties.forEach((x) => visit(x.type === 'Property' ? x.value : x.argument));
				else if (p.type === 'ArrayPattern') p.elements.forEach((x) => x && visit(x));
				else if (p.type === 'AssignmentPattern') visit(p.left);
				else if (p.type === 'RestElement') visit(p.argument);
			};
		const { instance, module } = this.compiler.parse(text, { modern: true, filename: path });
		for (const n of [...(module?.content.body ?? []), ...(instance?.content.body ?? [])]) {
			const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
			if (d?.type === 'VariableDeclaration') d.declarations.forEach((x) => visit(x.id));
			// `$: double = n * 2` declares a variable, too.
			if (n.type === 'LabeledStatement' && n.label.name === '$' && n.body.expression?.type === 'AssignmentExpression')
				visit(n.body.expression.left);
		}
		return [...new Set(names)].filter((name) => !name.startsWith('$'));
	}
	/** The props that a component takes: the names of all, unless it takes any, and of those that it has no value for by itself. */
	props_of(path, text) {
		const all = [],
			needed = [];
		let any = /\$\$(props|restProps)\b/.test(text);
		const take = (name, given) => {
			all.push(name);
			if (!given) needed.push(name);
		};
		for (const n of this.compiler.parse(text, { modern: true, filename: path }).instance?.content.body ?? []) {
			const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
			if (d?.type !== 'VariableDeclaration') {
				// `export { a as b }`
				for (const x of (n.type === 'ExportNamedDeclaration' && n.specifiers) || []) take(x.exported.name, true);
				continue;
			}
			for (const x of d.declarations) {
				if (d !== n && d.kind !== 'const')
					if (x.id.type === 'Identifier') take(x.id.name, x.init !== null);
					else any = true;
				while (/^TS(As|Satisfies|NonNull)Expression$/.test(x.init?.type)) x.init = x.init.expression;
				if (x.init?.type !== 'CallExpression' || x.init.callee.name !== '$props') continue;
				if (x.id.type !== 'ObjectPattern') any = true;
				else
					for (const p of x.id.properties)
						if (p.type !== 'Property' || p.computed) any = true;
						else take(p.key.name ?? String(p.key.value), p.value.type === 'AssignmentPattern');
			}
		}
		return { all: any ? null : all, needed };
	}
	/** A module whose imports ask for what `address(path)` says, for a browser. */
	with_addresses(path, address) {
		const text = this.read(path, 'module');
		if (text === undefined) return undefined;
		const places = [],
			visit = (n) => {
				if (!n || typeof n !== 'object') return;
				if (/^(Import|ExportNamed|ExportAll)(Declaration|Expression)$/.test(n.type) && typeof n.source?.value === 'string')
					places.push(n.source);
				for (const key in n) if (typeof n[key] === 'object') visit(n[key]);
			};
		visit(parse_script(text, { ecmaVersion: 'latest', sourceType: 'module' }));
		return places
			.sort((a, b) => b.start - a.start)
			.reduce((t, s) => `${t.slice(0, s.start)}${JSON.stringify(address(this.find(s.value, path)))}${t.slice(s.end)}`, text);
	}
	async answer(what) {
		return { error: { name: 'Error', message: what } };
	}
}
