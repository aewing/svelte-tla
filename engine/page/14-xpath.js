// XPath 1.0: document.evaluate and what belongs to it. Where the standard leaves something open, the answer is Chrome's.

// A value is a boolean, a number, a text or a set { nodes, sorted }. A set that is not sorted is in the order in which its nodes were
// found, and pages can see that.

const xpath_set = (nodes, sorted = true) => ({ __proto__: null, nodes, sorted });
const is_xpath_set = (x) => $isObject(x);
const bad_xpath = (p) => dom_error('SyntaxError', `The string '${p.s}' is not a valid XPath expression.`);
const wrong_xpath_type = () => dom_error('SyntaxError', 'Type conversion failed while evaluating the expression.');
const xpath_space = (c) => c === 32 || c === 9 || c === 10 || c === 13;
const xpath_axes = set_of(
	'ancestor ancestor-or-self attribute child descendant descendant-or-self following following-sibling namespace parent preceding preceding-sibling self'
);
/** The functions, with the least and the greatest number of arguments. */
const xpath_functions = {
	__proto__: null,
	boolean: [1, 1],
	ceiling: [1, 1],
	concat: [2, 1 / 0],
	contains: [2, 2],
	count: [1, 1],
	false: [0, 0],
	floor: [1, 1],
	id: [1, 1],
	lang: [1, 1],
	last: [0, 0],
	'local-name': [0, 1],
	name: [0, 1],
	'namespace-uri': [0, 1],
	'normalize-space': [0, 1],
	not: [1, 1],
	number: [0, 1],
	position: [0, 0],
	round: [1, 1],
	'starts-with': [2, 2],
	string: [0, 1],
	'string-length': [0, 1],
	substring: [2, 3],
	'substring-after': [2, 2],
	'substring-before': [2, 2],
	sum: [1, 1],
	translate: [3, 3],
	true: [0, 0]
};

// Reading. A token is { kind, text } with the kinds 'end', 'number', 'text', 'name' (with `prefix`), 'variable' and the signs themselves.
// Names that are operators where one can stand have the kind 'operator'.

