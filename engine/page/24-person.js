// What a person does at the page, and what the browser makes of it. The order of events is Chrome's, which was watched
// while its own mouse and keyboard were moved.
//
// There is no layout, so a person points at an element and not at a place. They press in the middle of what fills it, and
// where that is text, behind the text. A key that would only scroll does nothing: scrolling is a step of its own.

page.hand = {
	__proto__: null,
	over: null,
	under: null,
	down: null,
	buttons: 0,
	x: undefined,
	y: undefined,
	quiet: false,
	last: null,
	place: null,
	press: null,
	/** While the page hears of a press: what it is on. */
	pressing: null,
	anchor: null,
	stretches: false,
	count: 0,
	dismiss: null,
	held: { __proto__: null },
	/** How sure it is that the mouse can no longer be on `over`: see how_gone(). */
	gone: 0,
	/** Whether the browser looks at the next frame for sure. */
	sure: false,
	/** Whether this task is a press or a release. */
	pressed: false,
	space: null,
	by: null,
	finger: null,
	pen: null,
	// These are here from the start, so that a hand that has nothing in it is always the same.
	around: undefined,
	// Whether what the mouse was on has left the page, so that it is on what was around that, and nobody was told yet.
	lost: false,
	// Whether the browser still has to look at what is under the mouse now.
	looks: false,
	// Where that was, for whoever tells what is there now.
	was: null,
	behind: false,
	dismiss_dialog: undefined,
	choosing: undefined,
	shown_press: undefined
};
/** A mouse, a pen or a finger. `next` is what asked to have it to itself, and `now` what was told that it has. */
const new_pointer = (id, type, primary) => ({
	__proto__: null,
	id,
	type,
	primary,
	next: null,
	now: null,
	over: null,
	around: null,
	lost: false,
	button: -1
});
page.pointers = { __proto__: null, 1: new_pointer(1, 'mouse', true) };
page.next_pointer = 2;
/** The element that the mouse is on at a place where nothing that is in it is. */
page.hand.aside = null;
page.hand.by = page.pointers[1];
page.acted_at = undefined;
/** Some things may be done only once after a person did something. */
const use_up_act = () => {
	page.acted_at = undefined;
};
const acted = () => {
	page.acted_at = $now();
	page.was_active = page.may_ask = true;
	if (page.closing.grows) {
		page.closing.allowed++;
		page.closing.grows = false;
	}
};
$accessor(
	page,
	'person_acts',
	() => {
		$seen(PRESS);
		if (page.acted_at === undefined) return false;
		$seen(CLOCK);
		return $now() - page.acted_at < 5000;
	},
	undefined
);

const parent_shown = (x) => {
	const p = flat_parent(x);
	return p !== null && p.$node === 1 ? p : null;
};
const has_content = (e) => {
	if (e.$node === 3) return strip(e.$data) !== '';
	if (e.$node !== 1) return false;
	if (e.$ns === SVG || is_control(e) || takes_room[e.$local] === true) return true;
	for (let c = (e.$shadow ?? e).$first; c !== null; c = c.$after) if (has_content(c)) return true;
	return false;
};
const takes_room = set_of('img svg canvas video audio iframe object embed progress meter hr');
/** The map that a picture names, or null. */
function map_of(img) {
	const v = get_attribute(img, 'usemap') ?? '',
		at = $indexOf(v, '#', 0),
		name = $sub(v, at + 1, v.length),
		root = root_of(img);
	if (at < 0 || name === '') return null;
	for (let x = root; x !== null; x = following(x, root))
		if (is_html(x, 'map') && (get_attribute(x, 'name') === name || get_attribute(x, 'id') === name)) return x;
	return null;
}
/** The first area of a picture's map that the mouse is in, or null. */
function area_hit(img) {
	const map = map_of(img);
	if (map === null) return null;
	const place = page.hand.place;
	let size;
	for (let a = map.$first; a !== null; a = following(a, map)) {
		if (!is_html(a, 'area')) continue;
		const shape = ascii_lower(get_attribute(a, 'shape') ?? '');
		if (shape === 'default') return a;
		if (place === null || place.origin !== img || place.x !== undefined) $refuse('layout');
		size ??= size_in_page(img);
		const c = [],
			parts = split(get_attribute(a, 'coords') ?? '', ','),
			x = $trunc(size[0] / 2) + place.dx,
			y = $trunc(size[1] / 2) + place.dy;
		for (let i = 0; i < parts.length; i++) {
			const more = words(parts[i]);
			for (let k = 0; k < more.length; k++) $push(c, dimension(more[k])?.n ?? 0);
		}
		if (shape === 'circle' || shape === 'circ') {
			if (c.length >= 3 && c[2] > 0 && (x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1]) <= c[2] * c[2]) return a;
		} else if (shape === 'poly' || shape === 'polygon') {
			let inside = false;
			const n = $trunc(c.length / 2);
			for (let i = 0, j = n - 1; i < n; j = i++)
				if (
					c[2 * i + 1] > y !== c[2 * j + 1] > y &&
					x < ((c[2 * j] - c[2 * i]) * (y - c[2 * i + 1])) / (c[2 * j + 1] - c[2 * i + 1]) + c[2 * i]
				)
					inside = !inside;
			if (n >= 3 && inside) return a;
		} else if (c.length >= 4 && x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]) return a;
	}
	return null;
}
const styled_as = (e, name, v) => (computed(e, name) ?? v) === v;
const small_inline = set_of('inline inline-block');
/** Whether the only content of an element is a short line at its side that does not reach its middle. */
function stays_beside(e, inner) {
	const d = computed(e, 'display');
	if (page.old !== undefined || (small_inline[computed(inner, 'display')] !== true && d !== 'flex')) return false;
	if (is_html(inner, 'textarea') || (takes_room[inner.$local] === true && !is_control(inner)) || inner.$ns === SVG) return false;
	if (page.layout !== undefined || text_in(inner).length > 30) return false;
	for (let x = inner.$first; x !== null; x = following(x, inner))
		if (x.$node === 1 && (takes_room[x.$local] === true || x.$ns === SVG || small_inline[computed(x, 'display')] !== true))
			return false;
	const side = computed(e, d === 'flex' ? 'justify-content' : 'text-align') ?? 'normal';
	if (d !== 'block' && d !== 'list-item' && d !== 'flex') return false;
	if (side !== 'start' && side !== 'left' && side !== 'normal' && side !== 'flex-start') return false;
	if (!styled_as(inner, 'position', 'static') || !styled_as(inner, 'width', 'auto')) return false;
	return holds_a_line(e, text_in(inner).length);
}
const plain_lines = {
	__proto__: null,
	'letter-spacing': 'normal',
	'word-spacing': 'normal',
	'text-indent': '0px',
	'column-count': 'auto',
	'column-width': 'auto',
	'writing-mode': 'horizontal-tb',
	zoom: '1',
	float: 'none',
	'max-width': 'none'
};
const beside_lines = ['margin-left', 'margin-right', 'padding-left', 'padding-right', 'border-left-width', 'border-right-width'];
/** How much of a line the sides of an element take, or Infinity if something about it makes lines hard to tell. */
function taken_by(e) {
	for (const name in plain_lines) {
		const v = computed(e, name) ?? plain_lines[name];
		if (v !== plain_lines[name] && !(name === 'zoom' && v === 'normal') && !(name !== 'zoom' && v === '0px')) return Infinity;
	}
	if (pseudo_shown(e, '::before') || pseudo_shown(e, '::after')) return Infinity;
	let sum = 0;
	for (let i = 0; i < beside_lines.length; i++) {
		const v = computed(e, beside_lines[i]) ?? '0px';
		if (v === 'auto' || v === '0') continue;
		if (!ends_with(v, 'px')) return Infinity;
		sum += $max($toNumber($sub(v, 0, v.length - 2)), 0);
	}
	return sum;
}
const letter_size = (e) => {
	const v = computed(e, 'font-size') ?? '16px';
	return $toNumber($sub(v, 0, v.length - 2));
};
/** Whether a few letters surely fit in one line of an element, with room to spare. */
function holds_a_line(e, letters) {
	let size = letter_size(e),
		taken = 0,
		room = least_room('width', 800);
	if ($indexOf(text_in(e), '\t', 0) >= 0) return false;
	for (let x = e.$first; x !== null; x = following(x, e))
		if (x.$node === 1) {
			size = $max(size, letter_size(x));
			taken += taken_by(x);
		}
	for (let x = e; x !== null; x = parent_shown(x)) {
		const shown = computed(x, 'display'),
			width = computed(x, 'width') ?? 'auto';
		if (
			(shown !== 'block' && shown !== 'list-item' && !(x === e && shown === 'flex')) ||
			!(styled_as(x, 'position', 'static') || styled_as(x, 'position', 'relative')) ||
			is_control(x) ||
			x.$ns !== HTML
		)
			return false;
		taken += taken_by(x);
		if (ends_with(width, 'px')) {
			// What is inside of a width that is given does not depend on what is around it.
			room = $toNumber($sub(width, 0, width.length - 2));
			break;
		}
		if (width !== 'auto') return false;
	}
	if (room - taken <= (40 + 20 * letters) * $max(size / 16, 1)) return false;
	for (let x = root_element(page.document); x !== null && x !== e; x = following(x, page.document))
		if (x.$node === 1 && !styled_as(x, 'float', 'none')) return false;
	return true;
}
/** The element that is all that there is in another one, or null. */
function only_inner(e) {
	let inner = null;
	for (let c = (e.$shadow ?? e).$first; c !== null; c = c.$after)
		if (has_content(c) && !(c.$node === 1 && !is_shown(c))) {
			if (inner !== null || c.$node !== 1) return null;
			inner = c;
		}
	return inner;
}
/** The element that gets what is done in the middle of `e`: the one that fills it, if only one does. */
const element_hit = (e) => with_known_rules(() => find_hit(e));
function find_hit(e) {
	page.hand.behind = false;
	if (!is_connected(e) || !is_shown(e)) return root_element(page.document);
	while (page.hand.aside !== e) {
		if (is_html(e, 'input') || is_html(e, 'select') || is_html(e, 'textarea') || takes_room[e.$local] === true) break;
		const inner = only_inner(e);
		if (inner === null || stays_beside(e, inner)) break;
		e = inner;
	}
	// What is in fullscreen covers all that is not above it.
	const top = page.fullscreen;
	if (top !== null && top !== root_element(page.document)) {
		const from = place_of(page.top_layer, top);
		let x = e;
		while (x !== null && place_of(page.top_layer, x) < from) x = parent_shown(x);
		if (x === null) e = top;
	}
	for (let x = e; x !== null; x = parent_shown(x))
		if (!is_inert(x) && shown_now(x, 'pointer-events') !== 'none') return (is_html(x, 'img') ? area_hit(x) : null) ?? x;
	for (let i = page.top_layer.length - 1; i >= 0; i--)
		if (page.top_layer[i].$modal === true) {
			// What is hit there is what the dialog puts before the rest of the page.
			page.hand.behind = true;
			return page.top_layer[i];
		}
	return root_element(page.document);
}
const chain_of = (e) => {
	const out = [];
	for (let x = e; x !== null; x = parent_shown(x)) $push(out, x);
	return out;
};

const with_keys = (init) => {
	const h = page.hand.held;
	init.shiftKey = h.Shift === true;
	init.ctrlKey = h.Control === true;
	init.altKey = h.Alt === true;
	init.metaKey = h.Meta === true;
	init.view = page.window;
	return init;
};
/** Sends an event of the mouse. Its place is only known if it was given, or if the layout is. */
function mouse_event(target, type, pointer, init, bubbles = true) {
	const hand = page.hand,
		{ by } = hand,
		box = hand.x === undefined && hand.over !== null ? page.layout?.box?.(hand.over) : undefined;
	init = with_keys(init);
	init.buttons = hand.buttons;
	init.clientX = init.screenX = hand.x ?? (box === undefined ? UNPLACED : box.x + box.width / 2);
	init.clientY = init.screenY = hand.y ?? (box === undefined ? UNPLACED : box.y + box.height / 2);
	if (pointer) {
		init.pointerId = by.id;
		init.pointerType = by.type;
		init.isPrimary = by.primary && type !== 'click' && type !== 'auxclick' && type !== 'contextmenu';
		// How hard a pen presses nobody knows.
		init.pressure = !init.isPrimary || hand.buttons === 0 ? 0 : by.type === 'mouse' ? 0.5 : UNPLACED;
	}
	const stops = type === 'mousedown' || type === 'mouseup' || type === 'click' || type === 'dblclick';
	const near = type === 'pointerenter' || type === 'pointerleave' || type === 'mouseenter' || type === 'mouseleave';
	return fire(target, type, pointer ? PointerEvent : MouseEvent, bubbles, !near, init, !near, stops);
}
const last_over = (x) => (x.over !== null && is_connected(x.over) && !x.lost ? x.over : x.over === null ? null : x.around);
const around_of = (to) => (to === null || is_html(to, 'area') ? null : parent_shown(to));
/** Everything around an element, up to the document. */
const chain_to_top = (e) => {
	const out = e === null ? [] : chain_of(e);
	if (e !== null && page.old === undefined) $push(out, page.document);
	return out;
};
/**
 * Sends the events for going from one element to another. `send` makes one of them. What the mouse was on may be lost. Then it is
 * on what was around that without an event, so this one hears that it is there, and not that the mouse goes out.
 */
