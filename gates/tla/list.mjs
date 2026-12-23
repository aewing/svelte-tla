// The TLA+ models that the evaluator (item 16) and temporal logic (item 17) are compared with TLC on.
// They come from the public TLA+ examples, from TLC's own tests, and from random.mjs.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { suite, tool } from '../../toolchain/get.mjs';
import { strip } from './config.mjs';

/** What the evaluator refuses, and how a model that needs it is recognised. A model may be refused only under a name found
 *  here. If it is not refused, it has to give TLC's answer.
 *  `modules` are modules whose operators are refused. To name such a module is not enough: an operator that it defines has
 *  to be used. `names` are operators of modules that are not refused as a whole, and `text` finds what is neither. */
export const refusals = {
	files: {
		modules: [
			'CBOR',
			'CSV',
			'IOUtils',
			'Json',
			'SVG',
			'_CBORTrace',
			'_DotTrace',
			'_JsonTrace',
			'_TLAPlusCounterExample',
			'_TLCActionTrace',
			'_TLCTESpec',
			'_TLCTrace',
			'_TLCTracePlain'
		]
	},
	random: { modules: ['Randomization'], names: ['RandomElement'] },
	'TLC internals': { modules: ['TLCExt', 'Toolbox'], names: ['JavaTime', 'TLCGet', 'TLCSet'] },
	reals: { modules: ['RealTime', 'Reals'] },
	'composed actions': { text: /\\cdot|-\+->/ }
};
/** Operators of the modules above that nobody may refuse. TLCFP gives equal numbers for equal values and is used for nothing
 *  else, so the value itself will do. TLCModelValue names a model value, as a configuration can. */
const plain = ['AssertEq', 'TLCFP', 'TLCModelValue'];

const folders = new Map();
/** The folder of a pinned suite. Each is checked once. */
const fetched = (name) => folders.get(name) ?? folders.set(name, suite(name)).get(name);

/** Standard modules, which TLC carries with it. */
const standard = () => join(fetched('tlc-tests'), 'tlatools/org.lamport.tlatools/src/tla2sany/StandardModules');
/** Folders with modules that are not standard but that the examples use: TLAPS and the community modules. */
export const libraries = async () => [join(fetched('tlaps'), 'library'), await tool('community-modules')];

/** Every module that a model uses, by name, without comments, and the modules that are nowhere to be found. */
export function text_of(module, libraries) {
	const seen = new Set(),
		modules = new Map(),
		missing = [];
	const read = (path) => {
		if (seen.has(path)) return;
		seen.add(path);
		const code = strip(readFileSync(path, 'utf8'));
		modules.set(basename(path, '.tla'), code);
		const inner = new Set([...code.matchAll(/-{4,}\s*MODULE\s+(\w+)/g)].map((m) => m[1]));
		const names = [...code.matchAll(/\bEXTENDS\s+(\w+(?:\s*,\s*\w+)*)/g)]
			.flatMap((m) => m[1].split(/\s*,\s*/))
			.concat([...code.matchAll(/\bINSTANCE\s+(\w+)/g)].map((m) => m[1]));
		for (const n of new Set(names)) {
			if (inner.has(n)) continue;
			const at = [dirname(path), dirname(module), ...libraries].map((d) => join(d, `${n}.tla`)).find(existsSync);
			if (at) read(at);
			else if (!existsSync(join(standard(), `${n}.tla`))) missing.push(n);
		}
	};
	read(module);
	return { modules, missing: [...new Set(missing)] };
}

/** Configurations of TLC's tests that belong to a module with another name. Most are named after the module they check,
 *  with something added. For these, only the module given here defines what the configuration names. */
