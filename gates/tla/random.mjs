// Small random models. The same seed always gives the same model.
// For item 17 there are systems with fairness and temporal properties: one variable with random steps, two processes that
// compete for a place, and systems that should refine another. For item 16 there are models that compute values, from
// values.mjs. TLC says what holds. See record.mjs.
// Each system is also given as data, for small.mjs, which works out the answers a second time and without TLC.
import { statement } from './values.mjs';

/** A small generator of random numbers (mulberry32). */
export function random(seed) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// Formulas are lists. ['state', text, s => ...] and ['step', text, (s, t) => ...] are what they are made of. ['enabled', A]
// asks whether the action A can be done, and ['angle', A] and ['box', A] are <<A>>_x and [A]_x.
const show = ([op, a, b]) => {
	const [l, r] = op === 'state' || op === 'enabled' || op === 'angle' || op === 'box' ? [] : [show(a), b && show(b)];
	switch (op) {
		case 'state':
			return a;
		case 'enabled':
			return `ENABLED ${a}`;
		case 'angle':
			return `<<${a}>>_x`;
		case 'box':
			return `[${a}]_x`;
		case 'always':
			return `[](${l})`;
		case 'eventually':
			return `<>(${l})`;
		case 'often':
			return `[]<>${l}`;
		case 'in the end':
			return `<>[]${l}`;
		case 'brackets':
			return `(${l})`;
		case 'not':
			return `~(${l})`;
		case 'leads to':
			return `(${l} ~> ${r})`;
		case 'and':
			return `(${l} /\\ ${r})`;
		case 'or':
			return `(${l} \\/ ${r})`;
		case 'implies':
			return `(${l} => ${r})`;
	}
	throw new Error(`no formula ${op}`);
};

