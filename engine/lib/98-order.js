// Programs can see the order of the properties of what the language brings along. It is that of Chrome, which
// gates/same/pages/order.html compares.

// Proposals that test262 has tests of and no browser has yet.
if (!$testing()) {
	$delete($$IteratorPrototype, 'chunks');
	$delete($$IteratorPrototype, 'windows');
}

$order(Function.prototype, 'length name constructor apply bind call toString arguments caller', [Symbol.hasInstance]);
$order(
	Array.prototype,
	'length constructor at concat copyWithin fill find findIndex findLast findLastIndex lastIndexOf pop push reverse shift ' +
		'unshift slice sort splice includes indexOf join keys entries values forEach filter flat flatMap map every some reduce ' +
		'reduceRight toReversed toSorted toSpliced with toLocaleString toString',
	[Symbol.iterator, Symbol.unscopables]
);
$order(
	String.prototype,
	'length constructor anchor at big blink bold charAt charCodeAt codePointAt concat endsWith fontcolor fontsize fixed ' +
		'includes indexOf isWellFormed italics lastIndexOf link localeCompare match matchAll normalize padEnd padStart repeat ' +
		'replace replaceAll search slice small split strike sub substr substring sup startsWith toString toWellFormed trim ' +
		'trimStart trimLeft trimEnd trimRight toLocaleLowerCase toLocaleUpperCase toLowerCase toUpperCase valueOf',
	[Symbol.iterator]
);
$order(
	Number,
	'length name prototype isFinite isInteger isNaN isSafeInteger parseFloat parseInt MAX_VALUE MIN_VALUE NaN ' +
		'NEGATIVE_INFINITY POSITIVE_INFINITY MAX_SAFE_INTEGER MIN_SAFE_INTEGER EPSILON',
	[]
);
$order(Number.prototype, 'constructor toExponential toFixed toPrecision toString valueOf toLocaleString', []);
$order(
	Symbol,
	'length name prototype for keyFor asyncIterator hasInstance isConcatSpreadable iterator match matchAll replace search ' +
		'species split toPrimitive toStringTag unscopables dispose asyncDispose',
	[]
);
$order(Symbol.prototype, 'constructor toString valueOf description', [Symbol.toStringTag, Symbol.toPrimitive]);
$order(
	Math,
	'abs acos acosh asin asinh atan atanh atan2 ceil cbrt expm1 clz32 cos cosh exp floor f16round fround hypot imul log ' +
		'log1p log2 log10 max min pow random round sign sin sinh sqrt sumPrecise tan tanh trunc E LN10 LN2 LOG10E LOG2E PI ' +
		'SQRT1_2 SQRT2',
	[Symbol.toStringTag]
);
$order(
	Set.prototype,
	'constructor has add delete difference clear entries forEach intersection isSubsetOf isSupersetOf isDisjointFrom size ' +
		'symmetricDifference union values keys',
	[Symbol.toStringTag, Symbol.iterator]
);
$order(Promise, 'length name prototype all allSettled any race resolve reject withResolvers try', [Symbol.species]);
$order(
	Date.prototype,
	'constructor toString toDateString toTimeString toISOString toUTCString toGMTString getDate setDate getDay getFullYear ' +
		'setFullYear getHours setHours getMilliseconds setMilliseconds getMinutes setMinutes getMonth setMonth getSeconds ' +
		'setSeconds getTime setTime getTimezoneOffset getUTCDate setUTCDate getUTCDay getUTCFullYear setUTCFullYear getUTCHours ' +
		'setUTCHours getUTCMilliseconds setUTCMilliseconds getUTCMinutes setUTCMinutes getUTCMonth setUTCMonth getUTCSeconds ' +
		'setUTCSeconds valueOf getYear setYear toJSON toLocaleString toLocaleDateString toLocaleTimeString toTemporalInstant',
	[Symbol.toPrimitive]
);
$order(
	RegExp,
	"length name prototype input $_ lastMatch $& lastParen $+ leftContext $` rightContext $' $1 $2 $3 $4 $5 $6 $7 $8 $9 " +
		'escape',
	[Symbol.species]
);
$order(Error, 'length name prototype captureStackTrace isError stackTraceLimit', []);
$order(DisposableStack.prototype, 'constructor use dispose adopt defer move disposed', [Symbol.dispose, Symbol.toStringTag]);
$order(AsyncDisposableStack.prototype, 'constructor use disposeAsync adopt defer move disposed', [
	Symbol.asyncDispose,
	Symbol.toStringTag
]);
$order(Iterator.prototype, 'constructor reduce toArray forEach some every find map filter take drop flatMap join includes', [
	Symbol.iterator,
	Symbol.toStringTag,
	Symbol.dispose
]);
$order(Uint8Array.prototype, 'constructor BYTES_PER_ELEMENT toBase64 setFromBase64 toHex setFromHex', []);
