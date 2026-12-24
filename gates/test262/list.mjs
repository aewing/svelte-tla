// Which test262 tests the gates run, and what is expected of each.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Folders no gate runs, and why. A folder that is neither run nor named here fails the gate. */
export const folders_left_out = { staging: 'drafts that the suite has not reviewed yet' };

/** Refusals from section 5.2 of the design, by the feature a test declares. */
export const refused_features = {
	Temporal: 'Temporal',
	ShadowRealm: 'ShadowRealm',
	Atomics: 'shared-memory',
	SharedArrayBuffer: 'shared-memory',
	'Atomics.waitAsync': 'shared-memory',
	'Atomics.pause': 'shared-memory'
};
/** Tests that run text as code do not declare it. V8 was watched running every test to find them. See text.mjs. */
const recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'recorded.json'), 'utf8'));
const runs_text = new Set(recorded.runs_text);

/** Reads the YAML block at the top of a test. Only the shapes test262 uses are accepted. */
export function metadata(source, path) {
	const block = /\/\*---\r?\n?([\s\S]*?)---\*\//.exec(source)?.[1];
	if (block === undefined) throw new Error(`${path}: no metadata`);
	const list = (key) => {
		const inline = new RegExp(`^${key}:\\s*\\[([^\\]]*)\\]`, 'm').exec(block);
		if (inline)
			return inline[1]
				.split(',')
				.map((x) => x.trim())
				.filter(Boolean);
		const lines = new RegExp(`^${key}:[ \\t]*\\r?\\n((?:[ \\t]*-[^\\n]*\\n?)+)`, 'm').exec(block);
		return lines
			? lines[1]
					.split('\n')
					.map((x) => x.replace(/^\s*-\s*/, '').trim())
					.filter(Boolean)
			: [];
	};
	const negative = /^negative:\s*\r?\n((?:[ \t]+[^\n]*\n?)+)/m.exec(block)?.[1];
	const field = (key) => new RegExp(`^\\s+${key}:\\s*(\\S+)`, 'm').exec(negative)?.[1];
	return {
		flags: list('flags'),
		includes: list('includes'),
		features: list('features'),
		negative: negative ? { phase: field('phase'), type: field('type') } : null
	};
}

/** Features that are not in the standard yet, unless V8 passes at least half of their tests. The gate prints them. */
export const proposed = (suite) =>
	new Set(
		readFileSync(join(suite, 'features.txt'), 'utf8')
			.split('## Standard language features')[0]
			.split('\n')
			.map((l) => l.replace(/#.*/, '').trim())
			.filter(Boolean)
			.filter((f) => !Object.hasOwn(refused_features, f) && !recorded.proposals_v8_has.includes(f))
	);

/** One test in the suite has lost the dot in its name. */
const misnamed = 'initializer-disposed-at-end-of-each-iteration-of-forofstatementjs';
function is_test(name, path) {
	if (name.includes('_FIXTURE') || /\.(json|txt|png|bin|md)$/.test(name)) return false;
	if (name.endsWith('.js') || name === misnamed) return true;
	throw new Error(`neither a test nor a fixture: ${path}`);
}

/** Every run of every test under the given folders. Tests without a mode flag run twice, sloppy and strict. */
export function list(suite, folders, recording = false) {
	const runs = [],
		early = recording ? new Set() : proposed(suite),
		left_out = new Map();
	for (const folder of folders) {
		const before = runs.length;
		for (const file of readdirSync(join(suite, 'test', folder), { recursive: true, withFileTypes: true })) {
			if (!file.isFile()) continue;
			const full = join(file.parentPath, file.name),
				path = relative(join(suite, 'test'), full);
			if (!is_test(file.name, path)) continue;
			const meta = metadata(readFileSync(full, 'utf8'), path),
				too_early = meta.features.find((f) => early.has(f));
			if (too_early) {
				left_out.set(too_early, (left_out.get(too_early) ?? 0) + 1);
				continue;
			}
			const refusals = new Set(meta.features.filter((f) => Object.hasOwn(refused_features, f)).map((f) => refused_features[f]));
			const modes = meta.flags.includes('module')
				? ['module']
				: meta.flags.includes('raw')
					? ['raw']
					: meta.flags.includes('onlyStrict')
						? ['strict']
						: meta.flags.includes('noStrict')
							? ['sloppy']
							: ['sloppy', 'strict'];
			for (const mode of modes) {
				const id = `${path}#${mode}`;
				runs.push({ id, file: full, mode, ...meta, refusals: [...refusals], runs_text: runs_text.has(id) });
			}
		}
		// A half-finished checkout must not look like a shorter list.
		const got = runs.length - before,
			want = recorded.runs[folder];
		if (!recording && got !== want) throw new Error(`${folder}: expected ${want} runs, found ${got}`);
	}
	return { runs: runs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), left_out };
}
