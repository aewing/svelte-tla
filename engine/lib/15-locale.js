// What depends on a language or a region: `Intl`, and the methods of other objects that use it.
//
// Everything a program can watch happens here: arguments are read, converted and checked in the order of the standard. The
// texts themselves come from V8, which front/locale.mjs asks. Its answers depend on nothing but the question, and each
// question is asked once. An object only keeps the question that describes it, so two that were made alike are alike.

const Intl = $make($$ObjectPrototype, 'Plain');
$define(Intl, $$toStringTag, 'Intl', 4);

/** What an answer of V8 says, which is JSON. If V8 threw an error, this throws the same. */
const said = (text) => {
	const answer = $parseJson(text, false);
	if (answer.length === 0) return undefined;
	if (answer[0] === 1) return answer[1];
	if (answer[0] === 'TypeError') $typeError(answer[1]);
	$rangeError(answer[1]);
};
/** Asks V8 something. What it is about and the question are JSON too. */
const ask_locale = (about, question) => said($askLocale(question === undefined ? about : `${about}\n${question}`));
const locale_quoted = (list) => {
	let text = '';
	for (let i = 0; i < list.length; i++) text += `${i === 0 ? '' : ','}${$quote(list[i])}`;
	return `[${text}]`;
};
const among = (list, x) => {
	for (let i = 0; i < list.length; i++) if (list[i] === x) return true;
	return false;
};

// Letters and digits in the parts of a language tag

const is_letter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const is_figure = (c) => c >= 48 && c <= 57;
const all_of = (s, low, high, letters, figures) => {
	if (s.length < low || s.length > high) return false;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (!(letters && is_letter(c)) && !(figures && is_figure(c))) return false;
	}
	return true;
};
const parts_of = (s) => {
	const parts = [];
	for (let from = 0; ;) {
		const to = $indexOf(s, '-', from);
		if (to < 0) {
			$push(parts, $sub(s, from, s.length));
			return parts;
		}
		$push(parts, $sub(s, from, to));
		from = to + 1;
	}
};
const is_type = (s) => {
	const parts = parts_of(s);
	for (let i = 0; i < parts.length; i++) if (!all_of(parts[i], 3, 8, true, true)) return false;
	return true;
};
const is_variants = (s) => {
	const parts = parts_of($lower(s)),
		seen = [];
	for (let i = 0; i < parts.length; i++) {
		const p = parts[i];
		if (!all_of(p, 5, 8, true, true) && !(all_of(p, 4, 4, true, true) && is_figure($charCode(p, 0)))) return false;
		if (among(seen, p)) return false;
		$push(seen, p);
	}
	return true;
};

// Languages

const canonical_tag = (tag) => ask_locale(`["canonical",${$quote(tag)}]`);
/** The tags that a program asks for, checked and in their usual form, without repetitions. */
function languages_of(locales) {
	const list = [];
	if (locales === undefined) return list;
	if (typeof locales === 'string') {
		$push(list, canonical_tag(locales));
		return list;
	}
	if ($brand(locales, 'Intl.Locale')) {
		$push(list, $slot(locales, 1));
		return list;
	}
	const o = $toObject(locales),
		length = $toLength(o.length);
	for (let i = 0; i < length; i++) {
		if (!(i in o)) continue;
		const x = o[i];
		if (typeof x !== 'string' && !$isObject(x)) $typeError('Language ID should be string or object.');
		const tag = $brand(x, 'Intl.Locale') ? $slot(x, 1) : canonical_tag(`${x}`);
		if (!among(list, tag)) $push(list, tag);
	}
	return list;
}
/** The question that describes an object. The language of the run comes last, for when V8 knows none of the others. */
const describe = (kind, list, r) => {
	const all = [];
	for (let i = 0; i < list.length; i++) $push(all, list[i]);
	$push(all, $setting('language'));
	return `["${kind}",${locale_quoted(all)},{${r.text}}]`;
};

// Options. Each is read once, and what was read is noted as JSON.

const options_object = (x) => {
	if (x === undefined) return { __proto__: null };
	if (!$isObject(x)) $typeError('invalid_argument');
	return x;
};
const options_coerced = (x) => (x === undefined ? { __proto__: null } : $toObject(x));
const reader = (kind, options) => ({ __proto__: null, kind, options, text: '' });
const note = (r, name, x) => {
	if (x !== undefined) r.text += `${r.text === '' ? '' : ','}"${name}":${typeof x === 'string' ? $quote(x) : x}`;
	return x;
};
const read_text = (r, name, allowed, usual) => {
	let x = r.options[name];
	if (x === undefined) return usual;
	x = `${x}`;
	if (allowed !== undefined && !among(allowed, x))
		$rangeError(`Value ${x} out of range for Intl.${r.kind} options property ${name}`);
	return note(r, name, x);
};
const read_flag = (r, name) => {
	const x = r.options[name];
	return x === undefined ? undefined : note(r, name, !!x);
};
const read_type = (r, name) => {
	const x = r.options[name];
	if (x === undefined) return undefined;
	const s = `${x}`;
	if (!is_type(s)) $rangeError(`Invalid ${name} : ${s}`);
	return note(r, name, s);
};
const number_within = (x, name, low, high, usual) => {
	if (x === undefined) return usual;
	const n = $toNumber(x);
	if (n !== n || n < low || n > high) $rangeError(`${name} value is out of range.`);
	return $toInteger(n);
};
const matchers = ['lookup', 'best fit'],
	widths = ['narrow', 'short', 'long'];
