// Asks TLC, the reference model checker, about one model, and turns what it prints into the answer that judge.mjs describes.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pins, tool } from '../../toolchain/get.mjs';
import { changed, has, named, parts_of } from './config.mjs';
import { allowed, libraries, text_of } from './list.mjs';

/** TLC gets 10 minutes for a run. */
export const limit_s = 600;
const too_slow = 'takes TLC more than 5 minutes here';
const too_slow_whole =
	'takes TLC more than 5 minutes here without its symmetry or view, with which TLC can be wrong about temporal properties';
const libs = await libraries(),
	jars = [
		join(await tool('tlc'), 'tla2tools.jar'),
		join(await tool('community-modules'), basename(pins.tools['community-modules'].any.url)),
		...libs
	].join(':');

const codes = {
	2107: 'invariant',
	2110: 'invariant',
	2108: 'initial',
	2112: 'step property',
	2114: 'deadlock',
	2132: 'assert',
	2116: 'temporal',
	2104: 'assumption',
	2404: 'postcondition',
	2780: 'possible',
	2193: 'holds'
};
/** Codes with which TLC says that a model makes no sense, by what is wrong. Whoever evaluates it has to say so too. A name
 *  in the configuration that the module does not define (2229) is not here: it means that the two do not belong together. */
const senseless = Object.fromEntries(
	Object.entries({
		parse: [3002],
		configuration: [
			2115, 2141, 2142, 2143, 2144, 2146, 2148, 2222, 2223, 2224, 2225, 2226, 2227, 2228, 2230, 2231, 2232, 2233, 2234, 2235,
			2236, 2237, 2241, 2242, 2243, 2281, 5001, 5002, 5003, 5004, 5005, 5006, 5007
		],
		evaluation: [
			2102, 2105, 2106, 2109, 2111, 2113, 2154, 2155, 2158, 2164, 2165, 2169, 2170, 2171, 2176, 2179, 2181, 2182, 2183, 2184,
			2215, 2246, 2247, 2248, 2250, 2252, 2266, 2280, 2283
		]
	}).flatMap(([kind, list]) => list.map((code) => [code, kind]))
);
/** Codes for what only TLC cannot do. Such a model says nothing about another evaluator, so it is left out. */
const limits = {
	1000: 'it stops with an unexpected exception',
	1001: 'it runs out of memory',
	1005: 'its stack overflows',
	2128: 'it has a bug there',
	2139: 'it cannot tell which variables a subscript has',
	2147: 'it cannot store a state',
	2149: 'it wants no constant invariant',
	2156: 'it does not support something in it',
	2172: 'there are too many states',
	2178: 'a set is too large for it',
	2213: 'it cannot handle a temporal formula',
	2214: 'it cannot handle a temporal formula',
	2238: 'it cannot handle a subscript',
	2239: 'it cannot handle a conjunct',
	2240: 'it cannot handle two next-state relations',
	2244: 'it has no real numbers',
	2249: 'it cannot handle a temporal formula',
	2251: 'it cannot handle a temporal formula',
	2253: 'it wants no tautology',
	2254: 'it overflows',
	2255: 'it wants no property of single states',
	2257: 'it wants a specification',
	2258: 'it wants no tautology',
	2259: 'it wants fairness',
	2265: 'its integers have 32 bits',
	2272: 'it wants a temporal property',
	2273: 'it wants a temporal property',
	2274: 'it wants a temporal property',
	2279: 'it has no symmetry there',
	2284: 'it has no constraints there',
	2288: 'it checks no theorems'
};

