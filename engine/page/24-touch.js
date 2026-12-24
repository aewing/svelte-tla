// Fingers and pens, as the pinned Chrome takes them.
//
// A pen is like a mouse that has a pointer of its own. A finger has pointer and touch events while it is on the page. When
// it goes up without having moved, the browser makes the events of a mouse and a click out of it.
//
// A finger is thick: when nothing answers where it goes down, Chrome takes something close to it that does.

const Touch = new_interface(
	'Touch',
	null,
	function (init) {
		init = dictionary(init, 'TouchInit');
		if (init.identifier === undefined)
			type_failure(
				"Failed to construct 'Touch': Failed to read the 'identifier' property from 'TouchInit': Required member is undefined."
			);
		if (init.target === undefined)
			type_failure(
				"Failed to construct 'Touch': Failed to read the 'target' property from 'TouchInit': Required member is undefined."
			);
		if (!is_target(init.target))
			type_failure(
				"Failed to construct 'Touch': Failed to read the 'target' property from 'TouchInit': Failed to convert value to 'EventTarget'."
			);
		const values = { __proto__: null };
		for (let i = 0; i < touch_numbers.length; i++) values[touch_numbers[i]] = double(init[touch_numbers[i]] ?? 0);
		return new_touch(proto_for(this, Touch), long(init.identifier), init.target, values);
	},
	{
		get identifier() {
			return touch_of(this).$finger;
		},
		get target() {
			return touch_of(this).$target;
		}
	},
	1
);
const touch_numbers = [
	'screenX',
	'screenY',
	'clientX',
	'clientY',
	'pageX',
	'pageY',
	'radiusX',
	'radiusY',
	'rotationAngle',
	'force'
];
for (let i = 0; i < touch_numbers.length; i++) {
	const key = touch_numbers[i];
	add_accessor(Touch.prototype, key, function () {
		const v = touch_of(this).$places[key];
		return v === UNPLACED ? $refuse('layout') : v;
	});
}
const touch_of = (x) => ($isObject(x) && x.$places !== undefined ? x : illegal());
function new_touch(proto, id, target, places) {
	const t = $make(proto, 'Plain');
	t.$finger = id;
	t.$target = target;
	t.$places = places;
	return t;
}
const touch_list = { __proto__: null, kind: 'TouchList', length: (t) => t.$about.length, at: (t, i) => t.$about[i] };
const TouchList = new_interface('TouchList', null, null, {
	get length() {
		return list_for(this, 'TouchList').$about.length;
	},
	item(index) {
		return item_of(list_for(this, 'TouchList'), index);
	}
});
list_iteration(TouchList);
const touches_in = (name) => (x) =>
	sequence(x, (t) =>
		$isObject(t) && t.$places !== undefined
			? t
			: type_failure(
					`Failed to construct 'TouchEvent': Failed to read the '${name}' property from 'TouchEventInit': Failed to convert value to 'Touch'.`
				)
	);
const TouchEvent = event_interface(
	'TouchEvent',
	UIEvent,
	{
		...modifiers,
		changedTouches: [touches_in('changedTouches'), LIST, true],
		targetTouches: [touches_in('targetTouches'), LIST, true],
		touches: [touches_in('touches'), LIST, true]
	},
	{
		get touches() {
			return touches_seen(this, 'touches');
		},
		get targetTouches() {
			return touches_seen(this, 'targetTouches');
		},
		get changedTouches() {
			return touches_seen(this, 'changedTouches');
		}
	}
);
/** Whoever is told outside of a shadow tree sees that its host was touched, and not what is in it. */
function touches_seen(e, name) {
	const all = event_of(e).$init?.[name] ?? illegal(),
		at = e.$current ?? null,
		root = is_node(at) ? root_of(at) : null;
	e.$seen_touches ??= [];
	for (let i = 0; i < e.$seen_touches.length; i++) {
		const s = e.$seen_touches[i];
		if (s.name === name && s.root === root) return s.list;
	}
	const list = [];
	for (let i = 0; i < all.length; i++) {
		const t = all[i],
			to = is_node(t.$target) ? retarget(t.$target, root ?? page.document) : t.$target;
		$push(list, to === t.$target ? t : new_touch(Touch.prototype, t.$finger, to, t.$places));
	}
	const made = new_list(TouchList, touch_list, list);
	$push(e.$seen_touches, { __proto__: null, name, root, list: made });
	return made;
}