/** After these, or at the start, `*`, `and`, `or`, `div` and `mod` are names. */
const before_names = set_of('@ :: ( [ , / // | + - = != < <= > >= operator');
function next_xpath_token(p) {
	const { s } = p,
		last = p.token?.kind;
	let at = p.at;
	while (at < s.length && xpath_space($charCode(s, at))) at++;
	const token = { __proto__: null, kind: 'end', text: '', prefix: undefined },
		from = at,
		operator = last !== undefined && before_names[last] !== true;
	p.token = token;
	if (at === s.length) {
		p.at = at;
		return token;
	}
	const c = $char($charCode(s, at)),
		two = $sub(s, at, at + 2);
	const is_digit = (i) => i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57;
	const read_name = () => {
		const start = at;
		if (at < s.length && $charCode(s, at) !== 58 && name_start($charCode(s, at)))
			while (at < s.length && $charCode(s, at) !== 58 && name_part($charCode(s, at))) at++;
		if (at === start) bad_xpath(p);
		return $sub(s, start, at);
	};
	if (c === '"' || c === "'") {
		const end = $indexOf(s, c, at + 1);
		if (end < 0) bad_xpath(p);
		token.kind = 'text';
		token.text = $sub(s, at + 1, end);
		at = end + 1;
	} else if (is_digit(at) || (c === '.' && is_digit(at + 1))) {
		while (is_digit(at)) at++;
		if (at < s.length && $charCode(s, at) === 46) {
			at++;
			while (is_digit(at)) at++;
		}
		token.kind = 'number';
		token.text = $sub(s, from, at);
	} else if (two === '//' || two === '::' || two === '..' || two === '!=' || two === '<=' || two === '>=') {
		token.kind = two;
		at += 2;
	} else if (c === '*') {
		token.kind = operator ? 'operator' : 'name';
		token.text = '*';
		at++;
	} else if ($indexOf('()[]@,/|+-=<>.', c, 0) >= 0) {
		token.kind = c;
		at++;
	} else if (c === '$') {
		at++;
		token.kind = 'variable';
		token.text = read_name();
		if (at < s.length && $charCode(s, at) === 58 && $sub(s, at, at + 2) !== '::') bad_xpath(p);
	} else {
		token.kind = 'name';
		token.text = read_name();
		if (operator) {
			if (token.text !== 'and' && token.text !== 'or' && token.text !== 'div' && token.text !== 'mod') bad_xpath(p);
			token.kind = 'operator';
		} else if (at < s.length && $charCode(s, at) === 58 && $sub(s, at, at + 2) !== '::') {
			at++;
			token.prefix = token.text;
			if (at < s.length && $charCode(s, at) === 42) {
				token.text = '*';
				at++;
			} else token.text = read_name();
		}
	}
	p.at = at;
	return token;
}
const took_sign = (p, kind) => {
	if (p.token.kind !== kind) return false;
	next_xpath_token(p);
	return true;
};
const need_sign = (p, kind) => {
	if (!took_sign(p, kind)) bad_xpath(p);
};
/** What comes next in the text after the token, without reading it. */
const sign_after = (p) => {
	let at = p.at;
	while (at < p.s.length && xpath_space($charCode(p.s, at))) at++;
	return $sub(p.s, at, at + 2);
};
/** Operators by how tightly they bind. */
const xpath_levels = [set_of('or'), set_of('and'), set_of('= !='), set_of('< <= > >='), set_of('+ -'), set_of('* div mod')];
function read_xpath(p, level = 0) {
	if (level === 6) {
		if (took_sign(p, '-')) return { __proto__: null, op: 'minus', a: read_xpath(p, 6) };
		let a = read_xpath_path(p);
		while (took_sign(p, '|')) a = { __proto__: null, op: 'union', a, b: read_xpath_path(p) };
		return a;
	}
	let a = read_xpath(p, level + 1);
	for (;;) {
		const op = p.token.kind === 'operator' ? p.token.text : p.token.kind;
		if (xpath_levels[level][op] !== true) return a;
		next_xpath_token(p);
		a = { __proto__: null, op, a, b: read_xpath(p, level + 1) };
	}
}
const node_kinds = set_of('comment node processing-instruction text');
function read_xpath_path(p) {
	const t = p.token,
		path = { __proto__: null, op: 'path', from: undefined, whole: false, steps: [] };
	if (t.kind === 'text' || t.kind === 'number' || t.kind === 'variable' || t.kind === '(' || is_xpath_call(p)) {
		let a;
		if (t.kind === '(') {
			next_xpath_token(p);
			a = read_xpath(p);
			need_sign(p, ')');
		} else if (t.kind === 'name') a = read_xpath_call(p);
		else {
			a = { __proto__: null, op: 'value', value: t.kind === 'number' ? $toNumber(t.text) : t.kind === 'text' ? t.text : '' };
			next_xpath_token(p);
		}
		const tests = read_predicates(p);
		if (tests.length > 0) a = { __proto__: null, op: 'filter', a, tests };
		if (p.token.kind !== '/' && p.token.kind !== '//') return a;
		path.from = a;
	} else if (t.kind === '/') {
		next_xpath_token(p);
		path.whole = true;
		if (!starts_step(p)) return path;
		$push(path.steps, read_xpath_step(p));
	} else if (t.kind === '//') path.whole = true;
	else $push(path.steps, read_xpath_step(p));
	for (;;) {
		if (took_sign(p, '//')) $push(path.steps, xpath_step('descendant-or-self', { __proto__: null, kind: 'node' }, []));
		else if (!took_sign(p, '/')) return path;
		$push(path.steps, read_xpath_step(p));
	}
}
const is_xpath_call = (p) =>
	p.token.kind === 'name' &&
	starts_with(sign_after(p), '(') &&
	!(p.token.prefix === undefined && node_kinds[p.token.text] === true);