function cross(from, to, name, send, lost) {
	const left = chain_to_top(from),
		entered = chain_to_top(to);
	if (from !== null) {
		if (!lost) send(from, `${name}out`, to, true);
		for (let k = 0; k < left.length; k++) if (!has(entered, left[k])) send(left[k], `${name}leave`, to, false);
	}
	if (to !== null) {
		send(to, `${name}over`, from, true);
		for (let k = entered.length - 1; k >= 0; k--) if (!has(left, entered[k])) send(entered[k], `${name}enter`, from, false);
	}
}
function pointer_over(p, to, send) {
	const from = last_over(p),
		{ lost } = p;
	if (from === to && !lost) return;
	p.over = to;
	p.around = around_of(to);
	p.lost = false;
	cross(from, to, 'pointer', send, lost);
}
function mouse_over(to) {
	const hand = page.hand,
		from = last_over(hand),
		{ lost } = hand;
	page.hover_lost = false;
	page.hovered = to;
	if (from === to && !lost) return;
	hand.over = to;
	hand.around = around_of(to);
	hand.lost = false;
	if (page.interests !== null) {
		interest_leaves(from);
		interest_enters(to, false);
	}
	cross(from, to, 'mouse', send_crossing, lost);
}
const send_crossing = (target, type, relatedTarget, bubbles) =>
	mouse_event(target, type, false, { __proto__: null, button: 0, relatedTarget }, bubbles);
const send_pointer_crossing = (target, type, relatedTarget, bubbles) =>
	mouse_event(target, type, true, { __proto__: null, button: page.hand.by.button, relatedTarget }, bubbles);
/** An element that has a pointer to itself no longer has it, if it gave it up. */
function end_capture(p, send) {
	const was = p.now;
	if (was === null || was === p.next) return;
	p.now = null;
	send(is_connected(was) ? was : page.document, 'lostpointercapture', null, true);
}
/** The pointer goes to the element that asked for it, or to the one under it. Gives the element that it is at then. */
function settle_pointer(p, under, send) {
	end_capture(p, send);
	if (p.next !== null && !is_connected(p.next)) p.next = null;
	const to = p.next ?? under;
	pointer_over(p, to, send);
	if (p.next !== null && p.now !== p.next && is_connected(p.next)) {
		p.now = p.next;
		send(p.now, 'gotpointercapture', null, true);
	}
	return p.now ?? to;
}
/** The mouse is there, or belongs to an element of the page. */
function settle_mouse(under) {
	const p = page.hand.by;
	// The style for what is under the mouse counts before anybody is told.
	page.hovered = p.next !== null && is_connected(p.next) ? p.next : (page.pointer ?? under);
	const at = settle_pointer(p, page.pointer ?? under, send_pointer_crossing);
	// It went away as it heard of the pointer. Who hears of the mouse then is up to the layout.
	if (page.look !== undefined && !is_connected(at)) $refuse('layout');
	mouse_over(at);
	return at;
}
/** Whether a place so far from the middle of an element is outside of it, and so on another one that only the layout knows. */
function is_beyond(e, by, size, start, end) {
	if (by === 0) return false;
	const names = [size, `padding-${start}`, `padding-${end}`, `border-${start}-width`, `border-${end}-width`];
	let sum = 0;
	for (let i = 0; i < names.length; i++) {
		const v = computed(e, names[i]) ?? '0px',
			n = ends_with(v, 'px') ? $toNumber($sub(v, 0, v.length - 2)) : NaN;
		if (n !== n) return false;
		sum += n;
	}
	return (by < 0 ? -by : by) > sum / 2;
}
function mouse_move(e, x = undefined, y = undefined, dx = 0, dy = 0) {
	const hand = page.hand;
	hand.looks = hand.sure = false;
	hand.gone = 0;
	hand.was = null;
	hand.x = x;
	hand.y = y;
	hand.place = { __proto__: null, origin: e, x, y, dx, dy, target: null };
	if (page.drag !== null) {
		drag_to(e === null ? (hand.over ?? root_element(page.document)) : element_hit(e));
		return;
	}
	if (
		page.old === undefined &&
		e !== null &&
		(hand.buttons & 1) !== 0 &&
		is_html(hand.over, 'img') &&
		(is_beyond(e, dx, 'width', 'left', 'right') || is_beyond(e, dy, 'height', 'top', 'bottom'))
	)
		$refuse('layout');
	const under = e === null ? (hand.over ?? root_element(page.document)) : element_hit(e),
		to = page.pointer ?? hand.by.next ?? under,
		beside = dx !== 0 || dy !== 0,
		moved = beside || x !== undefined || to !== hand.over;
	hand.under = under;
	if (hand.by.type === 'pen' && hand.buttons !== 0 && page.old === undefined && pans_of(under) !== '')
		$refuse('a pen that may scroll');
	if (page.old === undefined && is_secure(page_url())) mouse_event(to, 'pointerrawupdate', true, { __proto__: null, button: -1 });
	const at = settle_mouse(under);
	mouse_event(at, 'pointermove', true, { __proto__: null, button: -1 });
	if (!hand.quiet) mouse_event(at, 'mousemove', false, { __proto__: null, button: 0 });
	if (hand.choosing !== undefined && hand.buttons !== 0) drag_choice(at);
	if (hand.stretches && moved && (hand.buttons & 1) !== 0 && e !== null) stretch_selection(under, beside || x !== undefined);
	may_start_drag(at, e === null || beside || x !== undefined);
}
/** The end of the selection goes along with the mouse while its button is down. */
function stretch_selection(at, unplaced) {
	const { anchor } = page.hand;
	if (page.old !== undefined || anchor === null || !is_connected(anchor.node)) return;
	const control = is_control(at) || takes_room[at.$local] === true,
		to = control ? edge_at(at.$parent, place_in_parent(at)) : caret_behind(at);
	if (to === null) return;
	if (computed(at, 'user-select') === 'none') {
		// It ends beside such a button, on a side that depends on the layout.
		if (page.interests !== null)
			for (let x = at; x !== null; x = parent_shown(x))
				if (is_html(x, 'button') && has_attribute(x, 'interestfor')) page.selection.$lost = true;
		return;
	}
	// Where in the text the mouse is depends on the layout.
	if (unplaced || root_of(to.node) !== root_of(anchor.node)) {
		page.selection.$lost = true;
		return;
	}
	const from = edge_at(anchor.node, anchor.at),
		back = compare_edges(from, to) > 0;
	select(page.selection, back ? range_between(to, from) : range_between(from, to), back);
}
const boundary_types = set_of('mouseover mouseout mouseenter mouseleave pointerover pointerout pointerenter pointerleave');
/** What is under the mouse goes out of the page. Something else comes there, and who listens for that would be told. */
function hover_leaves(n, parent) {
	const { hand } = page;
	if (page.look !== undefined) {
		const around = parent.$node === 1 ? parent : (parent.$host ?? root_element(page.document)),
			lose = (x) => {
				if (x.over === null || x.around === null) return;
				if (!contains_through_shadows(n, x.lost ? x.around : x.over)) return;
				x.around = around;
				x.lost = true;
			};
		// Without a listener this does not matter, unless one comes before the next frame. Then nobody knows where it was.
		if (!hand.lost && hand.over !== null) hand.was = is_crossing_heard() ? page.told_place(hand.over) : '';
		lose(hand);
		lose(hand.by);
		page.hovered = around;
		look_at_frame();
		hand.looks = true;
		// After a timer or a key it may be that no frame comes.
		if (hand.pressed) hand.sure = true;
		return;
	}
	if (hand.leaving === true) return;
	hand.leaving = true;
	at_next_frame(() => {
		hand.leaving = undefined;
		if (page.hovered !== null && is_connected(page.hovered)) return;
		const heard = (x) => {
			if (page.interests !== null && x.$node === 1 && interest_target(x) !== null && !contains_through_shadows(x, parent))
				return true;
			const list = x.$listeners;
			if (list === null || list === undefined) return false;
			for (let i = 0; i < list.length; i++) {
				const { type } = list[i];
				if (boundary_types[type] !== true) continue;
				// It is still over what was around the removed part.
				if (x === page.window || contains_through_shadows(x, parent)) continue;
				return true;
			}
			return false;
		};
		if (heard(page.window)) $refuse('layout');
		for (let x = page.document; x !== null; x = following(x, page.document)) if (heard(x)) $refuse('layout');
	});
}
/** Whether it matters to anybody which element the mouse goes to. */
function is_crossing_heard() {
	const { hand } = page;
	const heard = (x) => {
		if (page.interests !== null && x.$node === 1 && interest_target(x) !== null && !has(chain_of(hand.around ?? x), x))
			$refuse('layout');
		const list = x.$listeners;
		if (list === null || list === undefined) return false;
		for (let i = 0; i < list.length; i++) if (boundary_types[list[i].type] === true) return true;
		return false;
	};
	let any = !$unseen(MOUSE) || heard(page.window);
	for (let x = page.document; x !== null && (!any || page.interests !== null); x = following(x, page.document))
		if (heard(x)) any = true;
	return any;
}
function look_at_frame() {
	const { frame_only_checks } = page,
		alone = page.frame_set === false || page.frame_only_looks || frame_only_checks;
	if (!has(page.frame_waits, look_again)) $push(page.frame_waits, look_again);
	ask_frame();
	page.frame_only_looks = alone;
	page.frame_only_checks = frame_only_checks;
}
/**
 * How sure it is that the mouse is no longer on an element: 0 if it still can be, 1 if a browser only sees it once it looks for another
 * reason, 2 if the layout changed, 3 if nothing of the element is left.
 */
function how_gone(e) {
	if (is_html(e, 'area')) return 0;
	if (!has_box(e) || is_skipped(e)) return 3;
	if (computed(e, 'display') === 'contents') return 2;
	return shown_now(e, 'visibility') !== 'visible' || shown_now(e, 'pointer-events') === 'none' || is_inert(e) ? 1 : 0;
}
/**
 * At the end of a task: the browser also looks again if the mouse can no longer be on what it was on, and as long as it has not
 * looked, after each change of the page.
 */
