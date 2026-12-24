// Nodes as a page sees them.

const node_of = (x) => (is_node(x) ? x : illegal());
const a_node = (x, n = 1) => (is_node(x) ? x : type_failure(`parameter ${n} is not of type 'Node'.`));
const a_node_or_null = (x, n = 1) => (x === null || x === undefined ? null : a_node(x, n));
const element_of = (x) => (is_element(x) ? x : illegal());
const data_of = (x) => (is_node(x) && is_data(x) ? x : illegal());
const attribute_of = (x) => (is_node(x) && x.$node === 2 ? x : type_failure("parameter 1 is not of type 'Attr'."));
const html_name = (e) => (e.$ns === HTML && e.$document.$html ? ascii_upper(full_name(e)) : full_name(e));
function node_name(n) {
	switch (n.$node) {
		case 1:
			return html_name(n);
		case 2:
			return full_name(n);
		case 3:
			return '#text';
		case 4:
			return '#cdata-section';
		case 7:
			return n.$target_name;
		case 8:
			return '#comment';
		case 9:
			return '#document';
		case 10:
			return n.$name;
		default:
			return '#document-fragment';
	}
}
const parent_element = (n) => (n.$parent !== null && n.$parent.$node === 1 ? n.$parent : null);

const Node = new_interface('Node', EventTarget, null, {
	get nodeType() {
		return node_of(this).$node;
	},
	get nodeName() {
		return node_name(node_of(this));
	},
	get baseURI() {
		return base_url(document_of(node_of(this)));
	},
	get isConnected() {
		return is_connected(node_of(this));
	},
	get ownerDocument() {
		return node_of(this).$document;
	},
	getRootNode(options = undefined) {
		const n = node_of(this);
		return dictionary(options).composed ? composed_root(n) : root_of(n);
	},
	get parentNode() {
		return node_of(this).$parent;
	},
	get parentElement() {
		return parent_element(node_of(this));
	},
	hasChildNodes() {
		return node_of(this).$first !== null;
	},
	get childNodes() {
		return kept(node_of(this), 'children', () => new_list(NodeList, child_list, this));
	},
	get firstChild() {
		return node_of(this).$first;
	},
	get lastChild() {
		return node_of(this).$last;
	},
	get previousSibling() {
		return node_of(this).$before;
	},
	get nextSibling() {
		return node_of(this).$after;
	},
	get nodeValue() {
		const n = node_of(this);
		return n.$node === 2 ? n.$value : is_data(n) ? n.$data : null;
	},
	set nodeValue(x) {
		set_node_value(node_of(this), text_or_empty(x ?? null), 'nodeValue');
	},
	get textContent() {
		const n = node_of(this);
		return n.$node === 1 || n.$node === 11 ? text_in(n) : n.$node === 2 ? n.$value : is_data(n) ? n.$data : null;
	},
	set textContent(x) {
		const n = node_of(this),
			s = text_or_empty(x ?? null);
		if (n.$node === 1 || n.$node === 11) reacting(() => replace_all(s === '' ? null : new_text(n.$document, s), n));
		else set_node_value(n, s, 'textContent');
	},
	normalize() {
		reacting(() => normalize(node_of(this)));
	},
	cloneNode(subtree = false) {
		const n = node_of(this);
		if (n.$mode !== undefined) dom_error('NotSupportedError', 'ShadowRoot nodes are not clonable.');
		return reacting(() => clone_node(n, document_of(n), !!subtree));
	},
	isEqualNode(other) {
		other = a_node_or_null(other);
		return other !== null && same_node(node_of(this), other);
	},
	isSameNode(other) {
		return node_of(this) === a_node_or_null(other);
	},
	compareDocumentPosition(other) {
		return document_position(node_of(this), a_node(other));
	},
	contains(other) {
		return contains(node_of(this), a_node_or_null(other));
	},
	lookupPrefix(ns) {
		const n = node_of(this);
		ns = text_or_null(ns);
		if (ns === null || ns === '') return null;
		const e = nearest_element(n);
		return e === null ? null : prefix_for(e, ns);
	},
	lookupNamespaceURI(prefix) {
		return namespace_for(node_of(this), text_or_null(prefix) || null);
	},
	isDefaultNamespace(ns) {
		return namespace_for(node_of(this), null) === (text_or_null(ns) || null);
	},
	insertBefore(node, child) {
		const n = node_of(this);
		a_node(node);
		if (child === undefined && $count(arguments) < 2)
			type_failure("Failed to execute 'insertBefore' on 'Node': 2 arguments required, but only 1 present.");
		child = a_node_or_null(child, 2);
		return reacting(() => insert_checked(node, n, child));
	},
	appendChild(node) {
		const n = node_of(this);
		a_node(node);
		return reacting(() => insert_checked(node, n, null));
	},
	replaceChild(node, child) {
		const n = node_of(this);
		a_node(node);
		a_node(child, 2);
		return reacting(() => replace(node, child, n));
	},
	removeChild(child) {
		const n = node_of(this);
		a_node(child);
		if (child.$parent !== n)
			dom_error(
				'NotFoundError',
				"Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node."
			);
		reacting(() => remove(child));
		return child;
	}
});
constants(Node, {
	ELEMENT_NODE: 1,
	ATTRIBUTE_NODE: 2,
	TEXT_NODE: 3,
	CDATA_SECTION_NODE: 4,
	ENTITY_REFERENCE_NODE: 5,
	ENTITY_NODE: 6,
	PROCESSING_INSTRUCTION_NODE: 7,
	COMMENT_NODE: 8,
	DOCUMENT_NODE: 9,
	DOCUMENT_TYPE_NODE: 10,
	DOCUMENT_FRAGMENT_NODE: 11,
	NOTATION_NODE: 12,
	DOCUMENT_POSITION_DISCONNECTED: 1,
	DOCUMENT_POSITION_PRECEDING: 2,
	DOCUMENT_POSITION_FOLLOWING: 4,
	DOCUMENT_POSITION_CONTAINS: 8,
	DOCUMENT_POSITION_CONTAINED_BY: 16,
	DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: 32
});
function set_node_value(n, s, name) {
	if (n.$node === 2) {
		const v = n.$owner === null ? s : attribute_text(n.$owner, n.$local, n.$ns, s, `set the '${name}' property on 'Node'`);
		reacting(() => change_attribute(n, v));
	} else if (is_data(n)) reacting(() => replace_data(n, 0, n.$data.length, s));
}
function document_position(a, b) {
	if (a === b) return 0;
	let x = b,
		y = a,
		attr1 = null,
		attr2 = null;
	if (x.$node === 2) {
		attr1 = x;
		x = x.$owner;
	}
	if (y.$node === 2) {
		attr2 = y;
		y = y.$owner;
		if (attr1 !== null && x !== null && x === y) return place_of(y.$attrs, attr1) < place_of(y.$attrs, attr2) ? 34 : 36;
	}
	if (x === null || y === null || root_of(x) !== root_of(y)) return (x ?? attr1).$node < (y ?? attr2).$node ? 37 : 35;
	if ((x !== y && contains(x, y) && attr1 === null) || (x === y && attr2 !== null)) return 10;
	if ((x !== y && contains(y, x) && attr2 === null) || (x === y && attr1 !== null)) return 20;
	return compare_nodes(x, y) < 0 ? 2 : 4;
}
const nearest_element = (n) =>
	n.$node === 1
		? n
		: n.$node === 9
			? root_element(n)
			: n.$node === 10 || n.$node === 11
				? null
				: n.$node === 2
					? n.$owner
					: parent_element(n);
