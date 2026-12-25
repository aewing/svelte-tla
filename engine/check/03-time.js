// What a spec says about steps and about whole runs (DESIGN 8.2). engine/temporal.blood decides the latter. Here is what it
// needs to know: which conditions there are, which of them hold in a state, and which open calls get an answer at some time.

const is_temporal = (x, name = undefined) =>
	$isObject(x) && typeof x.temporal === 'string' && (name === undefined || x.temporal === name);
/** The conditions, the properties of runs, and what is fair. */
function note_temporal(parts, props) {
	const time = { __proto__: null, conditions: [], properties: [], timers: false, fair: { __proto__: null } };
	const condition = (f, name) => {
		if (!$isCallable(f)) $typeError(`the condition in ${name} is not a function`);
		$push(time.conditions, { __proto__: null, name, f });
		return time.conditions.length - 1;
	};
	for (const name in parts.temporal) {
		const x = parts.temporal[name];
		if (!is_temporal(x)) $typeError(`${name} is not made with always, eventually or leadsTo`);
		if (search.rules[name] !== undefined) $typeError(`there are two rules called ${name}`);
		const [p, q] = x.of,
			takes = x.temporal === 'leadsTo' ? 2 : 1;
		if (x.of.length !== takes) $typeError(`${x.temporal} in ${name} takes ${takes === 1 ? 'one condition' : 'two conditions'}`);
		if (is_temporal(p) && p.of.length !== (p.temporal === 'leadsTo' ? 2 : 1))
			$typeError(`${p.temporal} in ${name} takes one condition`);
		const add = (leads, from, to) => $push(time.properties, { name, leads, from, to: condition(to, name) });
		if (is_temporal(x, 'leadsTo')) add(true, condition(p, name), q);
		else if (is_temporal(p, 'leadsTo') || is_temporal(p?.of?.[0]) || is_temporal(p, x.temporal))
			$refuse(`spec: ${x.temporal} of ${p.temporal}${is_temporal(p.of[0]) ? ` of ${p.of[0].temporal}` : ''}`);
		else if (is_temporal(x, 'eventually')) {
			if (is_temporal(p)) add(false, -1, p.of[0]);
			else add(true, -1, p);
		} else if (is_temporal(p))
			add(
				true,
				condition(() => true, name),
				p.of[0]
			);
		else {
			if (!$isCallable(p)) $typeError(`the condition in ${name} is not a function`);
			search.rules[name] = p;
		}
	}
	const all = parts.fairness ?? [];
	if (!$isArray(all)) $typeError('fairness is not a list');
	for (let i = 0; i < all.length; i++) {
		const { fairness, names } = $isObject(all[i]) ? all[i] : {};
		if (fairness !== 'weak') $typeError('fairness has something that is not made with weak');
		for (let k = 0; k < names.length; k++) {
			if (names[k] === 'timers') time.timers = true;
			else if (is_declared(props?.[names[k]], 'settles')) {
				const { ok = [], error = [] } = props[names[k]].values;
				if (ok.length + error.length === 0) $typeError(`${fairness}: no answer is declared that ${names[k]} can get`);
				time.fair[names[k]] = true;
			} else $typeError(`${fairness}: ${names[k]} is neither a prop that settles nor 'timers'`);
		}
	}
	search.time = time;
	search.step_rules = { __proto__: null };
	for (const name in parts.steps) {
		if (!$isCallable(parts.steps[name])) $typeError(`the rule ${name} for steps is not a function`);
		search.step_rules[name] = parts.steps[name];
	}
}
/** All that the spec asks for, as the report names it. */
function names_of_rules() {
	const all = $ownKeys(search.rules),
		more = [$ownKeys(search.step_rules), $ownKeys(search.parts.temporal ?? {})];
	for (let i = 0; i < more.length; i++)
		for (let k = 0; k < more[i].length; k++) if (!has(all, more[i][k])) $push(all, more[i][k]);
	return all;
}
const told_properties = () =>
	// A spec that was turned down has nothing to tell.
	search?.time?.properties === undefined
		? '{}'
		: to_json({
				properties: search.time.properties,
				steps: $ownKeys(search.step_rules).length > 0,
				rules: $ownKeys(search.rules).length,
				conditions: search.time.conditions.length,
				assumed: always_assumed(),
				names: names_of_rules()
			});

/** A rule that reads a variable that is not there could hold whatever happens. */
const only_known = (all, called, why) =>
	new Proxy(all, {
		get(o, name) {
			if (typeof name === 'string' && name !== 'toJSON' && !(name in o)) $refuse(`${called}.${name}: ${why}`);
			return o[name];
		}
	});
const known_state = (state) => only_known(state, 'state', 'the component has no such variable'),
	known_ghost = (ghost) => ($isObject(ghost) ? only_known(ghost, 'ghost', 'the ghost of the spec has no such variable') : ghost);
/** What the variables, the ghost and `gone` are for a rule, and whether it is about a component that is there. */
function about_now() {
	const state = {},
		read_state = { __proto__: null, looked: false, asked: false };
	for (const name in search.reads) {
		const read = search.reads[name];
		const about = {
			__proto__: null,
			enumerable: true,
			get: () => {
				read_state.looked = true;
				return read();
			}
		};
		$defineChecked(state, name, $toDescriptor(about));
	}
	read_state.about = {
		ghost: known_ghost(search.ghost),
		state: known_state(state),
		get gone() {
			read_state.asked = true;
			return search.gone;
		},
		get view() {
			return $refuse('spec: view');
		}
	};
	return read_state;
}
/** Whether a rule holds: false, true, or undefined if it reads variables of a component that is gone and does not ask for that. */
function rule_holds(now, f, name) {
	now.looked = now.asked = false;
	let v;
	try {
		v = f(now.about);
	} catch (e) {
		if (!search.gone || !now.looked || now.asked) throw e;
		return undefined;
	}
	if (search.gone && now.looked && !now.asked) return undefined;
	if (v !== true && v !== false) $typeError(`${name} gives ${$isObject(v) ? 'an object' : v}, not true or false`);
	return v;
}
/**
 * For each open call, and then for each timer that is fair, which of all these it was at the last state, and whether it is fair. The
 * frame at which the browser looks what is under the mouse always comes: a page with a mouse on it is shown.
 */
