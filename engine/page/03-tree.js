// The tree of nodes, and what happens when it changes. No program calls these functions. The interfaces do, once they have
// checked their arguments.
//
// Every node has: $node, its type as a number. $document, or null for a document. $parent, $first, $last, $before, $after.
// An element has also: $ns, $prefix, $local, $attrs (a list of attributes, which are nodes), $shadow.

const HTML = 'http://www.w3.org/1999/xhtml',
	SVG = 'http://www.w3.org/2000/svg',
	MATHML = 'http://www.w3.org/1998/Math/MathML';
const XMLNS = 'http://www.w3.org/2000/xmlns/',
	XML = 'http://www.w3.org/XML/1998/namespace',
	XLINK = 'http://www.w3.org/1999/xlink';

const is_node = (x) => $isObject(x) && x.$node !== undefined;
const is_element = (x) => $isObject(x) && x.$node === 1;
const is_html = (x, name) => x !== null && x.$node === 1 && x.$ns === HTML && (name === undefined || x.$local === name);
const is_text = (x) => x.$node === 3 || x.$node === 4;
const is_data = (x) => x.$node === 3 || x.$node === 4 || x.$node === 7 || x.$node === 8;
const document_of = (n) => (n.$node === 9 ? n : n.$document);

function new_node(proto, type, document, ops) {
	let n = $make(proto, 'Plain');
	if (ops !== undefined) {
		// A form and a select have their controls and options as properties. `$self` is the element that the page sees.
		const t = n;
		n = $proxy(t, list_handler);
		t.$self = n;
		t.$ops = n.$ops = ops;
	}
	n.$node = type;
	n.$listeners = null;
	n.$document = document;
	n.$parent = n.$first = n.$last = n.$before = n.$after = null;
	return n;
}
function new_data(F, type, document, data) {
	const n = new_node(F.prototype, type, document);
	n.$data = data;
	return n;
}
const new_text = (document, data) => new_data(Text, 3, document, data);
const new_comment = (document, data) => new_data(Comment, 8, document, data);
function new_fragment(document) {
	const f = new_node(DocumentFragment.prototype, 11, document);
	f.$host = null;
	return f;
}
function new_attribute(document, ns, prefix, local, value) {
	const a = new_node(Attr.prototype, 2, document);
	a.$ns = ns;
	a.$prefix = prefix;
	a.$local = local;
	a.$value = value;
	a.$owner = null;
	return a;
}
const full_name = (x) => (x.$prefix === null ? x.$local : `${x.$prefix}:${x.$local}`);
/** An element without the steps of custom elements. */
function plain_element(document, ns, prefix, local, proto) {
	const e = new_node(proto ?? element_interface(ns, local).prototype, 1, document, ns === HTML ? item_steps[local] : undefined);
	e.$ns = ns;
	e.$prefix = prefix;
	e.$local = local;
	e.$attrs = [];
	e.$shadow = null;
	e.$reached = e.$worked_out = undefined;
	e.$state = 'uncustomized';
	e.$definition = null;
	e.$is = null;
	if (ns === HTML || (ns === SVG && local === 'script')) make_steps[local]?.(e);
	return e;
}
/** How elements show others as properties, by local name. */
const item_steps = { __proto__: null };
/** What elements of some kinds have besides, by local name. */
const make_steps = {
	__proto__: null,
	template(e) {
		e.$content = new_fragment(inert_document(e.$document));
		e.$content.$host = e;
	}
};
/** The document for the contents of templates, in which nothing runs. */
function inert_document(document) {
	if (document.$inert === undefined) {
		const d = (document.$inert = new_document(Document, document.$html ? 'text/html' : 'application/xml', document.$html));
		d.$inert = d;
	}
	return document.$inert;
}

// Going through the tree