function prefix_for(e, ns) {
	for (; e !== null; e = parent_element(e)) {
		if (e.$ns === ns && e.$prefix !== null) return e.$prefix;
		for (let i = 0; i < e.$attrs.length; i++)
			if (e.$attrs[i].$prefix === 'xmlns' && e.$attrs[i].$value === ns) return e.$attrs[i].$local;
	}
	return null;
}
function namespace_for(n, prefix) {
	for (let e = nearest_element(n); e !== null; e = parent_element(e)) {
		if (prefix === 'xml') return XML;
		if (prefix === 'xmlns') return XMLNS;
		if (e.$ns !== null && e.$prefix === prefix) return e.$ns;
		for (let i = 0; i < e.$attrs.length; i++) {
			const a = e.$attrs[i];
			if (
				a.$ns === XMLNS &&
				((a.$prefix === 'xmlns' && a.$local === prefix) || (prefix === null && a.$prefix === null && a.$local === 'xmlns'))
			)
				return a.$value === '' ? null : a.$value;
		}
	}
	return null;
}

// What several kinds of nodes have in common

/** Nodes and texts as one node: itself, or a fragment with all of them. */
function nodes_as_one(list, document) {
	for (let i = 0; i < list.length; i++) if (!is_node(list[i])) list[i] = text(list[i]);
	for (let i = 0; i < list.length; i++) if (typeof list[i] === 'string') list[i] = new_text(document, list[i]);
	if (list.length === 1) return list[0];
	const f = new_fragment(document);
	for (let i = 0; i < list.length; i++) insert_checked(list[i], f, null);
	return f;
}
const parent_members = () => ({
	get children() {
		return kept(node_of(this), 'elements', () => collection(this, () => true, true));
	},
	get firstElementChild() {
		return first_element(node_of(this));
	},
	get lastElementChild() {
		return last_element(node_of(this));
	},
	get childElementCount() {
		let n = 0;
		for (let c = node_of(this).$first; c !== null; c = c.$after) if (c.$node === 1) n++;
		return n;
	},
	prepend(...nodes) {
		const n = node_of(this);
		reacting(() => {
			const x = nodes_as_one(nodes, document_of(n));
			insert_checked(x, n, n.$first);
		});
	},
	append(...nodes) {
		const n = node_of(this);
		reacting(() => {
			insert_checked(nodes_as_one(nodes, document_of(n)), n, null);
		});
	},
	replaceChildren(...nodes) {
		const n = node_of(this);
		reacting(() => {
			const x = nodes_as_one(nodes, document_of(n));
			check_place(x, n, null, false);
			replace_all(x, n);
		});
	},
	moveBefore(node, child) {
		const n = node_of(this);
		a_node(node);
		child = a_node_or_null(child, 2);
		if (composed_root(node) !== composed_root(n))
			wrong_place('State-preserving atomic move cannot be performed on nodes participating in an invalid hierarchy.');
		if (contains_through_hosts(node, n)) wrong_place('The new child element contains the parent.');
		if (child !== null && child.$parent !== n)
			dom_error('NotFoundError', 'The node before which the new node is to be inserted is not a child of this node.');
		if (node.$node !== 1 && !is_data(node)) wrong_place('This node cannot be moved.');
		check_place(node, n, child, false);
		if (node.$parent === null) wrong_place('This node cannot be moved.');
		reacting(() => move_node(node, n, child === node ? node.$after : child));
	},
	querySelector(selectors) {
		return select_first(node_of(this), text(selectors));
	},
	querySelectorAll(selectors) {
		return node_list(select_all(node_of(this), text(selectors)));
	}
});
const child_members = () => ({
	before(...nodes) {
		const n = node_of(this),
			parent = n.$parent;
		if (parent === null) return;
		reacting(() => {
			let at = n.$before;
			while (at !== null && has(nodes, at)) at = at.$before;
			const x = nodes_as_one(nodes, document_of(n));
			insert_checked(x, parent, at === null ? parent.$first : at.$after);
		});
	},
	after(...nodes) {
		const n = node_of(this),
			parent = n.$parent;
		if (parent === null) return;
		reacting(() => {
			let at = n.$after;
			while (at !== null && has(nodes, at)) at = at.$after;
			insert_checked(nodes_as_one(nodes, document_of(n)), parent, at);
		});
	},
	replaceWith(...nodes) {
		const n = node_of(this),
			parent = n.$parent;
		if (parent === null) return;
		reacting(() => {
			let at = n.$after;
			while (at !== null && has(nodes, at)) at = at.$after;
			const x = nodes_as_one(nodes, document_of(n));
			if (n.$parent === parent) replace(x, n, parent);
			else insert_checked(x, parent, at);
		});
	},
	remove() {
		const n = node_of(this);
		if (n.$parent !== null) reacting(() => remove(n));
	}
});
const sibling_members = () => ({
	get previousElementSibling() {
		return previous_element(node_of(this));
	},
	get nextElementSibling() {
		return next_element(node_of(this));
	}
});

