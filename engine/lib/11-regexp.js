// Slots of a regular expression: its source, its compiled form, and its flags as bits.
const GLOBAL = 1,
	STICKY = 2;

const is_regexp = (x) => {
	if (!$isObject(x)) return false;
	const m = x[$$match];
	return m === undefined ? $is(x, 'RegExp') : !!m;
};
const flag_letters = [
	['d', 4],
	['g', 1],
	['i', 8],
	['m', 16],
	['s', 32],
	['u', 64],
	['v', 128],
	['y', 2]
];
const own_flags = (r) => {
	const bits = $regexpFlags(r);
	let s = '';
	for (let i = 0; i < 8; i++) if (bits & flag_letters[i][1]) s += flag_letters[i][0];
	return s;
};
const set_up = (r, pattern, flags) => {
	$setRegexp(r, pattern === undefined ? '' : `${pattern}`, flags === undefined ? '' : `${flags}`);
	r.lastIndex = 0;
	return r;
};
function make_regexp(pattern, flags) {
	return set_up($newRegexp($$RegExpPrototype), pattern, flags);
}

function RegExp(pattern, flags) {
	const like = is_regexp(pattern);
	let target = new.target;
	if (target === undefined) {
		target = $$RegExp;
		if (like && flags === undefined && pattern.constructor === target) return pattern;
	}
	let source = pattern,
		used = flags;
	if ($is(pattern, 'RegExp')) {
		source = $slot(pattern, 0);
		if (flags === undefined) used = own_flags(pattern);
	} else if (like) {
		source = pattern.source;
		if (flags === undefined) used = pattern.flags;
	}
	return set_up($newRegexp($protoFrom(target, 'RegExpPrototype')), source, used);
}
$$RegExp = RegExp;
$$RegExpPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(RegExp, 2, $$RegExpPrototype);
$methods(RegExp, {
	escape(text) {
		if (typeof text !== 'string') $typeError('Input argument must be a string');
		return $escapeRegexp(text);
	},
	get [$$species]() {
		return this;
	}
});

// Browsers keep parts of the last match on RegExp itself. The standard does not know about this. Remembering the last match
// makes states differ that are the same for all else, so a run only does it if it is told to. If it is not, asking refuses.
let last_match = null,
	last_text = '',
	last_input = '';
const remember = (s, m) => {
	last_match = m;
	last_text = s;
	last_input = s;
};
/** The part of the text that a group of the last match has. Group 0 is all of it. */
const last_group = (n) => {
	if (last_match === null || n >= $matchCount(last_match)) return '';
	const from = $matchEdge(last_match, n * 2);
	return from === undefined ? '' : $sub(last_text, from, $matchEdge(last_match, n * 2 + 1));
};
function last_property(names, read, write) {
	for (let i = 0; i < names.length; i++) {
		const name = names[i],
			get = $anonymous(() => {
				if (!$keepsMatches()) $refuse(`RegExp.${name}`);
				return read();
			}),
			set = $anonymous((value) => {
				write(value);
			});
		$name(get, `get ${name}`);
		$name(set, `set ${name}`);
		$accessor(RegExp, name, get, set);
	}
}
const nothing = () => {};
last_property(
	['input', '$_'],
	() => last_input,
	(value) => {
		last_input = `${value}`;
	}
);
last_property(['lastMatch', '$&'], () => last_group(0), nothing);
last_property(
	['lastParen', '$+'],
	() => (last_match === null || $matchCount(last_match) === 1 ? '' : last_group($matchCount(last_match) - 1)),
	nothing
);
last_property(['leftContext', '$`'], () => (last_match === null ? '' : $sub(last_text, 0, $matchEdge(last_match, 0))), nothing);
last_property(
	['rightContext', "$'"],
	() => (last_match === null ? '' : $sub(last_text, $matchEdge(last_match, 1), last_text.length)),
	nothing
);
for (let i = 1; i < 10; i++) last_property([`$${i}`], () => last_group(i), nothing);