function notice_hidden() {
	const { hand } = page,
		{ over, pressed } = hand,
		{ just_looks } = page;
	hand.pressed = false;
	if (over === null || page.old !== undefined) {
		hand.gone = 0;
		return;
	}
	let is_new = false;
	if (hand.lost || !is_connected(over)) hand.gone = 0;
	else {
		const gone = how_gone(over);
		if (gone === 0) {
			// It is there again.
			if (hand.gone !== 0) hand.looks = hand.sure = false;
			hand.gone = 0;
		} else if (gone > hand.gone && is_crossing_heard()) {
			if (!hand.looks) hand.was = page.told_place(over);
			hand.gone = gone;
			hand.looks = is_new = true;
			// After a press that changed the layout it always looks at the next frame. After anything else it may.
			if (gone === 3 && pressed) hand.sure = true;
		}
	}
	// Any task can change the layout, by the tree, a style sheet, or what the browser does by itself. No list of ways is complete.
	if (hand.looks && (is_new || !just_looks)) look_at_frame();
}
/** Sends what a browser sends once it sees that something else is under a mouse that did not move. */
/** `from` is where a move would go for that, so that both leave the same behind. */
function find_under(to, from = to) {
	page.hand.under = to;
	page.hand.aside = null;
	if (element_hit(from) !== to) page.hand.aside = from = to;
	page.hand.place = { __proto__: null, origin: from, x: undefined, y: undefined, dx: 0, dy: 0, target: null };
	settle_mouse(to);
}
/** What is under the mouse left the page. Which element is there now depends on the layout, so `page.look` chooses one in a search. */
function look_again(pressed = false) {
	const { hand } = page;
	if (!hand.looks) return;
	hand.looks = false;
	if (page.drag !== null) $refuse('layout');
	if (!is_crossing_heard()) {
		hand.was = null;
		return;
	}
	$seen(MOUSE);
	const stays = hand.lost || hand.gone !== 0 ? !(pressed ? hand.gone !== 2 : hand.sure) : true,
		to = page.look(hand.lost ? null : hand.over, hand.was, stays, pressed);
	if (to === null && !pressed && !hand.sure) {
		// It may look at any later frame, but none is drawn for that.
		hand.looks = true;
		if (!has(page.frame_waits, look_again)) $push(page.frame_waits, look_again);
		return;
	}
	hand.was = null;
	hand.sure = false;
	hand.gone = 0;
	if (to !== null) find_under(to.hit, to.e);
}
/** What takes no part in clicks, because it is disabled, or is in no page any more. */
const deaf = (e) => e.$node === 1 && e.$local !== 'fieldset' && (is_control(e) || is_html(e, 'option')) && is_disabled(e);
const bit_of = (button) => (button === 0 ? 1 : button === 1 ? 4 : button === 2 ? 2 : 1 << button);
function mouse_down(button) {
	const hand = page.hand;
	look_again(true);
	hand.pressed = true;
	const first = hand.buttons === 0;
	hand.buttons |= bit_of(button);
	if (hand.under !== null && is_connected(hand.under) && hand.by.now === null) settle_mouse(hand.under);
	const e = page.pointer ?? hand.by.now ?? hand.over,
		same = hand.last !== null && hand.last.target === e && hand.last.button === button && $now() - hand.last.time < 500;
	hand.count = same ? hand.count + 1 : 1;
	hand.last = { __proto__: null, target: e, button, time: $now() };
	page.pressed = e;
	const around = chain_of(e),
		there = is_there(e);
	acted();
	if (first) {
		hand.quiet = !mouse_event(e, 'pointerdown', true, { __proto__: null, button });
		hand.dismiss = popover_hit(e);
		hand.dismiss_dialog = dialog_hit(e);
	} else mouse_event(e, 'pointermove', true, { __proto__: null, button });
	// Something else is there now.
	if (
		page.old === undefined &&
		page.pointer === null &&
		hand.by.now === null &&
		!(is_in_place(around) && (is_there(e) || !there))
	)
		$refuse('layout');
	press_mouse(button);
}
/** Whether an element is still in all that was around it. */
function is_in_place(around) {
	if (!is_connected(around[0])) return false;
	const now = chain_of(around[0]);
	if (now.length !== around.length) return false;
	for (let i = 0; i < now.length; i++) if (now[i] !== around[i]) return false;
	return true;
}
/** Whether an element can be hit where it is. */
const is_there = (e) => is_connected(e) && (page.old !== undefined || is_shown(e) || is_html(e, 'area'));
/** The part of a press that the mouse events belong to. A finger that taps has it too. */
function press_mouse(button) {
	const hand = page.hand,
		at = is_connected(hand.over) ? hand.over : null;
	hand.down = at;
	hand.press = hand.anchor = null;
	hand.stretches = false;
	if (at === null) return;
	const around = chain_of(at),
		source = page.old === undefined ? drag_source(at) : null;
	let go_on = !hand.quiet;
	hand.pressing = at;
	if (go_on && !deaf(at)) go_on = mouse_event(at, 'mousedown', false, { __proto__: null, button, detail: hand.count });
	const pressed = hand.pressing;
	hand.pressing = null;
	if (go_on && button === 0 && hand.place !== null && hand.finger === null)
		hand.press = {
			__proto__: null,
			origin: hand.place.origin,
			x: hand.place.x,
			y: hand.place.y,
			dx: hand.place.dx,
			dy: hand.place.dy,
			target: at,
			around,
			source
		};
	if (go_on && pressed === at && is_connected(at)) {
		const before = page.focused,
			chosen = is_text_field(at) ? at.$select : page.selection.$range,
			pointed = page.pointed;
		if (press_drawn(at, button)) return;
		page.pointed = true;
		focus_by_click(at);
		if (page.focused !== null && has_parts(page.focused)) click_on_parts(page.focused);
		if (page.focused === before && before !== null) page.pointed = pointed;
		else if (page.focused !== null) page.typed = false;
		// A list box shows that it has the focus, however it got it.
		if (page.focused === null || (is_html(page.focused, 'select') && is_list_box(page.focused))) page.pointed = false;
		if (page.focused === null || contains_through_shadows(page.focused, at)) page.start = at;
		if (is_connected(at)) {
			// What a page selects when it hears of the focus stays selected.
			const now = is_text_field(at) ? at.$select : page.selection.$range,
				kept =
					page.old === undefined &&
					page.focused !== before &&
					now !== chosen &&
					(is_text_field(at) ? now[0] !== now[1] : now !== null && compare_edges(now.$start, now.$end) !== 0);
			if (!kept) put_caret(at, hand.finger === null ? hand.count : 1);
		}
		press_select(at, button);
	} else if (go_on && page.old === undefined) {
		// The page took it out as it heard of the press. What it was taken out of is what gets the focus.
		const before = page.focused;
		focus_by_click(pressed);
		if (page.focused === null) page.start = null;
		else if (page.focused !== before) {
			page.pointed = true;
			page.typed = false;
		}
	}
	if (button === 2) mouse_event(at, 'contextmenu', true, { __proto__: null, button });
}
/** Something leaves its place, maybe for another one. A press on it then is on what it was in, and nothing gets a click. */
function press_leaves(n, parent) {
	const hand = page.hand;
	if (page.old !== undefined) return;
	if (hand.pressing !== null && contains_through_shadows(n, hand.pressing)) hand.pressing = parent.$host ?? parent;
	if (hand.down !== null && contains_through_shadows(n, hand.down) && !is_html(hand.down, 'dialog')) hand.down = null;
}
/** What the mouse is on after the element there was hidden: what was around it, if that keeps its size and has nothing else. */
function left_there(e) {
	let x = e;
	while (x !== null && !is_shown(x)) x = parent_shown(x);
	const size = (y, name) => {
		const d = dimension(cascaded(y, name) ?? '');
		return d?.unit === 'px' ? d.n : undefined;
	};
	if (x === null) $refuse('layout');
	for (let c = x.$first; c !== null; c = c.$after) {
		if (!has_content(c)) continue;
		if (
			c.$node !== 1 ||
			is_shown(c) ||
			!styled_as(c, 'position', 'static') ||
			!styled_as(c, 'margin-top', '0px') ||
			!styled_as(c, 'margin-left', '0px') ||
			!(size(c, 'width') <= size(x, 'width') && size(c, 'height') <= size(x, 'height'))
		)
			$refuse('layout');
	}
	return x;
}
function mouse_up(button) {
	look_again(true);
	page.hand.pressed = true;
	const was = page.hand.under;
	// The style for a press hid it.
	if (
		page.old === undefined &&
		page.drag === null &&
		page.pointer === null &&
		was !== null &&
		is_connected(was) &&
		!is_there(was)
	)
		page.hand.under = left_there(was);
	page.pressed = null;
	page.hand.press = null;
	if (page.drag !== null) {
		const e = page.hand.place.origin;
		end_drag(e !== null && is_connected(e) ? element_hit(e) : root_element(page.document));
		return;
	}
	if (!is_connected(page.hand.over))
		page.hand.over = page.hovered = is_connected(page.hand.around) ? page.hand.around : root_element(page.document);
	const hand = page.hand,
		{ by, quiet } = hand,
		under = page.pointer ?? (is_connected(hand.under) ? hand.under : hand.over);
	hand.buttons &= ~bit_of(button);
	const last = hand.buttons === 0;
	by.button = 0;
	// Something else is there now.
	if (by.now === null && !is_there(under)) $refuse('layout');
	const e = settle_mouse(under);
	if (last) acted();
	mouse_event(e, last ? 'pointerup' : 'pointermove', true, { __proto__: null, button });
	if (last) hand.quiet = false;
	const held = by.now !== null && by.now === e;
	release_mouse(e, button, quiet, last, e, held);
	by.button = -1;
	if (held && last && is_connected(under)) settle_mouse(under);
	// Somebody took it out as the button was let go. It hears of the mouse at once if it was put back, or else what was around it. The
	// next frame looks again.
	const now = is_connected(hand.over) ? hand.over : hand.around;
	if (hand.lost && hand.looks && now !== null && is_connected(now)) {
		find_under(now);
		hand.looks = true;
	}
}
/** The same for letting go. `to` is where the pointer was let go. If an element had the pointer to itself, the click is there. */
function release_mouse(e, button, quiet, last, to, held) {
	const hand = page.hand,
		{ by } = hand;
	let chosen = false;
	if (!quiet && !deaf(e) && is_connected(e))
		chosen = mouse_event(e, 'mouseup', false, { __proto__: null, button, detail: hand.count }) && release_drawn(e, button);
	const off = deaf(e);
	if (last && !off) release_choice(e);
	if (last) {
		by.next = null;
		end_capture(by, send_pointer_crossing);
		if (!chosen) dismiss_lightly(to);
	}
	// The press closed the dialog that it was on.
	if (hand.down !== null && is_html(hand.down, 'dialog') && !is_there(hand.down)) {
		page.hover_lost = true;
		return;
	}
	const from = hand.down;
	hand.down = null;
	if (from === null || !is_connected(from) || !is_connected(e)) return;
	const up = chain_of(e);
	let at = held ? e : null;
	for (let x = from; x !== null && at === null; x = parent_shown(x)) if (has(up, x)) at = x;
	if (at === null || (button === 0 && deaf(at))) return;
	mouse_event(at, button === 0 ? 'click' : 'auxclick', true, { __proto__: null, button, detail: hand.count });
	if (last && off) release_choice(e);
	if (button === 0 && hand.count === 2 && is_connected(at))
		mouse_event(at, 'dblclick', false, { __proto__: null, button, detail: 2 });
}
/** The open popover that was pressed: around the element, or opened by a button around it. */
function popover_hit(e) {
	for (let x = e; x !== null; x = parent_shown(x)) {
		if (closes_itself(x)) return x;
		if (x.$list !== undefined && closes_itself(x.$list)) return x.$list;
		let p = null;
		if (is_html(x, 'button') || (is_html(x, 'input') && opens_popovers[input_type(x)] === true))
			p = has_attribute(x, 'popovertarget') ? x.popoverTargetElement : is_html(x, 'button') ? x.commandForElement : null;
		if (page.interests !== null && (p === null || popover_kind(p) === null)) p = interest_target(x);
		if (p !== null && closes_itself(p)) return p;
	}
	return null;
}
function dialog_hit(e) {
	if (page.hand.behind && e.$modal === true) return null;
	for (let x = e; x !== null; x = parent_shown(x)) if (is_html(x, 'dialog') && has_attribute(x, 'open')) return x;
	return null;
}
/** A press outside of a popover closes it, if it also ended there. */
function dismiss_lightly(e) {
	const hand = page.hand,
		inside = popover_hit(e);
	if (inside === hand.dismiss) keep_popovers(inside);
	const top = page.dialogs.length > 0 ? page.dialogs[page.dialogs.length - 1] : null,
		in_dialog = dialog_hit(e);
	if (top !== null && in_dialog !== top && in_dialog === hand.dismiss_dialog && closed_by(top) === 'any')
		request_close(top, undefined);
}
/** Where the caret is after a press. */
function put_caret(e, count) {
	if (is_text_field(e)) {
		const n = field_text(e).length;
		if (count === 1) move_caret(e, n, n);
		else {
			const v = field_text(e);
			let from = n;
			if (count >= 3) from = 0;
			else {
				while (from > 0 && is_word($charCode(v, from - 1))) from--;
			}
			move_caret(e, from, n);
		}
		return;
	}
	if (is_control(e) || (computed(e, 'user-select') === 'none' && !(page.old === undefined && is_editable(e)))) return;
	if (drag_source(e) !== null) return;
	for (let x = e; x !== null; x = parent_shown(x))
		if (is_html(x, 'button') || is_html(x, 'select') || is_html(x, 'summary')) return;
	let at = caret_behind(e);
	if (at === null || count > 1) return;
	// The middle of a single letter belongs to its left half.
	if (
		page.old === undefined &&
		is_editable(e) &&
		computed(e, 'display') === 'inline' &&
		at.at === 1 &&
		strip(text_in(e)).length === 1
	)
		at = caret_place(letters_of(block_around(e), e), edge_at(at.node, 0));
	if (!fire(at.node.$node === 3 ? at.node.$parent : at.node, 'selectstart', Event, true, true)) return;
	select(page.selection, range_between(at, edge_at(at.node, at.at)));
	page.hand.anchor = at;
}
/** The place behind the last text in an element, or null. */
function caret_behind(e) {
	let last = null;
	for (let x = following(e, e); x !== null; x = following(x, e)) if (x.$node === 3 && strip(x.$data) !== '') last = x;
	if (last === null) return null;
	let n = last.$data.length;
	while (n > 0 && is_space($charCode(last.$data, n - 1))) n--;
	return edge_at(last, n);
}
const is_word = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || c === 95 || (c >= 97 && c <= 122) || c > 127;

// Text fields

const typed_types = set_of('text search url tel email password number');
const is_text_field = (e) =>
	e.$node === 1 && (is_html(e, 'textarea') || (is_html(e, 'input') && typed_types[input_type(e)] === true));
/** What a person sees in the field. The value may differ, as with `1e` in a field for numbers. */
const field_text = (e) => (e.$local === 'textarea' ? area_value(e) : (e.$shown ?? e.$value));
/** Chrome never says `none` for what a person did. */
const usual_way = () => (page.old === undefined ? 'forward' : 'none');
function move_caret(e, from, to, way = usual_way()) {
	const old = e.$select;
	if (old[0] === from && old[1] === to) return;
	e.$select = [from, to, way];
	if (from !== to && !$unseen(SELECTION)) start_timer(() => fire(e, 'select', Event, true), 0, [], false);
	field_moved(e);
}
/** Tells a field once that its selection has moved. */
function field_moved(e) {
	if (page.old === undefined && root_of(e).$mode !== undefined) {
		tell_selection();
		return;
	}
	if (e.$telling === true || $unseen(SELECTION)) return;
	e.$telling = true;
	start_timer(
		() => {
			e.$telling = undefined;
			fire(e, 'selectionchange', Event, true);
		},
		0,
		[],
		false
	);
}
const input_event = (e, type, kind, data, cancelable, range = undefined, transfer = null) =>
	fire(
		e,
		type,
		InputEvent,
		true,
		cancelable,
		{
			__proto__: null,
			inputType: kind,
			data,
			dataTransfer: transfer,
			targetRanges: range === undefined ? [] : [range],
			view: page.window
		},
		true
	);