// Text and the like

const CharacterData = new_interface('CharacterData', Node, null, {
	get data() {
		return data_of(this).$data;
	},
	set data(x) {
		const n = data_of(this);
		x = text_or_empty(x);
		reacting(() => replace_data(n, 0, n.$data.length, x));
	},
	get length() {
		return data_of(this).$data.length;
	},
	substringData(offset, count) {
		const n = data_of(this),
			length = n.$data.length;
		offset = ulong(offset);
		count = ulong(count);
		if (offset > length) dom_error('IndexSizeError', `The offset ${offset} is greater than the node's length (${length}).`);
		return $sub(n.$data, offset, $min(offset + count, length));
	},
	appendData(data) {
		const n = data_of(this);
		data = text(data);
		replace_data(n, n.$data.length, 0, data);
	},
	insertData(offset, data) {
		replace_data(data_of(this), ulong(offset), 0, text(data));
	},
	deleteData(offset, count) {
		replace_data(data_of(this), ulong(offset), ulong(count), '');
	},
	replaceData(offset, count, data) {
		replace_data(data_of(this), ulong(offset), ulong(count), text(data));
	}
});
$members(CharacterData.prototype, child_members());
$members(CharacterData.prototype, sibling_members());
unscopable(CharacterData, ['after', 'before', 'remove', 'replaceWith']);
const make_data = (F, type) =>
	function (data = '') {
		const n = new_node(proto_for(this, F()), type, page.document);
		n.$data = text(data);
		return n;
	};
