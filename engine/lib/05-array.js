const max_length = 2 ** 53 - 1;
/** A place counted from the end if it is negative, kept between 0 and `length`. */
const place = (x, length, usual) => {
	if (x === undefined) return usual;
	x = $toInteger(x);
	return x < 0 ? $max(length + x, 0) : $min(x, length);
};
const check_length = (n) => {
	if (n > max_length) $typeError(`Pushing elements past ${max_length} is not allowed`);
};

function Array(...items) {
	const proto = new.target === undefined ? $$ArrayPrototype : $protoFrom(new.target, 'ArrayPrototype');
	if (items.length === 1 && typeof items[0] === 'number') return $newArray(proto, items[0]);
	$setProto(items, proto);
	return items;
}
$constructor(Array, 1, $$ArrayPrototype);
$$Array = Array;

/** The array that a method makes for its result, of the kind that `o` asks for. */
function array_like(o, length) {
	if (!$isArray(o)) return $newArray($$ArrayPrototype, length);
	let C = o.constructor;
	if ($isConstructor(C) && $isForeign(C, 'Array')) C = undefined;
	if ($isObject(C)) {
		C = C[$$species];
		if (C === null) C = undefined;
	}
	if (C === undefined || C === Array) return $newArray($$ArrayPrototype, length);
	if (!$isConstructor(C)) $typeError('object.constructor[Symbol.species] is not a constructor');
	return new C(length);
}

/** Sets an element of a result, which must become a property of its own. */
const put = (o, i, v) => {
	$define(o, i, v, 7);
};

$methods(
	Array,
	{
		isArray(x) {
			return $isArray(x);
		},
		from(items, map, self) {
			const C = this;
			if (map !== undefined && !$isCallable(map)) $notFunction(map);
			if (items === undefined || items === null) $typeError(`${$show(items)} is not iterable`);
			const f = items[$$iterator];
			if (f !== undefined && f !== null) {
				if (!$isCallable(f)) $notFunction(f);
				const out = $isConstructor(C) ? new C() : [];
				let i = 0;
				for (const x of iterable_of(items, f)) {
					put(out, i, map === undefined ? x : $call(map, self, x, i));
					i++;
				}
				out.length = i;
				return out;
			}
			const from = $toObject(items),
				length = $toLength(from.length),
				out = $isConstructor(C) ? new C(length) : $newArray($$ArrayPrototype, length);
			for (let i = 0; i < length; i++) {
				const x = from[i];
				put(out, i, map === undefined ? x : $call(map, self, x, i));
			}
			out.length = length;
			return out;
		},
		fromAsync(items, map, self) {
			const C = this;
			return (async () => {
				if (map !== undefined && !$isCallable(map)) $notFunction(map);
				let f = items[$$asyncIterator],
					async = true;
				if (f === undefined || f === null) {
					async = false;
					f = items[$$iterator];
				}
				if (f !== undefined && f !== null) {
					if (!$isCallable(f)) $notFunction(f);
					const out = $isConstructor(C) ? new C() : [];
					let i = 0;
					const it = $call(f, items);
					if (!$isObject(it)) $typeError(`${$show(it)} is not an object`);
					const from = async ? it : $$AsyncFromSync(it, it.next);
					for await (const x of async_iterable_of(from, from.next)) {
						let value = x;
						if (map !== undefined) value = await $call(map, self, x, i);
						put(out, i, value);
						i++;
					}
					out.length = i;
					return out;
				}
				const from = $toObject(items),
					length = $toLength(from.length),
					out = $isConstructor(C) ? new C(length) : $newArray($$ArrayPrototype, length);
				for (let i = 0; i < length; i++) {
					let x = await from[i];
					if (map !== undefined) x = await $call(map, self, x, i);
					put(out, i, x);
				}
				out.length = length;
				return out;
			})();
		},
		of(...items) {
			const C = this,
				out = $isConstructor(C) ? new C(items.length) : $newArray($$ArrayPrototype, items.length);
			for (let i = 0; i < items.length; i++) put(out, i, items[i]);
			out.length = items.length;
			return out;
		},
		get [$$species]() {
			return this;
		}
	},
	{ from: 1, fromAsync: 1 }
);

