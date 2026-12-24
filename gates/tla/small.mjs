// A second opinion on the random models of random.mjs: a small model checker for finite systems, which shares nothing with
// TLC. It gives the answers that a correct engine gives. With a mistake planted in it, it shows how many models notice that
// mistake. It also judges the counterexamples that an engine gives for temporal properties.
import { model } from './random.mjs';
import { answer as answer_values, mistakes as value_mistakes } from './values.mjs';

/** Mistakes about fairness, stuttering and steps that an engine could make. */
export const mistakes = [
	'no fairness',
	'no weak fairness',
	'no strong fairness',
	'strong fairness is weak',
	'weak fairness is strong',
	'fairness counts steps that change nothing as enabled',
	'fairness holds for the first process only',
	'ENABLED looks for a change',
	'<<A>>_x allows no change',
	'no step may be skipped',
	'only the first initial state',
	'no deadlock',
	'steps are not checked'
];
export { value_mistakes };

const key = JSON.stringify;
/** The atoms and connectives that small.mjs works with, without the ones that are short for others. */
function plain([op, a, b]) {
	switch (op) {
		case 'state':
		case 'step':
		case 'enabled':
		case 'angle':
		case 'box':
			return [op, a, b];
		case 'brackets':
			return plain(a);
		case 'often':
			return ['always', ['eventually', plain(a)]];
		case 'in the end':
			return ['eventually', ['always', plain(a)]];
		case 'leads to':
			return ['always', ['or', ['not', plain(a)], ['eventually', plain(b)]]];
		case 'implies':
			return ['or', ['not', plain(a)], plain(b)];
		case 'and':
		case 'or':
			return [op, plain(a), plain(b)];
		default:
			return [op, plain(a)];
	}
}
/** A formula with every negation at an atom. */
function pushed([op, a, b], no = false) {
	switch (op) {
		case 'not':
			return pushed(a, !no);
		case 'and':
		case 'or':
			return [(op === 'and') !== no ? 'and' : 'or', pushed(a, no), pushed(b, no)];
		case 'always':
		case 'eventually':
			return [(op === 'always') !== no ? 'always' : 'eventually', pushed(a, no)];
		default:
			return no ? ['never', [op, a, b]] : [op, a, b];
	}
}
const of_states = ([op, a, b]) =>
	op === 'state' ||
	op === 'enabled' ||
	(op === 'not' && of_states(a)) ||
	((op === 'and' || op === 'or') && of_states(a) && of_states(b));

/** What a system does, and what its formulas say about a step from s to t. */
function reading({ system }, wrong) {
	const { actions, next } = system,
		same = (s, t) => key(s) === key(t);
	const after = (a, s) => (a === 'Next' && !actions.Next ? next.flatMap((n) => actions[n](s)) : actions[a](s));
	const done = (a, s, t) => after(a, s).some((u) => same(u, t));
	/** Is a step of `a` that changes something possible? This is what fairness is about. */
	const ready = (a, s) =>
		after(a, s).some((t) => wrong === 'fairness counts steps that change nothing as enabled' || !same(s, t));
	const holds = ([op, a, b], s, t) => {
		switch (op) {
			case 'state':
				return b(s);
			case 'step':
				return b(s, t);
			case 'enabled':
				return after(a, s).some((t) => wrong !== 'ENABLED looks for a change' || !same(s, t));
			case 'angle':
				return done(a, s, t) && (wrong === '<<A>>_x allows no change' || !same(s, t));
			case 'box':
				return same(s, t) || done(a, s, t);
			case 'never':
			case 'not':
				return !holds(a, s, t);
			case 'and':
				return holds(a, s, t) && holds(b, s, t);
			case 'or':
				return holds(a, s, t) || holds(b, s, t);
		}
		throw new Error(`no atom ${op}`);
	};
	return { after, done, ready, holds, same };
}

/** Everything that goes wrong first, looking no further than states and single steps, and the number of states. */
function safety(m, wrong) {
	const { system, deadlock } = m,
		{ after, holds } = reading(m, wrong),
		first = [],
		always = [],
		steps = [],
		rest = [];
	const split = (f) => {
		if (of_states(f)) first.push(f);
		else if (f[0] === 'and') (split(f[1]), split(f[2]));
		else if (f[0] === 'always' && of_states(f[1])) always.push(f[1]);
		else if (f[0] === 'always' && (f[1][0] === 'box' || f[1][0] === 'step')) steps.push(f[1]);
		else rest.push(f);
	};
	split(plain(system.property));
	const seen = new Set(),
		failures = new Map();
	const fail = (verdict, length) => failures.set(verdict, { verdict, length });
	const init = wrong === 'only the first initial state' ? system.init.slice(0, 1) : system.init;
	let layer = [],
		length = 1;
	const reach = (s, into) => {
		if (seen.has(key(s))) return;
		(seen.add(key(s)), into.push(s));
		if (!always.every((f) => holds(f, s))) fail('invariant', length);
	};
	for (const s of init) {
		if (!first.every((f) => holds(f, s))) fail('initial', 1);
		reach(s, layer);
	}
	while (layer.length && !failures.size) {
		if (deadlock && wrong !== 'no deadlock' && layer.some((s) => !after('Next', s).length)) fail('deadlock', length);
		if (failures.size) break;
		const more = [];
		length++;
		for (const s of layer)
			for (const t of after('Next', s)) {
				if (wrong !== 'steps are not checked' && !steps.every((f) => holds(f, s, t))) fail('step property', length);
				reach(t, more);
			}
		layer = more;
	}
	return { failures: [...failures.values()], distinct: seen.size, temporal: rest.length > 0 };
}

