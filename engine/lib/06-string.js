const text_of_this = (x, what) => {
	if (x === undefined || x === null) $typeError(`String.prototype.${what} called on null or undefined`);
	return `${x}`;
};

function String(value) {
	const s =
		$count(arguments) === 0 ? '' : new.target === undefined && typeof value === 'symbol' ? $symbolText(value) : `${value}`;
	return new.target === undefined ? s : $box(s, $protoFrom(new.target, 'StringPrototype'));
}
$$StringPrototype = $box('', $$ObjectPrototype);
$constructor(String, 1, $$StringPrototype);

$methods(
	String,
	{
		fromCharCode(...codes) {
			let s = $chars(codes, false);
			if (s !== undefined) return s;
			s = '';
			for (let i = 0; i < codes.length; i++) s += $char($toNumber(codes[i]));
			return s;
		},
		fromCodePoint(...codes) {
			let s = $chars(codes, true);
			if (s !== undefined) return s;
			s = '';
			for (let i = 0; i < codes.length; i++) {
				const c = $toNumber(codes[i]);
				if (c !== $toInteger(c) || c < 0 || c > 0x10ffff) $rangeError(`Invalid code point ${$show(codes[i])}`);
				s += c > 0xffff ? $char(0xd800 + ((c - 0x10000) >> 10)) + $char(0xdc00 + ((c - 0x10000) & 0x3ff)) : $char(c);
			}
			return s;
		},
		raw(strings, ...values) {
			const raw = $toObject($toObject(strings).raw),
				length = $toLength(raw.length);
			let s = '';
			for (let i = 0; i < length; i++) {
				s += `${raw[i]}`;
				if (i + 1 < length && i < values.length) s += `${values[i]}`;
			}
			return s;
		}
	},
	{ fromCharCode: 1, fromCodePoint: 1, raw: 1 }
);

const string_of = (x, what) => {
	if (typeof x === 'string') return x;
	if ($is(x, 'String')) return $slot(x, 0);
	$typeError(`String.prototype.${what} requires that 'this' be a String`);
};
const no_pattern = (x, what) => {
	if ($isObject(x)) {
		const m = x[$$match];
		if (m === undefined ? $is(x, 'RegExp') : m)
			$typeError(`First argument to String.prototype.${what} must not be a regular expression`);
	}
	return `${x}`;
};
/** The method of a pattern for this symbol, if it has one. */
const pattern_method = (x, symbol) => {
	if (!$isObject(x)) return undefined;
	const f = x[symbol];
	if (f === undefined || f === null) return undefined;
	if (!$isCallable(f)) $notFunction(f);
	return f;
};

/** Puts together what replaces a match. `$` followed by something stands for a part of it. */
function fill_in(text, s, at, found, groups, names) {
	let i = $indexOf(text, '$', 0);
	if (i < 0) return text;
	let out = '',
		from = 0;
	for (; i >= 0 && i + 1 < text.length; i = $indexOf(text, '$', from)) {
		out += $sub(text, from, i);
		const c = text[i + 1],
			d = $charCode(text, i + 1) - 48;
		from = i + 2;
		if (c === '$') out += '$';
		else if (c === '&') out += found;
		else if (c === '`') out += $sub(s, 0, at);
		else if (c === "'") out += $sub(s, $min(at + found.length, s.length), s.length);
		else if (d >= 0 && d <= 9) {
			let n = d;
			const e = i + 2 < text.length ? $charCode(text, i + 2) - 48 : -1;
			if (e >= 0 && e <= 9 && n * 10 + e >= 1 && n * 10 + e <= groups.length) {
				n = n * 10 + e;
				from++;
			}
			if (n >= 1 && n <= groups.length) {
				if (groups[n - 1] !== undefined) out += groups[n - 1];
			} else out += $sub(text, i, from);
		} else if (c === '<' && names !== undefined) {
			const end = $indexOf(text, '>', from);
			if (end < 0) out += '$<';
			else {
				const x = names[$sub(text, from, end)];
				if (x !== undefined) out += `${x}`;
				from = end + 1;
			}
		} else {
			out += '$';
			from = i + 1;
		}
	}
	return out + $sub(text, from, text.length);
}

