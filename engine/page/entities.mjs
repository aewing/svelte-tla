// Makes 10-entities.js from the list of character references in the pinned web platform tests:
//   node engine/page/entities.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { suite } from '../../toolchain/get.mjs';

const source = readFileSync(join(suite('wpt'), 'html/syntax/parsing/named-character-references-data.js'), 'utf8'),
	groups = {};
for (const [, name, points] of source.matchAll(/'&([A-Za-z0-9]+;?)': \{ 'codepoints': \[([^\]]*)\]/g))
	(groups[name[0]] ??= []).push(
		`${name}=${points
			.split(',')
			.map((p) => parseInt(p, 16).toString(16))
			.join('+')}`
	);
const count = Object.values(groups).flat().length;
if (count !== 2231) throw new Error(`expected 2231 names, not ${count}`);
writeFileSync(
	new URL('10-entities.js', import.meta.url),
	`// Made by entities.mjs. The names of characters by their first letter, each with its code points.
const entity_names = {
	__proto__: null,
${Object.keys(groups)
	.sort()
	.map((k) => `	${k}: ' ${groups[k].join(' ')} '`)
	.join(',\n')}
};
`
);
