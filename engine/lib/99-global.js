$methods($global(), {
	eval(text) {
		if (typeof text !== 'string' && !($isObject(text) && text.$trust === 'TrustedScript')) return text;
		const trusted = typeof text !== 'string';
		before_code(trusted ? text.$trusted_text : text, 'eval', trusted);
		$refuse('eval');
	}
});
const globals = {
	__proto__: null,
	AggregateError,
	Array,
	ArrayBuffer,
	AsyncDisposableStack,
	BigInt,
	Boolean,
	DataView,
	Date,
	DisposableStack,
	Error,
	EvalError,
	FinalizationRegistry,
	Function,
	Iterator,
	JSON,
	Map,
	Math,
	Number,
	Object,
	Promise,
	Proxy,
	RangeError,
	ReferenceError,
	Reflect,
	RegExp,
	Set,
	String,
	SuppressedError,
	Symbol,
	SyntaxError,
	TypeError,
	URIError,
	WeakMap,
	WeakRef,
	WeakSet,
	globalThis: $global()
};
globals.Intl = Intl;
for (let i = 0; i < typed_constructors.length; i++) globals[typed_constructors[i].name] = typed_constructors[i];
// What exists in browsers and is not here yet, or never will be. Asking for it says so.
for (const name of ['Atomics', 'ShadowRealm', 'SharedArrayBuffer', 'Temporal']) {
	const refuse = () => {
		$refuse(name === 'Atomics' || name === 'SharedArrayBuffer' ? 'shared-memory' : name);
	};
	$push(refusers, refuse);
	$accessor($global(), name, refuse, (v) => {
		$define($global(), name, v, 5);
	});
}
for (const name in globals) $define($global(), name, globals[name], 5);
$define($global(), 'Infinity', Infinity, 0);
$define($global(), 'NaN', NaN, 0);
$define($global(), 'undefined', undefined, 0);
