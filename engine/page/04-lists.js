// Lists that a page sees as objects with numbered and named properties. Most of them show the tree as it is now.

/** The index that a key is, or undefined. The engine's own arrays end sooner than the indices of the web. */
const index_of_key = (key) => {
	const i = $indexOfKey(key);
	if (i !== undefined || key.length !== 10 || $charCode(key, 0) < 49 || $charCode(key, 0) > 52) return i;
	const n = $toNumber(key);
	return n < 4294967295 && `${n}` === key ? n : undefined;
};
/** What a list does, by its kind: `length` and `at` for its items, `named`, `names`, `has_name` for names, and `set_item`,
 *  `set_name`, `delete_name` if the page can change it. */
const list_handler = {
	__proto__: null,
	get(t, key, self) {
		const o = t.$ops,
			i = typeof key === 'string' ? index_of_key(key) : undefined;
		if (i !== undefined && o.length !== undefined) {
			if (i < o.length(t)) return o.at(t, i);
			return $get(t, key, self);
		}
		if (o.named === undefined || typeof key !== 'string') return $get(t, key, self);
		return named_value(t, o, key, self);
	},
	has(t, key) {
		return own_of_list(t, key) !== undefined || key in t;
	},
	getOwnPropertyDescriptor(t, key) {
		return own_of_list(t, key);
	},
	ownKeys(t) {
		const o = t.$ops,
			out = [];
		if (o.length !== undefined) for (let i = 0, n = o.length(t); i < n; i++) $push(out, `${i}`);
		const own = $ownKeys(t);
		for (let i = 0; i < own.length; i++) if (typeof own[i] === 'string' && !has(out, own[i])) $push(out, own[i]);
		if (o.names !== undefined) {
			const names = o.names(t);
			for (let i = 0; i < names.length; i++) if (!has(out, names[i])) $push(out, names[i]);
		}
		for (let i = 0; i < own.length; i++) if (typeof own[i] === 'symbol') $push(out, own[i]);
		return out;
	},
	set(t, key, value, self) {
		const o = t.$ops,
			i = typeof key === 'string' ? index_of_key(key) : undefined;
		if (self !== undefined && $isObject(self) && self.$ops === o && typeof key === 'string') {
			if (i !== undefined && o.length !== undefined) {
				if (o.set_item === undefined) return false;
				o.set_item(t, i, value);
				return true;
			}
			if (o.set_name !== undefined) {
				o.set_name(t, key, value);
				return true;
			}
			if (o.named !== undefined && o.set_name === undefined && !$hasOwn(t, key) && !(key in t) && o.has_name(t, key))
				return false;
		}
		// The list itself is what a setter is called on.
		const own = $getOwn(t, key);
		if (own === undefined)
			for (let p = $getProto(t); p !== null; p = $getProto(p)) {
				const d = $getOwn(p, key);
				if (d === undefined) continue;
				if (d.set !== undefined) {
					$call(d.set, self, value);
					return true;
				}
				if (d.get !== undefined || d.writable === false) return false;
				break;
			}
		if (self !== undefined && $isObject(self) && self.$ops !== o) {
			// The list is only in the prototype chain of what is set.
			if (own !== undefined && (own.writable === false || own.get !== undefined || own.set !== undefined)) return false;
			const there = $getOwn(self, key);
			if (there !== undefined && there.writable !== true) return false;
			return $defineFrom(
				self,
				key,
				there === undefined
					? { __proto__: null, value, writable: true, enumerable: true, configurable: true }
					: { __proto__: null, value }
			);
		}
		if (own?.set !== undefined) {
			$call(own.set, self, value);
			return true;
		}
		if (own?.get !== undefined) return false;
		return $defineFrom(
			t,
			key,
			own === undefined
				? { __proto__: null, value, writable: true, enumerable: true, configurable: true }
				: { __proto__: null, value }
		);
	},
	defineProperty(t, key, d) {
		const o = t.$ops,
			i = typeof key === 'string' ? index_of_key(key) : undefined;
		if (i !== undefined && o.length !== undefined) {
			if (o.set_item === undefined || !('value' in d)) return false;
			o.set_item(t, i, d.value);
			return true;
		}
		if (typeof key === 'string' && o.named !== undefined && (o.override || (!$hasOwn(t, key) && !(key in t)))) {
			if (o.set_name !== undefined) {
				if (!('value' in d)) return false;
				o.set_name(t, key, d.value);
				return true;
			}
			if (!hides_name(t, o, key) && o.has_name(t, key)) return false;
		}
		return $defineFrom(t, key, d);
	},
	deleteProperty(t, key) {
		const o = t.$ops,
			i = typeof key === 'string' ? index_of_key(key) : undefined;
		if (i !== undefined && o.length !== undefined) return i >= o.length(t);
		if (
			typeof key === 'string' &&
			o.named !== undefined &&
			!hides_name(t, o, key) &&
			o.has_name(t, key) &&
			(o.override || !(key in t))
		) {
			if (o.override === true) $seen(BROWSER);
			if (o.delete_name === undefined) return o.override === true && (page.keeps_quiet || only_digits(key));
			o.delete_name(t, key);
			return true;
		}
		return $delete(t, key);
	},
	preventExtensions() {
		return false;
	}
};
/** Chrome says that a name of a form was deleted, and keeps it. By the standard it says no. */
page.keeps_quiet = false;
/** What a page set on the list before a thing of that name came stays. */
const hides_name = (t, o, key) => o.own_first === true && $hasOwn(t, key);
const named_value = (t, o, key, self) => {
	if (!o.override && ($hasOwn(t, key) || key in t)) return $get(t, key, self);
	return !hides_name(t, o, key) && o.has_name(t, key) ? o.named(t, key) : $get(t, key, self);
};
function own_of_list(t, key) {
	const o = t.$ops;
	if (typeof key === 'string') {
		const i = index_of_key(key);
		if (i !== undefined && o.length !== undefined) {
			if (i < o.length(t)) return { value: o.at(t, i), writable: o.set_item !== undefined, enumerable: true, configurable: true };
			return $getOwn(t, key);
		}
		if (o.named !== undefined && !hides_name(t, o, key) && (o.override || !(key in t)) && o.has_name(t, key))
			return {
				value: o.named(t, key),
				writable: o.set_name !== undefined,
				enumerable: o.shows_names !== false,
				configurable: true
			};
	}
	return $getOwn(t, key);
}
/** A list that works as `ops` says. `about` is what it lists. */
function new_list(F, ops, about) {
	const t = $make(F.prototype, 'Plain');
	t.$ops = ops;
	t.$about = about;
	const p = $proxy(t, list_handler);
	p.$ops = ops;
	p.$about = about;
	return p;
}
const list_for = (x, kind) => ($isObject(x) && x.$ops !== undefined && x.$ops.kind === kind ? x : illegal());
const item_of = (x, i) => {
	i = ulong(i);
	return i < x.$ops.length(x) ? x.$ops.at(x, i) : null;
};
/** The members of a list that can be gone through like an array. */
const list_iteration = (F) => {
	const p = F.prototype,
		from = $$ArrayPrototype;
	$define(p, $$iterator, from.values, 5);
	return p;
};
const pairs_iteration = (F) => {
	const p = list_iteration(F),
		from = $$ArrayPrototype;
	for (let i1 = 0, all1 = ['entries', 'keys', 'values', 'forEach']; i1 < all1.length; i1++) {
		const name = all1[i1];
		$define(p, name, from[name], 7);
	}
};

