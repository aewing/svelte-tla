// Runs gates: node gates/run.mjs [ITEM...] [--claimed] [--part I/N] [--engine v8|chrome] [--list FILE] [--seen FILE]
// With no item, runs all 25. With --claimed, runs the items listed as done in done.json.
// Exits with 0 only if every gate asked for passes. "done" is printed only for the product and only for a whole gate.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { engines } from './engines.mjs';
import { items } from './items.mjs';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		engine: { type: 'string', default: 'product' },
		part: { type: 'string', default: '0/1' },
		list: { type: 'string' },
		seen: { type: 'string' },
		claimed: { type: 'boolean', default: false }
	}
});
const read = (file) => JSON.parse(readFileSync(join(import.meta.dirname, file), 'utf8'));
if (!Object.hasOwn(engines, values.engine)) throw new Error(`no engine ${values.engine}`);
if (!/^\d{1,4}\/\d{1,4}$/.test(values.part)) throw new Error(`bad --part ${values.part}`);
const [part, parts] = values.part.split('/').map(Number),
	reference = values.engine !== 'product';
if (part >= parts) throw new Error(`bad --part ${values.part}`);
if (values.claimed && (positionals.length || reference || parts > 1))
	throw new Error('--claimed runs whole gates with the product, and takes no items');
const find = (id) =>
	items.find((i) => String(i.id) === String(id)) ??
	(() => {
		throw new Error(`no item ${id}`);
	})();
const asked = values.claimed ? read('done.json').map(find) : positionals.length ? positionals.map(find) : items;
// What is claimed is claimed of the engine in this repository.
if (values.claimed) delete process.env.SVELTE_TLA_ENGINE;
if (values.claimed && !asked.length) {
	console.log('no item is claimed done yet');
	process.exit(0);
}

// Some tests crash the reference engine. Its memory dumps would fill the disk.
if (process.platform === 'linux') spawnSync('prlimit', ['--pid', String(process.pid), '--core=0']);

let failed = 0;
const all = [],
	seen = {},
	who = { v8: 'V8', chrome: 'Chrome' }[values.engine];
for (const item of asked) {
	const problems = reference ? [] : item.missing.map((m) => [m, 'not written yet']);
	const gates = (item.gates ?? []).filter((g) => !reference || g.reference === values.engine),
		summaries = [],
		notes = [];
	for (const gate of gates) {
		try {
			const result = await gate({ engine: values.engine, part, parts });
			(problems.push(...result.problems), summaries.push(result.summary), Object.assign(seen, result.seen));
			if (result.note) notes.push(result.note);
		} catch (e) {
			(problems.push([`item ${item.id}`, e.message]), summaries.push(e.message));
		}
	}
	if (reference && !gates.length) problems.push([`item ${item.id}`, 'no gate to compare with']);
	const summary = summaries.join('; ') || 'no gate yet';
	const ok = !problems.length;
	if (!ok) failed++;
	const word = reference ? `${who} ${ok ? 'agrees' : 'differs'}` : !ok ? 'NOT DONE  ' : parts > 1 ? 'part passes' : 'done      ';
	console.log(`${word} ${String(item.id).padStart(2)}  ${item.title}${parts > 1 ? `, part ${values.part}` : ''}: ${summary}`);
	for (const note of notes) console.log(`               ${note}`);
	if (gates.length) for (const [id, why] of problems.slice(0, 12)) console.log(`               ${id}: ${why}`);
	all.push(...problems);
}
if (values.seen) writeFileSync(values.seen, JSON.stringify(seen, null, '\t') + '\n');
if (values.list) writeFileSync(values.list, all.map(([id, why]) => `${id}\t${why}\n`).join(''));
const passed = asked.length - failed;
console.log(
	reference
		? `${who} agrees with ${passed} of ${asked.length} gates. This says nothing about Svelte TLA.`
		: `${passed} of ${asked.length} gates pass${parts > 1 ? `, for part ${values.part} only` : ''}`
);
process.exitCode = failed ? 1 : 0;