function root_of(n) {
	while (n.$parent !== null) n = n.$parent;
	return n;
}
function composed_root(n) {
	for (;;) {
		n = root_of(n);
		if (n.$mode === undefined) return n;
		n = n.$host;
	}
}
const is_connected = (n) => composed_root(n).$node === 9;
/** Whether `a` is `b` or above it. */
function contains(a, b) {
	for (; b !== null; b = b.$parent) if (a === b) return true;
	return false;
}
function contains_through_shadows(a, b) {
	while (b !== null) {
		if (a === b) return true;
		b = b.$parent ?? (b.$mode !== undefined ? b.$host : null);
	}
	return false;
}
/** The same, but the contents of a template are below it too. */
function contains_through_hosts(a, b) {
	while (b !== null) {
		if (a === b) return true;
		b = b.$parent ?? b.$host ?? null;
	}
	return false;
}
/** The next node in the order of the tree, inside of `root`. */
function following(n, root) {
	return n.$first ?? not_below(n, root);
}
/** The next node that is not below this one. */
function not_below(n, root) {
	for (; n !== null && n !== root; n = n.$parent) if (n.$after !== null) return n.$after;
	return null;
}
function preceding(n, root) {
	if (n === root) return null;
	if (n.$before === null) return n.$parent;
	n = n.$before;
	while (n.$last !== null) n = n.$last;
	return n;
}
function place_in_parent(n) {
	let i = 0;
	for (n = n.$before; n !== null; n = n.$before) i++;
	return i;
}
function count_children(n) {
	let i = 0;
	for (n = n.$first; n !== null; n = n.$after) i++;
	return i;
}
function child_at(n, at) {
	let c = n.$first;
	for (; c !== null && at > 0; at--) c = c.$after;
	return c;
}
const length_of = (n) => (n.$node === 10 || n.$node === 2 ? 0 : is_data(n) ? n.$data.length : count_children(n));
function children_of(n) {
	const out = [];
	for (let c = n.$first; c !== null; c = c.$after) $push(out, c);
	return out;
}
function first_element(n) {
	let c = n.$first;
	while (c !== null && c.$node !== 1) c = c.$after;
	return c;
}
function last_element(n) {
	let c = n.$last;
	while (c !== null && c.$node !== 1) c = c.$before;
	return c;
}
function next_element(n) {
	let c = n.$after;
	while (c !== null && c.$node !== 1) c = c.$after;
	return c;
}
function previous_element(n) {
	let c = n.$before;
	while (c !== null && c.$node !== 1) c = c.$before;
	return c;
}
const root_element = (d) => first_element(d);
function body_of(d) {
	const html = root_element(d);
	if (!is_html(html, 'html')) return null;
	for (let c = html.$first; c !== null; c = c.$after) if (is_html(c, 'body') || is_html(c, 'frameset')) return c;
	return null;
}
function head_of(d) {
	const html = root_element(d);
	if (!is_html(html, 'html')) return null;
	for (let c = html.$first; c !== null; c = c.$after) if (is_html(c, 'head')) return c;
	return null;
}
function find_html(root, name) {
	for (let n = root; n !== null; n = following(n, root)) if (is_html(n, name)) return n;
	return null;
}
function text_in(n) {
	let out = '';
	for (let c = n.$first; c !== null; c = following(c, n)) if (is_text(c)) out += c.$data;
	return out;
}
/** Only the text that is right below. */
function own_text(n) {
	let out = '';
	for (let c = n.$first; c !== null; c = c.$after) if (is_text(c)) out += c.$data;
	return out;
}
/** 1 if `a` comes after `b` in the tree, -1 if it comes before, 0 if they are the same. */
function compare_nodes(a, b) {
	if (a === b) return 0;
	const up_a = [],
		up_b = [];
	for (let n = a; n !== null; n = n.$parent) $push(up_a, n);
	for (let n = b; n !== null; n = n.$parent) $push(up_b, n);
	let i = up_a.length - 1,
		j = up_b.length - 1;
	while (i >= 0 && j >= 0 && up_a[i] === up_b[j]) {
		i--;
		j--;
	}
	if (i < 0) return -1;
	if (j < 0) return 1;
	for (let n = up_a[i].$before; n !== null; n = n.$before) if (n === up_b[j]) return 1;
	return -1;
}

// Those who watch for changes

/** Notes a change for every observer that wants to know. */
/** Objects that are in no box, and so wait with their files until they are. */
page.unseen_objects = [];
function note_change(type, target, name, ns, old, added, removed, before, after) {
	if (page.unseen_objects.length > 0) ask_frame();
	if (page.observing !== true) return;
	const who = [],
		olds = [];
	for (let n = target; n !== null; n = n.$parent) {
		const list = n.$observers;
		if (list === undefined) continue;
		for (let i = 0; i < list.length; i++) {
			const r = list[i],
				o = r.options;
			if (
				(n !== target && !o.subtree) ||
				(type === 'childList' && !o.childList) ||
				(type === 'attributes' && (!o.attributes || (o.filter !== undefined && (ns !== null || !has(o.filter, name))))) ||
				(type === 'characterData' && !o.characterData)
			)
				continue;
			let at = place_of(who, r.observer);
			if (at < 0) {
				at = who.length;
				$push(who, r.observer);
				$push(olds, null);
			}
			if ((type === 'attributes' && o.attributeOldValue) || (type === 'characterData' && o.characterDataOldValue)) olds[at] = old;
		}
	}
	for (let i = 0; i < who.length; i++) {
		$push(who[i].$records, new_record(type, target, name, ns, olds[i], added, removed, before, after));
		wake_observers();
	}
}

// Ranges and iterators that follow the tree, and animations, which follow the clock. They are held weakly: one that a page has dropped is not part of a state. What
// is done to each of them must not depend on their order, because a state has none.

const weak_list = () => $make($$WeakSetPrototype, 'WeakSet');
const live = { __proto__: null, ranges: weak_list(), iterators: weak_list(), animations: weak_list() };
const each_weak = (list, f) => {
	for (let at = $entryAfter(list, -1); at >= 0; at = $entryAfter(list, $entryNumber(list, at))) f($entryKey(list, at));
};
const each_edge = (f) =>
	each_weak(live.ranges, (r) => {
		f(r, r.$start);
		f(r, r.$end);
	});