const NodeList = new_interface('NodeList', null, null, {
	item(index) {
		return item_of(list_for(this, 'NodeList'), index);
	},
	get length() {
		return list_for(this, 'NodeList').$ops.length(this);
	}
});
pairs_iteration(NodeList);
/** What was found once, and stays as it is. */
const fixed_list = { __proto__: null, kind: 'NodeList', length: (t) => t.$about.length, at: (t, i) => t.$about[i] };
const child_list = {
	__proto__: null,
	kind: 'NodeList',
	length: (t) => count_children(t.$about),
	at: (t, i) => child_at(t.$about, i)
};
const node_list = (nodes) => new_list(NodeList, fixed_list, nodes);

const HTMLCollection = new_interface('HTMLCollection', null, null, {
	get length() {
		return list_for(this, 'HTMLCollection').$ops.length(this);
	},
	item(index) {
		return item_of(list_for(this, 'HTMLCollection'), index);
	},
	namedItem(name) {
		return named_element(list_for(this, 'HTMLCollection'), text(name));
	}
});
list_iteration(HTMLCollection);
/** `$about` is { root, test, flat }: the elements below `root` that pass, or only its children. */
function visit_collection(t, f) {
	const { root, test, flat, list } = t.$about;
	if (list !== undefined) {
		const all = list();
		for (let i = 0; i < all.length; i++) if (f(all[i])) return;
		return;
	}
	if (flat) {
		for (let c = root.$first; c !== null; c = c.$after) if (c.$node === 1 && test(c) && f(c)) return;
		return;
	}
	for (let n = following(root, root); n !== null; n = following(n, root)) if (n.$node === 1 && test(n) && f(n)) return;
}
const named_element = (t, name) => {
	let found = null;
	if (name !== '')
		visit_collection(t, (e) => {
			if (get_attribute(e, 'id') === name || (e.$ns === HTML && get_attribute(e, 'name') === name)) {
				found = e;
				return true;
			}
			return false;
		});
	return found;
};
const element_list = {
	__proto__: null,
	kind: 'HTMLCollection',
	shows_names: false,
	length(t) {
		let n = 0;
		visit_collection(t, () => {
			n++;
			return false;
		});
		return n;
	},
	at(t, i) {
		let found;
		visit_collection(t, (e) => {
			if (i-- === 0) {
				found = e;
				return true;
			}
			return false;
		});
		return found;
	},
	named: (t, name) => named_element(t, name),
	has_name: (t, name) => named_element(t, name) !== null,
	names(t) {
		const out = [];
		visit_collection(t, (e) => {
			const id = get_attribute(e, 'id'),
				name = e.$ns === HTML ? get_attribute(e, 'name') : null;
			if (id && !has(out, id)) $push(out, id);
			if (name && !has(out, name)) $push(out, name);
			return false;
		});
		return out;
	}
};
// `document.all` acts as if it were not there: it is false, its type is 'undefined', and it can be called.

