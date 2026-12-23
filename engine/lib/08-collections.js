// Every entry of a map or set has a number, and later ones have higher numbers. Whoever goes through the entries keeps the
// number of the last one, so it does not matter which entries come and go in the meantime.

const check_kind = (x, kind, what) => {
	if (!$is(x, kind)) $typeError(`Method ${kind}.prototype.${what} called on incompatible receiver ${$show(x)}`);
};

function fill_collection(o, items, name, pairs) {
	if (items === undefined || items === null) return o;
	const add = o[name];
	if (!$isCallable(add)) $typeError(`'${$show(add)}' returned for property '${name}' of object '${$show(o)}' is not a function`);
	for (const x of items) {
		if (!pairs) {
			$call(add, o, x);
			continue;
		}
		if (!$isObject(x)) $typeError(`Iterator value ${$show(x)} is not an entry object`);
		$call(add, o, x[0], x[1]);
	}
	return o;
}

function Map(items) {
	if (new.target === undefined) $typeError("Constructor Map requires 'new'");
	return fill_collection($make($protoFrom(new.target, 'MapPrototype'), 'Map'), items, 'set', true);
}
$$MapPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Map, 0, $$MapPrototype);
const iterate_table = (o, kind, proto, name) => make_iterator(proto, name, o, -1, kind);
/** The next step of an iterator over a map or set. */
const next_entry = (it, name) => {
	check_iterator(it, name);
	const o = $slot(it, 1);
	if (o === undefined) return { value: undefined, done: true };
	const at = $entryAfter(o, $slot(it, 2));
	if (at < 0) {
		$setSlot(it, 1, undefined);
		return { value: undefined, done: true };
	}
	$setSlot(it, 2, $entryNumber(o, at));
	const kind = $slot(it, 3);
	return {
		value: kind === 0 ? $entryKey(o, at) : kind === 1 ? $entryValue(o, at) : [$entryKey(o, at), $entryValue(o, at)],
		done: false
	};
};

$methods(
	$$MapPrototype,
	{
		get(key) {
			check_kind(this, 'Map', 'get');
			return $tableGet(this, key);
		},
		set(key, value) {
			check_kind(this, 'Map', 'set');
			$tableSet(this, key === 0 ? 0 : key, value);
			return this;
		},
		has(key) {
			check_kind(this, 'Map', 'has');
			return $tableHas(this, key);
		},
		delete(key) {
			check_kind(this, 'Map', 'delete');
			return $tableDelete(this, key);
		},
		clear() {
			check_kind(this, 'Map', 'clear');
			$tableClear(this);
		},
		entries() {
			check_kind(this, 'Map', 'entries');
			return iterate_table(this, 2, $$MapIteratorPrototype, 'Map Iterator');
		},
		forEach(callback, self) {
			check_kind(this, 'Map', 'forEach');
			check_function(callback);
			for (let at = $entryAfter(this, -1), n; at >= 0; at = $entryAfter(this, n)) {
				n = $entryNumber(this, at);
				$call(callback, self, $entryValue(this, at), $entryKey(this, at), this);
			}
		},
		keys() {
			check_kind(this, 'Map', 'keys');
			return iterate_table(this, 0, $$MapIteratorPrototype, 'Map Iterator');
		},
		get size() {
			if (!$is(this, 'Map')) $typeError(`Method get Map.prototype.size called on incompatible receiver ${$show(this)}`);
			return $tableSize(this);
		},
		values() {
			check_kind(this, 'Map', 'values');
			return iterate_table(this, 1, $$MapIteratorPrototype, 'Map Iterator');
		},
		getOrInsert(key, value) {
			check_kind(this, 'Map', 'getOrInsert');
			if ($tableHas(this, key)) return $tableGet(this, key);
			$tableSet(this, key === 0 ? 0 : key, value);
			return value;
		},
		getOrInsertComputed(key, callback) {
			check_kind(this, 'Map', 'getOrInsertComputed');
			check_function(callback);
			if (key === 0) key = 0;
			if ($tableHas(this, key)) return $tableGet(this, key);
			const value = callback(key);
			$tableSet(this, key, value);
			return value;
		}
	},
	{ forEach: 1 }
);
$define($$MapPrototype, $$toStringTag, 'Map', 4);
$define($$MapPrototype, $$iterator, $$MapPrototype.entries, 5);
$$MapIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$MapIteratorPrototype, {
	next() {
		return next_entry(this, 'Map Iterator');
	}
});
$define($$MapIteratorPrototype, $$toStringTag, 'Map Iterator', 4);
$methods(Map, {
	groupBy(items, callback) {
		const { keys, groups } = group_by(items, callback, false),
			m = $make($$MapPrototype, 'Map');
		for (let i = 0; i < keys.length; i++) $tableSet(m, keys[i], groups[i]);
		return m;
	},
	get [$$species]() {
		return this;
	}
});

