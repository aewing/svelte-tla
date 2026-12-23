// Reads HTML text into tokens. The parser in the next file makes a tree of them.
//
// A reader is { input, at, end, closed, mode, last, foreign }. It reads `input` from `at` to `end`. If a token is not complete
// there, nothing is read and the answer is null, unless `closed` says that no more is coming. `mode` says how text is read.

const new_reader = (input) => ({
	__proto__: null,
	input,
	at: 0,
	end: input.length,
	closed: true,
	mode: 'data',
	last: '',
	foreign: false
});
const WAIT = null;
/** Line ends are always one character. */
const html_input = (s) => normal_lines(s);
const without_nul = (s) => {
	if ($indexOf(s, '\0', 0) < 0) return s;
	return joined(split(s, '\0'), '\ufffd');
};
const text_token = (data) => ({ __proto__: null, type: 'text', data });
const comment_token = (data) => ({ __proto__: null, type: 'comment', data: without_nul(data) });
const EOF = { __proto__: null, type: 'eof' };

function next_token(r) {
	const { input, end } = r,
		at = r.at;
	if (at >= end) return r.closed ? EOF : WAIT;
	switch (r.mode) {
		case 'data': {
			let i = at;
			for (; i < end; i++) {
				const c = $charCode(input, i);
				if (c === 60 || c === 38) break;
			}
			if (i > at) {
				r.at = i;
				return text_token($sub(input, at, i));
			}
			return $charCode(input, at) === 38 ? reference_token(r) : markup(r);
		}
		case 'rcdata':
		case 'rawtext':
		case 'script': {
			let i = at;
			const refs = r.mode === 'rcdata';
			if (r.mode === 'script') i = script_end(r, at);
			else
				for (; i < end; i++) {
					const c = $charCode(input, i);
					if ((c === 38 && refs) || (c === 60 && closes(r, i))) break;
					if (c === 60 && !r.closed && end - i < r.last.length + 3) break;
				}
			if (i > at) {
				r.at = i;
				return text_token(without_nul($sub(input, at, i)));
			}
			if (refs && $charCode(input, at) === 38) return reference_token(r);
			if (!closes(r, at)) return WAIT;
			return tag_token(r, at + 2, true);
		}
		default:
			r.at = end;
			return text_token(without_nul($sub(input, at, end)));
	}
}
/** Whether the end tag that closes this text starts here. */
function closes(r, i) {
	const { input, end, last } = r,
		stop = i + 2 + last.length;
	if (stop >= end || $charCode(input, i + 1) !== 47 || ascii_lower($sub(input, i + 2, stop)) !== last) return false;
	const c = $charCode(input, stop);
	return is_space(c) || c === 47 || c === 62;
}
/** Where a script ends. In what looks like a comment, a script tag inside of it hides the end. */
function script_end(r, at) {
	const { input, end } = r;
	let state = r.script_state ?? 0,
		dashes = r.dashes ?? 0;
	const stop = (i) => {
		r.script_state = state;
		r.dashes = dashes;
		return i;
	};
	const word_at = (i) => {
		const w = ascii_lower($sub(input, i, $min(i + 6, end))),
			c = i + 6 < end ? $charCode(input, i + 6) : 0;
		return w === 'script' && (is_space(c) || c === 47 || c === 62);
	};
	for (let i = at; i < end; i++) {
		const c = $charCode(input, i);
		if (c === 60) {
			if (!r.closed && end - i < 9) return stop(i);
			if (state < 2 && closes(r, i)) {
				const place = stop(i);
				if (place === at) {
					r.script_state = 0;
					r.dashes = 0;
				}
				return place;
			}
			if (state === 0) {
				if ($sub(input, i, i + 4) === '<!--') {
					state = 1;
					dashes = 2;
					i += 3;
					continue;
				}
			} else if (state === 1) {
				if (word_at(i + 1)) state = 2;
			} else if (i + 1 < end && $charCode(input, i + 1) === 47 && word_at(i + 2)) state = 1;
			dashes = 0;
		} else if (state > 0) {
			if (c === 45) dashes++;
			else {
				if (c === 62 && dashes >= 2) state = 0;
				dashes = 0;
			}
		}
	}
	return stop(end);
}