// Changing the tree

/** Puts a node between others, and does nothing else. */
/** Counts the changes of a document. Results of XPath are only good until the next one. */
/** Whether anything in the page changed since the last look under the mouse. */
page.changed = false;
const count_change = (n) => {
	page.changed = true;
	const d = n.$document;
	if (d?.$version !== undefined) d.$version = $next(d.$version, 1);
};
function link(n, parent, next) {
	count_change(n);
	const before = next === null ? parent.$last : next.$before;
	n.$parent = parent;
	n.$before = before;
	n.$after = next;
	if (before === null) parent.$first = n;
	else before.$after = n;
	if (next === null) parent.$last = n;
	else next.$before = n;
}
function unlink(n) {
	count_change(n);
	const parent = n.$parent;
	if (n.$before === null) parent.$first = n.$after;
	else n.$before.$after = n.$after;
	if (n.$after === null) parent.$last = n.$before;
	else n.$after.$before = n.$before;
	n.$parent = n.$before = n.$after = null;
}
/** Every node of a tree, and of the shadow trees in it. */
function all_below(n) {
	const out = [];
	const visit = (root) => {
		for (let x = root; x !== null; x = following(x, root)) {
			$push(out, x);
			if (x.$node === 1 && x.$shadow !== null) visit(x.$shadow);
		}
	};
	visit(n);
	return out;
}

/** Steps for an element that got into a document or left one, and for one whose children or attributes changed. */
/** What an element does when it is moved. */
const move_steps = { __proto__: null };
const insert_steps = { __proto__: null },
	after_insert_steps = { __proto__: null },
	remove_steps = { __proto__: null },
	children_steps = { __proto__: null },
	attribute_steps = { __proto__: null };

const wrong_place = (message) => dom_error('HierarchyRequestError', message);
/** Whether `n` may be put before `child` in `parent`. With `replacing`, it takes the place of `child`. */
function check_place(n, parent, child, replacing) {
	const t = parent.$node;
	if (t !== 9 && t !== 11 && t !== 1) wrong_place(page.old?.no_child ?? 'This node type does not support this method.');
	if (contains_through_hosts(n, parent)) wrong_place('The new child element contains the parent.');
	if (child !== null && child.$parent !== parent)
		dom_error(
			'NotFoundError',
			replacing
				? 'The node to be replaced is not a child of this node.'
				: 'The node before which the new node is to be inserted is not a child of this node.'
		);
	const k = n.$node;
	if (k === 9 || k === 2)
		wrong_place(`Nodes of type '${node_name(n)}' may not be inserted inside nodes of type '${node_name(parent)}'.`);
	if ((k === 3 || k === 4) && t === 9) wrong_place(`Nodes of type '#text' may not be inserted inside nodes of type '#document'.`);
	if (k === 10 && t !== 9)
		wrong_place(`Nodes of type '${node_name(n)}' may not be inserted inside nodes of type '${node_name(parent)}'.`);
	if (t !== 9) return;
	const other = (test) => {
		for (let c = parent.$first; c !== null; c = c.$after) if (test(c) && !(replacing && c === child)) return true;
		return false;
	};
	const later = (test) => {
		for (let c = child === null ? null : replacing ? child.$after : child; c !== null; c = c.$after) if (test(c)) return true;
		return false;
	};
	const element = (c) => c.$node === 1,
		doctype = (c) => c.$node === 10;
	if (k === 11 || k === 1) {
		let count = 0;
		if (k === 11) {
			for (let c = n.$first; c !== null; c = c.$after)
				if (c.$node === 1) count++;
				else if (is_text(c)) count = 2;
		} else count = 1;
		if (count > 1 || (count === 1 && (other(element) || later(doctype)))) wrong_place('Only one element on document allowed.');
	} else if (k === 10) {
		const earlier = () => {
			for (let c = parent.$first; c !== null && c !== child; c = c.$after) if (c.$node === 1) return true;
			return false;
		};
		if (other(doctype) || earlier()) wrong_place('Only one doctype on document allowed.');
	}
}

