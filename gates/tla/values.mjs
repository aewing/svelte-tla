// Random models that compute values: one kind of operator each, and for each model a twin with one wrong value.
// A model compares eight expressions with their values, which are worked out here. TLC has to agree before the model is listed,
// so two evaluators stand behind every value. Whole values are compared, since a single true or false hides most mistakes.
// `mistakes` are operators as an engine could get them wrong. They show how many models notice.

// Values: numbers, strings, truth values, { set: [...] } in order and without repeats, and { fn: [[argument, value], ...] }.
// Tuples and sequences are functions on 1..n, and records are functions on strings, as in TLA+.
const key = JSON.stringify,
	compare = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
const same = (a, b) => key(a) === key(b),
	make_set = (list) => ({ set: [...new Map(list.map((v) => [key(v), v])).values()].sort(compare) });
const fn = (pairs) => ({ fn: pairs.toSorted(([a], [b]) => compare(a, b)) }),
	list = (values) => fn(values.map((v, i) => [i + 1, v])),
	items = (f) => f.fn.map(([, v]) => v);
const has = (set, v) => set.set.some((w) => same(w, v)),
	range = (from, to) => make_set(Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i));
const apply = (f, x) => {
	const pair = f.fn.find(([k]) => same(k, x));
	if (!pair) throw new Error('outside the domain');
	return pair[1];
};
const subsets = (set) => make_set(set.set.reduce((all, v) => all.flatMap((s) => [s, [...s, v]]), [[]]).map(make_set));

/** A value as TLA+ writes it. */
export function print(v) {
	if (typeof v !== 'object')
		return typeof v === 'string' ? `"${v}"` : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v < 0 ? `(${v})` : `${v}`;
	if (v.set) return `{${v.set.map(print).join(', ')}}`;
	if (v.fn.every(([k], i) => k === i + 1)) return `<<${items(v).map(print).join(', ')}>>`;
	if (v.fn.every(([k]) => typeof k === 'string')) return `[${v.fn.map(([k, w]) => `${k} |-> ${print(w)}`).join(', ')}]`;
	return `(${v.fn.map(([k, w]) => `${print(k)} :> ${print(w)}`).join(' @@ ')})`;
}

const right = {
	'+': (a, b) => a + b,
	'-': (a, b) => a - b,
	'*': (a, b) => a * b,
	'^': (a, b) => a ** b,
	'\\div': (a, b) => Math.floor(a / b),
	'%': (a, b) => a - b * Math.floor(a / b),
	minus: (a) => -a,
	'<': (a, b) => a < b,
	'<=': (a, b) => a <= b,
	'>': (a, b) => a > b,
	'>=': (a, b) => a >= b,
	'=': same,
	'#': (a, b) => !same(a, b),
	'..': range,
	'/\\': (a, b) => a && b,
	'\\/': (a, b) => a || b,
	'=>': (a, b) => !a || b,
	'<=>': (a, b) => a === b,
	'~': (a) => !a,
	'\\A': (list) => list.every(Boolean),
	'\\E': (list) => list.some(Boolean),
	IF: (c, a, b) => (c ? a() : b()),
	'\\cup': (a, b) => make_set([...a.set, ...b.set]),
	'\\cap': (a, b) => make_set(a.set.filter((v) => has(b, v))),
	'\\': (a, b) => make_set(a.set.filter((v) => !has(b, v))),
	'\\subseteq': (a, b) => a.set.every((v) => has(b, v)),
	'\\in': (v, set) => has(set, v),
	'\\notin': (v, set) => !has(set, v),
	Cardinality: (a) => a.set.length,
	SUBSET: subsets,
	UNION: (a) => make_set(a.set.flatMap((s) => s.set)),
	filter: (set, f) => make_set(set.set.filter(f)),
	map: (set, f) => make_set(set.set.map(f)),
	'\\X': (a, b) => make_set(a.set.flatMap((v) => b.set.map((w) => list([v, w])))),
	function: (set, f) => fn(set.set.map((v) => [v, f(v)])),
	apply,
	DOMAIN: (f) => make_set(f.fn.map(([k]) => k)),
	EXCEPT: (f, x, g) => fn(f.fn.map(([k, v]) => [k, same(k, x) ? g(v) : v])),
	':>': (k, v) => fn([[k, v]]),
	'@@': (f, g) => fn([...f.fn, ...g.fn.filter(([k]) => !f.fn.some(([l]) => same(k, l)))]),
	'[->]': (from, to) =>
		make_set(from.set.reduce((all, k) => all.flatMap((pairs) => to.set.map((v) => [...pairs, [k, v]])), [[]]).map(fn)),
	Len: (s) => s.fn.length,
	Head: (s) => apply(s, 1),
	Tail: (s) => list(items(s).slice(1)),
	Append: (s, v) => list([...items(s), v]),
	'\\o': (s, t) => list([...items(s), ...items(t)]),
	SubSeq: (s, from, to) => list(items(s).slice(from - 1, Math.max(from - 1, to))),
	SelectSeq: (s, f) => list(items(s).filter(f)),
	Seq: (s, set) => items(s).every((v) => has(set, v)),
	record: (pairs) => fn(pairs),
	field: apply,
	records: (a, b) =>
		make_set(
			a.set.flatMap((v) =>
				b.set.map((w) =>
					fn([
						['a', v],
						['b', w]
					])
				)
			)
		),
	CHOOSE: (set, f) => {
		const found = set.set.find(f);
		if (found === undefined) throw new Error('nothing to choose');
		return found;
	},
	CASE: (arms, other) => (arms.find(([c]) => c) ?? [0, other])[1](),
	LET: (v, f) => f(v),
	recursive: (n, base, step) => (n <= 0 ? base : step(n, right.recursive(n - 1, base, step))),
	fold: (set, start, step) => set.set.reduce((sum, v) => step(sum, v), start)
};

