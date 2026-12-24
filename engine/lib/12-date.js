const DAY = 86400000,
	NONE = NaN;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
	MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const mod = (a, b) => {
	const r = a % b;
	return r < 0 ? r + b : r;
};
const floor_div = (a, b) => (a - mod(a, b)) / b;

/** The number of a day, counted from 1970, by the calendar. The month may be any whole number. */
const day_number = (year, month, date) => {
	const y = year + floor_div(month, 12),
		m = mod(month, 12);
	// Counting years from March puts the day that some of them have more at the end.
	const a = m < 2 ? y - 1 : y,
		era = floor_div(a, 400),
		of_era = a - era * 400,
		of_year = floor_div(153 * (m < 2 ? m + 10 : m - 2) + 2, 5);
	return era * 146097 + of_era * 365 + floor_div(of_era, 4) - floor_div(of_era, 100) + of_year - 719468 + date - 1;
};
/** Year, month, and day of the month of a day. */
const calendar = (day) => {
	const z = day + 719468,
		era = floor_div(z, 146097),
		d = z - era * 146097;
	const y = floor_div(d - floor_div(d, 1460) + floor_div(d, 36524) - floor_div(d, 146096), 365),
		n = d - (365 * y + floor_div(y, 4) - floor_div(y, 100)),
		m = floor_div(5 * n + 2, 153);
	return [y + era * 400 + (m > 9 ? 1 : 0), m > 9 ? m - 10 : m + 2, n - floor_div(153 * m + 2, 5) + 1];
};
const year_of = (t) => calendar(floor_div(t, DAY))[0],
	month_of = (t) => calendar(floor_div(t, DAY))[1],
	date_of = (t) => calendar(floor_div(t, DAY))[2];
const within_day = (t) => mod(t, DAY);
const hour_of = (t) => floor_div(within_day(t), 3600000),
	minute_of = (t) => floor_div(within_day(t), 60000) % 60,
	second_of = (t) => floor_div(within_day(t), 1000) % 60,
	ms_of = (t) => within_day(t) % 1000;
const weekday_of = (t) => mod(floor_div(t, DAY) + 4, 7);

const make_day = (year, month, date) => {
	if (!is_finite(year) || !is_finite(month) || !is_finite(date)) return NONE;
	year = $toInteger(year);
	month = $toInteger(month);
	date = $toInteger(date);
	if (year < -1000000 || year > 1000000 || month < -10000000 || month > 10000000) return NONE;
	return day_number(year, month, 1) + (date - 1);
};
const make_time = (hour, minute, second, ms) => {
	if (!is_finite(hour) || !is_finite(minute) || !is_finite(second) || !is_finite(ms)) return NONE;
	return $toInteger(hour) * 3600000 + $toInteger(minute) * 60000 + $toInteger(second) * 1000 + $toInteger(ms);
};
const make_date = (day, time) => {
	const t = day * DAY + time;
	return is_finite(t) ? t : NONE;
};
const clip = (t) => (is_finite(t) && t <= 8.64e15 && t >= -8.64e15 ? $toInteger(t) : NONE);
const to_local = (t) => t + $zoneOffset(t, false);
/** What time it is when clocks here show `t`. */
const from_local = (t) => (is_finite(t) && t <= 8.64e15 + DAY && t >= -8.64e15 - DAY ? t - $zoneOffset(t, true) : NONE);

const time_of = (d) => {
	if (!$is(d, 'Date')) $typeError('this is not a Date object.');
	return $slot(d, 0);
};
const change = (d, t) => {
	$setSlot(d, 0, t);
	return t;
};

const digits = (x, n) => {
	let s = `${x}`;
	while (s.length < n) s = `0${s}`;
	return s;
};
const year_text = (y) => (y < 0 ? `-${digits(-y, 4)}` : digits(y, 4));
const date_text = (t) => {
	const [y, m, d] = calendar(floor_div(t, DAY));
	return `${DAYS[weekday_of(t)]} ${MONTHS[m]} ${digits(d, 2)} ${year_text(y)}`;
};
const clock_text = (t) => `${digits(hour_of(t), 2)}:${digits(minute_of(t), 2)}:${digits(second_of(t), 2)}`;
/** A time between 1970 and 2037 at the same place in a year that starts on the same weekday and is as long. V8 names the time
 *  zone of all others by it. */