const Text = new_interface(
	'Text',
	CharacterData,
	make_data(() => Text, 3),
	{
		splitText(offset) {
			const n = data_of(this);
			return split_text(n, ulong(offset));
		},
		get wholeText() {
			let n = data_of(this),
				out = '';
			while (n.$before !== null && is_text(n.$before)) n = n.$before;
			for (; n !== null && is_text(n); n = n.$after) out += n.$data;
			return out;
		},
		get assignedSlot() {
			return find_slot(node_of(this), true);
		}
	}
);
const CDATASection = new_interface('CDATASection', Text, null, {});
const Comment = new_interface(
	'Comment',
	CharacterData,
	make_data(() => Comment, 8),
	{}
);
/** What looks like attributes in an instruction, as [name, value] pairs. If a part of the text does not, there are none. */
function instruction_attributes(s) {
	const out = [],
		references = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
	let i = 0;
	while (true) {
		const from = i;
		while (i < s.length && is_space($charCode(s, i))) i++;
		if (i >= s.length) return out;
		if (out.length > 0 && i === from) return [];
		const at = i;
		while (i < s.length && !is_space($charCode(s, i)) && $indexOf('="\'<>/', $sub(s, i, i + 1), 0) < 0) i++;
		const name = $sub(s, at, i);
		if (!xml_name(name)) return [];
		while (i < s.length && is_space($charCode(s, i))) i++;
		if ($sub(s, i, i + 1) !== '=') return [];
		i++;
		while (i < s.length && is_space($charCode(s, i))) i++;
		const quote = $sub(s, i, i + 1),
			end = quote === '"' || quote === "'" ? $indexOf(s, quote, i + 1) : -1;
		if (end < 0) return [];
		const raw = $sub(s, i + 1, end);
		let value = '';
		for (let j = 0; j < raw.length; j++) {
			const c = $sub(raw, j, j + 1);
			if (c === '<') return [];
			if (c !== '&') {
				value += c;
				continue;
			}
			const stop = $indexOf(raw, ';', j),
				word = stop < 0 ? '' : $sub(raw, j + 1, stop);
			if (references[word] !== undefined) value += references[word];
			else {
				const hex = starts_with(word, '#x'),
					digits = $sub(word, hex ? 2 : 1, word.length);
				let n = 0;
				if (!starts_with(word, '#') || digits === '') return [];
				for (let k = 0; k < digits.length; k++) {
					const d = hex_digit($charCode(digits, k));
					if (d < 0 || (!hex && d > 9)) return [];
					n = $min(n * (hex ? 16 : 10) + d, 0x110000);
				}
				if (n === 0 || n > 0x10ffff) return [];
				value += point_text(n);
			}
			j = stop;
		}
		for (let j = 0; j < out.length; j++) if (out[j][0] === name) return [];
		$push(out, [name, value]);
		i = end + 1;
	}
}
const instruction_of = (x) => (is_node(x) && x.$node === 7 ? x : illegal());
const write_instruction = (n, all) => {
	let s = '';
	for (let i = 0; i < all.length; i++) s += `${i > 0 ? ' ' : ''}${all[i][0]}="${escape_xml_attribute(all[i][1])}"`;
	replace_data(n, 0, n.$data.length, s);
};
const pair_at = (all, name) => {
	for (let i = 0; i < all.length; i++) if (all[i][0] === name) return i;
	return -1;
};
function put_instruction(n, name, value) {
	if (!xml_name(name)) dom_error('InvalidCharacterError', `'${name}' is not a valid attribute name.`);
	const all = instruction_attributes(n.$data),
		at = pair_at(all, name);
	if (at < 0) $push(all, [name, value]);
	else all[at][1] = value;
	write_instruction(n, all);
}
const ProcessingInstruction = new_interface('ProcessingInstruction', CharacterData, null, {
	get target() {
		return data_of(this).$target_name;
	},
	get sheet() {
		return instruction_of(this).$sheet ?? null;
	},
	getAttribute(name) {
		const all = instruction_attributes(instruction_of(this).$data),
			at = pair_at(all, text(name));
		return at < 0 ? null : all[at][1];
	},
	getAttributeNames() {
		const all = instruction_attributes(instruction_of(this).$data),
			out = [];
		for (let i = 0; i < all.length; i++) $push(out, all[i][0]);
		return out;
	},
	hasAttribute(name) {
		return pair_at(instruction_attributes(instruction_of(this).$data), text(name)) >= 0;
	},
	hasAttributes() {
		return instruction_attributes(instruction_of(this).$data).length > 0;
	},
	removeAttribute(name) {
		const n = instruction_of(this),
			all = instruction_attributes(n.$data),
			at = pair_at(all, text(name));
		if (at >= 0) {
			take_out(all, at);
			write_instruction(n, all);
		}
	},
	setAttribute(name, value) {
		put_instruction(instruction_of(this), text(name), text(value));
	},
	toggleAttribute(name, force = undefined) {
		const n = instruction_of(this);
		name = text(name);
		if (!xml_name(name)) dom_error('InvalidCharacterError', `'${name}' is not a valid attribute name.`);
		const all = instruction_attributes(n.$data),
			at = pair_at(all, name);
		if (at < 0) {
			if (force !== undefined && !force) return false;
			put_instruction(n, name, '');
			return true;
		}
		if (force !== undefined && force) return true;
		take_out(all, at);
		write_instruction(n, all);
		return false;
	}
});