/** Notes what was there before a person changed it, for the `change` event later. */
const note_value = (e) => {
	e.$held ??= e.$local === 'textarea' ? area_value(e) : e.$value;
};
function commit_typing(e) {
	if (e.$parts !== undefined && has_parts(e)) leave_part(e, parts_in(e));
	const held = e.$held;
	e.$held = undefined;
	if (held === undefined) return;
	e.$touched = true;
	if (held !== text_of_control(e)) fire(e, 'change', Event, true);
}
function set_typed(e, s, caret) {
	note_value(e);
	e.$dirty = e.$typed = e.$walked = true;
	if (e.$local === 'textarea') e.$raw = s;
	else {
		const t = input_type(e);
		e.$value = t === 'number' ? typed_number(s) : clean_value(e, t, s);
		e.$shown = e.$value === s ? undefined : s;
		e.$bad_text = t === 'number' && e.$value === '' && s !== '' ? true : undefined;
	}
	e.$select = [caret, caret, usual_way()];
	field_moved(e);
}
/** The number in what a person typed. A sign before it and a point after it may stand alone. */
function typed_number(s) {
	if (starts_with(s, '+') && !starts_with(s, '+-')) s = $sub(s, 1, s.length);
	if (ends_with(s, '.')) s = $sub(s, 0, s.length - 1);
	const at = $indexOf(ascii_lower(s), '.e', 0);
	return valid_number(at > 0 ? $sub(s, 0, at) + $sub(s, at + 1, s.length) : s) ? s : '';
}
const is_sign = (c) => c === 43 || c === 45;
/** What a field for numbers takes of a text between what is left and right of it: one point, one exponent, signs in place. */
function numeric_part(left, add, right) {
	const next_sign = right !== '' && is_sign($charCode(right, 0)),
		low_right = ascii_lower(right),
		e_right = $indexOf(low_right, 'e', 0) >= 0,
		point_right = $indexOf(right, '.', 0) >= 0;
	let stray = false,
		out = '';
	for (let i = 0; i < right.length; i++)
		if (is_sign($charCode(right, i)) && (i === 0 || $charCode(low_right, i - 1) !== 101)) stray = true;
	for (let i = 0; i < add.length; i++) {
		const c = $charCode(add, i),
			low = ascii_lower(left),
			e_left = $indexOf(low, 'e', 0) >= 0,
			after_e = ends_with(low, 'e');
		let fits;
		if (c >= 48 && c <= 57) fits = !(next_sign && (left === '' || after_e));
		else if (c === 46) fits = !e_left && !stray && !point_right && $indexOf(left, '.', 0) < 0;
		else if (c === 69 || c === 101) fits = !e_left && !e_right && !point_right;
		else if (is_sign(c)) fits = !next_sign && (e_left ? after_e : !e_right || (left === '' && c === 45));
		else fits = false;
		if (!fits) continue;
		left += $char(c);
		out += $char(c);
	}
	return out;
}
const not_editable = (e) => is_disabled(e) || has_attribute(e, 'readonly');
/** Puts text in the place of the selected text, as typing does. */
function type_text(e, s, kind = 'insertText', by_program = false) {
	if (not_editable(e)) return;
	const area = e.$local === 'textarea';
	const pastes = kind === 'insertFromPaste';
	if (!by_program && !input_event(e, 'beforeinput', kind, pastes || kind === 'insertText' ? s : null, true)) return;
	if (kind === 'insertLineBreak' && !area) {
		commit_typing(e);
		if (is_connected(e)) submit_from(e);
		return;
	}
	if (!by_program && !fire(e, 'textInput', TextEvent, true, true, { __proto__: null, data: s, view: page.window }, true)) return;
	const old = field_text(e),
		from = e.$select[0],
		to = e.$select[1],
		left = old.length - (to - from);
	let add = area ? normal_lines(s) : pastes ? in_one_line(s) : without_breaks(s);
	const number = !area && input_type(e) === 'number';
	if (number) add = numeric_part($sub(old, 0, from), add, $sub(old, to, old.length));
	const most = parse_integer(get_attribute(e, 'maxlength') ?? '');
	if (!number && most !== undefined && most >= 0 && left + add.length > most) add = $sub(add, 0, $max(most - left, 0));
	if (add === '' && from === to) return;
	note_field(e, pastes ? 'alone' : 'insert', false, () =>
		set_typed(e, $sub(old, 0, from) + add + $sub(old, to, old.length), from + add.length)
	);
	input_event(e, 'input', kind, pastes ? add : kind === 'insertText' ? s : null, false);
}
function erase(e, forward, by_program = false, as = undefined, by_word = false) {
	if (not_editable(e)) return;
	if (e.$select[0] !== e.$select[1]) by_word = false;
	const unit = by_word ? 'Word' : 'Content',
		kind = as ?? (forward ? `delete${unit}Forward` : `delete${unit}Backward`);
	if (!by_program && !input_event(e, 'beforeinput', kind, null, true)) return;
	const s = field_text(e);
	let from = e.$select[0],
		to = e.$select[1];
	if (from === to) {
		if (forward) to = by_word ? word_edge(s, to, true) : next_place(s, to);
		else from = by_word ? word_edge(s, from, false, true) : place_before(s, from);
	}
	if (from === to) return;
	const how = as !== undefined ? 'alone' : by_word ? 'word' : forward ? 'forward' : 'back',
		goes_on = note_field(e, how, forward, () => set_typed(e, $sub(s, 0, from) + $sub(s, to, s.length), from));
	input_event(e, 'input', goes_on ? word_kind(forward) : kind, null, false);
}
const next_place = (s, i) =>
	i >= s.length ? s.length : i + ($charCode(s, i) >> 10 === 54 && i + 1 < s.length && $charCode(s, i + 1) >> 10 === 55 ? 2 : 1);
const place_before = (s, i) =>
	i <= 0 ? 0 : i - ($charCode(s, i - 1) >> 10 === 55 && i > 1 && $charCode(s, i - 2) >> 10 === 54 ? 2 : 1);
/** Enter in a field: its form is sent, by its button if it has one. */
function submit_from(e) {
	const f = form_of(e);
	if (f === null) return;
	const all = controls_of(f);
	let fields = 0;
	for (let i = 0; i < all.length; i++) {
		if (is_submitter(all[i])) {
			if (!is_disabled(all[i])) fire_click(all[i], true, undefined);
			return;
		}
		if (is_html(all[i], 'input') && blocks_sending[input_type(all[i])] === true) fields++;
	}
	if (fields <= 1) send_form(f, null, false);
}
const blocks_sending = set_of('text search url tel email password date month week time datetime-local number');
function step_by_key(e, up, count) {
	const t = input_type(e),
		old = e.$value;
	if (is_disabled(e) || (t === 'number' && has_attribute(e, 'readonly'))) return;
	const probe = clone_node(e, e.$document, false);
	probe.$value = old;
	try {
		step_input(probe, count, !up);
	} catch {
		return;
	}
	const now = probe.$value;
	if (t === 'number' && !input_event(e, 'beforeinput', 'insertText', now === '' ? null : now, true)) return;
	if (now === old) return;
	e.$dirty = e.$typed = true;
	set_value(e, now);
	fire(e, 'input', Event, true, false, undefined, true);
	e.$touched = true;
	fire(e, 'change', Event, true);
}
function set_range(e, n) {
	const s = clean_value(e, 'range', number_text(n));
	if (s === e.$value) return;
	e.$dirty = true;
	set_value(e, s);
	fire(e, 'input', Event, true, false, undefined, true);
	e.$touched = true;
	fire(e, 'change', Event, true);
}

// Lists of options

const can_be_chosen = (o) => !is_disabled(o) && is_shown(o);
function choose_by_person(s, o) {
	o.$dirty = true;
	if (chosen_index(s) >= 0 && options_in(s)[chosen_index(s)] === o && !has_attribute(s, 'multiple')) return;
	const all = options_in(s);
	for (let i = 0; i < all.length; i++) all[i].$selected = all[i] === o;
	for (let i = 0; i < all.length; i++) all[i].$dirty = true;
	s.$user_chose = true;
	s.$shows = o;
	update_selected_content(s);
	fire(s, 'input', Event, true, false, undefined, true);
	s.$touched = true;
	fire(s, 'change', Event, true);
}
/** What pressing the mouse on a select or in it does. One that shows a single option opens its list or closes it. */
function press_select(at, button) {
	const s = is_html(at, 'select') ? at : nearest_select(at);
	if (s === null || is_disabled(s) || button !== 0 || (is_all_drawn(s) && s !== at)) return;
	const o = nearest_option(at, s);
	if (!is_list_box(s)) {
		if (s === at) s.$picker = s.$picker === true ? undefined : true;
	} else if (o === null) {
		if (s === at && options_in(s).length > 0) $refuse('layout');
	} else if (can_be_chosen(o)) {
		page.pointed = false;
		press_choice(s, o);
	}
}
/** What is chosen in a list box, before a person changes it. */
const chosen_in = (s) => {
	const all = options_in(s),
		out = [];
	for (let i = 0; i < all.length; i++) if (all[i].$selected) $push(out, all[i]);
	return out;
};
/** Choosing goes from this option on. What is chosen outside of the range that follows can stay as it is now. */
function anchor_choice(s, o) {
	s.$goes_from = o;
	s.$stays = chosen_in(s);
}
/** Chooses the options from the first one to the last one that the person went to, or takes them all back. */
function choose_range(s, alone) {
	const all = options_in(s),
		a = place_of(all, s.$goes_from),
		b = place_of(all, s.$goes_to);
	for (let i = 0; i < all.length; i++) {
		if (!can_be_chosen(all[i])) continue;
		all[i].$dirty = true;
		all[i].$selected = i >= $min(a, b) && i <= $max(a, b) ? s.$takes_back !== true : !alone && has(s.$stays, all[i]);
	}
	if (!has_attribute(s, 'multiple')) s.$shows = all[chosen_index(s)] ?? null;
}
/** Tells the page what a person did in a list box, if anything is another way now. */
function tell_choice(s) {
	const now = chosen_in(s),
		was = s.$told;
	let same = was !== undefined && now.length === was.length;
	for (let i = 0; same && i < now.length; i++) if (now[i] !== was[i]) same = false;
	if (same) return;
	if (was !== undefined) s.$told = now;
	s.$user_chose = true;
	update_selected_content(s);
	// What is typed before anything else was done here is not told as input.
	if (was !== undefined) fire(s, 'input', Event, true, false, undefined, true);
	s.$touched = true;
	fire(s, 'change', Event, true);
}
/** With Control an option is added or taken back, and with Shift all from the last one to this one are chosen. */
function press_choice(s, o) {
	const several = has_attribute(s, 'multiple'),
		held = page.hand.held,
		range = several && held.Shift === true,
		one = several && !range && held.Control === true;
	s.$told = chosen_in(s);
	s.$takes_back = one && o.$selected;
	page.hand.choosing = s;
	if (!is_choice_of(s.$goes_from, s) && range) anchor_choice(s, s.$told[0]);
	if (!is_choice_of(s.$goes_from, s) || !range) {
		if (!one) {
			const all = options_in(s);
			for (let i = 0; i < all.length; i++) all[i].$selected = all[i] === o;
		}
		anchor_choice(s, o);
	}
	s.$goes_to = o;
	choose_range(s, !one);
}
const is_choice_of = (o, s) => o !== undefined && is_connected(o) && select_of(o) === s;
/** The mouse moves on with the button down. */
function drag_choice(at) {
	const s = page.hand.choosing;
	if (s === undefined || !contains(s, at)) return;
	const o = nearest_option(at, s);
	if (o === null) {
		if (at !== s) return;
		$refuse('layout');
	}
	if (o === s.$goes_to) return;
	const alone = !has_attribute(s, 'multiple');
	if (alone) anchor_choice(s, o);
	s.$goes_to = o;
	choose_range(s, alone);
}
/** Letting the button go in the list ends it. Elsewhere the page is never told, though the choice stays. */
function release_choice(at) {
	const s = page.hand.choosing;
	page.hand.choosing = undefined;
	if (s !== undefined && is_connected(s) && at !== null && contains(s, at)) tell_choice(s);
}
/** Where a key goes from an option in a list, over those that cannot be chosen. */
function step_from(all, at, name, rows) {
	let found = -1;
	if (name === 'Home') {
		for (let i = all.length - 1; i >= 0; i--) if (can_be_chosen(all[i])) found = i;
	} else if (name === 'End') {
		for (let i = 0; i < all.length; i++) if (can_be_chosen(all[i])) found = i;
	} else {
		const step = name === 'ArrowDown' || name === 'ArrowRight' || name === 'PageDown' ? 1 : -1;
		let left = name === 'PageDown' || name === 'PageUp' ? rows : 1;
		if (at < 0 && step < 0) at = all.length;
		for (let i = at + step; i >= 0 && i < all.length && left > 0; i += step)
			if (can_be_chosen(all[i])) {
				found = i;
				left--;
			}
	}
	return found < 0 ? undefined : all[found];
}
function key_in_select(s, name) {
	if (is_disabled(s)) return false;
	if (s.$picker === true) $refuse('keys in the open list of a select');
	if (is_list_box(s)) return key_in_box(s, name);
	if (list_keys[name] !== true) return false;
	const o = step_from(options_in(s), chosen_index(s), name, 3);
	if (o !== undefined) choose_by_person(s, o);
	return true;
}
function key_in_box(s, name) {
	const all = options_in(s),
		several = has_attribute(s, 'multiple'),
		held = page.hand.held,
		ctrl = several && held.Control === true,
		shift = several && held.Shift === true,
		chosen = chosen_in(s);
	if (ctrl && ascii_lower(name) === 'a') {
		s.$told = chosen;
		for (let i = 0; i < all.length; i++)
			if (can_be_chosen(all[i])) {
				all[i].$selected = all[i].$dirty = true;
			}
		tell_choice(s);
		return true;
	}
	let end = is_choice_of(s.$goes_to, s) ? s.$goes_to : undefined;
	if ((!several || end === undefined) && chosen.length > 0) end = chosen[chosen.length - 1];
	if (name === ' ' && several && (ctrl || s.$apart === true) && end !== undefined) {
		s.$told = chosen;
		// Without Control it is a character too, and the page hears of that first.
		if (!ctrl) return false;
		take_or_give(s, end);
		return true;
	}
	if (list_keys[name] !== true || name === 'ArrowLeft' || name === 'ArrowRight') return false;
	const o = step_from(
		all,
		end === undefined ? -1 : place_of(all, end),
		name,
		(positive(s, 'size', 0) > 1 ? positive(s, 'size', 0) : 4) - 1
	);
	if (o === undefined) return true;
	s.$goes_to = o;
	s.$apart = ctrl;
	if (ctrl && !shift) return true;
	s.$told = chosen;
	s.$takes_back = false;
	if (!shift || !is_choice_of(s.$goes_from, s)) anchor_choice(s, o);
	choose_range(s, !shift);
	tell_choice(s);
	return true;
}
function take_or_give(s, o) {
	s.$told = chosen_in(s);
	o.$selected = !o.$selected;
	o.$dirty = true;
	anchor_choice(s, o);
	tell_choice(s);
}
/** Typing in a list goes to the option that begins with what was typed. */
function find_option(s, char) {
	if (is_disabled(s)) return;
	if (s.$picker === true) $refuse('keys in the open list of a select');
	const o = sought_option(s, char, can_be_chosen);
	if (o === undefined) return;
	if (!is_list_box(s)) return choose_by_person(s, o);
	const all = options_in(s);
	for (let i = 0; i < all.length; i++) {
		all[i].$selected = all[i] === o;
		all[i].$dirty = true;
	}
	if (!has_attribute(s, 'multiple')) s.$shows = o;
	s.$goes_to = o;
	anchor_choice(s, o);
	tell_choice(s);
}
const is_seeking = (s) =>
	page.hand.sought !== undefined && page.hand.sought_in === s && ($seen(CLOCK), $now() - page.hand.sought_at < 1000);
