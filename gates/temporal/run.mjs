// Compares engine/temporal.blood with two others that decide the same in other ways: node gates/temporal/run.mjs [--count N]
// [--tlc N] [--seed N]. The graphs are random and small. An automaton that keeps the open calls in the order of their age is
// asked about each, and TLC about some of them. A run that is said to break a property is walked step by step, too.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const root = join(import.meta.dirname, '../..'),
	options = {
		count: { type: 'string', default: '20000' },
		tlc: { type: 'string', default: '60' },
		seed: { type: 'string', default: '1' }
	},
	{ values } = parseArgs({ options }),
	engine = process.env.SVELTE_TLA_ENGINE ?? join(root, 'engine/engine'),
	folder = mkdtempSync(join(tmpdir(), 'temporal-'));

let state = +values.seed;
/** A number below n (mulberry32). */
const below = (n) => {
	state = (state + 0x6d2b79f5) | 0;
	let t = Math.imul(state ^ (state >>> 15), 1 | state);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) % n;
};
function random_graph() {
	const n = 2 + below(5),
		calls = below(4),
		times = below(3) === 0,
		places = Array.from({ length: n }, () => ({
			between: below(4) > 0,
			known: below(8) > 0,
			timer: times && below(2) === 0,
			open: Array.from({ length: below(calls + 1) }, () => below(3) > 0),
			holds: [below(5) === 0 ? 2 : below(2), below(5) === 0 ? 2 : below(2)]
		})),
		steps = [];
	const step = (from, to) => {
		// Which call becomes which. One that is fair stays so.
		const free = places[from].open.map((_, i) => i);
		const kept = places[to].open.map((fair) => {
			const can = free.filter((i) => places[from].open[i] === fair);
			if (can.length === 0 || below(4) === 0) return -1;
			const one = can[below(can.length)];
			free.splice(free.indexOf(one), 1);
			return one;
		});
		steps.push({ from, to, timer: places[from].timer && below(2) === 0, kept });
	};
	for (let i = below(2 * n) + n - 1; i > 0; i--) step(below(n), below(n));
	for (const [i, p] of places.entries()) {
		// In the middle of a task it always goes on, and nobody knows what comes after a place that was not looked at.
		if (!p.between) p.known = true;
		if (!p.between && !steps.some((s) => s.from === i)) step(i, below(n));
	}
	const leads = below(3) > 0;
	return {
		places,
		steps: steps.filter((s) => places[s.from].known),
		timers: times ? ['', 'weak', 'strong'][below(3)] : '',
		properties: [{ name: 'p', leads, from: leads && below(3) > 0 ? 0 : -1, to: 1 }]
	};
}