const is_alphanumeric = (c) => (c >= 48 && c <= 57) || is_ascii_letter(c);
/** Reads what stands for a character, at an ampersand. Gives { text, at }, or WAIT. */
function reference(r, at, in_attribute) {
	const { input, end } = r,
		none = { __proto__: null, text: '&', at: at + 1 },
		first = at + 1 < end ? $charCode(input, at + 1) : -1;
	if (first < 0 && !r.closed) return WAIT;
	if (first === 35) {
		let i = at + 2,
			n = 0;
		const hex = i < end && ($charCode(input, i) | 32) === 120,
			from = hex ? ++i : i;
		for (; i < end; i++) {
			const d = hex_digit($charCode(input, i));
			if (d < 0 || (!hex && d > 9)) break;
			if (n < 0x110000) n = n * (hex ? 16 : 10) + d;
		}
		if (i >= end && !r.closed) return WAIT;
		if (i === from) return { __proto__: null, text: $sub(input, at, i), at: i };
		if (i < end && $charCode(input, i) === 59) i++;
		if (n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) n = 0xfffd;
		else if (n >= 128 && n < 160) n = old_characters[n - 128] || n;
		return { __proto__: null, text: point_text(n), at: i };
	}
	if (first < 0 || !is_alphanumeric(first)) return none;
	let i = at + 1;
	while (i < end && is_alphanumeric($charCode(input, i))) i++;
	if (i >= end && !r.closed) return WAIT;
	const names = entity_names[$char(first)];
	if (names === undefined) return none;
	const find = (name) => {
		const p = $indexOf(names, ` ${name}=`, 0);
		if (p < 0) return undefined;
		const from = p + name.length + 2;
		return $sub(names, from, $indexOf(names, ' ', from));
	};
	if (i < end && $charCode(input, i) === 59) {
		const v = find($sub(input, at + 1, i + 1));
		if (v !== undefined) return { __proto__: null, text: points_text(v), at: i + 1 };
	}
	for (let j = $min(i, at + 9); j > at + 1; j--) {
		const v = find($sub(input, at + 1, j));
		if (v === undefined) continue;
		if (in_attribute && j < end && ($charCode(input, j) === 61 || is_alphanumeric($charCode(input, j)))) return none;
		return { __proto__: null, text: points_text(v), at: j };
	}
	return none;
}
const point_text = (n) =>
	n < 0x10000 ? $char(n) : $char(0xd800 + ((n - 0x10000) >> 10)) + $char(0xdc00 + ((n - 0x10000) & 1023));
const points_text = (s) => {
	let out = '';
	const all = split(s, '+');
	for (let i = 0; i < all.length; i++) out += point_text($toNumber(`0x${all[i]}`));
	return out;
};
const old_characters = [
	0x20ac, 0, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0, 0x17d, 0, 0, 0x2018, 0x2019,
	0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0, 0x17e, 0x178
];
function reference_token(r) {
	const x = reference(r, r.at, false);
	if (x === WAIT) return WAIT;
	r.at = x.at;
	return text_token(x.text);
}