/** The option that begins with what was typed in the last second. The same letter again goes to the next one that has it. */
function sought_option(s, char, fits) {
	const all = options_in(s),
		h = page.hand,
		low = lower(char),
		more = is_seeking(s),
		again = more && h.sought_again === low;
	h.sought = more ? h.sought + low : low;
	h.sought_in = s;
	h.sought_at = $now();
	h.sought_again = again || !more ? low : undefined;
	const text = again ? low : h.sought,
		start = $max(chosen_index(s), 0) + (text.length === 1 ? 1 : 0);
	for (let i = 0; i < all.length; i++) {
		const o = all[(start + i) % all.length];
		if (fits(o, s) && starts_with(lower(strip(option_text(o))), text)) return o;
	}
	return undefined;
}
const lower = (s) => $lower(s);

// Keys

/** The keys that have names, as WebDriver writes them: the name, the key's place on the keyboard, its number and its side. */
const named_keys = { __proto__: null };
for (const [char, key, code, number, side = 0] of [
	['\uE003', 'Backspace', 'Backspace', 8],
	['\uE004', 'Tab', 'Tab', 9],
	['\uE006', 'Enter', 'Enter', 13],
	['\uE007', 'Enter', 'Enter', 13],
	['\uE008', 'Shift', 'ShiftLeft', 16, 1],
	['\uE009', 'Control', 'ControlLeft', 17, 1],
	['\uE00A', 'Alt', 'AltLeft', 18, 1],
	['\uE00B', 'Pause', 'Pause', 19],
	['\uE00C', 'Escape', 'Escape', 27],
	['\uE00D', ' ', 'Space', 32],
	['\uE00E', 'PageUp', 'PageUp', 33],
	['\uE00F', 'PageDown', 'PageDown', 34],
	['\uE010', 'End', 'End', 35],
	['\uE011', 'Home', 'Home', 36],
	['\uE012', 'ArrowLeft', 'ArrowLeft', 37],
	['\uE013', 'ArrowUp', 'ArrowUp', 38],
	['\uE014', 'ArrowRight', 'ArrowRight', 39],
	['\uE015', 'ArrowDown', 'ArrowDown', 40],
	['\uE016', 'Insert', 'Insert', 45],
	['\uE017', 'Delete', 'Delete', 46],
	['\uE03D', 'Meta', 'MetaLeft', 91, 1],
	['\uE050', 'Shift', 'ShiftRight', 16, 2],
	['\uE051', 'Control', 'ControlRight', 17, 2],
	['\uE052', 'Alt', 'AltRight', 18, 2],
	['\uE053', 'Meta', 'MetaRight', 92, 2],
	['\n', 'Enter', 'Enter', 13],
	['\r', 'Enter', 'Enter', 13],
	['\t', 'Tab', 'Tab', 9]
])
	named_keys[char] = { __proto__: null, key, code, number, side };
for (let i = 1; i <= 12; i++)
	named_keys[$char(0xe030 + i)] = { __proto__: null, key: `F${i}`, code: `F${i}`, number: 111 + i, side: 0 };
const plain_keys = { __proto__: null };
/** What a key gives while Shift is down. */
const with_shift = { __proto__: null };
for (const [code, number, plain, shifted] of [
	['Space', 32, ' ', ' '],
	['Digit1', 49, '1', '!'],
	['Digit2', 50, '2', '@'],
	['Digit3', 51, '3', '#'],
	['Digit4', 52, '4', '$'],
	['Digit5', 53, '5', '%'],
	['Digit6', 54, '6', '^'],
	['Digit7', 55, '7', '&'],
	['Digit8', 56, '8', '*'],
	['Digit9', 57, '9', '('],
	['Digit0', 48, '0', ')'],
	['Minus', 189, '-', '_'],
	['Equal', 187, '=', '+'],
	['BracketLeft', 219, '[', '{'],
	['BracketRight', 221, ']', '}'],
	['Backslash', 220, '\\', '|'],
	['Semicolon', 186, ';', ':'],
	['Quote', 222, "'", '"'],
	['Comma', 188, ',', '<'],
	['Period', 190, '.', '>'],
	['Slash', 191, '/', '?'],
	['Backquote', 192, '`', '~']
]) {
	plain_keys[plain] ??= { __proto__: null, key: plain, code, number, side: 0 };
	if (plain !== shifted) with_shift[plain] = shifted;
	plain_keys[shifted] ??= { __proto__: null, key: shifted, code, number, side: 0 };
}
for (let i = 0; i < 26; i++) with_shift[$char(97 + i)] = $char(65 + i);
for (let i = 0; i < 26; i++)
	for (const base of [65, 97])
		plain_keys[$char(base + i)] = { __proto__: null, key: $char(base + i), code: `Key${$char(65 + i)}`, number: 65 + i, side: 0 };
const key_of = (char) => named_keys[char] ?? plain_keys[char] ?? { __proto__: null, key: char, code: '', number: 0, side: 0 };
const key_target = () => page.focused ?? body_of(page.document) ?? root_element(page.document) ?? page.document;
const key_event = (type, k, char, repeat = false) =>
	fire(
		key_target(),
		type,
		KeyboardEvent,
		true,
		true,
		with_keys({
			__proto__: null,
			key: k.key,
			code: k.code,
			location: k.side,
			repeat,
			keyCode: type === 'keypress' ? char : k.number,
			charCode: type === 'keypress' ? char : 0,
			which: type === 'keypress' ? char : k.number
		}),
		true
	);

const char_now = (char) => (page.hand.held.Shift === true ? (with_shift[char] ?? char) : char);
function key_down(char, repeat = false) {
	char = char_now(char);
	const k = key_of(char),
		name = k.key,
		hand = page.hand;
	if (name === 'Shift' || name === 'Control' || name === 'Alt' || name === 'Meta') hand.held[name] = true;
	if (name !== 'Escape') acted();
	if (hand.held.Control !== true && hand.held.Alt !== true && hand.held.Meta !== true) {
		page.pointed = false;
		page.typed = true;
	}
	hand.space = null;
	const target = key_target(),
		go_on = key_event('keydown', k, 0, repeat),
		now = key_target(),
		e = is_text_field(target) || is_text_field(now) ? now : target,
		with_alt = hand.held.Alt === true && hand.held.Meta !== true,
		plain = hand.held.Control !== true && hand.held.Alt !== true && hand.held.Meta !== true;
	if (with_alt && hand.held.Control !== true && use_access_key(name)) return;
	if (!go_on) return;
	if (name === ' ' && (plain || with_alt)) {
		hand.space = e;
		if (space_presses(e) && !deaf(e)) page.held_by_key = e;
	}
	const types = plain || (with_alt && name.length === 1);
	if ((!types || plain || !is_text_field(e)) && key_works(e, name, plain)) return;
	if (!types || (name.length !== 1 && name !== 'Enter' && code_point(name, 0) < 0x10000)) return;
	const code = name === 'Enter' ? 13 : code_point(name, 0);
	if (name !== 'Enter' && name.length > 2) return;
	if (!key_event('keypress', k, code, repeat)) return;
	if (with_alt && hand.held.Control === true) return;
	const at = key_target();
	if (name === 'Enter') {
		if (type_in_drawn(at, name)) return;
		enter_pressed(at);
		return;
	}
	if (is_text_field(at)) {
		type_text(at, name);
		return;
	}
	if (has_parts(at)) {
		if (!has_attribute(at, 'readonly')) type_in_part(at, parts_in(at), name);
		return;
	}
	if (type_in_drawn(at, name)) return;
	if (
		is_html(at, 'select') &&
		name === ' ' &&
		has_attribute(at, 'multiple') &&
		at.$apart === true &&
		is_choice_of(at.$goes_to, at)
	) {
		take_or_give(at, at.$goes_to);
		return;
	}
	if (is_html(at, 'select') && name !== ' ') {
		find_option(at, name);
		return;
	}
	if (is_editing(at)) edit_selection('insertText', name);
}
/** With Alt a letter or digit does what the last element that asked for it with `accesskey` does. */
function use_access_key(name) {
	if (name.length !== 1) return false;
	const sought = lower(name);
	let e = null;
	const look = (root) => {
		for (let x = root; x !== null; x = following(x, root)) {
			if (x.$node !== 1) continue;
			const key = x.$ns === HTML ? get_attribute(x, 'accesskey') : null;
			if (key !== null && key.length === 1 && lower(key) === sought) e = x;
			if (x.$shadow !== null) look(x.$shadow);
		}
	};
	look(page.document);
	if (e === null) return false;
	if (is_html(e, 'label')) e = labeled(e) ?? e;
	if (is_html(e, 'option')) {
		const s = nearest_select(e);
		if (s === null || has_attribute(s, 'multiple')) $refuse('keys for the options of a list');
		if (!e.$selected) choose_by_person(s, e);
		return true;
	}
	if (is_control(e) && is_disabled(e)) return true;
	if (is_focusable(e) && page.focused !== e) {
		move_focus(e);
		if (page.focused === e && is_html(e, 'input') && is_text_field(e)) move_caret(e, 0, field_text(e).length);
	}
	if (!is_html(e, 'textarea')) fire_click(e, true, undefined);
	return true;
}
/** What a key does by itself. Gives true if that was all. */
function key_works(e, name, plain) {
	const drawn = e.$node === 1 ? key_in_drawn(e, name, plain) : undefined;
	if (drawn !== undefined) return drawn;
	const shift = page.hand.held.Shift === true;
	if (name === 'Tab') {
		if (plain && !(has_parts(e) && page.focused === e && tab_in_parts(e, shift))) {
			const from = page.focused;
			tab_from(shift);
			if (page.focused !== from) page.pressed = null;
		}
		return true;
	}
	if (name === 'Escape') {
		if (page.interests !== null) end_interests();
		escape_pressed();
		return true;
	}
	if (name === 'Enter' && (is_html(e, 'a') || is_html(e, 'area') || (e.$ns === SVG && e.$local === 'a')) && has_activation(e)) {
		fire_click(e, true, undefined);
		return true;
	}
	const { held } = page.hand,
		control = page.old === undefined && held.Control === true && held.Alt !== true && held.Meta !== true;
	if (control && key_edits(e, name)) return true;
	if (is_text_field(e)) {
		const s = field_text(e),
			from = e.$select[0],
			to = e.$select[1],
			back = e.$select[2] === 'backward',
			head = back ? from : to,
			still = back ? to : from;
		if (!plain && !(control && name.length > 1)) {
			if ((page.hand.held.Control === true || page.hand.held.Meta === true) && ascii_lower(name) === 'a')
				move_caret(e, 0, s.length);
			return true;
		}
		if (name === 'Backspace') {
			erase(e, false);
			return true;
		}
		if (name === 'Delete') {
			erase(e, true);
			return true;
		}
		let at,
			key = name;
		if (page.old === undefined && (name === 'ArrowLeft' || name === 'ArrowRight') && runs_left(e, s, head, shift))
			key = name === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
		if (is_html(e, 'input') && input_type(e) === 'number' && (name === 'ArrowUp' || name === 'ArrowDown')) {
			step_by_key(e, name === 'ArrowUp', 1);
			return true;
		}
		switch (key) {
			case 'ArrowLeft':
				at = control ? word_edge(s, head, false) : from !== to && !shift ? from : place_before(s, head);
				break;
			case 'ArrowRight':
				at = control ? word_edge(s, head, true) : from !== to && !shift ? to : next_place(s, head);
				break;
			case 'Home':
				at = control ? 0 : line_start(s, head);
				break;
			case 'End':
				at = control ? s.length : line_end(s, head);
				break;
			case 'ArrowUp': {
				const start = line_start(s, head);
				at = start === 0 ? 0 : $min(line_start(s, start - 1) + head - start, start - 1);
				break;
			}
			case 'ArrowDown': {
				const end = line_end(s, head);
				at = end === s.length ? end : $min(end + 1 + head - line_start(s, head), line_end(s, end + 1));
				break;
			}
			default:
				return false;
		}
		e.$walked = true;
		if (shift) move_caret(e, $min(still, at), $max(still, at), at < still ? 'backward' : 'forward');
		else move_caret(e, at, at);
		return true;
	}
	if (has_parts(e)) return key_in_parts(e, name);
	if (is_html(e, 'input')) {
		const t = input_type(e),
			arrow = name === 'ArrowDown' || name === 'ArrowRight' ? 1 : name === 'ArrowUp' || name === 'ArrowLeft' ? -1 : 0;
		if (t === 'radio' && arrow !== 0) {
			next_radio(e, arrow);
			return true;
		}
		if (t === 'range' && !is_disabled(e)) {
			const { min, max } = limits_of(e, t),
				every = step_of(e, t),
				step = every === null ? (max - min) / 100 : decimal_number(every),
				now = value_number(t, e.$value) ?? min,
				big = $max((max - min) / 10, step);
			if (arrow !== 0) {
				set_range(e, now + (name === 'ArrowUp' || name === 'ArrowRight' ? step : -step));
				return true;
			}
			if (name === 'Home') {
				set_range(e, min);
				return true;
			}
			if (name === 'End') {
				set_range(e, max);
				return true;
			}
			if (name === 'PageUp') {
				set_range(e, now + big);
				return true;
			}
			if (name === 'PageDown') {
				set_range(e, now - big);
				return true;
			}
		}
	}
	if (key_in_group(e, name)) return true;
	if (is_html(e, 'select')) return key_in_select(e, name);
	if (is_editing(e) && plain && (name === 'Backspace' || name === 'Delete')) {
		edit_selection(name === 'Delete' ? 'deleteContentForward' : 'deleteContentBackward', null);
		return true;
	}
	if (page.old === undefined && is_editing(e)) return key_in_host(name, plain);
	return false;
}
/** Whether the text of a field runs from right to left where the caret is. A selection goes by the field, not by the line. */
function runs_left(e, s, at, selects) {
	if (computed(e, 'unicode-bidi') === 'plaintext' && !selects) {
		for (let i = line_start(s, at); i < line_end(s, at); i++) {
			const way = text_direction($sub(s, i, i + 1), null);
			if (way !== null) return way === 'rtl';
		}
		return false;
	}
	return computed(e, 'direction') === 'rtl';
}
const line_start = (s, i) => {
	while (i > 0 && $charCode(s, i - 1) !== 10) i--;
	return i;
};
const line_end = (s, i) => {
	while (i < s.length && $charCode(s, i) !== 10) i++;
	return i;
};
function enter_pressed(e) {
	if (is_text_field(e)) {
		type_text(e, '\n', 'insertLineBreak');
		return;
	}
	if (is_html(e, 'input')) {
		const t = input_type(e);
		if (t === 'submit' || t === 'reset' || t === 'button' || t === 'image' || t === 'file' || t === 'color')
			fire_click(e, true, undefined);
		else {
			commit_typing(e);
			submit_from(e);
		}
		return;
	}
	if (is_html(e, 'button') || (is_html(e, 'summary') && activated.summary(e))) {
		fire_click(e, true, undefined);
		return;
	}
	if (is_html(e, 'select')) {
		if (e.$picker === true) $refuse('keys in the open list of a select');
		submit_from(e);
		return;
	}
	if (is_editing(e))
		edit_selection(page.old === undefined && page.hand.held.Shift === true ? 'insertLineBreak' : 'insertParagraph', null);
}
/** What the space bar clicks when it is let go. */
const space_presses = (e) =>
	is_html(e, 'button') ||
	(is_html(e, 'summary') && activated.summary(e)) ||
	(is_html(e, 'input') && !is_text_field(e) && input_type(e) !== 'range');
