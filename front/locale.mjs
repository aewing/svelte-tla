// V8's answers about languages and regions. engine/lib/15-locale.js asks them, and has checked the arguments before.
//
// The first line of a question is JSON that describes an object of `Intl`, or is a question by itself. A second line has the
// name of a method and its arguments. An answer is `[1, value]`, `[]` for undefined, or the kind and message of an error.
//
// Where V8 does not do what the standard says, the answer is put right here. Each such place says what is wrong.
import { duration_parts } from './duration.mjs';

const range = (message) => {
	throw new RangeError(message);
};

// Time zones. V8 gives a zone the name that it likes best, where the standard keeps the given one, and it accepts names that
// are in no list of zones.

function zone_name(zone) {
	new Intl.DateTimeFormat('en', { timeZone: zone });
	try {
		return Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(zone).timeZoneId;
	} catch {
		range(`Invalid time zone specified: ${zone}`);
	}
}

// Language tags. V8 takes "yes" for "true" in all keywords, but only these have it as another name for "true".

const YES = new Set(['kb', 'kc', 'kh', 'kk', 'kn']),
	HIDDEN = 'zyesz';
/** Hides a "yes" from V8 that has to stay as it is. */
function hide(tag) {
	const parts = tag.split('-'),
		low = parts.map((p) => p.toLowerCase()),
		end = low.indexOf('x') < 0 ? parts.length : low.indexOf('x');
	let i = low.indexOf('u');
	if (i < 1 || i >= end) return tag;
	for (i++; i < end && low[i].length > 1; i++)
		if (low[i] === 'yes' && low[i - 1].length === 2 && !YES.has(low[i - 1]) && (i + 1 >= end || low[i + 1].length < 3))
			parts[i] = HIDDEN;
	return parts.join('-');
}
const show = (text) => text?.replaceAll(HIDDEN, 'yes');

/** A tag without its keyword for the clock, unless that says the same as `clock`. */
function without_clock(tag, clock) {
	const parts = tag.split('-'),
		end = parts.indexOf('x') < 0 ? parts.length : parts.indexOf('x'),
		u = parts.indexOf('u'),
		at = parts.indexOf('hc', u);
	if (u < 1 || at < 0 || at >= end || parts[at + 1] === clock) return tag;
	let to = at + 1;
	while (to < end && parts[to].length > 2) to++;
	const only = u + 1 === at && (to >= end || parts[to].length === 1);
	parts.splice(only ? u : at, to - (only ? u : at));
	return parts.join('-');
}

/** V8 gives "true" for a keyword without a value, and keeps capitals in values that it does not know. */
const keyword = (value) => (value === 'true' ? '' : show(value?.toLowerCase()));
const variants_of = (l) =>
	l.baseName
		.split('-')
		.slice(1 + (l.script !== undefined) + (l.region !== undefined))
		.join('-') || undefined;
const facts = (l) => ({
	tag: show(l.toString()),
	baseName: l.baseName,
	language: l.language,
	script: l.script,
	region: l.region,
	variants: variants_of(l),
	calendar: keyword(l.calendar),
	collation: keyword(l.collation),
	firstDayOfWeek: keyword(l.firstDayOfWeek),
	hourCycle: l.hourCycle,
	caseFirst: keyword(l.caseFirst),
	numeric: l.numeric,
	numberingSystem: keyword(l.numberingSystem)
});
/** V8 does not know the option `variants` yet. */
function make_locale(tag, { language, script, region, variants, ...rest }) {
	let l = new Intl.Locale(hide(tag), { language, script, region });
	if (variants !== undefined)
		l = new Intl.Locale(
			[l.language, l.script, l.region, variants].filter((x) => x !== undefined).join('-') + l.toString().slice(l.baseName.length)
		);
	for (const name of ['calendar', 'collation', 'firstDayOfWeek', 'numberingSystem']) {
		if (rest[name] === undefined) continue;
		rest[name] = rest[name].toLowerCase();
		if (rest[name] === 'yes') rest[name] = HIDDEN;
	}
	return facts(new Intl.Locale(l, rest));
}

// What is usual for a locale