/** Operators as an engine could get them wrong, by the kind of model that has to notice. */
export const mistakes = {
	'% rounds towards zero': { '%': (a, b) => a % b },
	'\\div rounds towards zero': { '\\div': (a, b) => Math.trunc(a / b) },
	'- stops at zero': { '-': (a, b) => Math.max(0, a - b) },
	'^ multiplies': { '^': (a, b) => a * b },
	'.. leaves out its end': { '..': (a, b) => range(a, b - 1) },
	'< allows equal': { '<': (a, b) => a <= b },
	'>= wants greater': { '>=': (a, b) => a > b },
	'=> is the other way round': { '=>': (a, b) => a || !b },
	'<=> is /\\': { '<=>': (a, b) => a && b },
	'\\A is \\E': { '\\A': right['\\E'] },
	'\\E is \\A': { '\\E': right['\\A'] },
	'\\/ is exclusive': { '\\/': (a, b) => a !== b },
	'\\cap is \\cup': { '\\cap': right['\\cup'] },
	'\\ removes nothing': { '\\': (a) => a },
	'\\subseteq is strict': { '\\subseteq': (a, b) => right['\\subseteq'](a, b) && a.set.length < b.set.length },
	'SUBSET leaves out the whole set': {
		SUBSET: (a) => make_set(subsets(a).set.filter((s) => s.set.length < a.set.length || !a.set.length))
	},
	'SUBSET leaves out the empty set': { SUBSET: (a) => make_set(subsets(a).set.filter((s) => s.set.length)) },
	'Cardinality counts repeats': { map: (set, f) => ({ set: set.set.map(f).sort(compare) }) },
	'UNION takes the first set': { UNION: (a) => a.set[0] ?? make_set([]) },
	'\\X is the other way round': {
		'\\X': (a, b) => make_set(right['\\X'](b, a).set.map((p) => list(items(p).reverse().reverse())))
	},
	'EXCEPT does not give @ its value': { EXCEPT: (f, x, g) => right.EXCEPT(f, x, () => g(0)) },
	'EXCEPT adds arguments': {
		EXCEPT: (f, x, g) => (f.fn.some(([k]) => same(k, x)) ? right.EXCEPT(f, x, g) : fn([...f.fn, [x, g(0)]]))
	},
	'@@ prefers the right side': { '@@': (f, g) => right['@@'](g, f) },
	'DOMAIN starts at zero': { DOMAIN: (f) => make_set(f.fn.map(([k]) => (typeof k === 'number' ? k - 1 : k))) },
	'a set of functions lacks the last value': { '[->]': (a, b) => right['[->]'](a, make_set(b.set.slice(0, -1))) },
	'Tail returns its argument': { Tail: (s) => s },
	'Append puts in front': { Append: (s, v) => list([v, ...items(s)]) },
	'\\o is the other way round': { '\\o': (s, t) => right['\\o'](t, s) },
	'SubSeq leaves out its end': { SubSeq: (s, from, to) => right.SubSeq(s, from, to - 1) },
	'SelectSeq keeps the rest': { SelectSeq: (s, f) => right.SelectSeq(s, (v) => !f(v)) },
	'Seq looks at the first only': { Seq: (s, set) => !s.fn.length || has(set, items(s)[0]) },
	'Head gives the last': { Head: (s) => items(s).at(-1) },
	'record sets are pairs': { records: right['\\X'] },
	'a field is taken by its place': { record: (pairs) => fn(pairs.map(([k], i) => [k, pairs[pairs.length - 1 - i][1]])) },
	'CHOOSE takes any': { CHOOSE: (set) => set.set[0] },
	'CASE goes on to OTHER': { CASE: (arms, other) => other() },
	'CASE takes the last arm': { CASE: (arms, other) => (arms.findLast(([c]) => c) ?? arms.at(-1))[1]() },
	'IF is the other way round': { IF: (c, a, b) => (c ? b() : a()) },
	'recursion stops one early': {
		recursive: (n, base, step) => (n <= 1 ? base : step(n, mistakes['recursion stops one early'].recursive(n - 1, base, step)))
	},
	'recursion forgets the argument': {
		recursive: (n, base, step) => (n <= 0 ? base : right.recursive(n, base, (_, sum) => step(n, sum)))
	},
	'recursion over a set leaves one out': { fold: (set, start, step) => right.fold(make_set(set.set.slice(1)), start, step) },
	'strings compare by length': {
		'=': (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.length === b.length : same(a, b))
	},
	'tuples compare as sets': { '=': (a, b) => (a?.fn && b?.fn ? same(make_set(items(a)), make_set(items(b))) : same(a, b)) }
};