const doctype_of = (x) => (is_node(x) && x.$node === 10 ? x : illegal());
const DocumentType = new_interface('DocumentType', Node, null, {
	get name() {
		return doctype_of(this).$name;
	},
	get publicId() {
		return doctype_of(this).$public;
	},
	get systemId() {
		return doctype_of(this).$system;
	}
});
$members(DocumentType.prototype, child_members());
unscopable(DocumentType, ['after', 'before', 'remove', 'replaceWith']);
function new_doctype(document, name, public_id, system_id) {
	const d = new_node(DocumentType.prototype, 10, document);
	d.$name = name;
	d.$public = public_id;
	d.$system = system_id;
	return d;
}

const attr_of = (x) => (is_node(x) && x.$node === 2 ? x : illegal());
const Attr = new_interface('Attr', Node, null, {
	get namespaceURI() {
		return attr_of(this).$ns;
	},
	get prefix() {
		return attr_of(this).$prefix;
	},
	get localName() {
		return attr_of(this).$local;
	},
	get name() {
		return full_name(attr_of(this));
	},
	get value() {
		return attr_of(this).$value;
	},
	set value(x) {
		const a = attr_of(this);
		x = text(x);
		if (a.$owner !== null) x = attribute_text(a.$owner, a.$local, a.$ns, x, "set the 'value' property on 'Attr'");
		reacting(() => change_attribute(a, x));
	},
	get ownerElement() {
		return attr_of(this).$owner;
	},
	get specified() {
		attr_of(this);
		return true;
	}
});

const DocumentFragment = new_interface(
	'DocumentFragment',
	Node,
	function () {
		const f = new_node(proto_for(this, DocumentFragment), 11, page.document);
		f.$host = null;
		return f;
	},
	{
		getElementById(id) {
			return by_id(node_of(this), text(id));
		}
	}
);
$members(DocumentFragment.prototype, parent_members());
unscopable(DocumentFragment, ['append', 'prepend', 'replaceChildren']);
function by_id(root, id) {
	if (id !== '')
		for (let n = following(root, root); n !== null; n = following(n, root))
			if (n.$node === 1 && get_attribute(n, 'id') === id) return n;
	return null;
}
const shadow_of = (x) => (is_node(x) && x.$mode !== undefined ? x : illegal());
/** The active element as somebody inside of `root` sees it. */
const active_in = (root) => {
	let e = page.focused;
	if (e === null || document_of(root) !== page.document) return null;
	e = retarget(e, root);
	return root_of(e) === root ? e : null;
};
const ShadowRoot = new_interface('ShadowRoot', DocumentFragment, null, {
	get mode() {
		return shadow_of(this).$mode;
	},
	get delegatesFocus() {
		return shadow_of(this).$delegates;
	},
	get slotAssignment() {
		return shadow_of(this).$assignment;
	},
	get clonable() {
		return shadow_of(this).$clonable;
	},
	get serializable() {
		return shadow_of(this).$serializable;
	},
	get host() {
		return shadow_of(this).$host;
	},
	get innerHTML() {
		return html_of(shadow_of(this));
	},
	set innerHTML(x) {
		const s = shadow_of(this);
		x = html_text(x, 'ShadowRoot innerHTML');
		reacting(() => replace_all(parse_fragment(x, s.$host, false, s), s));
	},
	setHTMLUnsafe(html) {
		const s = shadow_of(this);
		html = html_text(html, 'ShadowRoot setHTMLUnsafe');
		reacting(() => replace_all(parse_fragment(html, s.$host, true, s), s));
	},
	getHTML(options = undefined) {
		return html_with_shadows(shadow_of(this), options);
	},
	get activeElement() {
		return active_in(shadow_of(this));
	},
	get styleSheets() {
		return kept(shadow_of(this), 'sheets', () => new_sheet_list(this));
	},
	get adoptedStyleSheets() {
		return kept(shadow_of(this), 'adopted', () => []);
	},
	set adoptedStyleSheets(x) {
		const list = sequence(x, as_sheet),
			to = this.adoptedStyleSheets;
		$setLength(to, 0);
		for (let i = 0; i < list.length; i++) $push(to, list[i]);
	},
	elementFromPoint(x, y) {
		shadow_of(this);
		$refuse('layout');
	},
	elementsFromPoint(x, y) {
		shadow_of(this);
		$refuse('layout');
	},
	get fullscreenElement() {
		return active_place('fullscreen', shadow_of(this));
	},
	get pointerLockElement() {
		return active_place('pointer', shadow_of(this));
	},
	getAnimations() {
		update_motion();
		return animations_below(shadow_of(this));
	}
});
add_handlers(ShadowRoot.prototype, 'slotchange');

// Elements

