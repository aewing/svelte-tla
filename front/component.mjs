// A component and its spec as a project: { root, spec }. The component is compiled by the Svelte that the project itself has,
// as a build for users has it. Nothing in the project is changed.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire, SourceMap } from 'node:module';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { parse as parse_script } from 'acorn';
import { with_values } from './define.mjs';
import { ProjectConfig } from './project-config.mjs';
import { Resolver } from './resolve.mjs';
import { is_typescript, without_types } from './script.mjs';
import { is_taken, tested } from './versions.mjs';

/** Modules of Svelte that it does not export, for front/check/again.js. */
const inside = {
	'svelte-tla:runtime': 'runtime.js',
	'svelte-tla:batch': 'reactivity/batch.js',
	'svelte-tla:constants': 'constants.js',
	'svelte-tla:context': 'context.js'
};
/** Files that Vite puts beside the programs. */
const assets =
	/\.(apng|bmp|png|jfif|jpe?g|pjpeg|pjp|gif|svg|ico|webp|avif|cur|jxl|mp4|webm|ogg|mp3|wav|flac|aac|opus|mov|m4a|vtt|woff2?|eot|ttf|otf|webmanifest|pdf|txt)$/;
const style_sheets = /\.(css|scss|sass|less|styl|stylus|pcss|postcss)$/;
/** The ends of names for the text of a file, its address, and a style sheet that is not put on the page. */
const ways = /\?(raw|url|inline)$/;
const address_of = (path) => `export default ${JSON.stringify(`/assets/${basename(path)}`)};`;
/** A module that exports a value, and each part of it that has a name that can be one of a variable. */
function with_names(value) {
	const own = Object.keys(Array.isArray(value) ? {} : (value ?? {})).map((key, i) => [key, `part_${i}`]);
	const parts = own.map(([key, name]) => `const ${name} = ${JSON.stringify(value[key])};\n`).join(''),
		all = own.map(([key, name]) => `[${JSON.stringify(key)}]: ${name}`).join(', '),
		names = own.filter(([key]) => /^[A-Za-z_$][\w$]*$/.test(key) && key !== 'default').map(([key, name]) => `${name} as ${key}`);
	return `${parts}export default ${value !== null && typeof value === 'object' && !Array.isArray(value) ? `{ ${all} }` : JSON.stringify(value)};\nexport { ${names.join(', ')} };`;
}
const refused = (what) => Object.assign(new Error(`refused: ${what}`), { refused: true });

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
		this.files = new Map();
		const { VERSION } = this.compiler;
		if (!is_taken(VERSION)) throw refused(`Svelte ${VERSION}. It has to be ${tested.first} or later, and still Svelte 5`);
		this.configure();
	}
	/** What the project says to Vite and Svelte, in the folder of its package.json or one below that is around the spec. */
	configure() {
		this.values = {};
		this.alias = [];
		this.plugins = [];
		for (let at = dirname(this.spec); ; at = dirname(at)) {
			const files = readdirSync(at),
				path = (pattern) => {
					const name = files.find((n) => pattern.test(n));
					return name === undefined ? '' : join(at, name);
				},
				vite = path(/^vite\.config\.[cm]?[jt]s$/),
				svelte = path(/^svelte\.config\.[cm]?[jt]s$/);
			if (vite || svelte) {
				this.config_name = relative(at, vite || svelte);
				const { alias, conditions, plugins, define } = this.asking(() => {
					this.config = new ProjectConfig(at, vite, svelte, this.compiler_path);
					return this.config.about;
				});
				this.alias = alias;
				this.plugins = plugins;
				this.values = define;
				for (const x of conditions) if (!/^development/.test(x)) this.resolver.conditions.add(x);
				return;
			}
			if (existsSync(join(at, 'package.json')) || at === dirname(at)) return;
		}
	}
	asking(f, about = '') {
		try {
			return f();
		} catch (e) {
			throw refused(`${about}${this.config_name}: ${e.message}`);
		}
	}
	/** { code, options }: a file as the project's preprocessors leave it, and what to compile it with. */
	prepared(path, text) {
		let is = this.files.get(path);
		if (is === undefined) {
			is =
				this.config === undefined
					? { code: text, options: {} }
					: this.asking(() => this.config.ask({ file: path, text }), `${relative(this.root, path)}, with `);
			if (is.options.customElement) throw refused(`${this.config_name}: customElement`);
			this.files.set(path, is);
		}
		return is;
	}
	/** A component as the project's preprocessors leave it. Svelte reads TypeScript by itself, and nothing else. */
	prepare(path, text) {
		const name = relative(this.root, path),
			{ code } = this.prepared(path, text);
		if (code === text) {
			const lang = (tag) => [...text.matchAll(new RegExp(`<${tag}\\b[^>]*?\\blang=["']?([\\w-]+)`, 'g'))].map((m) => m[1]);
			for (const x of lang('style')) if (x !== 'css') throw refused(`${name}: styles in ${x}, and no preprocessor for them`);
			for (const x of lang('script'))
				if (!['ts', 'typescript', 'js', 'javascript'].includes(x)) throw refused(`${name}: a script in ${x}`);
		}
		return code;
	}
	find(name, from) {
		// SvelteKit, as it is in a browser after a build.
		if (/^\$app\/env(ironment)?$/.test(name)) return join(import.meta.dirname, 'check/app-environment.js');
		if (/^\$(app|env)\//.test(name)) throw refused(`${name}, which needs SvelteKit around it`);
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
		// What comes after the "?" says what of the file is meant.
		const [, plain, way = ''] = /^([^?]+)(\?.*)?$/.exec(name) ?? [, name];
		if (way && !ways.test(way)) throw refused(`import of ${name}`);
		const path = this.resolver.resolve(this.with_alias(plain), from);
		return path && path + way;
	}
	/** As Vite does, only the first that fits counts. */
	with_alias(name) {
		for (const { find, pattern, to, own } of this.alias) {
			const as = pattern && new RegExp(...pattern);
			if (as ? !as.test(name) : name !== find && !name.startsWith(`${find}/`)) continue;
			if (own) throw refused(`${this.config_name}: customResolver`);
			return as ? name.replace(as, to) : to + name.slice(find.length);
		}
		return name;
	}
	read(path, kind) {
		const code = this.source(path, kind);
		if (code === undefined || ['json', 'text', 'css'].includes(kind) || path === this.entry || /\?|\.json$/.test(path))
			return code;
		return with_values(code, this.values);
	}
	source(path, kind) {
		if (path === this.entry)
			return `import { mount, unmount } from 'svelte'; import cell from 'svelte-tla:props'; import { noted, not_sure, out_of_date, taken } from 'svelte-tla:again'; import { active_effect } from 'svelte-tla:runtime'; import spec from ${JSON.stringify(this.spec)}; globalThis.__svelte_tla_begin(spec, (component, options) => mount(noted(component, () => active_effect), options), taken(unmount), cell, ${JSON.stringify(this.skip)}, out_of_date, not_sure, ${JSON.stringify(this.plugins)});`;
		// What the parent gives and may change. The component gets it as from a parent written in Svelte that does not bind it.
		if (path === this.props)
			return this.compiler.compileModule(
				'export default (first) => { let v = $state.raw(first); return { get: () => v, set: (next) => { v = next; } }; };',
				{ filename: path, rootDir: this.root, generate: 'client', dev: false }
			).js.code;
		const way = ways.exec(path)?.[1];
		if (way) path = path.replace(ways, '');
		if (!existsSync(path)) return undefined;
		if (way === 'url') return address_of(path);
		const text = readFileSync(path, 'utf8');
		if (kind === 'json' || kind === 'text' || kind === 'css') return text;
		if (way === 'raw') return `export default ${JSON.stringify(text)};`;
		if (path.endsWith('.json')) return with_names(JSON.parse(text));
		if (style_sheets.test(path)) return this.style(path, text, way);
		// Vite gives the address of anything else that is not a program.
		if (assets.test(path)) return address_of(path);
		if (path.endsWith('.svelte')) return this.component(path, text);
		const plain = is_typescript(path) ? without_types(text) : text;
		if (!/\.svelte\.[jt]s$/.test(path)) return plain;
		const { experimental } = this.prepared(path, plain).options;
		return this.compiled('compileModule', path, plain, experimental && { experimental });
	}
	/** A style sheet that a module imports. It is on the page before the styles of the component. */
	style(path, text, way) {
		const name = relative(this.root, path),
			by_vite = Boolean(this.config?.about.by_vite);
		if (!by_vite && (!path.endsWith('.css') || /\.module\.css$|@import\b/.test(`${path} ${text}`)))
			throw refused(`${name}: styles that need Vite, and there is no vite.config.js`);
		const { code, modules } = by_vite
			? this.asking(() => this.config.ask({ file: path, text, style: true }), `${name}, with `)
			: { code: text };
		if (way === 'inline') return `export default ${JSON.stringify(code)};`;
		return `const sheet = document.createElement('style'); sheet.textContent = ${JSON.stringify(code)}; document.head.append(sheet);\n${modules ? with_names(modules) : ''}`;
	}
	compile(path, text) {
		return this.compiled('compile', path, text, { ...this.files.get(path)?.options, css: 'injected' });
	}
	/**
	 * Where in the file of the user a place of a program is, { path, line }. The line is left out if nobody knows it, as in a file
	 * that a preprocessor of the project changed.
	 */
	written_at(path, line, column) {
		const whole = readFileSync(path, 'utf8'),
			text = is_typescript(path) ? without_types(whole) : whole,
			ran = this.read(path, 'module').split('\n');
		// A value of the project can be shorter than its name, and then the lines after it are others.
		if (!/\.svelte(\.[jt]s)?$/.test(path)) return text.split('\n').length === ran.length ? { path, line } : { path };
		if (this.prepared(path, text).code !== text) return { path };
		this.map = undefined;
		if (path.endsWith('.svelte')) this.compile(path, text);
		else this.source(path, 'module');
		const { code, map } = this.map,
			here = ran[line - 1] ?? '',
			lines = code.split('\n');
		// What was put in to read the variables is one line more, and the end of that is the end of the line that it is in.
		if (ran.length < lines.length || ran.length > lines.length + 3) return { path };
		for (const at of [line - 1, line - 2]) {
			const there = lines[at] ?? '',
				from = there.length - (here.length - column + 1);
			if (from < 0 || there.slice(from) !== here.slice(column - 1)) continue;
			const entry = new SourceMap(map).findEntry(at, from);
			return entry.generatedLine === at ? { path, line: entry.originalLine + 1 } : { path };
		}
		return { path };
	}
	/** What Svelte's compiler makes of it. What it has to say against it is for the user. */
	compiled(how, path, text, more = {}) {
		try {
			this.map = this.compiler[how](text, { filename: path, rootDir: this.root, generate: 'client', dev: false, ...more }).js;
			return this.map.code;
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