const words = ['a', 'b', 'ab', 'ba', 'c', ''];

/** An expression is { text, run }, where `run` takes the values of the bound names and the operators to use. */
function writer(next) {
	const below = (n) => Math.floor(next() * n),
		pick = (list) => list[below(list.length)];
	let names = 0;
	const constant = (v) => ({ text: print(v), run: () => v });
	const infix = (op, a, b) => ({ text: `(${a.text} ${op} ${b.text})`, run: (e, o) => o[op](a.run(e, o), b.run(e, o)) });
	const prefix = (op, a) => ({ text: `(${op} ${a.text})`, run: (e, o) => o[op](a.run(e, o)) });
	const call = (op, ...args) => ({
		text: `${op}(${args.map((a) => a.text).join(', ')})`,
		run: (e, o) => o[op](...args.map((a) => a.run(e, o)))
	});
	/** Gives `body` a new name, and `f` the function that the body is. */
	const bind = (body, make) => {
		const name = `v${names++}`,
			inside = body({ text: name, run: (e) => e[name] });
		return make(name, inside, (e, o) => (v) => inside.run({ ...e, [name]: v }, o));
	};
	const small = () => constant(below(5)),
		number = () => constant(below(15) - 7),
		word = () => constant(pick(words));
	/** Numbers and sets of numbers in which a bound name can occur. */
	const using = (v) =>
		pick([
			() => infix('+', v, number()),
			() => infix('*', v, constant(2 + below(2))),
			() => infix('-', number(), v),
			() => infix('%', v, constant(2 + below(2))),
			() => infix('\\div', v, constant(2 + below(2)))
		])();
	const about = (v) =>
		pick([
			() => infix('<', v, number()),
			() => infix('>=', v, small()),
			() => infix('=', infix('%', v, constant(2)), constant(below(2))),
			() => infix('#', v, small())
		])();
	const set = (least = 0, most = 4) =>
		constant(make_set(Array.from({ length: least + below(most - least + 1) }, () => below(12) - 4)));
	const filled = () => {
		const from = below(6) - 3,
			width = 2 + below(3);
		return infix('..', constant(from), constant(from + width));
	};
	const sequence = (least = 0) => constant(list(Array.from({ length: least + below(4) }, () => below(9) - 3)));
	const filter = (from) =>
		bind(about, (v, body, f) => ({
			text: `{${v} \\in ${from.text} : ${body.text}}`,
			run: (e, o) => o.filter(from.run(e, o), f(e, o))
		}));
	const image = (from) =>
		bind(
			(v) => pick([() => using(v), () => infix('*', v, v)])(),
			(v, body, f) => ({ text: `{${body.text} : ${v} \\in ${from.text}}`, run: (e, o) => o.map(from.run(e, o), f(e, o)) })
		);
	const table = (from) =>
		bind(using, (v, body, f) => ({
			text: `[${v} \\in ${from.text} |-> ${body.text}]`,
			run: (e, o) => o.function(from.run(e, o), f(e, o))
		}));
	const every = (op, from) =>
		bind(about, (v, body, f) => ({
			text: `(${op} ${v} \\in ${from.text} : ${body.text})`,
			run: (e, o) => o[op](from.run(e, o).set.map(f(e, o)))
		}));
	const at = (f, x) => ({ text: `${f.text}[${x.text}]`, run: (e, o) => o.apply(f.run(e, o), x.run(e, o)) });
	const either = (c, a, b) => ({
		text: `(IF ${c.text} THEN ${a.text} ELSE ${b.text})`,
		run: (e, o) =>
			o.IF(
				c.run(e, o),
				() => a.run(e, o),
				() => b.run(e, o)
			)
	});
	const record = () => {
		const a = using(number()),
			b = word();
		return {
			text: `[a |-> ${a.text}, b |-> ${b.text}]`,
			run: (e, o) =>
				o.record([
					['a', a.run(e, o)],
					['b', b.run(e, o)]
				])
		};
	};
	const field = (r, name) => ({ text: `${r.text}.${name}`, run: (e, o) => o.field(r.run(e, o), name) });
	const except = (f, x, body, bang = `[${x.text}]`) => {
		const inside = body({ text: '@', run: (e) => e['@'] });
		return {
			text: `[${f.text} EXCEPT !${bang} = ${inside.text}]`,
			run: (e, o) => o.EXCEPT(f.run(e, o), x.run(e, o), (v) => inside.run({ ...e, '@': v }, o))
		};
	};
	/** True about as often as false. */
	const truth = () => {
		const t = about(using(number()));
		return below(2) ? t : prefix('~', t);
	};
	return {
		below,
		pick,
		constant,
		infix,
		prefix,
		call,
		bind,
		small,
		number,
		word,
		using,
		about,
		set,
		filled,
		sequence,
		filter,
		image,
		table,
		every,
		at,
		either,
		record,
		field,
		except,
		truth
	};
}