const like_now = (t) => {
	if (t >= 0 && t <= 2147483647000) return t;
	const [y, m, d] = calendar(floor_div(t, DAY)),
		long = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
	const like = 2008 + (((long ? 1956 : 1967) + ((weekday_of(day_number(y, 0, 1) * DAY) * 12) % 28) + 84 - 2008) % 28);
	return day_number(like, m, d) * DAY + within_day(t);
};
const zone_text = (t) => {
	const o = $trunc($zoneOffset(t, false) / 60000),
		a = o < 0 ? -o : o;
	return `GMT${o < 0 ? '-' : '+'}${digits(floor_div(a, 60), 2)}${digits(a % 60, 2)} (${$zoneName(like_now(t))})`;
};
const text_of_date = (t) => {
	if (t !== t) return 'Invalid Date';
	const l = to_local(t);
	return `${date_text(l)} ${clock_text(l)} ${zone_text(t)}`;
};
const iso_text = (t) => {
	const [y, m, d] = calendar(floor_div(t, DAY));
	return `${y < 0 ? `-${digits(-y, 6)}` : y > 9999 ? `+${digits(y, 6)}` : digits(y, 4)}-${digits(m + 1, 2)}-${digits(d, 2)}T${clock_text(t)}.${digits(ms_of(t), 3)}Z`;
};

// Reading dates, as V8 does. Text in the standard's format comes first. Whatever is left goes through rules that take almost
// anything apart into numbers and words.

const T_END = 0,
	T_NUMBER = 1,
	T_SYMBOL = 2,
	T_WORD = 3,
	T_SPACE = 4,
	T_OTHER = 5,
	T_BAD = 6;
const W_MONTH = 1,
	W_HALF = 2,
	W_ZONE = 3,
	W_TIME = 4;
const WORDS = {
	__proto__: null,
	am: [W_HALF, 0],
	pm: [W_HALF, 12],
	ut: [W_ZONE, 0],
	utc: [W_ZONE, 0],
	z: [W_ZONE, 0],
	gmt: [W_ZONE, 0],
	cdt: [W_ZONE, -5],
	cst: [W_ZONE, -6],
	edt: [W_ZONE, -4],
	est: [W_ZONE, -5],
	mdt: [W_ZONE, -6],
	mst: [W_ZONE, -7],
	pdt: [W_ZONE, -7],
	pst: [W_ZONE, -8],
	t: [W_TIME, 0]
};
for (let i = 0; i < 12; i++) WORDS[$lower(MONTHS[i])] = [W_MONTH, i + 1];

