// Groups that the arrow keys go through: the attribute `focusgroup`
//
// Tab stops once in a group, or once in each part of it if something that is not of the group stands in between.

/** What each kind does: whether the keys along a line and across the lines work, whether the end leads to the start, and the roles. */
const group_kinds = {
	__proto__: null,
	toolbar: { along: true, across: false, around: false, role: 'toolbar', part: undefined },
	tablist: { along: true, across: false, around: true, role: 'tablist', part: 'tab' },
	radiogroup: { along: true, across: true, around: true, role: 'radiogroup', part: 'radio' },
	listbox: { along: false, across: true, around: false, role: 'listbox', part: 'option' },
	menu: { along: false, across: true, around: true, role: 'menu', part: 'menuitem' },
	menubar: { along: true, across: false, around: true, role: 'menubar', part: 'menuitem' }
};
/** Whether anything in the page ever had the attribute. */
page.groups = false;
/** What an element says: undefined for nothing, null if it and what is in it belong to no group, or how its group works. */
function group_said(e) {
	const said = e.$node === 1 ? get_attribute(e, 'focusgroup') : null;
	if (said === null) return undefined;
	const all = words(ascii_lower(said));
	if (has(all, 'none')) return null;
	for (let i = 0; i < all.length; i++) {
		// Chrome knows the word and does nothing for it yet.
		if (all[i] === 'grid') return undefined;
		const kind = group_kinds[all[i]];
		if (kind === undefined) continue;
		const along = has(all, 'inline'),
			across = has(all, 'block');
		return {
			__proto__: null,
			along: along || (!across && kind.along),
			across: across || (!along && kind.across),
			around: has(all, 'wrap') || (kind.around && !has(all, 'nowrap')),
			remembers: !has(all, 'nomemory'),
			role: kind.role,
			part: kind.part
		};
	}
	return undefined;
}
const on_top = (e) => page.top_layer.length > 0 && has(page.top_layer, e);
/** The element whose group something is in, or null. */
function group_around(e) {
	if (!page.groups || group_said(e) === null) return null;
	for (let x = e; ;) {
		if (on_top(x)) {
			if (x !== e && group_said(e) !== undefined && is_focusable(e)) $refuse('focusgroup in a popover or dialog of another');
			return null;
		}
		x = parent_shown(x);
		if (x === null) return null;
		const said = group_said(x);
		if (said !== undefined) return said === null ? null : x;
	}
}
const shown_children = (x) =>
	x.$shadow !== null && x.$shadow !== undefined ? children_of(x.$shadow) : is_html(x, 'slot') ? slot_children(x) : children_of(x);
const tab_reaches = (e) =>
	is_focusable(e) && !is_html(e, 'object') && tab_index(e) >= 0 && !(skips_tab(e) && has_chosen(radio_group(e)));
