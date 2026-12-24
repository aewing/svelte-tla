$$IteratorPrototype = $make($$ObjectPrototype, 'Plain');
$methods($$IteratorPrototype, {
	[$$iterator]() {
		return this;
	}
});
$$AsyncIteratorPrototype = $make($$ObjectPrototype, 'Plain');
$methods($$AsyncIteratorPrototype, {
	[$$asyncIterator]() {
		return this;
	}
});

/** An iterator of the engine's own keeps what it needs in hidden slots. The first says what kind it is. */
function make_iterator(proto, kind, a, b, c) {
	const it = $make(proto, 'Hidden');
	$setSlot(it, 0, kind);
	$setSlot(it, 1, a);
	$setSlot(it, 2, b);
	$setSlot(it, 3, c);
	return it;
}
const check_iterator = (it, kind) => {
	if (!$brand(it, kind)) $typeError(`next method called on incompatible receiver ${$show(it)}`);
};

// Arrays. Slots: the array, the next index, and 0 for keys, 1 for values, 2 for both.

$$ArrayIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$ArrayIteratorPrototype, {
	next() {
		check_iterator(this, 'Array Iterator');
		const a = $slot(this, 1);
		if (a === undefined) return { value: undefined, done: true };
		const i = $slot(this, 2),
			kind = $slot(this, 3),
			length = $is(a, 'TypedArray') ? $typedLength(a) : $toLength(a.length);
		if (i >= length) {
			$setSlot(this, 1, undefined);
			return { value: undefined, done: true };
		}
		$setSlot(this, 2, i + 1);
		return { value: kind === 0 ? i : kind === 1 ? a[i] : [i, a[i]], done: false };
	}
});
$define($$ArrayIteratorPrototype, $$toStringTag, 'Array Iterator', 4);
$$ArrayIteratorNext = $$ArrayIteratorPrototype.next;
const iterate_array = (a, kind) => make_iterator($$ArrayIteratorPrototype, 'Array Iterator', a, 0, kind);

// Generators

$define($$GeneratorFunctionPrototype, 'prototype', $$GeneratorPrototype, 4);
$setProto($$GeneratorPrototype, $$IteratorPrototype);
$define($$GeneratorPrototype, 'constructor', $$GeneratorFunctionPrototype, 4);
$methods($$GeneratorPrototype, {
	next(value) {
		return $resume(this, value, 0);
	},
	return(value) {
		return $resume(this, value, 2);
	},
	throw(error) {
		return $resume(this, error, 1);
	}
});
$define($$GeneratorPrototype, $$toStringTag, 'Generator', 4);

$define($$AsyncGeneratorFunctionPrototype, 'prototype', $$AsyncGeneratorPrototype, 4);
$setProto($$AsyncGeneratorPrototype, $$AsyncIteratorPrototype);
$define($$AsyncGeneratorPrototype, 'constructor', $$AsyncGeneratorFunctionPrototype, 4);
$methods($$AsyncGeneratorPrototype, {
	next(value) {
		return $request(this, value, 0);
	},
	return(value) {
		return $request(this, value, 2);
	},
	throw(error) {
		return $request(this, error, 1);
	}
});
$define($$AsyncGeneratorPrototype, $$toStringTag, 'AsyncGenerator', 4);

function function_kind(make, proto, tag) {
	$setProto(make, Function);
	$constructor(make, 1, proto);
	$setFlags(proto, 'constructor', 4);
	$define(proto, $$toStringTag, tag, 4);
}
function_kind(
	function GeneratorFunction(...text) {
		made_function('function*', text);
	},
	$$GeneratorFunctionPrototype,
	'GeneratorFunction'
);
function_kind(
	function AsyncGeneratorFunction(...text) {
		made_function('async function*', text);
	},
	$$AsyncGeneratorFunctionPrototype,
	'AsyncGeneratorFunction'
);
function_kind(
	function AsyncFunction(...text) {
		made_function('async function', text);
	},
	$$AsyncFunctionPrototype,
	'AsyncFunction'
);

/** Closes an iterator because something else has gone wrong. What goes wrong here is dropped. */
const close_quietly = (it) => {
	try {
		const f = it.return;
		if (f !== undefined && f !== null) $call(f, it);
	} catch {}
};