const read_matcher = (r) => {
	read_text(r, 'localeMatcher', matchers);
};

// Objects. Slots: what it is, the question that describes it, what V8 made of the options as JSON, and a function that
// belongs to it once a program has asked for that.

const locale_kind = (x, kind, what) => {
	if (!$brand(x, `Intl.${kind}`)) $typeError(`Method Intl.${kind}.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
const settle = (o, about) => {
	const text = $askLocale(`${about}\n["resolvedOptions"]`);
	said(text);
	$setSlot(o, 1, about);
	$setSlot(o, 2, text);
	return o;
};
const empty_object = (proto, kind) => make_iterator(proto, `Intl.${kind}`, undefined, undefined, undefined);
const ask_object = (o, method, args) => ask_locale($slot(o, 1), `["${method}"${args}]`);
const text_arg = (s) => `,${$quote(`s${s}`)}`;
const number_arg = (x) =>
	typeof x === 'string' ? `,${$quote(`d${x}`)}` : typeof x === 'bigint' ? `,"b${x}"` : $sameValue(x, -0) ? ',"n-0"' : `,"n${x}"`;
/** A number, a big number, or the text of a number, which V8 reads exactly. */
const exact_number = (value) => {
	const x = $toPrimitive(value, 'number');
	return typeof x === 'bigint' || typeof x === 'string' ? x : $toNumber(x);
};

function locale_class(F, kind, proto, length, methods, lengths) {
	$constructor(F, length, proto);
	$define(proto, $$toStringTag, `Intl.${kind}`, 4);
	$methods(proto, methods, lengths);
	if (kind !== 'Locale')
		$methods(
			F,
			{
				supportedLocalesOf(locales, options) {
					const list = languages_of(locales),
						r = reader(kind, options_coerced(options));
					read_matcher(r);
					return ask_locale(`["supported","${kind}",${locale_quoted(list)},{${r.text}}]`);
				}
			},
			{ supportedLocalesOf: 1 }
		);
}

// Two constructors can be called on an object that inherits from their prototype. The formatter is then put on that object.

const fallback = $symbol('IntlLegacyConstructedSymbol');
const chain = (made, target, F, self) => {
	if (target !== undefined || !$ordinaryInstance(F, self)) return made;
	$defineChecked(
		self,
		fallback,
		$toDescriptor({ __proto__: null, value: made, writable: false, enumerable: false, configurable: false })
	);
	return self;
};
const unwrap = (x, F, kind, what) => {
	if (!$isObject(x)) $typeError(`Method ${what} called on incompatible receiver ${$show(x)}`);
	const o = !$brand(x, `Intl.${kind}`) && $ordinaryInstance(F, x) ? x[fallback] : x;
	if (!$brand(o, `Intl.${kind}`)) $typeError(`Method ${what} called on incompatible receiver ${$show(x)}`);
	return o;
};
/** The function that a getter gives, always the same one for an object. */
const own_function = (o, make) => {
	let f = $slot(o, 3);
	if (f === undefined) {
		f = $anonymous(make());
		$setSlot(o, 3, f);
	}
	return f;
};

// Collator

function collator_question(locales, options) {
	const list = languages_of(locales),
		r = reader('Collator', options_coerced(options));
	read_text(r, 'usage', ['sort', 'search']);
	read_matcher(r);
	read_type(r, 'collation');
	read_flag(r, 'numeric');
	read_text(r, 'caseFirst', ['upper', 'lower', 'false']);
	read_text(r, 'sensitivity', ['base', 'accent', 'case', 'variant']);
	read_flag(r, 'ignorePunctuation');
	return describe('Collator', list, r);
}
const compare_texts = (about, a, b) => (a === b ? 0 : ask_locale(about, `["compare"${text_arg(a)}${text_arg(b)}]`));
function Collator() {
	const args = arguments,
		o = empty_object($protoFrom(new.target === undefined ? Collator : new.target, 'CollatorPrototype'), 'Collator');
	return settle(o, collator_question(args[0], args[1]));
}
$$CollatorPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(Collator, 'Collator', $$CollatorPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'Collator', 'resolvedOptions');
		return said($slot(this, 2));
	},
	get compare() {
		locale_kind(this, 'Collator', 'compare');
		const about = $slot(this, 1);
		return own_function(this, () => (a, b) => {
			const s = `${a}`;
			return compare_texts(about, s, `${b}`);
		});
	}
});

// NumberFormat

const increments = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000];
const modes = ['ceil', 'floor', 'expand', 'trunc', 'halfCeil', 'halfFloor', 'halfExpand', 'halfTrunc', 'halfEven'];
/** How many digits a number gets. `usual` gives the least and the most digits after the point. */
function read_digits(r, usual, notation) {
	const o = r.options;
	note(r, 'minimumIntegerDigits', number_within(o.minimumIntegerDigits, 'minimumIntegerDigits', 1, 21, 1));
	let least = o.minimumFractionDigits,
		most = o.maximumFractionDigits,
		few = o.minimumSignificantDigits,
		many = o.maximumSignificantDigits;
	const by = note(r, 'roundingIncrement', number_within(o.roundingIncrement, 'roundingIncrement', 1, 5000, 1));
	if (!among(increments, by)) $rangeError('roundingIncrement value is out of range.');
	read_text(r, 'roundingMode', modes);
	const priority = read_text(r, 'roundingPriority', ['auto', 'morePrecision', 'lessPrecision'], 'auto');
	read_text(r, 'trailingZeroDisplay', ['auto', 'stripIfInteger']);
	const has_significant = few !== undefined || many !== undefined,
		has_fraction = least !== undefined || most !== undefined;
	let significant = true,
		fraction = true;
	if (priority === 'auto') {
		significant = has_significant;
		if (significant || (!has_fraction && notation === 'compact')) fraction = false;
	}
	if (significant && has_significant) {
		few = note(r, 'minimumSignificantDigits', number_within(few, 'minimumSignificantDigits', 1, 21, 1));
		many = note(r, 'maximumSignificantDigits', number_within(many, 'maximumSignificantDigits', few, 21, 21));
	}
	if (fraction && has_fraction) {
		least = number_within(least, 'minimumFractionDigits', 0, 100);
		most = number_within(most, 'maximumFractionDigits', 0, 100);
		const [low, high] = usual();
		if (least === undefined) least = $min(low, most);
		else if (most === undefined) most = $max(by === 1 ? high : low, least);
		else if (least > most) $rangeError('maximumFractionDigits value is out of range.');
		note(r, 'minimumFractionDigits', least);
		note(r, 'maximumFractionDigits', most);
	}
	if (by !== 1) {
		if (priority !== 'auto' || !fraction || significant) $typeError('roundingIncrement value is invalid.');
		if (has_fraction && least !== most) $rangeError('roundingIncrement value is out of range.');
	}
}
const units = [
	'acre',
	'bit',
	'byte',
	'celsius',
	'centimeter',
	'day',
	'degree',
	'fahrenheit',
	'fluid-ounce',
	'foot',
	'gallon',
	'gigabit',
	'gigabyte',
	'gram',
	'hectare',
	'hour',
	'inch',
	'kilobit',
	'kilobyte',
	'kilogram',
	'kilometer',
	'liter',
	'megabit',
	'megabyte',
	'meter',
	'microsecond',
	'mile',
	'mile-scandinavian',
	'milliliter',
	'millimeter',
	'millisecond',
	'minute',
	'month',
	'nanosecond',
	'ounce',
	'percent',
	'petabyte',
	'pound',
	'second',
	'stone',
	'terabit',
	'terabyte',
	'week',
	'yard',
	'year'
];
const is_unit = (s) => {
	if (among(units, s)) return true;
	const at = $indexOf(s, '-per-', 0);
	return at >= 0 && among(units, $sub(s, 0, at)) && among(units, $sub(s, at + 5, s.length));
};
const notations = ['standard', 'scientific', 'engineering', 'compact'];
function number_question(locales, options) {
	const list = languages_of(locales),
		r = reader('NumberFormat', options_coerced(options));
	read_matcher(r);
	read_type(r, 'numberingSystem');
	const style = read_text(r, 'style', ['decimal', 'percent', 'currency', 'unit'], 'decimal');
	const currency = read_text(r, 'currency');
	if (currency === undefined) {
		if (style === 'currency') $typeError('Currency code is required with currency style.');
	} else if (!all_of(currency, 3, 3, true, false)) $rangeError(`Invalid currency code : ${currency}`);
	read_text(r, 'currencyDisplay', ['code', 'symbol', 'narrowSymbol', 'name']);
	read_text(r, 'currencySign', ['standard', 'accounting']);
	const unit = read_text(r, 'unit');
	if (unit === undefined) {
		if (style === 'unit') $typeError("Invalid unit argument for Intl.NumberFormat() ''");
	} else if (!is_unit(unit)) $rangeError(`Invalid unit argument for Intl.NumberFormat() '${unit}'`);
	read_text(r, 'unitDisplay', widths);
	const notation = read_text(r, 'notation', notations, 'standard');
	read_digits(
		r,
		() => {
			if (style !== 'currency' || notation !== 'standard') return [0, style === 'percent' ? 0 : 3];
			const n = ask_locale(`["digits",${$quote(currency)}]`);
			return [n, n];
		},
		notation
	);
	read_text(r, 'compactDisplay', ['short', 'long']);
	let grouping = r.options.useGrouping;
	if (grouping !== undefined) {
		if (grouping !== true) {
			if (!grouping) grouping = false;
			else {
				grouping = `${grouping}`;
				if (!among(['min2', 'auto', 'always', 'true', 'false'], grouping))
					$rangeError(`Value ${grouping} out of range for Intl.NumberFormat options property useGrouping`);
			}
		}
		if (grouping !== 'true' && grouping !== 'false') note(r, 'useGrouping', grouping);
	}
	read_text(r, 'signDisplay', ['auto', 'never', 'always', 'exceptZero', 'negative']);
	return describe('NumberFormat', list, r);
}
/** The two ends of a range of numbers. */
const number_range = (start, end) => {
	if (start === undefined || end === undefined) $typeError(`Invalid ${start === undefined ? 'start' : 'end'} : undefined`);
	const x = exact_number(start),
		y = exact_number(end);
	return `${number_arg(x)}${number_arg(y)}`;
};
function NumberFormat() {
	const args = arguments,
		o = empty_object($protoFrom(new.target === undefined ? NumberFormat : new.target, 'NumberFormatPrototype'), 'NumberFormat');
	return chain(settle(o, number_question(args[0], args[1])), new.target, NumberFormat, this);
}
$$NumberFormatPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(NumberFormat, 'NumberFormat', $$NumberFormatPrototype, 0, {
	resolvedOptions() {
		return said($slot(unwrap(this, NumberFormat, 'NumberFormat', 'Intl.NumberFormat.prototype.resolvedOptions'), 2));
	},
	get format() {
		const o = unwrap(this, NumberFormat, 'NumberFormat', 'get Intl.NumberFormat.prototype.format');
		return own_function(o, () => (value) => ask_object(o, 'format', number_arg(exact_number(value))));
	},
	formatToParts(value) {
		locale_kind(this, 'NumberFormat', 'formatToParts');
		return ask_object(this, 'formatToParts', number_arg(exact_number(value)));
	},
	formatRange(start, end) {
		locale_kind(this, 'NumberFormat', 'formatRange');
		return ask_object(this, 'formatRange', number_range(start, end));
	},
	formatRangeToParts(start, end) {
		locale_kind(this, 'NumberFormat', 'formatRangeToParts');
		return ask_object(this, 'formatRangeToParts', number_range(start, end));
	}
});

// DateTimeFormat

const clocks = ['h11', 'h12', 'h23', 'h24'],
	short_numbers = ['2-digit', 'numeric'],
	styles = ['full', 'long', 'medium', 'short'];
const date_fields = [
	['weekday', widths],
	['era', widths],
	['year', short_numbers],
	['month', ['2-digit', 'numeric', 'narrow', 'short', 'long']],
	['day', short_numbers],
	['dayPeriod', widths],
	['hour', short_numbers],
	['minute', short_numbers],
	['second', short_numbers],
	['fractionalSecondDigits', undefined],
	['timeZoneName', ['short', 'long', 'shortOffset', 'longOffset', 'shortGeneric', 'longGeneric']]
];
/** `required` is what has to be shown, a 'date', a 'time' or 'any' of them, and `defaults` what to show if nothing of it is asked for. */
function date_question(locales, options, required, defaults) {
	const list = languages_of(locales),
		r = reader('DateTimeFormat', options_coerced(options));
	read_matcher(r);
	read_type(r, 'calendar');
	read_type(r, 'numberingSystem');
	read_flag(r, 'hour12');
	read_text(r, 'hourCycle', clocks);
	let zone = r.options.timeZone;
	if (zone === undefined) zone = $setting('zone');
	else {
		zone = ask_locale(`["zone",${$quote(`${zone}`)}]`);
	}
	note(r, 'timeZone', zone);
	let explicit = false,
		date = false,
		time = false;
	for (let i = 0; i < date_fields.length; i++) {
		const name = date_fields[i][0];
		const x = i === 9 ? note(r, name, number_within(r.options[name], name, 1, 3)) : read_text(r, name, date_fields[i][1]);
		if (x === undefined) continue;
		explicit = true;
		if (i === 0 || (i >= 2 && i <= 4)) date = true;
		if (i >= 5 && i <= 9) time = true;
	}
	read_text(r, 'formatMatcher', ['basic', 'best fit']);
	const date_style = read_text(r, 'dateStyle', styles),
		time_style = read_text(r, 'timeStyle', styles);
	if (date_style !== undefined || time_style !== undefined) {
		if (explicit) $typeError('Invalid option : option');
		if (required === 'date' && time_style !== undefined) $typeError('Invalid option : timeStyle');
		if (required === 'time' && date_style !== undefined) $typeError('Invalid option : dateStyle');
	} else if (!((required !== 'time' && date) || (required !== 'date' && time))) {
		if (defaults !== 'time') {
			note(r, 'year', 'numeric');
			note(r, 'month', 'numeric');
			note(r, 'day', 'numeric');
		}
		if (defaults !== 'date') {
			note(r, 'hour', 'numeric');
			note(r, 'minute', 'numeric');
			note(r, 'second', 'numeric');
		}
	}
	return describe('DateTimeFormat', list, r);
}
const shown_time = (t) => {
	const x = clip(t);
	if (x !== x) $rangeError('Invalid time value');
	return `,"n${x}"`;
};
const date_range = (start, end) => {
	if (start === undefined || end === undefined) $typeError('Invalid time value');
	const x = $toNumber(start),
		y = $toNumber(end);
	return `${shown_time(x)}${shown_time(y)}`;
};
function DateTimeFormat() {
	const args = arguments,
		o = empty_object(
			$protoFrom(new.target === undefined ? DateTimeFormat : new.target, 'DateTimeFormatPrototype'),
			'DateTimeFormat'
		);
	return chain(settle(o, date_question(args[0], args[1], 'any', 'date')), new.target, DateTimeFormat, this);
}
$$DateTimeFormatPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(DateTimeFormat, 'DateTimeFormat', $$DateTimeFormatPrototype, 0, {
	resolvedOptions() {
		return said($slot(unwrap(this, DateTimeFormat, 'DateTimeFormat', 'Intl.DateTimeFormat.prototype.resolvedOptions'), 2));
	},
	get format() {
		const o = unwrap(this, DateTimeFormat, 'DateTimeFormat', 'get Intl.DateTimeFormat.prototype.format');
		return own_function(
			o,
			() => (date) => ask_object(o, 'format', shown_time(date === undefined ? seen_time() : $toNumber(date)))
		);
	},
	formatToParts(date) {
		locale_kind(this, 'DateTimeFormat', 'formatToParts');
		return ask_object(this, 'formatToParts', shown_time(date === undefined ? seen_time() : $toNumber(date)));
	},
	formatRange(start, end) {
		locale_kind(this, 'DateTimeFormat', 'formatRange');
		return ask_object(this, 'formatRange', date_range(start, end));
	},
	formatRangeToParts(start, end) {
		locale_kind(this, 'DateTimeFormat', 'formatRangeToParts');
		return ask_object(this, 'formatRangeToParts', date_range(start, end));
	}
});

// The others can only be constructed

const need_new = (target, kind) => {
	if (target === undefined) $typeError(`Constructor Intl.${kind} requires 'new'`);
};

function PluralRules() {
	need_new(new.target, 'PluralRules');
	const args = arguments,
		o = empty_object($protoFrom(new.target, 'PluralRulesPrototype'), 'PluralRules');
	const list = languages_of(args[0]),
		r = reader('PluralRules', options_coerced(args[1]));
	read_matcher(r);
	read_text(r, 'type', ['cardinal', 'ordinal']);
	const notation = read_text(r, 'notation', notations, 'standard');
	read_text(r, 'compactDisplay', ['short', 'long']);
	read_digits(r, () => [0, 3], notation);
	return settle(o, describe('PluralRules', list, r));
}
$$PluralRulesPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(PluralRules, 'PluralRules', $$PluralRulesPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'PluralRules', 'resolvedOptions');
		return said($slot(this, 2));
	},
	select(value) {
		locale_kind(this, 'PluralRules', 'select');
		return ask_object(this, 'select', number_arg(exact_number(value)));
	},
	selectRange(start, end) {
		locale_kind(this, 'PluralRules', 'selectRange');
		return ask_object(this, 'selectRange', number_range(start, end));
	}
});

function RelativeTimeFormat() {
	need_new(new.target, 'RelativeTimeFormat');
	const args = arguments,
		o = empty_object($protoFrom(new.target, 'RelativeTimeFormatPrototype'), 'RelativeTimeFormat');
	const list = languages_of(args[0]),
		r = reader('RelativeTimeFormat', options_coerced(args[1]));
	read_matcher(r);
	read_type(r, 'numberingSystem');
	read_text(r, 'style', widths);
	read_text(r, 'numeric', ['always', 'auto']);
	return settle(o, describe('RelativeTimeFormat', list, r));
}
const distance = (value, unit) => {
	const n = $toNumber(value),
		u = `${unit}`;
	return `${number_arg(n)}${text_arg(u)}`;
};
$$RelativeTimeFormatPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(RelativeTimeFormat, 'RelativeTimeFormat', $$RelativeTimeFormatPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'RelativeTimeFormat', 'resolvedOptions');
		return said($slot(this, 2));
	},
	format(value, unit) {
		locale_kind(this, 'RelativeTimeFormat', 'format');
		return ask_object(this, 'format', distance(value, unit));
	},
	formatToParts(value, unit) {
		locale_kind(this, 'RelativeTimeFormat', 'formatToParts');
		return ask_object(this, 'formatToParts', distance(value, unit));
	}
});

function ListFormat() {
	need_new(new.target, 'ListFormat');
	const args = arguments,
		o = empty_object($protoFrom(new.target, 'ListFormatPrototype'), 'ListFormat');
	const list = languages_of(args[0]),
		r = reader('ListFormat', options_object(args[1]));
	read_matcher(r);
	read_text(r, 'type', ['conjunction', 'disjunction', 'unit']);
	read_text(r, 'style', widths);
	return settle(o, describe('ListFormat', list, r));
}
const texts_in = (items) => {
	const list = [];
	if (items !== undefined)
		for (const x of items) {
			if (typeof x !== 'string') $typeError(`Iterable yielded ${$show(x)} which is not a string`);
			$push(list, x);
		}
	return `,${locale_quoted(list)}`;
};
$$ListFormatPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(ListFormat, 'ListFormat', $$ListFormatPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'ListFormat', 'resolvedOptions');
		return said($slot(this, 2));
	},
	format(items) {
		locale_kind(this, 'ListFormat', 'format');
		return ask_object(this, 'format', texts_in(items));
	},
	formatToParts(items) {
		locale_kind(this, 'ListFormat', 'formatToParts');
		return ask_object(this, 'formatToParts', texts_in(items));
	}
});

function DisplayNames(locales, options) {
	need_new(new.target, 'DisplayNames');
	const o = empty_object($protoFrom(new.target, 'DisplayNamesPrototype'), 'DisplayNames'),
		list = languages_of(locales);
	if (options === undefined) $typeError('invalid_argument');
	const r = reader('DisplayNames', options_object(options));
	read_matcher(r);
	read_text(r, 'style', widths);
	if (read_text(r, 'type', ['language', 'region', 'script', 'currency', 'calendar', 'dateTimeField']) === undefined)
		$typeError('invalid_argument');
	read_text(r, 'fallback', ['code', 'none']);
	read_text(r, 'languageDisplay', ['dialect', 'standard']);
	return settle(o, describe('DisplayNames', list, r));
}
$$DisplayNamesPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(DisplayNames, 'DisplayNames', $$DisplayNamesPrototype, 2, {
	resolvedOptions() {
		locale_kind(this, 'DisplayNames', 'resolvedOptions');
		return said($slot(this, 2));
	},
	of(code) {
		locale_kind(this, 'DisplayNames', 'of');
		return ask_object(this, 'of', text_arg(`${code}`));
	}
});

// DurationFormat

const spans = ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds', 'milliseconds', 'microseconds', 'nanoseconds'];
const span_styles = (i) =>
	i < 4 ? widths : i < 7 ? ['narrow', 'short', 'long', 'numeric', '2-digit'] : ['narrow', 'short', 'long', 'numeric'];
function DurationFormat() {
	need_new(new.target, 'DurationFormat');
	const args = arguments,
		o = empty_object($protoFrom(new.target, 'DurationFormatPrototype'), 'DurationFormat');
	const list = languages_of(args[0]),
		r = reader('DurationFormat', options_object(args[1]));
	read_matcher(r);
	read_type(r, 'numberingSystem');
	const base = read_text(r, 'style', ['long', 'short', 'narrow', 'digital'], 'short');
	let before = '';
	for (let i = 0; i < spans.length; i++) {
		const name = spans[i];
		let style = read_text(r, name, span_styles(i)),
			usual = 'always';
		const follows = before === 'fractional' || before === 'numeric' || before === '2-digit';
		if (style === undefined) {
			if (base === 'digital') {
				style = i < 4 ? 'short' : 'numeric';
				if (i < 4 || i > 6) usual = 'auto';
			} else if (follows) {
				style = 'numeric';
				if (i !== 5 && i !== 6) usual = 'auto';
			} else {
				style = base;
				usual = 'auto';
			}
		}
		if (style === 'numeric' && i > 6) {
			style = 'fractional';
			usual = 'auto';
		}
		const display = read_text(r, `${name}Display`, ['auto', 'always'], usual);
		if (
			(display === 'always' && style === 'fractional') ||
			(before === 'fractional' && style !== 'fractional') ||
			(follows && style !== 'fractional' && style !== 'numeric' && style !== '2-digit')
		)
			$rangeError(`Invalid option : ${name}`);
		if ((i === 5 || i === 6) && follows) style = '2-digit';
		before = style;
	}
	note(r, 'fractionalDigits', number_within(r.options.fractionalDigits, 'fractionalDigits', 0, 9));
	return settle(o, describe('DurationFormat', list, r));
}
const by_name = [
	'days',
	'hours',
	'microseconds',
	'milliseconds',
	'minutes',
	'months',
	'nanoseconds',
	'seconds',
	'weeks',
	'years'
];
const duration_arg = (x) => {
	if (typeof x === 'string') return text_arg(x);
	if (!$isObject(x)) $typeError('Temporal error: Duration argument must be Duration or string.');
	let text = '';
	for (let i = 0; i < by_name.length; i++) {
		const v = x[by_name[i]];
		if (v === undefined) continue;
		const n = $toNumber(v);
		if (!is_whole(n)) $rangeError('Temporal error: Expected finite integer.');
		text += `${text === '' ? '' : ','}"${by_name[i]}":${n === 0 ? 0 : n}`;
	}
	if (text === '') $typeError('Temporal error: Did not provide any valid Duration fields.');
	return `,{${text}}`;
};
$$DurationFormatPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(DurationFormat, 'DurationFormat', $$DurationFormatPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'DurationFormat', 'resolvedOptions');
		return said($slot(this, 2));
	},
	format(duration) {
		locale_kind(this, 'DurationFormat', 'format');
		return ask_object(this, 'format', duration_arg(duration));
	},
	formatToParts(duration) {
		locale_kind(this, 'DurationFormat', 'formatToParts');
		return ask_object(this, 'formatToParts', duration_arg(duration));
	}
});

// Segmenter

function Segmenter() {
	need_new(new.target, 'Segmenter');
	const args = arguments,
		o = empty_object($protoFrom(new.target, 'SegmenterPrototype'), 'Segmenter');
	const list = languages_of(args[0]),
		r = reader('Segmenter', options_object(args[1]));
	read_matcher(r);
	read_text(r, 'granularity', ['grapheme', 'word', 'sentence']);
	return settle(o, describe('Segmenter', list, r));
}
// The segments of a text. Slots: the question for V8, the text, and where the segments begin once somebody has asked. For
// words a second number says whether the segment is like a word.
const segments_proto = $make($$ObjectPrototype, 'Plain'),
	segment_iterator = $make($$IteratorPrototype, 'Plain');
const starts_of = (o) => {
	let list = $slot(o, 3);
	if (list === undefined) {
		list = ask_locale($slot(o, 1), `["segments"${text_arg($slot(o, 2))}]`);
		$setSlot(o, 3, list);
	}
	return list;
};
const segment_at = (o, i) => {
	const text = $slot(o, 2),
		list = starts_of(o),
		from = list[i][0],
		to = i + 1 < list.length ? list[i + 1][0] : text.length;
	const out = { segment: $sub(text, from, to), index: from, input: text };
	if (list[i].length > 1) $define(out, 'isWordLike', list[i][1] === 1, 7);
	return out;
};
$methods(
	segments_proto,
	{
		containing(index) {
			if (!$brand(this, 'Segments'))
				$typeError(`Method %SegmentsPrototype%.containing called on incompatible receiver ${$show(this)}`);
			const n = $toInteger(index);
			if (n < 0 || n >= $slot(this, 2).length) return undefined;
			const list = starts_of(this);
			let low = 0,
				high = list.length - 1;
			while (low < high) {
				const middle = $trunc((low + high + 1) / 2);
				if (list[middle][0] <= n) low = middle;
				else high = middle - 1;
			}
			return segment_at(this, low);
		},
		[$$iterator]() {
			if (!$brand(this, 'Segments'))
				$typeError(`Method %SegmentsPrototype%[Symbol.iterator] called on incompatible receiver ${$show(this)}`);
			return make_iterator(segment_iterator, 'Segment Iterator', this, 0, undefined);
		}
	},
	{ containing: 1 }
);
$methods(segment_iterator, {
	next() {
		if (!$brand(this, 'Segment Iterator'))
			$typeError(`Method %SegmentIterator.prototype%.next called on incompatible receiver ${$show(this)}`);
		const o = $slot(this, 1),
			i = $slot(this, 2);
		if (i >= starts_of(o).length) return { value: undefined, done: true };
		$setSlot(this, 2, i + 1);
		return { value: segment_at(o, i), done: false };
	}
});
$define(segment_iterator, $$toStringTag, 'Segmenter String Iterator', 4);
$$SegmenterPrototype = $make($$ObjectPrototype, 'Plain');
locale_class(Segmenter, 'Segmenter', $$SegmenterPrototype, 0, {
	resolvedOptions() {
		locale_kind(this, 'Segmenter', 'resolvedOptions');
		return said($slot(this, 2));
	},
	segment(text) {
		locale_kind(this, 'Segmenter', 'segment');
		return make_iterator(segments_proto, 'Segments', $slot(this, 1), `${text}`, undefined);
	}
});

// Locale. Slots: its tag, and what V8 says about it as JSON.

const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const wrong_locale = () => {
	$rangeError('Incorrect locale information provided');
};
const read_part = (r, name, fits) => {
	const x = read_text(r, name);
	if (x !== undefined && !fits(x)) wrong_locale();
};
const fill_locale = (o, text) => {
	$setSlot(o, 1, said(text).tag);
	$setSlot(o, 2, text);
	return o;
};
function Locale(tag, options) {
	need_new(new.target, 'Locale');
	const o = empty_object($protoFrom(new.target, 'LocalePrototype'), 'Locale');
	if (typeof tag !== 'string' && !$isObject(tag))
		$typeError("First argument to Intl.Locale constructor can't be empty or missing");
	const text = $brand(tag, 'Intl.Locale') ? $slot(tag, 1) : `${tag}`,
		r = reader('Locale', options_coerced(options)),
		usual = canonical_tag(text);
	read_part(r, 'language', (s) => all_of(s, 2, 3, true, false) || all_of(s, 5, 8, true, false));
	read_part(r, 'script', (s) => all_of(s, 4, 4, true, false));
	read_part(r, 'region', (s) => all_of(s, 2, 2, true, false) || all_of(s, 3, 3, false, true));
	read_part(r, 'variants', is_variants);
	read_part(r, 'calendar', is_type);
	read_part(r, 'collation', is_type);
	let day = r.options.firstDayOfWeek;
	if (day !== undefined) {
		day = `${day}`;
		if (day.length === 1 && $indexOf('01234567', day, 0) >= 0) day = days[$toNumber(day)];
		if (!is_type(day)) wrong_locale();
		note(r, 'firstDayOfWeek', day);
	}
	read_text(r, 'hourCycle', clocks);
	read_text(r, 'caseFirst', ['upper', 'lower', 'false']);
	read_flag(r, 'numeric');
	read_part(r, 'numberingSystem', is_type);
	return fill_locale(o, $askLocale(`["locale",${$quote(usual)},{${r.text}}]`));
}
const fact = (o, name) => {
	locale_kind(o, 'Locale', name);
	const facts = said($slot(o, 2));
	return $hasOwn(facts, name) ? facts[name] : undefined;
};
const locale_list = (o, name) => {
	locale_kind(o, 'Locale', name);
	return ask_locale(`["of locale",${$quote($slot(o, 1))},"${name}"]`);
};
const changed_locale = (o, name) => {
	locale_kind(o, 'Locale', name);
	return fill_locale(empty_object($$LocalePrototype, 'Locale'), $askLocale(`["of locale",${$quote($slot(o, 1))},"${name}"]`));
};
$$LocalePrototype = $make($$ObjectPrototype, 'Plain');
locale_class(Locale, 'Locale', $$LocalePrototype, 1, {
	toString() {
		locale_kind(this, 'Locale', 'toString');
		return $slot(this, 1);
	},
	maximize() {
		return changed_locale(this, 'maximize');
	},
	minimize() {
		return changed_locale(this, 'minimize');
	},
	get language() {
		return fact(this, 'language');
	},
	get script() {
		return fact(this, 'script');
	},
	get region() {
		return fact(this, 'region');
	},
	get variants() {
		return fact(this, 'variants');
	},
	get baseName() {
		return fact(this, 'baseName');
	},
	get calendar() {
		return fact(this, 'calendar');
	},
	get caseFirst() {
		return fact(this, 'caseFirst');
	},
	get collation() {
		return fact(this, 'collation');
	},
	get firstDayOfWeek() {
		return fact(this, 'firstDayOfWeek');
	},
	get hourCycle() {
		return fact(this, 'hourCycle');
	},
	get numeric() {
		return fact(this, 'numeric');
	},
	get numberingSystem() {
		return fact(this, 'numberingSystem');
	},
	getCalendars() {
		return locale_list(this, 'getCalendars');
	},
	getCollations() {
		return locale_list(this, 'getCollations');
	},
	getHourCycles() {
		return locale_list(this, 'getHourCycles');
	},
	getNumberingSystems() {
		return locale_list(this, 'getNumberingSystems');
	},
	getTimeZones() {
		return locale_list(this, 'getTimeZones');
	},
	getTextInfo() {
		const info = locale_list(this, 'getTextInfo');
		if (!$hasOwn(info, 'direction')) $define(info, 'direction', undefined, 7);
		return info;
	},
	getWeekInfo() {
		return locale_list(this, 'getWeekInfo');
	}
});

$methods(Intl, {
	getCanonicalLocales(locales) {
		return languages_of(locales);
	},
	supportedValuesOf(key) {
		return ask_locale(`["values",${$quote(`${key}`)}]`);
	}
});
for (const F of [
	DateTimeFormat,
	NumberFormat,
	Collator,
	PluralRules,
	RelativeTimeFormat,
	ListFormat,
	Locale,
	DisplayNames,
	Segmenter,
	DurationFormat
])
	$define(Intl, F.name, F, 5);

// What other objects use

function locale_compare(a, b, locales, options) {
	return compare_texts(collator_question(locales, options), a, b);
}
function locale_case(s, locales, up) {
	const list = languages_of(locales),
		tag = list.length > 0 ? list[0] : $setting('language');
	// English follows the rules that hold for all languages.
	if (tag === 'en' || $indexOf(tag, 'en-', 0) === 0) return up ? $upper(s) : $lower(s);
	return ask_locale(`["case",${$quote(tag)},${up},${$quote(s)}]`);
}
function locale_number(x, locales, options) {
	return ask_locale(number_question(locales, options), `["format"${number_arg(x)}]`);
}
function locale_date(t, locales, options, required, defaults) {
	if (t !== t) return 'Invalid Date';
	return ask_locale(date_question(locales, options, required, defaults), `["format",${$quote(`n${t}`)}]`);
}