function insert_checked(n, parent, child) {
	check_place(n, parent, child, false);
	if (child === n) child = n.$after;
	insert(n, parent, child);
	return n;
}
function edges_before_insertion(parent, child, count) {
	if (child !== null && $tableSize(live.ranges) > 0) {
		const at = place_in_parent(child);
		each_edge((r, edge) => {
			if (edge.node === parent && edge.at > at) edge.at += count;
		});
	}
}
function slots_after_insertion(x, parent, root) {
	if (parent.$shadow && (x.$node === 1 || is_text(x))) assign_slot(x);
	if (root.$mode !== undefined) {
		if (is_html(parent, 'slot') && parent.$assigned.length === 0) slot_changed(parent);
		// A slot that is assigned by hand hears nothing when it comes in.
		if (root.$assignment === 'manual')
			for (let y = x; y !== null; y = following(y, x)) if (is_html(y, 'slot')) assign_slottables(y, true);
		assign_slots(root);
	}
}
/** Whether the steps for the elements of HTML are for this one too. */
const has_own_steps = (e) => e.$ns === HTML || (e.$ns === SVG && (e.$local === 'script' || e.$local === 'style'));
/** Puts a node, or everything in a fragment, before `child` in `parent`. */
function insert(n, parent, child, quiet = false) {
	const nodes = n.$node === 11 ? children_of(n) : [n],
		count = nodes.length;
	if (count === 0) return;
	if (n.$node === 11) {
		for (let i = 0; i < count; i++) remove(nodes[i], true);
		note_change('childList', n, null, null, null, [], nodes, null, null);
	}
	const document = document_of(parent);
	for (let i = 0; i < count; i++) if (nodes[i].$parent !== null || nodes[i].$document !== document) adopt(nodes[i], document);
	edges_before_insertion(parent, child, count);
	const before = child === null ? parent.$last : child.$before,
		connected = is_connected(parent),
		root = root_of(parent);
	if (connected && !page.motion && page.document !== undefined)
		for (let i = 0; i < count; i++) if (nodes[i].$node === 1) $push(page.fresh, nodes[i]);
	for (let i = 0; i < count; i++) {
		const x = nodes[i];
		link(x, parent, child);
		slots_after_insertion(x, parent, root);
		if (connected || x.$node === 1) {
			const all = all_below(x);
			for (let j = 0; j < all.length; j++) {
				const y = all[j];
				if (connected && y.$customs !== undefined) seen_in(y.$customs, document);
				if (y.$node !== 1) continue;
				// What the insertion does to it is told to it after that it is connected.
				if (connected && y.$state === 'custom') react(y, 'connectedCallback', []);
				told_owner(y);
				if (y.$ns === HTML || y.$ns === SVG) insert_steps[y.$local]?.(y, connected, parent);
				if (connected && y.$state !== 'custom') try_upgrade(y);
				if (
					connected &&
					y.$attrs.length > 0 &&
					page.autofocus !== undefined &&
					has_attribute(y, 'autofocus') &&
					y.$document === page.document
				) {
					if (page.autofocus.length === 0) at_next_frame(focus_automatically);
					drop_from(page.autofocus, y);
					$push(page.autofocus, y);
				}
			}
		}
	}
	for (let i = 0; i < count; i++) forms_moved(nodes[i], parent, root);
	if (!quiet) note_change('childList', parent, null, null, null, nodes, [], before, child);
	children_changed(parent);
	if (connected)
		for (let i = 0; i < count; i++) {
			if (nodes[i].$node === 7 && parent === page.document) read_instruction(nodes[i]);
			const all = all_below(nodes[i]);
			for (let j = 0; j < all.length; j++)
				if (has_own_steps(all[j]) && after_insert_steps[all[j].$local] !== undefined && is_connected(all[j]))
					after_insert_steps[all[j].$local](all[j]);
		}
}
/** What leaves, or is only moved, does not make a script run. */
function children_changed(parent, inserted = true) {
	if (has_own_steps(parent) && (inserted || parent.$local !== 'script')) children_steps[parent.$local]?.(parent);
}

/** Ranges and iterators that are in a node which goes away stay where it was. */
function edges_before_removal(n, parent) {
	if ($tableSize(live.ranges) > 0) {
		const at = place_in_parent(n);
		each_edge((r, edge) => {
			if (contains(n, edge.node)) {
				edge.node = parent;
				edge.at = at;
			}
		});
		each_edge((r, edge) => {
			if (edge.node === parent && edge.at > at) edge.at--;
		});
	}
	each_weak(live.iterators, (it) => before_removal(it, n));
}
function slots_after_removal(n, parent, root, slot) {
	if (slot !== null) {
		n.$slot = undefined;
		assign_slottables(slot);
	}
	if (root.$mode !== undefined) {
		if (is_html(parent, 'slot') && parent.$assigned.length === 0) slot_changed(parent);
		if (find_html(n, 'slot') !== null) {
			for (let x = n; x !== null; x = following(x, n)) if (is_html(x, 'slot')) assign_slottables(x);
			assign_slots(root);
		}
	}
}

/** Whoever watches a whole tree goes on watching what leaves it, until the end of the task. */
function go_on_watching(n, parent) {
	if (page.observing === true)
		for (let a = parent; a !== null; a = a.$parent) {
			const list = a.$observers;
			if (list !== undefined)
				for (let i = 0; i < list.length; i++)
					if (list[i].options.subtree) {
						$push((n.$observers ??= []), {
							__proto__: null,
							observer: list[i].observer,
							options: list[i].options,
							source: list[i].source ?? list[i]
						});
						$push(list[i].observer.$transient, n);
						wake_observers();
					}
		}
}

