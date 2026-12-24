// Puts the values in that Vite puts into a build: `import.meta.env`, and what `define` says.
import { parse } from 'acorn';

/** `import.meta.env.MODE` of the node for it, or nothing if it is something else. */
function name_of(n) {
	if (n.type === 'Identifier') return n.name;
	if (n.type === 'MetaProperty') return 'import.meta';
	if (n.type !== 'MemberExpression') return undefined;
	const from = name_of(n.object),
		key = n.computed ? (typeof n.property.value === 'string' ? n.property.value : undefined) : n.property.name;
	return from === undefined || key === undefined ? undefined : `${from}.${key}`;
}
const refused = (what) => Object.assign(new Error(`refused: ${what}`), { refused: true });
/** Where an identifier only names something, unless it is in brackets: [the kind of node around it, its place there]. */
const only_names = [
	[/^(MemberExpression|(Private)?(Property|Method)Definition|Property)$/, /^(property|key)$/],
	[/^(Import|Export)\w*Specifier$|^ExportAllDeclaration$/, /^(imported|exported|local)$/],
	[/^(LabeledStatement|BreakStatement|ContinueStatement)$/, /^label$/]
];

/**
 * Each value becomes a call of a function, because a name at the start of a line means the same as what was there: a "(" would
 * go on with the line before. Such functions are there before anything of the module runs.
 */
export function with_values(code, values) {
	const names = Object.keys(values).filter((name) => code.includes(name.split('.').at(-1)));
	if (names.length === 0 && !code.includes('glob')) return code;
	const found = [],
		declared = new Set(),
		/** The names that a pattern declares. */
		declare = (p) => {
			if (!p) return;
			if (p.type === 'Identifier') declared.add(p.name);
			else [p.properties, p.elements, p.value, p.left, p.argument].flat().forEach(declare);
		},
		visit = (n, parent, key) => {
			if (n === null || typeof n !== 'object') return;
			if (Array.isArray(n)) return n.forEach((x) => visit(x, parent, key));
			if (typeof n.type !== 'string') return;
			if (n.type === 'VariableDeclarator' || /^(Function|Class)(Declaration|Expression)$/.test(n.type)) declare(n.id);
			if (/^Import\w*Specifier$/.test(n.type)) declare(n.local);
			if (n.params) n.params.forEach(declare);
			if (n.type === 'CatchClause') declare(n.param);
			const name = name_of(n);
			if (name === 'import.meta.glob') throw refused('import.meta.glob');
			if (name !== undefined && names.includes(name)) {
				const written = (parent?.type === 'AssignmentExpression' && key === 'left') || parent?.type === 'UpdateExpression',
					names_it = !parent?.computed && only_names.some(([kind, place]) => kind.test(parent?.type) && place.test(key));
				if (!written && !names_it) found.push({ n, name, parent, key });
				return;
			}
			for (const k in n) if (k !== 'type' && !(k === 'key' && n.shorthand)) visit(n[k], n, k);
		};
	visit(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }));
	if (found.length === 0) return code;
	let out = code;
	const used = [];
	for (const { n, name, parent, key } of found.sort((a, b) => b.n.start - a.n.start)) {
		if (declared.has(name.split('.')[0])) throw refused(`define: ${name}, which is also a variable of a module`);
		if (!used.includes(name)) used.push(name);
		let call = `__svelte_tla_value_${used.indexOf(name)}()`;
		// `new f()()` would make an object of f.
		if (parent?.type === 'NewExpression' && key === 'callee') call = `(${call})`;
		if (parent?.type === 'Property' && parent.shorthand) call = `${name}: ${call}`;
		out = out.slice(0, n.start) + call + out.slice(n.end);
	}
	// On the first line, so that the others keep their numbers.
	return used.map((name, i) => `function __svelte_tla_value_${i}() { return (${values[name]}); } `).join('') + out;
}