/** The kinds of model. Each gives one of its operators in a random place. `extra` holds definitions that it needs. */
const kinds = {
	'whole numbers': (w) =>
		w.pick([
			() => w.infix('%', w.using(w.number()), w.constant(2 + w.below(4))),
			() => w.infix('\\div', w.using(w.number()), w.constant(2 + w.below(4))),
			() => w.infix('-', w.number(), w.using(w.number())),
			() => w.infix('^', w.number(), w.small()),
			() => w.infix('..', w.number(), w.number()),
			() => w.infix('*', w.using(w.number()), w.using(w.number()))
		])(),
	comparisons: (w) => {
		const a = w.number(),
			b = w.next_to(a);
		return w.pick([
			() => w.infix(w.pick(['<', '<=', '>', '>=']), a, b),
			() => w.infix(w.pick(['<', '>=']), a, a),
			() => w.infix(w.pick(['=', '#']), a, b)
		])();
	},
	logic: (w) =>
		w.pick([
			() => w.infix(w.pick(['=>', '<=>', '\\/', '/\\']), w.truth(), w.truth()),
			() => w.infix(w.pick(['=>', '<=>', '\\/']), w.truth(), w.truth()),
			() => w.prefix('~', w.truth()),
			() => w.either(w.truth(), w.number(), w.number())
		])(),
	quantifiers: (w) => w.every(w.pick(['\\A', '\\E']), w.pick([() => w.filled(), () => w.set()])()),
	sets: (w) =>
		w.pick([
			() => w.infix(w.pick(['\\cup', '\\cap', '\\']), w.filled(), w.filled()),
			() => w.infix(w.pick(['\\cup', '\\cap', '\\']), w.filled(), w.filled()),
			() => w.filter(w.filled()),
			() => w.image(w.filled()),
			() => w.infix(w.pick(['\\in', '\\notin']), w.small(), w.filled()),
			() => {
				const s = w.set(1);
				return w.infix('\\subseteq', w.pick([s, w.set()]), s);
			}
		])(),
	'sets of sets': (w) =>
		w.pick([
			() => w.prefix('SUBSET', w.set(0, 3)),
			() => w.call('Cardinality', w.image(w.infix('..', w.constant(-2), w.constant(1 + w.below(2))))),
			() => w.prefix('UNION', w.sets()),
			() => w.infix('\\X', w.set(1, 2), w.set(1, 2)),
			() => w.call('Cardinality', w.prefix('SUBSET', w.filled()))
		])(),
	functions: (w) => {
		const f = w.table(w.infix('..', w.constant(0), w.constant(3))),
			x = w.constant(w.below(4));
		return w.pick([
			() => f,
			() => w.prefix('DOMAIN', w.pick([f, w.sequence(1)])),
			() => w.except(f, x, (v) => w.infix('+', v, w.constant(1 + w.below(5)))),
			() => w.except(f, w.constant(4 + w.below(2)), () => w.number()),
			() => w.at(f, x),
			() => w.infix('@@', w.single(w.small()), f),
			() => w.infix('@@', f, w.single(w.small())),
			() => w.functions()
		])();
	},
	sequences: (w) => {
		const s = w.sequence(1),
			t = w.sequence(1);
		return w.pick([
			() => w.call('Len', w.infix('\\o', s, t)),
			() => w.call('Head', s),
			() => w.call('Tail', s),
			() => w.call('Append', s, w.number()),
			() => w.infix('\\o', s, t),
			() => w.call('SubSeq', w.infix('\\o', s, w.constant(list([1, 2]))), w.constant(1 + w.below(2)), w.constant(1 + w.below(3))),
			() => w.select(s),
			() => w.sequence_of(s)
		])();
	},
	'tuples and strings': (w) => {
		const [a, b, c] = [w.word(), w.word(), w.small()];
		return w.pick([
			() => w.infix(w.pick(['=', '#']), a, b),
			() => w.infix(w.pick(['=', '#']), w.tuple(a, c), w.tuple(b, c)),
			() => w.infix('=', w.tuple(a, b), w.tuple(b, a)),
			() => w.at(w.tuple(a, w.tuple(b, c)), w.constant(1 + w.below(2))),
			() => w.tuple(b, w.using(c), a),
			() => w.infix('\\in', a, w.constant(make_set(words.slice(0, 3))))
		])();
	},
	records: (w) => {
		const r = w.record();
		return w.pick([
			() => r,
			() => w.field(r, w.pick(['a', 'b'])),
			() => w.except(r, w.constant('a'), (v) => w.infix('+', v, w.constant(1 + w.below(5))), '.a'),
			() => w.prefix('DOMAIN', r),
			() => w.records(),
			() => w.infix('=', r, w.record())
		])();
	},
	'choosing one': (w) => w.choose(),
	cases: (w) => w.cases(),
	'local names': (w) => w.pick([() => w.let(), () => w.operator()])(),
	recursion: (w) => w.pick([() => w.recursive(), () => w.over_set(), () => w.recursive_function()])()
};