/** Takes a node out of its parent. */
function remove(n, quiet = false) {
	const parent = n.$parent,
		connected = is_connected(parent);
	if (connected && page.focused !== null && contains_through_shadows(n, page.focused)) {
		focus_leaves();
		if (n.$parent !== parent)
			dom_error(
				'NotFoundError',
				"The node to be removed is no longer a child of this node. Perhaps it was moved in a 'blur' event handler?"
			);
	}
	if (connected && page.hovered !== null && page.old === undefined && contains_through_shadows(n, page.hovered))
		hover_leaves(n, parent);
	if (connected && page.old === undefined && page.selection?.$range) selection_loses(n, parent);
	edges_before_removal(n, parent);
	if (connected) {
		start_leaves(n, parent);
		press_leaves(n, parent);
	}
	const before = n.$before,
		after = n.$after,
		root = root_of(parent),
		slot = slot_of(n);
	unlink(n);
	if (n.$node === 7) n.$sheet = null;
	slots_after_removal(n, parent, root, slot);
	if (connected || n.$node === 1) {
		const all = all_below(n);
		for (let i = 0; i < all.length; i++) {
			const x = all[i];
			if (x.$node !== 1) continue;
			if (x.$ns === HTML || x.$ns === SVG) remove_steps[x.$local]?.(x, connected, parent, i === 0, after);
			if (connected) left_document(x);
			if (connected && x.$state === 'custom') react(x, 'disconnectedCallback', []);
			told_owner(x);
		}
	}
	forms_parted(n);
	forms_moved(n, parent, root);
	go_on_watching(n, parent);
	if (!quiet) note_change('childList', parent, null, null, null, [], [n], before, after);
	children_changed(parent, false);
}
/** Puts a node in another place of its tree at once. Nothing in it is taken out of the document in between. */
function move_node(n, parent, child) {
	const old = n.$parent;
	edges_before_removal(n, old);
	press_leaves(n, old);
	const before = n.$before,
		after = n.$after,
		slot = slot_of(n),
		old_root = root_of(old);
	unlink(n);
	slots_after_removal(n, old, old_root, slot);
	edges_before_insertion(parent, child, 1);
	const now_before = child === null ? parent.$last : child.$before,
		root = root_of(parent);
	link(n, parent, child);
	slots_after_insertion(n, parent, root);
	const all = all_below(n),
		connected = is_connected(parent);
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (x.$node !== 1) continue;
		if (page.interests !== null) interest_parts(x);
		if (x.$ns === HTML) move_steps[x.$local]?.(x, old, i === 0, after, n);
		if (connected && x.$state === 'custom') {
			const f = x.$definition.callbacks;
			if (f.connectedMoveCallback !== undefined) react(x, 'connectedMoveCallback', []);
			else {
				react(x, 'disconnectedCallback', []);
				react(x, 'connectedCallback', []);
			}
			told_owner(x);
		}
	}
	forms_parted(n);
	forms_moved(n, old, old_root);
	forms_moved(n, parent, root);
	focus_may_go();
	// What is under the mouse now depends on the layout.
	if (connected && page.hovered !== null && contains_through_shadows(n, page.hovered))
		at_next_frame(() => {
			page.hover_lost = true;
		});
	go_on_watching(n, old);
	note_change('childList', old, null, null, null, [], [n], before, after);
	note_change('childList', parent, null, null, null, [n], [], now_before, child);
	children_changed(old, false);
	children_changed(parent, false);
}
function replace(n, child, parent) {
	check_place(n, parent, child, true);
	let next = child.$after;
	if (next === n) next = n.$after;
	const before = child.$before,
		removed = [];
	// The new one leaves its old place first, also where that is the one it goes to.
	if (n.$parent !== null) remove(n);
	if (child.$parent !== null) {
		$push(removed, child);
		remove(child, true);
	}
	const nodes = n.$node === 11 ? children_of(n) : [n];
	insert(n, parent, next, true);
	note_change('childList', parent, null, null, null, nodes, removed, before, next);
	return child;
}
/** Takes out all children and puts a node, a fragment or nothing in their place. */
let removals_done;
page.selects_wait = undefined;
function replace_all(n, parent) {
	if (page.focused !== null && page.focused !== parent && is_connected(parent))
		for (let c = parent.$first; c !== null; c = c.$after)
			if (contains_through_shadows(c, page.focused)) {
				focus_leaves();
				break;
			}
	const removed = children_of(parent),
		added = n === null ? [] : n.$node === 11 ? children_of(n) : [n];
	const outer = page.selects_wait;
	page.selects_wait = [];
	for (let i = 0; i < removed.length; i++) if (removed[i].$parent === parent) remove(removed[i], true);
	const waiting = page.selects_wait;
	page.selects_wait = outer;
	if (waiting.length > 0) removals_done(waiting);
	if (n !== null) insert(n, parent, null, true);
	if (added.length > 0 || removed.length > 0) note_change('childList', parent, null, null, null, added, removed, null, null);
}
function adopt(n, document) {
	const old = n.$document;
	if (n.$parent !== null) remove(n);
	if (old === document) return;
	const all = all_below(n);
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		x.$document = document;
		if (x.$customs !== undefined && x.$keeps_null !== true && (x.$customs === null || !is_scoped(x.$customs)))
			x.$customs = undefined;
		if (x.$node !== 1) continue;
		for (let j = 0; j < x.$attrs.length; j++) x.$attrs[j].$document = document;
		if (x.$content !== undefined && x.$ns === HTML) adopt_contents(x, document);
		if (x.$asleep !== undefined && document === page.document) wake_handlers(x);
		if (x.$ns === HTML) adopt_steps[x.$local]?.(x);
		if (x.$state === 'custom') react(x, 'adoptedCallback', [old, document]);
	}
}
const adopt_contents = (template, document) => {
	const to = inert_document(document),
		content = template.$content;
	if (content.$document === to) return;
	for (let n = content; n !== null; n = following(n, content)) {
		n.$document = to;
		if (n.$node === 1) {
			for (let j = 0; j < n.$attrs.length; j++) n.$attrs[j].$document = to;
			if (n.$content !== undefined) adopt_contents(n, to);
		}
	}
};

