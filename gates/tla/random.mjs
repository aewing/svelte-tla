// Small random systems with fairness and temporal properties, for item 17. The same seed always gives the same models.
// TLC says what holds. See record.mjs.

/** A small generator of random numbers (mulberry32). */
function random(seed) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function model(seed) {
	const next = random(seed), below = (n) => Math.floor(next() * n), pick = (list) => list[below(list.length)];
	const n = 2 + below(5), actions = ['A', 'B', 'C'].slice(0, 1 + below(3));
	const set = (list) => `{${list.join(', ')}}`, some = (p) => Array.from({ length: n }, (_, i) => i).filter(() => next() < p);
	const edges = () => {
		const list = [];
		for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (next() < 1.3 / n) list.push(`<<${i}, ${j}>>`);
		return set(list.length ? list : [`<<0, ${below(n)}>>`]);
	};
	const state = () => pick(['P', 'Q', 'R', '~P', '~Q', '(P \\/ R)', '(Q /\\ ~R)', '(x = 0)', 'ENABLED A']);
	/** Any nesting of always and eventually over states. */
	const formula = (depth) => {
		if (depth === 0) return state();
		const sub = () => formula(depth - 1);
		return pick([() => `[](${sub()})`, () => `<>(${sub()})`, () => `[](${sub()})`, () => `<>(${sub()})`, () => `(${sub()} ~> ${sub()})`, () => `(${sub()} /\\ ${sub()})`, () => `(${sub()} \\/ ${sub()})`, () => `(${sub()} => ${sub()})`, () => `~(${sub()})`])();
	};
	/** TLC allows steps in temporal formulas only in these two forms. */
	const steps = () => pick([() => `[]<><<${pick(actions)}>>_x`, () => `<>[][${pick(actions)}]_x`, () => `([]<><<${pick(actions)}>>_x => []<>${state()})`, () => `(<>[]${state()} \\/ []<><<${pick(actions)}>>_x)`])();
	const fair = [...actions, 'Next'].filter(() => next() < 0.45).map((a) => `${pick(['WF', 'WF', 'SF'])}_x(${a})`);
	const property = next() < 0.25 ? steps() : `${pick(['[]', '<>', ''])}(${formula(1 + below(3))})`;
	// A property of states alone has to speak about time somewhere, or TLC takes it for an invariant of the first state.
	const temporal = /\[\]|<>|~>/.test(property) ? property : `<>(${property})`;
	const name = `Random${seed}`;
	return {
		name,
		module: `---- MODULE ${name} ----
EXTENDS Integers
VARIABLE x
P == x \\in ${set(some(0.4))}
Q == x \\in ${set(some(0.4))}
R == x \\in ${set(some(0.5))}
Init == x \\in ${set([...new Set([0, below(n)])])}
${actions.map((a) => `${a} == \\E e \\in ${edges()} : x = e[1] /\\ x' = e[2]`).join('\n')}
Next == ${actions.join(' \\/ ')}
Spec == Init /\\ [][Next]_x${fair.map((f) => ` /\\ ${f}`).join('')}
Property == ${temporal}
====
`,
		config: 'SPECIFICATION Spec\nPROPERTY Property\nCHECK_DEADLOCK FALSE\n'
	};
}

export const seeds = Array.from({ length: 600 }, (_, i) => i + 1);