/** A behaviour that is fair and does not have the property, as { states, back }: after the last state it goes on with the
 *  one at `back`, counted from 1. Null if there is none. It joins the system with what the property's negation still asks
 *  for, and looks for a loop in which nothing is put off for ever. */
function counterexample(m, wrong) {
	const { system } = m,
		{ after, done, ready, holds, same } = reading(m, wrong);
	const fair = system.fair
		.filter(
			([kind, a]) =>
				wrong !== 'no fairness' &&
				!(wrong === 'no weak fairness' && kind === 'WF') &&
				!(wrong === 'no strong fairness' && kind === 'SF') &&
				!(wrong === 'fairness holds for the first process only' && a.endsWith('(2)'))
		)
		.map(([kind, a]) => [wrong === 'strong fairness is weak' ? 'WF' : wrong === 'weak fairness is strong' ? 'SF' : kind, a]);
	// The same formula in two places counts once. Atoms are told apart by their text.
	const formulas = new Map(),
		once = (f) => {
			const [op, ...rest] = f,
				k = key(f);
			return formulas.get(k) ?? formulas.set(k, [op, ...rest.map((r) => (Array.isArray(r) ? once(r) : r))]).get(k);
		};
	const goal = once(pushed(plain(system.property), true)),
		ids = new Map(),
		promises = [];
	const id = (f) => ids.get(f) ?? ids.set(f, ids.size).get(f);
	/** The ways to meet all of `asked` in a step from s to t: what it asks for next, and which promises it puts off. */
	const ways = (asked, s, t) => {
		const open = [{ todo: asked, later: [], off: [] }],
			met = new Map();
		for (let w; (w = open.pop());) {
			if (!w.todo.length) {
				met.set(key([w.later, w.off].map((list) => [...new Set(list.map(id))].sort())), w);
				continue;
			}
			const [f, ...todo] = w.todo,
				[op, a, b] = f,
				go = (add, later = [], off = []) =>
					open.push({ todo: [...add, ...todo], later: [...w.later, ...later], off: [...w.off, ...off] });
			if (op === 'and') go([a, b]);
			else if (op === 'or') (go([a]), go([b]));
			else if (op === 'always') go([a], [f]);
			else if (op === 'eventually') {
				if (!promises.includes(f)) promises.push(f);
				(go([a]), go([], [f], [f]));
			} else if (holds(f, s, t)) go([]);
		}
		return [...met.values()];
	};
	const nodes = [],
		known = new Map(),
		edges = [];
	const node = (s, asked) => {
		const list = [...new Set(asked)].sort((a, b) => id(a) - id(b)),
			k = `${key(s)} ${list.map(id)}`;
		return known.get(k) ?? (known.set(k, nodes.push({ s, asked: list }) - 1), nodes.length - 1);
	};
	const init = wrong === 'only the first initial state' ? system.init.slice(0, 1) : system.init,
		start = new Set(init.map((s) => node(s, [goal])));
	for (let i = 0; i < nodes.length; i++) {
		const { s, asked } = nodes[i],
			next = after('Next', s).filter((t) => !same(s, t));
		if (wrong !== 'no step may be skipped' || !next.length || done('Next', s, s)) next.push(s);
		edges.push(next.flatMap((t) => ways(asked, s, t).map(({ later, off }) => ({ from: i, to: node(t, later), off }))));
	}
	/** The parts of `alive` in which every node reaches every other. */
	const knots = (alive) => {
		const index = new Map(),
			low = new Map(),
			stack = [],
			on = new Set(),
			found = [];
		const visit = (v) => {
			(index.set(v, index.size), low.set(v, index.get(v)), stack.push(v), on.add(v));
			for (const { to } of edges[v])
				if (alive.has(to)) {
					if (!index.has(to)) (visit(to), low.set(v, Math.min(low.get(v), low.get(to))));
					else if (on.has(to)) low.set(v, Math.min(low.get(v), index.get(to)));
				}
			if (low.get(v) !== index.get(v)) return;
			const knot = new Set();
			for (let w; w !== v;) ((w = stack.pop()), on.delete(w), knot.add(w));
			found.push(knot);
		};
		for (const v of alive) if (!index.has(v)) visit(v);
		return found;
	};
	const search = (alive) => {
		for (const knot of knots(alive)) {
			const inside = [...knot].flatMap((v) => edges[v].filter((e) => knot.has(e.to)));
			if (!inside.length || !promises.every((f) => inside.some((e) => !e.off.includes(f)))) continue;
			const starved = fair.filter(
					([, a]) => !inside.some((e) => done(a, nodes[e.from].s, nodes[e.to].s) && !same(nodes[e.from].s, nodes[e.to].s))
				),
				waits = (a) => [...knot].filter((v) => ready(a, nodes[v].s));
			if (starved.some(([kind, a]) => kind === 'WF' && waits(a).length === knot.size)) continue;
			const out = new Set(starved.filter(([kind]) => kind === 'SF').flatMap(([, a]) => waits(a)));
			if (!out.size) return { knot, inside };
			const got = search(new Set([...knot].filter((v) => !out.has(v))));
			if (got) return got;
		}
		return null;
	};
	const got = search(new Set(nodes.keys()));
	if (!got) return null;
	/** A shortest way from one of `from` to `to`, without its first node. */
	const way = (from, to, within) => {
		const before = new Map([...from].map((v) => [v, null])),
			queue = [...from];
		for (const v of queue) {
			if (v === to) break;
			for (const e of edges[v]) if (within(e.to) && !before.has(e.to)) (before.set(e.to, v), queue.push(e.to));
		}
		const path = [];
		for (let v = to; before.get(v) !== null; v = before.get(v)) path.unshift(v);
		return path;
	};
	// The loop takes every step of the knot, so it does everything that the knot can.
	const home = got.inside[0].from,
		lead = way(start, home, () => true),
		loop = [];
	let at = home;
	for (const e of got.inside) (loop.push(...way([at], e.from, (v) => got.knot.has(v)), e.to), (at = e.to));
	loop.push(...way([at], home, (v) => got.knot.has(v)));
	const path = [
		...(lead.length ? [[...start].find((v) => edges[v].some((e) => e.to === lead[0]))] : [home]),
		...lead,
		...loop.slice(0, -1)
	];
	return { states: path.map((v) => ({ x: system.print(nodes[v].s) })), back: path.length - loop.length + 1 };
}