/** Changes a part of a text, comment or instruction. */
function replace_data(n, from, count, data) {
	const length = n.$data.length;
	if (from > length) dom_error('IndexSizeError', `The offset ${from} is greater than the node's length (${length}).`);
	if (from + count > length) count = length - from;
	note_change('characterData', n, null, null, n.$data, [], [], null, null);
	count_change(n);
	n.$data = $sub(n.$data, 0, from) + data + $sub(n.$data, from + count, length);
	if ($tableSize(live.ranges) > 0)
		each_edge((r, edge) => {
			if (edge.node !== n || edge.at <= from) return;
			edge.at = edge.at <= from + count ? from : edge.at + data.length - count;
			if (page.old === undefined) range_moved(r);
		});
	if (n.$parent !== null) children_changed(n.$parent);
}
function split_text(n, at) {
	const length = n.$data.length;
	if (at > length) dom_error('IndexSizeError', `The offset ${at} is larger than the Text node's length.`);
	const rest = new_data(n.$node === 4 ? CDATASection : Text, n.$node, n.$document, $sub(n.$data, at, length)),
		parent = n.$parent;
	if (parent !== null) {
		insert(rest, parent, n.$after);
		if ($tableSize(live.ranges) > 0) {
			const place = place_in_parent(n);
			each_edge((r, edge) => {
				if (edge.node === n && edge.at > at) {
					edge.node = rest;
					edge.at -= at;
				} else if (edge.node === parent && edge.at === place + 1) edge.at++;
			});
		}
	}
	replace_data(n, at, length - at, '');
	return rest;
}
function normalize(root) {
	for (let n = root.$first; n !== null;) {
		if (n.$node !== 3) {
			n = following(n, root);
			continue;
		}
		const next = not_below(n, root);
		if (n.$data === '') {
			remove(n);
			n = next;
			continue;
		}
		// Each of the next ones gives its text just before it goes, and an empty one only goes.
		for (let x = n.$after; x !== null && x.$node === 3; x = n.$after) {
			const length = n.$data.length;
			if (x.$data !== '') {
				replace_data(n, length, 0, x.$data);
				if ($tableSize(live.ranges) > 0) {
					const place = place_in_parent(x);
					each_edge((r, edge) => {
						if (edge.node === x) {
							edge.node = n;
							edge.at += length;
						} else if (edge.node === n.$parent && edge.at === place) {
							edge.node = n;
							edge.at = length;
						}
					});
				}
			}
			remove(x);
		}
		n = not_below(n, root);
	}
}

// Attributes

const attribute_at = (e, ns, local) => {
	const a = e.$attrs;
	for (let i = 0; i < a.length; i++) if (a[i].$local === local && a[i].$ns === ns) return i;
	return -1;
};
const attribute_named = (e, name) => {
	if (e.$ns === HTML && e.$document.$html) name = ascii_lower(name);
	const a = e.$attrs;
	for (let i = 0; i < a.length; i++) if (a[i].$prefix === null ? a[i].$local === name : full_name(a[i]) === name) return i;
	return -1;
};
/** The value of an attribute without a namespace, or null. */
const get_attribute = (e, name) => {
	const a = e.$attrs;
	for (let i = 0; i < a.length; i++) if (a[i].$local === name && a[i].$ns === null) return a[i].$value;
	return null;
};
const has_attribute = (e, name) => get_attribute(e, name) !== null;

