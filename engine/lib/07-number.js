function Number(value) {
	let x = 0;
	if ($count(arguments) > 0) {
		x = $toNumeric(value);
		if (typeof x === 'bigint') x = $bigToNumber(x);
	}
	return new.target === undefined ? x : $box(x, $protoFrom(new.target, 'NumberPrototype'));
}
$$NumberPrototype = $box(0, $$ObjectPrototype);
$constructor(Number, 1, $$NumberPrototype);

/** Pages set this to note that a random number was asked for. */
let before_random;
const number_of = (x, what) => {
	if (typeof x === 'number') return x;
	if ($is(x, 'Number')) return $slot(x, 0);
	$typeError(`Number.prototype.${what} requires that 'this' be a Number`);
};
const not_finite = (x) => (x !== x ? 'NaN' : x < 0 ? '-Infinity' : 'Infinity');
const is_finite = (x) => x === x && x !== Infinity && x !== -Infinity;
const is_whole = (x) => typeof x === 'number' && is_finite(x) && $trunc(x) === x;

$methods(
	$$NumberPrototype,
	{
		toExponential(digits) {
			const x = number_of(this, 'toExponential'),
				n = $toInteger(digits);
			if (!is_finite(x)) return not_finite(x);
			if (n < 0 || n > 100) $rangeError('toExponential() argument must be between 0 and 100');
			return $exponential(x, digits === undefined ? -1 : n);
		},
		toFixed(digits) {
			const x = number_of(this, 'toFixed'),
				n = $toInteger(digits);
			if (n < 0 || n > 100) $rangeError('toFixed() digits argument must be between 0 and 100');
			if (!is_finite(x)) return not_finite(x);
			return x >= 1e21 || x <= -1e21 ? `${x}` : $fixed(x, n);
		},
		toLocaleString(locales, options) {
			return locale_number(number_of(this, 'toLocaleString'), locales, options);
		},
		toPrecision(digits) {
			const x = number_of(this, 'toPrecision');
			if (digits === undefined) return `${x}`;
			const n = $toInteger(digits);
			if (!is_finite(x)) return not_finite(x);
			if (n < 1 || n > 100) $rangeError('toPrecision() argument must be between 1 and 100');
			return $precision(x, n);
		},
		toString(radix) {
			const x = number_of(this, 'toString'),
				r = radix === undefined ? 10 : $toInteger(radix);
			if (r < 2 || r > 36) $rangeError('toString() radix argument must be between 2 and 36');
			return r === 10 ? `${x}` : is_finite(x) ? $radix(x, r) : not_finite(x);
		},
		valueOf() {
			return number_of(this, 'valueOf');
		}
	},
	{ toLocaleString: 0 }
);

$methods($global(), {
	parseFloat(text) {
		return $parseFloat($trim(`${text}`, 1));
	},
	parseInt(text, radix) {
		const s = $trim(`${text}`, 1);
		return $parseInt(s, $toNumber(radix) | 0);
	},
	isFinite(value) {
		return is_finite($toNumber(value));
	},
	isNaN(value) {
		const x = $toNumber(value);
		return x !== x;
	}
});
{
	$define(Number, 'MAX_VALUE', 1.7976931348623157e308, 0);
	$define(Number, 'MIN_VALUE', 5e-324, 0);
	$define(Number, 'NaN', NaN, 0);
	$define(Number, 'NEGATIVE_INFINITY', -Infinity, 0);
	$define(Number, 'POSITIVE_INFINITY', Infinity, 0);
	$define(Number, 'MAX_SAFE_INTEGER', max_length, 0);
	$define(Number, 'MIN_SAFE_INTEGER', -max_length, 0);
	$define(Number, 'EPSILON', 2 ** -52, 0);
}
$methods(Number, {
	isFinite(x) {
		return typeof x === 'number' && is_finite(x);
	},
	isInteger(x) {
		return is_whole(x);
	},
	isNaN(x) {
		return typeof x === 'number' && x !== x;
	},
	isSafeInteger(x) {
		return is_whole(x) && x <= max_length && x >= -max_length;
	}
});
$define(Number, 'parseFloat', $global().parseFloat, 5);
$define(Number, 'parseInt', $global().parseInt, 5);