/** The fingers that touch the page, in the order in which they came. */
page.fingers = [];
/** Those of a person who acts for a test, by the number of the source. */
page.hand.sources = [];
/** The last tap, and whether the last finger flicked something that does not scroll. */
page.hand.tapped = null;
page.hand.flicked = false;

/** Takes the mouse or the pen into the hand. */
function take_up(type) {
	const hand = page.hand;
	if (hand.by.type === type) return;
	if (hand.buttons !== 0) $refuse('a mouse and a pen at once');
	hand.under = null;
	if (type === 'mouse') hand.by = page.pointers[1];
	else if (type === 'pen') {
		if (hand.pen === null) {
			hand.pen = new_pointer(page.next_pointer++, 'pen', true);
			page.pointers[hand.pen.id] = hand.pen;
		}
		hand.by = hand.pen;
	} else $refuse(`a pointer of the type ${type}`);
}

/** Which ways a finger may scroll or zoom from an element: some of the letters x, y and z. */
function pans_of(e) {
	let x = true,
		y = true,
		zoom = true;
	for (let around = e, inner = null; around !== null; inner = around, around = parent_shown(around)) {
		// What an element allows ends at what scrolls around it, but not for zooming.
		const v = computed(around, 'touch-action') ?? 'auto';
		if (inner !== null && (scrolls_by(around, 'x') || scrolls_by(around, 'y'))) break;
		if (v === 'auto' || v === 'manipulation') continue;
		const all = words(v);
		if (!has(all, 'pan-x')) {
			if (has(all, 'pan-left') || has(all, 'pan-right')) $refuse('touch-action in one direction');
			x = false;
		}
		if (!has(all, 'pan-y')) {
			if (has(all, 'pan-up') || has(all, 'pan-down')) $refuse('touch-action in one direction');
			y = false;
		}
		if (!has(all, 'pinch-zoom')) zoom = false;
	}
	return `${x ? 'x' : ''}${y ? 'y' : ''}${zoom ? 'z' : ''}`;
}
const scrolls_by = (e, axis) => {
	const v = computed(e, `overflow-${axis}`) ?? 'visible';
	return v === 'auto' || v === 'scroll' || v === 'overlay';
};
/** Whether a listener could keep a finger from scrolling. Without one the browser does not wait for the page. */
function may_hold_finger(e) {
	for (
		let x = e;
		x !== null;
		x = x === page.window ? null : x === page.document ? page.window : (slot_of(x) ?? x.$parent ?? x.$host ?? null)
	) {
		const list = x.$listeners;
		if (list === null || list === undefined) continue;
		for (let i = 0; i < list.length; i++)
			if ((list[i].type === 'touchstart' || list[i].type === 'touchmove') && !list[i].passive) return true;
	}
	return false;
}

