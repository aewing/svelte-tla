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

if (values.join) {
	const shares = positionals.map((f) => JSON.parse(readFileSync(f, 'utf8'))), { parts } = shares[0];
	if (new Set(shares.map((s) => s.part)).size !== parts || shares.length !== parts) throw new Error(`these are not all ${parts} shares`);
	const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
	const now = { tlc: pins.tools.tlc.any.sha256, models: sorted(Object.assign({}, ...shares.map((s) => s.models))), left_out: sorted(Object.assign({}, ...shares.map((s) => s.left_out))) };
	const verdicts = {};
	for (const [id, m] of Object.entries(now.models)) { const k = `${id.split('/')[0]}: ${m.verdict}`; verdicts[k] = (verdicts[k] ?? 0) + 1; }
	console.log(verdicts, Object.keys(now.left_out).length, 'left out');
	if (values.write) writeFileSync(file, JSON.stringify(now, null, '\t') + '\n');
	else {
		const was = JSON.parse(readFileSync(file, 'utf8')), problems = [];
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

const codes = { 2107: 'invariant', 2110: 'invariant', 2108: 'step property', 2112: 'step property', 2114: 'deadlock', 2116: 'temporal', 2104: 'assumption', 2193: 'holds' };
/** TLC's answer about one model, or null if it took too long. */
async function ask({ id, module, config }) {
	// TLC writes next to the model, so each run gets a copy of the folder.
	const dir = mkdtempSync(join(scratch, 'run-')), from = dirname(module);
	for (const f of readdirSync(from)) if (statSync(join(from, f)).isFile() && (!id.startsWith('random/') || f.startsWith(basename(module, '.tla') + '.'))) copyFileSync(join(from, f), join(dir, f));
	copyFileSync(config, join(dir, 'model.cfg'));
	const args = ['-XX:+UseSerialGC', '-Xmx3g', '-Xss16m', '-cp', jars, 'tlc2.TLC', '-tool', '-workers', '1', '-seed', '1', '-fp', '1', '-lncheck', 'final', '-noGenerateSpecTE', '-metadir', join(dir, 'states'), '-config', 'model.cfg', basename(module)];
	const { text, slow } = await new Promise((done) => {
		const child = spawn('java', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }), limit = setTimeout(() => { slow = true; child.kill('SIGKILL'); }, 600000);
		let text = '', slow = false;
		for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { if (text.length < 5e7) text += d; });
		child.on('close', () => { clearTimeout(limit); done({ text, slow }); });
	});
	rmSync(dir, { recursive: true });
	if (slow) return null;
	const messages = [...text.matchAll(/@!@!@STARTMSG (\d+):\d+ @!@!@\n([\s\S]*?)\n?@!@!@ENDMSG \1 @!@!@/g)].map((m) => [+m[1], m[2]]);
	const found = messages.find(([code]) => codes[code]), verdict = found ? codes[found[0]] : 'error', answer = { verdict };
	if (verdict === 'invariant' || verdict === 'step property') answer.name = /(?:Invariant|property|Property) (\S+) (?:is|was|of)/.exec(found[1])?.[1];
	if (verdict === 'invariant' || verdict === 'step property' || verdict === 'deadlock') answer.length = Math.max(1, messages.filter(([code]) => code === 2217).length);
	const stats = /([\d,]+) distinct states found/.exec(messages.filter(([code]) => code === 2199).at(-1)?.[1] ?? '');
	if (verdict === 'holds' && stats && !/\b(SYMMETRY|VIEW)\b/.test(readFileSync(config, 'utf8'))) answer.distinct = +stats[1].replaceAll(',', '');
	if (verdict === 'error') console.log(`${id}: ${(messages.find(([code]) => code < 2185 && code >= 1000)?.[1] ?? text.slice(-200)).replaceAll('\n', ' ').slice(0, 160)}`);
	return answer;
}

const mine = all.filter((m, i) => i % parts === part && (!values.only || new RegExp(values.only).test(m.id))), models = {}, out = part === 0 ? Object.fromEntries(left_out) : {}, queue = [...mine];
await Promise.all(Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, async () => {
	for (let m; (m = queue.shift()); ) {
		const { missing } = text_of(m.module, libs), known = await ask(m);
		if (!known) out[m.id] = 'takes TLC more than 10 minutes here';
		else if (known.verdict === 'error' && missing.length) out[m.id] = `uses modules that are not pinned: ${missing.join(', ')}`;
		else { const refuse = allowed(m, libs); models[m.id] = { ...known, ...(refuse.length && { refuse }) }; }
	}
}));
rmSync(scratch, { recursive: true });
console.log(`${mine.length} models, ${Object.keys(models).length} with an answer`);
if (values.out) writeFileSync(values.out, JSON.stringify({ part, parts, models, left_out: out }));