function Set(items) {
	if (new.target === undefined) $typeError("Constructor Set requires 'new'");
	return fill_collection($make($protoFrom(new.target, 'SetPrototype'), 'Set'), items, 'add', false);
}
$$SetPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Set, 0, $$SetPrototype);

/** What another set, or something like it, can do for the methods that take one. */
function set_like(x, name) {
	if (!$isObject(x)) $typeError(`Set.prototype.${name} argument must be an object`);
	const n = $toNumber(x.size);
	if (n !== n) $typeError("The 'size' property must be a number");
	const size = $toInteger(n);
	if (size < 0) $rangeError(`'${size}' is an invalid size`);
	const has = x.has;
	if (!$isCallable(has)) $typeError('string "has" is not a function');
	const keys = x.keys;
	if (!$isCallable(keys)) $typeError('string "keys" is not a function');
	return {
		__proto__: null,
		x,
		size,
		has: (v) => !!$call(has, x, v),
		keys: () => {
			const it = $call(keys, x);
			if (!$isObject(it)) $typeError(`${$show(it)} is not an object`);
			return { __proto__: null, it, next: it.next };
		}
	};
}
/** The next value of an iterator, or DONE. */
const DONE = $symbol('done');
const step = (it, next) => {
	const r = $call(next, it);
	if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
	return r.done ? DONE : r.value;
};
const close = (it) => {
	const f = it.return;
	if (f === undefined || f === null) return;
	const r = $call(f, it);
	if (!$isObject(r)) $typeError(`${$show(r)} is not an object`);
};
const copy_set = (s) => {
	const out = $make($$SetPrototype, 'Set');
	for (let at = $entryAfter(s, -1); at >= 0; at = $entryAfter(s, $entryNumber(s, at))) $tableSet(out, $entryKey(s, at));
	return out;
};

