// node gates/tla/record.mjs --part I/N --out FILE   run TLC on one share of the models
// node gates/tla/record.mjs --join FILE...          join the shares and compare them with models.json
//                                  --write          ... or replace models.json
// TLC needs Java. It is only needed here. The gates use what is recorded.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { cache, pins, tool } from '../../toolchain/get.mjs';
import { allowed, candidates, libraries, text_of } from './list.mjs';
import { model, seeds } from './random.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { part: { type: 'string', default: '0/1' }, out: { type: 'string' }, join: { type: 'boolean' }, write: { type: 'boolean' }, only: { type: 'string' } } });
const file = join(import.meta.dirname, 'models.json');
/** TLC gets 10 minutes for a model. Only answers that took at most half of that are listed, so that a slower machine still
 *  confirms the list. */
const limit_s = 600, listed_s = limit_s / 2, too_slow = 'takes TLC more than 5 minutes here';

if (values.join) {
	const shares = positionals.map((f) => JSON.parse(readFileSync(f, 'utf8'))), { parts } = shares[0];
	if (new Set(shares.map((s) => s.part)).size !== parts || shares.length !== parts) throw new Error(`these are not all ${parts} shares`);
	const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
	const now = { tlc: pins.tools.tlc.any.sha256, models: sorted(Object.assign({}, ...shares.map((s) => s.models))), left_out: sorted(Object.assign({}, ...shares.map((s) => s.left_out))) };
	const was = JSON.parse(readFileSync(file, 'utf8')), seconds = Object.assign({}, ...shares.map((s) => s.seconds));
	for (const [id, s] of Object.entries(seconds)) {
		// Near the limit, a model that is listed stays so, and one that is left out as too slow does too.
		const near = !values.write && (was.models[id] ? s <= limit_s : was.left_out[id] === too_slow && s > listed_s / 2);
		if (near ? was.models[id] : s <= listed_s) continue;
		delete now.models[id];
		now.left_out[id] = too_slow;
	}
	now.left_out = sorted(now.left_out);
	const verdicts = {};
	for (const [id, m] of Object.entries(now.models)) { const k = `${id.split('/')[0]}: ${m.verdict}`; verdicts[k] = (verdicts[k] ?? 0) + 1; }
	console.log(verdicts, Object.keys(now.left_out).length, 'left out');
	if (values.write) writeFileSync(file, JSON.stringify(now, null, '\t') + '\n');
	else {
		const problems = [];
		for (const part of ['models', 'left_out']) for (const id of new Set([...Object.keys(was[part]), ...Object.keys(now[part])])) {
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
const libs = await libraries(), jars = [join(await tool('tlc'), 'tla2tools.jar'), join(await tool('community-modules'), basename(pins.tools['community-modules'].any.url)), ...libs].join(':');
mkdirSync(cache, { recursive: true });
const scratch = mkdtempSync(join(cache, 'tlc-')), { all, left_out } = candidates();
for (const seed of seeds) {
	const m = model(seed), dir = join(scratch, 'random');
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, `${m.name}.tla`), m.module);
	writeFileSync(join(dir, `${m.name}.cfg`), m.config);
	all.push({ id: `random/${seed}`, module: join(dir, `${m.name}.tla`), config: join(dir, `${m.name}.cfg`) });
}

const codes = { 2107: 'invariant', 2110: 'invariant', 2108: 'step property', 2112: 'step property', 2114: 'deadlock', 2116: 'temporal', 2104: 'assumption', 2404: 'postcondition', 2780: 'possible', 2193: 'holds' };
/** Codes with which TLC says that a model makes no sense: it does not parse, names something that is not there, leaves a
 *  variable without a value, or applies an operator to the wrong kind of value. Whoever evaluates it has to say so. */
const senseless = new Set([2102, 2105, 2106, 2109, 2111, 2113, 2115, 2132, 2141, 2142, 2143, 2144, 2146, 2148, 2154, 2155, 2158, 2164, 2165, 2169, 2170, 2171, 2176, 2179, 2181, 2182, 2183, 2184, 2215, 2222, 2223,
	2224, 2225, 2226, 2227, 2228, 2229, 2230, 2231, 2232, 2233, 2234, 2235, 2236, 2237, 2241, 2242, 2243, 2246, 2247, 2248, 2250, 2252, 2266, 2280, 2281, 2283, 3002, 5001, 5002, 5003, 5004, 5005, 5006, 5007]);
/** Codes for what only TLC cannot do. Such a model says nothing about another evaluator, so it is left out. */
const limits = {
	1000: 'it stops with an unexpected exception', 1001: 'it runs out of memory', 1005: 'its stack overflows', 2128: 'it has a bug there', 2139: 'it cannot tell which variables a subscript has',
	2147: 'it cannot store a state', 2149: 'it wants no constant invariant', 2156: 'it does not support something in it', 2172: 'there are too many states', 2178: 'a set is too large for it', 2213: 'it cannot handle a temporal formula',
	2214: 'it cannot handle a temporal formula', 2238: 'it cannot handle a subscript', 2239: 'it cannot handle a conjunct', 2240: 'it cannot handle two next-state relations', 2244: 'it has no real numbers', 2249: 'it cannot handle a temporal formula',
	2251: 'it cannot handle a temporal formula', 2253: 'it wants no tautology', 2254: 'it overflows', 2255: 'it wants no property of single states', 2257: 'it wants a specification', 2258: 'it wants no tautology', 2259: 'it wants fairness', 2265: 'its integers have 32 bits',
	2272: 'it wants a temporal property', 2273: 'it wants a temporal property', 2274: 'it wants a temporal property', 2279: 'it has no symmetry there', 2284: 'it has no constraints there', 2288: 'it checks no theorems'
};
/** Models with which TLC ended in a way that is in neither list. The recording fails if there are any. */
const unknown = [];
/** TLC's answer about one model, { left_out } with a reason, or null if it took too long. */
async function ask({ id, module, config }) {
	// TLC writes next to the model, so each run gets a copy of the folder.
	const dir = mkdtempSync(join(scratch, 'run-')), from = dirname(module);
	for (const f of readdirSync(from)) if (statSync(join(from, f)).isFile() && (!id.startsWith('random/') || f.startsWith(basename(module, '.tla') + '.'))) copyFileSync(join(from, f), join(dir, f));
	copyFileSync(config, join(dir, 'model.cfg'));
	const args = ['-XX:+UseSerialGC', '-Xmx3g', '-Xss16m', '-cp', jars, 'tlc2.TLC', '-tool', '-workers', '1', '-seed', '1', '-fp', '1', '-lncheck', 'final', '-noGenerateSpecTE', '-metadir', join(dir, 'states'), '-config', 'model.cfg', basename(module)];
	const { text, slow } = await new Promise((done) => {
		const child = spawn('java', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }), limit = setTimeout(() => { slow = true; child.kill('SIGKILL'); }, limit_s * 1000);
		let text = '', slow = false;
		for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { if (text.length < 5e7) text += d; });
		child.on('close', () => { clearTimeout(limit); done({ text, slow }); });
	});
	rmSync(dir, { recursive: true });
	if (slow) return null;
	// A message can have others inside it.
	const messages = [...text.matchAll(/@!@!@STARTMSG (\d+):\d+ @!@!@\n(?=([\s\S]*?)\n?@!@!@ENDMSG \1 @!@!@)/g)].map((m) => [+m[1], m[2]]);
	const found = messages.find(([code]) => codes[code]), verdict = found ? codes[found[0]] : 'error', answer = { verdict };
	if (verdict === 'invariant' || verdict === 'step property') answer.name = /(?:Invariant|property|Property) (\S+) (?:is|was|of)/.exec(found[1])?.[1];
	if (verdict === 'postcondition') answer.name = /Postcondition (\S+)/i.exec(found[1])?.[1];
	if (verdict === 'invariant' || verdict === 'step property' || verdict === 'deadlock') answer.length = Math.max(1, messages.filter(([code]) => code === 2217).length);
	const stats = /([\d,]+) distinct states found/.exec(messages.filter(([code]) => code === 2199).at(-1)?.[1] ?? '');
	if (verdict === 'holds' && stats && !/\b(SYMMETRY|VIEW)\b/.test(readFileSync(config, 'utf8'))) answer.distinct = +stats[1].replaceAll(',', '');
	if (verdict !== 'error') return answer;
	const limit = messages.find(([code]) => limits[code]) ?? (/StackOverflowError/.test(text) ? [1005] : /Overflow when computing/.test(text) ? [2265] : null), wrong = messages.find(([code]) => senseless.has(code));
	const said = (/(?:\*\*\* Errors|Fatal errors|Could not|Cannot find)[\s\S]{0,300}/.exec(text)?.[0] ?? (limit?.[1] || wrong?.[1]) ?? text.slice(-300)).replaceAll('\n', ' ');
	console.log(`${id}: ${limit ? `left out: ${limits[limit[0]]}` : wrong ? `error ${wrong[0]}` : 'UNKNOWN'}: ${messages.map(([code]) => code).filter((c) => senseless.has(c) || limits[c])}: ${said.slice(0, 600)}`);
	if (!limit && !wrong) unknown.push(`${id}: ${messages.map(([code]) => code)}: ${text.slice(0, 3000)}\n...\n${text.slice(-600)}`);
	return limit ? { left_out: `TLC gives no answer: ${limits[limit[0]]}` } : answer;
}

