// Selects that the page draws, with `appearance: base-select`. One that shows a single line has its options in a popover of the
// browser's own, `::picker(select)`. The options have the focus there, not the select. All of it is what the pinned Chrome does,
// and gates/same/pages/drawn-select.html compares the two.

const PICKER = '::picker(select)';
/** Whether a select shows one line, with its options in a list that opens. */
const pops_up = (s) => !is_list_box(s) || (has_attribute(s, 'multiple') && positive(s, 'size', 0) === 1);
/** Whether the page and not the system draws the select. */
const is_page_drawn = (s) => is_connected(s) && computed(s, 'appearance') === 'base-select';
/** Whether that is so for the list that opens too. If not, a person sees the list of the system. */
const is_all_drawn = (s) => is_page_drawn(s) && (!pops_up(s) || computed(s, 'appearance', PICKER) === 'base-select');
const has_drawn_list = (s) => !pops_up(s) && is_page_drawn(s);
/** The button that shows the chosen option. It comes first, and takes no part in anything. */
function select_button(s) {
	if (!pops_up(s) || has_attribute(s, 'multiple')) return null;
	for (let c = s.$first; c !== null; c = c.$after) if (c.$node === 1) return is_html(c, 'button') ? c : null;
	return null;
}
const is_select_button = (e) => is_html(e, 'button') && is_html(e.$parent, 'select') && select_button(e.$parent) === e;
/** The popover of a select. It is in a tree of its own that no page can reach. */
function options_popover(s) {
	if (s.$list === undefined || s.$list.$document !== s.$document) {
		const root = new_node(ShadowRoot.prototype, 11, s.$document),
			e = plain_element(s.$document, HTML, null, 'div');
		root.$host = s;
		root.$mode = 'user-agent';
		root.$sheets = undefined;
		e.$list_of = s;
		e.$parent = root;
		root.$first = root.$last = e;
		set_attribute(e, 'popover', 'auto');
		s.$list = e;
	}
	return s.$list;
}
/** Whether the open list of a select, which is a box of its own above the page, has this in it. */
const is_in_list_of = (e, s) => is_html(s, 'select') && is_list_open(s) && e !== s && contains(s, e);
const is_list_open = (s) => s.$list !== undefined && s.$list.$popover_open === true;
const in_drawn_box = set_of('div span hr optgroup option noscript');
/** Whether a list box shows nothing of an element, because it only takes options and what groups them. */
function is_left_out(e) {
	for (let x = e, p = e.$parent; p !== null && p.$node === 1; x = p, p = p.$parent)
		if (is_html(p, 'select')) return x.$node === 1 && !(x.$ns === HTML && in_drawn_box[x.$local] === true) && !pops_up(p);
	return false;
}

