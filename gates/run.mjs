// Runs gates: node gates/run.mjs [ITEM...] [--engine NAME] [--part I/N] [--list FILE]
// With no item, runs all 25. Exits with 0 only if every gate asked for passes.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { items } from './items.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { engine: { type: 'string', default: 'product' }, part: { type: 'string', default: '0/1' }, list: { type: 'string' } } });
const [part, parts] = values.part.split('/').map(Number);
if (!(part >= 0 && part < parts)) throw new Error(`bad --part ${values.part}`);
const asked = positionals.length ? positionals.map((p) => items.find((i) => i.id === +p) ?? (() => { throw new Error(`no item ${p}`); })()) : items;

// Differences between V8 and test262 are allowed only for the reference engine, never for the product.
const file = join(import.meta.dirname, 'test262/v8-known.json');
const known = values.engine === 'v8' && existsSync(file) ? Object.values(JSON.parse(readFileSync(file, 'utf8'))).flat() : [];

// Some tests crash the reference engine. Its memory dumps would fill the disk.
if (process.platform === 'linux') spawnSync('prlimit', ['--pid', String(process.pid), '--core=0']);

let failed = 0;
const all = [];
for (const item of asked) {
	let problems, summary, note;
	if (!item.gate) [problems, summary] = [[[`item ${item.id}`, 'no gate is written yet']], 'no gate yet'];
	else try { ({ problems, summary, note } = await item.gate({ engine: values.engine, part, parts, known })); }
	catch (e) { [problems, summary] = [[[`item ${item.id}`, e.message]], e.message]; }
	if (problems.length) failed++;
	console.log(`${problems.length ? 'NOT DONE' : 'done    '} ${String(item.id).padStart(2)}  ${item.title}: ${summary}`);
	if (note) console.log(`             ${note}`);
	if (item.gate) for (const [id, why] of problems.slice(0, 12)) console.log(`             ${id}: ${why}`);
	all.push(...problems);
}
if (values.list) writeFileSync(values.list, all.map(([id, why]) => `${id}\t${why}\n`).join(''));
console.log(`${asked.length - failed} of ${asked.length} gates pass with engine '${values.engine}'`);
process.exitCode = failed ? 1 : 0;
