$$Identity = (x) => x;

const check_object = (x, what) => {
	if (!$isObject(x)) $typeError(`${what} called on non-object`);
};
const check_function = (f) => {
	if (!$isCallable(f)) $notFunction(f);
};
/** Says why the prototype of `o` stays. */
const keeps_proto = (o, proto) => {
	for (let p = proto; p !== null; p = $getProto(p)) if (p === o) $typeError('Cyclic __proto__ value');
	$typeError(
		$isExtensible(o)
			? `Immutable prototype object '${$show(o)}' cannot have their prototype set`
			: `${$show(o)} is not extensible`
	);
};
const check_there = (x, what) => {
	if (x === undefined || x === null) $typeError(`${what} called on null or undefined`);
};

/** What reads a global that is not here says so. Looking at it as a property does too. */
const refusers = [];
const own_property = (o, key) => {
	const d = $getOwn(o, key);
	if (o === $global() && d !== undefined && d.get !== undefined)
		for (let i = 0; i < refusers.length; i++) if (refusers[i] === d.get) refusers[i]();
	return d;
};

// Functions

$becomes($$FunctionPrototype, () => {});
$$ThrowTypeError = () => {
	$typeError(
		"'caller', 'callee', and 'arguments' properties may not be accessed on strict mode functions or the arguments objects for calls to them"
	);
};
$name($$ThrowTypeError, '');
$freeze($$ThrowTypeError);

const not_applied = (name, f) =>
	$typeError(
		`Function.prototype.${name} was called on ${$show(f)}, which is ${f === null || f === undefined ? f : typeof f === 'object' ? 'an object' : `a ${typeof f}`} and not a function`
	);

/** Text is to run as code. A page puts its own rules here, which may throw. What they let through is refused. */
let before_code = (s, sink, trusted) => {};
/** Makes a function of texts: the names of what it takes, and then what it does. */
function made_function(start, parts) {
	let all_trusted = parts.length > 0,
		trusted;
	for (let i = 0; i < parts.length; i++) {
		if ($isObject(parts[i]) && parts[i].$trust === 'TrustedScript') trusted ??= parts[i].$trusted_text;
		else all_trusted = false;
		parts[i] = `${parts[i]}`;
	}
	let names = '';
	for (let i = 0; i < parts.length - 1; i++) names += (i > 0 ? ',' : '') + parts[i];
	const body = parts.length > 0 ? parts[parts.length - 1] : '';
	before_code(`(${start} anonymous(${names}\n) {\n${body}\n})`, 'Function', all_trusted, trusted);
	$refuse('eval');
}
function Function(...text) {
	made_function('function', text);
}
$constructor(Function, 1, $$FunctionPrototype);
$methods(
	$$FunctionPrototype,
	{
		apply(target, list) {
			if (!$isCallable(this)) not_applied('apply', this);
			if (list === undefined || list === null) return $call(this, target);
			return $apply(this, target, $listOf(list));
		},
		bind(target, ...args) {
			if (!$isCallable(this)) $typeError('Bind must be called on a function');
			const bound = $bind(this, target, args);
			let length = 0;
			if ($hasOwn(this, 'length')) {
				const n = this.length;
				if (typeof n === 'number') length = n === Infinity ? n : n === -Infinity ? 0 : $max($toInteger(n) - args.length, 0);
			}
			$define(bound, 'length', length, 4);
			const name = this.name;
			$define(bound, 'name', `bound ${typeof name === 'string' ? name : ''}`, 4);
			return bound;
		},
		call(target, ...args) {
			if (!$isCallable(this)) not_applied('call', this);
			return $apply(this, target, args);
		},
		toString() {
			if (!$isCallable(this)) $typeError("Function.prototype.toString requires that 'this' be a Function");
			return $functionText(this);
		}
	},
	{ apply: 2, bind: 1, call: 1 }
);
$methods($$FunctionPrototype, {
	[$$hasInstance](value) {
		return $ordinaryInstance(this, value);
	}
});
$setFlags($$FunctionPrototype, $$hasInstance, 0);
$accessor($$FunctionPrototype, 'caller', $$ThrowTypeError, $$ThrowTypeError);
$accessor($$FunctionPrototype, 'arguments', $$ThrowTypeError, $$ThrowTypeError);

const Infinity = 1 / 0,
	NaN = 0 / 0;

// Objects

function Object(value) {
	if (new.target !== undefined && new.target !== Object) return $make($protoFrom(new.target, 'ObjectPrototype'), 'Plain');
	return value === undefined || value === null ? {} : $toObject(value);
}
$constructor(Object, 1, $$ObjectPrototype);

