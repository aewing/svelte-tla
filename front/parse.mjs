// node parse.mjs < REQUESTS > IMAGE
// Each request is a line of JSON: { path, kind }, or { path, kind, text } for code that is not in a file. `kind` is
// 'script', 'module', 'json' or 'text'. The image also holds the modules that these import, and those they import.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Image, parse } from './tree.mjs';

/** Every module that a tree names, with the kind it is imported as. An import() whose module is worked out while the
 *  program runs is not among them. The engine asks for that one when it gets there. */
function imports(tree) {
	const found = [], kind_of = (attributes) => attributes?.find((a) => (a.key.name ?? a.key.value) === 'type')?.value.value ?? 'module';
	const visit = (n) => {
		if (Array.isArray(n)) return n.forEach(visit);
		if (!n || typeof n.type !== 'string') return;
		if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(n.type) && n.source) found.push([n.source.value, kind_of(n.attributes)]);
		if (n.type === 'ImportExpression' && n.source.type === 'Literal' && typeof n.source.value === 'string' && !n.options) found.push([n.source.value, 'module']);
		for (const key in n) if (typeof n[key] === 'object') visit(n[key]);
	};
	visit(tree);
	return found;
}

const image = new Image(), done = new Set(), queue = readFileSync(0, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
for (const { path, kind, text: given } of queue) {
	const key = `${kind} ${path}`;
	if (done.has(key)) continue;
	done.add(key);
	if (given === undefined && !(existsSync(path) && statSync(path).isFile())) { image.add_missing(path); continue; }
	const text = given ?? readFileSync(path, 'utf8').replace(/^\ufeff/, (mark) => (kind === 'json' ? '' : mark));
	if (kind !== 'script' && kind !== 'module') { image.add_text(path, text); continue; }
	let tree;
	try { tree = parse(text, kind === 'module'); } catch (e) { if (!(e instanceof SyntaxError)) throw e; tree = e; }
	image.add(path, kind === 'module', text, tree);
	if (!(tree instanceof Error)) for (const [name, as] of imports(tree)) if (/^\.{0,2}\//.test(name)) queue.push({ path: resolve(dirname(path), name), kind: as });
}
process.stdout.write(image.encode());