/** The digits of a language's own script, from the numbering systems of CLDR. V8 only names the usual ones. */
const OWN_DIGITS = {
	ar: 'arab',
	as: 'beng',
	bho: 'deva',
	bn: 'beng',
	ccp: 'cakm',
	dz: 'tibt',
	fa: 'arabext',
	gu: 'gujr',
	hi: 'deva',
	hnj: 'hmnp',
	ja: 'hanidec',
	km: 'khmr',
	kn: 'knda',
	kok: 'deva',
	ks: 'arabext',
	lo: 'laoo',
	lrc: 'arabext',
	mai: 'deva',
	ml: 'mlym',
	mni: 'beng',
	mr: 'deva',
	my: 'mymr',
	mzn: 'arabext',
	ne: 'deva',
	or: 'orya',
	pa: 'guru',
	ps: 'arabext',
	sa: 'deva',
	sat: 'olck',
	sd: 'arab',
	ta: 'tamldec',
	te: 'telu',
	th: 'thai',
	ur: 'arabext',
	yue: 'hanidec',
	zh: 'hanidec'
};
/** Kinds of writing that are not scripts of their own in Unicode, and which way they run. */
const KINDS = {
	Hans: 'ltr',
	Hant: 'ltr',
	Hanb: 'ltr',
	Jpan: 'ltr',
	Kore: 'ltr',
	Hrkt: 'ltr',
	Jamo: 'ltr',
	Latf: 'ltr',
	Latg: 'ltr',
	Cyrs: 'ltr',
	Aran: 'rtl',
	Syre: 'rtl',
	Syrj: 'rtl',
	Syrn: 'rtl'
};
const DIRECTIONLESS = new Set(['Zyyy', 'Zinh', 'Zzzz', 'Brai']);
const is_script = (s) => {
	try {
		new RegExp(`\\p{Script=${s}}`, 'u');
		return true;
	} catch {
		return false;
	}
};

const locale_methods = {
	maximize: (l) => facts(l.maximize()),
	minimize: (l) => facts(l.minimize()),
	getCollations: (l) => (l.collation === 'true' || l.collation === '' ? [''] : l.getCollations()),
	getNumberingSystems(l) {
		if (l.numberingSystem !== undefined) return [keyword(l.numberingSystem)];
		return [...new Set([...l.getNumberingSystems(), ...(OWN_DIGITS[l.language] !== undefined ? [OWN_DIGITS[l.language]] : [])])];
	},
	/** V8 says "ltr" for every kind of writing that it does not know. */
	getTextInfo(l) {
		const script = l.script ?? l.maximize().script;
		if (script === undefined || DIRECTIONLESS.has(script)) return {};
		if (Object.hasOwn(KINDS, script)) return { direction: KINDS[script] };
		return is_script(script) ? { direction: new Intl.Locale(`und-${script}`).getTextInfo().direction } : {};
	}
};
/** V8 does not look for the region in the subdivision, such as "gbeng" for England. */
function with_region(l) {
	if (l.region !== undefined) return l;
	const sd = /-u-(?:.*-)?sd-([a-z]{2}|\d{3})[a-z\d]{1,4}(?:-|$)/.exec(l.toString())?.[1];
	return sd === undefined ? l : new Intl.Locale(l, { region: sd });
}

// Lists. V8 leaves out currencies that it has names for, and zones that only have an offset.

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const lists = {
	currency() {
		const names = new Intl.DisplayNames('en', { type: 'currency', fallback: 'none' });
		return LETTERS.flatMap((a) => LETTERS.flatMap((b) => LETTERS.map((c) => a + b + c))).filter((c) => names.of(c) !== undefined);
	},
	timeZone: () =>
		[
			...new Set([
				...Intl.supportedValuesOf('timeZone'),
				'UTC',
				...Array.from({ length: 12 }, (_, i) => `Etc/GMT+${i + 1}`),
				...Array.from({ length: 14 }, (_, i) => `Etc/GMT-${i + 1}`)
			])
		].sort()
};

// Objects

