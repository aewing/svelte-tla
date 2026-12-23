const JSON = $make($$ObjectPrototype, 'Plain');

/** Goes through what was parsed, from the inside out. `source` says for each part what it was in the text. */
function revive(holder, name, reviver, source) {
	const value = holder[name],
		context = {};
	if ($isObject(value)) {
		if ($isArray(value)) {
			const length = $toLength(value.length),
				parts = source !== undefined && source.list !== undefined && $sameValue(source.value, value) ? source.list : [];
			for (let i = 0; i < length; i++) revive_part(value, `${i}`, reviver, i < parts.length ? parts[i] : undefined);
		} else {
			const keys = own_enumerable(value, 0),
				parts =
					source !== undefined && source.fields !== undefined && $sameValue(source.value, value) ? source.fields : undefined;
			for (let i = 0; i < keys.length; i++) revive_part(value, keys[i], reviver, parts?.[keys[i]]);
		}
	} else if (source !== undefined && source.text !== undefined && $sameValue(source.value, value))
		$define(context, 'source', source.text, 7);
	return $call(reviver, holder, name, value, context);
}
function revive_part(o, key, reviver, source) {
	const x = revive(o, key, reviver, source);
	if (x === undefined) $delete(o, key);
	else $defineFrom(o, key, { __proto__: null, value: x, writable: true, enumerable: true, configurable: true });
}

/** Says what the way from an object back to itself is. A long way is shown without its middle. */
function circular(s, from, key) {
	const made = (o) => {
		const c = $isObject(o) ? o.constructor : undefined;
		return `object with constructor '${$isCallable(c) && typeof c.name === 'string' ? c.name : 'Object'}'`;
	};
	const step = (o, k) => ($isArray(o) ? `index ${k}` : `property '${k}'`);
	const last = s.stack.length - 1;
	let text = `Converting circular structure to JSON\n    --> starting at ${made(s.stack[from])}`;
	const line = (i) => {
		text += `\n    |     ${step(s.stack[i - 1], s.names[i])} -> ${made(s.stack[i])}`;
	};
	if (from < last) line(from + 1);
	if (last - from > 2) text += '\n    |     ...';
	if (last - from > 1) line(last);
	$typeError(`${text}\n    --- ${step(s.stack[last], key)} closes the circle`);
}

/** The text of one value, or undefined if it has none. */
function write_json(holder, key, s) {
	let value = holder[key];
	if ($isObject(value) || typeof value === 'bigint') {
		const f = value.toJSON;
		if ($isCallable(f)) value = $call(f, value, key);
	}
	if (s.replacer !== undefined) value = $call(s.replacer, holder, key, value);
	if ($isObject(value)) {
		if ($is(value, 'Number')) value = $toNumber(value);
		else if ($is(value, 'String')) value = `${value}`;
		else if ($is(value, 'Boolean') || $is(value, 'BigInt')) value = $slot(value, 0);
		else if ($isRawJson(value)) return value.rawJSON;
	}
	if (value === null) return 'null';
	if (value === true) return 'true';
	if (value === false) return 'false';
	if (typeof value === 'string') return $quote(value);
	if (typeof value === 'number') return is_finite(value) ? `${value}` : 'null';
	if (typeof value === 'bigint') $typeError('Do not know how to serialize a BigInt');
	if (!$isObject(value) || $isCallable(value)) return undefined;
	for (let i = 0; i < s.stack.length; i++) if (s.stack[i] === value) circular(s, i, key);
	$push(s.stack, value);
	$push(s.names, key);
	const outer = s.indent,
		array = $isArray(value);
	s.indent += s.gap;
	let out = '',
		any = false;
	const add = (text) => {
		out += any ? ',' : '';
		any = true;
		out += s.gap === '' ? text : `\n${s.indent}${text}`;
	};
	if (array) {
		const length = $toLength(value.length);
		for (let i = 0; i < length; i++) add(write_json(value, `${i}`, s) ?? 'null');
	} else {
		const keys = s.keys ?? own_enumerable(value, 0);
		for (let i = 0; i < keys.length; i++) {
			const text = write_json(value, keys[i], s);
			if (text !== undefined) add(`${$quote(keys[i])}${s.gap === '' ? ':' : ': '}${text}`);
		}
	}
	if (any && s.gap !== '') out += `\n${outer}`;
	$pop(s.stack);
	$pop(s.names);
	s.indent = outer;
	return array ? `[${out}]` : `{${out}}`;
}

$methods(JSON, {
	parse(text, reviver) {
		const s = `${text}`;
		if (!$isCallable(reviver)) return $parseJson(s, false);
		const source = $parseJson(s, true),
			root = {};
		$define(root, '', source.value, 7);
		return revive(root, '', reviver, source);
	},
	stringify(value, replacer, space) {
		const s = { __proto__: null, replacer: undefined, keys: undefined, gap: '', indent: '', stack: [], names: [] };
		if ($isCallable(replacer)) s.replacer = replacer;
		else if ($isArray(replacer)) {
			s.keys = [];
			const length = $toLength(replacer.length),
				seen = $make(null, 'Set');
			for (let i = 0; i < length; i++) {
				const x = replacer[i];
				let key;
				if (typeof x === 'string') key = x;
				else if (typeof x === 'number' || $is(x, 'Number') || $is(x, 'String')) key = `${x}`;
				if (key !== undefined && !$tableHas(seen, key)) {
					$tableSet(seen, key);
					$push(s.keys, key);
				}
			}
		}
		if ($is(space, 'Number')) space = $toNumber(space);
		else if ($is(space, 'String')) space = `${space}`;
		if (typeof space === 'number') s.gap = $repeat(' ', $max($min($toInteger(space), 10), 0));
		else if (typeof space === 'string') s.gap = $sub(space, 0, $min(space.length, 10));
		const holder = {};
		$define(holder, '', value, 7);
		return write_json(holder, '', s);
	},
	rawJSON(text) {
		const s = `${text}`;
		const bad = (c) => c === '\t' || c === '\n' || c === '\r' || c === ' ';
		if (s === '' || bad(s[0]) || bad(s[s.length - 1])) $syntaxError('Invalid value for JSON.rawJSON');
		if ($isObject($parseJson(s, false))) $syntaxError('Invalid value for JSON.rawJSON');
		return $rawJson(s);
	},
	isRawJSON(x) {
		return $isObject(x) && $isRawJson(x);
	}
});
$define(JSON, $$toStringTag, 'JSON', 4);
