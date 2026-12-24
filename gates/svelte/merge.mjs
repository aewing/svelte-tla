// node gates/svelte/merge.mjs FILE...
// Joins the lists that the "Svelte tests" workflow uploads, one per setting, into tests.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settings } from './list.mjs';

const parts = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8'))),
	{ version, commit } = parts[0];
if (parts.some((p) => p.commit !== commit)) throw new Error('these lists are for different versions of Svelte');
const all = Object.assign({}, ...parts.map((p) => p.settings));
for (const s of settings) if (!all[s]) throw new Error(`no list for the setting ${s}`);
writeFileSync(
	join(import.meta.dirname, 'tests.json'),
	JSON.stringify({ version, commit, settings: Object.fromEntries(settings.map((s) => [s, all[s]])) }, null, '\t') + '\n'
);
