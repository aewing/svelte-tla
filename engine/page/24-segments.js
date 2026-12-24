// Typing in the fields of dates and times
//
// Such a field has parts, as in 'mm/dd/yyyy'. A person fills one after another, and there is a value once all make sense.

const shown_parts = {
		__proto__: null,
		date: 'month day year',
		month: 'month year',
		week: 'week year',
		time: '',
		'datetime-local': 'month day year'
	},
	/** In what order the numbers are in a value. */
	told_parts = {
		__proto__: null,
		date: 'year month day',
		month: 'year month',
		week: 'year week',
		time: 'hour minute second ms',
		'datetime-local': 'year month day hour minute second ms'
	},
	part_limits = {
		__proto__: null,
		month: [1, 12],
		day: [1, 31],
		year: [1, 275760],
		week: [1, 53],
		hour: [1, 12],
		minute: [0, 59],
		second: [0, 59],
		ms: [0, 999],
		half: [0, 1]
	},
	part_units = { __proto__: null, hour: [3600000, 12], minute: [60000, 60], second: [1000, 60], ms: [1, 1000] },
	named_parts = {
		__proto__: null,
		month: split('january february march april may june july august september october november december', ' '),
		half: ['am', 'pm']
	};
const has_parts = (e) => is_html(e, 'input') && told_parts[input_type(e)] !== undefined;
function numbers_of(type, s) {
	const n = { __proto__: null },
		names = split(told_parts[type], ' ');
	let k = 0;
	for (let i = 0; i < s.length && k < names.length; k++) {
		while (i < s.length && !is_digit_code($charCode(s, i))) i++;
		const from = i;
		while (i < s.length && is_digit_code($charCode(s, i))) i++;
		if (i > from) n[names[k]] = +$sub(s, from, i) * (names[k] !== 'ms' ? 1 : i - from === 1 ? 100 : i - from === 2 ? 10 : 1);
	}
	if (n.hour !== undefined) {
		n.half = n.hour < 12 ? 0 : 1;
		n.hour = n.hour % 12 || 12;
	}
	return n;
}
function step_in_ms(e, type) {
	const every = step_of(e, type);
	return every === null ? undefined : decimal_number(every);
}
/** The parts of a field, and what is in them. */
function parts_in(e) {
	const type = input_type(e);
	if (e.$parts !== undefined && e.$parts.type === type && e.$parts.value === e.$value) return e.$parts;
	const list = shown_parts[type] === '' ? [] : split(shown_parts[type], ' '),
		n = numbers_of(type, e.$value);
	if (n.hour !== undefined || type === 'time' || type === 'datetime-local') {
		const step = step_in_ms(e, type) ?? 60000,
			ms = n.ms > 0 || step % 1000 !== 0;
		$push(list, 'hour');
		$push(list, 'minute');
		if (ms || n.second > 0 || step % 60000 !== 0) {
			$push(list, 'second');
			if (e.$value !== '') n.second ??= 0;
		}
		if (ms) {
			$push(list, 'ms');
			if (e.$value !== '') n.ms ??= 0;
		}
		$push(list, 'half');
	}
	// After the last part there is the button that opens a calendar.
	$push(list, 'button');
	return (e.$parts = { __proto__: null, type, value: e.$value, list, at: 0, n, typed: '', zero: false });
}
/** The value that the parts make, or nothing. */
function parts_text(p) {
	const { n, list, type } = p;
	for (let i = 0; i < list.length - 1; i++) if (n[list[i]] === undefined) return '';
	let s = '';
	if (n.year !== undefined) s = padded(n.year, 4) + (type === 'week' ? `-W${padded(n.week, 2)}` : `-${padded(n.month, 2)}`);
	if (n.day !== undefined) s += `-${padded(n.day, 2)}`;
	if (n.hour === undefined) return s;
	if (s !== '') s += 'T';
	s += `${padded((n.hour % 12) + n.half * 12, 2)}:${padded(n.minute, 2)}`;
	if (has(list, 'second')) s += `:${padded(n.second, 2)}`;
	if (has(list, 'ms')) s += `.${padded(n.ms, 3)}`;
	return s;
}
/** Takes over what is in the parts now, and tells it. */
function parts_changed(e, p) {
	const all = parts_text(p),
		s = value_number(p.type, all) === undefined ? '' : all;
	let some = false;
	for (let i = 0; i < p.list.length; i++) if (p.n[p.list[i]] !== undefined) some = true;
	e.$bad_text = s === '' && some ? true : undefined;
	if (s === e.$value) return;
	e.$dirty = true;
	set_value(e, s);
	p.value = s;
	e.$parts = p;
	fire(e, 'input', Event, true, false, undefined, true);
	e.$touched = true;
	fire(e, 'change', Event, true);
}
/** Leaves a part. A zero that nothing followed is the first number of the part then. */
function leave_part(e, p) {
	const name = p.list[p.at];
	p.typed = '';
	if (!p.zero) return;
	p.zero = false;
	p.n[name] = name === 'hour' ? 12 : part_limits[name][0];
	parts_changed(e, p);
}
function go_to_part(e, p, at) {
	if (at < 0 || at >= p.list.length) return;
	leave_part(e, p);
	p.at = at;
}
/** A digit goes to the end of a number, a letter chooses from words. */
function type_in_part(e, p, key) {
	const name = p.list[p.at],
		words = named_parts[p.type === 'date' || p.type === 'datetime-local' ? (name === 'half' ? name : '') : name],
		low = part_limits[name]?.[0] ?? 0,
		high = part_limits[name]?.[1] ?? 0,
		c = $charCode(key, 0);
	if (words !== undefined) {
		p.typed = (name === 'half' ? '' : p.typed) + ascii_lower(key);
		let same = true;
		for (let i = 1; i < p.typed.length; i++) if ($charCode(p.typed, i) !== $charCode(p.typed, 0)) same = false;
		const want = same ? $sub(p.typed, 0, 1) : p.typed,
			now = (p.n[name] ?? low) - low;
		for (let i = same ? 1 : 0; i < words.length + (same ? 1 : 0); i++) {
			const at = (now + i) % words.length;
			if (!starts_with(words[at], want)) continue;
			p.n[name] = at + low;
			parts_changed(e, p);
			return;
		}
		if (css_number(p.typed) === undefined) return;
		const n = +p.typed;
		if (n < 1 || n > words.length) return;
		p.n[name] = n - 1 + low;
		parts_changed(e, p);
		return;
	}
	if (name === 'button' || !is_digit_code(c)) return;
	const size = `${high}`.length;
	if (p.typed.length >= size) p.typed = $sub(p.typed, p.typed.length - size + 1, p.typed.length);
	p.typed += key;
	const n = +p.typed;
	p.zero = n < low;
	if (p.zero) p.n[name] = undefined;
	else if (name === 'hour' && n > 12) {
		p.n.hour = $min(n - 12, 11);
		p.n.half = 1;
	} else p.n[name] = $min(n, high);
	const full = p.typed.length >= size || n * 10 > high;
	parts_changed(e, p);
	if (full && e.$parts === p && p.at < p.list.length - 2) go_to_part(e, p, p.at + 1);
}
/** From where to where the arrow keys go through a part, and in what steps from where. */
function part_range(e, p, name) {
	let low = part_limits[name][0],
		high = part_limits[name][1];
	const a = numbers_of(p.type, clean_value(e, p.type, get_attribute(e, 'min') ?? '')),
		b = numbers_of(p.type, clean_value(e, p.type, get_attribute(e, 'max') ?? '')),
		before = split('year month week day half hour minute second ms', ' ');
	if (name !== 'half' && a[name] !== undefined && b[name] !== undefined) {
		let alike = true;
		for (let i = 0; before[i] !== name; i++) if (a[before[i]] !== b[before[i]]) alike = false;
		if (alike && a[name] <= b[name]) {
			low = a[name];
			high = b[name];
		}
	}
	let step = 1,
		base = 0;
	const unit = part_units[name];
	if (unit !== undefined) {
		const every = step_in_ms(e, p.type) ?? 1,
			size = unit[0] * unit[1];
		if (every % unit[0] === 0 && (size % every === 0 || every % size === 0)) {
			step = every / unit[0];
			base = $math_floor(step_base(e, p.type) / unit[0]) % unit[1];
		}
	}
	return { __proto__: null, low, high, step, base, given: a.year !== undefined || b.year !== undefined };
}
function step_part(e, p, up) {
	const name = p.list[p.at],
		{ low, high, step, base, given } = part_range(e, p, name),
		above = (n) => base + $math_ceil((n - base) / step) * step,
		below = (n) => base + $math_floor((n - base) / step) * step,
		was = p.zero ? undefined : p.n[name];
	let n;
	if (was !== undefined) n = up ? above(was + 1) : below(was - 1);
	else if (name === 'year' && !given) n = civil($math_floor(seen_time() / DAY_MS)).y;
	else n = up ? above(low) : below(high);
	if (n > high) n = above(low);
	if (n < low) n = below(high);
	if (n < low || n > high) return;
	p.typed = '';
	p.zero = false;
	p.n[name] = n;
	// Around noon and midnight the half of the day changes too.
	if (name === 'hour' && was !== undefined && (up ? was < 12 && n === 12 : was === 12 && n < 12))
		p.n.half = p.n.half === undefined ? (up ? 1 : 0) : 1 - p.n.half;
	parts_changed(e, p);
}
/** What a key does in such a field. Gives true if that was all. */
function key_in_parts(e, name) {
	const p = parts_in(e),
		still = has_attribute(e, 'readonly'),
		part = p.list[p.at];
	if (p.at === undefined) $refuse('layout');
	const back = computed(e, 'direction') === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
	if (name === 'ArrowLeft' || name === 'ArrowRight') {
		const to = name === back ? p.at - 1 : p.at + 1;
		if (to < p.list.length - 1) go_to_part(e, p, to);
		return true;
	}
	if ((name === ' ' || name === 'F4' || (name === 'Enter' && part === 'button')) && !still) $refuse('the calendar of a field');
	if (part === 'button' || still) return name === 'ArrowUp' || name === 'ArrowDown';
	if (name === 'ArrowUp' || name === 'ArrowDown') {
		if (page.hand.held.Alt === true) $refuse('the calendar of a field');
		step_part(e, p, name === 'ArrowUp');
		return true;
	}
	if (name !== 'Backspace' && name !== 'Delete') return false;
	p.typed = '';
	p.zero = false;
	p.n[part] = undefined;
	parts_changed(e, p);
	return true;
}
/** Tab goes through the parts first. Gives whether it stayed in the field. */
function tab_in_parts(e, back) {
	const p = parts_in(e),
		to = (p.at ?? 0) + (back ? -1 : 1);
	if (p.at === undefined) $refuse('layout');
	if (to < 0 || to >= p.list.length) return false;
	go_to_part(e, p, to);
	return true;
}
const shapes_field = words(
	'width min-width max-width font-size font-family font-weight font-style font-stretch font-variant letter-spacing word-spacing text-align text-indent text-transform padding-left padding-right border-left-width border-right-width border-left-style border-right-style box-sizing appearance display position float zoom aspect-ratio height inline-size transform translate rotate scale'
);
/** A click in the middle of a field that looks as usual. In another one, layout decides which part it is on. */
function click_on_parts(e) {
	const p = parts_in(e),
		around = parent_shown(e),
		outside = around === null ? 'block' : computed(around, 'display');
	let usual = outside === 'block' || outside === 'inline' || outside === 'list-item' || outside === 'inline-block';
	for (let i = 0; i < shapes_field.length; i++) if (cascaded(e, shapes_field[i]) !== undefined) usual = false;
	if (computed(e, 'direction') !== 'ltr' || (computed(e, 'writing-mode') ?? 'horizontal-tb') !== 'horizontal-tb') usual = false;
	leave_part(e, p);
	// The names of months are of many widths, so what is in the middle there depends on the month.
	p.at = !usual || p.type === 'month' ? undefined : p.type === 'date' ? 2 : p.type === 'datetime-local' ? 3 : 0;
}