const other_module = [
	[/^DiffTrace(FailingAlias|Lasso|MixedAlias|MixedAliasLasso|SafetyProp)$/, 'DiffTraceAlias'],
	[/^EWD998\/Github858$/, 'EWD998'],
	[/^EvaluatingValueErrorTest$/, 'EvaluatingValueTest'],
	[/^Github1087$/, 'Github602'],
	[/^Github1394m$/, 'Github1394Ext'],
	[/^Github1521[A-L]$/, 'Github1521Semantics'],
	[/^Github710c?$/, 'Github710a'],
	[/^PostConditionsFailTest$/, 'PostConditionsTest'],
	[/^TESpecTest\/TESpec(Lasso|Stuttering|\w*Safety)Test$/, 'TESpecTest'],
	[/^TLCServerExitStatus\//, 'ExitStatus'],
	[/^simulation\/BasicMultiTrace\//, 'BasicMultiTrace'],
	[/^simulation\/BenchmarkSpec\//, 'BenchmarkSpec']
];
/** Models that ask about TLC and not about the model. */
const by_name = {
	'examples/ewd998/EWD998ChanTrace.cfg': 'reads a file that another program has to write first',
	'tlc/DotConstrained.cfg': 'two modules define what it names, and nothing says which is meant',
	'tlc/pcal/ULBakery.cfg': 'two modules define what it names, and nothing says which is meant',
	'tlc/Github725h.cfg': 'many modules define what it names, and nothing says which is meant',
	'tlc/TLCSet.cfg': 'asserts how TLC was started and what it has counted',
	'tlc/TLCSetPost.cfg': 'asserts how TLC was started and what it has counted'
};

/** Some of TLC's tests assume that an expression gives an error with a certain text. That is refused, since the text is
 *  TLC's. This leaves those assumptions out, so that hundreds of others in the same module have to be evaluated. */
export function without_messages(text) {
	for (let at; (at = text.search(/^ASSUME\s+AssertError\(/m)) >= 0;) {
		let i = text.indexOf('(', at),
			depth = 0,
			quoted = false;
		for (; i < text.length; i++) {
			const c = text[i];
			if (quoted) {
				if (c === '\\') i++;
				else if (c === '"') quoted = false;
			} else if (c === '"') quoted = true;
			else if (c === '(') depth++;
			else if (c === ')' && !--depth) break;
		}
		if (i >= text.length) throw new Error('an assumption does not end');
		text = text.slice(0, at) + text.slice(i + 1);
	}
	return text;
}

/** Every model to run TLC on, before anything is known about it, as { id, module, config }. `text` replaces what is in the
 *  file `module`. `said` is what the examples themselves say about the outcome. */
export function candidates() {
	const all = [],
		left_out = [];
	const add = (c) => (by_name[c.id] ? left_out.push([c.id, by_name[c.id]]) : all.push(c));
	const examples = fetched('tlaplus-examples');
	for (const file of readdirSync(join(examples, 'specifications'), { recursive: true })
		.filter((f) => basename(f) === 'manifest.json')
		.sort()) {
		for (const { path, models } of JSON.parse(readFileSync(join(examples, 'specifications', file), 'utf8')).modules)
			for (const m of models) {
				const id = `examples/${m.path.replace('specifications/', '')}`,
					[h, min, s] = m.runtime.split(':').map(Number);
				if (m.mode !== 'exhaustive search')
					left_out.push([id, typeof m.mode === 'string' ? `mode: ${m.mode}` : 'mode: simulation']);
				else if (!(h * 3600 + min * 60 + s <= 300)) left_out.push([id, 'takes TLC more than 5 minutes']);
				else
					add({
						id,
						module: join(examples, path),
						config: join(examples, m.path),
						said: { result: m.result, distinct: m.distinctStates }
					});
			}
	}
	const tests = join(fetched('tlc-tests'), 'tlatools/org.lamport.tlatools/test-model');
	for (const file of readdirSync(tests, { recursive: true })
		.filter((f) => f.endsWith('.cfg'))
		.sort()) {
		const id = `tlc/${file}`,
			dir = join(tests, dirname(file)),
			name = basename(file, '.cfg'),
			other = other_module.find(([names]) => names.test(file.slice(0, -4)))?.[1];
		const found =
			other ??
			readdirSync(dir)
				.filter((f) => f.endsWith('.tla') && name.startsWith(f.slice(0, -4)))
				.sort((a, b) => b.length - a.length)[0]
				?.slice(0, -4);
		if (!found && !by_name[id]) {
			left_out.push([id, 'no module of that name']);
			continue;
		}
		const c = { id, module: join(dir, `${found}.tla`), config: join(tests, file) };
		add(c);
		const text = found && readFileSync(c.module, 'utf8');
		if (text && /^ASSUME\s+AssertError\(/m.test(text))
			add({ ...c, id: `${id}, without TLC's messages`, text: without_messages(text) });
	}
	return { all, left_out };
}

const defined = new Map();
/** The operators that a module defines at its top. */
function operators(name, libraries) {
	if (defined.has(name)) return defined.get(name);
	const path = [standard(), ...libraries].map((d) => join(d, `${name}.tla`)).find(existsSync);
	if (!path) throw new Error(`the refused module ${name} is nowhere to be found`);
	const names = [...strip(readFileSync(path, 'utf8')).matchAll(/^(\w+)(?:\([^)=]*(?:\([^)]*\))?[^)=]*\))?\s*==/gm)]
		.map((m) => m[1])
		.filter((n) => !plain.includes(n));
	return defined.set(name, names).get(name);
}

/** The refusals that a model may answer with. */
export function allowed({ module, config, text }, libraries) {
	const { modules } = text_of(module, libraries);
	if (text) modules.set(basename(module, '.tla'), strip(text));
	const refused = new Set(Object.values(refusals).flatMap((r) => r.modules ?? []));
	// What a refused module does inside itself matters only if somebody uses it.
	const used = [...modules]
		.filter(([name]) => !refused.has(name))
		.map(([, code]) => code)
		.concat(strip(readFileSync(config, 'utf8')))
		.join('\n')
		.replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
	const named = new Set(
		[...used.matchAll(/\b(?:EXTENDS|INSTANCE)\s+(\w+(?:\s*,\s*\w+)*)/g)].flatMap((m) => m[1].split(/\s*,\s*/))
	);
	const words = new Set(used.replace(/\bEXTENDS\s+\w+(?:\s*,\s*\w+)*|\bINSTANCE\s+\w+/g, '').match(/\w+/g));
	return Object.keys(refusals).filter((name) => {
		const { modules = [], names = [], text } = refusals[name];
		return (
			text?.test(used) ||
			names.some((n) => words.has(n)) ||
			modules.some((m) => named.has(m) && operators(m, libraries).some((n) => words.has(n)))
		);
	});
}
