// How the interfaces of a page are made, and its exceptions.

/** What belongs to the page as a whole. `reading` says which member of what is being read, for messages. */
const page = {
	__proto__: null,
	window: undefined,
	document: undefined,
	event: undefined,
	error_listeners: 0,
	reading: undefined,
	styling: false
};
/** Every interface by its name. */
const interfaces = { __proto__: null };

/** A message of an error with what a browser puts before it, such as "Failed to execute 'append' on 'Element': ". */
const whole_message = (s) => {
	for (let i = 0; i < whole_starts.length; i++)
		if (s.length >= whole_starts[i].length && $sub(s, 0, whole_starts[i].length) === whole_starts[i]) return s;
	const start = `${$failing()}${page.reading ?? ''}`;
	return s.length >= start.length && $sub(s, 0, start.length) === start ? s : `${start}${s}`;
};
/** Messages that begin like this are complete. The last one is jsdom's: see 92-jsdom.js. */
const whole_starts = ['Failed to execute ', 'Failed to construct ', 'Failed to set ', 'Illegal ', "Node can't be inserted in a "];
/** Fails with a TypeError, as a function of the page does. */
const type_failure = (s) => $typeError(whole_message(s));

const illegal = () => type_failure('Illegal invocation');
const proto_for = (target, usual) => {
	const p = target === undefined ? undefined : target.prototype;
	return $isObject(p) ? p : usual.prototype;
};
/** Makes an interface. `make` is called with new.target as its `this`. Without it, programs cannot make such objects. */
function new_interface(name, up, make, members, length = 0) {
	const F =
		make === null
			? function () {
					type_failure(new.target === undefined ? 'Illegal constructor' : `Failed to construct '${name}': Illegal constructor`);
				}
			: function (...list) {
					if (new.target === undefined)
						type_failure(
							`Failed to construct '${name}': Please use the 'new' operator, this DOM object constructor cannot be called as a function.`
						);
					if (list.length < length)
						type_failure(
							`Failed to construct '${name}': ${length} argument${length === 1 ? '' : 's'} required, but only ${list.length} present.`
						);
					return $apply(make, new.target, list);
				};
	const proto = $make(up === null ? $$ObjectPrototype : up.prototype, 'Plain');
	$name(F, name);
	$constructor(F, length, proto);
	if (up !== null) $setProto(F, up);
	$members(proto, members);
	$define(proto, $$toStringTag, name, 4);
	F.$interface = name;
	interfaces[name] = F;
	return F;
}
const constants = (F, values) => {
	for (const name in values) {
		$define(F, name, values[name], 2);
		$define(F.prototype, name, values[name], 2);
	}
};
/** Adds an accessor that is made for one name. */
function add_accessor(o, name, get, set) {
	$name(get, `get ${typeof name === 'string' ? name : ''}`);
	if (set !== undefined) $name(set, `set ${name}`);
	$accessor(o, name, get, set);
	$setFlags(o, name, 6);
}
const unscopable = (F, names) => {
	const o = $make(null, 'Plain');
	for (let i = 0; i < names.length; i++) $define(o, names[i], true, 7);
	$define(F.prototype, $$unscopables, o, 4);
};

// Conversions of Web IDL

const text = (x) => `${x}`;
const text_or_null = (x) => (x === null || x === undefined ? null : `${x}`);
const text_or_empty = (x) => (x === null ? '' : `${x}`);
const well_formed = (x) => $wellFormed(`${x}`);
const bool = (x) => !!x;
const any = (x) => x;
const long = (x) => $toNumber(x) | 0;
const ulong = (x) => $toNumber(x) >>> 0;
const ushort = (x) => $toNumber(x) & 0xffff;
const short = (x) => ($toNumber(x) << 16) >> 16;
const double = (x) => {
	const n = $toNumber(x);
	if (n !== n || n === Infinity || n === -Infinity) type_failure('The provided double value is non-finite.');
	return n;
};
const unrestricted = (x) => $toNumber(x);
/** A dictionary. Nothing at all is an empty one. */
const dictionary = (x, type = 'Object') => {
	if (x === undefined || x === null) return {};
	if (!$isObject(x)) type_failure(`The provided value is not of type '${type}'.`);
	return x;
};
/** The items of anything that can be gone through, in a list. */
const sequence = (x, convert = any) => {
	if (!$isObject(x)) type_failure('The provided value cannot be converted to a sequence.');
	const f = x[$$iterator],
		out = [];
	if (f === undefined || f === null) type_failure('The object must have a callable @@iterator property.');
	if (!$isCallable(f)) $notFunction(f);
	for (const item of iterable_of(x, f)) $push(out, convert(item));
	return out;
};
const has = (list, x) => {
	for (let i = 0; i < list.length; i++) if (list[i] === x) return true;
	return false;
};
const place_of = (list, x) => {
	for (let i = 0; i < list.length; i++) if (list[i] === x) return i;
	return -1;
};
const copy = (list) => {
	const out = [];
	for (let i = 0; i < list.length; i++) $push(out, list[i]);
	return out;
};
/** Takes out one item, and closes the gap. */
const take_out = (list, at) => {
	for (let i = at + 1; i < list.length; i++) list[i - 1] = list[i];
	$pop(list);
};
const put_in = (list, at, x) => {
	$push(list, x);
	for (let i = list.length - 1; i > at; i--) list[i] = list[i - 1];
	list[at] = x;
};

// Text