const mine = all.filter((m, i) => i % parts === part && (!values.only || new RegExp(values.only).test(m.id))), models = {}, seconds = {}, out = part === 0 ? Object.fromEntries(left_out) : {}, queue = [...mine];
await Promise.all(Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, async () => {
	for (let m; (m = queue.shift()); ) {
		const { missing } = text_of(m.module, libs), start = Date.now(), known = await ask(m);
		if (!known) out[m.id] = too_slow;
		else if (known.left_out) out[m.id] = known.left_out;
		else if (known.verdict === 'error' && missing.length) out[m.id] = `uses modules that are not pinned: ${missing.join(', ')}`;
		else { const refuse = allowed(m, libs); seconds[m.id] = Math.round((Date.now() - start) / 1000); models[m.id] = { item: /^\s*PROPERT(Y|IES)\b/m.test(readFileSync(m.config, 'utf8')) ? 17 : 16, ...known, ...(refuse.length && { refuse }) }; }
	}
}));
rmSync(scratch, { recursive: true });
console.log(`${mine.length} models, ${Object.keys(models).length} with an answer`);
if (values.out) writeFileSync(values.out, JSON.stringify({ part, parts, models, seconds, left_out: out }));
if (unknown.length) { console.log(`TLC ended in a way that is not listed, ${unknown.length} times:\n${unknown.join('\n\n')}`); process.exitCode = 1; }