const pad = (s, length, filler, front) => {
	length = $toLength(length);
	if (length <= s.length) return s;
	const f = filler === undefined ? ' ' : `${filler}`;
	if (f === '') return s;
	const missing = length - s.length,
		fill = $sub($repeat(f, $toInteger(missing / f.length) + 1), 0, missing);
	return front ? fill + s : s + fill;
};
const quoted = (s) => {
	let out = '',
		from = 0;
	for (let i = $indexOf(s, '"', 0); i >= 0; i = $indexOf(s, '"', from)) {
		out += $sub(s, from, i) + '&quot;';
		from = i + 1;
	}
	return out + $sub(s, from, s.length);
};
const tag = (s, what, name, attribute, value) => {
	s = text_of_this(s, what);
	let open = `<${name}`;
	if (attribute !== undefined) open += ` ${attribute}="${quoted(`${value}`)}"`;
	return `${open}>${s}</${name}>`;
};
const code_point = (s, i) => {
	const a = $charCode(s, i);
	if (a < 0xd800 || a > 0xdbff || i + 1 === s.length) return a;
	const b = $charCode(s, i + 1);
	return b < 0xdc00 || b > 0xdfff ? a : (a - 0xd800) * 1024 + b - 0xdc00 + 0x10000;
};

$methods(
	$$StringPrototype,
	{
		anchor(name) {
			return tag(this, 'anchor', 'a', 'name', name);
		},
		at(index) {
			const s = text_of_this(this, 'at'),
				i = $toInteger(index),
				k = i < 0 ? s.length + i : i;
			return k < 0 || k >= s.length ? undefined : s[k];
		},
		big() {
			return tag(this, 'big', 'big');
		},
		blink() {
			return tag(this, 'blink', 'blink');
		},
		bold() {
			return tag(this, 'bold', 'b');
		},
		charAt(index) {
			const s = text_of_this(this, 'charAt'),
				i = $toInteger(index);
			return i < 0 || i >= s.length ? '' : s[i];
		},
		charCodeAt(index) {
			const s = text_of_this(this, 'charCodeAt'),
				i = $toInteger(index);
			return i < 0 || i >= s.length ? NaN : $charCode(s, i);
		},
		codePointAt(index) {
			const s = text_of_this(this, 'codePointAt'),
				i = $toInteger(index);
			return i < 0 || i >= s.length ? undefined : code_point(s, i);
		},
		concat(...others) {
			let s = text_of_this(this, 'concat');
			for (let i = 0; i < others.length; i++) s += `${others[i]}`;
			return s;
		},
		endsWith(search, end) {
			const s = text_of_this(this, 'endsWith'),
				t = no_pattern(search, 'endsWith'),
				last = end === undefined ? s.length : $min($max($toInteger(end), 0), s.length);
			return last >= t.length && $sub(s, last - t.length, last) === t;
		},
		fontcolor(color) {
			return tag(this, 'fontcolor', 'font', 'color', color);
		},
		fontsize(size) {
			return tag(this, 'fontsize', 'font', 'size', size);
		},
		fixed() {
			return tag(this, 'fixed', 'tt');
		},
		includes(search, start) {
			const s = text_of_this(this, 'includes'),
				t = no_pattern(search, 'includes');
			return $indexOf(s, t, $min($max($toInteger(start), 0), s.length)) >= 0;
		},
		indexOf(search, start) {
			const s = text_of_this(this, 'indexOf'),
				t = `${search}`;
			return $indexOf(s, t, $min($max($toInteger(start), 0), s.length));
		},
		italics() {
			return tag(this, 'italics', 'i');
		},
		lastIndexOf(search, start) {
			const s = text_of_this(this, 'lastIndexOf'),
				t = `${search}`,
				n = $toNumber(start),
				i = n !== n ? Infinity : $toInteger(n);
			return $lastIndexOf(s, t, $min($max(i, 0), s.length));
		},
		link(url) {
			return tag(this, 'link', 'a', 'href', url);
		},
		localeCompare(other, locales, options) {
			const s = text_of_this(this, 'localeCompare');
			return locale_compare(s, `${other}`, locales, options);
		},
		match(pattern) {
			check_there(this, 'String.prototype.match');
			const f = pattern_method(pattern, $$match);
			if (f !== undefined) return $call(f, pattern, this);
			const s = `${this}`;
			return make_regexp(pattern === undefined ? '' : `${pattern}`, '')[$$match](s);
		},
		matchAll(pattern) {
			check_there(this, 'String.prototype.matchAll');
			if ($isObject(pattern)) {
				const m = pattern[$$match];
				if (m === undefined ? $is(pattern, 'RegExp') : m) {
					const flags = pattern.flags;
					check_there(flags, 'String.prototype.matchAll');
					if ($indexOf(`${flags}`, 'g', 0) < 0) $typeError('String.prototype.matchAll called with a non-global RegExp argument');
				}
			}
			const f = pattern_method(pattern, $$matchAll);
			if (f !== undefined) return $call(f, pattern, this);
			const s = `${this}`;
			return make_regexp(pattern === undefined ? '' : `${pattern}`, 'g')[$$matchAll](s);
		},
		normalize(form) {
			const s = text_of_this(this, 'normalize'),
				f = form === undefined ? 'NFC' : `${form}`;
			if (f !== 'NFC' && f !== 'NFD' && f !== 'NFKC' && f !== 'NFKD')
				$rangeError('The normalization form should be one of NFC, NFD, NFKC, NFKD.');
			return $normalize(s, f);
		},
		padEnd(length, filler) {
			return pad(text_of_this(this, 'padEnd'), length, filler, false);
		},
		padStart(length, filler) {
			return pad(text_of_this(this, 'padStart'), length, filler, true);
		},
		repeat(count) {
			const s = text_of_this(this, 'repeat'),
				n = $toInteger(count);
			if (n < 0 || n === Infinity) $rangeError(`Invalid count value: ${$show(count)}`);
			return n === 0 || s === '' ? '' : $repeat(s, n);
		},
		replace(pattern, by) {
			check_there(this, 'String.prototype.replace');
			const f = pattern_method(pattern, $$replace);
			if (f !== undefined) return $call(f, pattern, this, by);
			const s = `${this}`,
				t = `${pattern}`,
				call = $isCallable(by);
			if (!call) by = `${by}`;
			const at = $indexOf(s, t, 0);
			if (at < 0) return s;
			return (
				$sub(s, 0, at) + (call ? `${by(t, at, s)}` : fill_in(by, s, at, t, [], undefined)) + $sub(s, at + t.length, s.length)
			);
		},
		replaceAll(pattern, by) {
			check_there(this, 'String.prototype.replaceAll');
			if ($isObject(pattern)) {
				const m = pattern[$$match];
				if (m === undefined ? $is(pattern, 'RegExp') : m) {
					const flags = pattern.flags;
					check_there(flags, 'String.prototype.replaceAll');
					if ($indexOf(`${flags}`, 'g', 0) < 0)
						$typeError('String.prototype.replaceAll called with a non-global RegExp argument');
				}
			}
			const f = pattern_method(pattern, $$replace);
			if (f !== undefined) return $call(f, pattern, this, by);
			const s = `${this}`,
				t = `${pattern}`,
				call = $isCallable(by),
				found = [];
			if (!call) by = `${by}`;
			for (
				let at = $indexOf(s, t, 0);
				at >= 0;
				at = at + $max(t.length, 1) > s.length ? -1 : $indexOf(s, t, at + $max(t.length, 1))
			)
				$push(found, at);
			let out = '',
				from = 0;
			for (let i = 0; i < found.length; i++) {
				const at = found[i];
				out += $sub(s, from, at) + (call ? `${by(t, at, s)}` : fill_in(by, s, at, t, [], undefined));
				from = at + t.length;
			}
			return out + $sub(s, from, s.length);
		},
		search(pattern) {
			check_there(this, 'String.prototype.search');
			const f = pattern_method(pattern, $$search);
			if (f !== undefined) return $call(f, pattern, this);
			const s = `${this}`;
			return make_regexp(pattern === undefined ? '' : `${pattern}`, '')[$$search](s);
		},
		slice(start, end) {
			const s = text_of_this(this, 'slice'),
				from = place(start, s.length, 0),
				last = place(end, s.length, s.length);
			return from >= last ? '' : $sub(s, from, last);
		},
		small() {
			return tag(this, 'small', 'small');
		},
		split(separator, limit) {
			check_there(this, 'String.prototype.split');
			const f = pattern_method(separator, $$split);
			if (f !== undefined) return $call(f, separator, this, limit);
			const s = `${this}`,
				most = limit === undefined ? 4294967295 : $toNumber(limit) >>> 0,
				t = `${separator}`,
				out = [];
			if (most === 0) return out;
			if (separator === undefined) return [s];
			if (s === '') {
				if (t !== '') $push(out, s);
				return out;
			}
			if (t === '') {
				for (let i = 0; i < s.length && i < most; i++) $push(out, s[i]);
				return out;
			}
			let from = 0;
			for (let at = $indexOf(s, t, 0); at >= 0; at = $indexOf(s, t, from)) {
				$push(out, $sub(s, from, at));
				if (out.length >= most) return out;
				from = at + t.length;
			}
			$push(out, $sub(s, from, s.length));
			return out;
		},
		strike() {
			return tag(this, 'strike', 'strike');
		},
		sub() {
			return tag(this, 'sub', 'sub');
		},
		substr(start, length) {
			const s = text_of_this(this, 'substr'),
				from = place(start, s.length, 0),
				n = length === undefined ? s.length : $toInteger(length),
				last = $min(from + $max(n, 0), s.length);
			return from >= last ? '' : $sub(s, from, last);
		},
		substring(start, end) {
			const s = text_of_this(this, 'substring'),
				a = $min($max($toInteger(start), 0), s.length),
				b = end === undefined ? s.length : $min($max($toInteger(end), 0), s.length);
			return $sub(s, $min(a, b), $max(a, b));
		},
		sup() {
			return tag(this, 'sup', 'sup');
		},
		startsWith(search, start) {
			const s = text_of_this(this, 'startsWith'),
				t = no_pattern(search, 'startsWith'),
				from = $min($max($toInteger(start), 0), s.length);
			return from + t.length <= s.length && $sub(s, from, from + t.length) === t;
		},
		toString() {
			return string_of(this, 'toString');
		},
		trim() {
			return $trim(text_of_this(this, 'trim'), 3);
		},
		trimStart() {
			return $trim(text_of_this(this, 'trimStart'), 1);
		},
		trimEnd() {
			return $trim(text_of_this(this, 'trimEnd'), 2);
		},
		toLocaleLowerCase(locales) {
			return locale_case(text_of_this(this, 'toLocaleLowerCase'), locales, false);
		},
		toLocaleUpperCase(locales) {
			return locale_case(text_of_this(this, 'toLocaleUpperCase'), locales, true);
		},
		toLowerCase() {
			return $lower(text_of_this(this, 'toLowerCase'));
		},
		toUpperCase() {
			return $upper(text_of_this(this, 'toUpperCase'));
		},
		valueOf() {
			return string_of(this, 'valueOf');
		},
		isWellFormed() {
			const s = text_of_this(this, 'isWellFormed');
			return $wellFormed(s) === s;
		},
		toWellFormed() {
			return $wellFormed(text_of_this(this, 'toWellFormed'));
		},
		[$$iterator]() {
			return make_iterator($$StringIteratorPrototype, 'String Iterator', text_of_this(this, 'Symbol.iterator'), 0);
		}
	},
	{
		concat: 1,
		endsWith: 1,
		includes: 1,
		indexOf: 1,
		lastIndexOf: 1,
		localeCompare: 1,
		normalize: 0,
		padEnd: 1,
		padStart: 1,
		startsWith: 1,
		toLocaleLowerCase: 0,
		toLocaleUpperCase: 0,
		at: 1
	}
);
$define($$StringPrototype, 'trimLeft', $$StringPrototype.trimStart, 5);
$define($$StringPrototype, 'trimRight', $$StringPrototype.trimEnd, 5);

$$StringIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$StringIteratorPrototype, {
	next() {
		check_iterator(this, 'String Iterator');
		const s = $slot(this, 1),
			i = $slot(this, 2);
		if (s === undefined || i >= s.length) {
			$setSlot(this, 1, undefined);
			return { value: undefined, done: true };
		}
		const n = code_point(s, i) > 0xffff ? 2 : 1;
		$setSlot(this, 2, i + n);
		return { value: $sub(s, i, i + n), done: false };
	}
});
$define($$StringIteratorPrototype, $$toStringTag, 'String Iterator', 4);
