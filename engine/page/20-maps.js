// Import maps: what the names of modules in a page mean.

// The names asked for so far, each as { name, special, from }. No later map changes what they mean.
page.asked_names = [];
/** The rules of all maps so far: { imports, scopes }. An address is null if a name is not to be used. */
page.import_map = null;
/** The addresses that a map has a hash for. */
page.map_checks = { __proto__: null };

const is_path = (s) => $charCode(s, 0) === 47 || starts_with(s, './') || starts_with(s, '../');
/** The address that a name is, or null. */
const name_as_address = (name, base) => (is_path(name) ? parse_url(name, parse_url(base)) : parse_url(name));

// Reading a map

const is_dictionary = (x) => $isObject(x) && !$isArray(x);
function map_part(x, name) {
	if (!$hasOwn(x, name)) return undefined;
	return is_dictionary(x[name])
		? x[name]
		: $typeError(`Failed to parse import map: "${name}" top-level key must be a JSON object.`);
}
function map_rules(x, base) {
	const out = { __proto__: null },
		keys = $ownKeys(x);
	for (let i = 0; i < keys.length; i++) {
		if (keys[i] === '') continue;
		const u = name_as_address(keys[i], base),
			key = u === null ? keys[i] : url_text(u),
			to = typeof x[keys[i]] === 'string' ? name_as_address($wellFormed(x[keys[i]]), base) : null;
		out[key] = to === null || (ends_with(keys[i], '/') && !ends_with(url_text(to), '/')) ? null : url_text(to);
	}
	return out;
}
/** Whether a rule says what a name means that was asked for. */
const rule_reaches = (key, asked) => key === asked.name || (ends_with(key, '/') && starts_with(asked.name, key) && asked.special);
const scope_reaches = (scope, from) => scope === from || (ends_with(scope, '/') && starts_with(from, scope));
/** Adds rules to others, which stay as they are. */
function add_rules(to, rules, reaches) {
	for (const key in rules) {
		if (to[key] !== undefined) continue;
		let late = false;
		for (let i = 0; i < page.asked_names.length && !late; i++)
			late = reaches(page.asked_names[i]) && rule_reaches(key, page.asked_names[i]);
		if (!late) to[key] = rules[key];
	}
}
function add_import_map(s, base) {
	let imports, scopes;
	const all = { __proto__: null };
	try {
		const { value, error } = parsed_map(s);
		if (error) $syntaxError('Failed to parse import map: invalid JSON');
		if (!is_dictionary(value)) $typeError('Failed to parse import map: not an object');
		imports = map_rules(map_part(value, 'imports') ?? {}, base);
		scopes = map_part(value, 'scopes') ?? {};
		const keys = $ownKeys(scopes);
		for (let i = 0; i < keys.length; i++) {
			if (!is_dictionary(scopes[keys[i]]))
				$typeError(`Failed to parse import map: the value of the scope with prefix "${keys[i]}" must be a JSON object.`);
			const u = parse_url(keys[i], parse_url(base));
			if (u !== null) all[url_text(u)] = map_rules(scopes[keys[i]], base);
		}
		const checks = map_part(value, 'integrity') ?? {},
			addresses = $ownKeys(checks);
		for (let i = 0; i < addresses.length; i++) {
			const u = name_as_address(addresses[i], base);
			if (u !== null) page.map_checks[url_text(u)] = true;
		}
	} catch (error) {
		report_error(error);
		return;
	}
	if (page.import_map === null) {
		const asked = $askedModules();
		for (let i = 0; i < asked.length; i += 2) note_name(asked[i + 1], asked[i]);
		page.import_map = { __proto__: null, imports: { __proto__: null }, scopes: { __proto__: null } };
		$mapModules();
	}
	const map = page.import_map;
	for (const scope in all)
		add_rules((map.scopes[scope] ??= { __proto__: null }), all[scope], (a) => scope_reaches(scope, a.from));
	add_rules(map.imports, imports, () => true);
}
const parsed_map = (s) => {
	try {
		return { __proto__: null, value: $parseJson(s, false), error: false };
	} catch (e) {
		return { __proto__: null, value: undefined, error: true };
	}
};

// Finding a module

function note_name(name, from) {
	const u = name_as_address(name, from),
		s = u === null ? name : url_text(u);
	for (let i = 0; i < page.asked_names.length; i++)
		if (page.asked_names[i].name === s && page.asked_names[i].from === from) return;
	$push(page.asked_names, { __proto__: null, name: s, special: u === null || is_special(u), from });
}
/** What rules make of a name: { address, why }, or undefined if they say nothing about it. */
function by_rules(rules, s, special) {
	let key;
	for (const k in rules)
		if (k === s || (ends_with(k, '/') && starts_with(s, k) && special)) if (key === undefined || k.length > key.length) key = k;
	if (key === undefined) return undefined;
	const no = (why) => ({ __proto__: null, address: '', why: `Import Map: "${s}" matches with "${key}" but is blocked ${why}` });
	if (rules[key] === null) return no('by a null value');
	if (key === s) return { __proto__: null, address: rules[key], why: '' };
	const u = parse_url($sub(s, key.length, s.length), parse_url(rules[key]));
	return u === null
		? no('due to relative URL parse failure')
		: !starts_with(url_text(u), rules[key])
			? no('due to backtracking')
			: { __proto__: null, address: url_text(u), why: '' };
}
function find_module(name, from) {
	const u = name_as_address(name, from),
		s = u === null ? name : url_text(u),
		special = u === null || is_special(u),
		map = page.import_map;
	let r;
	if (map !== null) {
		const tried = { __proto__: null };
		while (r === undefined) {
			let scope;
			for (const k in map.scopes)
				if (tried[k] === undefined && scope_reaches(k, from) && (scope === undefined || k.length > scope.length)) scope = k;
			if (scope === undefined) break;
			tried[scope] = true;
			r = by_rules(map.scopes[scope], s, special);
		}
		r ??= by_rules(map.imports, s, special);
	}
	r ??=
		u !== null
			? { __proto__: null, address: s, why: '' }
			: {
					__proto__: null,
					address: '',
					why:
						name === '' || is_path(name)
							? "Invalid relative url or base scheme isn't hierarchical."
							: 'Relative references must start with either "/", "./", or "../".'
				};
	if (r.why === '') note_name(name, from);
	return r;
}
$$FindModule = (name, from, why) => {
	const r = find_module(name, from);
	if (why === true) return r.why;
	if (page.map_checks[r.address] === true) $refuse('integrity in import maps');
	return r.address;
};
$$TextOfModule = (address, kind) => {
	const a = file_at(parse_url(address));
	if (a === null) return undefined;
	const type = essence(a.type),
		fits =
			kind === 'text' ||
			(kind === 'css'
				? type === 'text/css'
				: kind === 'json'
					? type === 'application/json' || type === 'text/json' || ends_with(type, '+json')
					: script_types[type] === true);
	return fits ? decode_marked('utf-8', body_bytes(a)) : undefined;
};