/** One variable that takes a few random steps. */
function walk(seed) {
	const next = random(seed),
		below = (n) => Math.floor(next() * n),
		pick = (list) => list[below(list.length)];
	const n = 2 + below(5),
		names = ['A', 'B', 'C'].slice(0, 1 + below(3));
	const set = (list) => `{${list.join(', ')}}`,
		some = (p) => Array.from({ length: n }, (_, i) => i).filter(() => next() < p);
	const edges = () => {
		const list = [];
		for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (next() < 1.3 / n) list.push([i, j]);
		return list.length ? list : [[0, below(n)]];
	};
	const is = {},
		atom = (text, f) => ['state', text, f];
	const state = () =>
		pick([
			atom('P', (s) => is.P.includes(s)),
			atom('Q', (s) => is.Q.includes(s)),
			atom('R', (s) => is.R.includes(s)),
			atom('~P', (s) => !is.P.includes(s)),
			atom('~Q', (s) => !is.Q.includes(s)),
			atom('(P \\/ R)', (s) => is.P.includes(s) || is.R.includes(s)),
			atom('(Q /\\ ~R)', (s) => is.Q.includes(s) && !is.R.includes(s)),
			atom('(x = 0)', (s) => s === 0),
			['enabled', 'A']
		]);
	/** Any nesting of always and eventually over states. */
	const formula = (depth) => {
		if (depth === 0) return state();
		const sub = () => formula(depth - 1);
		return pick([
			() => ['always', sub()],
			() => ['eventually', sub()],
			() => ['always', sub()],
			() => ['eventually', sub()],
			() => ['leads to', sub(), sub()],
			() => ['and', sub(), sub()],
			() => ['or', sub(), sub()],
			() => ['implies', sub(), sub()],
			() => ['not', sub()]
		])();
	};
	/** TLC allows steps in temporal formulas only in these two forms. */
	const steps = () =>
		pick([
			() => ['often', ['angle', pick(names)]],
			() => ['in the end', ['box', pick(names)]],
			() => ['implies', ['often', ['angle', pick(names)]], ['often', state()]],
			() => ['or', ['in the end', state()], ['often', ['angle', pick(names)]]]
		])();
	const fair = [...names, 'Next'].filter(() => next() < 0.45).map((a) => [pick(['WF', 'WF', 'SF']), a]);
	const wrapped = () => {
		const op = pick(['always', 'eventually', null]),
			f = formula(1 + below(3));
		return op ? [op, f] : ['brackets', f];
	};
	const property = next() < 0.25 ? steps() : wrapped();
	// A property of states alone has to speak about time somewhere, or TLC takes it for an invariant of the first state.
	const temporal = /\[\]|<>|~>/.test(show(property)) ? property : ['eventually', property];
	((is.P = some(0.4)), (is.Q = some(0.4)), (is.R = some(0.5)));
	const init = [...new Set([0, below(n)])],
		lists = names.map(edges);
	return {
		module: `EXTENDS Integers
VARIABLE x
P == x \\in ${set(is.P)}
Q == x \\in ${set(is.Q)}
R == x \\in ${set(is.R)}
Init == x \\in ${set(init)}
${names.map((a, i) => `${a} == \\E e \\in ${set(lists[i].map((e) => `<<${e.join(', ')}>>`))} : x = e[1] /\\ x' = e[2]`).join('\n')}
Next == ${names.join(' \\/ ')}
Spec == Init /\\ [][Next]_x${fair.map(([kind, a]) => ` /\\ ${kind}_x(${a})`).join('')}
Property == ${show(temporal)}
`,
		deadlock: false,
		system: {
			init,
			actions: Object.fromEntries(names.map((a, i) => [a, (s) => lists[i].filter((e) => e[0] === s).map((e) => e[1])])),
			next: names,
			fair,
			property: temporal,
			print: String
		}
	};
}

/** Two processes that go round and share a place that only one can be in. Whether a process gets there depends on which kind
 *  of fairness it has, since it can be kept out again and again. */
function compete(seed) {
	const next = random(seed),
		below = (n) => Math.floor(next() * n),
		pick = (list) => list[below(list.length)];
	const steps = [
			[0, 1],
			[2, 0]
		]
			.concat(
				[
					[1, 0],
					[0, 0],
					[1, 1],
					[2, 1]
				].filter(() => next() < 0.15)
			)
			.filter(() => next() < 0.95),
		guarded = next() < 0.9;
	const at = (i, v) => ['state', `x[${i}] = ${v}`, (s) => s[i - 1] === v],
		often = (f) => ['often', f];
	const move = (s, i, v) => (i === 1 ? [v, s[1]] : [s[0], v]);
	const actions = {
		'Step(1)': (s) => steps.filter((e) => e[0] === s[0]).map((e) => move(s, 1, e[1])),
		'Step(2)': (s) => steps.filter((e) => e[0] === s[1]).map((e) => move(s, 2, e[1])),
		'Enter(1)': (s) => (s[0] === 1 && (!guarded || s[1] !== 2) ? [move(s, 1, 2)] : []),
		'Enter(2)': (s) => (s[1] === 1 && (!guarded || s[0] !== 2) ? [move(s, 2, 2)] : [])
	};
	const fair = [],
		said = [];
	for (const [a, p] of [
		['Step', 0.9],
		['Enter', 0.95]
	]) {
		if (next() > p) continue;
		const kind = a === 'Enter' ? pick(['WF', 'SF']) : pick(['WF', 'WF', 'WF', 'SF']),
			who = next() < 0.8 ? [1, 2] : [1 + below(2)];
		fair.push(...who.map((i) => [kind, `${a}(${i})`]));
		said.push(who.length === 2 ? `(\\A i \\in {1, 2} : ${kind}_x(${a}(i)))` : `${kind}_x(${a}(${who[0]}))`);
	}
	const i = 1 + below(2),
		both = (text, f) => [text, ['and', f(1), f(2)]];
	const [text, property] = pick([
		() => both('\\A i \\in {1, 2} : []<>(x[i] = 2)', (i) => often(at(i, 2))),
		() => both('\\A i \\in {1, 2} : (x[i] = 1 ~> x[i] = 2)', (i) => ['leads to', at(i, 1), at(i, 2)]),
		() => [`x[${i}] = 1 ~> x[${i}] = 2`, ['leads to', at(i, 1), at(i, 2)]],
		() => [`[]<>(x[${i}] = 2)`, often(at(i, 2))],
		() => [`[]<><<Enter(${i})>>_x`, often(['angle', `Enter(${i})`])],
		() => [`<>[](x[${i}] = 1)`, ['in the end', at(i, 1)]],
		() => [`[]<>(x[${i}] = 0) => []<>(x[${3 - i}] = 2)`, ['implies', often(at(i, 0)), often(at(3 - i, 2))]],
		() => [`[](x[1] # 2 \\/ x[2] # 2)`, ['always', ['state', 'alone', (s) => s[0] !== 2 || s[1] !== 2]]],
		() => [`[]<>(x[${i}] = 2) \\/ <>[](x[${i}] = 1)`, ['or', often(at(i, 2)), ['in the end', at(i, 1)]]]
	])();
	const init = pick([
			[[0, 0]],
			[[0, 0]],
			[[1, 0]],
			[
				[0, 0],
				[2, 1]
			]
		]),
		print = (s) => `<<${s.join(', ')}>>`;
	return {
		module: `EXTENDS Integers
VARIABLE x
Init == x \\in {${init.map(print).join(', ')}}
Step(i) == \\E e \\in {${steps.map(print).join(', ')}} : x[i] = e[1] /\\ x' = [x EXCEPT ![i] = e[2]]
Enter(i) == x[i] = 1 /\\ ${guarded ? 'x[3 - i] # 2 /\\ ' : ''}x' = [x EXCEPT ![i] = 2]
Next == \\E i \\in {1, 2} : Step(i) \\/ Enter(i)
Spec == Init /\\ [][Next]_x${said.map((f) => ` /\\ ${f}`).join('')}
Property == ${text}
`,
		deadlock: next() < 0.5,
		system: { init, actions, next: Object.keys(actions), fair, property, print }
	};
}