function define_all(o, props) {
	const from = $toObject(props),
		keys = $ownKeys(from),
		found = [];
	for (let i = 0; i < keys.length; i++) if ($enumerable(from, keys[i])) $push(found, [keys[i], $toDescriptor(from[keys[i]])]);
	for (let i = 0; i < found.length; i++) $defineChecked(o, found[i][0], found[i][1]);
	return o;
}

/** kind: 0 for keys, 1 for values, 2 for both */
function own_enumerable(value, kind) {
	const o = $toObject(value),
		keys = $ownNames(o),
		out = [];
	for (let i = 0; i < keys.length; i++) {
		if ($enumerable(o, keys[i])) $push(out, kind === 0 ? keys[i] : kind === 1 ? o[keys[i]] : [keys[i], o[keys[i]]]);
	}
	return out;
}

/** Groups what an iterable gives. `as_key` is true for Object.groupBy. */
function group_by(items, callback, as_key) {
	check_there(items, 'groupBy');
	if (!$isCallable(callback)) $typeError(`${$show(callback)} is not a function`);
	const keys = [],
		groups = [];
	let k = 0;
	for (const value of items) {
		let key = callback(value, k);
		if (as_key) key = $toKey(key);
		else if (key === 0) key = 0;
		k++;
		let i = 0;
		while (i < keys.length && !$sameValue(keys[i], key)) i++;
		if (i === keys.length) {
			$push(keys, key);
			$push(groups, []);
		}
		$push(groups[i], value);
	}
	return { __proto__: null, keys, groups };
}

$methods(
	Object,
	{
		assign(target, ...sources) {
			const to = $toObject(target);
			for (let i = 0; i < sources.length; i++) {
				if (sources[i] === undefined || sources[i] === null) continue;
				const from = $toObject(sources[i]),
					keys = $ownKeys(from);
				for (let j = 0; j < keys.length; j++) if ($enumerable(from, keys[j])) to[keys[j]] = from[keys[j]];
			}
			return to;
		},
		getOwnPropertyDescriptor(o, key) {
			return own_property($toObject(o), $toKey(key));
		},
		getOwnPropertyDescriptors(value) {
			const o = $toObject(value),
				keys = $ownKeys(o),
				out = {};
			for (let i = 0; i < keys.length; i++) {
				const d = $getOwn(o, keys[i]);
				if (d !== undefined) $define(out, keys[i], d, 7);
			}
			return out;
		},
		getOwnPropertyNames(o) {
			return $ownNames($toObject(o));
		},
		getOwnPropertySymbols(o) {
			return $ownSymbols($toObject(o));
		},
		hasOwn(value, key) {
			const o = $toObject(value);
			return $hasOwn(o, $toKey(key));
		},
		is(a, b) {
			return $sameValue(a, b);
		},
		preventExtensions(o) {
			if ($isObject(o) && !$preventExtensions(o)) $typeError("'preventExtensions' on proxy: trap returned falsish");
			return o;
		},
		seal(o) {
			if ($isObject(o) && !$setIntegrity(o, false)) $typeError('Cannot seal');
			return o;
		},
		create(proto, props) {
			if (!$isObject(proto) && proto !== null) $typeError(`Object prototype may only be an Object or null: ${$show(proto)}`);
			const o = $make(proto, 'Plain');
			return props === undefined ? o : define_all(o, props);
		},
		defineProperties(o, props) {
			check_object(o, 'Object.defineProperties');
			return define_all(o, props);
		},
		defineProperty(o, key, d) {
			check_object(o, 'Object.defineProperty');
			$defineChecked(o, $toKey(key), $toDescriptor(d));
			return o;
		},
		freeze(o) {
			if ($isObject(o) && !$setIntegrity(o, true)) $typeError('Cannot freeze');
			return o;
		},
		getPrototypeOf(o) {
			return $getProto($toObject(o));
		},
		setPrototypeOf(o, proto) {
			check_there(o, 'Object.setPrototypeOf');
			if (!$isObject(proto) && proto !== null) $typeError(`Object prototype may only be an Object or null: ${$show(proto)}`);
			if ($isObject(o) && !$setProto(o, proto)) keeps_proto(o, proto);
			return o;
		},
		isExtensible(o) {
			return $isObject(o) && $isExtensible(o);
		},
		isFrozen(o) {
			return !$isObject(o) || $hasIntegrity(o, true);
		},
		isSealed(o) {
			return !$isObject(o) || $hasIntegrity(o, false);
		},
		keys(o) {
			return own_enumerable(o, 0);
		},
		entries(o) {
			return own_enumerable(o, 2);
		},
		fromEntries(entries) {
			check_there(entries, 'Object.fromEntries');
			const o = {};
			for (const e of entries) {
				if (!$isObject(e)) $typeError(`Iterator value ${$show(e)} is not an entry object`);
				const k = e[0],
					v = e[1];
				$define(o, $toKey(k), v, 7);
			}
			return o;
		},
		values(o) {
			return own_enumerable(o, 1);
		},
		groupBy(items, callback) {
			const { keys, groups } = group_by(items, callback, true),
				o = $make(null, 'Plain');
			for (let i = 0; i < keys.length; i++) $define(o, keys[i], groups[i], 7);
			return o;
		}
	},
	{ assign: 2 }
);