function key_up(char) {
	char = char_now(char);
	const k = key_of(char),
		name = k.key,
		hand = page.hand;
	if (name === 'Shift' || name === 'Control' || name === 'Alt' || name === 'Meta') hand.held[name] = undefined;
	const go_on = key_event('keyup', k, 0),
		e = hand.space;
	if (name !== ' ') return;
	hand.space = page.held_by_key = null;
	if (!go_on || e === null || e !== key_target()) return;
	if (space_presses(e)) fire_click(e, true, { __proto__: null, $init: with_keys({ __proto__: null }) });
}
function next_radio(e, way) {
	const all = radio_group(e);
	if (!has(all, e)) $push(all, e);
	const list = [],
		root = root_of(e);
	for (let x = root; x !== null; x = following(x, root)) if (has(all, x)) $push(list, x);
	const at = place_of(list, e);
	for (let i = 1; i < list.length; i++) {
		const o = list[(at + way * i + list.length * i) % list.length];
		if (is_focusable(o)) {
			focus_in_view(o);
			if (!o.$checked || o !== e) fire_click(o, true, undefined);
			return;
		}
	}
}

// Closing by Escape

page.may_ask = false;
/** What Escape closes, in groups. What a page opens without a person is closed together, so it cannot trap them. */
page.closing = { __proto__: null, groups: [], allowed: 1, grows: true };
const can_close = (w) =>
	w.$watch !== undefined ? w.$watch.active : w.$popover_open === true || (is_connected(w) && has_attribute(w, 'open'));
/** A dialog may say that Escape does not close it. It still stands before what was opened earlier. */
const heeds_escape = (w) => w.$watch !== undefined || w.$popover_open === true || closed_by(w) !== 'none';
/** Leaves out what is closed by now. */
function closing_groups() {
	const all = page.closing.groups;
	let to = 0;
	for (let i = 0; i < all.length; i++) {
		let n = 0;
		for (let j = 0; j < all[i].length; j++) if (can_close(all[i][j])) all[i][n++] = all[i][j];
		$setLength(all[i], n);
		if (n > 0) all[to++] = all[i];
	}
	$setLength(all, to);
	return all;
}
/** Dialogs, popovers and watchers that were opened, the last one at the end. */
function watch_closing(e) {
	const all = page.closing.groups;
	for (let i = 0; i < all.length; i++) drop_from(all[i], e);
	closing_groups();
	if (all.length > 0) $seen(CLOSING);
	if (all.length < page.closing.allowed) $push(all, [e]);
	else $push(all[all.length - 1], e);
	page.closing.grows = true;
}
const drop_from = (list, x) => {
	let to = 0;
	for (let i = 0; i < list.length; i++) if (list[i] !== x) list[to++] = list[i];
	$setLength(list, to);
};
/** Escape closes the last group. A page may keep something open only if the person did something since. */
function escape_pressed() {
	const all = closing_groups();
	if (all.length > 0) {
		const group = copy(all[all.length - 1]);
		for (let i = group.length - 1; i >= 0; i--)
			if (can_close(group[i]) && heeds_escape(group[i]) && !ask_to_close(group[i])) break;
	}
	if (page.closing.allowed > 1) page.closing.allowed--;
}
/** Gives false if the page keeps it open. */
function ask_to_close(w) {
	if (is_heard(w, 'cancel')) $seen(CLOSING);
	const may = closing_groups().length < page.closing.allowed && page.may_ask;
	if (w.$watch !== undefined) return request_watcher(w, may);
	if (w.$popover_open === true) {
		hide_popover(w, true, true, false);
		return true;
	}
	const go_on = request_close(w, undefined, null, may, false);
	if (!go_on) page.may_ask = false;
	return go_on;
}

const CloseWatcher = new_interface(
	'CloseWatcher',
	EventTarget,
	function (options = undefined) {
		const { signal } = dictionary(options),
			w = new_target(proto_for(this, CloseWatcher));
		w.$watch = { __proto__: null, active: true, asking: false };
		if (signal !== undefined) {
			if (signal_of(signal).$aborted) {
				w.$watch.active = false;
				return w;
			}
			on_abort(signal, () => end_watcher(w));
		}
		watch_closing(w);
		return w;
	},
	{
		requestClose() {
			const w = a_watcher(this);
			if (w.$watch.active && !w.$watch.asking) request_watcher(w, true);
		},
		close() {
			close_watcher(a_watcher(this));
		},
		destroy() {
			end_watcher(a_watcher(this));
		}
	}
);
add_handlers(CloseWatcher.prototype, 'cancel close');
const a_watcher = (x) => ($isObject(x) && x.$watch !== undefined ? x : illegal());
const end_watcher = (w) => {
	w.$watch.active = false;
	closing_groups();
};
function close_watcher(w) {
	if (!w.$watch.active) return;
	end_watcher(w);
	fire(w, 'close');
}
function request_watcher(w, may) {
	w.$watch.asking = true;
	const go_on = fire(w, 'cancel', Event, false, may);
	w.$watch.asking = false;
	if (go_on) close_watcher(w);
	else page.may_ask = false;
	return go_on;
}

// The Tab key

const skips_tab = (e) => e.$ns === HTML && e.$local === 'input' && input_type(e) === 'radio' && !e.$checked;
/** Whether a popover comes right after what opened it, wherever it is in the tree. */
const comes_late = (p) =>
	p.$source !== undefined && p.$source !== null && is_connected(p.$source) && p.$popover_open === true && !is_inert(p.$source);
