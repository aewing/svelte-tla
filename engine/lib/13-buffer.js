// Slots of a buffer: its bytes, and how long it may get, if that can change. Slots of a view: its buffer, what kind of
// elements it has, where it starts, and how many elements it has. Without that number it reaches to the end of the buffer.

const index_from = (x, why) => {
	const n = $toInteger(x);
	if (n < 0 || n > max_length) $rangeError(why(n));
	return n;
};
const is_buffer = (x) => $is(x, 'ArrayBuffer');
const check_buffer = (x, what) => {
	if (!is_buffer(x)) $typeError(`Method ArrayBuffer.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
const check_attached = (b, what) => {
	if ($bufferSize(b) < 0) $typeError(`Cannot perform ${what} on a detached ArrayBuffer`);
};

function ArrayBuffer(length, options) {
	if (new.target === undefined) $typeError("Constructor ArrayBuffer requires 'new'");
	const n = index_from(length, () => 'Invalid array buffer length');
	let most = $isObject(options) ? options.maxByteLength : undefined;
	if (most !== undefined) {
		most = index_from(most, () => 'Invalid array buffer max length');
		if (n > most) $rangeError('Invalid array buffer max length');
	}
	return $newBuffer($protoFrom(new.target, 'ArrayBufferPrototype'), n, most);
}
$$ArrayBufferPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(ArrayBuffer, 1, $$ArrayBufferPrototype);
$methods(ArrayBuffer, {
	isView(x) {
		return $is(x, 'TypedArray') || $is(x, 'DataView');
	},
	get [$$species]() {
		return this;
	}
});

const move_buffer = (b, length, keep, what) => {
	check_buffer(b, what);
	const n = length === undefined ? $max($bufferSize(b), 0) : index_from(length, () => 'Invalid array buffer length');
	check_attached(b, `ArrayBuffer.prototype.${what}`);
	const most = keep ? $slot(b, 1) : undefined;
	if (most !== undefined && n > most) $rangeError('Invalid array buffer length');
	const out = $newBuffer($$ArrayBufferPrototype, n, most);
	$copyBytes(out, 0, [b, 0, $min(n, $bufferSize(b))]);
	$detach(b);
	return out;
};
$methods(
	$$ArrayBufferPrototype,
	{
		get byteLength() {
			check_buffer(this, 'byteLength');
			return $max($bufferSize(this), 0);
		},
		slice(start, end) {
			check_buffer(this, 'slice');
			check_attached(this, 'ArrayBuffer.prototype.slice');
			const length = $bufferSize(this),
				from = place(start, length, 0),
				n = $max(place(end, length, length) - from, 0),
				C = species(this, ArrayBuffer),
				out = new C(n);
			check_buffer(out, 'slice');
			check_attached(out, 'ArrayBuffer.prototype.slice');
			if (out === this) $typeError('ArrayBuffer subclass returned this from species constructor');
			if ($bufferSize(out) < n) $typeError('Species constructor returned a too small ArrayBuffer');
			check_attached(this, 'ArrayBuffer.prototype.slice');
			const now = $bufferSize(this);
			if (from < now) $copyBytes(out, 0, [this, from, $min(n, now - from)]);
			return out;
		},
		get maxByteLength() {
			check_buffer(this, 'maxByteLength');
			const n = $bufferSize(this),
				most = $slot(this, 1);
			return n < 0 ? 0 : most === undefined ? n : most;
		},
		get resizable() {
			check_buffer(this, 'resizable');
			return $slot(this, 1) !== undefined;
		},
		resize(length) {
			check_buffer(this, 'resize');
			const most = $slot(this, 1);
			if (most === undefined) $typeError(`Method ArrayBuffer.prototype.resize called on incompatible receiver ${$show(this)}`);
			const n = index_from(length, () => 'ArrayBuffer.prototype.resize: Invalid length parameter');
			check_attached(this, 'ArrayBuffer.prototype.resize');
			if (n > most) $rangeError('ArrayBuffer.prototype.resize: Invalid length parameter');
			$resizeBuffer(this, n);
		},
		transfer(length) {
			return move_buffer(this, length, true, 'transfer');
		},
		transferToFixedLength(length) {
			return move_buffer(this, length, false, 'transferToFixedLength');
		},
		get detached() {
			check_buffer(this, 'detached');
			return $bufferSize(this) < 0;
		}
	},
	{ transfer: 0, transferToFixedLength: 0 }
);
$define($$ArrayBufferPrototype, $$toStringTag, 'ArrayBuffer', 4);

// Views of single values

function DataView(buffer, offset, length) {
	if (new.target === undefined) $typeError("Constructor DataView requires 'new'");
	if (!is_buffer(buffer)) $typeError('First argument to DataView constructor must be an ArrayBuffer');
	const outside = (n) => `Start offset ${n} is outside the bounds of the buffer`,
		from = index_from(offset, outside);
	check_attached(buffer, 'DataView');
	let size = $bufferSize(buffer);
	if (from > size) $rangeError(outside(from));
	const wrong = (n) => `Invalid DataView length ${n}`;
	let n;
	if (length !== undefined) {
		n = index_from(length, wrong);
		if (from + n > size) $rangeError(wrong(n));
	} else if ($slot(buffer, 1) === undefined) n = size - from;
	const view = $make($protoFrom(new.target, 'DataViewPrototype'), 'DataView');
	check_attached(buffer, 'DataView');
	size = $bufferSize(buffer);
	if (from > size) $rangeError(outside(from));
	if (length !== undefined && from + n > size) $rangeError(wrong(n));
	return $setView(view, 0, [buffer, from, n]);
}
$$DataViewPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(DataView, 1, $$DataViewPrototype);
const check_view = (x, what) => {
	if (!$is(x, 'DataView')) $typeError(`Method DataView.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
const view_size = (v, what) => {
	const n = $viewSize(v);
	if (n < 0) $typeError(`Cannot perform ${what} on a detached or out-of-bounds ArrayBuffer`);
	return n;
};
$methods($$DataViewPrototype, {
	get buffer() {
		check_view(this, 'buffer');
		return $slot(this, 0);
	},
	get byteLength() {
		check_view(this, 'byteLength');
		return $max($viewSize(this), 0);
	},
	get byteOffset() {
		check_view(this, 'byteOffset');
		return $viewSize(this) < 0 ? 0 : $slot(this, 2);
	}
});

const KINDS = [
		'Int8',
		'Uint8',
		'Uint8Clamped',
		'Int16',
		'Uint16',
		'Int32',
		'Uint32',
		'Float16',
		'Float32',
		'Float64',
		'BigInt64',
		'BigUint64'
	],
	SIZES = [1, 1, 1, 2, 2, 4, 4, 2, 4, 8, 8, 8];
/** Added to the number of a kind to read or write its bytes the other way round, with the highest first. */
const HIGH_FIRST = 32;
const beyond = () => 'Offset is outside the bounds of the DataView';
for (let kind = 0; kind < 12; kind++) {
	if (kind === 2) continue;
	const get = `get${KINDS[kind]}`,
		set = `set${KINDS[kind]}`,
		size = SIZES[kind];
	$methods(
		$$DataViewPrototype,
		{
			[get](offset, low_first) {
				check_view(this, get);
				const at = index_from(offset, beyond),
					order = low_first ? 0 : HIGH_FIRST;
				if (at + size > view_size(this, `DataView.prototype.${get}`)) $rangeError(beyond());
				return $readItem($slot(this, 0), $slot(this, 2) + at, kind + order);
			},
			[set](offset, value, low_first) {
				check_view(this, set);
				const at = index_from(offset, beyond),
					v = kind >= 10 ? $toBig(value) : $toNumber(value),
					order = low_first ? 0 : HIGH_FIRST;
				if (at + size > view_size(this, `DataView.prototype.${set}`)) $rangeError(beyond());
				$writeItem($slot(this, 0), $slot(this, 2) + at, [kind + order, v]);
			}
		},
		{ [get]: 1, [set]: 2 }
	);
}
$define($$DataViewPrototype, $$toStringTag, 'DataView', 4);

// Typed arrays

function TypedArray() {
	$typeError('Abstract class TypedArray not directly constructable');
}
$$TypedArrayPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(TypedArray, 0, $$TypedArrayPrototype);

const is_typed = (x) => $is(x, 'TypedArray'),
	is_big_kind = (kind) => kind >= 10;
const typed_constructors = [];
const no_length = (n) => `Invalid typed array length: ${n}`;
const mixed = () => $typeError('Cannot mix BigInt and other types, use explicit conversions');
/** How many elements a typed array has now, or an error if it is out of bounds. */
const typed_length = (o, what) => {
	if (!is_typed(o)) $typeError('this is not a typed array.');
	const n = $viewSize(o);
	if (n < 0) $typeError(`Cannot perform ${what} on a detached or out-of-bounds ArrayBuffer`);
	return n / SIZES[$kindOf(o)];
};
/** The same where being out of bounds counts as empty. */
const length_now = (o) => $max($viewSize(o), 0) / SIZES[$kindOf(o)];

/** Gives a new typed array a buffer of its own. */
const own_buffer = (o, kind, length) => {
	if (length > max_length) $rangeError(no_length(length));
	return $setView(o, kind, [$newBuffer($$ArrayBufferPrototype, length * SIZES[kind], undefined), 0, length]);
};
const fill_from = (o, kind, list, length) => {
	own_buffer(o, kind, length);
	for (let i = 0; i < length; i++) o[i] = list[i];
	return o;
};
const list_of = (items, f) => {
	const list = [];
	for (const x of iterable_of(items, f)) $push(list, x);
	return list;
};
const method_at = (o, key) => {
	const f = o[key];
	if (f === undefined || f === null) return undefined;
	if (!$isCallable(f)) $notFunction(f);
	return f;
};

const typed_constructor = (kind, proto_name) => {
	const name = `${KINDS[kind]}Array`,
		size = SIZES[kind];
	const C = function (first, offset, length) {
		if (new.target === undefined) $typeError(`Constructor ${name} requires 'new'`);
		if (!$isObject(first)) {
			const n = index_from(first, no_length);
			return own_buffer($make($protoFrom(new.target, proto_name), 'TypedArray'), kind, n);
		}
		const o = $make($protoFrom(new.target, proto_name), 'TypedArray');
		if (is_typed(first)) {
			const other = $kindOf(first),
				n = typed_length(first, 'Construct');
			own_buffer(o, kind, n);
			if (is_big_kind(other) !== is_big_kind(kind)) mixed();
			if (other === kind) $copyBytes($slot(o, 0), 0, [$slot(first, 0), $slot(first, 2), n * size]);
			else for (let i = 0; i < n; i++) o[i] = first[i];
			return o;
		}
		if (is_buffer(first)) {
			const outside = (n) => `Start offset ${n} is outside the bounds of the buffer`,
				from = index_from(offset, outside);
			if (from % size !== 0) $rangeError(`start offset of ${name} should be a multiple of ${size}`);
			let n;
			if (length !== undefined) n = index_from(length, no_length);
			check_attached(first, 'Construct');
			const all = $bufferSize(first);
			if (n === undefined) {
				if ($slot(first, 1) === undefined) {
					if (all % size !== 0) $rangeError(`byte length of ${name} should be a multiple of ${size}`);
					if (from > all) $rangeError(outside(from));
					n = (all - from) / size;
				} else if (from > all) $rangeError(outside(from));
			} else if (from + n * size > all) $rangeError(no_length(n));
			return $setView(o, kind, [first, from, n]);
		}
		const f = method_at(first, $$iterator);
		if (f !== undefined) {
			const list = list_of(first, f);
			return fill_from(o, kind, list, list.length);
		}
		return fill_from(o, kind, first, $toLength(first.length));
	};
	const proto = $make($$TypedArrayPrototype, 'Plain');
	$name(C, name);
	$constructor(C, 3, proto);
	$setProto(C, TypedArray);
	$define(C, 'BYTES_PER_ELEMENT', size, 0);
	$define(proto, 'BYTES_PER_ELEMENT', size, 0);
	typed_constructors[kind] = C;
	return proto;
};
$$Int8ArrayPrototype = typed_constructor(0, 'Int8ArrayPrototype');
$$Uint8ArrayPrototype = typed_constructor(1, 'Uint8ArrayPrototype');
$$Uint8ClampedArrayPrototype = typed_constructor(2, 'Uint8ClampedArrayPrototype');
$$Int16ArrayPrototype = typed_constructor(3, 'Int16ArrayPrototype');
$$Uint16ArrayPrototype = typed_constructor(4, 'Uint16ArrayPrototype');
$$Int32ArrayPrototype = typed_constructor(5, 'Int32ArrayPrototype');
$$Uint32ArrayPrototype = typed_constructor(6, 'Uint32ArrayPrototype');
$$Float16ArrayPrototype = typed_constructor(7, 'Float16ArrayPrototype');
$$Float32ArrayPrototype = typed_constructor(8, 'Float32ArrayPrototype');
$$Float64ArrayPrototype = typed_constructor(9, 'Float64ArrayPrototype');
$$BigInt64ArrayPrototype = typed_constructor(10, 'BigInt64ArrayPrototype');
$$BigUint64ArrayPrototype = typed_constructor(11, 'BigUint64ArrayPrototype');

/** A typed array that a constructor makes, which has to have room for `length` elements if that is given. */
const create_typed = (C, args, what, length) => {
	const o = $construct(C, C, args),
		n = typed_length(o, what);
	if (length !== undefined && n < length) $typeError(`Derived ${$show(C)} constructor created an array which was too small`);
	return o;
};
const typed_like = (o, args, what, length) => {
	const kind = $kindOf(o),
		out = create_typed(species(o, typed_constructors[kind]), args, what, length);
	if (is_big_kind($kindOf(out)) !== is_big_kind(kind)) $typeError('Content type of source and derived typed arrays differ');
	return out;
};
/** A new one of the same kind, whatever its constructor says. */
const typed_same = (o, length) => new typed_constructors[$kindOf(o)](length);
const element_from = (o, v) => (is_big_kind($kindOf(o)) ? $toBig(v) : $toNumber(v));
const number_order = (a, b) =>
	a < b
		? -1
		: a > b
			? 1
			: a !== a
				? b !== b
					? 0
					: 1
				: b !== b
					? -1
					: a === 0 && b === 0
						? $sameValue(a, b)
							? 0
							: $sameValue(a, 0)
								? 1
								: -1
						: 0;
const ordered = (o, length, compare) => $sorted(elements(o, length, true), compare === undefined ? number_order : compare, true);
const check_order = (f) => {
	if (f !== undefined && !$isCallable(f))
		$typeError(`The comparison function must be either a function or undefined: ${$show(f)}`);
};

$methods(
	TypedArray,
	{
		of(...items) {
			if (!$isConstructor(this)) $typeError(`${$show(this)} is not a constructor`);
			const out = create_typed(this, [items.length], '%TypedArray%.of', items.length);
			for (let i = 0; i < items.length; i++) out[i] = items[i];
			return out;
		},
		from(source, map, self) {
			const C = this;
			if (!$isConstructor(C)) $typeError(`${$show(C)} is not a constructor`);
			if (map !== undefined && !$isCallable(map)) $notFunction(map);
			if (source === undefined || source === null) $typeError(`${$show(source)} is not iterable`);
			const f = method_at(source, $$iterator),
				list = f === undefined ? $toObject(source) : list_of(source, f),
				length = f === undefined ? $toLength(list.length) : list.length;
			const out = create_typed(C, [length], '%TypedArray%.from', length);
			for (let i = 0; i < length; i++) {
				const x = list[i];
				out[i] = map === undefined ? x : $call(map, self, x, i);
			}
			return out;
		},
		get [$$species]() {
			return this;
		}
	},
	{ from: 1 }
);

const T = '%TypedArray%.prototype.';
const check_typed = (x, what) => {
	if (!is_typed(x)) $typeError(`Method ${T}${what} called on incompatible receiver ${$show(x)}`);
};
const check_getter = (x, what) => {
	if (!is_typed(x))
		$typeError(
			`Method get ${what === 'buffer' ? '%TypedArray%' : 'TypedArray'}.prototype.${what} called on incompatible receiver ${$show(x)}`
		);
};
$methods(
	$$TypedArrayPrototype,
	{
		get buffer() {
			check_getter(this, 'buffer');
			return $slot(this, 0);
		},
		get byteLength() {
			check_getter(this, 'byteLength');
			return $max($viewSize(this), 0);
		},
		get byteOffset() {
			check_getter(this, 'byteOffset');
			return $viewSize(this) < 0 ? 0 : $slot(this, 2);
		},
		get length() {
			check_getter(this, 'length');
			return length_now(this);
		},
		entries() {
			typed_length(this, `${T}entries`);
			return iterate_array(this, 2);
		},
		keys() {
			typed_length(this, `${T}keys`);
			return iterate_array(this, 0);
		},
		values() {
			typed_length(this, `${T}values`);
			return iterate_array(this, 1);
		},
		at(index) {
			const length = typed_length(this, `${T}at`),
				i = $toInteger(index),
				k = i < 0 ? length + i : i;
			return k < 0 || k >= length ? undefined : this[k];
		},
		copyWithin(target, start, end) {
			const what = `${T}copyWithin`,
				length = typed_length(this, what),
				to = place(target, length, 0),
				from = place(start, length, 0),
				n = $min(place(end, length, length) - from, length - to);
			if (n <= 0) return this;
			const now = typed_length(this, what),
				size = SIZES[$kindOf(this)],
				count = $min(n, $min(now - to, now - from)),
				b = $slot(this, 0),
				at = $slot(this, 2);
			if (count > 0) $copyBytes(b, at + to * size, [b, at + from * size, count * size]);
			return this;
		},
		every(test, self) {
			const length = typed_length(this, `${T}every`);
			check_function(test);
			for (let i = 0; i < length; i++) if (!$call(test, self, this[i], i, this)) return false;
			return true;
		},
		fill(value, start, end) {
			const what = `${T}fill`,
				length = typed_length(this, what),
				v = element_from(this, value),
				from = place(start, length, 0),
				last = $min(place(end, length, length), typed_length(this, what));
			for (let i = from; i < last; i++) this[i] = v;
			return this;
		},
		filter(test, self) {
			const what = `${T}filter`,
				length = typed_length(this, what),
				kept = [];
			check_function(test);
			for (let i = 0; i < length; i++) {
				const x = this[i];
				if ($call(test, self, x, i, this)) $push(kept, x);
			}
			const out = typed_like(this, [kept.length], what, kept.length);
			for (let i = 0; i < kept.length; i++) out[i] = kept[i];
			return out;
		},
		find(test, self) {
			const length = typed_length(this, `${T}find`);
			check_function(test);
			for (let i = 0; i < length; i++) {
				const x = this[i];
				if ($call(test, self, x, i, this)) return x;
			}
		},
		findIndex(test, self) {
			const length = typed_length(this, `${T}findIndex`);
			check_function(test);
			for (let i = 0; i < length; i++) if ($call(test, self, this[i], i, this)) return i;
			return -1;
		},
		findLast(test, self) {
			const length = typed_length(this, `${T}findLast`);
			check_function(test);
			for (let i = length - 1; i >= 0; i--) {
				const x = this[i];
				if ($call(test, self, x, i, this)) return x;
			}
		},
		findLastIndex(test, self) {
			const length = typed_length(this, `${T}findLastIndex`);
			check_function(test);
			for (let i = length - 1; i >= 0; i--) if ($call(test, self, this[i], i, this)) return i;
			return -1;
		},
		forEach(callback, self) {
			const length = typed_length(this, `${T}forEach`);
			check_function(callback);
			for (let i = 0; i < length; i++) $call(callback, self, this[i], i, this);
		},
		includes(value, from) {
			const length = typed_length(this, `${T}includes`);
			if (length === 0) return false;
			for (let i = place(from, length, 0); i < length; i++) if ($sameValueZero(this[i], value)) return true;
			return false;
		},
		indexOf(value, from) {
			const length = typed_length(this, `${T}indexOf`);
			if (length === 0) return -1;
			for (let i = place(from, length, 0); i < length; i++) if (i in this && this[i] === value) return i;
			return -1;
		},
		join(between) {
			const length = typed_length(this, `${T}join`);
			return join(this, length, between === undefined ? ',' : `${between}`, (x) => `${x}`);
		},
		lastIndexOf(value, from) {
			const length = typed_length(this, `${T}lastIndexOf`);
			if (length === 0) return -1;
			const n = $count(arguments) > 1 ? $toInteger(from) : length - 1;
			for (let i = n < 0 ? length + n : $min(n, length - 1); i >= 0; i--) if (i in this && this[i] === value) return i;
			return -1;
		},
		map(callback, self) {
			const what = `${T}map`,
				length = typed_length(this, what);
			check_function(callback);
			const out = typed_like(this, [length], what, length);
			for (let i = 0; i < length; i++) out[i] = $call(callback, self, this[i], i, this);
			return out;
		},
		reverse() {
			const length = typed_length(this, `${T}reverse`);
			for (let low = 0, high = length - 1; low < high; low++, high--) {
				const x = this[low];
				this[low] = this[high];
				this[high] = x;
			}
			return this;
		},
		reduce(callback, first) {
			const length = typed_length(this, `${T}reduce`);
			check_function(callback);
			let i = 0,
				sum = first;
			if ($count(arguments) < 2) {
				if (length === 0) $typeError('Reduce of empty array with no initial value');
				sum = this[i++];
			}
			for (; i < length; i++) sum = callback(sum, this[i], i, this);
			return sum;
		},
		reduceRight(callback, first) {
			const length = typed_length(this, `${T}reduceRight`);
			check_function(callback);
			let i = length - 1,
				sum = first;
			if ($count(arguments) < 2) {
				if (length === 0) $typeError('Reduce of empty array with no initial value');
				sum = this[i--];
			}
			for (; i >= 0; i--) sum = callback(sum, this[i], i, this);
			return sum;
		},
		set(source, offset) {
			check_typed(this, 'set');
			const what = `${T}set`,
				to = $toInteger(offset),
				outside = 'offset is out of bounds';
			if (to < 0) $rangeError(outside);
			const length = typed_length(this, what);
			if (is_typed(source)) {
				const n = typed_length(source, what),
					kind = $kindOf(this),
					other = $kindOf(source);
				if (is_big_kind(kind) !== is_big_kind(other)) mixed();
				if (n + to > length) $rangeError(outside);
				if (kind === other)
					$copyBytes($slot(this, 0), $slot(this, 2) + to * SIZES[kind], [$slot(source, 0), $slot(source, 2), n * SIZES[kind]]);
				else {
					const from = $slot(source, 0) === $slot(this, 0) ? elements(source, n, true) : source;
					for (let i = 0; i < n; i++) this[to + i] = from[i];
				}
				return;
			}
			const from = $toObject(source),
				n = $toLength(from.length);
			if (n + to > length) $rangeError(outside);
			for (let i = 0; i < n; i++) this[to + i] = from[i];
		},
		slice(start, end) {
			const what = `${T}slice`,
				length = typed_length(this, what),
				from = place(start, length, 0),
				last = place(end, length, length),
				n = $max(last - from, 0),
				out = typed_like(this, [n], what, n);
			if (n === 0) return out;
			const count = $max($min(last, typed_length(this, what)) - from, 0),
				kind = $kindOf(this);
			if (kind === $kindOf(out)) {
				const size = SIZES[kind],
					room = $min(count, length_now(out));
				// One byte after the other, which matters if both look at the same bytes.
				$copyBytes($slot(out, 0), $slot(out, 2), [$slot(this, 0), $slot(this, 2) + from * size, room * size, true]);
			} else for (let i = 0; i < count; i++) out[i] = this[from + i];
			return out;
		},
		some(test, self) {
			const length = typed_length(this, `${T}some`);
			check_function(test);
			for (let i = 0; i < length; i++) if ($call(test, self, this[i], i, this)) return true;
			return false;
		},
		sort(compare) {
			check_order(compare);
			const length = typed_length(this, `${T}sort`),
				list = ordered(this, length, compare);
			for (let i = 0; i < length; i++) this[i] = list[i];
			return this;
		},
		subarray(begin, end) {
			check_typed(this, 'subarray');
			const length = length_now(this),
				from = place(begin, length, 0),
				size = SIZES[$kindOf(this)],
				b = $slot(this, 0),
				at = $slot(this, 2) + from * size;
			if ($slot(this, 3) === undefined && end === undefined) return typed_like(this, [b, at], `${T}subarray`);
			return typed_like(this, [b, at, $max(place(end, length, length) - from, 0)], `${T}subarray`);
		},
		toReversed() {
			const length = typed_length(this, `${T}toReversed`),
				out = typed_same(this, length);
			for (let i = 0; i < length; i++) out[i] = this[length - 1 - i];
			return out;
		},
		toSorted(compare) {
			check_order(compare);
			const length = typed_length(this, `${T}toSorted`),
				out = typed_same(this, length),
				list = ordered(this, length, compare);
			for (let i = 0; i < length; i++) out[i] = list[i];
			return out;
		},
		with(index, value) {
			const length = typed_length(this, `${T}with`),
				n = $toInteger(index),
				k = n < 0 ? length + n : n,
				v = element_from(this, value);
			if (k < 0 || k >= length_now(this)) $rangeError('Invalid typed array index');
			const out = typed_same(this, length);
			for (let i = 0; i < length; i++) out[i] = i === k ? v : this[i];
			return out;
		},
		toLocaleString() {
			const length = typed_length(this, `${T}toLocaleString`),
				args = arguments,
				locales = args[0],
				options = args[1];
			return join(this, length, ',', (x) => `${x.toLocaleString(locales, options)}`);
		},
		get [$$toStringTag]() {
			return is_typed(this) ? `${KINDS[$kindOf(this)]}Array` : undefined;
		}
	},
	{
		fill: 1,
		set: 1,
		includes: 1,
		indexOf: 1,
		lastIndexOf: 1,
		reduce: 1,
		reduceRight: 1,
		copyWithin: 2,
		every: 1,
		filter: 1,
		find: 1,
		findIndex: 1,
		findLast: 1,
		findLastIndex: 1,
		forEach: 1,
		map: 1,
		some: 1
	}
);
$define($$TypedArrayPrototype, 'toString', $$ArrayPrototype.toString, 5);
$define($$TypedArrayPrototype, $$iterator, $$TypedArrayPrototype.values, 5);

// Bytes as text

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const check_bytes = (x, what) => {
	if (!is_typed(x) || $kindOf(x) !== 1)
		$typeError(`Method Uint8Array.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
const check_string = (s) => {
	if (typeof s !== 'string') $typeError('input argument must be a string');
};
const options_of = (x) => {
	if (x === undefined) return { __proto__: null };
	if (!$isObject(x)) $typeError(`invalid option ${$show(x)}`);
	return x;
};
const choice = (options, name, usual, others) => {
	const x = options[name];
	if (x === undefined) return usual;
	if (x === usual) return x;
	for (let i = 0; i < others.length; i++) if (x === others[i]) return x;
	$typeError(`invalid option ${$show(x)}`);
};
const alphabet_of = (options) => choice(options, 'alphabet', 'base64', ['base64url']) === 'base64url';

/** Reads at most `most` bytes. Gives them, how much of the text they are, and what is wrong with the text, if anything. */
const read_base64 = (s, url, last, most) => {
	const bytes = [],
		length = s.length;
	if (most === 0) return { read: 0, bytes, wrong: undefined };
	const skip = (i) => {
		for (; i < length; i++) {
			const c = $charCode(s, i);
			if (c !== 32 && c !== 9 && c !== 10 && c !== 12 && c !== 13) break;
		}
		return i;
	};
	const no = 'Found a character that cannot be part of a valid base64 string.',
		single = 'The base64 input terminates with a single character, excluding padding (=).';
	let read = 0,
		n = 0,
		bits = 0;
	const finish = (strict) => {
		if (n === 2) {
			if (strict && bits & 15) return false;
			$push(bytes, bits >> 4);
		} else {
			if (strict && bits & 3) return false;
			$push(bytes, bits >> 10);
			$push(bytes, (bits >> 2) & 255);
		}
		return true;
	};
	for (let i = 0; ;) {
		i = skip(i);
		if (i === length) {
			if (n > 0) {
				if (last === 'stop-before-partial') return { read, bytes, wrong: undefined };
				if (last === 'strict')
					return { read, bytes, wrong: n === 1 ? single : 'The base64 input terminates with a partial chunk.' };
				if (n === 1) return { read, bytes, wrong: single };
				finish(false);
			}
			return { read: length, bytes, wrong: undefined };
		}
		const c = $charCode(s, i++);
		if (c === 61) {
			if (n < 2) return { read, bytes, wrong: no };
			i = skip(i);
			if (n === 2) {
				if (i === length) return { read, bytes, wrong: last === 'stop-before-partial' ? undefined : no };
				if ($charCode(s, i) === 61) i = skip(i + 1);
				else return { read, bytes, wrong: no };
			}
			if (i < length) return { read, bytes, wrong: no };
			if (!finish(last === 'strict')) return { read, bytes, wrong: 'The base64 input terminates with non-zero padding bits.' };
			return { read: length, bytes, wrong: undefined };
		}
		const v =
			c >= 65 && c <= 90
				? c - 65
				: c >= 97 && c <= 122
					? c - 71
					: c >= 48 && c <= 57
						? c + 4
						: c === (url ? 45 : 43)
							? 62
							: c === (url ? 95 : 47)
								? 63
								: -1;
		if (v < 0) return { read, bytes, wrong: no };
		const left = most - bytes.length;
		if ((left === 1 && n === 2) || (left === 2 && n === 3)) return { read, bytes, wrong: undefined };
		bits = (bits << 6) | v;
		if (++n < 4) continue;
		$push(bytes, bits >> 16);
		$push(bytes, (bits >> 8) & 255);
		$push(bytes, bits & 255);
		n = bits = 0;
		read = i;
		if (bytes.length === most) return { read, bytes, wrong: undefined };
	}
};
const read_hex = (s, most) => {
	const bytes = [],
		wrong = 'Input string must contain hex characters in even length';
	if (s.length % 2) return { read: 0, bytes, wrong };
	const digit = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1);
	let read = 0;
	for (; read < s.length && bytes.length < most; read += 2) {
		const a = digit($charCode(s, read)),
			b = digit($charCode(s, read + 1));
		if (a < 0 || b < 0) return { read, bytes, wrong };
		$push(bytes, a * 16 + b);
	}
	return { read, bytes, wrong: undefined };
};
const new_bytes = (r) => {
	if (r.wrong !== undefined) $syntaxError(r.wrong);
	return fill_from($make($$Uint8ArrayPrototype, 'TypedArray'), 1, r.bytes, r.bytes.length);
};
const store_bytes = (o, r) => {
	for (let i = 0; i < r.bytes.length; i++) o[i] = r.bytes[i];
	if (r.wrong !== undefined) $syntaxError(r.wrong);
	return { read: r.read, written: r.bytes.length };
};
const Uint8Array = typed_constructors[1],
	ENDINGS = ['strict', 'stop-before-partial'];
$methods(
	Uint8Array,
	{
		fromBase64(string, options) {
			check_string(string);
			options = options_of(options);
			const url = alphabet_of(options),
				last = choice(options, 'lastChunkHandling', 'loose', ENDINGS);
			return new_bytes(read_base64(string, url, last, max_length));
		},
		fromHex(string) {
			check_string(string);
			return new_bytes(read_hex(string, max_length));
		}
	},
	{ fromBase64: 1 }
);
$methods(
	$$Uint8ArrayPrototype,
	{
		setFromBase64(string, options) {
			check_bytes(this, 'setFromBase64');
			check_string(string);
			options = options_of(options);
			const url = alphabet_of(options),
				last = choice(options, 'lastChunkHandling', 'loose', ENDINGS);
			return store_bytes(this, read_base64(string, url, last, typed_length(this, 'Uint8Array.prototype.setFromBase64')));
		},
		setFromHex(string) {
			check_bytes(this, 'setFromHex');
			check_string(string);
			return store_bytes(this, read_hex(string, typed_length(this, 'Uint8Array.prototype.setFromHex')));
		},
		toBase64(options) {
			check_bytes(this, 'toBase64');
			options = options_of(options);
			const letters = LETTERS + (alphabet_of(options) ? '-_' : '+/'),
				bare = !!options.omitPadding,
				n = typed_length(this, 'Uint8Array.prototype.toBase64');
			let s = '';
			for (let i = 0; i < n; i += 3) {
				const bits = (this[i] << 16) | ((i + 1 < n ? this[i + 1] : 0) << 8) | (i + 2 < n ? this[i + 2] : 0),
					end = bare ? '' : '=';
				s +=
					letters[bits >> 18] +
					letters[(bits >> 12) & 63] +
					(i + 1 < n ? letters[(bits >> 6) & 63] : end) +
					(i + 2 < n ? letters[bits & 63] : end);
			}
			return s;
		},
		toHex() {
			check_bytes(this, 'toHex');
			const n = typed_length(this, 'Uint8Array.prototype.toHex'),
				digits = '0123456789abcdef';
			let s = '';
			for (let i = 0; i < n; i++) s += digits[this[i] >> 4] + digits[this[i] & 15];
			return s;
		}
	},
	{ setFromBase64: 1, toBase64: 0 }
);
