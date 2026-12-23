// The TLA+ models that the evaluator (item 16) and temporal logic (item 17) are compared with TLC on.
// They come from the public TLA+ examples, from TLC's own tests, and from random.mjs.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { suite, tool } from '../../toolchain/get.mjs';

/** What the evaluator refuses, and how a model that needs it is recognised. A model may be refused only under a name found
 *  here. If it is not refused, it has to give TLC's answer. */
export const refusals = {
	files: /\b(IOUtils|CSV|SVG|Json|RandomAccessFile|IOExec\w*|JsonDeserialize|ndJson\w*|TLCSer|_\w+Trace)\b/,
	random: /\b(Randomization|RandomElement|RandomSubset|RandomSetOfSubsets)\b/,
	'TLC internals': /\b(TLCGet|TLCSet|TLCExt|TLCEval|TLCGetOrDefault|TLCGetAndSet|Toolbox|JavaTime|PickSuccessor|TLCModelValue|TLCCache|CounterExample)\b/,
	reals: /\b(Reals|RealTime|Real|Infinity)\b/,
	'composed actions': /\\cdot|-\+->/
};

const folders = new Map();
/** The folder of a pinned suite. Each is checked once. */
const fetched = (name) => folders.get(name) ?? folders.set(name, suite(name)).get(name);

/** Standard modules, which TLC carries with it. */
const standard = () => join(fetched('tlc-tests'), 'tlatools/org.lamport.tlatools/src/tla2sany/StandardModules');
/** Folders with modules that are not standard but that the examples use: TLAPS and the community modules. */
export const libraries = async () => [join(fetched('tlaps'), 'library'), await tool('community-modules')];

/** Everything a model's text says, with the modules it uses, and the modules that are nowhere to be found. */
export function text_of(module, libraries) {
	const seen = new Set(), texts = [], missing = [];
	const read = (path) => {
		if (seen.has(path)) return;
		seen.add(path);
		const text = readFileSync(path, 'utf8'), code = text.replace(/\(\*[\s\S]*?\*\)|\\\*.*$/gm, '');
		texts.push(code);
		const inner = new Set([...code.matchAll(/-{4,}\s*MODULE\s+(\w+)/g)].map((m) => m[1]));
		const names = [...code.matchAll(/\bEXTENDS\s+(\w+(?:\s*,\s*\w+)*)/g)].flatMap((m) => m[1].split(/\s*,\s*/)).concat([...code.matchAll(/\bINSTANCE\s+(\w+)/g)].map((m) => m[1]));
		for (const n of new Set(names)) {
			if (inner.has(n)) continue;
			const at = [dirname(path), dirname(module), ...libraries].map((d) => join(d, `${n}.tla`)).find(existsSync);
			if (at) read(at);
			else if (!existsSync(join(standard(), `${n}.tla`))) missing.push(n);
		}
	};
	read(module);
	return { text: texts.join('\n'), missing: [...new Set(missing)] };
}

/** Every model to run TLC on, as { id, module, config }, before anything is known about it. */
export function candidates() {
	const all = [], left_out = [];
	const examples = fetched('tlaplus-examples');
	for (const file of readdirSync(join(examples, 'specifications'), { recursive: true }).filter((f) => basename(f) === 'manifest.json').sort()) {
		for (const { path, models } of JSON.parse(readFileSync(join(examples, 'specifications', file), 'utf8')).modules) for (const m of models) {
			const id = `examples/${m.path.replace('specifications/', '')}`, [h, min, s] = m.runtime.split(':').map(Number);
			if (m.mode !== 'exhaustive search') left_out.push([id, typeof m.mode === 'string' ? `mode: ${m.mode}` : 'mode: simulation']);
			else if (!(h * 3600 + min * 60 + s <= 300)) left_out.push([id, 'takes TLC more than 5 minutes']);
			else all.push({ id, module: join(examples, path), config: join(examples, m.path) });
		}
	}
	const tests = join(fetched('tlc-tests'), 'tlatools/org.lamport.tlatools/test-model');
	for (const file of readdirSync(tests, { recursive: true }).filter((f) => f.endsWith('.cfg')).sort()) {
		// One module can have several configurations, which are named after it with something added.
		const id = `tlc/${file}`, dir = join(tests, dirname(file)), name = basename(file, '.cfg');
		const module = readdirSync(dir).filter((f) => f.endsWith('.tla') && name.startsWith(f.slice(0, -4))).sort((a, b) => b.length - a.length)[0];
		if (module) all.push({ id, module: join(dir, module), config: join(tests, file) });
		else left_out.push([id, 'no module of that name']);
	}
	return { all, left_out };
}

/** The refusals that a model may answer with. */
export function allowed({ module, config }, libraries) {
	const { text } = text_of(module, libraries), all = text + readFileSync(config, 'utf8');
	return Object.keys(refusals).filter((name) => refusals[name].test(all));
}