const read_date = (s) => {
	let at = 0;
	const end = s.length,
		code = () => (at < end ? $charCode(s, at) : 0);
	const space = (c) => $trim($char(c), 3) === '' && at < end;
	const scan = () => {
		if (at >= end) return { kind: T_END };
		let c = code();
		const from = at;
		if (c >= 48 && c <= 57) {
			while (code() === 48) at++;
			let n = 0;
			for (let i = 0; (c = code()) >= 48 && c <= 57; i++, at++) if (i < 9) n = n * 10 + c - 48;
			return { kind: T_NUMBER, n, size: at - from };
		}
		if (c === 58 || c === 45 || c === 43 || c === 46 || c === 41) {
			at++;
			return { kind: T_SYMBOL, symbol: $char(c) };
		}
		if (c >= 65 && !space(c)) {
			while ((c = code()) >= 65 && !space(c)) at++;
			const size = at - from,
				w = WORDS[$lower($sub(s, from, $min(from + 3, at)))];
			return w !== undefined && (size <= 3 || w[0] === W_MONTH)
				? { kind: T_WORD, word: w[0], value: w[1], size }
				: { kind: T_WORD, word: 0, value: 0, size };
		}
		if (space(c)) {
			at++;
			return { kind: T_SPACE };
		}
		if (c === 40) {
			let open = 0;
			do {
				if (c === 41) open--;
				else if (c === 40) open++;
				at++;
				c = code();
			} while (open > 0 && at < end);
			return { kind: T_OTHER };
		}
		at++;
		return { kind: T_OTHER };
	};
	let peek = scan();
	const next = () => {
		const t = peek;
		peek = scan();
		return t;
	};
	const is_symbol = (c) => peek.kind === T_SYMBOL && peek.symbol === c,
		skip = (c) => {
			if (!is_symbol(c)) return false;
			next();
			return true;
		};
	const is_sign = (t) => t.kind === T_SYMBOL && (t.symbol === '-' || t.symbol === '+'),
		fixed = (n) => peek.kind === T_NUMBER && peek.size === n;
	const is_z = () => peek.kind === T_WORD && peek.word === W_ZONE && peek.size === 1;
	const thousandths = (t) => {
		let n = t.n,
			size = $min(t.size, 9);
		if (size === 1) n *= 100;
		else if (size === 2) n *= 10;
		for (; size > 3; size--) n = $trunc(n / 10);
		return n;
	};

	const day = [],
		time = [];
	let month = 0,
		iso = false,
		half = -1,
		sign = 0,
		zone_hour = -1,
		zone_minute = -1;
	const fits = (n, low, high) => n >= low && n <= high;
	const set_zone = (hours) => {
		sign = hours < 0 ? -1 : 1;
		zone_hour = hours < 0 ? -hours : hours;
		zone_minute = 0;
	};
	const add_time = (n) => {
		if (time.length === 4) return false;
		$push(time, n);
		return true;
	};
	const finish_time = (n) => {
		add_time(n);
		while (time.length < 4) $push(time, 0);
	};
	const expects_time = (n) =>
		(time.length === 1 && fits(n, 0, 59)) || (time.length === 2 && fits(n, 0, 59)) || (time.length === 3 && fits(n, 0, 999));

	/** The standard's format. Gives the first token that does not belong to it. */
	const standard = () => {
		if (is_sign(peek)) {
			const t = next();
			if (!fixed(6)) return t;
			const y = next().n;
			if (t.symbol === '-' && y === 0) return t;
			$push(day, t.symbol === '-' ? -y : y);
		} else if (fixed(4)) $push(day, next().n);
		else return next();
		if (skip('-')) {
			if (!fixed(2) || !fits(peek.n, 1, 12)) return next();
			$push(day, next().n);
			if (skip('-')) {
				if (!fixed(2) || !fits(peek.n, 1, 31)) return next();
				$push(day, next().n);
			}
		}
		const bad = { kind: T_BAD };
		if (!(peek.kind === T_WORD && peek.word === W_TIME)) {
			if (peek.kind !== T_END) return next();
		} else {
			next();
			if (!fixed(2) || !fits(peek.n, 0, 24)) return bad;
			const last = peek.n === 24;
			$push(time, next().n);
			if (!skip(':') || !fixed(2) || !fits(peek.n, 0, last ? 0 : 59)) return bad;
			$push(time, next().n);
			if (skip(':')) {
				if (!fixed(2) || !fits(peek.n, 0, last ? 0 : 59)) return bad;
				$push(time, next().n);
				if (skip('.')) {
					if (peek.kind !== T_NUMBER || (last && peek.n > 0)) return bad;
					$push(time, thousandths(next()));
				}
			}
			if (is_z()) {
				next();
				set_zone(0);
			} else if (is_sign(peek)) {
				sign = next().symbol === '-' ? -1 : 1;
				if (fixed(4)) {
					const n = next().n;
					zone_hour = $trunc(n / 100);
					zone_minute = n % 100;
					if (!fits(zone_hour, 0, 23) || !fits(zone_minute, 0, 59)) return bad;
				} else {
					if (!fixed(2) || !fits(peek.n, 0, 23)) return bad;
					zone_hour = next().n;
					if (!skip(':') || !fixed(2) || !fits(peek.n, 0, 59)) return bad;
					zone_minute = next().n;
				}
			}
			if (peek.kind !== T_END) return bad;
		}
		if (sign === 0 && zone_hour < 0 && time.length === 0) set_zone(0);
		iso = true;
		return { kind: T_END };
	};

	let t = standard();
	if (t.kind === T_BAD) return NONE;
	let seen = day.length > 0;
	for (; t.kind !== T_END; t = next()) {
		if (t.kind === T_NUMBER) {
			seen = true;
			const n = t.n;
			if (skip(':')) {
				if (skip(':')) {
					if (time.length > 0) return NONE;
					add_time(n);
					add_time(0);
				} else {
					if (!add_time(n)) return NONE;
					skip('.');
				}
			} else if (is_symbol('.') && expects_time(n)) {
				next();
				add_time(n);
				if (peek.kind !== T_NUMBER) return NONE;
				finish_time(thousandths(next()));
			} else if (zone_hour >= 0 && zone_minute < 0 && fits(n, 0, 59)) zone_minute = n;
			else if (expects_time(n)) {
				finish_time(n);
				if (peek.kind !== T_END && peek.kind !== T_SPACE && !is_z() && !is_sign(peek)) return NONE;
			} else {
				if (day.length === 3) return NONE;
				$push(day, n);
				skip('-');
			}
		} else if (t.kind === T_WORD) {
			if (t.word === W_HALF && time.length > 0) half = t.value;
			else if (t.word === W_MONTH) {
				month = t.value;
				skip('-');
			} else if (t.word === W_ZONE && seen) set_zone(t.value);
			else if (seen || peek.kind === T_NUMBER) return NONE;
		} else if (is_sign(t) && ((zone_hour === 0 && zone_minute === 0) || time.length > 0)) {
			sign = t.symbol === '-' ? -1 : 1;
			let n = 0,
				size = 0;
			if (peek.kind === T_NUMBER) {
				size = peek.size;
				n = next().n;
			}
			seen = true;
			if (is_symbol(':')) {
				zone_hour = n;
				zone_minute = -1;
			} else if (size === 1 || size === 2) {
				zone_hour = n;
				zone_minute = 0;
			} else if (size === 3 || size === 4) {
				zone_hour = $trunc(n / 100);
				zone_minute = n % 100;
			} else return NONE;
		} else if ((is_sign(t) || (t.kind === T_SYMBOL && t.symbol === ')')) && seen) return NONE;
	}

	if (day.length === 0) return NONE;
	while (day.length < 3) $push(day, 1);
	const is_day = (n) => fits(n, 1, 31);
	let y = 0,
		m = month,
		d;
	if (month === 0) {
		if (iso || !is_day(day[0])) [y, m, d] = [day[0], day[1], day[2]];
		else [m, d, y] = [day[0], day[1], day[2]];
	} else if (!is_day(day[0])) [y, d] = [day[0], day[1]];
	else [d, y] = [day[0], day[1]];
	if (!iso) y += fits(y, 0, 49) ? 2000 : fits(y, 50, 99) ? 1900 : 0;
	if (y > 0x3fffffff || !fits(m, 1, 12) || !is_day(d)) return NONE;
	while (time.length < 4) $push(time, 0);
	if (half >= 0) {
		if (!fits(time[0], 0, 12)) return NONE;
		time[0] = (time[0] % 12) + half;
	}
	if (
		!(fits(time[0], 0, 23) && fits(time[1], 0, 59) && fits(time[2], 0, 59) && fits(time[3], 0, 999)) &&
		!(time[0] === 24 && time[1] === 0 && time[2] === 0 && time[3] === 0)
	)
		return NONE;
	const l = make_date(make_day(y, m - 1, d), make_time(time[0], time[1], time[2], time[3]));
	if (sign === 0) return clip(from_local(l));
	return clip(l - sign * (zone_hour < 0 ? 0 : zone_hour * 3600000) - sign * (zone_minute < 0 ? 0 : zone_minute * 60000));
};