const tab_may_go = set_of('div span option optgroup hr');
/** What a person can do something with, other than an option. */
function is_for_persons(e, s) {
	if (e.$ns !== HTML) return false;
	switch (e.$local) {
		case 'a':
		case 'area':
			return has_attribute(e, 'href') || has_attribute(e, 'tabindex');
		case 'audio':
		case 'video':
			return has_attribute(e, 'controls') || has_attribute(e, 'tabindex');
		case 'img':
			return has_attribute(e, 'usemap') || has_attribute(e, 'tabindex');
		case 'input':
			return input_type(e) !== 'hidden';
		case 'button':
			return !(e.$parent === s && is_select_button(e));
		case 'details':
		case 'embed':
		case 'iframe':
		case 'label':
		case 'select':
		case 'textarea':
			return true;
	}
	const v = get_attribute(e, 'contenteditable');
	if (v !== null && ascii_lower(v) !== 'false') return true;
	if (!has_attribute(e, 'tabindex') || $indexOf(e.$local, '-', 0) >= 0) return false;
	return tab_may_go[e.$local] !== true || nearest_option(parent_element(e), s) !== null;
}
/** A list with more than options in it is like a dialog: Tab goes through it, and not out of it. */
function is_like_dialog(s) {
	for (let x = following(s, s); x !== null; x = following(x, s)) if (x.$node === 1 && is_for_persons(x, s)) return true;
	return false;
}
function nearest_option(e, s) {
	for (let x = e; x !== null && x !== s; x = x.$parent) if (is_html(x, 'option')) return select_of(x) === s ? x : null;
	return null;
}
/** Whether an option of such a select can have the focus: in a list box always, and else while its list is open. */
function is_drawn_choice(o) {
	const s = select_of(o);
	return !is_disabled(o) && !is_disabled(s) && (!pops_up(s) || is_list_open(s)) && is_all_drawn(s);
}
/** An option that a person could choose if its list was open. */
function could_be_chosen(o, s) {
	if (is_disabled(o)) return false;
	for (let x = o; x !== s; x = x.$parent) if (computed(x, 'display') === 'none') return false;
	return computed(o, 'visibility') === 'visible';
}
function open_list(s) {
	const list = options_popover(s);
	show_popover(list, false, s);
	if (!is_list_open(s)) return;
	let to = null;
	if (is_like_dialog(s)) {
		for (let x = following(s, s); x !== null && to === null; x = following(x, s)) if (is_focusable(x)) to = x;
	} else {
		const all = options_in(s),
			at = chosen_index(s);
		if (at >= 0 && is_focusable(all[at])) to = all[at];
		for (let i = 0; i < all.length && to === null; i++) if (is_focusable(all[i])) to = all[i];
	}
	if (to !== null) focus_in_view(to);
}
const close_list = (s, focus_back) => hide_popover(s.$list, focus_back, true, false);
/** A list that the page no longer draws closes when the browser next looks at the styles. */
function settle_lists() {
	for (let i = page.top_layer.length - 1; i >= 0; i--) {
		const s = page.top_layer[i]?.$list_of;
		if (s !== undefined && is_list_open(s) && !(pops_up(s) && is_all_drawn(s))) close_list(s, false);
	}
}
/** What choosing an option does: a list of several takes it or gives it back, and one that opens for a single one closes. */
function choose_drawn(s, o) {
	if (pops_up(s) && !has_attribute(s, 'multiple')) {
		if (!o.$selected) choose_by_person(s, o);
		if (is_list_open(s)) close_list(s, true);
		return;
	}
	const now = !o.$selected;
	if (!has_attribute(s, 'multiple')) {
		const all = options_in(s);
		for (let i = 0; i < all.length; i++) all[i].$selected = false;
		s.$shows = now ? o : null;
	}
	o.$selected = now;
	o.$dirty = s.$user_chose = true;
	update_selected_content(s);
	fire(s, 'input', Event, true, false, undefined, true);
	s.$touched = true;
	fire(s, 'change', Event, true);
}
/** A press on the select itself opens and closes the list, and the focus stays where it was otherwise. */
function press_drawn(at, button) {
	if (button !== 0 || !is_html(at, 'select') || !pops_up(at) || is_disabled(at) || !is_all_drawn(at)) return false;
	$seen(RING);
	page.pointed = page.typed !== true;
	if (is_list_open(at)) close_list(at, true);
	else {
		open_list(at);
		page.hand.dismiss = at.$list;
	}
	return true;
}
/** The option under the mouse that is let go is chosen, wherever the button went down. */
function release_drawn(at, button) {
	const s = button === 0 ? (is_html(at, 'select') ? null : nearest_select(at)) : null;
	if (s === null || !is_list_open(s) || is_disabled(s)) return false;
	const o = nearest_option(at, s);
	if (o === null || !is_drawn_choice(o)) return false;
	$seen(RING);
	page.pointed = page.typed !== true;
	choose_drawn(s, o);
	return true;
}
/** Where a key goes in a list, or undefined. */
function step_in_list(s, o, name) {
	const all = options_in(s),
		way = computed(s, 'writing-mode') ?? 'horizontal-tb',
		upright = way === 'horizontal-tb',
		back = ends_with(way, '-rl') ? 'ArrowRight' : 'ArrowLeft',
		on = back === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
	let step = 0,
		from = place_of(all, o);
	if (name === 'ArrowDown' || (name === on && !upright)) step = 1;
	else if (name === 'ArrowUp' || (name === back && !upright)) step = -1;
	else if (name === 'Home') {
		step = 1;
		from = -1;
	} else if (name === 'End') {
		step = -1;
		from = all.length;
	} else if (arrow_keys[name] === true) return undefined;
	else {
		// By as many as are in view, or to the end if all are.
		if (all.length > 10) $refuse('layout');
		step = name === 'PageUp' ? 1 : -1;
		from = name === 'PageUp' ? -1 : all.length;
	}
	for (let i = from + step; i >= 0 && i < all.length; i += step) if (is_focusable(all[i])) return all[i];
	return undefined;
}
const list_keys = set_of('ArrowUp ArrowDown ArrowLeft ArrowRight Home End PageUp PageDown'),
	arrow_keys = set_of('ArrowUp ArrowDown ArrowLeft ArrowRight');