/** Reads whatever starts with `<`. */
function markup(r) {
	const { input, end } = r,
		at = r.at;
	if (at + 1 >= end) {
		if (!r.closed) return WAIT;
		r.at = end;
		return text_token('<');
	}
	const c = $charCode(input, at + 1);
	if (is_ascii_letter(c)) return tag_token(r, at + 1, false);
	if (c === 47) {
		if (at + 2 >= end) {
			if (!r.closed) return WAIT;
			r.at = end;
			return text_token('</');
		}
		const d = $charCode(input, at + 2);
		if (is_ascii_letter(d)) return tag_token(r, at + 2, true);
		if (d === 62) {
			r.at = at + 3;
			return next_token(r);
		}
		return loose_comment(r, at + 2);
	}
	if (c === 63) return instruction_token(r, at + 2);
	if (c !== 33) {
		r.at = at + 1;
		return text_token('<');
	}
	const rest = $sub(input, at + 2, $min(at + 9, end));
	if (starts_with(rest, '--')) return comment(r, at + 4);
	if (ascii_lower(rest) === 'doctype') return doctype_token(r, at + 9);
	if (rest === '[CDATA[' && r.foreign) {
		const stop = $indexOf(input, ']]>', at + 9);
		if (stop < 0 || stop + 3 > end) {
			if (!r.closed) return WAIT;
			r.at = end;
			return at + 9 >= end ? EOF : { __proto__: null, type: 'text', data: $sub(input, at + 9, end), raw: true };
		}
		r.at = stop + 3;
		return stop === at + 9 ? next_token(r) : { __proto__: null, type: 'text', data: $sub(input, at + 9, stop), raw: true };
	}
	if (
		!r.closed &&
		rest.length < 7 &&
		(starts_with('--', rest) || starts_with('doctype', ascii_lower(rest)) || starts_with('[CDATA[', rest))
	)
		return WAIT;
	return loose_comment(r, at + 2);
}
/** What makes no sense as a tag is a comment up to the next `>`. */
function loose_comment(r, from) {
	const stop = $indexOf(r.input, '>', from);
	if (stop < 0 || stop >= r.end) {
		if (!r.closed) return WAIT;
		r.at = r.end;
		return comment_token($sub(r.input, from, r.end));
	}
	r.at = stop + 1;
	return comment_token($sub(r.input, from, stop));
}
function instruction_token(r, from) {
	const { input, end } = r;
	let i = from;
	const c = i < end ? $charCode(input, i) : 0,
		fine = (x) => is_ascii_letter(x) || x === 95 || x === 58 || x >= 128 || (x >= 48 && x <= 57) || x === 45 || x === 46;
	if (i < end && (is_ascii_letter(c) || c === 95 || c === 58 || c >= 128)) while (i < end && fine($charCode(input, i))) i++;
	if (i >= end && !r.closed) return WAIT;
	const name = $sub(input, from, i),
		next = i < end ? $charCode(input, i) : 0;
	if (
		name === '' ||
		!(is_space(next) || next === 62 || next === 63) ||
		ascii_lower(name) === 'xml' ||
		ascii_lower(name) === 'xml-stylesheet'
	)
		return loose_comment(r, from - 1);
	let stop = $indexOf(input, '>', i);
	if (stop < 0 || stop >= end) {
		if (!r.closed) return WAIT;
		stop = end;
		r.at = end;
	} else r.at = stop + 1;
	if (next === 63 && i + 1 < stop) return loose_comment_until(r, from - 1, stop);
	while (i < stop && is_space($charCode(input, i))) i++;
	let to = stop;
	if (to > i && $charCode(input, to - 1) === 63) to--;
	return { __proto__: null, type: 'instruction', name, data: without_nul($sub(input, i, to)) };
}
const loose_comment_until = (r, from, stop) => comment_token($sub(r.input, from, stop));
function comment(r, from) {
	const { input, end } = r;
	if (from < end && $charCode(input, from) === 62) {
		r.at = from + 1;
		return comment_token('');
	}
	if ($sub(input, from, from + 2) === '->' && from + 1 < end) {
		r.at = from + 2;
		return comment_token('');
	}
	for (let i = from; ; i++) {
		i = $indexOf(input, '--', i);
		if (i < 0 || i >= end) break;
		if (i + 2 < end && $charCode(input, i + 2) === 62) {
			r.at = i + 3;
			return comment_token($sub(input, from, i));
		}
		if (i + 3 < end && $charCode(input, i + 2) === 33 && $charCode(input, i + 3) === 62) {
			r.at = i + 4;
			return comment_token($sub(input, from, i));
		}
	}
	if (!r.closed) return WAIT;
	r.at = end;
	let data = $sub(input, from, end);
	if (ends_with(data, '--!')) data = $sub(data, 0, data.length - 3);
	else if (ends_with(data, '--')) data = $sub(data, 0, data.length - 2);
	else if (ends_with(data, '-')) data = $sub(data, 0, data.length - 1);
	return comment_token(data);
}
function doctype_token(r, at) {
	const { input, end } = r,
		t = { __proto__: null, type: 'doctype', name: null, public_id: null, system_id: null, quirks: false };
	const stop = (i) => {
			r.at = i;
			return t;
		},
		broken = () => {
			t.quirks = true;
			if (!r.closed) return WAIT;
			return stop(end);
		};
	const skip = (i) => {
		while (i < end && is_space($charCode(input, i))) i++;
		return i;
	};
	const junk = (i) => {
		const p = $indexOf(input, '>', i);
		return p < 0 || p >= end ? (r.closed ? stop(end) : WAIT) : stop(p + 1);
	};
	const quoted = (i, name) => {
		const q = $charCode(input, i);
		let j = i + 1;
		while (j < end && $charCode(input, j) !== q && $charCode(input, j) !== 62) j++;
		t[name] = without_nul($sub(input, i + 1, j));
		return j;
	};
	let i = skip(at);
	if (i >= end) return broken();
	if ($charCode(input, i) === 62) {
		t.quirks = true;
		return stop(i + 1);
	}
	let j = i;
	while (j < end && !is_space($charCode(input, j)) && $charCode(input, j) !== 62) j++;
	t.name = without_nul(ascii_lower($sub(input, i, j)));
	i = skip(j);
	if (i >= end) return broken();
	if ($charCode(input, i) === 62) return stop(i + 1);
	const word = ascii_lower($sub(input, i, $min(i + 6, end))),
		is_quote = (k) => {
			const c = $charCode(input, k);
			return c === 34 || c === 39;
		};
	if (word !== 'public' && word !== 'system') {
		if (!r.closed && end - i < 6) return WAIT;
		t.quirks = true;
		return junk(i);
	}
	i = skip(i + 6);
	if (i >= end) return broken();
	if (word === 'public') {
		if (!is_quote(i)) {
			t.quirks = true;
			return junk(i);
		}
		i = quoted(i, 'public_id');
		if (i >= end) return broken();
		if ($charCode(input, i) === 62) {
			t.quirks = true;
			return stop(i + 1);
		}
		i = skip(i + 1);
		if (i >= end) return broken();
		if ($charCode(input, i) === 62) return stop(i + 1);
	}
	if (!is_quote(i)) {
		t.quirks = true;
		return junk(i);
	}
	i = quoted(i, 'system_id');
	if (i >= end) return broken();
	if ($charCode(input, i) === 62) {
		t.quirks = true;
		return stop(i + 1);
	}
	i = skip(i + 1);
	if (i >= end) return broken();
	return junk(i);
}
function tag_token(r, from, is_end) {
	const { input, end } = r,
		t = { __proto__: null, type: is_end ? 'end' : 'start', name: '', attrs: [], self_closing: false, used: false };
	let i = from;
	const cut = () => {
		if (!r.closed) return WAIT;
		r.at = end;
		return EOF;
	};
	while (i < end) {
		const c = $charCode(input, i);
		if (is_space(c) || c === 47 || c === 62) break;
		i++;
	}
	if (i >= end) return cut();
	t.name = without_nul(ascii_lower($sub(input, from, i)));
	for (;;) {
		while (i < end && (is_space($charCode(input, i)) || $charCode(input, i) === 47)) {
			if ($charCode(input, i) === 47 && i + 1 < end && $charCode(input, i + 1) === 62) t.self_closing = true;
			i++;
		}
		if (i >= end) return cut();
		if ($charCode(input, i) === 62) {
			r.at = i + 1;
			return t;
		}
		const name_from = i;
		// A name may start with `=`.
		i++;
		while (i < end) {
			const c = $charCode(input, i);
			if (is_space(c) || c === 47 || c === 62 || c === 61) break;
			i++;
		}
		if (i >= end) return cut();
		const name = without_nul(ascii_lower($sub(input, name_from, i)));
		while (i < end && is_space($charCode(input, i))) i++;
		if (i >= end) return cut();
		let value = '';
		if ($charCode(input, i) === 61) {
			i++;
			while (i < end && is_space($charCode(input, i))) i++;
			if (i >= end) return cut();
			const q = $charCode(input, i);
			if (q === 34 || q === 39) {
				let part = ++i;
				for (; ; i++) {
					if (i >= end) return cut();
					const c = $charCode(input, i);
					if (c === q) break;
					if (c === 38) {
						const x = reference(r, i, true);
						if (x === WAIT) return WAIT;
						value += $sub(input, part, i) + x.text;
						i = x.at - 1;
						part = x.at;
					}
				}
				value += $sub(input, part, i);
				i++;
			} else {
				let part = i;
				for (; ; i++) {
					if (i >= end) return cut();
					const c = $charCode(input, i);
					if (is_space(c) || c === 62) break;
					if (c === 38) {
						const x = reference(r, i, true);
						if (x === WAIT) return WAIT;
						value += $sub(input, part, i) + x.text;
						i = x.at - 1;
						part = x.at;
					}
				}
				value += $sub(input, part, i);
			}
			value = without_nul(value);
		}
		let twice = false;
		for (let k = 0; k < t.attrs.length; k++) if (t.attrs[k][0] === name) twice = true;
		if (!twice) $push(t.attrs, [name, value]);
	}
}