const names_in_all = set_of('a button embed form frame frameset iframe img input map meta object select textarea');
/** What `document.all` has under a name: an element, a new list of several, or null. */
function in_all(t, name) {
	if (name === '') return null;
	const { root } = t.$about,
		test = (e) =>
			get_attribute(e, 'id') === name || (e.$ns === HTML && names_in_all[e.$local] === true && get_attribute(e, 'name') === name);
	let first = null,
		n = 0;
	visit_collection(t, (e) => {
		if (!test(e)) return false;
		first ??= e;
		return ++n > 1;
	});
	return n > 1 ? (t.$named[name] ??= collection(root, test)) : first;
}
/** What `document.all` gives for a number or a name. */
function item_in_all(t, x) {
	if (x === undefined) return null;
	x = text(x);
	const i = index_of_key(x);
	return i === undefined ? in_all(t, x) : i < element_list.length(t) ? element_list.at(t, i) : null;
}
const HTMLAllCollection = new_interface('HTMLAllCollection', null, null, {
	get length() {
		return list_for(this, 'HTMLAllCollection').$ops.length(this);
	},
	item(...list) {
		return item_in_all(list_for(this, 'HTMLAllCollection'), list[0]);
	},
	namedItem(name) {
		return in_all(list_for(this, 'HTMLAllCollection'), text(name));
	}
});
list_iteration(HTMLAllCollection);
const all_list = {
	__proto__: null,
	kind: 'HTMLAllCollection',
	shows_names: false,
	length: element_list.length,
	at: element_list.at,
	named: in_all,
	has_name: (t, name) => in_all(t, name) !== null,
	names(t) {
		const out = [];
		visit_collection(t, (e) => {
			const id = get_attribute(e, 'id'),
				name = e.$ns === HTML && names_in_all[e.$local] === true ? get_attribute(e, 'name') : null;
			if (id && !has(out, id)) $push(out, id);
			if (name && !has(out, name)) $push(out, name);
			return false;
		});
		return out;
	}
};
/** Everything in a document, as `document.all`. */
function everything_in(root) {
	const t = $anonymous((...list) => item_in_all(t, list[0]));
	$setProto(t, HTMLAllCollection.prototype);
	$delete(t, 'length');
	$delete(t, 'name');
	t.$ops = all_list;
	t.$about = { __proto__: null, root, test: () => true, flat: false };
	t.$named = { __proto__: null };
	const p = $proxy(t, list_handler);
	p.$ops = all_list;
	p.$about = t.$about;
	p.$named = t.$named;
	return $undetectable(p);
}