function read_xpath_call(p) {
	const { text: name, prefix } = p.token,
		list = [],
		counts = xpath_functions[name];
	if (prefix !== undefined || counts === undefined) bad_xpath(p);
	next_xpath_token(p);
	next_xpath_token(p);
	if (!took_sign(p, ')')) {
		do $push(list, read_xpath(p));
		while (took_sign(p, ','));
		need_sign(p, ')');
	}
	if (list.length < counts[0] || list.length > counts[1]) bad_xpath(p);
	return { __proto__: null, op: 'call', name, list };
}
const starts_step = (p) => {
	const { kind } = p.token;
	return kind === 'name' || kind === '@' || kind === '.' || kind === '..';
};
const xpath_step = (axis, test, tests) => ({ __proto__: null, axis, test, tests });
function read_predicates(p) {
	const out = [];
	while (took_sign(p, '[')) {
		$push(out, read_xpath(p));
		need_sign(p, ']');
	}
	return out;
}
function read_xpath_step(p) {
	if (took_sign(p, '.')) return xpath_step('self', { __proto__: null, kind: 'node' }, []);
	if (took_sign(p, '..')) return xpath_step('parent', { __proto__: null, kind: 'node' }, []);
	let axis = 'child';
	if (took_sign(p, '@')) axis = 'attribute';
	else if (p.token.kind === 'name' && sign_after(p) === '::') {
		axis = p.token.text;
		if (p.token.prefix !== undefined || xpath_axes[axis] !== true) bad_xpath(p);
		next_xpath_token(p);
		next_xpath_token(p);
	}
	const t = p.token;
	if (t.kind !== 'name') bad_xpath(p);
	let test;
	if (starts_with(sign_after(p), '(')) {
		if (t.prefix !== undefined || node_kinds[t.text] !== true) bad_xpath(p);
		next_xpath_token(p);
		next_xpath_token(p);
		test = { __proto__: null, kind: t.text, target: undefined };
		if (t.text === 'processing-instruction' && p.token.kind === 'text') {
			test.target = p.token.text;
			next_xpath_token(p);
		}
		need_sign(p, ')');
	} else {
		let ns = null;
		if (t.prefix !== undefined) {
			ns = p.resolve(t.prefix);
			if (ns === null || ns === undefined) dom_error('NamespaceError', `The string '${p.s}' contains unresolvable namespaces.`);
		}
		test = { __proto__: null, kind: 'name', ns, name: t.text };
		next_xpath_token(p);
	}
	return xpath_step(axis, test, read_predicates(p));
}
/** The names of a resolver, which is a function, or an object with a method. What it throws is reported, and names nothing. */
const names_of_resolver = (resolver) => (prefix) => {
	if (resolver === null || resolver === undefined) return null;
	if (!$isCallable(resolver) && !$isCallable(resolver.lookupNamespaceURI)) return null;
	try {
		return text_or_null(call_method(resolver, 'lookupNamespaceURI', undefined, [prefix]));
	} catch (e) {
		report_error(e);
		return null;
	}
};
function parse_xpath(s, resolver) {
	const p = { __proto__: null, s, at: 0, token: undefined, resolve: names_of_resolver(resolver) };
	next_xpath_token(p);
	const e = read_xpath(p);
	if (p.token.kind !== 'end') bad_xpath(p);
	return e;
}

// Evaluating