function attribute_changed(e, local, ns, old, value) {
	if (page.styling !== true) count_change(e);
	else page.changed = true;
	note_change('attributes', e, local, ns, old, [], [], null, null);
	if (e.$state === 'custom') {
		const seen = e.$definition.$observed;
		if (has(seen, local)) react(e, 'attributeChangedCallback', [local, old, value, ns]);
	}
	if (ns !== null) {
		if (ns === XLINK && e.$ns === SVG && e.$local === 'script') attribute_steps.script(e, local, old, value);
		return;
	}
	if (local === 'slot') {
		if (old !== value && !(old === null && value === '') && !(old === '' && value === null)) slot_name_changed(e);
	}
	any_attribute_changed(e, local, old, value);
	focus_may_go();
	if (has_own_steps(e)) attribute_steps[e.$local]?.(e, local, old, value);
}
/** Has the next frame look whether what has the focus still can. */
page.checks_focus = false;
function focus_may_go() {
	if (page.focused === null || page.checks_focus) return;
	page.checks_focus = true;
	const { frame_only_looks } = page,
		alone = page.frame_set === false || frame_only_looks;
	ask_frame();
	page.frame_only_checks = alone;
	page.frame_only_looks = frame_only_looks;
}
function change_attribute(a, value) {
	const e = a.$owner,
		old = a.$value;
	if (e !== null && a.$local === 'style') note_style_base(e, a.$value, value);
	if (e !== null && !page.motion && a.$local === 'style') look_ahead(e, value);
	a.$value = value;
	if (e !== null) attribute_changed(e, a.$local, a.$ns, old, value);
}
function append_attribute(e, a) {
	if (a.$local === 'style') note_style_base(e, '', a.$value);
	if (!page.motion && a.$local === 'style') look_ahead(e, a.$value);
	$push(e.$attrs, a);
	a.$owner = e;
	if (a.$document !== e.$document) a.$document = e.$document;
	attribute_changed(e, a.$local, a.$ns, null, a.$value);
}
function remove_attribute_at(e, at) {
	const a = e.$attrs[at];
	take_out(e.$attrs, at);
	a.$owner = null;
	attribute_changed(e, a.$local, a.$ns, a.$value, null);
	return a;
}
function set_attribute(e, local, value, ns = null, prefix = null) {
	const at = attribute_at(e, ns, local);
	if (at < 0) append_attribute(e, new_attribute(e.$document, ns, prefix, local, value));
	else change_attribute(e.$attrs[at], value);
}
function remove_attribute(e, local) {
	const at = attribute_at(e, null, local);
	if (at >= 0) remove_attribute_at(e, at);
}

// Copies

const cloned_customs = (n, document, fallback) => {
	const r = customs_of(n) ?? fallback;
	return r !== null && !is_scoped(r) ? global_customs(document) : r;
};
const keep_null = (n) => {
	n.$keeps_null = true;
	n.$customs = null;
};
function clone_node(n, document, below, parent = null, fallback = null) {
	let made;
	switch (n.$node) {
		case 1: {
			made = create_element(document, n.$ns, n.$prefix, n.$local, n.$is, false, cloned_customs(n, document, fallback));
			if (n.$keeps_null === true && customs_of(made) === null) keep_null(made);
			for (let i = 0; i < n.$attrs.length; i++) {
				const a = n.$attrs[i];
				append_attribute(made, new_attribute(document, a.$ns, a.$prefix, a.$local, a.$value));
			}
			break;
		}
		case 9:
			made = new_document(n.$xml_kind ? XMLDocument : Document, n.$type, n.$html);
			made.$url = n.$url;
			made.$mode_name = n.$mode_name;
			made.$origin = n.$origin;
			made.$base = base_url(n);
			made.$shadows = n === page.document || n.$shadows;
			break;
		case 10:
			made = new_doctype(document, n.$name, n.$public, n.$system);
			break;
		case 2:
			made = new_attribute(document, n.$ns, n.$prefix, n.$local, n.$value);
			break;
		case 11:
			made = new_fragment(document);
			break;
		case 7:
			made = new_data(ProcessingInstruction, 7, document, n.$data);
			made.$target_name = n.$target_name;
			break;
		default:
			made = new_data(n.$node === 3 ? Text : n.$node === 4 ? CDATASection : Comment, n.$node, document, n.$data);
	}
	if (n.$node === 1) clone_steps(n, made, below);
	if (parent !== null) insert(made, parent, null);
	if (below)
		for (let c = n.$first; c !== null; c = c.$after) clone_node(c, n.$node === 9 ? made : document, true, made, fallback);
	if (n.$node === 1 && n.$shadow !== null && n.$shadow.$clonable) {
		const s = n.$shadow,
			copy_of = attach_shadow(
				made,
				s.$mode,
				true,
				s.$serializable,
				s.$delegates,
				s.$assignment,
				cloned_customs(s, document, null)
			);
		if (s.$keeps_null === true && customs_of(copy_of) === null) keep_null(copy_of);
		copy_of.$declarative = s.$declarative;
		copy_of.$for_internals = s.$for_internals;
		for (let c = s.$first; c !== null; c = c.$after) clone_node(c, document, true, copy_of, customs_of(copy_of));
	}
	return made;
}
function clone_steps(from, to, below) {
	if (from.$ns !== HTML && !is_script(from)) return;
	if (from.$local === 'template') {
		if (below)
			for (let c = from.$content.$first; c !== null; c = c.$after) clone_node(c, to.$content.$document, true, to.$content);
	} else copy_steps[from.$local]?.(from, to);
}
const copy_steps = { __proto__: null },
	adopt_steps = { __proto__: null };
/** A film is silent from the start if it is made with the attribute. One that a script adds later does not count. */
const starts_muted = (e) => {
	e.$muted = has_attribute(e, 'muted');
};
copy_steps.audio = copy_steps.video = (from, to) => starts_muted(to);