const lookup = (o, key, which) => {
	for (o = $toObject(o), key = $toKey(key); o !== null; o = $getProto(o)) {
		const d = $getOwn(o, key);
		if (d !== undefined) return $hasOwn(d, which) ? d[which] : undefined;
	}
};
$methods($$ObjectPrototype, {
	__defineGetter__(key, get) {
		const o = $toObject(this);
		if (!$isCallable(get)) $typeError('Object.prototype.__defineGetter__: Expecting function');
		$defineChecked(o, $toKey(key), $toDescriptor({ __proto__: null, get, enumerable: true, configurable: true }));
	},
	__defineSetter__(key, set) {
		const o = $toObject(this);
		if (!$isCallable(set)) $typeError('Object.prototype.__defineSetter__: Expecting function');
		$defineChecked(o, $toKey(key), $toDescriptor({ __proto__: null, set, enumerable: true, configurable: true }));
	},
	hasOwnProperty(key) {
		const k = $toKey(key);
		return $hasOwn($toObject(this), k);
	},
	__lookupGetter__(key) {
		return lookup(this, key, 'get');
	},
	__lookupSetter__(key) {
		return lookup(this, key, 'set');
	},
	isPrototypeOf(value) {
		if (!$isObject(value)) return false;
		const o = $toObject(this);
		for (;;) {
			value = $getProto(value);
			if (value === null) return false;
			if (value === o) return true;
		}
	},
	propertyIsEnumerable(key) {
		const k = $toKey(key);
		return $enumerable($toObject(this), k);
	},
	toString() {
		if (this === undefined) return '[object Undefined]';
		if (this === null) return '[object Null]';
		const o = $toObject(this),
			usual = $objectKind(o),
			tag = o[$$toStringTag];
		return `[object ${typeof tag === 'string' ? tag : usual}]`;
	},
	valueOf() {
		return $toObject(this);
	},
	get __proto__() {
		return $getProto($toObject(this));
	},
	set __proto__(proto) {
		check_there(this, 'Object.prototype.__proto__');
		if ((!$isObject(proto) && proto !== null) || !$isObject(this)) return;
		if (!$setProto(this, proto)) keeps_proto(this, proto);
	},
	toLocaleString() {
		check_there(this, 'Object.prototype.toLocaleString');
		return this.toString();
	}
});

// Errors

const cause_of = (e, options) => {
	if ($isObject(options) && 'cause' in options) $define(e, 'cause', options.cause, 5);
};

function make_error(target, usual, message, options) {
	const e = $make($protoFrom(target, usual), 'Error');
	$define(e, 'stack', undefined, 5);
	if (message !== undefined) $define(e, 'message', `${message}`, 5);
	cause_of(e, options);
	$setStack(e);
	return e;
}

function Error(message, options) {
	return make_error(new.target ?? Error, 'ErrorPrototype', message, options);
}
$$ErrorPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Error, 1, $$ErrorPrototype);
$define($$ErrorPrototype, 'name', 'Error', 5);
$define($$ErrorPrototype, 'message', '', 5);
$methods($$ErrorPrototype, {
	toString() {
		if (!$isObject(this)) $typeError("Error.prototype.toString requires that 'this' be a JSReceiver");
		let name = this.name,
			message = this.message;
		name = name === undefined ? 'Error' : `${name}`;
		message = message === undefined ? '' : `${message}`;
		return name === '' ? message : message === '' ? name : `${name}: ${message}`;
	}
});
$define(Error, 'stackTraceLimit', 10, 7);
$methods(
	Error,
	{
		captureStackTrace(o, above = undefined) {
			if (!$isObject(o)) $typeError(`Invalid object passed to captureStackTrace`);
			$define(o, 'stack', undefined, 5);
			$setStack(o, above);
		},
		isError(e) {
			return $is(e, 'Error');
		}
	},
	{ captureStackTrace: 2 }
);