const bad_name = (what, name) => dom_error('InvalidCharacterError', `'${name}' is not a valid ${what}.`);
/** `at` is where in the name it stops being one. */
const bad_qualified = (name, valid) => {
	if (name === '') dom_error('InvalidCharacterError', 'The qualified name provided is empty.');
	let at = 0;
	while (at < name.length - 1 && valid($sub(name, 0, at + 1))) at++;
	dom_error(
		'InvalidCharacterError',
		`The qualified name provided ('${name}') contains the invalid character '${$sub(name, at, at + 1)}'.`
	);
};
const is_ascii_letter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
/** The names that the parser could have made, and some more. */
const valid_local_name = (s) => {
	if (s.length === 0) return false;
	const first = $charCode(s, 0);
	if (is_ascii_letter(first)) {
		for (let i = 1; i < s.length; i++) {
			const c = $charCode(s, i);
			if (is_space(c) || c === 0 || c === 47 || c === 62) return false;
		}
		return true;
	}
	if (first !== 58 && first !== 95 && first < 128) return false;
	for (let i = 1; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c < 128 && !is_ascii_letter(c) && !(c >= 48 && c <= 57) && c !== 45 && c !== 46 && c !== 58 && c !== 95) return false;
	}
	return true;
};
const valid_attribute_name = (s) => {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (is_space(c) || c === 0 || c === 47 || c === 61 || c === 62) return false;
	}
	return s.length > 0;
};
const valid_prefix = (s) => {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (is_space(c) || c === 0 || c === 47 || c === 62) return false;
	}
	return s.length > 0;
};
const check_attribute_name = (s) => {
	if (!valid_attribute_name(s)) bad_name('attribute name', s);
};
/** Takes a name with a prefix apart. */
function name_parts(ns, name, attribute) {
	if (ns === '') ns = null;
	let prefix = null,
		local = name;
	const at = $indexOf(name, ':', 0);
	if (at >= 0) {
		prefix = $sub(name, 0, at);
		local = $sub(name, at + 1, name.length);
		if (!valid_prefix(prefix)) bad_qualified(name, valid_prefix);
	}
	if (attribute ? !valid_attribute_name(local) : !valid_local_name(local))
		bad_qualified(name, attribute ? valid_attribute_name : valid_local_name);
	if (
		(prefix !== null && ns === null) ||
		(prefix === 'xml' && ns !== XML) ||
		((name === 'xmlns' || prefix === 'xmlns') && ns !== XMLNS) ||
		(ns === XMLNS && name !== 'xmlns' && prefix !== 'xmlns')
	)
		dom_error(
			'NamespaceError',
			`The namespace URI provided ('${ns ?? ''}') is not valid for the qualified name provided ('${name}').`
		);
	return { __proto__: null, ns, prefix, local };
}
const reflected = (name) => [
	function () {
		return get_attribute(element_of(this), name) ?? '';
	},
	function (x) {
		const e = element_of(this);
		x = text(x);
		reacting(() => set_attribute(e, name, x));
	}
];

