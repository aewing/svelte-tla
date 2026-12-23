$methods($global(), {
	eval(text) {
		if (typeof text === 'string') $refuse('eval');
		return text;
	}
});
$methods($global(), {
	globalThis: $global(), Object, Function, Error, EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError, AggregateError,
	SuppressedError, Boolean, Symbol, Reflect, Proxy, Promise
});
$define($global(), 'undefined', undefined, 0);
$define($global(), 'NaN', NaN, 0);
$define($global(), 'Infinity', Infinity, 0);