// BigInt

function BigInt(value) {
	if (new.target !== undefined) $typeError('BigInt is not a constructor');
	const x = $toPrimitive(value, 'number');
	if (typeof x !== 'number') return $toBig(x);
	if (!is_whole(x)) $rangeError(`The number ${x} cannot be converted to a BigInt because it is not an integer`);
	return $numberToBig(x);
}
$$BigIntPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(BigInt, 1, $$BigIntPrototype);
const big_of = (x, what) => {
	if (typeof x === 'bigint') return x;
	if ($is(x, 'BigInt')) return $slot(x, 0);
	$typeError(`BigInt.prototype.${what} requires that 'this' be a BigInt`);
};
$methods(
	$$BigIntPrototype,
	{
		toLocaleString(locales, options) {
			return locale_number(big_of(this, 'toLocaleString'), locales, options);
		},
		toString(radix) {
			const x = big_of(this, 'toString'),
				r = radix === undefined ? 10 : $toInteger(radix);
			if (r < 2 || r > 36) $rangeError('toString() radix argument must be between 2 and 36');
			return $bigText(x, r);
		},
		valueOf() {
			return big_of(this, 'valueOf');
		}
	},
	{ toString: 0, toLocaleString: 0 }
);
$define($$BigIntPrototype, $$toStringTag, 'BigInt', 4);
$methods(BigInt, {
	asUintN(bits, value) {
		const n = $toIndex(bits),
			x = $toBig(value);
		return $bigWrap(x, n, false);
	},
	asIntN(bits, value) {
		const n = $toIndex(bits),
			x = $toBig(value);
		return $bigWrap(x, n, true);
	}
});

// Math