/** An iterable that gives what the iterator of `items` gives, after its method has been looked up. */
function iterable_of(items, f) {
	return { __proto__: null, [$$iterator]: () => $call(f, items) };
}
function async_iterable_of(it, next) {
	return {
		__proto__: null,
		[$$asyncIterator]: () => ({
			__proto__: null,
			next: () => $call(next, it),
			get return() {
				const f = it.return;
				return f === undefined || f === null ? undefined : () => $call(f, it);
			}
		})
	};
}

function flatten(to, from, length, at, depth, map, self) {
	for (let i = 0; i < length; i++) {
		if (!(i in from)) continue;
		let x = from[i];
		if (map !== undefined) x = $call(map, self, x, i, from);
		if (depth > 0 && $isArray(x)) at = flatten(to, x, $toLength(x.length), at, depth - 1);
		else {
			check_length(at + 1);
			put(to, at++, x);
		}
	}
	return at;
}

/** The elements that are there, as a list. With `holes`, those that are not count as undefined. */
function elements(o, length, holes) {
	if (length > 4294967295) $rangeError('Invalid array length');
	const out = [];
	for (let i = 0; i < length; i++) if (holes || i in o) $push(out, o[i]);
	return out;
}
const receiver = (x, name) => {
	check_there(x, `Array.prototype.${name}`);
	return $toObject(x);
};
const check_compare = (f) => {
	if (f !== undefined && !$isCallable(f))
		$typeError(`The comparison function must be either a function or undefined: ${$show(f)}`);
};

const joining = [];
/** The texts of the elements with something between them. An array inside itself counts as empty. */
function join(o, length, between, text_of) {
	for (let i = 0; i < joining.length; i++) if (joining[i] === o) return '';
	$push(joining, o);
	try {
		let out = '';
		for (let i = 0; i < length; i++) {
			if (i > 0) out += between;
			const x = o[i];
			if (x !== undefined && x !== null) out += text_of(x);
		}
		return out;
	} finally {
		$pop(joining);
	}
}

