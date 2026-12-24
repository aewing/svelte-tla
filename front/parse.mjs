// Turns programs into images for the engine. Each request is a line of JSON: { path, kind, given, before, after, text }.
// `kind` is 'script', 'module', 'json', 'text' or 'css'. If something is given, `before` and `after` go around the file's text, or around
// `text` if there is no file. The image starts with what was given, in order. Then come the other files, and the modules
// that all of these import. A first line { project } says what the files belong to, which decides how modules are found and
// how files become JavaScript. Without one, only paths can be imported, and files are taken as they are.
// With `alone`, what a file imports is left out: the engine finds that by itself.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Image, parse } from './tree.mjs';

const plain = {
	find: (name, from) => (/^\.{0,2}\//.test(name) ? resolve(dirname(from), name) : undefined),
	read: (path, kind) =>
		existsSync(path) && statSync(path).isFile()
			? readFileSync(path, 'utf8').replace(/^\ufeff/, (mark) => (kind === 'json' ? '' : mark))
			: undefined
};

/** Every module that a tree names, with the kind it is imported as. An import() whose module is worked out while the
 *  program runs is not among them. The engine asks for that one when it gets there. */
function imports(tree) {
	const found = [],
		kind_of = (attributes) => attributes?.find((a) => (a.key.name ?? a.key.value) === 'type')?.value.value ?? 'module';
	const visit = (n) => {
		if (Array.isArray(n)) return n.forEach(visit);
		if (!n || typeof n.type !== 'string') return;
		if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(n.type) && n.source)
			found.push([n.source.value, kind_of(n.attributes)]);
		if (n.type === 'ImportExpression' && n.source.type === 'Literal' && typeof n.source.value === 'string' && !n.options)
			found.push([n.source.value, 'module']);
		for (const key in n) if (typeof n[key] === 'object') visit(n[key]);
	};
	visit(tree);
	return found;
}

/** `project_of` gives the project that a first line is about: how it finds a module, and how it reads a file. */
export function image_of(requests, project_of) {
	const image = new Image(),
		done = new Set(),
		queue = requests.split('\n').filter(Boolean).map(JSON.parse);
	const first = queue[0]?.project ? queue.shift() : undefined,
		project = first ? project_of(first.project) : plain;
	for (const { path, kind, given, before = '', after = '', text: own } of queue) {
		const key = `${kind} ${path}`;
		if (!given && done.has(key)) continue;
		if (!given) done.add(key);
		// The engine keeps the files it was given, as long as they cannot change.
		if (!given && project.sent?.has(key)) continue;
		if (project.sent && !path.includes('/_output/')) project.sent.add(key);
		let tree,
			text = '';
		try {
			const inside = typeof own === 'string' ? own : project.read(path, kind);
			if (typeof inside !== 'string') {
				image.add_missing(path);
				project.sent?.delete(key);
				continue;
			}
			text = before + inside + after;
			if (kind === 'json' || kind === 'text' || kind === 'css') {
				image.add_data(path, kind, text);
				continue;
			}
			tree = parse(text, kind === 'module');
		} catch (e) {
			if (!(e instanceof SyntaxError) && !e.cannot_compile && !e.refused) throw e;
			tree = e;
		}
		// Only what is found in another way than by its path has to be told to the engine.
		const found = [];
		if (!(tree instanceof Error) && !first?.alone)
			for (const [name, as] of imports(tree)) {
				const at = project.find(name, path);
				if (at === undefined) continue;
				if (project !== plain) found.push(name, at);
				queue.push({ path: at, kind: as });
			}
		image.add(path, kind === 'module', text, tree, found);
	}
	return image.encode();
}