/** What only some kinds need. `extra` collects definitions, which stand before the expressions. */
function writer_for(next, extra) {
	const w = writer(next),
		{ below, constant, infix, bind, using, about } = w;
	const definition = () => `F${extra.length + 1}_`,
		body = (v, sum) => infix(w.pick(['+', '-']), infix('*', sum, constant(w.pick([1, 2, -1]))), w.pick([v, using(v)]));
	return Object.assign(w, {
		next_to: (a) => constant(a.run() + below(3) - 1),
		sets: () => {
			const list = [w.set(1), w.set(1), w.set()];
			return { text: `{${list.map((s) => s.text).join(', ')}}`, run: (e, o) => make_set(list.map((s) => s.run(e, o))) };
		},
		single: (x) => {
			const v = w.number();
			return infix(':>', x, v);
		},
		functions: () => {
			const from = w.set(1, 2),
				to = w.set(1, 3);
			return { text: `[${from.text} -> ${to.text}]`, run: (e, o) => o['[->]'](from.run(e, o), to.run(e, o)) };
		},
		select: (s) =>
			bind(about, (v, inside, f) => ({
				text: `SelectSeq(${s.text}, LAMBDA ${v} : ${inside.text})`,
				run: (e, o) => o.SelectSeq(s.run(e, o), f(e, o))
			})),
		sequence_of: (s) => {
			const set = w.filled();
			return { text: `(${s.text} \\in Seq(${set.text}))`, run: (e, o) => o.Seq(s.run(e, o), set.run(e, o)) };
		},
		tuple: (...list_) => ({
			text: `<<${list_.map((a) => a.text).join(', ')}>>`,
			run: (e, o) => list(list_.map((a) => a.run(e, o)))
		}),
		records: () => {
			const a = w.set(1, 2),
				b = constant(make_set([w.pick(words), w.pick(words)]));
			return { text: `[a : ${a.text}, b : ${b.text}]`, run: (e, o) => o.records(a.run(e, o), b.run(e, o)) };
		},
		// Exactly one value fits, so it does not matter in which order an engine looks for it.
		choose: () => {
			const from = -below(4),
				to = 1 + below(5),
				one = from + 1 + below(to - from),
				all = infix('..', constant(from), constant(to));
			return w.pick([
				() =>
					bind(
						(v) => infix('=', infix('*', v, constant(3)), constant(one * 3)),
						(v, inside, f) => ({
							text: `(CHOOSE ${v} \\in ${all.text} : ${inside.text})`,
							run: (e, o) => o.CHOOSE(all.run(e, o), f(e, o))
						})
					),
				() => {
					const most = `v${below(1000)}_`,
						over = w.image(all);
					return {
						text: `(CHOOSE ${most} \\in ${over.text} : \\A w \\in ${over.text} : ${most} >= w)`,
						run: (e, o) => o.CHOOSE(over.run(e, o), (v) => o['\\A'](over.run(e, o).set.map((x) => o['>='](v, x))))
					};
				}
			])();
		},
		cases: () => {
			const v = using(w.number()),
				at = v.run({}, right),
				arm = [infix('<', v, constant(at + below(3) - 1)), infix('=', infix('%', v, constant(2)), constant(0))],
				values = [w.word(), w.word(), w.word()];
			// Where two arms are true, TLA+ does not say which one counts. So the second is false whenever the first is true.
			const second = infix('/\\', w.prefix('~', arm[0]), arm[1]);
			return {
				text: `(CASE ${arm[0].text} -> ${values[0].text} [] ${second.text} -> ${values[1].text} [] OTHER -> ${values[2].text})`,
				run: (e, o) =>
					o.CASE(
						[
							[arm[0].run(e, o), () => values[0].run(e, o)],
							[second.run(e, o), () => values[1].run(e, o)]
						],
						() => values[2].run(e, o)
					)
			};
		},
		let: () => {
			const v = using(w.number());
			return bind(
				(n) => infix(w.pick(['+', '-']), infix('*', n, n), using(n)),
				(n, inside, f) => ({ text: `(LET ${n} == ${v.text} IN ${inside.text})`, run: (e, o) => o.LET(v.run(e, o), f(e, o)) })
			);
		},
		operator: () => {
			const a = using(w.number());
			return bind(using, (n, inside, f) => ({
				text: `(LET G(${n}) == ${inside.text} IN G(G(${a.text})))`,
				run: (e, o) => f(e, o)(f(e, o)(a.run(e, o)))
			}));
		},
		recursive: () => {
			const name = definition(),
				base = w.number(),
				step = body({ text: 'n', run: (e) => e.n }, { text: `${name}(n - 1)`, run: (e) => e.sum });
			extra.push(`RECURSIVE ${name}(_)\n${name}(n) == IF n <= 0 THEN ${base.text} ELSE ${step.text}`);
			const n = constant(1 + below(4));
			return {
				text: `${name}(${n.text})`,
				run: (e, o) => o.recursive(n.run(e, o), base.run(e, o), (n, sum) => step.run({ n, sum }, o))
			};
		},
		recursive_function: () => {
			const name = definition(),
				base = w.number(),
				step = body({ text: 'n', run: (e) => e.n }, { text: `${name}[n - 1]`, run: (e) => e.sum });
			extra.push(`${name}[n \\in 0..5] == IF n <= 0 THEN ${base.text} ELSE ${step.text}`);
			const n = constant(1 + below(4));
			return {
				text: `${name}[${n.text}]`,
				run: (e, o) => o.recursive(n.run(e, o), base.run(e, o), (n, sum) => step.run({ n, sum }, o))
			};
		},
		// The order in which the elements are taken must not matter, so this only adds.
		over_set: () => {
			const name = definition(),
				step = using({ text: 'v', run: (e) => e.v }),
				set = w.pick([w.filled(), w.set(1)]);
			extra.push(
				`RECURSIVE ${name}(_)\n${name}(S) == IF S = {} THEN 0 ELSE LET v == CHOOSE w \\in S : TRUE IN ${step.text} + ${name}(S \\ {v})`
			);
			return {
				text: `${name}(${set.text})`,
				run: (e, o) => o.fold(set.run(e, o), 0, (sum, v) => o['+'](sum, step.run({ v }, o)))
			};
		}
	});
}