$methods(
	$$SetPrototype,
	{
		has(key) {
			check_kind(this, 'Set', 'has');
			return $tableHas(this, key);
		},
		add(key) {
			check_kind(this, 'Set', 'add');
			$tableSet(this, key === 0 ? 0 : key);
			return this;
		},
		delete(key) {
			check_kind(this, 'Set', 'delete');
			return $tableDelete(this, key);
		},
		clear() {
			check_kind(this, 'Set', 'clear');
			$tableClear(this);
		},
		entries() {
			check_kind(this, 'Set', 'entries');
			return iterate_table(this, 2, $$SetIteratorPrototype, 'Set Iterator');
		},
		forEach(callback, self) {
			check_kind(this, 'Set', 'forEach');
			check_function(callback);
			for (let at = $entryAfter(this, -1), n; at >= 0; at = $entryAfter(this, n)) {
				n = $entryNumber(this, at);
				const key = $entryKey(this, at);
				$call(callback, self, key, key, this);
			}
		},
		get size() {
			if (!$is(this, 'Set')) $typeError(`Method get Set.prototype.size called on incompatible receiver ${$show(this)}`);
			return $tableSize(this);
		},
		values() {
			check_kind(this, 'Set', 'values');
			return iterate_table(this, 0, $$SetIteratorPrototype, 'Set Iterator');
		},
		union(other) {
			check_kind(this, 'Set', 'union');
			const { it, next } = set_like(other, 'union').keys(),
				out = copy_set(this);
			for (let x = step(it, next); x !== DONE; x = step(it, next)) $tableSet(out, x === 0 ? 0 : x);
			return out;
		},
		intersection(other) {
			check_kind(this, 'Set', 'intersection');
			const o = set_like(other, 'intersection'),
				out = $make($$SetPrototype, 'Set');
			if ($tableSize(this) <= o.size) {
				for (let at = $entryAfter(this, -1), n; at >= 0; at = $entryAfter(this, n)) {
					n = $entryNumber(this, at);
					const key = $entryKey(this, at);
					if (o.has(key)) $tableSet(out, key);
				}
			} else {
				const { it, next } = o.keys();
				for (let x = step(it, next); x !== DONE; x = step(it, next)) if ($tableHas(this, x)) $tableSet(out, x === 0 ? 0 : x);
			}
			return out;
		},
		difference(other) {
			check_kind(this, 'Set', 'difference');
			const o = set_like(other, 'difference'),
				out = copy_set(this);
			if ($tableSize(this) <= o.size) {
				for (let at = $entryAfter(out, -1), n; at >= 0; at = $entryAfter(out, n)) {
					n = $entryNumber(out, at);
					const key = $entryKey(out, at);
					if (o.has(key)) $tableDelete(out, key);
				}
			} else {
				const { it, next } = o.keys();
				for (let x = step(it, next); x !== DONE; x = step(it, next)) $tableDelete(out, x);
			}
			return out;
		},
		symmetricDifference(other) {
			check_kind(this, 'Set', 'symmetricDifference');
			const { it, next } = set_like(other, 'symmetricDifference').keys(),
				out = copy_set(this);
			for (let x = step(it, next); x !== DONE; x = step(it, next))
				if ($tableHas(this, x)) $tableDelete(out, x);
				else $tableSet(out, x === 0 ? 0 : x);
			return out;
		},
		isSubsetOf(other) {
			check_kind(this, 'Set', 'isSubsetOf');
			const o = set_like(other, 'isSubsetOf');
			if ($tableSize(this) > o.size) return false;
			for (let at = $entryAfter(this, -1), n; at >= 0; at = $entryAfter(this, n)) {
				n = $entryNumber(this, at);
				if (!o.has($entryKey(this, at))) return false;
			}
			return true;
		},
		isSupersetOf(other) {
			check_kind(this, 'Set', 'isSupersetOf');
			const o = set_like(other, 'isSupersetOf');
			if ($tableSize(this) < o.size) return false;
			const { it, next } = o.keys();
			for (let x = step(it, next); x !== DONE; x = step(it, next))
				if (!$tableHas(this, x)) {
					close(it);
					return false;
				}
			return true;
		},
		isDisjointFrom(other) {
			check_kind(this, 'Set', 'isDisjointFrom');
			const o = set_like(other, 'isDisjointFrom');
			if ($tableSize(this) <= o.size) {
				for (let at = $entryAfter(this, -1), n; at >= 0; at = $entryAfter(this, n)) {
					n = $entryNumber(this, at);
					if (o.has($entryKey(this, at))) return false;
				}
			} else {
				const { it, next } = o.keys();
				for (let x = step(it, next); x !== DONE; x = step(it, next))
					if ($tableHas(this, x)) {
						close(it);
						return false;
					}
			}
			return true;
		}
	},
	{ forEach: 1 }
);
$define($$SetPrototype, $$toStringTag, 'Set', 4);
$define($$SetPrototype, 'keys', $$SetPrototype.values, 5);
$define($$SetPrototype, $$iterator, $$SetPrototype.values, 5);
$$SetIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$SetIteratorPrototype, {
	next() {
		const r = next_entry(this, 'Set Iterator'),
			v = r.value;
		if (!r.done && $slot(this, 3) === 2) v[1] = v[0];
		return r;
	}
});
$define($$SetIteratorPrototype, $$toStringTag, 'Set Iterator', 4);
$methods(Set, {
	get [$$species]() {
		return this;
	}
});

// Weak ones. Nobody can go through their entries.

const can_be_weak = (x) => $isObject(x) || (typeof x === 'symbol' && $symbolKey(x) === undefined);