function same_node(a, b) {
	if (a.$node !== b.$node) return false;
	switch (a.$node) {
		case 10:
			if (a.$name !== b.$name || a.$public !== b.$public || a.$system !== b.$system) return false;
			break;
		case 1: {
			if (a.$ns !== b.$ns || a.$prefix !== b.$prefix || a.$local !== b.$local || a.$attrs.length !== b.$attrs.length)
				return false;
			for (let i = 0; i < a.$attrs.length; i++) {
				const x = a.$attrs[i],
					at = attribute_at(b, x.$ns, x.$local);
				if (at < 0 || b.$attrs[at].$value !== x.$value) return false;
			}
			break;
		}
		case 2:
			return a.$ns === b.$ns && a.$local === b.$local && a.$value === b.$value;
		case 7:
			if (a.$target_name !== b.$target_name || a.$data !== b.$data) return false;
			break;
		case 3:
		case 4:
		case 8:
			if (a.$data !== b.$data) return false;
	}
	let x = a.$first,
		y = b.$first;
	for (; x !== null && y !== null; x = x.$after, y = y.$after) if (!same_node(x, y)) return false;
	return x === y;
}

// Slots of shadow trees

/** The slot that a node is shown in, or null. */
const slot_of = (n) => n.$slot ?? null;
function find_slot(n, open = false) {
	const host = n.$parent;
	if (host === null || !host.$shadow || (open && host.$shadow.$mode !== 'open')) return null;
	const root = host.$shadow;
	if (root.$assignment === 'manual') {
		for (let s = root; s !== null; s = following(s, root))
			if (is_html(s, 'slot') && s.$manual !== undefined && has(s.$manual, n)) return s;
		return null;
	}
	const name = n.$node === 1 ? (get_attribute(n, 'slot') ?? '') : '';
	for (let s = root; s !== null; s = following(s, root))
		if (is_html(s, 'slot') && (get_attribute(s, 'name') ?? '') === name) return s;
	return null;
}
function slottables_for(slot) {
	const root = root_of(slot),
		out = [];
	if (root.$mode === undefined) return out;
	const host = root.$host;
	if (root.$assignment === 'manual') {
		if (slot.$manual !== undefined)
			for (let i = 0; i < slot.$manual.length; i++) if (slot.$manual[i].$parent === host) $push(out, slot.$manual[i]);
		return out;
	}
	for (let c = host.$first; c !== null; c = c.$after) if ((c.$node === 1 || is_text(c)) && find_slot(c) === slot) $push(out, c);
	return out;
}
function assign_slottables(slot, quiet = false) {
	const now = slottables_for(slot),
		old = slot.$assigned;
	let same = now.length === old.length;
	for (let i = 0; same && i < now.length; i++) same = now[i] === old[i];
	if (same) return;
	if (!quiet) slot_changed(slot);
	for (let i = 0; i < old.length; i++) if (old[i].$slot === slot) old[i].$slot = undefined;
	slot.$assigned = now;
	for (let i = 0; i < now.length; i++) now[i].$slot = slot;
}
function assign_slots(root) {
	for (let n = root; n !== null; n = following(n, root)) if (is_html(n, 'slot')) assign_slottables(n);
}
function assign_slot(n) {
	const slot = find_slot(n);
	if (slot !== null) assign_slottables(slot);
}
function slot_name_changed(n) {
	const slot = slot_of(n);
	if (slot !== null) assign_slottables(slot);
	if (n.$parent !== null && n.$parent.$shadow) assign_slot(n);
}
function slot_changed(slot) {
	if (!has(page.slots, slot)) $push(page.slots, slot);
	wake_observers();
}
page.slots = [];
make_steps.slot = (e) => {
	e.$assigned = [];
	e.$manual = undefined;
};
function flattened(slot) {
	const out = [];
	if (root_of(slot).$mode === undefined) return out;
	let from = slottables_for(slot);
	if (from.length === 0) {
		from = [];
		for (let c = slot.$first; c !== null; c = c.$after) if (c.$node === 1 || is_text(c)) $push(from, c);
	}
	for (let i = 0; i < from.length; i++) {
		if (is_html(from[i], 'slot') && root_of(from[i]).$mode !== undefined) {
			const more = flattened(from[i]);
			for (let j = 0; j < more.length; j++) $push(out, more[j]);
		} else $push(out, from[i]);
	}
	return out;
}
function attach_shadow(host, mode, clonable, serializable, delegates, assignment, registry = customs_of(host.$document)) {
	const s = new_node(ShadowRoot.prototype, 11, host.$document);
	s.$host = host;
	s.$mode = mode;
	s.$clonable = clonable;
	s.$serializable = serializable;
	s.$delegates = delegates;
	s.$assignment = assignment;
	s.$declarative = false;
	s.$sheets = undefined;
	set_customs(s, registry);
	if (registry !== null && is_connected(host)) seen_in(registry, host.$document);
	host.$shadow = s;
	return s;
}
