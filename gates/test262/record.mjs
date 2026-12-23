// Rewrites recorded.json and v8-known.json from V8 running all of test262: node gates/test262/record.mjs
//   runs_text          runs in which text was run as code. The product has to refuse exactly these.
//   proposals_v8_has   features not in the standard yet that V8 has. Browsers have them, so the product needs them too.
//   v8-known.json      runs that V8 does not pass, by cause
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cache, suite } from '../../toolchain/get.mjs';
import { v8 } from '../engines.mjs';
import { decide, judge, prepare, read_answers } from './judge.mjs';
import { list, refused_features } from './list.mjs';
import { find_text } from './text.mjs';

/** Differences that depend on the processor, not only on V8. */
const by_processor = { 'built-ins/Date/UTC/fp-evaluation-order.js': 'only on arm64: multiplies and adds in one rounding' };

const dir = suite('test262'),
	folders = ['language', 'harness', 'built-ins', 'annexB', 'intl402'];
const { runs } = list(dir, folders, true);
mkdirSync(cache, { recursive: true });
const scratch = mkdtempSync(join(cache, 'gate-'));
const { jobs } = prepare(dir, runs, scratch);
const seen = read_answers(await v8(jobs.map((j) => j.job)), jobs);
const wrong = judge(
	jobs.filter((j) => j.run.want),
	seen,
	{ must_refuse: false }
).bad;
if (wrong.length) throw new Error(`V8 gets planted tests wrong: ${JSON.stringify(wrong)}`);

const real = jobs.filter((j) => !j.run.want),
	verdict = new Map(real.map((j) => [j.run.id, decide(j, seen.get(j.job.id))]));
const text = await find_text(real, seen);
rmSync(scratch, { recursive: true });
const early = [
	...readFileSync(join(dir, 'features.txt'), 'utf8')
		.split('## Standard language features')[0]
		.matchAll(/^[^#\s]\S*/gm)
].map((m) => m[0]);
const has = [];
for (const feature of early) {
	// A test that only expects an error says little: V8 also gives one for syntax it has never heard of.
	const with_it = runs.filter((r) => r.features.includes(feature) && !r.refusals.length && !r.negative),
		passed = with_it.filter((r) => verdict.get(r.id) === 'pass');
	if (!with_it.length) continue;
	if (passed.length * 2 >= with_it.length) has.push(feature);
	console.log(`${feature}: V8 passes ${passed.length} of ${with_it.length}`);
}
const kept = runs.filter(
	(r) => !r.features.some((f) => early.includes(f) && !has.includes(f) && !Object.hasOwn(refused_features, f))
);
const counts = Object.fromEntries(folders.map((f) => [f, kept.filter((r) => r.id.startsWith(`${f}/`)).length]));
const write = (file, value) => writeFileSync(join(import.meta.dirname, file), JSON.stringify(value, null, '\t') + '\n');
write('recorded.json', {
	runs: counts,
	proposals_v8_has: has.sort(),
	runs_text: kept.filter((r) => text.has(r.id)).map((r) => r.id)
});

const groups = {},
	quirk = /scope|global|descriptor|declaration preceding|Cannot prevent extensions|innerX/i;
for (const r of kept) {
	const why = verdict.get(r.id),
		path = r.id.split('#')[0];
	if (why === 'pass' && !by_processor[path]) continue;
	const name = r.refusals.length
		? `outside the standard library V8 is run with: ${r.refusals[0]}`
		: (by_processor[path] ??
			(r.features.includes('tail-call-optimization')
				? 'V8 has no tail calls'
				: quirk.test(why)
					? 'global object of a Node vm context'
					: `V8 answers differently${r.features.length ? `: ${r.features.at(-1)}` : ''}`));
	(groups[name] ??= []).push(r.id);
}
write('v8-known.json', Object.fromEntries(Object.entries(groups).sort(([a], [b]) => (a < b ? -1 : 1))));
console.log(counts, `${text.size} run text as code`);
for (const [k, v] of Object.entries(groups).sort((a, b) => b[1].length - a[1].length))
	console.log(String(v.length).padStart(6), k);
