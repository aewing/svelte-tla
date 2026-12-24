// Numbers as a person writes them: 0.1 and 0.2 are 0.3 here. Fields count their steps with these.

/** `n` times ten to the power of `e`. Up to 18 digits are kept. */
const new_decimal = (n, e) => {
	const most = 1000000000000000000n;
	while (n >= most || n <= -most) {
		n /= 10n;
		e++;
	}
	return { __proto__: null, n, e };
};
/** The decimal of a text that `valid_number` takes, or of a number. */
function to_decimal(x) {
	const s = typeof x === 'number' ? `${x}` : ascii_lower(x),
		at = $indexOf(s, 'e', 0),
		digits = at < 0 ? s : $sub(s, 0, at),
		dot = $indexOf(digits, '.', 0);
	let e = at < 0 ? 0 : $toNumber($sub(s, at + 1, s.length)),
		n;
	if (dot < 0) n = digits;
	else {
		n = $sub(digits, 0, dot) + $sub(digits, dot + 1, digits.length);
		e -= digits.length - dot - 1;
	}
	return new_decimal(BigInt(n === '' || n === '-' ? '0' : n), e);
}
const power_of_ten = (n) => {
	let p = 1n;
	for (; n > 0; n--) p *= 10n;
	return p;
};
/** Numbers this far apart do not change each other. */
const FAR = 60;
function add_decimals(a, b) {
	if (a.e < b.e) return add_decimals(b, a);
	if (a.e - b.e > FAR) return a.n === 0n ? b : a;
	return new_decimal(a.n * power_of_ten(a.e - b.e) + b.n, b.e);
}
const minus = (a) => ({ __proto__: null, n: -a.n, e: a.e });
const less_decimal = (a, b) => add_decimals(a, minus(b)).n < 0n;
const times_decimal = (a, k) => new_decimal(a.n * k, a.e);
/** How often `step` is in `a`: as a whole number below, and the rest of it. Undefined if that is too often to matter. */
function steps_in(a, step) {
	const far = a.e - step.e;
	if (far > FAR) return undefined;
	const low = $min(a.e, step.e),
		x = far < -FAR ? 0n : a.n * power_of_ten(a.e - low),
		s = far < -FAR ? 1n : step.n * power_of_ten(step.e - low);
	let k = x / s,
		rest = x - k * s;
	if (rest < 0n) {
		rest += s;
		k--;
	}
	return { __proto__: null, k, rest, step: s };
}
/** Whether a value is on no step. What only more digits than a number of 32 bits has tell apart counts as the same. */
function misses_step(value, base, step) {
	const p = steps_in(add_decimals(value, minus(base)), step);
	if (p === undefined || p.k > 9007199254740992n || p.k < -9007199254740992n) return false;
	return p.rest * 16777216n > p.step && (p.step - p.rest) * 16777216n > p.step;
}
/** The next step below, above, or whichever is nearer. */
function on_step(value, base, step, way) {
	const p = steps_in(add_decimals(value, minus(base)), step);
	if (p === undefined) return value;
	const up = way === 'up' ? p.rest > 0n : way === 'down' ? false : p.rest * 2n >= p.step;
	return add_decimals(base, times_decimal(step, up ? p.k + 1n : p.k));
}
function decimal_text(a) {
	let n = a.n < 0n ? -a.n : a.n,
		e = a.e;
	if (n === 0n) return '0';
	while (e < 0 && n % 10n === 0n) {
		n /= 10n;
		e++;
	}
	let s = `${n}`;
	const sign = a.n < 0n ? '-' : '',
		power = e + s.length - 1;
	if (e > 0 || power < -6) {
		while (s.length > 1 && ends_with(s, '0')) s = $sub(s, 0, s.length - 1);
		return `${sign}${$sub(s, 0, 1)}${s.length > 1 ? `.${$sub(s, 1, s.length)}` : ''}e${power < 0 ? '-' : '+'}${$math_abs(power)}`;
	}
	if (e === 0) return sign + s;
	while (s.length <= -e) s = `0${s}`;
	return `${sign}${$sub(s, 0, s.length + e)}.${$sub(s, s.length + e, s.length)}`;
}
const decimal_number = (a) => $toNumber(`${a.n}e${a.e}`);
