// node gates/same/run.mjs [--engine chrome] [--write] [NAME]...
// Runs the pages in pages/ and compares, line by line, what they say with what the pinned Chrome said.
// Each holds something that the engine once did in another way than Chrome while no test of a suite noticed.
// --engine chrome checks the record itself. Chrome plays animations in real time, so on a busy computer it gets up to five
// tries at a page. The engine gets one. --write makes it again.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { product } from '../engines.mjs';
import { chrome } from '../page/chrome.mjs';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { engine: { type: 'string', default: 'product' }, write: { type: 'boolean' } }
});
const dir = import.meta.dirname,
	file = join(dir, 'chrome.json');
const all = readdirSync(join(dir, 'pages'))
		.map((f) => f.replace(/\.html$/, ''))
		.sort(),
	names = positionals.length ? positionals : all;
const jobs = names.map((id) => ({
	id,
	url: `http://web-platform.test:8000/pages/${id}.html`,
	page: join(dir, 'pages', `${id}.html`),
	root: dir,
	replace: {}
}));
const answers = new Map(
	(values.write || values.engine === 'chrome' ? await chrome(jobs) : product(jobs, {}, 'page')).map((a) => [a.id, a])
);
if (values.write) {
	const record = positionals.length ? JSON.parse(readFileSync(file, 'utf8')) : {};
	for (const id of names) {
		const a = answers.get(id);
		if (a.end !== 'done') throw new Error(`${id}: ${a.error} ${a.message}`);
		record[id] = a.printed;
	}
	writeFileSync(file, `${JSON.stringify(record, Object.keys(record).sort(), '\t')}\n`);
}
const said = JSON.parse(readFileSync(file, 'utf8'));
const difference = (id) => {
	const a = answers.get(id),
		want = said[id] ?? [],
		got = a?.printed ?? [],
		at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => want[i] !== got[i]);
	if (a?.end === 'done' && at === undefined && want.length) return null;
	return `${at === undefined ? 'the same' : `line ${at + 1}\n  Chrome: ${want[at]}\n  now:    ${got[at]}`}\n  end:    ${a?.end} ${a?.error ?? ''} ${a?.message ?? ''}`;
};
if (values.engine === 'chrome' && !values.write)
	for (let more = 4, again; more > 0 && (again = jobs.filter((j) => difference(j.id) !== null)).length; more--)
		for (const j of again) answers.set(j.id, (await chrome([j]))[0]);
let wrong = Object.keys(said).filter((id) => !all.includes(id)).length,
	lines = 0;
for (const id of names) {
	lines += said[id]?.length ?? 0;
	const why = difference(id);
	if (why === null) continue;
	wrong++;
	console.log(`${id}: ${why}`);
}
console.log(`${names.length - wrong} of ${names.length} pages say the same as Chrome, ${lines} lines`);
process.exit(wrong ? 1 : 0);
