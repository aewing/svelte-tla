// Calculations with times: `calc(0.1s * sibling-index())` and the like. A page sees them put together as Chrome does it, and what
// they come to for an element.
//
// A part of a formula is a number `n`, a sum or a product of `parts`, or a function. `time` tells seconds from plain numbers.

/** Reads the formula. Without an element, what depends on one stays as it is. Gives undefined for what is no time. */
function time_formula(low, e) {
	const p = { __proto__: null, s: low, at: 0, e },
		x = time_term(p);
	skip_times(p);
	return x === undefined || !x.time || p.at < low.length ? undefined : x;
}
const skip_times = (p) => {
	while (p.at < p.s.length && is_space($charCode(p.s, p.at))) p.at++;
};
const a_number = (n, time) => ({ __proto__: null, kind: 'number', n, time });
/** The place of an element among its siblings, or how many there are. */
function place_among(e, all) {
	let n = 1;
	for (let x = e.$before; x !== null; x = x.$before) if (x.$node === 1) n++;
	if (all) for (let x = e.$after; x !== null; x = x.$after) if (x.$node === 1) n++;
	return n;
}
const time_functions = set_of('calc min max clamp');
function time_term(p) {
	skip_times(p);
	const { s } = p,
		from = p.at;
	let i = from;
	const c = i < s.length ? $charCode(s, i) : 0;
	if (is_digit_code(c) || c === 46 || c === 45 || c === 43) {
		i++;
		while (i < s.length) {
			const d = $charCode(s, i);
			if (!is_digit_code(d) && d !== 46 && !is_ascii_letter(d)) {
				if ((d !== 43 && d !== 45) || $charCode(s, i - 1) !== 101 || !is_digit_code($charCode(s, i - 2))) break;
			}
			i++;
		}
		p.at = i;
		const word = $sub(s, from, i),
			plain = css_number(word),
			n = plain ?? seconds_of(word);
		return n === undefined ? undefined : a_number(n, plain === undefined);
	}
	while (i < s.length && is_name_char($charCode(s, i))) i++;
	const f = $sub(s, from, i);
	if (i >= s.length || $charCode(s, i) !== 40) {
		p.at = i;
		return calc_words[f] === undefined ? undefined : a_number(calc_words[f], false);
	}
	p.at = i + 1;
	if (f === 'sibling-index' || f === 'sibling-count') {
		skip_times(p);
		if (p.at < s.length && $charCode(s, p.at++) !== 41) return undefined;
		if (p.e !== undefined) return a_number(place_among(p.e, f === 'sibling-count'), false);
		return { __proto__: null, kind: 'function', name: f, parts: [], time: false };
	}
	if (f !== '' && time_functions[f] !== true) return undefined;
	const all = [];
	for (;;) {
		const x = time_sum(p);
		if (x === undefined || (all.length > 0 && x.time !== all[0].time)) return undefined;
		$push(all, x);
		skip_times(p);
		const d = p.at < s.length ? $charCode(s, p.at++) : 41;
		if (d === 41) break;
		if (d !== 44) return undefined;
	}
	if (f === '' || f === 'calc') return all.length === 1 ? all[0] : undefined;
	if (f === 'clamp' && all.length !== 3) return undefined;
	for (let j = 0; j < all.length; j++)
		if (all[j].kind !== 'number') return { __proto__: null, kind: 'function', name: f, parts: all, time: all[0].time };
	let { n } = all[0];
	if (f === 'clamp') n = $max(n, $min(all[1].n, all[2].n));
	else for (let j = 1; j < all.length; j++) n = f === 'min' ? $min(n, all[j].n) : $max(n, all[j].n);
	return a_number(n, all[0].time);
}
function time_sum(p) {
	const parts = [];
	let sum,
		time,
		back = false;
	const add = (x, minus) => {
		if (x.kind === 'number') sum = (sum ?? 0) + (minus ? -x.n : x.n);
		else if (x.kind === 'sum') for (let i = 0; i < x.parts.length; i++) add(x.parts[i].of, x.parts[i].turned !== minus);
		else $push(parts, { __proto__: null, of: x, turned: minus });
	};
	for (;;) {
		const x = time_product(p);
		if (x === undefined || (time !== undefined && x.time !== time)) return undefined;
		({ time } = x);
		add(x, back);
		const at = p.at;
		skip_times(p);
		const c = p.at < p.s.length ? $charCode(p.s, p.at) : 0;
		// There is a space on both sides of these two.
		if ((c !== 43 && c !== 45) || p.at === at || p.at + 1 >= p.s.length || !is_space($charCode(p.s, p.at + 1))) break;
		back = c === 45;
		p.at++;
	}
	if (parts.length === 0) return a_number(sum, time);
	if (sum === undefined && parts.length === 1 && !parts[0].turned) return parts[0].of;
	const all = sum === undefined ? [] : [{ __proto__: null, of: a_number(sum, time), turned: false }];
	for (let i = 0; i < parts.length; i++) $push(all, parts[i]);
	return { __proto__: null, kind: 'sum', parts: all, time };
}
function time_product(p) {
	const parts = [];
	let n,
		time = false,
		under = false;
	for (;;) {
		const x = time_term(p);
		if (x === undefined || (x.time && (time || under))) return undefined;
		time ||= x.time;
		if (x.kind === 'number') n = under ? (n ?? 1) / x.n : (n ?? 1) * x.n;
		else if (x.kind === 'product')
			for (let i = 0; i < x.parts.length; i++) {
				const y = x.parts[i],
					turned = y.turned !== under;
				if (y.of.kind === 'number') n = turned ? (n ?? 1) / y.of.n : (n ?? 1) * y.of.n;
				else $push(parts, { __proto__: null, of: y.of, turned });
			}
		else $push(parts, { __proto__: null, of: x, turned: under });
		const at = p.at;
		skip_times(p);
		const c = p.at < p.s.length ? $charCode(p.s, p.at) : 0;
		if (c !== 42 && c !== 47) {
			p.at = at;
			break;
		}
		under = c === 47;
		p.at++;
	}
	if (parts.length === 0) return a_number(n, time);
	if (n === undefined && parts.length === 1 && !parts[0].turned) return parts[0].of;
	const all = [];
	// The unit is on the number, also where a part of the formula had it.
	if (n !== undefined || parts[0].turned) {
		let inside = false;
		for (let i = 0; i < parts.length; i++) if (parts[i].of.time) inside = true;
		$push(all, { __proto__: null, of: a_number(n ?? 1, time && !inside), turned: false });
	}
	for (let i = 0; i < parts.length; i++) $push(all, parts[i]);
	return { __proto__: null, kind: 'product', parts: all, time };
}
function time_part_text(x, inside) {
	if (x.kind === 'number') {
		if (x.n !== x.n) return x.time ? 'NaN * 1s' : 'NaN';
		if ($math_abs(x.n) === Infinity) return `${x.n < 0 ? '-' : ''}infinity${x.time ? ' * 1s' : ''}`;
		return `${plain_number(x.n)}${x.time ? 's' : ''}`;
	}
	let out = '';
	for (let i = 0; i < x.parts.length; i++) {
		const y = x.parts[i];
		if (x.kind === 'function') out += (i > 0 ? ', ' : '') + time_part_text(y, false);
		else
			out +=
				(i > 0 ? (x.kind === 'sum' ? (y.turned ? ' - ' : ' + ') : y.turned ? ' / ' : ' * ') : '') + time_part_text(y.of, true);
	}
	return x.kind === 'function' ? `${x.name}(${out})` : inside ? `(${out})` : out;
}
/** The formula as a page reads it, or undefined if it is none for a time. */
function written_time(low) {
	const x = time_formula(low, undefined);
	if (x === undefined) return undefined;
	const text = time_part_text(x, false);
	return x.kind === 'function' ? text : `calc(${text})`;
}
/** What a formula comes to for an element, as a number of seconds. */
const worked_out_time = (e, v) => $max(-largest_time, $min(time_formula(ascii_lower(v), e)?.n ?? 0, largest_time));
const largest_time = 1.7976931348623157e308;
