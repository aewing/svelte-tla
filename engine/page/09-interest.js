// Interest in links and buttons with `interestfor`: the mouse over one, or the focus on it, is told to its target after a
// while, and a target that is a popover is shown. The standard has no such thing yet. All here is as Chrome was seen to do it.
//
// What has interest knows it (`$interest`), and its target knows from whom (`$interest_from`). Chrome may lose the one without
// the other, as when an attribute changes, and goes on with what is left.

const InterestEvent = event_interface('InterestEvent', Event, {
	source: [
		(x) =>
			x === undefined || x === null
				? null
				: is_element(x)
					? x
					: type_failure(
							"Failed to construct 'InterestEvent': Failed to read the 'source' property from 'InterestEventInit': Failed to convert value to 'Element'."
						),
		null
	]
});

/** Everything that has interest now, the latest last, or null as long as no page has asked for any. */
page.interests = null;

for (const F of [HTMLAnchorElement, HTMLAreaElement, HTMLButtonElement, interfaces.SVGAElement])
	reflect(F, 'interestForElement:e=interestfor');

/** Whom interest in an element is told to, or null. */
const interest_target = (e) => ((is_html(e, 'button') ? !is_disabled(e) : is_link(e)) ? element_in(e, 'interestfor') : null);
const usual_delays = { __proto__: null, 'interest-delay-start': 0.25, 'interest-delay-end': 0.15 };
function interest_delay(e, name) {
	const v = computed(e, name) ?? 'normal';
	if (v === 'normal') return 1000 * usual_delays[name];
	return (
		1000 *
		(css_functions(v) ? $max(0, worked_out_time(e, v)) : (seconds_of(v) ?? $refuse(`interest invokers with ${name}: ${v}`)))
	);
}
function stop_gaining(e) {
	if (e.$gaining === undefined) return;
	stop_timer(e.$gaining);
	e.$gaining = undefined;
}
function stop_losing(e) {
	if (e.$losing === undefined) return;
	stop_timer(e.$losing);
	e.$losing = undefined;
}
/** The mouse or the focus leaves an element and all around it. */
function interest_leaves(from) {
	for (let x = from; x !== null; x = flat_parent(x)) {
		stop_gaining(x);
		if (x.$interest === true) lose_later(x);
		if (x.$interest_from !== undefined) keep_or_lose(x.$interest_from, lose_later, []);
	}
}
/** The mouse or the focus comes to an element. All around it that can have interest will. */
function interest_enters(to, by_focus) {
	for (let x = to; x !== null; x = flat_parent(x)) {
		stop_losing(x);
		if (x.$interest_from !== undefined) keep_or_lose(x.$interest_from, stop_losing, []);
		const hushed = x.$hushed === true && by_focus;
		if (x.$hushed === true) x.$hushed = undefined;
		if (!hushed && x.$node === 1 && x.$interest !== true) gain_later(x);
	}
}
/** What is in a target counts for whoever has interest in it, and so on for the targets that this one is in. */
function keep_or_lose(e, how, seen) {
	for (let x = e; x !== null; x = flat_parent(x)) {
		if (has(seen, x)) return;
		$push(seen, x);
		if (x.$interest === true) how(x);
		if (x.$interest_from !== undefined) keep_or_lose(x.$interest_from, how, seen);
	}
}
function gain_later(e) {
	const target = interest_target(e);
	if (target === null) return;
	stop_gaining(e);
	e.$gaining = start_timer(
		() => {
			e.$gaining = undefined;
			gain_interest(e, target);
		},
		interest_delay(e, 'interest-delay-start'),
		[],
		false
	);
}
function lose_later(e) {
	stop_losing(e);
	e.$losing = start_timer(
		() => {
			e.$losing = undefined;
			lose_interest(e, true);
		},
		interest_delay(e, 'interest-delay-end'),
		[],
		false
	);
}
function gain_interest(e, target) {
	const other = target.$interest_from;
	if (e.$interest === true || interest_target(e) !== target || other === e) return;
	if (other !== undefined && interest_target(other) !== null) {
		// Chrome stops with an error of its own here.
		if (other.$interest !== true) $refuse('interest invokers whose interestfor changed during interest');
		if (!lose_interest(other, true) || interest_target(e) !== target) return;
	}
	if (!fire(target, 'interest', InterestEvent, false, true, { source: e }, true)) return;
	e.$interest = true;
	e.$interest_in = target;
	target.$interest_from = e;
	$push(page.interests, e);
	if (popover_kind(target) === null || target.$popover_open === true) return;
	show_popover(target, false, e);
	if (target.$popover_open === true) target.$by_interest = true;
}
/** Gives false if the page keeps the interest. */
function lose_interest(e, cancelable) {
	const target = interest_target(e);
	if (target === null || target.$interest_from !== e) return true;
	if (!fire(target, 'loseinterest', InterestEvent, false, cancelable, { source: e }, true)) return false;
	if (interest_target(e) !== null) forget_interest(e, target);
	if (target.$by_interest === true && target.$popover_open === true) {
		target.$hushes = true;
		hide_popover(target, true, true, false, e);
		target.$hushes = undefined;
	}
	return true;
}
function forget_interest(e, target) {
	if (e.$interest !== true) return;
	e.$interest = undefined;
	stop_losing(e);
	drop_from(page.interests, e);
	if (target.$interest_from === e) target.$interest_from = undefined;
}
/** A popover that is a target closes. The interest in it goes, unless the page keeps it, though it closes nevertheless. */
function interest_hides(target, events) {
	const e = target.$interest_from,
		now = interest_target(e);
	if (now !== null && now !== target) return;
	target.$hushes = true;
	if (now === null || !events || fire(target, 'loseinterest', InterestEvent, false, true, { source: e }, true))
		forget_interest(e, target);
}
/** Escape ends all interest, the latest first. */
function end_interests() {
	const all = copy(page.interests);
	for (let i = all.length - 1; i >= 0; i--) if (all[i].$interest === true) lose_interest(all[i], false);
}
/** An element is no longer where it was in the page. */
function interest_parts(e) {
	const from = e.$interest_from;
	if (e.$interest === true) {
		const all = page.interests;
		e.$interest = undefined;
		stop_losing(e);
		drop_from(all, e);
		const target = e.$interest_in;
		if (target.$interest_from === e) target.$interest_from = undefined;
	}
	if (from !== undefined) {
		forget_interest(from, e);
		e.$interest_from = undefined;
	}
}
/** `interestfor` is another now, or the same again. */
function interest_changes(e, old) {
	page.interests ??= [];
	$seen(MOUSE | FOCUS);
	if (e.$interest !== true || old === null) return;
	const target = interest_target(e);
	// Chrome stops with an error of its own here.
	if (target !== null && target.$interest_from !== e) $refuse('interest invokers whose interestfor changed during interest');
	e.$interest = undefined;
	stop_losing(e);
	drop_from(page.interests, e);
	if (target !== null) target.$interest_from = undefined;
}