/** Runs TLC once. `files` are written next to a copy of the model. Gives what it said, or null if it took too long. */
async function run({ id, module }, scratch, files, root, { seed = 1, tool_mode = true, composed = false } = {}) {
	// TLC writes next to the model, so each run gets a copy of the folder.
	const dir = mkdtempSync(join(scratch, 'run-')),
		from = dirname(module);
	for (const f of readdirSync(from))
		if (statSync(join(from, f)).isFile() && (!id.startsWith('random/') || f.startsWith(basename(module, '.tla') + '.')))
			copyFileSync(join(from, f), join(dir, f));
	for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
	const args = [
		'-XX:+UseSerialGC',
		'-Xmx3g',
		'-Xss16m',
		...(composed ? ['-Dtlc2.tool.impl.Tool.cdot=true'] : []),
		'-cp',
		jars,
		'tlc2.TLC',
		...(tool_mode ? ['-tool'] : []),
		'-workers',
		'1',
		'-seed',
		String(seed),
		'-fp',
		'1',
		'-lncheck',
		'final',
		'-noGenerateSpecTE',
		'-metadir',
		join(dir, 'states'),
		'-config',
		'model.cfg',
		`${root}.tla`
	];
	const { text, slow } = await new Promise((done) => {
		const child = spawn('java', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }),
			limit = setTimeout(() => {
				slow = true;
				child.kill('SIGKILL');
			}, limit_s * 1000);
		let text = '',
			slow = false;
		for (const s of [child.stdout, child.stderr])
			s.on('data', (d) => {
				if (text.length < 5e7) text += d;
			});
		child.on('close', () => {
			clearTimeout(limit);
			done({ text, slow });
		});
	});
	rmSync(dir, { recursive: true });
	if (slow) return null;
	// A message can have others inside it.
	const messages = [...text.matchAll(/@!@!@STARTMSG (\d+):\d+ @!@!@\n(?=([\s\S]*?)\n?@!@!@ENDMSG \1 @!@!@)/g)].map((m) => [
		+m[1],
		m[2]
	]);
	const start = messages.findIndex(([code]) => codes[code]),
		found = messages[start];
	// After a failure TLC can go on and report another, whose states do not belong to this one.
	const end = messages.findIndex(([code], i) => i > start && codes[code]),
		trace = messages.slice(start, end < 0 ? undefined : end).filter(([code]) => code === 2217);
	const distinct = /([\d,]+) distinct states found/.exec(
		tool_mode ? (messages.filter(([code]) => code === 2199).at(-1)?.[1] ?? '') : text
	)?.[1];
	// Some temporal properties TLC checks during the search, and it stops there. After a whole search it says so.
	const complete = messages.some(([code, said]) => code === 2192 && said.includes('complete state space'));
	return {
		text,
		messages,
		complete,
		verdict: found && codes[found[0]],
		said: found?.[1],
		length: Math.max(1, trace.length),
		traced: trace.length > 0,
		distinct: distinct && +distinct.replaceAll(',', '')
	};
}

const by_length = new Set(['initial', 'invariant', 'step property', 'deadlock', 'assert']);
const not_checked = ['INVARIANT', 'PROPERTY', 'POSTCONDITION', '_POSSIBLE', 'CHECK_DEADLOCK'];

/** Models that TLC gets wrong. It takes @' in [f EXCEPT ![a] = @'] for @. The right answers are proved in the module
 *  Github1521SemanticsProof, which comes with these tests, and stated in Github1521. TLC's own answer is kept as `tlc`. */
const corrected = [
	[/^tlc\/Github1521\.cfg$/, { verdict: 'invariant', name: 'Inv', length: 2 }],
	[/^tlc\/Github1521[A-IL]\.cfg$/, { verdict: 'holds', distinct: 2 }]
];
/** The right answer about one model, as `answer_of` gives it, which is TLC's unless that is known to be wrong. */
export async function ask(model, scratch) {
	const got = await answer_of(model, scratch),
		right = corrected.find(([ids]) => ids.test(model.id))?.[1];
	if (!right || !got.answer) return got;
	if (got.answer.verdict === right.verdict) return { ...got, unknown: `${model.id}: TLC does not need to be corrected any more` };
	return { ...got, answer: { ...right, tlc: got.answer } };
}

/** TLC's answer about one model as { answer, item, refuse, seconds, slow }, or { left_out } with a reason. If TLC ends in a
 *  way that nothing here explains, there is { unknown } as well. `slow` is the reason to give if `seconds` is too much. */