/** The time that a year and more is, from arguments that were not looked at yet. */
const from_parts = (parts) => {
	const list = [NONE, 0, 1, 0, 0, 0, 0],
		n = $min(parts.length, 7);
	for (let i = 0; i < n; i++) list[i] = $toNumber(parts[i]);
	const y = $toInteger(list[0]);
	return make_date(
		make_day(list[0] === list[0] && y >= 0 && y <= 99 ? 1900 + y : list[0], list[1], list[2]),
		make_time(list[3], list[4], list[5], list[6])
	);
};

/** What the program looks at is a part of every state of a search (engine/page/02-events.js), and the time is only from then on. */
const CLOCK = 64,
	seen_time = () => ($seen(CLOCK), $outside(true), $now());
function Date(value) {
	if (new.target === undefined) return text_of_date(seen_time());
	const n = $count(arguments);
	let t;
	if (n === 0) t = seen_time();
	else if (n === 1) {
		if ($is(value, 'Date')) t = $slot(value, 0);
		else {
			const v = $toPrimitive(value);
			t = typeof v === 'string' ? read_date(v) : clip($toNumber(v));
		}
	} else t = clip(from_local(from_parts(arguments)));
	const d = $make($protoFrom(new.target, 'DatePrototype'), 'Date');
	$setSlot(d, 0, t);
	return d;
}
$$DatePrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Date, 7, $$DatePrototype);
$methods(
	Date,
	{
		now() {
			return seen_time();
		},
		parse(string) {
			return read_date(`${string}`);
		},
		UTC(year, month, date, hours, minutes, seconds, ms) {
			return clip(from_parts(arguments));
		}
	},
	{ UTC: 7 }
);