const stops = (g, i) => {
	const p = g.places[i];
	return p.between && p.known && !(g.timers && p.timer) && !p.open.includes(true);
};
/** The places where a run has to stay to break the property, those that it has to come by, and where that can begin. */
function wanted(g) {
	const [{ leads, from, to }] = g.properties,
		no = g.places.map((p) => p.between && p.holds[to] === 0);
	return {
		on: g.places.map((p, i) => !leads || !p.between || no[i]),
		by: no.map((x) => leads || x),
		starts: g.places.flatMap((p, i) => ((from < 0 ? i === 0 : no[i] && p.holds[from] === 1) ? [i] : []))
	};
}
/** Whether a run can break the property, found with an automaton whose states know the order in which the open calls began. */
function by_age(g) {
	const { on, by, starts } = wanted(g),
		known = new Map(),
		nodes = [],
		edges = [];
	const node = (at, ages) => {
		const key = `${at}:${ages}`;
		if (!known.has(key)) known.set(key, nodes.push({ at, ages }) - 1);
		return known.get(key);
	};
	node(
		0,
		g.places[0].open.flatMap((fair, i) => (fair ? [i] : []))
	);
	for (let i = 0; i < nodes.length; i++) {
		const { at, ages } = nodes[i];
		for (const s of g.steps.filter((x) => x.from === at)) {
			const stay = ages.map((k) => s.kept.indexOf(k)).filter((k) => k >= 0),
				fresh = s.kept.flatMap((k, j) => (k < 0 && g.places[s.to].open[j] ? [j] : []));
			edges.push({
				from: i,
				to: node(s.to, [...stay, ...fresh]),
				timer: s.timer,
				// Every call ends if and only if the oldest one always does.
				ends: ages.length === 0 || !s.kept.includes(ages[0])
			});
		}
	}
	const search = (allowed) => {
		const n = nodes.length,
			may = nodes.map(({ at }) => allowed(at)),
			reach = nodes.map((_, i) => {
				const seen = new Set(may[i] ? [i] : []);
				for (const x of seen) for (const e of edges) if (e.from === x && may[e.to]) seen.add(e.to);
				return seen;
			});
		const begins = nodes.flatMap(({ at }, i) => (may[i] && starts.includes(at) ? [i] : []));
		for (let i = 0; i < n; i++) {
			if (!begins.some((b) => reach[b].has(i))) continue;
			if (by[nodes[i].at] && stops(g, nodes[i].at)) return true;
			const both = (x) => reach[i].has(x) && reach[x].has(i),
				inside = edges.filter((e) => both(e.from) && both(e.to));
			if (inside.length === 0 || !inside.some((e) => e.ends) || !inside.some((e) => by[nodes[e.from].at])) continue;
			const timer = inside.some((e) => e.timer),
				rests = inside.some(({ from }) => g.places[nodes[from].at].between && !g.places[nodes[from].at].timer);
			if (g.timers === '' || timer || (g.timers === 'weak' && rests)) return true;
			if (g.timers === 'strong' && inside.every(({ from }) => !g.places[nodes[from].at].timer)) return true;
		}
		return false;
	};
	return search((at) => on[at]) || (g.timers === 'strong' && search_without(g, search, on));
}
/** With strong fairness a run may also leave behind all places with a timer. How it gets there does not matter. */
function search_without(g, search, on) {
	const { starts } = wanted(g),
		seen = new Set(starts.filter((i) => on[i] && reached(g).has(i)));
	for (const x of seen) for (const s of g.steps) if (s.from === x && on[s.to]) seen.add(s.to);
	const rest = { ...g, timers: '', places: g.places.map((p) => ({ ...p })) };
	// A run without timers from anywhere that it can get to.
	return [...seen].some((from) => {
		if (g.places[from].timer) return false;
		const only = (i) => on[i] && !g.places[i].timer;
		return loops_from(rest, from, only, wanted(g).by);
	});
}
const reached = (g) => {
	const seen = new Set([0]);
	for (const x of seen) for (const s of g.steps) if (s.from === x) seen.add(s.to);
	return seen;
};
function loops_from(g, start, only, by) {
	const first = (at) => at.map((fair, i) => (fair ? i : -1)).filter((i) => i >= 0),
		key = (x) => JSON.stringify(x),
		seen = new Map([[key([start, first(g.places[start].open)]), []]]);
	for (const [k, next] of seen) {
		const [at, ages] = JSON.parse(k);
		for (const s of g.steps) {
			if (s.from !== at || !only(s.to)) continue;
			const to = key([
				s.to,
				[
					...ages.map((c) => s.kept.indexOf(c)).filter((c) => c >= 0),
					...s.kept.flatMap((c, j) => (c < 0 && g.places[s.to].open[j] ? [j] : []))
				]
			]);
			next.push({ to, ends: ages.length === 0 || !s.kept.includes(ages[0]) });
			if (!seen.has(to)) seen.set(to, []);
		}
	}
	const from = (k) => {
		const all = new Set([k]);
		for (const x of all) for (const e of seen.get(x)) all.add(e.to);
		return all;
	};
	const all = new Map([...seen.keys()].map((k) => [k, from(k)]));
	return [...seen.keys()].some((k) => {
		const mine = [...all.get(k)].filter((x) => all.get(x).has(k)),
			inside = mine.flatMap((x) => seen.get(x).filter((e) => mine.includes(e.to)));
		return inside.some((e) => e.ends) && mine.some((x) => by[JSON.parse(x)[0]]);
	});
}

/** What is wrong with a run that is said to break the property, or nothing. */
function wrong_run(g, { way, again }) {
	const { on, by, starts } = wanted(g),
		at = [0];
	for (const i of [...way, ...again]) {
		if (g.steps[i].from !== at.at(-1)) return 'the steps do not follow each other';
		at.push(g.steps[i].to);
	}
	const loop = at.slice(way.length);
	if (!at.slice(0, way.length + 1).some((x, i) => starts.includes(x) && at.slice(i).every((y) => on[y])))
		return 'the condition never held, or what follows came';
	if (!loop.some((x) => by[x])) return 'it does not come by what breaks the property';
	if (again.length === 0) return stops(g, loop[0]) ? '' : 'it cannot stop there';
	if (loop.at(-1) !== loop[0]) return 'it does not come back';
	for (const [k, fair] of g.places[loop[0]].open.entries()) {
		if (!fair) continue;
		let now = k;
		for (const i of again) if (now >= 0) now = g.steps[i].kept.indexOf(now);
		if (now >= 0) return 'a call stays open';
	}
	const steps = again.map((i) => g.steps[i]);
	if (g.timers && !steps.some((s) => s.timer)) {
		if (g.timers === 'weak' && !loop.some((x) => g.places[x].between && !g.places[x].timer)) return 'the timer never runs';
		if (g.timers === 'strong' && loop.some((x) => g.places[x].timer)) return 'the timer never runs';
	}
	return '';
}