const has_chosen = (all) => {
	for (let i = 0; i < all.length; i++) if (all[i].$checked) return true;
	return false;
};
/** Whether Tab stops anywhere in an element, or the focus is there. */
const has_stop = (x) => x.$node === 1 && (x === page.focused || tab_reaches(x) || has_stop_inside(x));
function has_stop_inside(x) {
	const all = shown_children(x);
	for (let i = 0; i < all.length; i++) if (has_stop(all[i])) return true;
	return false;
}
/** All in a group that can have the focus, in order. In between, null stands for what Tab goes into and is not of the group. */
function group_list(owner) {
	const out = [];
	const visit = (x) => {
		const all = shown_children(x);
		for (let i = 0; i < all.length; i++) {
			const c = all[i];
			if (c.$node !== 1) continue;
			const said = group_said(c);
			if (said === null || on_top(c)) {
				if (has_stop(c)) $push(out, null);
				continue;
			}
			const between = said !== undefined && has_stop_inside(c);
			if (between) $push(out, null);
			if (is_focusable(c)) $push(out, c);
			if (between) $push(out, null);
			if (said === undefined) visit(c);
		}
	};
	visit(owner);
	return out;
}
/** What is in the same part of the group. An element with a group of its own in it only sees the others: they do not see it. */
function group_part(all, x) {
	const at = place_of(all, x),
		part = [];
	let from = at,
		to = at;
	if (at > 0 && all[at - 1] === null && all[at + 1] === null && group_said(x) !== undefined) {
		from--;
		to++;
	}
	while (from > 0 && all[from - 1] !== null) from--;
	while (to < all.length - 1 && all[to + 1] !== null) to++;
	for (let i = from; i <= to; i++) if (all[i] !== null) $push(part, all[i]);
	return part;
}
const wants_start = (x) => has_attribute(x, 'focusgroupstart');
/** Whether something in an element says that Tab goes there. */
function starts_inside(x) {
	const all = shown_children(x);
	for (let i = 0; i < all.length; i++)
		if (all[i].$node === 1 && ((wants_start(all[i]) && tab_reaches(all[i])) || starts_inside(all[i]))) return true;
	return false;
}
/** Whether Tab goes to an element of a part, which it does to one only. */
function is_group_entry(owner, part, e) {
	const last = group_said(owner).remembers ? owner.$last_focused : undefined;
	let first;
	for (let i = 0; i < part.length; i++) {
		const x = part[i];
		if (!tab_reaches(x)) continue;
		if (x === last) return x === e;
		if (first === undefined || (wants_start(x) && !wants_start(first))) first = x;
	}
	return first === e && (group_said(e) === undefined || wants_start(e) || !starts_inside(e));
}
/** Refuses what in a group Chrome treats in ways that nobody has worked out here, or that depend on the layout. */
function check_group(owner) {
	const visit = (x) => {
		if (x.$node !== 1 || (x !== owner && on_top(x))) return;
		if (group_said(x) === null && !has_stop(x)) return;
		if (computed(x, 'display') === 'none') return;
		const flow = computed(x, 'reading-flow');
		if (flow !== undefined && flow !== null && flow !== 'normal') $refuse('layout');
		if (x !== owner && !is_control(x) && (scrolls(x, 'overflow-x') || scrolls(x, 'overflow-y'))) $refuse('layout');
		if (is_html(x, 'audio') && has_attribute(x, 'controls')) $refuse('media');
		if (tab_index(x) > 0) $refuse('focusgroup with a tabindex above 0');
		if (is_html(x, 'input')) {
			const t = input_type(x);
			if (t === 'file') $refuse('focusgroup with a field for files');
			if (t === 'radio') {
				const others = radio_group(x);
				for (let i = 0; i < others.length; i++)
					if (group_around(others[i]) !== group_around(x)) $refuse('focusgroup with only some buttons of a radio group');
			}
		}
		const all = shown_children(x);
		if (x.$shadow !== null && (tab_reaches(x) || hands_on(x)))
			for (let c = x.$shadow.$first; c !== null; c = following(c, x.$shadow))
				if (c.$node === 1 && tab_reaches(c)) $refuse('focusgroup with a shadow tree in an element that can have the focus');
		if (!is_html(x, 'select')) for (let i = 0; i < all.length; i++) visit(all[i]);
	};
	visit(owner);
}
const scrolls = (x, name) => {
	const v = computed(x, name);
	return v === 'scroll' || v === 'auto';
};
/** Leaves out of the stops of Tab what is in a group and not where Tab goes to in it. */
function stops_with_groups(all, now, back, skipped) {
	const out = [],
		owners = [],
		lists = [],
		// Where the arrow keys do something else, Tab goes on one by one.
		stays = now !== null && (keeps_keys(now, 'ArrowRight') || keeps_keys(now, 'ArrowDown'));
	for (let i = 0; i < all.length; i++) {
		const x = all[i],
			owner = x === now ? null : group_around(x);
		if (owner !== null) {
			let k = place_of(owners, owner);
			if (k < 0) {
				k = owners.length;
				$push(owners, owner);
				check_group(owner);
				$push(lists, group_list(owner));
			}
			const part = group_part(lists[k], x),
				at = now === null ? -1 : place_of(part, now);
			let stop = false;
			if (at < 0) stop = is_group_entry(owner, part, x);
			else if (stays)
				for (let j = at + (back ? -1 : 1); j >= 0 && j < part.length; j += back ? -1 : 1)
					if (tab_reaches(part[j])) {
						stop = part[j] === x;
						break;
					}
			if (!stop || (back && now !== null && group_said(x) !== undefined && is_shown_in(x, now))) {
				$push(skipped, x);
				continue;
			}
		}
		$push(out, x);
	}
	return out;
}
/** What an element does by itself with an arrow key, so that the group does not get it. */
function keeps_keys(e, name) {
	if (
		is_text_field(e) ||
		is_html(e, 'select') ||
		has_parts(e) ||
		is_editing(e) ||
		(is_media(e) && has_attribute(e, 'controls')) ||
		is_html(e, 'object') ||
		is_html(e, 'iframe')
	)
		return true;
	if (is_html(e, 'input')) {
		const t = input_type(e);
		return t === 'radio' || t === 'range';
	}
	return false;
}
/** An arrow key, Home or End in a group. Gives true if the focus went on. */
function key_in_group(e, name) {
	if (!page.groups || e !== page.focused || (arrow_keys[name] !== true && name !== 'Home' && name !== 'End')) return false;
	const held = page.hand.held;
	if (held.Shift === true || held.Control === true || held.Alt === true || held.Meta === true) return false;
	const owner = group_around(e);
	if (owner === null || keeps_keys(e, name)) return false;
	check_group(owner);
	const how = group_said(owner);
	let step = name === 'End' ? -1 : 1;
	if (arrow_keys[name] === true) {
		const mode = computed(e, 'writing-mode') ?? 'horizontal-tb',
			upright = mode !== 'horizontal-tb',
			vertical = name === 'ArrowUp' || name === 'ArrowDown',
			along = vertical === upright;
		if (!(along ? how.along : how.across)) return false;
		if (name === 'ArrowUp' || name === 'ArrowLeft') step = -1;
		if (
			along ? (computed(e, 'direction') === 'rtl') !== (mode === 'sideways-lr') : mode === 'vertical-rl' || mode === 'sideways-rl'
		)
			step = -step;
	}
	if (arrow_keys[name] === true) {
		const to = step > 0 ? next_in_group(owner, e) : previous_in_group(owner, e);
		if (to !== null) return go_in_group(to);
		if (!how.around) return false;
	}
	const end = step > 0 ? next_in_group(owner, owner) : last_in_group(owner);
	return end !== null && end !== e && go_in_group(end);
}
const last_shown_in = (x) => {
	for (;;) {
		const all = shown_children(x);
		if (all.length === 0) return x;
		x = all[all.length - 1];
	}
};
/** What stands beside something in the tree as it is shown. */
const beside_shown = (x, way) => {
	const all = shown_children(flat_parent(x));
	return all[place_of(all, x) + way];
};
function next_in_group(owner, from) {
	let x = from,
		inside = from === owner || group_said(from) === undefined;
	for (;;) {
		const all = inside ? shown_children(x) : [];
		if (all.length > 0) x = all[0];
		else {
			let y;
			while (x !== owner && (y = beside_shown(x, 1)) === undefined) x = flat_parent(x);
			if (x === owner) return null;
			x = y;
		}
		const said = group_said(x),
			out = x.$node === 1 && (said === null || on_top(x));
		if (!out && x.$node === 1 && tab_reaches(x)) return x;
		inside = !out && said === undefined;
	}
}
/**
 * The one before. As Chrome does it, this goes back through groups in the group too and stops at one that can have the focus itself,
 * however deep it is. From the start of what is left out it goes on to what stands beside it, not to what is last in that.
 */