/** What a key does by itself in such a select. Gives undefined if nothing there is special, and else whether that was all. */
function key_in_drawn(e, name, plain) {
	const s = is_html(e, 'select') ? e : nearest_select(e);
	if (s === null || is_disabled(s) || name === 'Escape' || !is_all_drawn(s)) return undefined;
	const popup = pops_up(s),
		open = is_list_open(s);
	if (e === s) {
		if (name === 'Tab') return undefined;
		if (popup && !open && arrow_keys[name] === true) {
			if (!has_attribute(s, 'multiple') || page.hand.held.Alt === true) open_list(s);
			return true;
		}
		return false;
	}
	const o = nearest_option(e, s);
	if (popup && !open) return undefined;
	if (name === 'Tab') {
		if (!plain || !popup || is_like_dialog(s)) return undefined;
		close_list(s, true);
		return true;
	}
	if (o === null || !plain) return undefined;
	if (name === ' ' || name === 'Enter') {
		if (page.hand.held.Shift === true && popup) return false;
		choose_drawn(s, o);
		return true;
	}
	if (list_keys[name] !== true || is_text_field(e)) return undefined;
	if (page.hand.held.Shift === true) return true;
	const to = step_in_list(s, o, name);
	if (to !== undefined) focus_in_view(to);
	return true;
}
/** What a typed character does, after the page was told. Gives false if it is not for a select. */
function type_in_drawn(e, name) {
	const s = is_html(e, 'select') ? e : nearest_select(e);
	if (s === null || is_disabled(s) || !is_all_drawn(s)) return false;
	const popup = pops_up(s),
		open = is_list_open(s);
	if (popup && !open) {
		if (e !== s) return false;
		if (name === 'Enter' || (name === ' ' && !is_seeking(s))) open_list(s);
		else if (!has_attribute(s, 'multiple')) {
			const o = sought_option(s, name, could_be_chosen);
			if (o !== undefined) choose_by_person(s, o);
		}
		return true;
	}
	if (name === 'Enter' || name === ' ') {
		if (e !== s && nearest_option(e, s) === null) return false;
		focus_element(s);
		return true;
	}
	const o = sought_option(s, name, is_focusable);
	if (o !== undefined) focus_in_view(o);
	return true;
}
/** The one place in a list box that Tab stops at. */
function stop_in_box(s) {
	const all = options_in(s);
	let first = null,
		chosen = null;
	for (let i = 0; i < all.length; i++) {
		if (!is_focusable(all[i])) continue;
		if (page.focused === all[i]) return all[i];
		first ??= all[i];
		if (all[i].$selected) chosen ??= all[i];
	}
	return chosen ?? first;
}

