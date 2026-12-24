// node gates/tla/record.mjs --part I/N --out FILE   run TLC on one share of the models
// node gates/tla/record.mjs --join FILE...          join the shares and compare them with models.json
//                                  --write          ... or replace models.json
// TLC needs Java. It is only needed here. The gates use what is recorded.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { cache, pins } from '../../toolchain/get.mjs';
import { candidates } from './list.mjs';
import { model, seeds } from './random.mjs';
import { ask, limit_s } from './tlc.mjs';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		part: { type: 'string', default: '0/1' },
		out: { type: 'string' },
		join: { type: 'boolean' },
		write: { type: 'boolean' },
		only: { type: 'string' }
	}
});
const file = join(import.meta.dirname, 'models.json');
/** Only answers that took at most half of the limit are listed, so that a slower machine still confirms the list. */
const listed_s = limit_s / 2;

if (values.join) {
	const shares = positionals.map((f) => JSON.parse(readFileSync(f, 'utf8'))),
		{ parts } = shares[0];
	if (new Set(shares.map((s) => s.part)).size !== parts || shares.length !== parts)
		throw new Error(`these are not all ${parts} shares`);
	const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
	const now = {
		tlc: pins.suites[pins.tools.tlc.source].commit,
		models: sorted(Object.assign({}, ...shares.map((s) => s.models))),
		left_out: sorted(Object.assign({}, ...shares.map((s) => s.left_out)))
	};
	const was = JSON.parse(readFileSync(file, 'utf8')),
		seconds = Object.assign({}, ...shares.map((s) => s.seconds)),
		slow = Object.assign({}, ...shares.map((s) => s.slow));
	for (const [id, s] of Object.entries(seconds)) {
		// Near the limit, a model that is listed stays so, and one that is left out as too slow does too.
		const near = !values.write && (was.models[id] ? s <= limit_s : was.left_out[id] === slow[id] && s > listed_s / 2);
		if (near ? was.models[id] : s <= listed_s) continue;
		delete now.models[id];
		now.left_out[id] = slow[id];
	}
	now.left_out = sorted(now.left_out);
	const verdicts = {};
	for (const [id, m] of Object.entries(now.models)) {
		const k = `${id.split('/')[0]}: ${m.verdict}`;
		verdicts[k] = (verdicts[k] ?? 0) + 1;
	}
	console.log(verdicts, Object.keys(now.left_out).length, 'left out');
	if (values.write) writeFileSync(file, JSON.stringify(now, null, '\t') + '\n');
	else {
		const problems = [];
		for (const part of ['models', 'left_out'])
			for (const id of new Set([...Object.keys(was[part]), ...Object.keys(now[part])])) {
				const [a, b] = [was, now].map((x) => JSON.stringify(x[part][id]));
				if (a !== b) problems.push(`${id}: listed as ${a}, now ${b}`);
			}
		for (const p of problems.slice(0, 60)) console.log(p);
		console.log(problems.length ? `${problems.length} problems` : 'the committed list matches this run');
		process.exitCode = problems.length ? 1 : 0;
	}
	process.exit();
}

const [part, parts] = values.part.split('/').map(Number);
mkdirSync(cache, { recursive: true });
const scratch = mkdtempSync(join(cache, 'tlc-')),
	{ all, left_out } = candidates();
for (const seed of seeds) {
	const m = model(seed),
		dir = join(scratch, 'random');
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, `${m.name}.tla`), m.module);
	writeFileSync(join(dir, `${m.name}.cfg`), m.config);
	all.push({ id: `random/${seed}`, module: join(dir, `${m.name}.tla`), config: join(dir, `${m.name}.cfg`) });
}

/** Models with which TLC ended in a way that is not understood, or that does not fit the examples' own list. The recording
 *  fails if there are any. */
const unknown = [];
/** Where the examples call an outcome something else than TLC does. */
const said_otherwise = { 'examples/SpecificationRefinement/bad.cfg': 'liveness failure' };
const outcomes = {
	success: 'holds',
	'safety failure': 'invariant',
	'liveness failure': 'temporal',
	'deadlock failure': 'deadlock',
	'assumption failure': 'assumption'
};
/** Whether an outcome is what the examples say it is. TLC's settings could be wrong here in a way that nothing else shows. */
function check_said({ id, said }, { verdict, distinct }) {
	if (!said || said_otherwise[id] === said.result) return;
	const same =
		outcomes[said.result] === verdict &&
		(verdict !== 'holds' || distinct === undefined || said.distinct === undefined || said.distinct === distinct);
	if (!same)
		unknown.push(`${id}: the examples say ${said.result} with ${said.distinct} states, but it is ${verdict} with ${distinct}`);
}

const mine = all.filter((m, i) => i % parts === part && (!values.only || new RegExp(values.only).test(m.id))),
	models = {},
	seconds = {},
	slow = {},
	out = part === 0 ? Object.fromEntries(left_out) : {},
	queue = [...mine];
await Promise.all(
	Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, async () => {
		for (let m; (m = queue.shift());) {
			const got = await ask(m, scratch);
			if (got.unknown) unknown.push(got.unknown);
			else if (got.left_out) out[m.id] = got.left_out;
			else {
				check_said(m, got.answer);
				((seconds[m.id] = got.seconds), (slow[m.id] = got.slow));
				models[m.id] = { item: got.item, ...got.answer, ...(got.refuse.length && { refuse: got.refuse }) };
			}
		}
	})
);
rmSync(scratch, { recursive: true });
console.log(`${mine.length} models, ${Object.keys(models).length} with an answer`);
if (values.out) writeFileSync(values.out, JSON.stringify({ part, parts, models, seconds, slow, left_out: out }));
if (unknown.length) {
	console.log(`${unknown.length} outcomes are not explained:\n${unknown.join('\n\n')}`);
	process.exitCode = 1;
}