function error_kind(make, name, length = 1) {
	const proto = $make($$ErrorPrototype, 'Plain');
	$setProto(make, Error);
	$constructor(make, length, proto);
	$define(proto, 'name', name, 5);
	$define(proto, 'message', '', 5);
	return proto;
}
function EvalError(message, options) {
	return make_error(new.target ?? EvalError, 'EvalErrorPrototype', message, options);
}
function RangeError(message, options) {
	return make_error(new.target ?? RangeError, 'RangeErrorPrototype', message, options);
}
function ReferenceError(message, options) {
	return make_error(new.target ?? ReferenceError, 'ReferenceErrorPrototype', message, options);
}
function SyntaxError(message, options) {
	return make_error(new.target ?? SyntaxError, 'SyntaxErrorPrototype', message, options);
}
function TypeError(message, options) {
	return make_error(new.target ?? TypeError, 'TypeErrorPrototype', message, options);
}
function URIError(message, options) {
	return make_error(new.target ?? URIError, 'URIErrorPrototype', message, options);
}
$$EvalErrorPrototype = error_kind(EvalError, 'EvalError');
$$RangeErrorPrototype = error_kind(RangeError, 'RangeError');
$$ReferenceErrorPrototype = error_kind(ReferenceError, 'ReferenceError');
$$SyntaxErrorPrototype = error_kind(SyntaxError, 'SyntaxError');
$$TypeErrorPrototype = error_kind(TypeError, 'TypeError');
$$URIErrorPrototype = error_kind(URIError, 'URIError');

function AggregateError(errors, message, options) {
	const e = make_error(new.target ?? AggregateError, 'AggregateErrorPrototype', message, options),
		list = [];
	for (const x of errors) $push(list, x);
	$define(e, 'errors', list, 5);
	return e;
}
$$AggregateErrorPrototype = error_kind(AggregateError, 'AggregateError', 2);

function SuppressedError(error, suppressed, message) {
	const e = make_error(new.target ?? SuppressedError, 'SuppressedErrorPrototype', message);
	$define(e, 'error', error, 5);
	$define(e, 'suppressed', suppressed, 5);
	return e;
}
$$SuppressedErrorPrototype = error_kind(SuppressedError, 'SuppressedError', 3);

// Booleans and symbols

function Boolean(value) {
	const b = !!value;
	return new.target === undefined ? b : $box(b, $protoFrom(new.target, 'BooleanPrototype'));
}
$$BooleanPrototype = $box(false, $$ObjectPrototype);
$constructor(Boolean, 1, $$BooleanPrototype);
const boolean_of = (x, what) => {
	if (typeof x === 'boolean') return x;
	if ($is(x, 'Boolean')) return $slot(x, 0);
	$typeError(`Boolean.prototype.${what} requires that 'this' be a Boolean`);
};
$methods($$BooleanPrototype, {
	toString() {
		return boolean_of(this, 'toString') ? 'true' : 'false';
	},
	valueOf() {
		return boolean_of(this, 'valueOf');
	}
});

function Symbol(description) {
	if (new.target !== undefined) $typeError('Symbol is not a constructor');
	return $symbol(description === undefined ? undefined : `${description}`);
}
$length(Symbol, 0);
$$SymbolPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Symbol, 0, $$SymbolPrototype);
$knownSymbols(Symbol);
$methods(Symbol, {
	for(key) {
		return $symbolFor(`${key}`);
	},
	keyFor(symbol) {
		if (typeof symbol !== 'symbol') $typeError(`${$show(symbol)} is not a symbol`);
		return $symbolKey(symbol);
	}
});
const symbol_of = (x, what) => {
	if (typeof x === 'symbol') return x;
	if ($is(x, 'Symbol')) return $slot(x, 0);
	$typeError(`${what} requires that 'this' be a Symbol`);
};
$methods($$SymbolPrototype, {
	toString() {
		return $symbolText(symbol_of(this, 'Symbol.prototype.toString'));
	},
	valueOf() {
		return symbol_of(this, 'Symbol.prototype.valueOf');
	},
	get description() {
		return $description(symbol_of(this, 'Symbol.prototype.description'));
	},
	[$$toPrimitive](hint) {
		return symbol_of(this, 'Symbol.prototype [ @@toPrimitive ]');
	}
});
$setFlags($$SymbolPrototype, $$toPrimitive, 4);
$define($$SymbolPrototype, $$toStringTag, 'Symbol', 4);