const xpath_root = (n) => {
	let x = n.$node === 2 ? n.$owner : n;
	if (x === null) return n;
	while (x.$parent !== null) x = x.$parent;
	return x;
};
/** The text of a node, as XPath sees it. */
function xpath_text(n) {
	if (n.$node === 2) return n.$value;
	if (is_data(n)) return n.$data;
	const parts = [];
	for (let x = following(n, n); x !== null; x = following(x, n)) if (is_text(x)) $push(parts, x.$data);
	return joined(parts, '');
}
/** Puts nodes in the order of the document. */
function sort_nodes(set) {
	if (set.sorted) return set;
	set.sorted = true;
	if (set.nodes.length < 2) return set;
	for (let i = 0; i < set.nodes.length; i++) set.nodes[i].$marked = true;
	const out = [],
		root = xpath_root(set.nodes[0]);
	const take = (n) => {
		if (n.$marked !== true) return;
		n.$marked = undefined;
		$push(out, n);
	};
	for (let x = root; x !== null; x = following(x, root)) {
		take(x);
		if (x.$node === 1) for (let i = 0; i < x.$attrs.length; i++) take(x.$attrs[i]);
	}
	set.nodes = out;
	return set;
}
/** The nodes along an axis, the nearest first. */
function along_axis(axis, n) {
	const out = [],
		add = (x) => $push(out, x),
		from = n.$node === 2 ? n.$owner : n;
	switch (axis) {
		case 'child':
			if (from === n) for (let x = n.$first ?? null; x !== null; x = x.$after) add(x);
			break;
		case 'self':
			add(n);
			break;
		case 'descendant-or-self':
			add(n);
		// falls through
		case 'descendant':
			if (from === n) for (let x = following(n, n); x !== null; x = following(x, n)) add(x);
			break;
		case 'attribute':
			if (n.$node === 1) for (let i = 0; i < n.$attrs.length; i++) if (n.$attrs[i].$ns !== XMLNS) add(n.$attrs[i]);
			break;
		case 'parent':
			if (from !== n) {
				if (from !== null) add(from);
			} else if (n.$parent !== null) add(n.$parent);
			break;
		case 'ancestor-or-self':
			add(n);
		// falls through
		case 'ancestor':
			for (let x = from !== n ? from : n.$parent; x !== null; x = x.$parent) add(x);
			break;
		case 'following-sibling':
			if (from === n) for (let x = n.$after; x !== null; x = x.$after) add(x);
			break;
		case 'preceding-sibling':
			if (from === n) for (let x = n.$before; x !== null; x = x.$before) add(x);
			break;
		case 'following':
			if (from !== null)
				for (let x = from !== n ? following(from, null) : not_below(n, null); x !== null; x = following(x, null)) add(x);
			break;
		case 'preceding':
			for (let x = from; x !== null; x = x.$parent)
				for (let y = x.$before; y !== null; y = y.$before) {
					let z = y;
					while (z.$last != null) z = z.$last;
					for (;;) {
						add(z);
						if (z === y) break;
						if (z.$before === null) z = z.$parent;
						else for (z = z.$before; z.$last != null;) z = z.$last;
					}
				}
			break;
		default:
	}
	return out;
}
const backward_axes = set_of('ancestor ancestor-or-self preceding preceding-sibling');
/** Whether a node is one that a step asks for. */
function passes_xpath(n, test, axis) {
	switch (test.kind) {
		case 'node':
			return true;
		case 'text':
			return is_text(n);
		case 'comment':
			return n.$node === 8;
		case 'processing-instruction':
			return n.$node === 7 && (test.target === undefined || n.$target_name === test.target);
		default:
	}
	const { ns, name } = test;
	if (axis === 'attribute') {
		if (name === '*') return ns === null || (n.$ns ?? '') === ns;
		const e = n.$owner;
		return (
			(n.$ns ?? '') === (ns ?? '') && n.$local === (ns === null && is_html(e) && e.$document.$html ? ascii_lower(name) : name)
		);
	}
	if (n.$node !== 1) return false;
	if (name === '*') return ns === null || (n.$ns ?? '') === ns;
	if (n.$document.$html) {
		if (n.$ns === HTML) return (ns === null || ns === HTML) && ascii_lower(n.$local) === ascii_lower(name);
		return ns !== null && n.$local === name && (n.$ns ?? '') === ns;
	}
	return n.$local === name && (n.$ns ?? '') === (ns ?? '');
}
/** Leaves the nodes for which all conditions hold. */
function filter_nodes(nodes, tests, at) {
	for (let i = 0; i < tests.length; i++) {
		const out = [];
		for (let j = 0; j < nodes.length; j++) {
			const v = run_xpath(tests[i], { __proto__: null, node: nodes[j], position: j + 1, size: nodes.length });
			if (typeof v === 'number' ? v === j + 1 : xpath_boolean(v)) $push(out, nodes[j]);
		}
		nodes = out;
	}
	return nodes;
}
/** Adds nodes that are not there yet. */
function unite(sets) {
	const out = [];
	for (let i = 0; i < sets.length; i++)
		for (let j = 0; j < sets[i].length; j++) {
			const n = sets[i][j];
			if (n.$marked === true) continue;
			n.$marked = true;
			$push(out, n);
		}
	for (let i = 0; i < out.length; i++) out[i].$marked = undefined;
	return out;
}
/** Whether no node of a set can be below another one: then steps down from them find every node once and in order. */
const steps_down = set_of('attribute child descendant descendant-or-self self');
function run_steps(set, steps) {
	let disjoint = set.nodes.length < 2;
	for (let i = 0; i < steps.length; i++) {
		const { axis, test, tests } = steps[i],
			parts = [];
		for (let j = 0; j < set.nodes.length; j++) {
			const all = along_axis(axis, set.nodes[j]),
				fit = [];
			for (let k = 0; k < all.length; k++) if (passes_xpath(all[k], test, axis)) $push(fit, all[k]);
			$push(parts, filter_nodes(fit, tests));
		}
		const alone = set.nodes.length < 2,
			sorted = set.sorted && backward_axes[axis] !== true && (alone || (disjoint && steps_down[axis] === true));
		set = xpath_set(alone ? (parts[0] ?? []) : unite(parts), sorted);
		disjoint = (disjoint && (axis === 'child' || axis === 'self' || axis === 'attribute')) || set.nodes.length < 2;
	}
	return set;
}
const first_text = (set) => (set.nodes.length === 0 ? '' : xpath_text(sort_nodes(set).nodes[0]));
/** Chrome writes numbers with six digits. */
function xpath_number_text(n) {
	if (n !== n) return 'NaN';
	if (n === 0) return '0';
	if (n === 1 / 0) return 'Infinity';
	if (n === -1 / 0) return '-Infinity';
	const s = $precision(n, 6);
	if ($indexOf(s, 'e', 0) >= 0 || $indexOf(s, '.', 0) < 0) return s;
	let end = s.length;
	while ($charCode(s, end - 1) === 48) end--;
	if ($charCode(s, end - 1) === 46) end--;
	return $sub(s, 0, end);
}
const xpath_string = (v) =>
	is_xpath_set(v)
		? first_text(v)
		: typeof v === 'number'
			? xpath_number_text(v)
			: typeof v === 'boolean'
				? v
					? 'true'
					: 'false'
				: v;