function WeakMap(items) {
	if (new.target === undefined) $typeError("Constructor WeakMap requires 'new'");
	return fill_collection($make($protoFrom(new.target, 'WeakMapPrototype'), 'WeakMap'), items, 'set', true);
}
$$WeakMapPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(WeakMap, 0, $$WeakMapPrototype);
$methods($$WeakMapPrototype, {
	delete(key) {
		check_kind(this, 'WeakMap', 'delete');
		return $tableDelete(this, key);
	},
	get(key) {
		check_kind(this, 'WeakMap', 'get');
		return $tableGet(this, key);
	},
	set(key, value) {
		check_kind(this, 'WeakMap', 'set');
		if (!can_be_weak(key)) $typeError('Invalid value used as weak map key');
		$tableSet(this, key, value);
		return this;
	},
	has(key) {
		check_kind(this, 'WeakMap', 'has');
		return $tableHas(this, key);
	},
	getOrInsert(key, value) {
		check_kind(this, 'WeakMap', 'getOrInsert');
		if (!can_be_weak(key)) $typeError('Invalid value used as weak map key');
		if ($tableHas(this, key)) return $tableGet(this, key);
		$tableSet(this, key, value);
		return value;
	},
	getOrInsertComputed(key, callback) {
		check_kind(this, 'WeakMap', 'getOrInsertComputed');
		if (!can_be_weak(key)) $typeError('Invalid value used as weak map key');
		check_function(callback);
		if ($tableHas(this, key)) return $tableGet(this, key);
		const value = callback(key);
		$tableSet(this, key, value);
		return value;
	}
});
$define($$WeakMapPrototype, $$toStringTag, 'WeakMap', 4);

function WeakSet(items) {
	if (new.target === undefined) $typeError("Constructor WeakSet requires 'new'");
	return fill_collection($make($protoFrom(new.target, 'WeakSetPrototype'), 'WeakSet'), items, 'add', false);
}
$$WeakSetPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(WeakSet, 0, $$WeakSetPrototype);
$methods($$WeakSetPrototype, {
	delete(key) {
		check_kind(this, 'WeakSet', 'delete');
		return $tableDelete(this, key);
	},
	has(key) {
		check_kind(this, 'WeakSet', 'has');
		return $tableHas(this, key);
	},
	add(key) {
		check_kind(this, 'WeakSet', 'add');
		if (!can_be_weak(key)) $typeError('Invalid value used in weak set');
		$tableSet(this, key);
		return this;
	}
});
$define($$WeakSetPrototype, $$toStringTag, 'WeakSet', 4);

// What a WeakRef points to is never collected, and no callback of a FinalizationRegistry is ever called. The language allows
// that, and it keeps a program from depending on when the engine cleans up.

function WeakRef(target) {
	if (new.target === undefined) $typeError("Constructor WeakRef requires 'new'");
	if (!can_be_weak(target)) $typeError('WeakRef: invalid target');
	const r = $make($protoFrom(new.target, 'WeakRefPrototype'), 'WeakRef');
	$setSlot(r, 0, target);
	return r;
}
$$WeakRefPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(WeakRef, 1, $$WeakRefPrototype);
$methods($$WeakRefPrototype, {
	deref() {
		check_kind(this, 'WeakRef', 'deref');
		return $slot(this, 0);
	}
});
$define($$WeakRefPrototype, $$toStringTag, 'WeakRef', 4);

function FinalizationRegistry(cleanup) {
	if (new.target === undefined) $typeError("Constructor FinalizationRegistry requires 'new'");
	if (!$isCallable(cleanup)) $typeError('FinalizationRegistry: cleanup must be callable');
	const r = $make($protoFrom(new.target, 'FinalizationRegistryPrototype'), 'Registry');
	$setSlot(r, 0, []);
	return r;
}
$$FinalizationRegistryPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(FinalizationRegistry, 1, $$FinalizationRegistryPrototype);
const check_registry = (x, what) => {
	if (!$is(x, 'Registry'))
		$typeError(`Method FinalizationRegistry.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
$methods(
	$$FinalizationRegistryPrototype,
	{
		register(target, held, token) {
			check_registry(this, 'register');
			if (!can_be_weak(target)) $typeError('FinalizationRegistry.prototype.register: invalid target');
			if ($sameValue(target, held)) $typeError('FinalizationRegistry.prototype.register: target and holdings must not be same');
			if (!can_be_weak(token)) {
				if (token !== undefined) $typeError('Invalid unregister token');
				return;
			}
			$push($slot(this, 0), token);
		},
		unregister(token) {
			check_registry(this, 'unregister');
			if (!can_be_weak(token)) $typeError('Invalid unregister token');
			const list = $slot(this, 0),
				kept = [];
			for (let i = 0; i < list.length; i++) if (list[i] !== token) $push(kept, list[i]);
			$setSlot(this, 0, kept);
			return kept.length < list.length;
		}
	},
	{ register: 2 }
);
$define($$FinalizationRegistryPrototype, $$toStringTag, 'FinalizationRegistry', 4);