/** Asks a screen reader to say something. Nobody hears it here. */
function aria_notify(name, message, options) {
	text(message);
	const where = `Failed to execute 'ariaNotify' on '${name}': `;
	if (options === undefined || options === null) return;
	if (!$isObject(options)) type_failure(`${where}The provided value is not of type 'AriaNotificationOptions'.`);
	if (options.priority === undefined) return;
	const s = text(options.priority);
	if (s !== 'normal' && s !== 'high')
		type_failure(
			`${where}Failed to read the 'priority' property from 'AriaNotificationOptions': The provided value '${s}' is not a valid enum value of type AriaNotifyPriority.`
		);
}
const Element = new_interface('Element', Node, null, {
	ariaNotify(message, options = undefined) {
		element_of(this);
		aria_notify('Element', message, options);
	},
	get namespaceURI() {
		return element_of(this).$ns;
	},
	get prefix() {
		return element_of(this).$prefix;
	},
	get localName() {
		return element_of(this).$local;
	},
	get tagName() {
		return html_name(element_of(this));
	},
	get classList() {
		return token_list_for(element_of(this), 'class');
	},
	set classList(x) {
		token_list_for(element_of(this), 'class').value = x;
	},
	hasAttributes() {
		return element_of(this).$attrs.length > 0;
	},
	get attributes() {
		return kept(element_of(this), 'attributes', () => new_list(NamedNodeMap, attribute_list, this));
	},
	getAttributeNames() {
		const a = element_of(this).$attrs,
			out = [];
		for (let i = 0; i < a.length; i++) $push(out, full_name(a[i]));
		return out;
	},
	getAttribute(name) {
		const e = element_of(this),
			at = attribute_named(e, text(name));
		return at < 0 ? null : e.$attrs[at].$value;
	},
	getAttributeNS(ns, local) {
		const e = element_of(this),
			at = attribute_at(e, text_or_null(ns) || null, text(local));
		return at < 0 ? null : e.$attrs[at].$value;
	},
	setAttribute(name, value) {
		const e = element_of(this);
		name = text(name);
		check_attribute_name(name);
		if (e.$ns === HTML && e.$document.$html) name = ascii_lower(name);
		value = attribute_text(e, name, null, value, "execute 'setAttribute' on 'Element'");
		reacting(() => {
			const at = attribute_named(e, name);
			if (at < 0) append_attribute(e, new_attribute(e.$document, null, null, name, value));
			else change_attribute(e.$attrs[at], value);
		});
	},
	setAttributeNS(ns, name, value) {
		const e = element_of(this),
			p = name_parts(text_or_null(ns), text(name), true);
		value = attribute_text(e, p.local, p.ns, value, "execute 'setAttributeNS' on 'Element'");
		reacting(() => set_attribute(e, p.local, value, p.ns, p.prefix));
	},
	removeAttribute(name) {
		const e = element_of(this);
		name = text(name);
		reacting(() => {
			const at = attribute_named(e, name);
			if (at >= 0) remove_attribute_at(e, at);
		});
	},
	removeAttributeNS(ns, local) {
		const e = element_of(this);
		ns = text_or_null(ns) || null;
		local = text(local);
		reacting(() => {
			const at = attribute_at(e, ns, local);
			if (at >= 0) remove_attribute_at(e, at);
		});
	},
	toggleAttribute(name, force = undefined) {
		const e = element_of(this);
		name = text(name);
		check_attribute_name(name);
		if (e.$ns === HTML && e.$document.$html) name = ascii_lower(name);
		const at = attribute_named(e, name);
		if (at < 0) {
			if (force !== undefined && !force) return false;
			reacting(() => append_attribute(e, new_attribute(e.$document, null, null, name, '')));
			return true;
		}
		if (force !== undefined && force) return true;
		reacting(() => remove_attribute_at(e, at));
		return false;
	},
	hasAttribute(name) {
		return attribute_named(element_of(this), text(name)) >= 0;
	},
	hasAttributeNS(ns, local) {
		return attribute_at(element_of(this), text_or_null(ns) || null, text(local)) >= 0;
	},
	getAttributeNode(name) {
		const e = element_of(this);
		return e.$attrs[attribute_named(e, text(name))] ?? null;
	},
	getAttributeNodeNS(ns, local) {
		const e = element_of(this);
		return e.$attrs[attribute_at(e, text_or_null(ns) || null, text(local))] ?? null;
	},
	setAttributeNode(a) {
		return set_attribute_node(element_of(this), attribute_of(a), "execute 'setAttributeNode' on 'Element'");
	},
	setAttributeNodeNS(a) {
		return set_attribute_node(element_of(this), attribute_of(a), "execute 'setAttributeNodeNS' on 'Element'");
	},
	removeAttributeNode(a) {
		const e = element_of(this),
			at = place_of(e.$attrs, attribute_of(a));
		if (at < 0) dom_error('NotFoundError', 'The node provided is owned by another element.');
		return reacting(() => remove_attribute_at(e, at));
	},
	attachShadow(init) {
		const e = element_of(this);
		init = dictionary(init, 'ShadowRootInit');
		const clonable = !!init.clonable,
			delegates = !!init.delegatesFocus,
			mode =
				init.mode === undefined
					? type_failure("Failed to read the 'mode' property from 'ShadowRootInit': Required member is undefined.")
					: text(init.mode),
			registry = chosen_customs(init, e.$document),
			serializable = !!init.serializable;
		const assignment = init.slotAssignment === undefined ? 'named' : text(init.slotAssignment);
		if (mode !== 'open' && mode !== 'closed')
			type_failure(
				`Failed to read the 'mode' property from 'ShadowRootInit': The provided value '${mode}' is not a valid enum value of type ShadowRootMode.`
			);
		if (assignment !== 'named' && assignment !== 'manual')
			type_failure(`The provided value '${assignment}' is not a valid enum value of type SlotAssignmentMode.`);
		check_host(e);
		if (e.$shadow !== null) {
			if (!e.$shadow.$declarative || e.$shadow.$mode !== mode)
				dom_error('NotSupportedError', 'Shadow root cannot be created on a host which already hosts a shadow tree.');
			replace_all(null, e.$shadow);
			e.$shadow.$declarative = false;
			return e.$shadow;
		}
		const s = attach_shadow(e, mode, clonable, serializable, delegates, assignment, registry);
		if (registry === null) keep_null(s);
		s.$for_internals = e.$state === 'precustomized' || e.$state === 'custom';
		return s;
	},
	get shadowRoot() {
		const s = element_of(this).$shadow;
		return s === null || s.$mode === 'closed' ? null : s;
	},
	closest(selectors) {
		const e = element_of(this),
			s = parse_selectors(text(selectors)),
			in_root = tree_root(e);
		for (let x = e; x !== null; x = parent_element(x)) if (matches(x, s, e, in_root)) return x;
		return null;
	},
	matches(selectors) {
		const e = element_of(this);
		return matches(e, parse_selectors(text(selectors)), e, tree_root(e));
	},
	webkitMatchesSelector(selectors) {
		const e = element_of(this);
		return matches(e, parse_selectors(text(selectors)), e, tree_root(e));
	},
	getElementsByTagName(name) {
		return by_tag(element_of(this), text(name));
	},
	getElementsByTagNameNS(ns, local) {
		return by_tag_ns(element_of(this), text_or_null(ns), text(local));
	},
	getElementsByClassName(names) {
		return by_class(element_of(this), text(names));
	},
	insertAdjacentElement(where, element) {
		const e = element_of(this);
		if (!is_element(element)) type_failure("parameter 2 is not of type 'Element'.");
		return reacting(() => insert_at(e, text(where), element));
	},
	insertAdjacentText(where, data) {
		const e = element_of(this);
		reacting(() => insert_at(e, text(where), new_text(e.$document, text(data))));
	},
	insertAdjacentHTML(where, html) {
		const e = element_of(this);
		html = html_text(html, 'Element insertAdjacentHTML');
		const at = ascii_lower(text(where)),
			inside = at === 'afterbegin' || at === 'beforeend';
		if (!inside && at !== 'beforebegin' && at !== 'afterend')
			dom_error(
				'SyntaxError',
				`The value provided ('${where}') is not one of 'beforeBegin', 'afterBegin', 'beforeEnd', or 'afterEnd'.`
			);
		let context = inside ? e : e.$parent;
		if (context === null || context.$node === 9) dom_error('NoModificationAllowedError', 'The element has no parent.');
		if (context.$node !== 1 || (is_html(context, 'html') && context.$document.$html))
			context = plain_element(e.$document, HTML, null, 'body');
		reacting(() => insert_at(e, at, parse_fragment(html, context, false, inside ? e : e.$parent)));
	},
	get innerHTML() {
		const e = element_of(this);
		return html_of(is_html(e, 'template') ? e.$content : e, false, undefined, e.$document);
	},
	set innerHTML(x) {
		const e = element_of(this);
		x = html_text(x, 'Element innerHTML');
		reacting(() => replace_all(parse_fragment(x, e), is_html(e, 'template') ? e.$content : e));
	},
	get outerHTML() {
		return html_of(element_of(this), true);
	},
	set outerHTML(x) {
		const e = element_of(this),
			s = html_text(x, 'Element outerHTML');
		if (e.$parent === null) return;
		if (e.$parent.$node === 9)
			dom_error('NoModificationAllowedError', "This element's parent is a Document, which may not be modified.");
		reacting(() =>
			replace(
				parse_fragment(s, e.$parent.$node === 1 ? e.$parent : plain_element(e.$document, HTML, null, 'body'), false, e.$parent),
				e,
				e.$parent
			)
		);
	},
	setHTMLUnsafe(html) {
		const e = element_of(this);
		html = html_text(html, 'Element setHTMLUnsafe');
		reacting(() => replace_all(parse_fragment(html, e, true), is_html(e, 'template') ? e.$content : e));
	},
	getHTML(options = undefined) {
		return html_with_shadows(element_of(this), options);
	},
	get assignedSlot() {
		return find_slot(element_of(this), true);
	}
});
for (const [name, attribute] of [
	['id', 'id'],
	['className', 'class'],
	['slot', 'slot'],
	['htmlCustomElementRegistry', 'customelementregistry']
]) {
	const f = reflected(attribute);
	add_accessor(Element.prototype, name, f[0], f[1]);
}
$members(Element.prototype, parent_members());
$members(Element.prototype, child_members());
$members(Element.prototype, sibling_members());
unscopable(Element, ['after', 'append', 'before', 'prepend', 'remove', 'replaceChildren', 'replaceWith', 'slot']);
const shadow_hosts = set_of('article aside blockquote body div footer h1 h2 h3 h4 h5 h6 header main nav p section span');
function check_host(e) {
	if (e.$ns !== HTML || (shadow_hosts[e.$local] !== true && !valid_custom_name(e.$local)))
		dom_error('NotSupportedError', 'This element does not support attachShadow');
	const d = valid_custom_name(e.$local) || e.$is !== null ? definition_of(e) : null;
	if (d !== null && !d.$shadow_allowed)
		dom_error('NotSupportedError', 'attachShadow() is disabled by disabledFeatures static field.');
}
function insert_at(e, where, n) {
	switch (ascii_lower(where)) {
		case 'beforebegin':
			if (e.$parent === null) return null;
			insert_checked(n, e.$parent, e);
			return n;
		case 'afterbegin':
			insert_checked(n, e, e.$first);
			return n;
		case 'beforeend':
			insert_checked(n, e, null);
			return n;
		case 'afterend':
			if (e.$parent === null) return null;
			insert_checked(n, e.$parent, e.$after);
			return n;
		default:
			return dom_error(
				'SyntaxError',
				`The value provided ('${where}') is not one of 'beforeBegin', 'afterBegin', 'beforeEnd', or 'afterEnd'.`
			);
	}
}
