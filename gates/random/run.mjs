// node gates/random/run.mjs [--seed N] [--count N] [--keep FOLDER]
// Runs random programs in the engine and in Node's V8, and compares what they print. Prints the numbers of those that
// differ, with the first line that does. --keep writes these programs to a folder.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { product, v8 } from '../engines.mjs';
import { program } from './program.mjs';

const { values } = parseArgs({
	options: { seed: { type: 'string', default: '1' }, count: { type: 'string', default: '2000' }, keep: { type: 'string' } }
});
const dir = mkdtempSync(join(tmpdir(), 'svelte-tla-random-')),
	jobs = [],
	first = +values.seed;
if (values.keep) mkdirSync(values.keep, { recursive: true });
for (let seed = first; seed < first + +values.count; seed++) {
	const file = join(dir, `${seed}.js`);
	writeFileSync(file, program(seed));
	jobs.push({ id: String(seed), goal: 'script', scripts: [], file, before: '', after: '', async: false });
}
try {
	const by = (list) => new Map(list.map((a) => [a.id, a])),
		theirs = by(await v8(jobs, { quick: true }));
	// A few never end, or take so long that nobody can tell. Nothing can be compared then.
	const ending = jobs.filter((j) => !['crash', 'hung'].includes(theirs.get(j.id).error)),
		ours = by(product(ending, {}));
	const count = { same: 0, 'not JavaScript': 0, endless: jobs.length - ending.length, refused: 0, different: 0 };
	let lines = 0;
	for (const { id, file } of ending) {
		const a = theirs.get(id),
			b = ours.get(id);
		// A few come out with a syntax error. Both have to say so.
		if (a.end === 'parse' && b.end === 'parse') {
			count['not JavaScript']++;
			continue;
		}
		if (b.end === 'refused') {
			count.refused++;
			console.log(`${id}: refused as ${b.error}`);
			continue;
		}
		const n = Math.max(a.printed.length, b.printed.length),
			at = Array.from({ length: n }, (_, i) => i).find((i) => a.printed[i] !== b.printed[i]);
		if (at === undefined && a.end === b.end) {
			(count.same++, (lines += n));
			continue;
		}
		count.different++;
		console.log(
			`${id}: ${at === undefined ? `ends as ${a.end} ${a.error ?? ''} ${a.message ?? ''} in V8 and as ${b.end} ${b.error ?? ''} ${b.message ?? ''} here` : `line ${at + 1} of ${n}\n  V8:   ${String(a.printed[at]).slice(0, 200)}\n  here: ${String(b.printed[at]).slice(0, 200)}`}`
		);
		if (values.keep) writeFileSync(join(values.keep, `${id}.js`), program(+id));
	}
	console.log(count, `${lines} lines the same`);
	process.exitCode = count.different ? 1 : 0;
} finally {
	rmSync(dir, { recursive: true });
}
