// What a person can do with the keyboard: type, press keys, go to another element with Tab, and choose from a list.

/** The keys that are always tried where somebody listens for keys. A spec names others in `presses`. */
const usual_keys = ['Enter', ' ', 'Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'],
	char_of_key = { __proto__: null };
for (const char in named_keys) char_of_key[named_keys[char].key] ??= char;

/** Keys that do something to an element by themselves, although nobody listens for keys. */
function keys_that_work(e) {
	if (is_control(e) && is_disabled(e)) return [];
	if (is_html(e, 'select')) return ['ArrowDown', 'ArrowUp', 'Enter'];
	if (is_html(e, 'textarea')) return [];
	if (is_html(e, 'input')) {
		switch (input_type(e)) {
			case 'checkbox':
				return [' ', 'Enter'];
			case 'radio':
				return [' ', 'ArrowDown', 'ArrowUp', 'Enter'];
			case 'range':
				return ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'];
			case 'number':
				return ['ArrowUp', 'ArrowDown', 'Enter'];
		}
		return ['Enter'];
	}
	return has_activation(e) || click_matters(e) ? ['Enter'] : [];
}
/** Fields that keep the focus in a state, because of what is typed next. */
const keeps_focus = (e) => is_text_field(e) || is_editable(e) || has_parts(e) || is_html(e, 'select');
const is_beginning = (s) => {
	const all = search.parts.types ?? [];
	for (let i = 0; i < all.length; i++) if (starts_with(all[i], s)) return true;
	return false;
};
/** What can be typed so that a field has the beginning of one of the texts that the spec declares, and taking something away. */
function steps_of_typing(list, e) {
	if (!is_text_field(e) || not_editable(e)) return;
	const s = field_text(e),
		before = $sub(s, 0, e.$select[0]),
		after = $sub(s, e.$select[1], s.length),
		all = search.parts.types ?? [],
		done = { __proto__: null };
	for (let i = 0; i < all.length; i++) {
		if (!starts_with(all[i], before) || all[i].length === before.length) continue;
		const char = $sub(all[i], before.length, next_place(all[i], before.length));
		if (done[char] === true || !is_beginning(before + char + after)) continue;
		done[char] = true;
		$push(list, { do: 'key', key: char === '\n' ? 'Enter' : char, on: told_field(e) });
	}
	if (s !== '') $push(list, { do: 'key', key: 'Backspace', on: told_field(e) });
}
const told_field = (e) => {
	const name = get_attribute(e, 'name') ?? get_attribute(e, 'id') ?? get_attribute(e, 'placeholder') ?? '';
	return keeps_focus(e) ? `<${e.$local}>${name === '' ? '' : ` ${name}`}` : told_element(e);
};
function steps_of_choosing(list, s, at) {
	const all = options_in(s);
	for (let i = 0; i < all.length; i++)
		if (can_be_chosen(all[i]) && i !== chosen_index(s)) {
			const step = { do: 'choose', value: short_text(all[i].textContent), which: i, on: told_field(s) };
			if (at !== undefined) step.at = at;
			$push(list, step);
		}
}
function steps_with_keys(list) {
	if (search.key !== null) {
		$push(list, { do: 'let go', key: search.key });
		// Who holds a key down presses it again and again.
		if (!$unseen(KEYS)) $push(list, { do: 'repeat', key: search.key });
		return;
	}
	const e = page.focused,
		presses = search.parts.presses ?? [];
	// The list of a select is open. Nothing else gets keys then.
	if (e !== null && e.$picker === true) {
		if (!search.down) steps_of_choosing(list, e);
		return;
	}
	const step = (key, x, at) => {
		const s = { do: 'key', key, on: x === null ? 'the page' : told_field(x) };
		if (at !== undefined) s.at = at;
		for (let i = 0; i < list.length; i++) if (list[i].do === 'key' && list[i].key === key && list[i].at === at) return;
		$push(list, s);
	};
	if (e !== null) steps_of_typing(list, e);
	const closes =
		closing_groups().length > 0 ||
		page.dialogs.length > 0 ||
		page.popovers.length > 0 ||
		page.hints.length > 0 ||
		page.fullscreen !== null;
	if (closes) step('Escape', e);
	if (!$unseen(FOCUS)) {
		$push(list, { do: 'key', key: 'Tab', on: e === null ? 'the page' : told_field(e) });
		$push(list, { do: 'key', key: 'Shift+Tab', on: e === null ? 'the page' : told_field(e) });
		if (e !== null) {
			const all = keys_that_work(e);
			for (let i = 0; i < all.length; i++) step(all[i], e);
		}
		if ($unseen(KEYS)) return;
		for (let i = 0; i < usual_keys.length; i++) step(usual_keys[i], e);
		for (let i = 0; i < presses.length; i++) step(presses[i], e);
		return;
	}
	// Nobody looks at the focus, so going somewhere and pressing a key there is one step.
	const stops = tab_stops();
	// What gets the focus only by a click or from the program can hear keys as well. Then it matters where the focus is.
	each_element((x) => {
		if (!is_focusable(x) || has(stops, x) || (is_html(x, 'input') && input_type(x) === 'radio')) return;
		if (!$unseen(KEYS) || keys_that_work(x).length > 0) $seen(FOCUS);
	});
	let leaves = false;
	for (let i = 0; i < stops.length; i++) {
		const x = stops[i],
			at = x === e ? undefined : path_of(x);
		if (x !== e && keeps_focus(x)) $push(list, { do: 'tab', on: told_field(x), at });
		else if (x !== e) leaves = true;
		const all = keys_that_work(x);
		for (let k = 0; k < all.length; k++) step(all[k], x, at);
		if (is_html(x, 'select') && pops_up(x)) steps_of_choosing(list, x, at ?? path_of(x));
	}
	// What is typed in a field can count only when the focus goes somewhere else.
	if (e !== null && keeps_focus(e)) $push(list, { do: 'tab', on: 'something else' });
}
/** Goes on with Tab until an element has the focus. */
function tab_to(at) {
	let to = null;
	each_element((e) => {
		if (to === null && path_of(e) === at) to = e;
	});
	for (let i = 2 * tab_stops().length + 2; i > 0 && page.focused !== to; i--) tab_from(false);
	return page.focused === to;
}
const held_keys = set_of('Shift Control Alt Meta');
function do_key(step) {
	if (step.do === 'let go') {
		search.key = null;
		key_up(char_of_key[step.key] ?? step.key);
		return;
	}
	if (step.do === 'repeat') {
		key_down(char_of_key[step.key] ?? step.key, true);
		return;
	}
	if (step.do === 'tab' && step.at === undefined) {
		move_focus(null);
		page.start = null;
		return;
	}
	if (step.at !== undefined && !tab_to(step.at)) return;
	if (step.do === 'tab') return;
	if (step.do === 'choose') {
		const s = page.focused;
		s.$picker = undefined;
		choose_by_person(s, options_in(s)[step.which]);
		return;
	}
	const parts = step.key === '+' ? ['+'] : split(step.key, '+'),
		key = parts[parts.length - 1],
		char = char_of_key[key] ?? key,
		held = [];
	for (let i = 0; i < parts.length - 1; i++) {
		if (held_keys[parts[i]] !== true) $refuse(`presses: ${step.key}`);
		$push(held, char_of_key[parts[i]]);
		key_down(held[i]);
	}
	key_down(char);
	// While nobody listens for it, it makes no difference when a key is let go. Only the space bar does something then.
	const halves = !$unseen(KEY_UP) || (key === ' ' && !($unseen(KEYS) && $unseen(MOUSE) && $unseen(PRESS)));
	if (halves && held.length === 0) {
		search.key = key;
		return;
	}
	if (halves) $seen(FINER);
	key_up(char);
	while (held.length > 0) key_up($pop(held));
}

/** What a person could do with keys that no step does. */
function unheard_keys(unheard) {
	if (search.never.keys) return;
	each_element((e) => {
		if (is_text_field(e) ? search.parts.types === undefined && !not_editable(e) : has_parts(e) || is_editable(e))
			unheard[`what is typed into ${told_field(e)}`] = true;
		if (is_html(e, 'input') && (input_type(e) === 'file' || input_type(e) === 'color'))
			unheard[`what is chosen for ${told_field(e)}`] = true;
	});
}
function keys_assumed(list) {
	if (search.never.keys) return;
	const { types, presses } = search.parts;
	if (types !== undefined) $push(list, `nobody types anything but the beginning of ${joined(types, ' or ')}`);
	if (!$unseen(KEYS))
		$push(
			list,
			`no keys are pressed but Tab, ${joined(usual_keys, ', ')}${presses === undefined ? '' : `, ${joined(presses, ', ')}`}, and one at a time`
		);
}