const collection = (root, test, flat = false) => new_list(HTMLCollection, element_list, { __proto__: null, root, test, flat });
/** An object that belongs to a node and is made when somebody asks for it. */
const kept = (n, name, make) => {
	const all = (n.$kept ??= { __proto__: null });
	return (all[name] ??= make());
};

const by_tag = (root, name) => {
	if (name === '*') return collection(root, () => true);
	const low = ascii_lower(name),
		html = document_of(root).$html;
	return collection(root, (e) => {
		const q = full_name(e);
		return html && e.$ns === HTML ? q === low : q === name;
	});
};
const by_tag_ns = (root, ns, local) => {
	if (ns === '') ns = null;
	return collection(root, (e) => (ns === '*' || e.$ns === ns) && (local === '*' || e.$local === local));
};
const by_class = (root, names) => {
	const list = words(names),
		loose = document_of(root).$mode_name === 'BackCompat';
	return collection(root, (e) => {
		if (list.length === 0) return false;
		const c = get_attribute(e, 'class');
		if (c === null) return false;
		const have = words(loose ? ascii_lower(c) : c);
		for (let i = 0; i < list.length; i++) if (!has(have, loose ? ascii_lower(list[i]) : list[i])) return false;
		return true;
	});
};

// The words of an attribute, as in classList