/** The answer to a random model, right or with a planted mistake. */
export function answer(seed, wrong) {
	const m = model(seed);
	if (!m.system) return answer_values(m, wrong);
	const { failures, distinct, temporal } = safety(m, wrong);
	if (failures.length) return { end: 'done', ...failures[0], ...(failures[0].verdict !== 'deadlock' && { name: 'Property' }) };
	const found = temporal && counterexample(m, wrong);
	return found
		? { end: 'done', verdict: 'temporal', name: 'Property', distinct, ...found }
		: { end: 'done', verdict: 'holds', distinct };
}

/** Why an engine's counterexample to a temporal property of a random model is none, or null if it is one. */
export function not_a_counterexample(seed, { states, back }) {
	const m = model(seed),
		{ system } = m,
		{ after, done, ready, holds, same } = reading(m),
		print = (v) => String(v).replace(/\s+/g, '');
	if (!Array.isArray(states) || !states.length || !Number.isInteger(back) || back < 1 || back > states.length)
		return 'it has no states, or does not say where it goes back to';
	const path = [];
	for (const [i, state] of states.entries()) {
		if (!state || key(Object.keys(state)) !== '["x"]')
			return `state ${i + 1} does not give a value to every variable and to nothing else`;
		const from = i ? [path[i - 1], ...after('Next', path[i - 1])] : system.init,
			s = from.find((s) => print(system.print(s)) === print(state.x));
		if (s === undefined) return i ? `there is no step to state ${i + 1}` : 'it does not start in an initial state';
		path.push(s);
	}
	const last = path.length - 1,
		next = (i) => (i === last ? back - 1 : i + 1),
		step = (i) => [path[i], path[next(i)]],
		loop = path.map((_, i) => i).slice(back - 1);
	if (!same(...step(last)) && !done('Next', ...step(last))) return 'there is no step back';
	for (const [kind, a] of system.fair) {
		const taken = loop.some((i) => !same(...step(i)) && done(a, ...step(i))),
			waits = loop.filter((i) => ready(a, path[i]));
		if (!taken && (kind === 'WF' ? waits.length === loop.length : waits.length > 0)) return `it is not fair: ${kind} of ${a}`;
	}
	const from = (i) => path.map((_, j) => j).filter((j) => j >= Math.min(i, back - 1));
	const known = new Map(),
		at = (f, i) => {
			if (!known.has(f)) known.set(f, []);
			return (known.get(f)[i] ??= work(f, i));
		};
	const work = (f, i) => {
		const [op, a, b] = f;
		switch (op) {
			case 'always':
				return from(i).every((j) => at(a, j));
			case 'eventually':
				return from(i).some((j) => at(a, j));
			case 'not':
				return !at(a, i);
			case 'and':
				return at(a, i) && at(b, i);
			case 'or':
				return at(a, i) || at(b, i);
			default:
				return holds(f, ...step(i));
		}
	};
	return at(plain(system.property), 0) ? 'the property holds for it' : null;
}