const Math = $make($$ObjectPrototype, 'Plain');
$methods(
	Math,
	{
		abs(x) {
			return $math($toNumber(x), 0);
		},
		acos(x) {
			return $math($toNumber(x), 1);
		},
		acosh(x) {
			return $math($toNumber(x), 2);
		},
		asin(x) {
			return $math($toNumber(x), 3);
		},
		asinh(x) {
			return $math($toNumber(x), 4);
		},
		atan(x) {
			return $math($toNumber(x), 5);
		},
		atanh(x) {
			return $math($toNumber(x), 6);
		},
		atan2(y, x) {
			const a = $toNumber(y);
			return $atan2(a, $toNumber(x));
		},
		ceil(x) {
			return $math($toNumber(x), 7);
		},
		cbrt(x) {
			return $math($toNumber(x), 8);
		},
		expm1(x) {
			return $math($toNumber(x), 9);
		},
		clz32(x) {
			return $math($toNumber(x), 10);
		},
		cos(x) {
			return $math($toNumber(x), 11);
		},
		cosh(x) {
			return $math($toNumber(x), 12);
		},
		exp(x) {
			return $math($toNumber(x), 13);
		},
		floor(x) {
			return $math($toNumber(x), 14);
		},
		fround(x) {
			return $math($toNumber(x), 15);
		},
		hypot(...list) {
			let infinite = false,
				nan = false,
				most = 0;
			for (let i = 0; i < list.length; i++) list[i] = $toNumber(list[i]);
			for (let i = 0; i < list.length; i++) {
				const x = $math(list[i], 0);
				if (x === Infinity) infinite = true;
				if (x !== x) nan = true;
				most = $max(most, x);
			}
			if (infinite) return Infinity;
			if (nan) return NaN;
			if (most === 0) return 0;
			let sum = 0,
				lost = 0;
			for (let i = 0; i < list.length; i++) {
				const q = list[i] / most,
					add = q * q - lost,
					next = sum + add;
				lost = next - sum - add;
				sum = next;
			}
			return $math(sum, 26) * most;
		},
		imul(x, y) {
			const a = $toNumber(x);
			return $imul(a, $toNumber(y));
		},
		log(x) {
			return $math($toNumber(x), 16);
		},
		log1p(x) {
			return $math($toNumber(x), 17);
		},
		log2(x) {
			return $math($toNumber(x), 18);
		},
		log10(x) {
			return $math($toNumber(x), 19);
		},
		max(...list) {
			let most = -Infinity;
			for (let i = 0; i < list.length; i++) list[i] = $toNumber(list[i]);
			for (let i = 0; i < list.length; i++) {
				const x = list[i];
				if (x !== x) return NaN;
				if (x > most || (x === 0 && most === 0 && $sameValue(most, -0))) most = x;
			}
			return most;
		},
		min(...list) {
			let least = Infinity;
			for (let i = 0; i < list.length; i++) list[i] = $toNumber(list[i]);
			for (let i = 0; i < list.length; i++) {
				const x = list[i];
				if (x !== x) return NaN;
				if (x < least || (x === 0 && least === 0 && $sameValue(x, -0))) least = x;
			}
			return least;
		},
		pow(x, y) {
			const a = $toNumber(x);
			return a ** $toNumber(y);
		},
		random() {
			before_random?.();
			return $random();
		},
		round(x) {
			return $math($toNumber(x), 20);
		},
		sign(x) {
			return $math($toNumber(x), 21);
		},
		sin(x) {
			return $math($toNumber(x), 22);
		},
		sinh(x) {
			return $math($toNumber(x), 23);
		},
		sqrt(x) {
			return $math($toNumber(x), 26);
		},
		tan(x) {
			return $math($toNumber(x), 24);
		},
		tanh(x) {
			return $math($toNumber(x), 25);
		},
		trunc(x) {
			return $math($toNumber(x), 27);
		},
		f16round(x) {
			return $math($toNumber(x), 28);
		},
		sumPrecise(items) {
			check_there(items, 'Math.sumPrecise');
			const list = [];
			for (const x of items) {
				if (typeof x !== 'number') $typeError(`${$show(x)} is not a number`);
				$push(list, x);
			}
			return $sumPrecise(list);
		}
	},
	{ hypot: 2, max: 2, min: 2 }
);
$define(Math, 'E', 2.718281828459045, 0);
$define(Math, 'LN10', 2.302585092994046, 0);
$define(Math, 'LN2', 0.6931471805599453, 0);
$define(Math, 'LOG10E', 0.4342944819032518, 0);
$define(Math, 'LOG2E', 1.4426950408889634, 0);
$define(Math, 'PI', 3.141592653589793, 0);
$define(Math, 'SQRT1_2', 0.7071067811865476, 0);
$define(Math, 'SQRT2', 1.4142135623730951, 0);
$define(Math, $$toStringTag, 'Math', 4);

// Text in URLs

const uri_marks = ';/?:@&=+$,#',
	uri_plain = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()";
$methods($global(), {
	decodeURI(text) {
		return $decodeUri(`${text}`, uri_marks);
	},
	decodeURIComponent(text) {
		return $decodeUri(`${text}`, '');
	},
	encodeURI(text) {
		return $encodeUri(`${text}`, uri_plain + uri_marks);
	},
	encodeURIComponent(text) {
		return $encodeUri(`${text}`, uri_plain);
	},
	escape(text) {
		const s = `${text}`;
		let out = '';
		for (let i = 0; i < s.length; i++) {
			const c = $charCode(s, i);
			if ($indexOf('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@*_+-./', s[i], 0) >= 0) out += s[i];
			else out += c < 256 ? `%${pad($upper($radix(c, 16)), 2, '0', true)}` : `%u${pad($upper($radix(c, 16)), 4, '0', true)}`;
		}
		return out;
	},
	unescape(text) {
		const s = `${text}`;
		let out = '';
		for (let i = 0; i < s.length; i++) {
			if (s[i] === '%') {
				const long = s[i + 1] === 'u' && i + 6 <= s.length,
					c = long ? $hex($sub(s, i + 2, i + 6)) : i + 3 <= s.length ? $hex($sub(s, i + 1, i + 3)) : -1;
				if (c >= 0) {
					out += $char(c);
					i += long ? 5 : 2;
					continue;
				}
			}
			out += s[i];
		}
		return out;
	}
});
