// Finds the file that a request for a module means. These are Node's rules for packages, with two things that Vite adds to
// them: names without an ending, and folders with an index. `files` looks at the disk.
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve as absolute } from 'node:path';

const endings = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];
/** TypeScript asks for the file that it will write, not for the one that is there. */
const written_as = { '.js': ['.ts', '.tsx'], '.mjs': ['.mts'], '.jsx': ['.tsx'] };

export const disk = {
	is_file: (path) => existsSync(path) && statSync(path).isFile(),
	is_folder: (path) => existsSync(path) && statSync(path).isDirectory(),
	read: (path) => readFileSync(path, 'utf8'),
	real: (path) => realpathSync(path)
};

/** What a target of `exports` or `imports` in a package.json leads to. Nothing if no condition fits, null if it is closed. */
function pick(target, conditions, star) {
	if (typeof target === 'string') return star === undefined ? target : target.replaceAll('*', () => star);
	if (target === null) return null;
	if (Array.isArray(target)) {
		for (const t of target) {
			const got = pick(t, conditions, star);
			if (got) return got;
		}
		return undefined;
	}
	for (const [condition, inner] of Object.entries(target)) {
		if (condition !== 'default' && !conditions.has(condition)) continue;
		const got = pick(inner, conditions, star);
		if (got !== undefined) return got;
	}
	return undefined;
}

/** Looks a name up in `exports` or `imports`. The longest pattern that fits goes first. */
function look_up(table, name, conditions) {
	if (Object.hasOwn(table, name) && !name.includes('*')) return pick(table[name], conditions);
	let best;
	for (const key of Object.keys(table)) {
		const at = key.indexOf('*');
		if (at < 0 || !name.startsWith(key.slice(0, at)) || name === key.slice(0, at)) continue;
		const end = key.slice(at + 1);
		if (!name.endsWith(end) || name.length < key.length) continue;
		if (!best || at > best.at || (at === best.at && key.length > best.key.length))
			best = { key, at, star: name.slice(at, name.length - end.length) };
	}
	return best && pick(table[best.key], conditions, best.star);
}

export class Resolver {
	packages = new Map();

	/** `conditions` are those of the build. `modules` are folders to look for packages in after the usual ones. */
	constructor({ conditions, modules = [], files = disk }) {
		this.conditions = new Set(conditions);
		this.modules = modules;
		this.files = files;
	}

	/** A file by its path, which may lack its ending. */
	file(path) {
		const { files } = this;
		if (files.is_file(path)) return path;
		const ending = /\.[^./]+$/.exec(path)?.[0];
		for (const other of written_as[ending] ?? [])
			if (files.is_file(path.slice(0, -ending.length) + other)) return path.slice(0, -ending.length) + other;
		for (const e of endings) if (files.is_file(path + e)) return path + e;
		if (files.is_folder(path))
			for (const e of endings) if (files.is_file(join(path, `index${e}`))) return join(path, `index${e}`);
		return undefined;
	}

	package(folder) {
		if (!this.packages.has(folder)) {
			const path = join(folder, 'package.json');
			this.packages.set(folder, this.files.is_file(path) ? JSON.parse(this.files.read(path)) : undefined);
		}
		return this.packages.get(folder);
	}

	/** The folder of the package that a file belongs to. */
	package_of(path) {
		for (let at = dirname(path); ; at = dirname(at)) {
			if (this.package(at)) return at;
			if (at === dirname(at)) return undefined;
		}
	}

	in_package(folder, rest) {
		const pkg = this.package(folder);
		if (!pkg) return rest === '.' ? this.file(folder) : this.file(join(folder, rest));
		if (pkg.exports !== undefined && pkg.exports !== null) {
			const plain =
				typeof pkg.exports === 'string' || Array.isArray(pkg.exports) || !Object.keys(pkg.exports).some((k) => k.startsWith('.'));
			const target = look_up(plain ? { '.': pkg.exports } : pkg.exports, rest, this.conditions);
			return target ? join(folder, target) : undefined;
		}
		if (rest !== '.') return this.file(join(folder, rest));
		const main =
			(this.conditions.has('svelte') && pkg.svelte) ||
			(this.conditions.has('browser') && typeof pkg.browser === 'string' && pkg.browser) ||
			pkg.module ||
			pkg.main;
		return (main && this.file(join(folder, main))) || this.file(join(folder, 'index'));
	}

	/** The path of what the file `from` means by `name`, or nothing. */
	resolve(name, from) {
		if (/^\.{0,2}\//.test(name) || name === '.' || name === '..') return this.file(absolute(dirname(from), name));
		if (name.startsWith('#')) {
			const folder = this.package_of(from),
				target = folder && look_up(this.package(folder).imports ?? {}, name, this.conditions);
			if (!target) return undefined;
			return /^\.\//.test(target) ? join(folder, target) : this.resolve(target, join(folder, 'package.json'));
		}
		const [, id, rest] = /^((?:@[^/]+\/)?[^/]+)(\/.*)?$/.exec(name) ?? [];
		if (!id) return undefined;
		const inside = rest ? `.${rest}` : '.',
			own = this.package_of(from);
		// A package may ask for itself by its name.
		if (own && this.package(own).name === id && this.package(own).exports) return this.in_package(own, inside);
		const places = [];
		for (let at = dirname(from); ; at = dirname(at)) {
			if (!at.endsWith('/node_modules')) places.push(join(at, 'node_modules'));
			if (at === dirname(at)) break;
		}
		for (const place of [...places, ...this.modules]) {
			const folder = join(place, id);
			if (!this.files.is_folder(folder)) continue;
			const found = this.in_package(folder, inside);
			return found && this.files.real(found);
		}
		return undefined;
	}
}
