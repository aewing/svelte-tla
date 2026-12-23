// Which test262 tests a gate runs, and what is expected of each.
// Every test is run. A test that needs something the engine refuses must either pass anyway or be refused by exactly
// the name given here, so an exclusion can never hide a wrong answer. The only tests left out are for features that are
// not in the standard yet, and the gate prints them by name.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Refusals from section 5.2 of the design, by the feature a test declares. */
export const refused_features = {
	Temporal: 'Temporal', ShadowRealm: 'ShadowRealm', Atomics: 'shared-memory', SharedArrayBuffer: 'shared-memory',
	'Atomics.waitAsync': 'shared-memory', 'Atomics.pause': 'shared-memory'
};
/** Tests that run a string as code do not declare it. The list is a committed file, made by record-refusals.mjs. */
const listed = JSON.parse(readFileSync(join(import.meta.dirname, 'refusals.json'), 'utf8'));
const by_id = new Map(Object.entries(listed.refusals).flatMap(([name, ids]) => ids.map((id) => [id, name])));

/** Reads the YAML block at the top of a test. Only the shapes test262 uses are accepted. */
export function metadata(source, path) {
	const block = /\/\*---\r?\n?([\s\S]*?)---\*\//.exec(source)?.[1];
	if (block === undefined) throw new Error(`${path}: no metadata`);
	const list = (key) => {
		const inline = new RegExp(`^${key}:\\s*\\[([^\\]]*)\\]`, 'm').exec(block);
		if (inline) return inline[1].split(',').map((x) => x.trim()).filter(Boolean);
		const lines = new RegExp(`^${key}:[ \\t]*\\r?\\n((?:[ \\t]*-[^\\n]*\\n?)+)`, 'm').exec(block);
		return lines ? lines[1].split('\n').map((x) => x.replace(/^\s*-\s*/, '').trim()).filter(Boolean) : [];
	};
	const negative = /^negative:\s*\r?\n((?:[ \t]+[^\n]*\n?)+)/m.exec(block)?.[1];
	const field = (key) => new RegExp(`^\\s+${key}:\\s*(\\S+)`, 'm').exec(negative)?.[1];
	return {
		flags: list('flags'), includes: list('includes'), features: list('features'),
		negative: negative ? { phase: field('phase'), type: field('type') } : null
	};
}

/** Features that test262 covers ahead of the standard. Browsers without them do not define them either. */
export const proposals = (suite) => new Set(readFileSync(join(suite, 'features.txt'), 'utf8')
	.split('## Standard language features')[0].split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)
	.filter((f) => !Object.hasOwn(refused_features, f)));

/** Every run of every test under the given folders. Tests without a mode flag run twice, sloppy and strict. */
export function list(suite, folders, check = true) {
	const runs = [], proposed = proposals(suite), left_out = new Map();
	for (const folder of folders) {
		const before = runs.length;
		for (const file of readdirSync(join(suite, 'test', folder), { recursive: true, withFileTypes: true })) {
			if (!file.isFile() || !file.name.endsWith('.js') || file.name.includes('_FIXTURE')) continue;
			const full = join(file.parentPath, file.name), path = relative(join(suite, 'test'), full);
			const source = readFileSync(full, 'utf8'), meta = metadata(source, path);
			const early = meta.features.find((f) => proposed.has(f));
			if (early) { left_out.set(early, (left_out.get(early) ?? 0) + 1); continue; }
			const refusals = new Set(meta.features.filter((f) => Object.hasOwn(refused_features, f)).map((f) => refused_features[f]));
			const modes = meta.flags.includes('module') ? ['module'] : meta.flags.includes('raw') ? ['raw']
				: meta.flags.includes('onlyStrict') ? ['strict'] : meta.flags.includes('noStrict') ? ['sloppy'] : ['sloppy', 'strict'];
			for (const mode of modes) {
				const id = `${path}#${mode}`, extra = by_id.get(id);
				runs.push({ id, path, mode, ...meta, refusals: [...refusals, ...(extra ? [extra] : [])] });
			}
		}
		// A half-finished checkout must not look like a shorter list.
		const got = runs.length - before, want = listed.runs[folder];
		if (check && got !== want) throw new Error(`${folder}: expected ${want} runs, found ${got}`);
	}
	return { runs: runs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), left_out };
}

/** Tests with a known answer, mixed into every gate. An engine that always says the same thing fails them. */
const header = { flags: [], includes: [], features: [], negative: null, refusals: [], mode: 'strict' };
export const canaries = [
	{ ...header, id: 'canary/passes', source: 'assert.sameValue(1 + 1, 2);', want: 'pass' },
	{ ...header, id: 'canary/wrong-value', source: 'assert.sameValue(1 + 1, 3);', want: 'fail' },
	{ ...header, id: 'canary/throws', source: 'throw new Test262Error("always");', want: 'fail' },
	{ ...header, id: 'canary/not-negative', source: '1;', negative: { phase: 'runtime', type: 'TypeError' }, want: 'fail' },
	{ ...header, id: 'canary/wrong-error', source: 'null.x;', negative: { phase: 'runtime', type: 'RangeError' }, want: 'fail' },
	{ ...header, id: 'canary/parses', source: 'var ok;', negative: { phase: 'parse', type: 'SyntaxError' }, want: 'fail' },
	{ ...header, id: 'canary/never-done', source: 'void 0;', flags: ['async'], want: 'fail' },
	{ ...header, id: 'canary/done', source: 'Promise.resolve().then(() => $DONE());', flags: ['async'], want: 'pass' },
	{ ...header, id: 'canary/done-with-error', source: 'Promise.resolve().then(() => $DONE("no"));', flags: ['async'], want: 'fail' }
];

/** Reasons a gate does not pass. Results map a run's id to 'pass', 'fail: ...' or 'refused: NAME'. */
export function judge(runs, results) {
	const bad = [], count = { pass: 0, refused: 0 };
	for (const c of canaries) {
		const got = results.get(c.id) ?? 'no result';
		if (c.want === 'pass' ? got !== 'pass' : !got.startsWith('fail')) bad.push([c.id, `wanted ${c.want}, got ${got}`]);
	}
	for (const run of runs) {
		const got = results.get(run.id) ?? 'no result';
		if (got === 'pass') count.pass++;
		else if (got.startsWith('refused: ') && run.refusals.includes(got.slice(9))) count.refused++;
		else bad.push([run.id, got]);
	}
	return { bad, count };
}