const token_error = (t) => {
	if (t === '') dom_error('SyntaxError', 'The token provided must not be empty.');
	for (let i = 0; i < t.length; i++)
		if (is_space($charCode(t, i)))
			dom_error(
				'InvalidCharacterError',
				`The token provided ('${t}') contains HTML space characters, which are not valid in tokens.`
			);
};
const tokens_of = (t) => unique(words(get_attribute(t.$about.element, t.$about.name) ?? ''));
const write_tokens = (t, list) => {
	const { element, name } = t.$about;
	if (list.length > 0 || has_attribute(element, name)) set_attribute(element, name, joined(list, ' '));
};
const token_list = { __proto__: null, kind: 'DOMTokenList', length: (t) => tokens_of(t).length, at: (t, i) => tokens_of(t)[i] };
const token_args = (list) => {
	for (let i = 0; i < list.length; i++) list[i] = text(list[i]);
	for (let i = 0; i < list.length; i++) if (list[i] === '') token_error('');
	for (let i = 0; i < list.length; i++) token_error(list[i]);
	return list;
};
const DOMTokenList = new_interface('DOMTokenList', null, null, {
	get length() {
		return tokens_of(list_for(this, 'DOMTokenList')).length;
	},
	get value() {
		const { element, name } = list_for(this, 'DOMTokenList').$about;
		return get_attribute(element, name) ?? '';
	},
	set value(x) {
		const { element, name } = list_for(this, 'DOMTokenList').$about;
		x = text(x);
		reacting(() => set_attribute(element, name, x));
	},
	item(index) {
		return item_of(list_for(this, 'DOMTokenList'), index);
	},
	contains(token) {
		return has(tokens_of(list_for(this, 'DOMTokenList')), text(token));
	},
	add(...tokens) {
		list_for(this, 'DOMTokenList');
		token_args(tokens);
		const now = tokens_of(this);
		for (let i = 0; i < tokens.length; i++) if (!has(now, tokens[i])) $push(now, tokens[i]);
		reacting(() => write_tokens(this, now));
	},
	remove(...tokens) {
		list_for(this, 'DOMTokenList');
		token_args(tokens);
		const now = tokens_of(this),
			left = [];
		for (let i = 0; i < now.length; i++) if (!has(tokens, now[i])) $push(left, now[i]);
		reacting(() => write_tokens(this, left));
	},
	replace(token, new_token) {
		list_for(this, 'DOMTokenList');
		token_args([(token = text(token)), (new_token = text(new_token))]);
		const now = tokens_of(this),
			at = place_of(now, token),
			out = [];
		if (at < 0) return false;
		for (let i = 0; i < now.length; i++) {
			const t = i === at ? new_token : now[i];
			if ((i < at || i === at || t !== new_token) && !has(out, t)) $push(out, t);
		}
		reacting(() => write_tokens(this, out));
		return true;
	},
	supports(token) {
		const known = list_for(this, 'DOMTokenList').$about.known;
		if (known === undefined) type_failure('DOMTokenList has no supported tokens.');
		return known[ascii_lower(text(token))] === true;
	},
	toggle(token, force = undefined) {
		list_for(this, 'DOMTokenList');
		token = text(token);
		token_error(token);
		const now = tokens_of(this),
			at = place_of(now, token);
		if (at >= 0) {
			if (force !== undefined && force) return true;
			take_out(now, at);
			reacting(() => write_tokens(this, now));
			return false;
		}
		if (force !== undefined && !force) return false;
		$push(now, token);
		reacting(() => write_tokens(this, now));
		return true;
	},
	toString() {
		return list_for(this, 'DOMTokenList') && this.value;
	}
});
pairs_iteration(DOMTokenList);
const token_list_for = (element, name, known) =>
	kept(element, `tokens ${name}`, () => new_list(DOMTokenList, token_list, { __proto__: null, element, name, known }));

const attribute_list = {
	__proto__: null,
	kind: 'NamedNodeMap',
	shows_names: false,
	length: (t) => t.$about.$attrs.length,
	at: (t, i) => t.$about.$attrs[i],
	named: (t, name) => t.$about.$attrs[attribute_named(t.$about, name)],
	has_name: (t, name) => attribute_named(t.$about, name) >= 0,
	names(t) {
		const e = t.$about,
			out = [];
		for (let i = 0; i < e.$attrs.length; i++) {
			const n = full_name(e.$attrs[i]);
			if (!has(out, n) && !(e.$ns === HTML && e.$document.$html && ascii_lower(n) !== n)) $push(out, n);
		}
		return out;
	}
};
const attribute_or_error = (at, e, name) => {
	if (at < 0) dom_error('NotFoundError', `No item with name '${name}' was found.`);
	return remove_attribute_at(e, at);
};
const NamedNodeMap = new_interface('NamedNodeMap', null, null, {
	get length() {
		return list_for(this, 'NamedNodeMap').$about.$attrs.length;
	},
	item(index) {
		return item_of(list_for(this, 'NamedNodeMap'), index);
	},
	getNamedItem(name) {
		const e = list_for(this, 'NamedNodeMap').$about;
		return e.$attrs[attribute_named(e, text(name))] ?? null;
	},
	getNamedItemNS(ns, local) {
		const e = list_for(this, 'NamedNodeMap').$about;
		return e.$attrs[attribute_at(e, text_or_null(ns) || null, text(local))] ?? null;
	},
	setNamedItem(a) {
		const e = list_for(this, 'NamedNodeMap').$about;
		return set_attribute_node(e, attribute_of(a), "execute 'setNamedItem' on 'NamedNodeMap'");
	},
	setNamedItemNS(a) {
		const e = list_for(this, 'NamedNodeMap').$about;
		return set_attribute_node(e, attribute_of(a), "execute 'setNamedItemNS' on 'NamedNodeMap'");
	},
	removeNamedItem(name) {
		const e = list_for(this, 'NamedNodeMap').$about;
		name = text(name);
		return reacting(() => attribute_or_error(attribute_named(e, name), e, name));
	},
	removeNamedItemNS(ns, local) {
		const e = list_for(this, 'NamedNodeMap').$about;
		ns = text_or_null(ns) || null;
		local = text(local);
		return reacting(() => attribute_or_error(attribute_at(e, ns, local), e, local));
	}
});
list_iteration(NamedNodeMap);
/** Puts an attribute that is a node into an element. */
function set_attribute_node(e, a, call) {
	const value = attribute_text(e, a.$local, a.$ns, a.$value, call);
	if (a.$owner !== null && a.$owner !== e)
		dom_error(
			'InUseAttributeError',
			'The node provided is an attribute node that is already an attribute of another Element; attribute nodes must be explicitly cloned.'
		);
	if (value !== a.$value) reacting(() => change_attribute(a, value));
	const at = attribute_at(e, a.$ns, a.$local),
		old = at < 0 ? null : e.$attrs[at];
	if (old === a) return a;
	reacting(() => {
		if (old === null) {
			append_attribute(e, a);
			return;
		}
		e.$attrs[at] = a;
		old.$owner = null;
		a.$owner = e;
		a.$document = e.$document;
		attribute_changed(e, a.$local, a.$ns, old.$value, a.$value);
	});
	return old;
}