const late_scope = (p) => {
	const all = [p];
	all.late = true;
	return all;
};
/** The elements of one scope that Tab goes to or into, in order. A shadow tree, a slot and an open popover are scopes. */
function tab_scope(children) {
	const found = [];
	const visit = (x) => {
		if (x.$node !== 1) return;
		if (comes_late(x) && children.late !== true) return;
		if (x.$list_of !== undefined) {
			for (let c = x.$list_of.$first; c !== null; c = c.$after) visit(c);
			return;
		}
		if (is_html(x, 'select') && is_page_drawn(x)) {
			const o = pops_up(x) ? x : stop_in_box(x);
			if (o !== null && (o !== x || (is_focusable(x) && tab_index(x) >= 0)))
				$push(found, [o === x ? $max(tab_index(x), 0) : 0, o]);
			return;
		}
		const n = tab_index(x),
			set = parse_integer(get_attribute(x, 'tabindex') ?? '');
		if (is_focusable(x) || x.$shadow !== null || is_html(x, 'slot'))
			if (
				n >= 0 ||
				(set === undefined && !is_focusable(x)) ||
				is_html(x, 'option') ||
				(x.$shadow !== null && page.groups && group_around(x) !== null)
			)
				$push(found, [$max(n, 0), x]);
		if (x.$shadow !== null || is_html(x, 'slot')) return;
		for (let c = x.$first; c !== null; c = c.$after) visit(c);
	};
	for (let i = 0; i < children.length; i++) visit(children[i]);
	const rank = [];
	for (let i = 0; i < found.length; i++)
		if (found[i][0] > 0) {
			let at = 0;
			while (at < rank.length && rank[at][0] <= found[i][0]) at++;
			$push(rank, null);
			for (let k = rank.length - 1; k > at; k--) rank[k] = rank[k - 1];
			rank[at] = found[i];
		}
	for (let i = 0; i < found.length; i++) if (found[i][0] === 0) $push(rank, found[i]);
	for (let i = 0; i < rank.length; i++) rank[i] = rank[i][1];
	return rank;
}
const slot_children = (s) => (s.$assigned.length > 0 ? s.$assigned : children_of(s));
/** Adds all that Tab stops at in a scope, with the scopes inside of it. */
function add_stops(children, out) {
	const rank = tab_scope(children);
	for (let i = 0; i < rank.length; i++) add_stops_of(rank[i], out);
	return out;
}
function add_stops_of(x, out) {
	if (is_focusable(x) && !hands_on(x)) $push(out, x);
	if (x.$shadow !== null) add_stops(children_of(x.$shadow), out);
	else if (is_html(x, 'slot')) add_stops(slot_children(x), out);
	for (let k = 0; k < page.top_layer.length; k++) {
		const p = page.top_layer[k];
		if (comes_late(p) && p.$source === x) add_stops(late_scope(p), out);
	}
	return out;
}
/** Everything that Tab stops at, in order. */
const tab_stops = () => with_known_rules(() => add_stops(children_of(page.document), []));
/** The scope that something is in: what is at the top of it, and the element that it belongs to. */
function scope_around(x) {
	for (let y = x; ; y = y.$parent) {
		if (y.$node === 1 && comes_late(y)) return [late_scope(y), y.$source];
		if (is_html(y.$parent, 'select') && is_list_open(y.$parent)) return [late_scope(y.$parent.$list), y.$parent];
		const s = slot_of(y),
			p = y.$parent;
		if (s !== null) return [slot_children(s), s];
		if (p === null) return [[], null];
		if (p.$mode !== undefined) return [children_of(p), p.$host];
		if (p.$node === 9) return [children_of(p), null];
		if (is_html(p, 'slot')) return [children_of(p), p];
	}
}
/** The next stop from something that is none itself: in its own scope first, by the order of the tree, and then around it. */
function stop_beside(from, back, skipped) {
	const pick = (x) => {
		const all = add_stops_of(x, []);
		for (let i = 0; i < all.length; i++) {
			const y = all[back ? all.length - 1 - i : i];
			if (!has(skipped, y)) return y;
		}
	};
	const gap = from.$gap === true ? from.range.$start : undefined,
		in_slot = gap !== undefined && from.slot !== null && is_connected(from.slot);
	for (let x = in_slot ? from.slot : gap !== undefined ? gap.node : from; x !== null;) {
		// In front of its slot or its gap nothing else of the same scope is left out.
		const beside = gap !== undefined && !in_slot && x === gap.node,
			[children, owner] = beside ? scope_in(x) : scope_around(x),
			rank = tab_scope(children);
		let at = place_of(rank, x);
		// Inside of one with a number of its own, the order of the numbers goes on.
		for (let y = x; at < 0 && !beside && y !== null; y = y.$parent) if (y.$node === 1 && tab_index(y) > 0) at = place_of(rank, y);
		if (at < 0) {
			let near;
			for (let i = 0; i < rank.length; i++) {
				const y = rank[i];
				if (beside ? before_gap(y, gap) !== back : back ? !comes_before(y, x) : !comes_before(x, y)) continue;
				if (near !== undefined && (back ? !comes_before(near, y) : !comes_before(y, near))) continue;
				if (pick(y) !== undefined) near = y;
			}
			if (near !== undefined) return pick(near);
		} else
			for (let i = at + (back ? -1 : 1); i >= 0 && i < rank.length; i += back ? -1 : 1) {
				const y = pick(rank[i]);
				if (y !== undefined) return y;
			}
		if (back && owner !== null && tab_index(owner) >= 0 && is_focusable(owner) && !hands_on(owner)) return owner;
		x = owner;
	}
}
/** What Tab goes to from where the focus is, or undefined if it leaves the page. */
function next_stop(back) {
	const now = page.focused ?? null,
		stops = [],
		skipped = [];
	let all = tab_stops();
	if (page.groups) all = stops_with_groups(all, now, back, skipped);
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (skips_tab(x) && x !== now) {
			const group = radio_group(x);
			let skip = false;
			for (let k = 0; k < group.length; k++)
				if (group[k] !== x && ((group[k].$checked && is_focusable(group[k])) || group[k] === now)) skip = true;
			for (let k = 0; k < stops.length; k++) if (has(group, stops[k])) skip = true;
			if (skip) {
				$push(skipped, x);
				continue;
			}
		}
		$push(stops, x);
	}
	if (now !== null && is_html(now, 'input') && input_type(now) === 'radio') {
		const group = radio_group(now);
		let to = 0;
		for (let i = 0; i < stops.length; i++)
			if (stops[i] === now || stops[i].$checked || !has(group, stops[i])) stops[to++] = stops[i];
			else $push(skipped, stops[i]);
		$setLength(stops, to);
	}
	const from = page.start,
		at = now === null || from !== now ? -1 : place_of(stops, now);
	if (at >= 0) return stops[at + (back ? -1 : 1)];
	if (from === null || !is_connected(from.$gap === true ? from.range.$start.node : from))
		return back ? stops[stops.length - 1] : stops[0];
	if (now !== null) $push(skipped, now);
	return stop_beside(from, back, skipped);
}
function tab_from(back) {
	const next = with_known_rules(() => next_stop(back));
	if (next === undefined) {
		move_focus(null);
		page.start = null;
		return;
	}
	move_focus(next);
	if (page.old === undefined && page.focused === next) may_have_scrolled(next);
	if (back && page.focused === next && has_parts(next)) {
		const p = parts_in(next);
		p.at = p.list.length - 1;
	}
	if (page.focused === next && is_html(next, 'input') && is_text_field(next)) move_caret(next, 0, field_text(next).length);
}
/** The scope that what stands in a node is in. */
const scope_in = (x) =>
	x.$mode !== undefined
		? [children_of(x), x.$host]
		: x.$node === 9
			? [children_of(x), null]
			: is_html(x, 'slot')
				? [children_of(x), x]
				: scope_around(x);
/** Whether an element comes before a gap in the order of the tree. */
function before_gap(y, gap) {
	for (let x = y; x !== null; x = x.$parent) if (x.$parent === gap.node) return place_in_parent(x) < gap.at;
	return y === gap.node || comes_before(y, gap.node);
}
const comes_before = (a, b) => {
	const root = root_of(a);
	if (root !== root_of(b)) return false;
	for (let x = following(a, root); x !== null; x = following(x, root)) if (x === b) return true;
	return false;
};

// Elements that can be edited

const is_editing = (e) => e.$node === 1 && is_editable(e);
/** Chrome does not edit what is inert, and has rules of its own for a selection that goes over it. */
function touches_inert(r) {
	const top = r === null ? null : editing_host(r.$start.node);
	if (top === null) return false;
	for (let x = top; x !== null; x = following(x, top)) if (x.$node === 1 && has_attribute(x, 'inert')) return true;
	return false;
}
/** What a program does with `execCommand`. Nobody is asked before, but the page is told after. */
function run_editing(name, value) {
	if (!command_works(name)) return false;
	const e = page.focused,
		field = e !== null && is_text_field(e);
	if (!field && touches_inert(page.selection.$range)) $refuse('editing commands');
	if (name === 'inserttext') {
		if (value === '') return true;
		if (field) {
			if (e.$local !== 'textarea') {
				type_text(e, in_one_line(value), 'insertText', true);
				return true;
			}
			const s = normal_lines(value);
			for (let i = 0; i < s.length;) {
				const end = line_end(s, i);
				if (end > i) type_text(e, $sub(s, i, end), 'insertText', true);
				if (end < s.length) insert_line(e);
				i = end + 1;
			}
			return true;
		}
		if ($indexOf(value, '\n', 0) >= 0) $refuse('editing commands');
		edit_selection('insertText', value, true);
		return true;
	}
	if (name === 'delete' || name === 'forwarddelete') {
		const forward = name === 'forwarddelete';
		if (field) erase(e, forward, true);
		else edit_selection(forward ? 'deleteContentForward' : 'deleteContentBackward', null, true);
		return true;
	}
	if (name === 'selectall') {
		if (field) {
			move_caret(e, 0, field_text(e).length);
			return true;
		}
		if (e !== null && is_editing(e) && select_all_in(e)) return true;
	}
	return $refuse('editing commands');
}
/** A text for a field of one line: a space stands for each line break. */
function in_one_line(value) {
	let line = '';
	const s = normal_lines(value);
	for (let i = 0; i < s.length; i++) line += $charCode(s, i) === 10 ? ' ' : $sub(s, i, i + 1);
	return line;
}
function insert_line(e) {
	const s = field_text(e),
		from = e.$select[0];
	note_field(e, 'insert', false, () => set_typed(e, `${$sub(s, 0, from)}\n${$sub(s, e.$select[1], s.length)}`, from + 1));
	input_event(e, 'input', 'insertText', null, false);
}

// The caret in an element that can be edited