const exec_itself = (r, s) => {
	let last = $toLength(r.lastIndex);
	const moves = $regexpFlags(r) & (GLOBAL | STICKY);
	if (!moves) last = 0;
	const m = last > s.length ? null : $matchRegexp(r, s, last);
	if (m === null) {
		if (moves) r.lastIndex = 0;
		return null;
	}
	if ($keepsMatches()) remember(s, m);
	if (moves) r.lastIndex = $matchEdge(m, 1);
	return $regexpResult(r, s, m);
};
const check_regexp = (x, what) => {
	if (!$is(x, 'RegExp')) $typeError(`Method RegExp.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
const check_receiver = (x, what) => {
	if (!$isObject(x)) $typeError(`Method RegExp.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
/** Matches with whatever `exec` a regular expression has. */
const exec_with = (r, s) => {
	const exec = r.exec;
	if (exec === $$RegExpExec && $is(r, 'RegExp')) return exec_itself(r, s);
	if ($isCallable(exec)) {
		const x = $call(exec, r, s);
		if (x !== null && !$isObject(x)) $typeError(`${$show(x)} is not an object or null`);
		return x;
	}
	check_regexp(r, 'exec');
	return exec_itself(r, s);
};
const has_letter = (s, c) => $indexOf(s, c, 0) >= 0;
/** The place after the character at `i`. */
const after_character = (s, i, whole) => {
	if (!whole || i + 1 >= s.length) return i + 1;
	const c = $charCode(s, i);
	if (c < 0xd800 || c > 0xdbff) return i + 1;
	const d = $charCode(s, i + 1);
	return d < 0xdc00 || d > 0xdfff ? i + 1 : i + 2;
};
const step_on = (r, s, whole) => {
	r.lastIndex = after_character(s, $toLength(r.lastIndex), whole);
};

const flag_getter = (name, bit) => {
	const get = $anonymous(function () {
		if (!$is(this, 'RegExp')) {
			if (this === $$RegExpPrototype) return undefined;
			$typeError(
				`RegExp.prototype.${name} getter called on ${$isObject(this) ? 'non-RegExp object' : `non-object ${$show(this)}`}`
			);
		}
		return ($regexpFlags(this) & bit) !== 0;
	});
	$name(get, `get ${name}`);
	$accessor($$RegExpPrototype, name, get, undefined);
};

$methods($$RegExpPrototype, {
	exec(string) {
		check_regexp(this, 'exec');
		return exec_itself(this, `${string}`);
	}
});
$$RegExpExec = $$RegExpPrototype.exec;
flag_getter('dotAll', 32);
$methods($$RegExpPrototype, {
	get flags() {
		if (!$isObject(this)) $typeError(`RegExp.prototype.flags getter called on non-object ${$show(this)}`);
		let s = '';
		if (this.hasIndices) s += 'd';
		if (this.global) s += 'g';
		if (this.ignoreCase) s += 'i';
		if (this.multiline) s += 'm';
		if (this.dotAll) s += 's';
		if (this.unicode) s += 'u';
		if (this.unicodeSets) s += 'v';
		if (this.sticky) s += 'y';
		return s;
	}
});
flag_getter('global', 1);
flag_getter('hasIndices', 4);
flag_getter('ignoreCase', 8);
flag_getter('multiline', 16);
$methods($$RegExpPrototype, {
	get source() {
		if ($is(this, 'RegExp')) return $regexpSource(this);
		if (this === $$RegExpPrototype) return '(?:)';
		$typeError(`RegExp.prototype.source getter called on ${$isObject(this) ? 'non-RegExp object' : `non-object ${$show(this)}`}`);
	}
});
flag_getter('sticky', 2);
flag_getter('unicode', 64);
flag_getter('unicodeSets', 128);

$methods($$RegExpPrototype, {
	compile(pattern, flags) {
		check_regexp(this, 'compile');
		if (!$is(pattern, 'RegExp')) return set_up(this, pattern, flags);
		if (flags !== undefined) $typeError('Invalid regular expression flags');
		return set_up(this, $slot(pattern, 0), own_flags(pattern));
	},
	toString() {
		check_receiver(this, 'toString');
		return `/${this.source}/${this.flags}`;
	},
	test(string) {
		check_receiver(this, 'test');
		return exec_with(this, `${string}`) !== null;
	},
	[$$match](string) {
		check_receiver(this, '@@match');
		const s = `${string}`,
			flags = `${this.flags}`;
		if (!has_letter(flags, 'g')) return exec_with(this, s);
		const whole = has_letter(flags, 'u') || has_letter(flags, 'v'),
			out = [];
		this.lastIndex = 0;
		for (let r; (r = exec_with(this, s)) !== null;) {
			const text = `${r[0]}`;
			$push(out, text);
			if (text === '') step_on(this, s, whole);
		}
		return out.length ? out : null;
	},
	[$$matchAll](string) {
		check_receiver(this, '@@matchAll');
		const s = `${string}`,
			C = species(this, $$RegExp),
			flags = `${this.flags}`,
			matcher = $construct(C, C, [this, flags]);
		matcher.lastIndex = $toLength(this.lastIndex);
		const it = make_iterator($$RegExpStringIteratorPrototype, 'RegExp String Iterator', matcher, s, has_letter(flags, 'g'));
		$setSlot(it, 4, has_letter(flags, 'u') || has_letter(flags, 'v'));
		$setSlot(it, 5, false);
		return it;
	},
	[$$replace](string, by) {
		check_receiver(this, '@@replace');
		const s = `${string}`,
			call = $isCallable(by);
		if (!call) by = `${by}`;
		const flags = `${this.flags}`,
			every = has_letter(flags, 'g'),
			whole = has_letter(flags, 'u') || has_letter(flags, 'v'),
			results = [];
		if (every) this.lastIndex = 0;
		for (let r; (r = exec_with(this, s)) !== null;) {
			$push(results, r);
			if (!every) break;
			if (`${r[0]}` === '') step_on(this, s, whole);
		}
		let out = '',
			next = 0;
		for (let i = 0; i < results.length; i++) {
			const r = results[i],
				count = $max($toLength(r.length) - 1, 0),
				found = `${r[0]}`,
				at = $max($min($toInteger(r.index), s.length), 0),
				groups = [];
			for (let n = 1; n <= count; n++) {
				const c = r[n];
				$push(groups, c === undefined ? c : `${c}`);
			}
			const names = r.groups;
			let text;
			if (call) {
				const list = [found];
				for (let n = 0; n < count; n++) $push(list, groups[n]);
				$push(list, at);
				$push(list, s);
				if (names !== undefined) $push(list, names);
				text = `${$apply(by, undefined, list)}`;
			} else text = fill_in(by, s, at, found, groups, names === undefined ? names : $toObject(names));
			if (at >= next) {
				out += $sub(s, next, at) + text;
				next = at + found.length;
			}
		}
		return next >= s.length ? out : out + $sub(s, next, s.length);
	},
	[$$search](string) {
		check_receiver(this, '@@search');
		const s = `${string}`,
			before = this.lastIndex;
		if (!$sameValue(before, 0)) this.lastIndex = 0;
		const r = exec_with(this, s);
		if (!$sameValue(this.lastIndex, before)) this.lastIndex = before;
		return r === null ? -1 : r.index;
	},
	[$$split](string, limit) {
		check_receiver(this, '@@split');
		const s = `${string}`,
			C = species(this, $$RegExp),
			flags = `${this.flags}`,
			whole = has_letter(flags, 'u') || has_letter(flags, 'v');
		const splitter = $construct(C, C, [this, has_letter(flags, 'y') ? flags : `${flags}y`]),
			out = [],
			most = limit === undefined ? 0xffffffff : limit >>> 0;
		if (most === 0) return out;
		if (s.length === 0) {
			if (exec_with(splitter, s) === null) $push(out, s);
			return out;
		}
		let from = 0;
		for (let at = 0; at < s.length;) {
			splitter.lastIndex = at;
			const r = exec_with(splitter, s),
				end = r === null ? from : $min($toLength(splitter.lastIndex), s.length);
			if (r === null || end === from) {
				at = after_character(s, at, whole);
				continue;
			}
			$push(out, $sub(s, from, at));
			if (out.length === most) return out;
			from = end;
			const count = $max($toLength(r.length) - 1, 0);
			for (let i = 1; i <= count; i++) {
				$push(out, r[i]);
				if (out.length === most) return out;
			}
			at = from;
		}
		$push(out, $sub(s, from, s.length));
		return out;
	}
});

$$RegExpStringIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$RegExpStringIteratorPrototype, {
	next() {
		check_iterator(this, 'RegExp String Iterator');
		if ($slot(this, 5)) return { value: undefined, done: true };
		const matcher = $slot(this, 1),
			s = $slot(this, 2),
			r = exec_with(matcher, s);
		if (r === null) {
			$setSlot(this, 5, true);
			return { value: undefined, done: true };
		}
		if (!$slot(this, 3)) $setSlot(this, 5, true);
		else if (`${r[0]}` === '') step_on(matcher, s, $slot(this, 4));
		return { value: r, done: false };
	}
});
$define($$RegExpStringIteratorPrototype, $$toStringTag, 'RegExp String Iterator', 4);