const data_name = (name) => {
	let out = 'data-';
	for (let i = 0; i < name.length; i++) {
		const c = $charCode(name, i);
		if (c === 45 && i + 1 < name.length && $charCode(name, i + 1) >= 97 && $charCode(name, i + 1) <= 122)
			dom_error(
				'SyntaxError',
				`Failed to set a named property '${name}' on 'DOMStringMap': '${name}' is not a valid property name.`
			);
		out += c >= 65 && c <= 90 ? `-${$char(c + 32)}` : $char(c);
	}
	return out;
};
/** The name in `dataset` of an attribute, or undefined. */
const name_of_data = (attribute) => {
	if (!starts_with(attribute, 'data-') || ascii_lower(attribute) !== attribute) return undefined;
	let out = '';
	for (let i = 5; i < attribute.length; i++) {
		const c = $charCode(attribute, i),
			next = i + 1 < attribute.length ? $charCode(attribute, i + 1) : 0;
		if (c === 45 && next >= 97 && next <= 122) {
			out += $char(next - 32);
			i++;
		} else out += $char(c);
	}
	return out;
};
const data_list = {
	__proto__: null,
	kind: 'DOMStringMap',
	override: true,
	names(t) {
		const a = t.$about.$attrs,
			out = [];
		for (let i = 0; i < a.length; i++)
			if (a[i].$ns === null) {
				const n = name_of_data(a[i].$local);
				if (n !== undefined) $push(out, n);
			}
		return out;
	},
	has_name: (t, name) => {
		const a = t.$about.$attrs;
		for (let i = 0; i < a.length; i++) if (a[i].$ns === null && name_of_data(a[i].$local) === name) return true;
		return false;
	},
	named: (t, name) => {
		const a = t.$about.$attrs;
		for (let i = 0; i < a.length; i++) if (a[i].$ns === null && name_of_data(a[i].$local) === name) return a[i].$value;
		return undefined;
	},
	set_name(t, name, value) {
		const at = data_name(name);
		value = text(value);
		check_attribute_name(at);
		reacting(() => set_attribute(t.$about, at, value));
	},
	delete_name(t, name) {
		reacting(() => remove_attribute(t.$about, data_name(name)));
	}
};
const DOMStringMap = new_interface('DOMStringMap', null, null, {});