const tools = [];
/** Whether TLC finds a run that breaks the property. Each open call gets a name that no call had just before. */
function by_tlc(g, i) {
	tools.push(
		...(tools.length
			? []
			: [execFileSync(process.execPath, [join(root, 'toolchain/get.mjs'), 'tlc'], { encoding: 'utf8' }).trim()])
	);
	const tla = (x) =>
			typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : Array.isArray(x) ? `<<${x.map(tla).join(', ')}>>` : `${x}`,
		most = Math.max(...g.places.map((p) => p.open.length)),
		names = `1..${2 * most + 1}`,
		of = (name, list) => `${name} == ${tla(list)}`,
		[{ leads, from, to }] = g.properties,
		no = 'Between[at] /\\ To[at] = 0',
		first = g.places[0].open.length;
	const text = `---- MODULE G ----
EXTENDS Integers, Sequences
VARIABLES at, ids, flip, begin
vars == <<at, ids, flip, begin>>
${of(
	'Between',
	g.places.map((p) => p.between)
)}
${of(
	'Known',
	g.places.map((p) => p.known)
)}
${of(
	'Timer',
	g.places.map((p) => p.timer)
)}
${of(
	'Open',
	g.places.map((p) => p.open)
)}
${of(
	'To',
	g.places.map((p) => p.holds[to])
)}
${of(
	'From',
	g.places.map((p) => (from < 0 ? 0 : p.holds[from]))
)}
Used == {ids[k] : k \\in 1..Len(ids)}
Init == at = 1 /\\ ids = ${tla(Array.from({ length: first }, (_, k) => k + 1))} /\\ flip = 0 /\\ begin = TRUE
Go(to, kept) == /\\ at' = to
	/\\ \\E new \\in [1..Len(kept) -> ${names}] :
		/\\ \\A k \\in 1..Len(kept) : IF kept[k] >= 0 THEN new[k] = ids[kept[k] + 1] ELSE new[k] \\notin Used
		/\\ \\A k, m \\in 1..Len(kept) : k # m => new[k] # new[m]
		/\\ ids' = [k \\in 1..Len(kept) |-> new[k]]
	/\\ flip' = 1 - flip /\\ begin' = FALSE
Runs == ${g.steps.flatMap((s) => (s.timer ? [`(at = ${s.from + 1} /\\ Go(${s.to + 1}, ${tla(s.kept)}))`] : [])).join(' \\/ ') || 'FALSE'}
Others == ${g.steps.flatMap((s) => (s.timer ? [] : [`(at = ${s.from + 1} /\\ Go(${s.to + 1}, ${tla(s.kept)}))`])).join(' \\/ ') || 'FALSE'}
Next == Runs \\/ Others
Waits(i) == \\E k \\in 1..Len(ids) : ids[k] = i /\\ Open[at][k]
Fair == /\\ WF_vars(Next /\\ ~Between[at])
	/\\ []<>Known[at]
	/\\ \\A i \\in ${names} : []<>~Waits(i)
	/\\ ${{ '': 'TRUE', weak: '([]<><<Runs>>_vars \\/ []<>(Between[at] /\\ ~Timer[at]))', strong: '([]<><<Runs>>_vars \\/ <>[]~Timer[at])' }[g.timers]}
Spec == Init /\\ [][Next]_vars /\\ Fair
Property == ${leads ? `[]((${from < 0 ? 'begin' : `${no} /\\ From[at] = 1`}) => <>(Between[at] /\\ To[at] # 0))` : `<>[]~(${no})`}
====
`;
	const dir = join(folder, `g${i}`);
	execFileSync('mkdir', ['-p', dir]);
	writeFileSync(join(dir, 'G.tla'), text);
	writeFileSync(join(dir, 'G.cfg'), 'SPECIFICATION Spec\nPROPERTY Property\nCHECK_DEADLOCK FALSE\n');
	const { stdout, status } = spawnSync(
		'java',
		['-XX:+UseSerialGC', '-cp', join(tools[0], 'tla2tools.jar'), 'tlc2.TLC', '-workers', '1', 'G'],
		{ cwd: dir, encoding: 'utf8' }
	);
	if (status === 0) return false;
	if (/Temporal properties were violated|Temporal property .* (is|was) violated/.test(stdout)) return true;
	throw new Error(`${stdout}\n${text}`);
}

const graphs = Array.from({ length: +values.count }, random_graph),
	file = join(folder, 'graphs');
writeFileSync(file, graphs.map((g) => JSON.stringify(g)).join('\n'));
const said = execFileSync(engine, ['temporal', file], { encoding: 'utf8', maxBuffer: 1 << 30 })
	.trim()
	.split('\n');
let wrong = 0,
	broken = 0;
const tell = (g, i, what) => {
	if (++wrong <= 3) console.log(`graph ${i}: ${what}\n${JSON.stringify(g)}\n${said[i]}`);
};
for (const [i, g] of graphs.entries()) {
	const run = JSON.parse(said[i]);
	if (run) broken++;
	if ((run !== null) !== by_age(g)) tell(g, i, `the engine says ${run ? 'broken' : 'holds'}, the automaton does not`);
	const why = run && wrong_run(g, run);
	if (why) tell(g, i, why);
	if (i < +values.tlc && (run !== null) !== by_tlc(g, i)) tell(g, i, `the engine says ${run ? 'broken' : 'holds'}, TLC does not`);
}
rmSync(folder, { recursive: true });
console.log(
	`${graphs.length} graphs, ${broken} of them break their property, ${Math.min(+values.tlc, graphs.length)} asked of TLC, ${wrong} wrong`
);
process.exit(wrong || said.length !== graphs.length ? 1 : 0);
