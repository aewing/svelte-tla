$methods($global(), {
	eval(text) {
		if (typeof text !== 'string') return text;
		$refuse('eval');
	}
});
const globals = {
	__proto__: null, AggregateError, Array, AsyncDisposableStack, BigInt, Boolean, Date, DisposableStack, Error, EvalError, FinalizationRegistry, Function, Iterator, JSON, Map, Math, Number, Object, Promise, Proxy, RangeError,
	ReferenceError, Reflect, RegExp, Set, String, SuppressedError, Symbol, SyntaxError, TypeError, URIError, WeakMap, WeakRef, WeakSet, globalThis: $global()
};
for (const name in globals) $define($global(), name, globals[name], 5);
$define($global(), 'Infinity', Infinity, 0);
$define($global(), 'NaN', NaN, 0);
$define($global(), 'undefined', undefined, 0);