const joins_letter = (c) => (c >= 0x300 && c <= 0x36f) || (c >= 0xfe00 && c <= 0xfe0f) || c === 0x200d;
/** Every place where the caret can stop, in the order of the text. */
function caret_stops(host) {
	const out = [];
	let on_line = false,
		gap = null,
		sealed = false,
		line = 0;
	const add = (node, at) => {
		const stop = edge_at(node, at);
		stop.line = line;
		$push(out, stop);
	};
	const end_line = () => {
		on_line = sealed = false;
		gap = null;
		if (out.length > 0 && out[out.length - 1].line === line) line++;
	};
	const begin = (node, at) => {
		if (gap !== null) add(gap.node, gap.at);
		else if (!on_line) add(node, at);
		else if (sealed) {
			$pop(out);
			add(node, at);
		}
		gap = null;
		sealed = false;
		on_line = true;
	};
	const visit = (n) => {
		if (is_text(n)) {
			const p = parent_element(n),
				{ $data: s } = n,
				ws = computed(p, 'white-space');
			if (computed(p, 'visibility') !== 'visible') return;
			for (let i = 0; i < s.length;) {
				const c = $charCode(s, i);
				if (c === 10 && ws !== 'normal' && ws !== 'nowrap') {
					if (!on_line) add(n, i);
					end_line();
					i++;
					continue;
				}
				if (is_space(c) && (ws === 'normal' || ws === 'nowrap' || ws === 'pre-line')) {
					if (on_line && gap === null) {
						if (sealed) {
							$pop(out);
							add(n, i);
						}
						sealed = false;
						gap = edge_at(n, i + 1);
					}
					i++;
					continue;
				}
				let next = next_place(s, i);
				while (next < s.length && joins_letter($charCode(s, next)))
					next = $charCode(s, next) === 0x200d ? next_place(s, next + 1) : next + 1;
				begin(n, i);
				add(n, next);
				i = next;
			}
			return;
		}
		if (n.$node !== 1) return;
		const d = computed(n, 'display'),
			block = block_displays[d] === true;
		if (d === 'none') return;
		if (is_html(n, 'br')) {
			if (!on_line) add(n.$parent, place_in_parent(n));
			end_line();
			return;
		}
		const locked = !is_editable(n);
		if (block) end_line();
		if (locked || is_control(n) || takes_room[n.$local] === true) {
			if (block || !has_room(n)) return;
			const at = place_in_parent(n);
			begin(n.$parent, at);
			add(n.$parent, at + 1);
			sealed = locked;
			return;
		}
		for (let c = n.$first; c !== null; c = c.$after) visit(c);
		if (block) end_line();
	};
	for (let c = host.$first; c !== null; c = c.$after) visit(c);
	return out;
}
const has_room = (e) => is_control(e) || takes_room[e.$local] === true || has_content(e);
const line_keys = set_of('ArrowUp ArrowDown Home End PageUp PageDown');
function select_all_in(host) {
	const stops = caret_stops(host),
		r = page.selection.$range;
	if (stops.length === 0) return false;
	if (r !== null && compare_edges(r.$start, r.$end) === 0 && !fire(host, 'selectstart', Event, true, true)) return true;
	select(page.selection, range_between(stops[0], stops[stops.length - 1]));
	return true;
}
/** What the keys that move the caret do. */
function key_in_host(name, plain) {
	const back_key = name === 'ArrowLeft',
		sel = page.selection;
	if (!plain && ascii_lower(name) === 'a' && page.hand.held.Alt !== true) return select_all_in(key_target());
	if (line_keys[name] !== true && !back_key && name !== 'ArrowRight') return false;
	const r = shown_range(sel);
	if (r === null) return true;
	const from = sel.$meant?.to ?? (sel.$backwards ? r.$start : r.$end),
		anchor = sel.$meant?.from ?? (sel.$backwards ? r.$end : r.$start),
		host = editing_host(from.node);
	if (host === null || !contains(host, anchor.node)) return true;
	if (has_loose_ends(host)) $refuse('editing commands');
	const stops = caret_stops(host),
		box = block_around(from.node);
	if (stops.length === 0) return true;
	const by_word = page.hand.held.Control === true && page.hand.held.Alt !== true && page.hand.held.Meta !== true;
	if (!plain && !by_word) $refuse('editing commands');
	let low = -1,
		high = -1;
	for (let i = 0; i < stops.length; i++) {
		const order = compare_edges(stops[i], from);
		if (order <= 0) low = i;
		if (order >= 0 && high < 0) high = i;
	}
	const now = low < 0 || (high >= 0 && low !== high && block_around(stops[low].node) !== box) ? high : low,
		shift = page.hand.held.Shift === true,
		alone = compare_edges(from, anchor) === 0;
	if (by_word && (name === 'Home' || name === 'End')) {
		const to = name === 'Home' ? stops[0] : stops[stops.length - 1];
		if (shift && alone && !fire(from.node, 'selectstart', Event, true, true)) return true;
		select_by_key(sel, shift ? anchor : to, to);
		return true;
	}
	if (line_keys[name] === true) {
		if (by_word) $refuse('editing commands');
		move_by_line(name, stops, now, shift, alone, from);
		return true;
	}
	const s = text_in(box),
		way = computed(box, 'direction');
	for (let i = 0; i < s.length; i++) {
		const c = $sub(s, i, i + 1);
		// Letters of both directions, and numbers among letters from right to left, are not in the order of the text.
		if ((text_direction(c, null) ?? way) !== way || (way === 'rtl' && $charCode(c, 0) >= 48 && $charCode(c, 0) <= 57))
			$refuse('layout');
	}
	const back = back_key === (way === 'ltr');
	let to;
	if (by_word) {
		to = word_place(host, from, !back);
		if (!back && to.node === from.node && to.at === from.at) return true;
	} else if (!shift && !alone) to = settled_place(back ? r.$start : r.$end);
	else {
		const next = now + (back ? -1 : 1);
		if (next < 0 || next >= stops.length) return true;
		to = stops[next];
	}
	if (!shift) {
		select(sel, range_between(edge_at(to.node, to.at), edge_at(to.node, to.at)));
		return true;
	}
	if (alone && !fire(from.node, 'selectstart', Event, true, true)) return true;
	select_by_key(sel, alone ? stops[now] : settled_place(anchor), to);
	return true;
}
/** Selects from one place to another. The edges go to the side of a line break or a block that the selection is on. */
function select_by_key(s, from, to) {
	const order = compare_edges(from, to);
	if (order === 0) {
		select(s, range_between(edge_at(to.node, to.at), edge_at(to.node, to.at)));
		return;
	}
	let start = order > 0 ? to : from,
		end = order > 0 ? from : to;
	const host = editing_host(to.node);
	if (is_text(start.node) && start.at === start.node.$data.length) {
		const next = beside_text(start.node, host, false);
		if (next !== null && is_text(next)) {
			let i = 0;
			// The first spaces are not seen behind another one.
			if (drops_gaps(next) && is_space($charCode(start.node.$data, start.at - 1)))
				while (i < next.$data.length && is_space($charCode(next.$data, i))) i++;
			start = edge_at(next, i);
		} else if (next !== null && next.$node === 1) start = edge_at(next.$parent, place_in_parent(next));
	}
	if (is_text(end.node) && end.at === 0) {
		const last = beside_text(end.node, host, true),
			block = block_around(end.node);
		if (last !== null && last.$node === 1) end = edge_at(last.$parent, place_in_parent(last) + 1);
		else if (last === null && block.$first === end.node) end = edge_at(block, 0);
	}
	select(s, range_between(edge_at(start.node, start.at), edge_at(end.node, end.at)), order > 0);
	s.$meant = { __proto__: null, from: edge_at(from.node, from.at), to: edge_at(to.node, to.at) };
}
/** The text or the line break next to a text, if no block begins or ends between them, or null. */
function beside_text(t, host, back) {
	for (
		let x = back ? preceding(t, host) : following(t, host);
		x !== null && x !== host;
		x = back ? preceding(x, host) : following(x, host)
	) {
		if (block_around(x) !== block_around(t)) return null;
		if (is_html(x, 'br') || (is_text(x) && x.$data.length > 0)) return x;
		if (x.$node === 1 && (!is_editable(x) || is_control(x) || takes_room[x.$local] === true)) return null;
	}
	return null;
}
/** Whether a short text is all there without scrolling. */
function fits_a_page(stops) {
	for (let x = editing_host(stops[0].node); x !== null; x = parent_shown(x))
		if ((computed(x, 'overflow-y') ?? 'visible') !== 'visible' || !styled_as(x, 'width', 'auto')) return false;
	return stops.length < 100;
}
/** Where a key moves the caret if that needs no layout: the lines are short, and it is at the start or goes to an end. */
function stop_on_line(name, stops, now, back) {
	const { line } = stops[now],
		start_of = (n) => {
			for (let i = 0; i < stops.length; i++) if (stops[i].line === n) return i;
			return -1;
		};
	const first = start_of(line),
		after = start_of(line + 1),
		end = after < 0 ? stops.length : after;
	if (name === 'PageUp' || name === 'PageDown' || !is_short_line(stops, first, end)) return undefined;
	if (name === 'Home') return stops[first];
	if (name === 'End') return stops[end - 1];
	const other = back ? start_of(line - 1) : after;
	if (other < 0) return back ? stops[0] : stops[stops.length - 1];
	const other_end = back ? first : start_of(line + 2);
	if (now !== first || !is_short_line(stops, other, other_end < 0 ? stops.length : other_end)) return undefined;
	return starts_at_side(stops[first]) && starts_at_side(stops[other]) ? stops[other] : undefined;
}
const is_short_line = (stops, from, to) => to - from <= 30 && holds_a_line(block_around(stops[from].node), to - from);
const sides = ['margin-left', 'padding-left', 'border-left-width', 'text-indent'];
/** Whether a line begins at the left side of what is edited. */
function starts_at_side(stop) {
	const host = editing_host(stop.node);
	for (let x = stop.node.$node === 1 ? stop.node : parent_element(stop.node); x !== null && x !== host; x = parent_element(x))
		for (let i = 0; i < sides.length; i++) {
			const v = computed(x, sides[i]) ?? '0px';
			if ($toNumber(ends_with(v, 'px') ? $sub(v, 0, v.length - 2) : v) !== 0) return false;
		}
	const box = block_around(stop.node),
		side = computed(box, 'text-align') ?? 'start';
	return computed(box, 'direction') === 'ltr' && (side === 'start' || side === 'left');
}
/** Moves the caret to another line, or to an end of its own. Where that is is for the layout to say, but not whether it moves. */
function move_by_line(name, stops, now, shift, alone, from) {
	const s = page.selection,
		back = name === 'ArrowUp' || name === 'PageUp' || name === 'Home',
		next = stops[now + (back ? -1 : 1)],
		stays = next === undefined || ((name === 'Home' || name === 'End') && next.line !== stops[now].line);
	if (stays && (shift || alone)) return;
	const paged = name === 'PageUp' || name === 'PageDown';
	if (paged && stops[stops.length - 1].line < 20 && fits_a_page(stops)) {
		const to = back ? stops[0] : stops[stops.length - 1];
		select_by_key(s, shift ? (s.$meant?.from ?? (s.$backwards ? s.$range.$end : s.$range.$start)) : to, to);
		return;
	}
	const to = stop_on_line(name, stops, now, back);
	if (shift && alone && !paged && !fire(from.node, 'selectstart', Event, true, true)) return;
	if (to !== undefined) {
		select_by_key(s, shift ? (s.$meant?.from ?? (s.$backwards ? s.$range.$end : s.$range.$start)) : to, to);
		return;
	}
	s.$unplaced = !shift ? 'caret' : alone ? 'range' : 'some';
	if (alone) s.$backwards = shift && back;
	s.$told = [];
	tell_selection();
}

// The commands of WebDriver, under the names that testdriver.js has for them

/** Does the steps one after another, each as a task of its own. */
/** One command after another, even if the page does not wait for them. */
page.turn = undefined;
function in_turn(steps) {
	const before = page.turn,
		p = new_promise(),
		last = { __proto__: null, done: false, next: undefined };
	page.turn = last;
	const over = () => {
		last.done = true;
		last.next?.();
	};
	const go = (i) => {
		if (i === steps.length) {
			over();
			p.resolve(undefined);
			return;
		}
		const { f, wait } = steps[i];
		start_timer(
			() => {
				try {
					f();
				} catch (e) {
					over();
					p.reject(e);
					return;
				}
				go(i + 1);
			},
			wait,
			[],
			false
		);
	};
	if (before === undefined || before.done) go(0);
	else before.next = () => go(0);
	return p.promise;
}
const one_step = (f, wait = 0) => ({ __proto__: null, f, wait });
const needs_shift = (char) => {
	for (const plain in with_shift) if (with_shift[plain] === char) return true;
	return false;
};
/** A command is over when a frame has been drawn after it. */
const next_frame = { __proto__: null, f: () => {}, wait: 17 };
function type_keys(s, last) {
	const steps = [];
	// Keys like Shift stay down until the end, or until the character that lets go of them.
	const down = [],
		let_go = () => {
			while (down.length > 0) key_up($pop(down));
		};
	for (let i = 0; i < s.length; i = next_place(s, i)) {
		const char = $sub(s, i, next_place(s, i)),
			name = key_of(char).key;
		if (char === '\ue000') $push(steps, one_step(let_go));
		else if (name === 'Shift' || name === 'Control' || name === 'Alt' || name === 'Meta')
			$push(
				steps,
				one_step(() => {
					if (has(down, char)) {
						drop_from(down, char);
						key_up(char);
					} else {
						$push(down, char);
						key_down(char);
					}
				})
			);
		else {
			// Capitals and the like take the Shift key.
			let shift = false;
			$push(
				steps,
				one_step(() => {
					shift = page.hand.held.Shift !== true && needs_shift(char);
					if (shift) key_down('\ue008');
					key_down(char);
				})
			);
			$push(
				steps,
				one_step(() => {
					key_up(char);
					if (shift) key_up('\ue008');
				})
			);
		}
	}
	$push(steps, one_step(let_go));
	$push(steps, last);
	return steps;
}
function action_steps(sources, last) {
	// Clicks of another list of actions do not count towards a double click.
	const steps = [
		one_step(() => {
			page.hand.last = null;
		})
	];
	let most = 0;
	for (let i = 0; i < sources.length; i++) most = $max(most, sources[i].actions.length);
	for (let tick = 0; tick < most; tick++) {
		let wait = 0;
		for (let i = 0; i < sources.length; i++) {
			const source = sources[i],
				a = source.actions[tick];
			if (a === undefined) continue;
			const type = source.type === 'pointer' ? (source.parameters?.pointerType ?? 'mouse') : undefined;
			wait = $max(wait, a.duration ?? 0);
			if (type === 'touch') {
				if (starts_with(a.type, 'pointer'))
					$push(
						steps,
						one_step(() => use_finger(i, a))
					);
				continue;
			}
			if (type !== undefined)
				$push(
					steps,
					one_step(() => take_up(type))
				);
			if (a.type === 'pointerMove')
				$push(
					steps,
					one_step(() => {
						if (is_element(a.origin)) mouse_move(a.origin, undefined, undefined, a.x, a.y);
						else if (a.origin === 'pointer' && page.hand.x === undefined) $refuse('layout');
						else {
							const x = a.x + (a.origin === 'pointer' ? page.hand.x : 0),
								y = a.y + (a.origin === 'pointer' ? page.hand.y : 0);
							mouse_move(element_at(x, y), x, y, 0, 0);
						}
					})
				);
			else if (a.type === 'pointerDown')
				$push(
					steps,
					one_step(() => {
						if (page.hand.over === null) settle_mouse(root_element(page.document));
						mouse_down(a.button ?? 0);
					})
				);
			else if (a.type === 'pointerUp')
				$push(
					steps,
					one_step(() => mouse_up(a.button ?? 0))
				);
			else if (a.type === 'keyDown')
				$push(
					steps,
					one_step(() => key_down(a.value))
				);
			else if (a.type === 'keyUp')
				$push(
					steps,
					one_step(() => key_up(a.value))
				);
			else if (a.type === 'scroll')
				$push(
					steps,
					one_step(() => turn_wheel(a))
				);
		}
		if (wait > 0)
			$push(
				steps,
				one_step(() => {}, wait)
			);
	}
	$push(steps, last);
	return steps;
}
function element_at(x, y) {
	const f = page.layout?.hit;
	return f === undefined ? $refuse('layout') : f(x, y);
}
function turn_wheel(a) {
	const at = is_element(a.origin) ? element_hit(a.origin) : element_at(a.x, a.y);
	if (
		fire(
			at,
			'wheel',
			WheelEvent,
			true,
			true,
			with_keys({
				__proto__: null,
				deltaX: a.deltaX ?? 0,
				deltaY: a.deltaY ?? 0,
				clientX: UNPLACED,
				clientY: UNPLACED,
				screenX: UNPLACED,
				screenY: UNPLACED
			}),
			true
		) &&
		page.layout === undefined
	)
		$refuse('layout');
}
const drive = (command, rest) => {
	page.tool_drags ??= true;
	switch (command) {
		case 'real_drags':
			page.tool_drags = false;
			return in_turn([next_frame]);
		case 'get_computed_role':
			return new_resolved(computed_role(element_of(rest[0])));
		case 'get_computed_name':
		case 'get_computed_label':
			return new_resolved(computed_name(element_of(rest[0])));
		case 'click':
			return in_turn([
				one_step(() => {
					take_up('mouse');
					mouse_move(rest[0]);
					page.hand.last = null;
				}),
				one_step(() => mouse_down(0)),
				one_step(() => {
					mouse_up(0);
					page.hand.last = null;
				}),
				next_frame
			]);
		case 'send_keys':
			if (page.focused !== rest[0]) focus_element(rest[0]);
			return in_turn(type_keys(rest[1], next_frame));
		case 'action_sequence':
			return in_turn(action_steps(rest[0], next_frame));
		case 'fill':
			return in_turn([
				one_step(() => {
					const e = rest[0];
					focus_element(e);
					if (!is_text_field(e)) {
						e.$dirty = true;
						set_value(e, clean_value(e, input_type(e), rest[1]));
						fire(e, 'input', Event, true, false, undefined, true);
						fire(e, 'change', Event, true);
						return;
					}
					move_caret(e, 0, field_text(e).length);
					if (rest[1] === '') erase(e, true);
					else type_text(e, rest[1]);
				})
			]);
		case 'select':
			// As if a person had chosen it, without the clicks. That is what Playwright does.
			return in_turn([
				one_step(() => {
					const s = rest[0],
						list = options_in(s);
					for (let i = 0; i < list.length; i++) if (option_value(list[i]) === rest[1]) return choose_by_person(s, list[i]);
					$refuse('the command select');
				})
			]);
		case 'type':
			return in_turn([
				one_step(() => {
					const e = key_target();
					if (is_text_field(e)) type_text(e, rest[0]);
				})
			]);
	}
	return $refuse(`the command ${command}`);
};