function calls_since() {
	const kept = [],
		fair = [];
	const note = (x, is_fair) => {
		$push(kept, x.was ?? -1);
		$push(fair, is_fair);
		x.was = kept.length - 1;
	};
	if (search.time !== null && search.time.properties.length > 0) {
		for (let i = 0; i < search.open.length; i++) note(search.open[i], search.time.fair[search.open[i].name] === true);
		const looks = page.hand.looks && page.hand.sure && page.frame_set !== false;
		for (let i = 0; i < timers.length; i++)
			if (search.time.timers || (looks && timers[i].id === page.frame_timer)) note(timers[i], true);
			else timers[i].was = undefined;
	}
	return { __proto__: null, kept, fair };
}

/** A value as text, for a rule that compares two states. What cannot be written down is only refused if a rule reads it. */
function written(v, inside = []) {
	const no = (what) => ({ no: what });
	if (v === undefined) return {};
	if (v === null || typeof v === 'boolean' || typeof v === 'string') return { is: v };
	if (typeof v === 'number')
		return v !== v || v === Infinity || v === -Infinity || (v === 0 && 1 / v < 0)
			? { number: v === 0 ? '-0' : `${v}` }
			: { is: v };
	if (typeof v === 'bigint') return { bigint: `${v}` };
	if (typeof v === 'symbol') return no('a symbol');
	if ($isCallable(v)) return no('a function');
	if (has(inside, v)) return no('an object that is inside itself');
	const around = $listOf(inside);
	$push(around, v);
	const all = (list) => {
		const out = [];
		for (let i = 0; i < list.length; i++) $push(out, written(list[i], around));
		return out;
	};
	if ($isArray(v)) return { list: all(v) };
	const proto = $getProto(v);
	if (proto !== null && proto !== $$ObjectPrototype) return no('an object with a class');
	const keys = $ownKeys(v),
		names = [],
		values = [];
	for (let i = 0; i < keys.length; i++) {
		if (typeof keys[i] === 'symbol') return no('an object with symbols');
		$push(names, keys[i]);
		$push(values, v[keys[i]]);
	}
	return { names, values: all(values) };
}
/** The value again. The same text gives the same object, so that === says whether two of them have the same in them. */
function read_back(x, name, known) {
	if (x.no !== undefined) $refuse(`steps: ${name} holds ${x.no}`);
	if (x.is !== undefined) return x.is;
	if (x.number !== undefined) return x.number === '-0' ? -0 : +x.number;
	if (x.bigint !== undefined) return BigInt(x.bigint);
	if (x.list === undefined && x.names === undefined) return undefined;
	const text = to_json(x);
	if (known[text] !== undefined) return known[text];
	const o = x.list === undefined ? {} : [];
	if (x.list !== undefined) for (let i = 0; i < x.list.length; i++) $push(o, read_back(x.list[i], name, known));
	else for (let i = 0; i < x.names.length; i++) $define(o, x.names[i], read_back(x.values[i], name, known), 7);
	return (known[text] = o);
}
/** What rules for steps can read of the state that the memory is in: the variables that some of them asked for. */
function write_state(names) {
	const state = { __proto__: null };
	for (let i = 0; i < names.length; i++) state[names[i]] = written(search.reads[names[i]]());
	return to_json({ ghost: written(search.ghost), state, gone: search.gone });
}
/** Judges a step by what was before it, on a copy that nobody goes on with. Gives a variable that was not written down yet. */
function judge_step(before, names) {
	const after = write_state(names),
		broken = [];
	let missing = null;
	// Each rule gets copies of its own, because one can change what the next one reads.
	let known;
	const now = { __proto__: null, looked: false, asked: false };
	const side = (text) => {
		const x = $parseJson(text),
			state = {};
		for (const name in search.reads) {
			const about = {
				__proto__: null,
				enumerable: true,
				get: () => {
					now.looked = true;
					if (has(names, name)) return read_back(x.state[name], name, known);
					missing = name;
					throw null;
				}
			};
			$defineChecked(state, name, $toDescriptor(about));
		}
		return {
			ghost: known_ghost(read_back(x.ghost, 'the ghost', known)),
			state: known_state(state),
			get gone() {
				now.asked = true;
				return x.gone;
			}
		};
	};
	for (const name in search.step_rules) {
		known = { __proto__: null };
		const a = side(before),
			b = side(after);
		now.looked = now.asked = false;
		let v;
		try {
			v = search.step_rules[name](a, b);
		} catch (e) {
			if (missing !== null) break;
			if (!search.gone || !now.looked || now.asked) throw e;
			continue;
		}
		// A rule that catches everything has not seen what it asked for either.
		if (missing !== null) break;
		if (search.gone && now.looked && !now.asked) continue;
		if (v !== true && v !== false)
			$typeError(`the rule ${name} for steps gives ${$isObject(v) ? 'an object' : v}, not true or false`);
		if (!v) $push(broken, name);
	}
	// A step that changes nothing of what the rules read may always happen.
	if (before === after) $setLength(broken, 0);
	return to_json({ broken, missing: missing ?? '' });
}
