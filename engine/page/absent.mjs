// node absent.mjs CHROME.json ENGINE.json > 89-absent.js
// Makes the list of what Chrome has and the engine does not. Both files are what web/surface.mjs finds, one in Chrome and one in
// the engine without the list. Whatever is in it is refused by name when it is used, so no program takes a wrong turn because
// something seems to be missing.
import { readFileSync } from 'node:fs';
const [chrome, engine] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const members = {},
	statics = {},
	gone = [];
for (const [name, i] of Object.entries(chrome.interfaces)) {
	const own = engine.interfaces[name];
	if (!own) continue;
	const missing = (part) => Object.keys(i[part] ?? {}).filter((k) => !(k in (own[part] ?? {})) && !k.startsWith('Symbol('));
	if (missing('members').length) members[name] = missing('members');
	if (missing('statics').length) statics[name] = missing('statics');
}
for (const name of Object.keys(chrome.globals))
	if (!(name in engine.globals) && chrome.globals[name].startsWith('own ') && name !== 'NodeRange') gone.push(name);
const table = (o) =>
	`{\n\t__proto__: null${Object.keys(o)
		.sort()
		.map((k) => `,\n\t${k}: '${o[k].sort().join(' ')}'`)
		.join('')}\n}`;
process.stdout.write(`// Made by absent.mjs. What Chrome has and this engine does not.

const absent_globals = '${gone.sort().join(' ')}';
const absent_members = ${table(members)};
const absent_statics = ${table(statics)};
`);