$methods(
	$$ArrayPrototype,
	{
		at(index) {
			const o = $toObject(this),
				length = $toLength(o.length),
				i = $toInteger(index),
				k = i < 0 ? length + i : i;
			return k < 0 || k >= length ? undefined : o[k];
		},
		concat(...items) {
			const o = receiver(this, 'concat'),
				out = array_like(o, 0);
			let at = 0;
			for (let n = -1; n < items.length; n++) {
				const x = n < 0 ? o : items[n];
				let spread = false;
				if ($isObject(x)) {
					const s = x[$$isConcatSpreadable];
					spread = s === undefined ? $isArray(x) : !!s;
				}
				if (spread) {
					const length = $toLength(x.length);
					check_length(at + length);
					for (let i = 0; i < length; i++, at++) if (i in x) put(out, at, x[i]);
				} else {
					check_length(at + 1);
					put(out, at++, x);
				}
			}
			out.length = at;
			return out;
		},
		copyWithin(target, start, end) {
			const o = $toObject(this),
				length = $toLength(o.length);
			let to = place(target, length, 0),
				from = place(start, length, 0),
				count = $min(place(end, length, length) - from, length - to),
				step = 1;
			if (from < to && to < from + count) {
				step = -1;
				from += count - 1;
				to += count - 1;
			}
			for (; count > 0; count--, from += step, to += step)
				if (from in o) o[to] = o[from];
				else delete o[to];
			return o;
		},
		fill(value, start, end) {
			const o = $toObject(this),
				length = $toLength(o.length),
				last = ((start = place(start, length, 0)), place(end, length, length));
			for (let i = start; i < last; i++) o[i] = value;
			return o;
		},
		find(test, self) {
			const o = receiver(this, 'find'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = 0; i < length; i++) {
				const x = o[i];
				if ($call(test, self, x, i, o)) return x;
			}
		},
		findIndex(test, self) {
			const o = receiver(this, 'findIndex'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = 0; i < length; i++) if ($call(test, self, o[i], i, o)) return i;
			return -1;
		},
		findLast(test, self) {
			const o = receiver(this, 'findLast'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = length - 1; i >= 0; i--) {
				const x = o[i];
				if ($call(test, self, x, i, o)) return x;
			}
		},
		findLastIndex(test, self) {
			const o = receiver(this, 'findLastIndex'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = length - 1; i >= 0; i--) if ($call(test, self, o[i], i, o)) return i;
			return -1;
		},
		lastIndexOf(value, from) {
			const o = $toObject(this),
				length = $toLength(o.length);
			if (length === 0) return -1;
			const n = $count(arguments) > 1 ? $toInteger(from) : length - 1;
			for (let i = n < 0 ? length + n : $min(n, length - 1); i >= 0; i--) if (i in o && o[i] === value) return i;
			return -1;
		},
		pop() {
			const o = $toObject(this);
			if ($canPop(o)) return $pop(o);
			const length = $toLength(o.length);
			if (length === 0) {
				o.length = 0;
				return undefined;
			}
			const x = o[length - 1];
			$deleteChecked(o, length - 1);
			o.length = length - 1;
			return x;
		},
		push(...items) {
			const o = $toObject(this);
			if ($canPush(o)) {
				for (let i = 0; i < items.length; i++) $push(o, items[i]);
				return o.length;
			}
			let length = $toLength(o.length);
			check_length(length + items.length);
			for (let i = 0; i < items.length; i++) o[length++] = items[i];
			o.length = length;
			return length;
		},
		reverse() {
			const o = $toObject(this),
				length = $toLength(o.length);
			for (let low = 0, high = length - 1; low < high; low++, high--) {
				const has_low = low in o;
				let a, b;
				if (has_low) a = o[low];
				const has_high = high in o;
				if (has_high) b = o[high];
				if (has_high) o[low] = b;
				else if (has_low) $deleteChecked(o, low);
				if (has_low) o[high] = a;
				else if (has_high) $deleteChecked(o, high);
			}
			return o;
		},
		shift() {
			const o = $toObject(this);
			if ($isDense(o) && o.length > 0) return $shift(o);
			const length = $toLength(o.length);
			if (length === 0) {
				o.length = 0;
				return undefined;
			}
			const first = o[0];
			for (let i = 1; i < length; i++)
				if (i in o) o[i - 1] = o[i];
				else $deleteChecked(o, i - 1);
			$deleteChecked(o, length - 1);
			o.length = length - 1;
			return first;
		},
		unshift(...items) {
			const o = $toObject(this),
				length = $toLength(o.length),
				n = items.length;
			if (n > 0) {
				check_length(length + n);
				for (let i = length - 1; i >= 0; i--)
					if (i in o) o[i + n] = o[i];
					else $deleteChecked(o, i + n);
				for (let i = 0; i < n; i++) o[i] = items[i];
			}
			o.length = length + n;
			return length + n;
		},
		slice(start, end) {
			const o = $toObject(this),
				length = $toLength(o.length),
				from = place(start, length, 0),
				last = place(end, length, length);
			const out = array_like(o, $max(last - from, 0));
			let n = 0;
			for (let i = from; i < last; i++, n++) if (i in o) put(out, n, o[i]);
			out.length = n;
			return out;
		},
		sort(compare) {
			check_compare(compare);
			const o = $toObject(this),
				length = $toLength(o.length);
			if (length < 2) return o;
			const list = $sorted(elements(o, length, false), compare);
			for (let i = 0; i < list.length; i++) o[i] = list[i];
			for (let i = list.length; i < length; i++) $deleteChecked(o, i);
			return o;
		},
		splice(start, count, ...items) {
			const o = $toObject(this),
				length = $toLength(o.length),
				from = place(start, length, 0),
				given = $count(arguments);
			const gone = given === 0 ? 0 : given === 1 ? length - from : $min($max($toInteger(count), 0), length - from),
				n = items.length;
			check_length(length + n - gone);
			const out = array_like(o, gone);
			for (let i = 0; i < gone; i++) if (from + i in o) put(out, i, o[from + i]);
			out.length = gone;
			if (n < gone) {
				for (let i = from; i < length - gone; i++)
					if (i + gone in o) o[i + n] = o[i + gone];
					else $deleteChecked(o, i + n);
				for (let i = length; i > length - gone + n; i--) $deleteChecked(o, i - 1);
			} else if (n > gone)
				for (let i = length - gone; i > from; i--)
					if (i + gone - 1 in o) o[i + n - 1] = o[i + gone - 1];
					else $deleteChecked(o, i + n - 1);
			for (let i = 0; i < n; i++) o[from + i] = items[i];
			o.length = length - gone + n;
			return out;
		},
		includes(value, from) {
			const o = $toObject(this),
				length = $toLength(o.length);
			if (length === 0) return false;
			for (let i = place(from, length, 0); i < length; i++) if ($sameValueZero(o[i], value)) return true;
			return false;
		},
		indexOf(value, from) {
			const o = receiver(this, 'indexOf'),
				length = $toLength(o.length);
			if (length === 0) return -1;
			for (let i = place(from, length, 0); i < length; i++) if (i in o && o[i] === value) return i;
			return -1;
		},
		join(between) {
			const o = $toObject(this),
				length = $toLength(o.length);
			return join(o, length, between === undefined ? ',' : `${between}`, (x) => `${x}`);
		},
		keys() {
			return iterate_array($toObject(this), 0);
		},
		entries() {
			return iterate_array($toObject(this), 2);
		},
		values() {
			return iterate_array($toObject(this), 1);
		},
		forEach(callback, self) {
			const o = receiver(this, 'forEach'),
				length = $toLength(o.length);
			check_function(callback);
			for (let i = 0; i < length; i++) if (i in o) $call(callback, self, o[i], i, o);
		},
		filter(test, self) {
			const o = receiver(this, 'filter'),
				length = $toLength(o.length);
			check_function(test);
			const out = array_like(o, 0);
			let n = 0;
			for (let i = 0; i < length; i++)
				if (i in o) {
					const x = o[i];
					if ($call(test, self, x, i, o)) put(out, n++, x);
				}
			return out;
		},
		flat(depth) {
			const o = $toObject(this),
				length = $toLength(o.length),
				d = depth === undefined ? 1 : $toInteger(depth),
				out = array_like(o, 0);
			flatten(out, o, length, 0, d);
			return out;
		},
		flatMap(map, self) {
			const o = $toObject(this),
				length = $toLength(o.length);
			check_function(map);
			const out = array_like(o, 0);
			flatten(out, o, length, 0, 1, map, self);
			return out;
		},
		map(callback, self) {
			const o = receiver(this, 'map'),
				length = $toLength(o.length);
			check_function(callback);
			const out = array_like(o, length);
			for (let i = 0; i < length; i++) if (i in o) put(out, i, $call(callback, self, o[i], i, o));
			return out;
		},
		every(test, self) {
			const o = receiver(this, 'every'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = 0; i < length; i++) if (i in o && !$call(test, self, o[i], i, o)) return false;
			return true;
		},
		some(test, self) {
			const o = receiver(this, 'some'),
				length = $toLength(o.length);
			check_function(test);
			for (let i = 0; i < length; i++) if (i in o && $call(test, self, o[i], i, o)) return true;
			return false;
		},
		reduce(callback, first) {
			const o = receiver(this, 'reduce'),
				length = $toLength(o.length);
			check_function(callback);
			let i = 0,
				sum = first;
			if ($count(arguments) < 2) {
				while (i < length && !(i in o)) i++;
				if (i >= length) $typeError('Reduce of empty array with no initial value');
				sum = o[i++];
			}
			for (; i < length; i++) if (i in o) sum = callback(sum, o[i], i, o);
			return sum;
		},
		reduceRight(callback, first) {
			const o = receiver(this, 'reduceRight'),
				length = $toLength(o.length);
			check_function(callback);
			let i = length - 1,
				sum = first;
			if ($count(arguments) < 2) {
				while (i >= 0 && !(i in o)) i--;
				if (i < 0) $typeError('Reduce of empty array with no initial value');
				sum = o[i--];
			}
			for (; i >= 0; i--) if (i in o) sum = callback(sum, o[i], i, o);
			return sum;
		},
		toReversed() {
			const o = $toObject(this),
				length = $toLength(o.length),
				out = $newArray($$ArrayPrototype, length);
			for (let i = 0; i < length; i++) put(out, i, o[length - 1 - i]);
			return out;
		},
		toSorted(compare) {
			check_compare(compare);
			const o = $toObject(this),
				length = $toLength(o.length);
			return $sorted(elements(o, length, true), compare);
		},
		toSpliced(start, count, ...items) {
			const o = $toObject(this),
				length = $toLength(o.length),
				from = place(start, length, 0),
				given = $count(arguments);
			const gone = given === 0 ? 0 : given === 1 ? length - from : $min($max($toInteger(count), 0), length - from),
				n = length + items.length - gone;
			check_length(n);
			const out = $newArray($$ArrayPrototype, n);
			let at = 0;
			for (let i = 0; i < from; i++) put(out, at++, o[i]);
			for (let i = 0; i < items.length; i++) put(out, at++, items[i]);
			for (let i = from + gone; i < length; i++) put(out, at++, o[i]);
			return out;
		},
		toLocaleString() {
			const args = arguments,
				locales = args[0],
				options = args[1];
			const o = $toObject(this),
				length = $toLength(o.length);
			return join(o, length, ',', (x) => `${x.toLocaleString(locales, options)}`);
		},
		toString() {
			const o = $toObject(this),
				f = o.join;
			return $isCallable(f) ? $call(f, o) : $call($$ObjectToString, o);
		},
		with(index, value) {
			const o = $toObject(this),
				length = $toLength(o.length),
				i = $toInteger(index),
				at = i < 0 ? length + i : i;
			if (at >= length || at < 0) $rangeError('Invalid index : ' + $show(i));
			const out = $newArray($$ArrayPrototype, length);
			for (let k = 0; k < length; k++) put(out, k, k === at ? value : o[k]);
			return out;
		}
	},
	{
		concat: 1,
		copyWithin: 2,
		fill: 1,
		find: 1,
		findIndex: 1,
		findLast: 1,
		findLastIndex: 1,
		lastIndexOf: 1,
		push: 1,
		unshift: 1,
		splice: 2,
		includes: 1,
		indexOf: 1,
		forEach: 1,
		filter: 1,
		flat: 0,
		flatMap: 1,
		map: 1,
		every: 1,
		some: 1,
		reduce: 1,
		reduceRight: 1,
		toSpliced: 2
	}
);
$$ObjectToString = $$ObjectPrototype.toString;
$$ArrayValues = $$ArrayPrototype.values;
$define($$ArrayPrototype, $$iterator, $$ArrayValues, 5);
$define(
	$$ArrayPrototype,
	$$unscopables,
	{
		__proto__: null,
		at: true,
		copyWithin: true,
		entries: true,
		fill: true,
		find: true,
		findIndex: true,
		findLast: true,
		findLastIndex: true,
		flat: true,
		flatMap: true,
		includes: true,
		keys: true,
		toReversed: true,
		toSorted: true,
		toSpliced: true,
		values: true
	},
	4
);
