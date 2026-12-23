// Texts for durations, by the steps of the standard. V8's own texts are wrong where hours are left out of a digital clock, and
// where the parts of a second together have more digits than a number holds.

const SPANS = ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds', 'milliseconds', 'microseconds', 'nanoseconds'];
const UNIT = { seconds: 9, milliseconds: 6, microseconds: 3 };

/** The seconds, milliseconds or microseconds of a duration with all smaller parts after the point, exactly. */
function with_fraction(d, name) {
	const digits = UNIT[name],
		total = SPANS.slice(SPANS.indexOf(name)).reduce((sum, s) => sum + BigInt(d[s]) * 10n ** BigInt(UNIT[s] ?? 0), 0n);
	const size = total < 0n ? -total : total,
		one = 10n ** BigInt(digits),
		rest = String(size % one)
			.padStart(digits, '0')
			.replace(/0+$/, '');
	return total === 0n ? 0 : `${total < 0n ? '-' : ''}${size / one}${rest === '' ? '' : '.'}${rest}`;
}

/** What `format` shows for a duration, in parts. `f` is V8's formatter, which knows its options and checks the duration. */
export function duration_parts(f, given) {
	const shown = f.formatToParts(given),
		text = typeof given === 'string' ? Temporal.Duration.from(given) : given;
	const d = Object.fromEntries(SPANS.map((s) => [s, text[s] ?? 0])),
		o = f.resolvedOptions(),
		negative = SPANS.some((s) => d[s] < 0);
	if (shown.length === 0) return [];
	// Languages differ in what stands between hours and minutes.
	const colon = new Intl.DurationFormat(o.locale, { style: 'digital', numberingSystem: o.numberingSystem })
		.formatToParts({ hours: 1, minutes: 1, seconds: 1 })
		.find((p) => p.type === 'literal').value;
	const groups = [];
	let clock = false,
		signed = false;
	for (const [i, name] of SPANS.entries()) {
		const style = o[name],
			number = { numberingSystem: o.numberingSystem },
			last = name in UNIT && o[SPANS[i + 1]] === 'numeric';
		let value = d[name];
		if (last) {
			value = with_fraction(d, name);
			Object.assign(number, {
				maximumFractionDigits: o.fractionalDigits ?? 9,
				minimumFractionDigits: o.fractionalDigits ?? 0,
				roundingMode: 'trunc'
			});
		}
		// Minutes stand between hours and seconds, even if there are none.
		const between = name === 'minutes' && clock && (o.secondsDisplay === 'always' || SPANS.slice(6).some((s) => d[s] !== 0));
		if (value !== 0 || o[`${name}Display`] !== 'auto' || between) {
			// Only the first part has the sign.
			if (signed) number.signDisplay = 'never';
			else if (value === 0 && negative) value = -0;
			signed = true;
			const digital = style === 'numeric' || style === '2-digit';
			if (style === '2-digit') number.minimumIntegerDigits = 2;
			if (digital) number.useGrouping = false;
			else Object.assign(number, { style: 'unit', unit: name.slice(0, -1), unitDisplay: style });
			const parts = new Intl.NumberFormat(o.locale, number)
				.formatToParts(value)
				.map((p) => ({ type: p.type, value: p.value, unit: name.slice(0, -1) }));
			if (clock) groups.at(-1).push({ type: 'literal', value: colon }, ...parts);
			else groups.push(parts);
			if (digital) clock = true;
		}
		if (last) break;
	}
	const list = new Intl.ListFormat(o.locale, { type: 'unit', style: o.style === 'digital' ? 'short' : o.style });
	return list
		.formatToParts(groups.map((g) => g.map((p) => p.value).join('')))
		.flatMap((p) => (p.type === 'element' ? groups.shift() : [{ type: p.type, value: p.value }]));
}