/** A value of the same kind that is close to `v` and not the same. */
function close_to(v, { below, pick }) {
	if (typeof v === 'boolean') return !v;
	if (typeof v === 'number') return v + pick([-1, 1]);
	if (typeof v === 'string') return pick(words.filter((s) => s !== v));
	if (v.set) {
		if (!v.set.length) return null;
		const at = below(v.set.length),
			last = v.set.at(-1);
		return typeof last === 'number' && below(2) ? make_set([...v.set, last + 1]) : make_set(v.set.filter((_, i) => i !== at));
	}
	if (!v.fn.length) return null;
	const at = below(v.fn.length),
		other = close_to(v.fn[at][1], { below, pick });
	return other === null ? null : fn(v.fn.map(([k, w], i) => [k, i === at ? other : w]));
}

const count = 8,
	names = Object.keys(kinds);

/** The model of a seed, for `next` as its source of numbers. Seeds go round the kinds, and every second one is a twin. */
export function statement(seed, next, name) {
	const place = seed - 2001,
		kind = names[Math.floor(place / 2) % names.length],
		twin = place % 2 === 1,
		extra = [],
		checks = [];
	const w = writer_for(next, extra);
	while (checks.length < count) {
		const before = extra.length,
			{ text, run } = kinds[kind](w),
			value = run({}, right);
		// The same expression twice adds nothing.
		if (checks.some((c) => c.text === text) || (typeof value === 'object' && key(value).length > 400)) {
			extra.length = before;
			continue;
		}
		checks.push({ text, run, value, claim: value });
	}
	let wrong = null;
	if (twin)
		for (let i = w.below(count); wrong === null; i = (i + 1) % count) {
			const v = close_to(checks[i].value, w);
			if (v !== null) ((checks[i].claim = v), (wrong = i));
		}
	const assumed = w.below(3) === 0,
		line = 3 + extra.join('\n').split('\n').filter(Boolean).length,
		lines = checks.map(({ text, claim }) => `${text} = ${print(claim)}`);
	return {
		module: `EXTENDS Integers, Sequences, FiniteSets, TLC
${extra.map((d) => `${d}\n`).join('')}VARIABLE x
${assumed ? lines.map((l) => `ASSUME ${l}`).join('\n') : `Right ==\n${lines.map((l, i) => `  /\\ x = ${i + 1} => ${l}`).join('\n')}`}
Init == x = 1
Next == x < ${count} /\\ x' = x + 1
`,
		config: `INIT Init\nNEXT Next\n${assumed ? '' : 'INVARIANT Right\n'}CHECK_DEADLOCK FALSE\n`,
		kind,
		twin,
		checks,
		assumed,
		first_line: line + 1,
		name
	};
}

/** What an engine answers whose operators are right, or wrong as `wrong` says. */
export function answer({ checks, assumed, first_line, name }, wrong) {
	const operators = wrong ? { ...right, ...mistakes[wrong] } : right;
	let failed;
	try {
		failed = checks.findIndex(({ run, claim }) => !operators['='](run({}, operators), claim));
	} catch (e) {
		return { end: 'error', kind: 'evaluation', message: e.message };
	}
	if (failed < 0) return { end: 'done', verdict: 'holds', distinct: count };
	return {
		end: 'done',
		...(assumed
			? { verdict: 'assumption', name: `${name} line ${first_line + failed}` }
			: { verdict: 'invariant', name: 'Right', length: failed + 1 })
	};
}