/** How far a place is from another: [x, y], or undefined if they are not at the same element. */
function way_between(from, to) {
	if (from.x !== undefined && to.x !== undefined) return [to.x - from.x, to.y - from.y];
	if (from.origin !== null && from.origin === to.origin) return [to.dx - from.dx, to.dy - from.dy];
	return undefined;
}
/** A finger that moves less than this still taps. */
const FINGER_SLOP = 15;
const is_far = (way) => way[0] * way[0] + way[1] * way[1] > FINGER_SLOP * FINGER_SLOP;
function has_moved_far(from, to) {
	const way = way_between(from, to);
	if (way !== undefined) return is_far(way);
	// Two elements of which none is in the other are at least a line apart, unless they are on the same one.
	const a = from.origin,
		b = to.origin;
	if (a === null || b === null || contains_through_shadows(a, b) || contains_through_shadows(b, a) || !is_tall(a) || !is_tall(b))
		$refuse('layout');
	return true;
}
function is_tall(e) {
	const d = computed(e, 'display') ?? 'inline',
		size = dimension(computed(e, 'font-size') ?? '16px');
	return d !== 'inline' && d !== 'inline-block' && d !== 'contents' && size !== undefined && size.unit === 'px' && size.n >= 14;
}
const answering_types = set_of('click mousedown mouseup mousemove mouseover mouseout');
/** Whether a tap at an element does something, as far as the browser knows. */
function answers(e) {
	const list = e.$listeners;
	if (list !== null) for (let i = 0; i < list.length; i++) if (answering_types[list[i].type] === true) return true;
	return (
		is_control(e) ||
		is_html(e, 'label') ||
		(is_html(e, 'option') ? !is_disabled(e) : is_focusable(e)) ||
		is_editable(e) ||
		(is_html(e, 'summary') && activated.summary(e))
	);
}
/** The element that a finger touches at a place. */
function hit_by_finger(place) {
	const e = place.x !== undefined ? element_at(place.x, place.y) : place.origin;
	if (!is_connected(e) || !is_shown(e)) $refuse('layout');
	const hit = place.x !== undefined ? e : element_hit(e),
		root = root_element(page.document),
		body = body_of(page.document);
	if (!(is_html(hit, 'option') && is_disabled(hit)))
		for (let x = hit; x !== null && x !== root && x !== body; x = parent_shown(x)) if (answers(x)) return hit;
	const wide = place.x === undefined && place.dx === 0 && place.dy === 0 && is_wide(hit);
	if (page.feels || answers_near(page.document, hit, wide)) $refuse('layout');
	return hit;
}
/** Whether something below `n`, or in a shadow tree there, answers and could be close to the middle of `e`. */
function answers_near(n, e, wide) {
	for (let i = 0; i < 2; i++)
		for (let x = i === 0 ? n.$first : (n.$shadow?.$first ?? null); x !== null; x = x.$after)
			if (
				x.$node === 1 &&
				((x !== root_element(page.document) && !is_html(x, 'body') && answers(x) && is_shown(x) && !(wide && is_beside(x, e))) ||
					answers_near(x, e, wide))
			)
				return true;
	return false;
}
/** Whether an element is surely so large that a finger in its middle reaches nothing around it. */
function is_wide(e) {
	const p = parent_shown(e);
	return (
		e.$ns === HTML &&
		p !== null &&
		computed(e, 'display') === 'block' &&
		has(['block', 'list-item'], computed(p, 'display')) &&
		at_least(e, 'width', 40) &&
		at_least(e, 'height', 40) &&
		styled_as(e, 'max-width', 'none') &&
		styled_as(e, 'max-height', 'none')
	);
}
function at_least(e, name, n) {
	const d = dimension(computed(e, name) ?? 'auto');
	return d !== undefined && d.unit === 'px' && d.n >= n;
}
/** Whether `x` is in its own place of the page's flow, and that is not in `e`. */
function is_beside(x, e) {
	if (contains_through_shadows(e, x)) return false;
	for (let i = 0; i < 2; i++)
		for (let y = i === 0 ? x : e; y !== null; y = parent_shown(y))
			if (
				!styled_as(y, 'position', 'static') ||
				!styled_as(y, 'transform', 'none') ||
				!styled_as(y, 'float', 'none') ||
				$charCode(computed(y, 'margin-top') ?? '0', 0) === 45 ||
				$charCode(computed(y, 'margin-bottom') ?? '0', 0) === 45
			)
				return false;
	return true;
}

