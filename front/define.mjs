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

export function with_values(code, values) {
	const names = Object.keys(values).filter((name) => code.includes(name.split('.').at(-1)));
	if (names.length === 0) return code;
	const found = [],
		declared = new Set(),
		/** The names that a pattern declares. */
		declare = (p) => {
			if (!p) return;
			if (p.type === 'Identifier') declared.add(p.name);
			else [p.properties, p.elements, p.params, p.value, p.left, p.argument].flat().forEach(declare);
		},
		visit = (n, parent, key) => {
			if (n === null || typeof n !== 'object') return;
			if (Array.isArray(n)) return n.forEach((x) => visit(x, parent, key));
			if (typeof n.type !== 'string') return;
			if (n.type === 'VariableDeclarator' || /^(Function|Class|Import\w+Spec)/.test(n.type)) declare(n.id ?? n.local);
			if (n.params) n.params.forEach(declare);
			if (n.type === 'CatchClause') declare(n.param);
			const name = name_of(n),
				is_name = (parent?.type === 'MemberExpression' || parent?.type === 'Property') && key !== 'object' && key !== 'value';
			if (name !== undefined && names.includes(name) && (!is_name || parent.computed)) {
				const written = (parent?.type === 'AssignmentExpression' && key === 'left') || parent?.type === 'UpdateExpression';
				if (!written) found.push({ n, name, short: parent?.type === 'Property' && parent.shorthand });
				return;
			}
			for (const k in n) if (k !== 'type' && !(k === 'key' && n.shorthand)) visit(n[k], n, k);
		};
	visit(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }));
	let out = code;
	for (const { n, name, short } of found.sort((a, b) => b.n.start - a.n.start)) {
		if (declared.has(name.split('.')[0])) throw refused(`define: ${name}, which is also a variable of a module`);
		out = `${out.slice(0, n.start)}${short ? `${name}: ` : ''}(${values[name]})${out.slice(n.end)}`;
	}
	return out;
}