/** The number that a text says: digits with a point and a minus, and nothing else that numbers can have in programs. */
function text_number(s) {
	let a = 0,
		b = s.length;
	while (a < b && xpath_space($charCode(s, a))) a++;
	while (b > a && xpath_space($charCode(s, b - 1))) b--;
	s = $sub(s, a, b);
	let digits = 0,
		points = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c >= 48 && c <= 57) digits++;
		else if (c === 46) points++;
		else if (c !== 45 || i > 0) return 0 / 0;
	}
	return digits === 0 || points > 1 ? 0 / 0 : $toNumber(s);
}
const xpath_number = (v) => (typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : text_number(xpath_string(v)));
const xpath_boolean = (v) =>
	is_xpath_set(v) ? v.nodes.length > 0 : typeof v === 'number' ? v !== 0 && v === v : typeof v === 'boolean' ? v : v !== '';
const compare_numbers = (op, a, b) => (op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b);
function compare_values(op, a, b) {
	const equality = op === '=' || op === '!=';
	const one = (x, y) => {
		if (!equality) return compare_numbers(op, xpath_number(x), xpath_number(y));
		const same =
			typeof x === 'boolean' || typeof y === 'boolean'
				? xpath_boolean(x) === xpath_boolean(y)
				: typeof x === 'number' || typeof y === 'number'
					? xpath_number(x) === xpath_number(y)
					: x === y;
		return op === '=' ? same : !same;
	};
	const texts = (set) => {
		const out = [];
		for (let i = 0; i < set.nodes.length; i++) $push(out, xpath_text(set.nodes[i]));
		return out;
	};
	if (is_xpath_set(a) && is_xpath_set(b)) {
		const s = texts(a),
			t = texts(b);
		for (let i = 0; i < s.length; i++) for (let j = 0; j < t.length; j++) if (one(s[i], t[j])) return true;
		return false;
	}
	if (is_xpath_set(a)) {
		if (typeof b === 'boolean') return one(xpath_boolean(a), b);
		const s = texts(a);
		for (let i = 0; i < s.length; i++) if (one(s[i], b)) return true;
		return false;
	}
	if (is_xpath_set(b)) {
		if (typeof a === 'boolean') return one(a, xpath_boolean(b));
		const t = texts(b);
		for (let i = 0; i < t.length; i++) if (one(a, t[i])) return true;
		return false;
	}
	return one(a, b);
}
function run_xpath(e, at) {
	switch (e.op) {
		case 'value':
			return e.value;
		case 'minus':
			return -xpath_number(run_xpath(e.a, at));
		case 'or':
			return xpath_boolean(run_xpath(e.a, at)) || xpath_boolean(run_xpath(e.b, at));
		case 'and':
			return xpath_boolean(run_xpath(e.a, at)) && xpath_boolean(run_xpath(e.b, at));
		case 'union': {
			const a = run_xpath(e.a, at),
				b = run_xpath(e.b, at);
			if (!is_xpath_set(a) || !is_xpath_set(b)) wrong_xpath_type();
			return xpath_set(unite([a.nodes, b.nodes]), false);
		}
		case 'filter': {
			const a = run_xpath(e.a, at);
			if (!is_xpath_set(a)) wrong_xpath_type();
			return xpath_set(filter_nodes(sort_nodes(a).nodes, e.tests));
		}
		case 'path': {
			let from;
			if (e.from !== undefined) {
				from = run_xpath(e.from, at);
				if (!is_xpath_set(from)) wrong_xpath_type();
			} else from = xpath_set([e.whole ? xpath_root(at.node) : at.node]);
			return run_steps(from, e.steps);
		}
		case 'call':
			return call_xpath(e.name, e.list, at);
		default:
	}
	const a = run_xpath(e.a, at),
		b = run_xpath(e.b, at);
	if (e.op === '=' || e.op === '!=' || e.op === '<' || e.op === '<=' || e.op === '>' || e.op === '>=')
		return compare_values(e.op, a, b);
	const x = xpath_number(a),
		y = xpath_number(b);
	return e.op === '+' ? x + y : e.op === '-' ? x - y : e.op === '*' ? x * y : e.op === 'div' ? x / y : x % y;
}
const round_up = (x) => (x !== x || x === 1 / 0 || x === -1 / 0 ? x : x >= -0.5 && x < 0 ? -0 : $math_floor(x + 0.5));
/** A text without spaces at its ends and with single ones inside. */
function squeeze(s) {
	const out = [];
	let from = -1;
	for (let i = 0; i <= s.length; i++)
		if (i === s.length || xpath_space($charCode(s, i))) {
			if (from >= 0) $push(out, $sub(s, from, i));
			from = -1;
		} else if (from < 0) from = i;
	return out;
}
function call_xpath(name, list, at) {
	const value = (i) => run_xpath(list[i], at),
		string = (i) => xpath_string(value(i)),
		number = (i) => xpath_number(value(i)),
		// The node that a function is about: the first of its argument, or the one at hand.
		about = () => {
			if (list.length === 0) return at.node;
			const v = value(0);
			return is_xpath_set(v) && v.nodes.length > 0 ? sort_nodes(v).nodes[0] : null;
		};
	switch (name) {
		case 'last':
			return at.size;
		case 'position':
			return at.position;
		case 'true':
			return true;
		case 'false':
			return false;
		case 'not':
			return !xpath_boolean(value(0));
		case 'boolean':
			return xpath_boolean(value(0));
		case 'count': {
			const v = value(0);
			if (!is_xpath_set(v)) wrong_xpath_type();
			return v.nodes.length;
		}
		case 'sum': {
			const v = value(0);
			let sum = 0;
			if (is_xpath_set(v)) for (let i = 0; i < v.nodes.length; i++) sum += text_number(xpath_text(v.nodes[i]));
			return sum;
		}
		case 'id': {
			const v = value(0),
				parts = [],
				out = [];
			if (is_xpath_set(v)) for (let i = 0; i < v.nodes.length; i++) $push(parts, xpath_text(v.nodes[i]));
			else $push(parts, xpath_string(v));
			const ids = squeeze(joined(parts, ' ')),
				root = xpath_root(at.node),
				scope = root.$node === 9 || root.$mode !== undefined ? root : root.$document;
			for (let i = 0; i < ids.length; i++) {
				const e = by_id(scope, ids[i]);
				if (e !== null) $push(out, e);
			}
			return xpath_set(unite([out]), false);
		}
		case 'name': {
			const n = about();
			return n === null
				? ''
				: n.$node === 7
					? n.$target_name
					: n.$node === 1 || n.$node === 2
						? n.$prefix === null
							? n.$local
							: `${n.$prefix}:${n.$local}`
						: '';
		}
		case 'local-name': {
			const n = about();
			return n === null ? '' : n.$node === 7 ? n.$target_name : n.$node === 1 || n.$node === 2 ? n.$local : '';
		}
		case 'namespace-uri': {
			const n = about();
			return n === null || (n.$node !== 1 && n.$node !== 2) ? '' : (n.$ns ?? '');
		}
		case 'string':
			return list.length === 0 ? xpath_text(at.node) : string(0);
		case 'number':
			return list.length === 0 ? text_number(xpath_text(at.node)) : number(0);
		case 'string-length':
			return (list.length === 0 ? xpath_text(at.node) : string(0)).length;
		case 'normalize-space':
			return joined(squeeze(list.length === 0 ? xpath_text(at.node) : string(0)), ' ');
		case 'concat': {
			const out = [];
			for (let i = 0; i < list.length; i++) $push(out, string(i));
			return joined(out, '');
		}
		case 'contains':
			return $indexOf(string(0), string(1), 0) >= 0;
		case 'starts-with':
			return starts_with(string(0), string(1));
		case 'substring-before': {
			const s = string(0),
				i = $indexOf(s, string(1), 0);
			return i < 0 ? '' : $sub(s, 0, i);
		}
		case 'substring-after': {
			const s = string(0),
				t = string(1),
				i = $indexOf(s, t, 0);
			return i < 0 ? '' : $sub(s, i + t.length, s.length);
		}
		case 'substring': {
			const s = string(0),
				from = round_up(number(1)),
				to = list.length === 3 ? from + round_up(number(2)) : 1 / 0,
				a = $max(from, 1),
				b = $min(to, s.length + 1);
			return a < b ? $sub(s, a - 1, b - 1) : '';
		}
		case 'translate': {
			const s = string(0),
				from = string(1),
				to = string(2),
				out = [];
			for (let i = 0; i < s.length; i++) {
				const c = $sub(s, i, i + 1),
					j = $indexOf(from, c, 0);
				if (j < 0) $push(out, c);
				else if (j < to.length) $push(out, $sub(to, j, j + 1));
			}
			return joined(out, '');
		}
		case 'lang': {
			const asked = ascii_lower(string(0));
			let a = -1,
				n = at.node;
			for (; n !== null; n = n.$parent ?? null) if (n.$node === 1 && (a = attribute_at(n, XML, 'lang')) >= 0) break;
			if (n === null) return false;
			const said = ascii_lower(n.$attrs[a].$value);
			return said === asked || starts_with(said, `${asked}-`);
		}
		case 'floor':
			return $math_floor(number(0));
		case 'ceiling':
			return $math_ceil(number(0));
		default:
			return round_up(number(0));
	}
}