async function answer_of(model, scratch) {
	const { modules, missing } = text_of(model.module, libs),
		code = [...modules.values()].join('\n'),
		name = basename(model.module, '.tla');
	const original = readFileSync(model.config, 'utf8'),
		parts = parts_of(original),
		item = has(parts, 'PROPERTY') ? 17 : 16;
	// With a symmetry or a view TLC looks at fewer states. For temporal properties that is not sound, and TLC warns of it.
	const reduced = has(parts, 'SYMMETRY') || has(parts, 'VIEW'),
		whole = reduced && item === 17,
		slow = whole ? too_slow_whole : too_slow;
	// ALIAS says how to print a counterexample. That can go wrong, and then its length would be too.
	const without = [...(whole ? ['SYMMETRY', 'VIEW'] : []), 'ALIAS'],
		kept = parts.filter(([k]) => !without.includes(k)),
		config = kept.length < parts.length ? changed(kept, []) : original;
	const options = { composed: /\\cdot/.test(code) },
		files = { 'model.cfg': config, ...(model.text && { [`${name}.tla`]: model.text }) };
	const refuse = allowed(model, libs);
	let seconds = 0;
	const timed = async (...more) => {
		const start = Date.now(),
			r = await run(model, scratch, ...more);
		seconds = Math.max(seconds, Math.round((Date.now() - start) / 1000));
		return r;
	};
	const of = (r, why) => ({
		unknown: `${model.id}: ${why}: ${r.messages.map(([c]) => c)}: ${r.text.slice(0, 3000)}\n...\n${r.text.slice(-600)}`
	});

	// For its tools TLC puts marks into its messages. A model that compares messages has to see them as they are.
	let as_text = null;
	if (/\bAssertError\b/.test(code) && !model.text) {
		const r = await timed(files, name, { ...options, tool_mode: false });
		if (!r) return { left_out: slow };
		as_text = r.text;
		if (/No error has been found/.test(r.text))
			return { answer: { verdict: 'holds', distinct: r.distinct }, item, refuse, seconds, slow };
	}
	const first = await timed(files, name, options);
	if (!first) return { left_out: slow };
	if (refuse.includes('random'))
		for (const seed of [2, 3]) {
			const again = await timed(files, name, { ...options, seed });
			if (!again) return { left_out: slow };
			if (['verdict', 'length', 'distinct'].some((k) => again[k] !== first[k]))
				return { left_out: 'its outcome depends on what TLC picks at random' };
		}
	const { messages, text, verdict } = first;
	if (!verdict) {
		if (missing.length) return { left_out: `uses modules that are not pinned: ${missing.join(', ')}` };
		const limit =
				messages.find(([c]) => limits[c])?.[0] ??
				(/StackOverflowError/.test(text) ? 1005 : /Overflow when computing/.test(text) ? 2265 : null),
			wrong = messages.find(([c]) => senseless[c] || c === 2229);
		if (limit) return { left_out: `TLC gives no answer: ${limits[limit]}` };
		if (!wrong || wrong[0] === 2229)
			return of(
				first,
				wrong ? 'the configuration and the module do not belong together' : 'it ended in a way that is not listed'
			);
		console.log(`${model.id}: ${senseless[wrong[0]]} ${wrong[0]}: ${wrong[1].replaceAll('\n', ' ').slice(0, 300)}`);
		return { answer: { verdict: 'error', kind: senseless[wrong[0]] }, item, refuse, seconds, slow };
	}
	// Only a failure in an initial state comes without its states.
	if (by_length.has(verdict) && !first.traced && !/initial state/.test(first.said))
		return of(first, 'it does not print the counterexample');
	const answer = { verdict };
	if (!reduced && (verdict === 'holds' || (verdict === 'temporal' && first.complete))) answer.distinct = first.distinct;
	else if (!reduced && verdict === 'temporal') {
		// The states may have no end. The failure counts all the same, only without their number.
		const start = Date.now(),
			all = await run(
				model,
				scratch,
				{ ...files, 'model.cfg': changed(kept, not_checked, ['CHECK_DEADLOCK FALSE']) },
				name,
				options
			);
		if (all && all.verdict !== 'holds') return of(all, 'its states cannot be counted alone');
		if (all) ((answer.distinct = all.distinct), (seconds = Math.max(seconds, Math.round((Date.now() - start) / 1000))));
	}
	if (verdict === 'assumption') {
		const at = /line (\d+), col \d+ to line \d+, col \d+ of module (\w+) is false/.exec(first.said);
		if (!at) return of(first, 'it does not say which assumption');
		if (as_text && !as_text.includes(at[0])) return of(first, 'this assumption is false only with the marks for tools');
		answer.name = `${at[2]} line ${at[1]}`;
	}
	if (verdict === 'holds' || verdict === 'assumption') return { answer, item, refuse, seconds, slow };

	// TLC stops at the first failure, and which that is can depend on its order of search. The name that it prints can be one
	// from inside the property. So each thing that could have failed is checked alone.
	const checks = by_length.has(verdict)
		? ['INVARIANT', 'PROPERTY']
		: [{ temporal: 'PROPERTY', postcondition: 'POSTCONDITION', possible: '_POSSIBLE' }[verdict]];
	const alone = checks.flatMap((k) => [...new Set(named(kept, k))].map((n) => [k, n])),
		failures = [];
	if (by_length.has(verdict) && named(kept, 'CHECK_DEADLOCK').at(-1) !== 'FALSE') alone.push(['CHECK_DEADLOCK', 'TRUE']);
	if (verdict === 'assert') alone.push(['CHECK_DEADLOCK', 'FALSE']);
	// One name is no choice, and needs no second run.
	if (alone.length === 1)
		failures.push({ verdict, name: alone[0][0] === 'CHECK_DEADLOCK' ? undefined : alone[0][1], length: first.length });
	else
		for (const [k, n] of alone) {
			const lines = [...(k === 'CHECK_DEADLOCK' ? [] : ['CHECK_DEADLOCK FALSE']), `${k} ${n}`],
				more = { ...files };
			let root = name;
			if (by_length.has(verdict)) {
				// Without the failure the search might not end. Nothing longer than it is of interest.
				root = `${name}_Bounded`;
				more[`${root}.tla`] =
					`---- MODULE ${root} ----\nEXTENDS ${name}\nT_ == INSTANCE TLC\nBound_ == T_!TLCGet("level") # ${first.length + 1}\n====\n`;
				// Modules that stand in one file are found only if that is the file that TLC is given.
				const file = model.text ?? readFileSync(model.module, 'utf8');
				if (file.match(/-{4,}\s*MODULE\b/g).length > 1) more[`${root}.tla`] += file;
				lines.push('CONSTRAINT Bound_');
			}
			more['model.cfg'] = changed(kept, not_checked, lines);
			const r = await timed(more, root, options);
			if (!r) return { left_out: slow };
			if (!r.verdict) return of(r, `it ended in a way that is not listed, with ${k} ${n} alone`);
			if (by_length.has(verdict) ? by_length.has(r.verdict) && r.length <= first.length : r.verdict === verdict)
				failures.push({
					verdict: r.verdict,
					name: k === 'CHECK_DEADLOCK' || r.verdict === 'assert' ? undefined : n,
					length: r.length
				});
		}
	if (by_length.has(verdict)) answer.length = Math.min(...failures.map((f) => f.length));
	const same = new Map(
		failures
			.filter((f) => !answer.length || f.length === answer.length)
			.map(({ verdict, name }) => [`${verdict} ${name}`, { verdict, name }])
	);
	if (!failures.some((f) => f.verdict === verdict && f.length === first.length))
		return of(first, `nothing fails like that alone: ${JSON.stringify(failures)}`);
	const [{ verdict: main, name: called }, ...others] = [...same.values()].sort(
		(a, b) => (b.verdict === verdict) - (a.verdict === verdict)
	);
	return {
		answer: {
			verdict: main,
			...(called && { name: called }),
			...(answer.length && { length: answer.length }),
			...(answer.distinct !== undefined && { distinct: answer.distinct }),
			...(others.length && { or: others })
		},
		item,
		refuse,
		seconds,
		slow
	};
}