const get_part = (part, local) => (d) => {
	const t = time_of(d);
	return t !== t ? t : part(local ? to_local(t) : t);
};
const get_parts = {
	__proto__: null,
	year: get_part(year_of, true),
	month: get_part(month_of, true),
	date: get_part(date_of, true),
	hours: get_part(hour_of, true),
	minutes: get_part(minute_of, true),
	seconds: get_part(second_of, true),
	ms: get_part(ms_of, true),
	day: get_part(weekday_of, true),
	utc_year: get_part(year_of, false),
	utc_month: get_part(month_of, false),
	utc_date: get_part(date_of, false),
	utc_hours: get_part(hour_of, false),
	utc_minutes: get_part(minute_of, false),
	utc_seconds: get_part(second_of, false),
	utc_ms: get_part(ms_of, false),
	utc_day: get_part(weekday_of, false)
};

/** Sets hours and what follows them. `given` holds the arguments, and the first is for part number `first`. */
const set_time = (d, given, first, last, local) => {
	let t = time_of(d);
	const list = [],
		n = $min($count(given), last - first + 1);
	for (let i = 0; i < n; i++) $push(list, $toNumber(given[i]));
	if (n === 0) $push(list, NONE);
	if (t !== t) return t;
	if (local) t = to_local(t);
	const parts = [hour_of(t), minute_of(t), second_of(t), ms_of(t)];
	for (let i = 0; i < list.length; i++) parts[first + i] = list[i];
	t = make_date(floor_div(t, DAY), make_time(parts[0], parts[1], parts[2], parts[3]));
	return change(d, clip(local ? from_local(t) : t));
};
/** Sets the year and what follows it. */
const set_day = (d, given, first, last, local) => {
	let t = time_of(d);
	const list = [],
		n = $min($count(given), last - first + 1);
	for (let i = 0; i < n; i++) $push(list, $toNumber(given[i]));
	if (n === 0) $push(list, NONE);
	if (t !== t) {
		if (first > 0) return t;
		t = 0;
	} else if (local) t = to_local(t);
	const parts = calendar(floor_div(t, DAY));
	for (let i = 0; i < list.length; i++) parts[first + i] = list[i];
	t = make_date(make_day(parts[0], parts[1], parts[2]), within_day(t));
	return change(d, clip(local ? from_local(t) : t));
};