function finger_event(f, type, target, button, values = undefined, bubbles = true) {
	const { hand } = page,
		down = type !== 'click' && f.touches,
		init = with_keys({ __proto__: null, button, ...values });
	init.buttons = down ? 1 : 0;
	init.pointerId = f.p.id;
	init.pointerType = 'touch';
	init.isPrimary = f.p.primary;
	// How large and how firm a finger is nobody knows.
	init.width = init.height = down ? UNPLACED : 1;
	init.pressure = down ? UNPLACED : 0;
	init.clientX = init.screenX = f.place.x ?? UNPLACED;
	init.clientY = init.screenY = f.place.y ?? UNPLACED;
	const near = type === 'pointerenter' || type === 'pointerleave',
		stays = near || type === 'pointercancel' || type === 'gotpointercapture' || type === 'lostpointercapture';
	hand.acting = f;
	return fire(target, type, PointerEvent, bubbles, !stays, init, !near);
}
const place_on_page = (at, axis) =>
	at === undefined || ($seen(SCROLLED), page.scroll === lost_scroll) ? UNPLACED : at + page.scroll[axis];
function touch_event(f, type, cancelable) {
	const all = [],
		here = [];
	// Each list has its own.
	const of_finger = (g) =>
		new_touch(Touch.prototype, g.id, g.target, {
			__proto__: null,
			screenX: g.place.x ?? UNPLACED,
			screenY: g.place.y ?? UNPLACED,
			clientX: g.place.x ?? UNPLACED,
			clientY: g.place.y ?? UNPLACED,
			pageX: place_on_page(g.place.x, 'x'),
			pageY: place_on_page(g.place.y, 'y'),
			radiusX: UNPLACED,
			radiusY: UNPLACED,
			rotationAngle: UNPLACED,
			force: UNPLACED
		});
	for (let i = 0; i < page.fingers.length; i++) {
		const g = page.fingers[i];
		if (g === f && type === 'touchend') continue;
		$push(all, of_finger(g));
		if (g.target === f.target) $push(here, of_finger(g));
	}
	return fire(
		f.target,
		type,
		TouchEvent,
		true,
		cancelable,
		with_keys({ __proto__: null, touches: all, targetTouches: here, changedTouches: [of_finger(f)] }),
		true
	);
}
const crossing_by = (f, button) => (target, type, relatedTarget, bubbles) =>
	finger_event(f, type, target, button, { __proto__: null, relatedTarget }, bubbles);

function use_finger(source, a) {
	const { sources } = page.hand;
	while (sources.length <= source) $push(sources, { __proto__: null, place: null, finger: null });
	const s = sources[source];
	if (a.type === 'pointerMove') {
		const last = s.place;
		if (is_element(a.origin)) s.place = new_place(a.origin, undefined, undefined, a.x, a.y);
		else if (a.origin !== 'pointer') s.place = new_place(null, a.x, a.y, 0, 0);
		else if (last === null) $refuse('layout');
		else if (last.x !== undefined) s.place = new_place(null, last.x + a.x, last.y + a.y, 0, 0);
		else s.place = new_place(last.origin, undefined, undefined, last.dx + a.x, last.dy + a.y);
		if (s.finger !== null) finger_move(s.finger, s.place);
	} else if (a.type === 'pointerDown') s.finger = finger_down(s.place ?? new_place(null, 0, 0, 0, 0));
	else if (a.type === 'pointerUp' && s.finger !== null) {
		const f = s.finger;
		s.finger = null;
		finger_up(f);
	}
}
const new_place = (origin, x, y, dx, dy) => ({ __proto__: null, origin, x, y, dx, dy });

