// Small random models: systems with fairness and temporal properties for item 17, and for item 16 statements about sets,
// functions, sequences and records. The same seed always gives the same model. TLC says what holds. See record.mjs.

/** A small generator of random numbers (mulberry32). */
function random(seed) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A model that assumes something about values, which may be true or false. */
function statement(seed) {
	const next = random(seed), below = (n) => Math.floor(next() * n), pick = (list) => list[below(list.length)];
	let names = 0;
	/** Runs `f` with a new name for a number. */
	const bind = (scope, f) => { const v = `v${names++}`; return f(v, [...scope, v]); };
	const number = (d, scope) => d === 0 ? (scope.length && next() < 0.6 ? pick(scope) : `${below(5)}`) : pick([
		() => `(${number(d - 1, scope)} + ${number(d - 1, scope)})`, () => `(${number(d - 1, scope)} - ${number(d - 1, scope)})`, () => `(${number(d - 1, scope)} * ${below(4)})`,
		() => `(${number(d - 1, scope)} % ${2 + below(4)})`, () => `(${number(d - 1, scope)} \\div ${2 + below(3)})`, () => `Cardinality(${set(d - 1, scope)})`, () => `Len(${sequence(d - 1, scope)})`,
		() => `${map(d - 1, scope)}[${number(d - 1, scope)} % 4]`, () => `(IF ${truth(d - 1, scope)} THEN ${number(d - 1, scope)} ELSE ${number(d - 1, scope)})`,
		() => `[a |-> ${number(d - 1, scope)}, b |-> ${number(d - 1, scope)}].${pick(['a', 'b'])}`, () => bind(scope, (v, inner) => `(LET ${v} == ${number(d - 1, scope)} IN ${number(d - 1, inner)})`)
	])();
	const set = (d, scope) => d === 0 ? pick([() => `{${Array.from({ length: below(4) }, () => number(0, scope)).join(', ')}}`, () => `(${number(0, scope)}..${number(0, scope)})`])() : pick([
		() => `(${set(d - 1, scope)} \\cup ${set(d - 1, scope)})`, () => `(${set(d - 1, scope)} \\cap ${set(d - 1, scope)})`, () => `(${set(d - 1, scope)} \\ ${set(d - 1, scope)})`,
		() => bind(scope, (v, inner) => `{${v} \\in ${set(d - 1, scope)} : ${truth(d - 1, inner)}}`), () => bind(scope, (v, inner) => `{${number(d - 1, inner)} : ${v} \\in ${set(d - 1, scope)}}`),
		() => `(UNION {${set(d - 1, scope)}, ${set(d - 1, scope)}})`, () => bind(scope, (v) => `(UNION {${v} \\in SUBSET ${set(0, scope)} : Cardinality(${v}) = ${1 + below(2)}})`), () => `(DOMAIN ${sequence(d - 1, scope)})`
	])();
	const map = (d, scope) => d === 0 ? bind(scope, (v, inner) => `[${v} \\in 0..3 |-> ${number(1, inner)}]`) : pick([
		() => `[${map(d - 1, scope)} EXCEPT ![${below(4)}] = ${number(d - 1, scope)}]`, () => `[${map(d - 1, scope)} EXCEPT ![${below(4)}] = @ + ${below(4)}]`,
		() => `(${below(4)} :> ${number(d - 1, scope)} @@ ${map(d - 1, scope)})`, () => bind(scope, (v, inner) => `[${v} \\in 0..3 |-> ${number(d - 1, inner)}]`)
	])();
	const sequence = (d, scope) => d === 0 ? `<<${Array.from({ length: below(4) }, () => number(0, scope)).join(', ')}>>` : pick([
		() => `Append(${sequence(d - 1, scope)}, ${number(d - 1, scope)})`, () => `(${sequence(d - 1, scope)} \\o ${sequence(d - 1, scope)})`, () => `Tail(<<${below(5)}>> \\o ${sequence(d - 1, scope)})`,
		() => `SubSeq(<<0, 1>> \\o ${sequence(d - 1, scope)}, ${1 + below(2)}, 2)`, () => bind(scope, (v, inner) => `[${v} \\in 1..${below(4)} |-> ${number(d - 1, inner)}]`)
	])();
	const truth = (d, scope) => d === 0 ? pick([() => `${number(0, scope)} ${pick(['=', '<', '<=', '#'])} ${number(0, scope)}`, () => `${number(0, scope)} \\in ${set(0, scope)}`])() : pick([
		() => `(${truth(d - 1, scope)} /\\ ${truth(d - 1, scope)})`, () => `(${truth(d - 1, scope)} \\/ ${truth(d - 1, scope)})`, () => `~(${truth(d - 1, scope)})`, () => `(${truth(d - 1, scope)} => ${truth(d - 1, scope)})`,
		() => `(${truth(d - 1, scope)} <=> ${truth(d - 1, scope)})`, () => bind(scope, (v, inner) => `(\\A ${v} \\in ${set(d - 1, scope)} : ${truth(d - 1, inner)})`), () => bind(scope, (v, inner) => `(\\E ${v} \\in ${set(d - 1, scope)} : ${truth(d - 1, inner)})`),
		() => `${number(d - 1, scope)} ${pick(['=', '<', '>=', '#'])} ${number(d - 1, scope)}`, () => `${number(d - 1, scope)} \\in ${set(d - 1, scope)}`, () => `${set(d - 1, scope)} \\subseteq ${set(d - 1, scope)}`,
		() => `${set(d - 1, scope)} = ${set(d - 1, scope)}`, () => `${map(d - 1, scope)} = ${map(d - 1, scope)}`, () => `${sequence(d - 1, scope)} = ${sequence(d - 1, scope)}`, () => `${map(d - 1, scope)} \\in [0..3 -> 0..${3 + below(20)}]`,
		() => `${set(d - 1, scope)} \\in SUBSET (0..${3 + below(9)})`
	])();
	const name = `Random${seed}`;
	return {
		name,
		module: `---- MODULE ${name} ----
EXTENDS Integers, Sequences, FiniteSets, TLC
VARIABLE x
ASSUME ${truth(3 + below(2), [])}
Init == x = 0
Next == x < 3 /\\ x' = x + 1
====
`,
		config: 'INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n'
	};
}

export function model(seed) {
	if (seed > 1000) return statement(seed);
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

export const seeds = [...Array.from({ length: 600 }, (_, i) => i + 1), ...Array.from({ length: 200 }, (_, i) => i + 1001)];