const made = new Map();
/** The object that a line describes. Making one takes long, so they are kept. */
function object_of(line, [kind, locales, options]) {
	let o = made.get(line);
	if (o === undefined) {
		if (made.size > 5000) made.clear();
		let used = options;
		if (kind === 'DateTimeFormat' && (options.hour12 !== undefined || options.hourCycle !== undefined)) {
			// An option goes before what the tag says about the clock, but V8 mixes both.
			locales = locales.map((tag) => without_clock(tag, options.hour12 === undefined ? options.hourCycle : undefined));
			// A clock of 12 hours begins with 0 in Japan, and not with 12 as V8 has it.
			const language = new Intl.DateTimeFormat(locales).resolvedOptions().locale.split('-')[0];
			if (options.hour12 !== undefined)
				used = { ...options, hour12: undefined, hourCycle: !options.hour12 ? 'h23' : language === 'ja' ? 'h11' : 'h12' };
		}
		made.set(line, (o = new Intl[kind](locales, used)));
	}
	return o;
}

/** Numbers and texts come as text that begins with what they are. A `d` is the text of a number, which is read exactly. */
function argument(x) {
	if (typeof x !== 'string') return x;
	const s = x.slice(1);
	if (x[0] === 'n') return Number(s);
	if (x[0] === 'b') return BigInt(s);
	if (x[0] === 's') return s;
	// V8 does not see that a text in another base than ten is too large.
	const n = Number(s);
	return !Number.isFinite(n) ? n : /^\s*0[xob]/i.test(s) ? BigInt(s.trim()) : s;
}

/** V8 only finds the plural for numbers. This gives one with the same plural as a big number or a text. */
function plural_number(rules, x) {
	if (typeof x === 'number') return x;
	const o = rules.resolvedOptions();
	if (o.notation !== 'standard') return Number(x);
	const options = { useGrouping: false, numberingSystem: 'latn' };
	for (const k of Object.keys(o)) if (/Digits$|^rounding|^trailing/.test(k)) options[k] = o[k];
	const [, sign, whole, rest] = /^(-?)(\d+)(.*)$/.exec(new Intl.NumberFormat('en', options).format(x)) ?? [];
	if (whole === undefined) return Number(x);
	// No rule looks at more than the last six digits, and whether there are others.
	return Number(`${sign}${whole.length > 9 ? `1${whole.slice(-8)}` : whole}${rest}`);
}

const text_of = (parts) => parts.map((p) => p.value).join('');
const methods = {
	/** Where the segments begin, and for words whether they are like a word. */
	Segmenter: {
		segments: (o, text) => Array.from(o.segment(text), (s) => (s.isWordLike === undefined ? [s.index] : [s.index, +s.isWordLike]))
	},
	PluralRules: {
		select: (o, x) => o.select(plural_number(o, x)),
		selectRange: (o, x, y) => o.selectRange(plural_number(o, x), plural_number(o, y))
	},
	DateTimeFormat: { resolvedOptions: (o, { timeZone }) => ({ ...o.resolvedOptions(), timeZone }) },
	DurationFormat: { format: (o, d) => text_of(duration_parts(o, d)), formatToParts: duration_parts }
};

const questions = {
	canonical: (tag) => show(Intl.getCanonicalLocales(hide(tag))[0]),
	supported: (kind, locales, options) => Intl[kind].supportedLocalesOf(locales, options),
	values: (key) => (Object.hasOwn(lists, key) ? lists[key]() : Intl.supportedValuesOf(key)),
	zone: zone_name,
	digits: (currency) => new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits,
	case: (tag, up, text) => (up ? text.toLocaleUpperCase(tag) : text.toLocaleLowerCase(tag)),
	locale: make_locale,
	'of locale'(tag, method) {
		const l = new Intl.Locale(hide(tag)),
			own = locale_methods[method];
		return own ? own(l) : (method === 'getTimeZones' ? l : with_region(l))[method]();
	}
};

export function answer_about_language(text) {
	const [first, second] = text.split('\n'),
		about = JSON.parse(first);
	try {
		let value;
		if (second === undefined) value = questions[about[0]](...about.slice(1));
		else {
			const o = object_of(first, about),
				[method, ...rest] = JSON.parse(second),
				own = methods[about[0]]?.[method];
			value = own ? own(o, ...rest.map(argument), about[2]) : o[method](...rest.map(argument));
		}
		return JSON.stringify(value === undefined ? [] : [1, value]);
	} catch (e) {
		return JSON.stringify([e.name, e.message]);
	}
}