// What a page can use

const XPathExpression = new_interface('XPathExpression', null, null, {
	evaluate(contextNode, type = 0, result = null) {
		const e = xpath_of(this);
		a_node(contextNode);
		return make_xpath_result(e, contextNode, xpath_kind(type, result, 3));
	}
});

const xpath_of = (x) => ($isObject(x) && x.$xpath !== undefined ? x.$xpath : illegal());
const new_xpath = (s, resolver) => {
	if (resolver !== null && resolver !== undefined && !$isObject(resolver)) type_failure("parameter 2 is not of type 'Object'.");
	const e = $make(XPathExpression.prototype, 'Plain');
	e.$xpath = parse_xpath(s, resolver);
	return e;
};
/** The kind of result that is asked for. An older result that is given stays as it is. */
const xpath_kind = (type, given, position) => {
	type = ushort(type);
	if (given !== null && given !== undefined && !$isObject(given)) type_failure(`parameter ${position} is not of type 'object'.`);
	return type;
};
function make_xpath_result(e, node, type) {
	if (node.$node === 10 || node.$node === 11)
		dom_error(
			'NotSupportedError',
			`The node provided is '${node.$node === 10 ? node.$name : '#document-fragment'}', which is not a valid context node type.`
		);
	let v = run_xpath(e, { __proto__: null, node, position: 1, size: 1 });
	if (type === 0 || type > 9) type = is_xpath_set(v) ? 4 : typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : 3;
	if (type > 3 && !is_xpath_set(v))
		type_failure('The result is not a node set, and therefore cannot be converted to the desired type.');
	if (type === 1) v = xpath_number(v);
	else if (type === 2) v = xpath_string(v);
	else if (type === 3) v = xpath_boolean(v);
	else if (type === 5 || type === 7 || type === 9) sort_nodes(v);
	const r = $make(XPathResult.prototype, 'Plain'),
		d = node.$node === 9 ? node : node.$document;
	// Nobody but an iterator asks whether a document changed, so it is counted from the first one on.
	if (type === 4 || type === 5) d.$version ??= 0;
	r.$found = { __proto__: null, type, value: v, at: 0, document: d, version: d.$version };
	return r;
}
const found_of = (x) => ($isObject(x) && x.$found !== undefined ? x.$found : illegal());
/** Whether the document has changed since. Only results that are read one by one mind. */
const is_stale = (f) => (f.type === 4 || f.type === 5) && f.document.$version !== f.version;
const XPathResult = new_interface('XPathResult', null, null, {
	get resultType() {
		return found_of(this).type;
	},
	get numberValue() {
		const f = found_of(this);
		return f.type === 1 ? f.value : type_failure('The result type is not a number.');
	},
	get stringValue() {
		const f = found_of(this);
		return f.type === 2 ? f.value : type_failure('The result type is not a string.');
	},
	get booleanValue() {
		const f = found_of(this);
		return f.type === 3 ? f.value : type_failure('The result type is not a boolean.');
	},
	get singleNodeValue() {
		const f = found_of(this);
		return f.type === 8 || f.type === 9 ? (f.value.nodes[0] ?? null) : type_failure('The result type is not a single node.');
	},
	get invalidIteratorState() {
		return is_stale(found_of(this));
	},
	get snapshotLength() {
		const f = found_of(this);
		return f.type === 6 || f.type === 7 ? f.value.nodes.length : type_failure('The result type is not a snapshot.');
	},
	iterateNext() {
		const f = found_of(this);
		if (f.type !== 4 && f.type !== 5) type_failure('The result type is not an iterator.');
		if (is_stale(f)) dom_error('InvalidStateError', 'The document has mutated since the result was returned.');
		return f.at < f.value.nodes.length ? f.value.nodes[f.at++] : null;
	},
	snapshotItem(index) {
		const f = found_of(this);
		index = ulong(index);
		if (f.type !== 6 && f.type !== 7) type_failure('The result type is not a snapshot.');
		return f.value.nodes[index] ?? null;
	}
});
constants(XPathResult, {
	__proto__: null,
	ANY_TYPE: 0,
	NUMBER_TYPE: 1,
	STRING_TYPE: 2,
	BOOLEAN_TYPE: 3,
	UNORDERED_NODE_ITERATOR_TYPE: 4,
	ORDERED_NODE_ITERATOR_TYPE: 5,
	UNORDERED_NODE_SNAPSHOT_TYPE: 6,
	ORDERED_NODE_SNAPSHOT_TYPE: 7,
	ANY_UNORDERED_NODE_TYPE: 8,
	FIRST_ORDERED_NODE_TYPE: 9
});
const xpath_makers = (check) => ({
	createExpression(expression, resolver = null) {
		check(this);
		return new_xpath(text(expression), resolver);
	},
	createNSResolver(nodeResolver) {
		check(this);
		return a_node(nodeResolver);
	},
	evaluate(expression, contextNode, resolver = null, type = 0, result = null) {
		check(this);
		const s = text(expression);
		a_node(contextNode, 2);
		if (resolver !== null && resolver !== undefined && !$isObject(resolver)) type_failure("parameter 3 is not of type 'Object'.");
		type = xpath_kind(type, result, 5);
		return make_xpath_result(parse_xpath(s, resolver), contextNode, type);
	}
});
const XPathEvaluator = new_interface(
	'XPathEvaluator',
	null,
	function () {
		const x = $make(proto_for(this, XPathEvaluator), 'Plain');
		x.$evaluator = true;
		return x;
	},
	xpath_makers((x) => {
		if (!$isObject(x) || x.$evaluator !== true) illegal();
	})
);
$members(Document.prototype, xpath_makers(doc_of));