/** Half of the color around it, for what is off. */
const half_color = 'color-mix(in oklab, currentcolor 50%, transparent)';
const shade_by = (n) => `color-mix(in oklab, currentcolor ${n}%, transparent)`;
/** Whether the mouse is on an element, given what it is on. What is above the page ends the way up. */
const is_on_way = (from, e) => {
	for (let x = from; x !== null; x = shown_parent(x)) if (x === e) return true;
	return false;
};
/** The height of a line, if the page gives one. */
function line_of(e) {
	const d = dimension(computed(e, 'line-height') ?? '');
	return d !== undefined && d.unit === 'px' ? d.n : $refuse('layout');
}
/** What the browser's sheet says about what is in a select that the page draws, or undefined if it is as elsewhere. */
function drawn_value(e, name) {
	if (name === 'appearance') return undefined;
	const tag = e.$local;
	if (tag === 'button') return !is_select_button(e) ? undefined : name === 'display' ? 'contents' : 'unset';
	const s = tag === 'select' ? e : nearest_select(e);
	if (s === null) return undefined;
	const popup = pops_up(s),
		several = popup && has_attribute(s, 'multiple');
	if (tag === 'hr') {
		if (popup) return name === 'margin-left' || name === 'margin-right' ? 'auto' : undefined;
		return !is_page_drawn(s) && starts_with(name, 'border-') ? 'unset' : undefined;
	}
	if (!is_page_drawn(s)) {
		if (tag === 'legend' && several && starts_with(name, 'padding-')) return ends_with(name, 't') ? '0.5em' : undefined;
		if (tag !== 'option') return undefined;
		if (popup && (name === 'column-gap' || name === 'row-gap')) return '0.5em';
		if (!popup && e.$selected && (name === 'color' || name === 'background-color')) return chosen_shade(e, s, name);
		if (!popup && name === 'padding-left' && is_html(parent_element(e), 'optgroup')) return '1.5em';
		if (!several) return undefined;
	}
	if (
		name === 'background-color' &&
		(tag === 'option' || (tag === 'select' && popup && !has_attribute(s, 'multiple'))) &&
		!is_disabled(e)
	) {
		$seen(MOUSE);
		if (is_on_way(page.pressed, e) && is_on_way(page.hovered, e)) return shade_by(20);
		if (is_on_way(page.hovered, e)) return shade_by(10);
	}
	switch (tag) {
		case 'select':
			if (several) return undefined;
			if (name === 'min-width') return 'calc-size(auto, max(size, 24px))';
			if (name === 'min-height') return `calc-size(auto, max(size, 24px, ${plain_number(line_of(e))}px))`;
			return of_sheet(name, is_disabled(e) ? '#drawn_off' : '', popup ? '#drawn_line' : '#drawn_box', '#drawn') ?? 'unset';
		case 'optgroup':
			return name === 'color' && is_disabled(e) ? half_color : undefined;
		case 'option':
			if (name === 'min-width') return '24px';
			if (several && name === 'padding-left' && is_html(parent_element(e), 'optgroup')) return '1em';
			if (name === 'min-height') return `${plain_number($max(24, line_of(e)))}px`;
			return of_sheet(name, is_disabled(e) ? '#drawn_off' : '', '#drawn_option') ?? 'unset';
		case 'legend':
			if (name === 'min-height') return `${plain_number(line_of(e))}px`;
			return name === 'padding-left' || name === 'padding-right' ? '0.5em' : undefined;
		case 'selectedcontent':
			return name === 'display' && popup && !several ? 'block' : undefined;
	}
	return undefined;
}
/** What marks a chosen option in a list box of the system. */
function chosen_shade(o, s, name) {
	const off = is_disabled(o) || is_disabled(s);
	if (page.focused === s && page.has_focus)
		return name === 'color' ? 'rgb(255, 255, 255)' : off ? 'rgb(200, 200, 200)' : 'rgb(25, 103, 210)';
	return name !== 'color' ? 'rgb(206, 206, 206)' : off ? undefined : 'rgb(16, 16, 16)';
}
const has_drawn_style = set_of('select button optgroup option legend selectedcontent hr');
/** The browser's sheet for the list and the marks of a select. */
function picker_style(e, name, pseudo) {
	if (is_html(e, 'option')) {
		if (pseudo !== '::checkmark') return undefined;
		const s = select_of(e),
			drawn = s !== null && is_page_drawn(s);
		if (name === 'content') {
			if (drawn && pops_up(s) && has_attribute(s, 'multiple')) $refuse('the marks of a list for several options');
			return '"✓" / ""';
		}
		if (!drawn) return undefined;
		if (name === 'visibility' && pops_up(s) && has_attribute(s, 'multiple')) return undefined;
		return name === 'display' ? 'block' : name === 'visibility' && !e.$selected ? 'hidden' : undefined;
	}
	if (!is_html(e, 'select')) return undefined;
	const popup = pops_up(e),
		drawn = is_page_drawn(e) && !(popup && has_attribute(e, 'multiple'));
	if (pseudo === '::picker-icon') {
		if (name === 'content') return popup && drawn ? 'counter(fake-counter-name, disclosure-open)' : 'none';
		return name !== 'display' ? undefined : !popup ? 'none' : drawn ? 'block' : undefined;
	}
	if (!popup) return undefined;
	if (name === 'display') return is_list_open(e) ? 'block' : 'none';
	if (name === 'min-height' && drawn) return `${plain_number(line_of(e))}px`;
	return of_sheet(name, drawn ? '' : '#picker_plain', '#picker');
}