function finger_down(place) {
	const e = hit_by_finger(place),
		p = new_pointer(page.next_pointer++, 'touch', page.fingers.length === 0),
		f = {
			__proto__: null,
			p,
			id: 0,
			start: place,
			place,
			target: e,
			since: $now(),
			moved: 0,
			touches: true,
			// Only a finger that was alone all the time taps.
			alone: page.fingers.length === 0,
			quiet: false,
			far: false,
			scrolls: false,
			prevented: false,
			kept: false,
			sealed: false,
			dismiss: null,
			dismiss_dialog: null
		};
	for (let i = 0; i < page.fingers.length; i++) {
		page.fingers[i].alone = false;
		if (page.fingers[i].id === f.id) {
			f.id++;
			i = -1;
		}
	}
	page.pointers[p.id] = p;
	$push(page.fingers, f);
	pointer_over(p, e, crossing_by(f, 0));
	// A finger belongs to what it touches until it goes up, unless the page says otherwise.
	p.next = e;
	f.quiet = !finger_event(f, 'pointerdown', e, 0);
	f.dismiss = popover_hit(e);
	f.dismiss_dialog = dialog_hit(e);
	// What is there now depends on the layout.
	if (!is_connected(e)) $refuse('layout');
	f.pans = pans_of(e);
	f.prevented = !touch_event(f, 'touchstart', may_hold_finger(e));
	return f;
}
/** Who is told about a finger now. */
function settle_finger(f, button) {
	const { p } = f;
	let under = p.next;
	if (under === null) {
		const way = way_between(f.start, f.place);
		if (way === undefined || way[0] !== 0 || way[1] !== 0) {
			if (f.place.x === undefined && (f.place.dx !== 0 || f.place.dy !== 0)) $refuse('layout');
			under = hit_by_finger(f.place);
		} else if (is_connected(f.target)) under = f.target;
		else $refuse('layout');
	}
	return settle_pointer(p, under, crossing_by(f, button));
}
/** One finger that stays where it is chooses a word or opens a menu. */
function long_press(f) {
	if (f.alone && !f.far && !f.prevented && $now() - f.since >= 500) $refuse('layout');
}
function finger_move(f, place) {
	long_press(f);
	f.place = place;
	f.moved = $now();
	if (!f.far && has_moved_far(f.start, place)) f.far = true;
	if (f.scrolls) {
		touch_event(f, 'touchmove', false);
		return;
	}
	finger_event(f, 'pointermove', settle_finger(f, -1), -1);
	if (!f.far && !f.prevented) return;
	const go_on = touch_event(f, 'touchmove', !f.sealed && may_hold_finger(f.target));
	if (f.prevented || f.sealed) return;
	if (!go_on) {
		f.kept = true;
		return;
	}
	if (starts_scrolling(f)) cancel_finger(f);
	else if (!f.kept) f.sealed = true;
}
/** Whether the browser takes the movement for scrolling, even if nothing there can scroll. */
function starts_scrolling(f) {
	if (!f.alone) return f.pans === '' ? false : $refuse('layout');
	const x = $indexOf(f.pans, 'x', 0) >= 0,
		y = $indexOf(f.pans, 'y', 0) >= 0;
	if (x === y) return x;
	const way = way_between(f.start, f.place);
	if (way === undefined) $refuse('layout');
	const across = way[0] * way[0] - way[1] * way[1];
	return across === 0 ? $refuse('layout') : across > 0 === x;
}
function leave_finger(f) {
	const { p } = f,
		send = crossing_by(f, 0);
	p.next = null;
	end_capture(p, send);
	pointer_over(p, null, send);
	delete page.pointers[p.id];
}
function cancel_finger(f) {
	const to = f.p.now ?? last_over(f.p);
	f.touches = false;
	f.scrolls = true;
	finger_event(f, 'pointercancel', to, 0);
	leave_finger(f);
	may_have_scrolled(f.target);
}
function finger_up(f) {
	const { fingers } = page;
	long_press(f);
	f.touches = false;
	let to = null;
	if (!f.scrolls) {
		to = settle_finger(f, 0);
		acted();
		finger_event(f, 'pointerup', to, 0);
		leave_finger(f);
	}
	const go_on = touch_event(f, 'touchend', !f.scrolls && !f.sealed);
	drop_from(fingers, f);
	const { flicked } = page.hand;
	page.hand.flicked = f.far && !f.scrolls && !f.prevented && !f.kept && $now() - f.moved < 100;
	if (!go_on || !f.alone || f.far || f.prevented) return;
	// Chrome takes the next tap for the one that stops the movement, and tells nobody.
	if (flicked) $refuse('a tap after a flick');
	tap(f, to);
}
/** The events of a mouse that a tap has, all at once. `to` is where the pointer went up. */
function tap(f, to) {
	const hand = page.hand,
		e = hit_by_finger(f.start),
		before = hand.tapped,
		since = before === null ? Infinity : f.since - before.time,
		by = hand.by,
		place = hand.place,
		{ x, y, under } = hand;
	if (!is_there(f.target) || hand.buttons !== 0) $refuse('layout');
	page.pressed = e;
	// It is shown as pressed for a moment.
	const shown = (hand.shown_press = { __proto__: null });
	start_timer(
		() => {
			if (hand.shown_press === shown) page.pressed = null;
		},
		150,
		[],
		false
	);
	if (tap_in_box(e)) return;
	const soon = since < 400,
		again = soon && before.target === e && tapped_there(before.place, f.start);
	hand.finger = f;
	hand.by = f.p;
	hand.x = f.place.x;
	hand.y = f.place.y;
	hand.quiet = f.quiet;
	hand.dismiss = f.dismiss;
	hand.dismiss_dialog = f.dismiss_dialog;
	hand.count = again ? before.count + 1 : 1;
	// Two rows of a list can be so near to each other that tapping both is tapping twice.
	if (soon && !again && is_heard(e, 'dblclick')) $refuse('layout');
	if (again && since > 350) $refuse('a second tap that is almost too late');
	hand.last = null;
	hand.tapped = { __proto__: null, target: e, time: $now(), place: f.start, count: hand.count };
	try {
		mouse_over(e);
		if (!is_there(e)) $refuse('layout');
		if (!f.quiet) mouse_event(e, 'mousemove', false, { __proto__: null, button: 0 });
		if (!is_there(e)) $refuse('layout');
		hand.buttons = 1;
		press_mouse(0);
		hand.buttons = 0;
		if (!is_there(e)) $refuse('layout');
		release_mouse(e, 0, f.quiet, true, to, false);
		if (!is_there(e)) {
			// Under an option of a list that closed is its select.
			const s = is_html(e, 'option') ? nearest_select(e) : null;
			if (s !== null && is_there(s)) page.hovered = s;
			else page.hover_lost = true;
		}
	} finally {
		hand.buttons = 0;
		hand.finger = null;
		hand.by = by;
		hand.x = x;
		hand.y = y;
		hand.place = place;
		hand.under = under;
		hand.press = null;
		hand.stretches = hand.quiet = false;
	}
}
const tapped_there = (from, to) => {
	const way = way_between(from, to);
	return way !== undefined && way[0] * way[0] + way[1] * way[1] <= 400;
};
/** A tap in a list box of the system chooses an option, or gives it back if there can be several. No event of a mouse comes. */
function tap_in_box(e) {
	const s = is_html(e, 'select') ? e : nearest_select(e);
	if (s === null || !is_list_box(s) || is_page_drawn(s) || is_disabled(s)) return false;
	const o = nearest_option(e, s);
	if (o === null) $refuse('layout');
	if (!can_be_chosen(o)) return false;
	page.hovered = e;
	page.pointed = false;
	focus_element(s);
	if (!is_connected(o) || !can_be_chosen(o)) $refuse('layout');
	const all = options_in(s),
		several = has_attribute(s, 'multiple');
	s.$told = chosen_in(s);
	for (let i = 0; i < all.length; i++)
		if (all[i] === o) o.$selected = !several || !o.$selected;
		else if (!several) all[i].$selected = false;
	o.$dirty = true;
	if (!several) s.$shows = o;
	s.$goes_to = o;
	anchor_choice(s, o);
	tell_choice(s);
	return true;
}