function previous_in_group(owner, from) {
	let x = from,
		whole = false;
	for (;;) {
		let y;
		while (x !== owner && (y = beside_shown(x, -1)) === undefined && whole) x = flat_parent(x);
		if (x === owner) return null;
		x = y === undefined ? flat_parent(x) : whole ? y : last_shown_in(y);
		if (x === owner) return null;
		whole = false;
		if (x.$node !== 1) continue;
		const said = group_said(x);
		if (said === null || on_top(x)) whole = true;
		else if (tab_reaches(x) && (said !== undefined || group_around(x) === owner)) return x;
		else whole = said !== undefined;
	}
}
function last_in_group(owner) {
	let last = null;
	for (let x = next_in_group(owner, owner); x !== null; x = next_in_group(owner, x)) last = x;
	return last;
}
function go_in_group(e) {
	move_focus(e);
	if (page.focused === e && is_html(e, 'input') && is_text_field(e)) move_caret(e, 0, field_text(e).length);
	return true;
}
/** The group remembers what in it had the focus last. */
function note_group_focus(e) {
	const owner = group_around(e);
	if (owner !== null && group_said(owner).remembers) owner.$last_focused = e;
}
/** The role that a group gives to what has none, and to buttons in it. */
function role_in_group(e, role) {
	if (role !== 'generic' && role !== 'button') return role;
	// What a custom element says of itself stays, and so does what Chrome only calls by these names towards others.
	if ((e.$aria?.role ?? null) !== null && !has_attribute(e, 'role')) return role;
	if (e.$ns !== HTML || e.$local === 'section' || e.$local === 'label' || (is_html(e, 'input') && input_type(e) === 'color'))
		return role;
	const own = group_said(e);
	if (role === 'generic' && own !== undefined && own !== null) return own.role;
	const owner = group_around(e);
	if (owner === null || !tab_reaches(e)) return role;
	const how = group_said(owner);
	// Chrome leaves a button in a list a button.
	if (role === 'button' && how.part === 'option') return role;
	return how.part !== undefined && computed_role(owner) === how.role ? how.part : role;
}