const starts_with = (s, part, at = 0) => s.length >= at + part.length && $sub(s, at, at + part.length) === part;
const ends_with = (s, part) => s.length >= part.length && $sub(s, s.length - part.length, s.length) === part;
const is_space = (c) => c === 32 || c === 9 || c === 10 || c === 12 || c === 13;
/** Lower case for the letters A to Z only. */
function ascii_lower(s) {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c < 65 || c > 90) continue;
		let out = $sub(s, 0, i),
			from = i;
		for (; i < s.length; i++) {
			const d = $charCode(s, i);
			if (d >= 65 && d <= 90) {
				out += $sub(s, from, i) + $char(d + 32);
				from = i + 1;
			}
		}
		return out + $sub(s, from, s.length);
	}
	return s;
}
function ascii_upper(s) {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c >= 97 && c <= 122) {
			out += $sub(s, from, i) + $char(c - 32);
			from = i + 1;
		}
	}
	return from === 0 ? s : out + $sub(s, from, s.length);
}
function strip(s) {
	let a = 0,
		b = s.length;
	while (a < b && is_space($charCode(s, a))) a++;
	while (b > a && is_space($charCode(s, b - 1))) b--;
	return a === 0 && b === s.length ? s : $sub(s, a, b);
}
/** The words of a text, which spaces separate. */
function words(s) {
	const out = [];
	let i = 0;
	while (i < s.length) {
		while (i < s.length && is_space($charCode(s, i))) i++;
		const from = i;
		while (i < s.length && !is_space($charCode(s, i))) i++;
		if (i > from) $push(out, $sub(s, from, i));
	}
	return out;
}
const unique = (list) => {
	const out = [];
	for (let i = 0; i < list.length; i++) if (!has(out, list[i])) $push(out, list[i]);
	return out;
};
function split(s, by) {
	const out = [];
	let from = 0;
	for (let at; (at = $indexOf(s, by, from)) >= 0; from = at + by.length) $push(out, $sub(s, from, at));
	$push(out, $sub(s, from, s.length));
	return out;
}
const joined = (list, by) => {
	let out = '';
	for (let i = 0; i < list.length; i++) out += i === 0 ? list[i] : by + list[i];
	return out;
};
/** A list of words as the names of an object, to look them up. */
const set_of = (s) => {
	const o = { __proto__: null },
		list = words(s);
	for (let i = 0; i < list.length; i++) o[list[i]] = true;
	return o;
};

// Exceptions

const exception_codes = {
	__proto__: null,
	IndexSizeError: 1,
	HierarchyRequestError: 3,
	WrongDocumentError: 4,
	InvalidCharacterError: 5,
	NoModificationAllowedError: 7,
	NotFoundError: 8,
	NotSupportedError: 9,
	InUseAttributeError: 10,
	InvalidStateError: 11,
	SyntaxError: 12,
	InvalidModificationError: 13,
	NamespaceError: 14,
	InvalidAccessError: 15,
	TypeMismatchError: 17,
	SecurityError: 18,
	NetworkError: 19,
	AbortError: 20,
	URLMismatchError: 21,
	QuotaExceededError: 22,
	TimeoutError: 23,
	InvalidNodeTypeError: 24,
	DataCloneError: 25
};
function new_exception(proto, message, name) {
	const e = $make(proto, 'Error');
	$define(e, 'stack', undefined, 5);
	e.$message = message;
	e.$name = name;
	$setStack(e);
	return e;
}
const exception = (e) => ($isObject(e) && e.$name !== undefined ? e : illegal());
const DOMException = new_interface(
	'DOMException',
	null,
	function (message = '', name = 'Error') {
		message = text(message);
		return new_exception(proto_for(this, DOMException), message, text($isObject(name) ? 'Error' : name));
	},
	{
		get name() {
			return exception(this).$name;
		},
		get message() {
			return exception(this).$message;
		},
		get code() {
			return exception_codes[exception(this).$name] ?? 0;
		}
	}
);
$setProto(DOMException.prototype, $$ErrorPrototype);
constants(DOMException, {
	INDEX_SIZE_ERR: 1,
	DOMSTRING_SIZE_ERR: 2,
	HIERARCHY_REQUEST_ERR: 3,
	WRONG_DOCUMENT_ERR: 4,
	INVALID_CHARACTER_ERR: 5,
	NO_DATA_ALLOWED_ERR: 6,
	NO_MODIFICATION_ALLOWED_ERR: 7,
	NOT_FOUND_ERR: 8,
	NOT_SUPPORTED_ERR: 9,
	INUSE_ATTRIBUTE_ERR: 10,
	INVALID_STATE_ERR: 11,
	SYNTAX_ERR: 12,
	INVALID_MODIFICATION_ERR: 13,
	NAMESPACE_ERR: 14,
	INVALID_ACCESS_ERR: 15,
	VALIDATION_ERR: 16,
	TYPE_MISMATCH_ERR: 17,
	SECURITY_ERR: 18,
	NETWORK_ERR: 19,
	ABORT_ERR: 20,
	URL_MISMATCH_ERR: 21,
	QUOTA_EXCEEDED_ERR: 22,
	TIMEOUT_ERR: 23,
	INVALID_NODE_TYPE_ERR: 24,
	DATA_CLONE_ERR: 25
});
const dom_exception = (name, message) => new_exception(DOMException.prototype, message, name);
/** Fails as a function of the page does. The message begins with which one, as in Chrome. */
const dom_error = (name, message) => {
	throw dom_exception(name, whole_message(message));
};

/** Runs a function of the program. If nothing else of the program is running, microtasks run right after it. */
function call_back(f, self, list) {
	try {
		return $apply(f, self, list);
	} catch (e) {
		report_error(e);
	} finally {
		$checkpoint();
	}
}
/** A callback that is a function, or an object with a method of this name. */
function call_method(callback, name, self, list) {
	let f = callback;
	if (!$isCallable(f)) {
		f = callback[name];
		if (!$isCallable(f)) type_failure(`The provided callback has no function ${name}.`);
		self = callback;
	}
	return $apply(f, self, list);
}