$methods(
	$$DatePrototype,
	{
		toString() {
			return text_of_date(time_of(this));
		},
		toDateString() {
			const t = time_of(this);
			return t !== t ? 'Invalid Date' : date_text(to_local(t));
		},
		toTimeString() {
			const t = time_of(this);
			return t !== t ? 'Invalid Date' : `${clock_text(to_local(t))} ${zone_text(t)}`;
		},
		toISOString() {
			const t = time_of(this);
			if (t !== t) $rangeError('Invalid time value');
			return iso_text(t);
		},
		toUTCString() {
			const t = time_of(this);
			if (t !== t) return 'Invalid Date';
			const [y, m, d] = calendar(floor_div(t, DAY));
			return `${DAYS[weekday_of(t)]}, ${digits(d, 2)} ${MONTHS[m]} ${year_text(y)} ${clock_text(t)} GMT`;
		},
		getDate() {
			return get_parts.date(this);
		},
		setDate(date) {
			return set_day(this, arguments, 2, 2, true);
		},
		getDay() {
			return get_parts.day(this);
		},
		getFullYear() {
			return get_parts.year(this);
		},
		setFullYear(year, month, date) {
			return set_day(this, arguments, 0, 2, true);
		},
		getHours() {
			return get_parts.hours(this);
		},
		setHours(hour, min, sec, ms) {
			return set_time(this, arguments, 0, 3, true);
		},
		getMilliseconds() {
			return get_parts.ms(this);
		},
		setMilliseconds(ms) {
			return set_time(this, arguments, 3, 3, true);
		},
		getMinutes() {
			return get_parts.minutes(this);
		},
		setMinutes(min, sec, ms) {
			return set_time(this, arguments, 1, 3, true);
		},
		getMonth() {
			return get_parts.month(this);
		},
		setMonth(month, date) {
			return set_day(this, arguments, 1, 2, true);
		},
		getSeconds() {
			return get_parts.seconds(this);
		},
		setSeconds(sec, ms) {
			return set_time(this, arguments, 2, 3, true);
		},
		getTime() {
			return time_of(this);
		},
		setTime(time) {
			time_of(this);
			return change(this, clip($toNumber(time)));
		},
		getTimezoneOffset() {
			const t = time_of(this);
			return t !== t ? t : 0 - $trunc($zoneOffset(t, false) / 60000);
		},
		getYear() {
			return get_parts.year(this) - 1900;
		},
		setYear(year) {
			let t = time_of(this);
			const y = $toNumber(year),
				whole = $toInteger(y);
			if (y !== y) return change(this, NONE);
			t = t !== t ? 0 : to_local(t);
			const [, m, d] = calendar(floor_div(t, DAY));
			return change(
				this,
				clip(from_local(make_date(make_day(whole >= 0 && whole <= 99 ? whole + 1900 : y, m, d), within_day(t))))
			);
		},
		getUTCDate() {
			return get_parts.utc_date(this);
		},
		setUTCDate(date) {
			return set_day(this, arguments, 2, 2, false);
		},
		getUTCDay() {
			return get_parts.utc_day(this);
		},
		getUTCFullYear() {
			return get_parts.utc_year(this);
		},
		setUTCFullYear(year, month, date) {
			return set_day(this, arguments, 0, 2, false);
		},
		getUTCHours() {
			return get_parts.utc_hours(this);
		},
		setUTCHours(hour, min, sec, ms) {
			return set_time(this, arguments, 0, 3, false);
		},
		getUTCMilliseconds() {
			return get_parts.utc_ms(this);
		},
		setUTCMilliseconds(ms) {
			return set_time(this, arguments, 3, 3, false);
		},
		getUTCMinutes() {
			return get_parts.utc_minutes(this);
		},
		setUTCMinutes(min, sec, ms) {
			return set_time(this, arguments, 1, 3, false);
		},
		getUTCMonth() {
			return get_parts.utc_month(this);
		},
		setUTCMonth(month, date) {
			return set_day(this, arguments, 1, 2, false);
		},
		getUTCSeconds() {
			return get_parts.utc_seconds(this);
		},
		setUTCSeconds(sec, ms) {
			return set_time(this, arguments, 2, 3, false);
		},
		valueOf() {
			return time_of(this);
		},
		toJSON(key) {
			const o = $toObject(this),
				v = $toPrimitive(o, 'number');
			if (typeof v === 'number' && !is_finite(v)) return null;
			return o.toISOString();
		},
		toLocaleString(locales, options) {
			return locale_date(time_of(this), locales, options, 'any', 'all');
		},
		toLocaleDateString(locales, options) {
			return locale_date(time_of(this), locales, options, 'date', 'date');
		},
		toLocaleTimeString(locales, options) {
			return locale_date(time_of(this), locales, options, 'time', 'time');
		},
		toTemporalInstant() {
			time_of(this);
			$refuse('Temporal');
		},
		[$$toPrimitive](hint) {
			if (!$isObject(this)) $typeError(`Date.prototype [ @@toPrimitive ] called on non-object`);
			if (hint !== 'string' && hint !== 'default' && hint !== 'number') $typeError(`Invalid hint: ${$show(hint)}`);
			const names = hint === 'number' ? ['valueOf', 'toString'] : ['toString', 'valueOf'];
			for (let i = 0; i < 2; i++) {
				const f = this[names[i]];
				if (!$isCallable(f)) continue;
				const v = $call(f, this);
				if (!$isObject(v)) return v;
			}
			$typeError('Cannot convert object to primitive value');
		}
	},
	{
		setFullYear: 3,
		setHours: 4,
		setMinutes: 3,
		setMonth: 2,
		setSeconds: 2,
		setUTCFullYear: 3,
		setUTCHours: 4,
		setUTCMinutes: 3,
		setUTCMonth: 2,
		setUTCSeconds: 2,
		toLocaleString: 0,
		toLocaleDateString: 0,
		toLocaleTimeString: 0
	}
);
$define($$DatePrototype, 'toGMTString', $$DatePrototype.toUTCString, 5);
$setFlags($$DatePrototype, $$toPrimitive, 4);