/** A system that should do only what a smaller one does, seen through a mapping. */
function refine(seed) {
	const next = random(seed),
		below = (n) => Math.floor(next() * n),
		pick = (list) => list[below(list.length)];
	const n = 3 + below(4),
		m = 2 + below(2),
		map = Array.from({ length: n }, () => below(m)),
		steps = [],
		small = [];
	for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (next() < 1.5 / n) steps.push([i, j]);
	if (!steps.length) steps.push([0, 1]);
	// Most steps are allowed, and now and then one is forgotten.
	for (const [i, j] of steps) if (map[i] !== map[j] && next() < 0.85) small.push([map[i], map[j]]);
	const first = next() < 0.9 ? map[0] : (map[0] + 1) % m,
		fair = next() < 0.6 ? [[pick(['WF', 'SF']), 'Next']] : [],
		goal = below(m),
		print = (e) => `<<${e.join(', ')}>>`;
	const pairs = new Set([...small, [0, 0]].map(print)),
		live = next() < 0.6;
	const safe = [
		'and',
		['state', 'first', (s) => map[s] === first],
		['always', ['step', 'small', (s, t) => map[s] === map[t] || pairs.has(print([map[s], map[t]]))]]
	];
	return {
		module: `EXTENDS Integers, Sequences
VARIABLE x
---- MODULE Small ----
VARIABLE y
Init == y = ${first}
Next == \\E e \\in {${[...pairs].join(', ')}} : y = e[1] /\\ y' = e[2]
Spec == Init /\\ [][Next]_y
Often == []<>(y = ${goal})
====
Small_ == INSTANCE Small WITH y <- <<${map.join(', ')}>>[x + 1]
Init == x = 0
Next == \\E e \\in {${steps.map(print).join(', ')}} : x = e[1] /\\ x' = e[2]
Spec == Init /\\ [][Next]_x${fair.map(([kind]) => ` /\\ ${kind}_x(Next)`).join('')}
Property == ${live ? 'Small_!Spec /\\ Small_!Often' : 'Small_!Spec'}
`,
		deadlock: next() < 0.15,
		system: {
			init: [0],
			actions: { Next: (s) => steps.filter((e) => e[0] === s).map((e) => e[1]) },
			next: ['Next'],
			fair,
			property: live ? ['and', safe, ['often', ['state', 'goal', (s) => map[s] === goal]]] : safe,
			print: String
		}
	};
}

const families = [
	[1, 600, walk],
	[601, 800, compete],
	[801, 900, refine],
	[2001, 2560, statement]
];
export const seeds = families.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));

export function model(seed) {
	const name = `Random${seed}`,
		{ module, deadlock, ...rest } = families.find(([from, to]) => seed >= from && seed <= to)[2](seed, random(seed), name);
	return {
		name,
		module: `---- MODULE ${name} ----\n${module}====\n`,
		config: rest.config ?? `SPECIFICATION Spec\nPROPERTY Property\n${deadlock ? '' : 'CHECK_DEADLOCK FALSE\n'}`,
		deadlock,
		...rest
	};
}
