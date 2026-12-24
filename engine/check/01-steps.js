// What engine/explore.blood asks of the library: which steps a page can take next, to take one, and whether what is declared
// about the component still holds. Everything here is a part of the state, so it is kept small.

const search = {
	__proto__: null,
	rules: null,
	ghost: null,
	on: null,
	/** The variables of the component: functions that read them. */
	reads: null,
	/** Calls of declared functions that were not answered yet, the oldest first. */
	open: [],
	/** What is left of a click: 2 for press and release, 1 for release. */
	click: 0,
	errors: [],
	began: false
};
const spec_parts = set_of('props ghost on invariants'),
	settle_parts = set_of('ok error');

/** A function that the parent gives the component. Its answers are declared. */
function declared_function(name, answers) {
	for (const key in answers) if (settle_parts[key] !== true) $refuse(`settles: ${key}`);
	const f = function (...given) {
		const p = new_promise();
		$push(search.open, { __proto__: null, name, given, answers, resolve: p.resolve, reject: p.reject });
		tell_spec(`${name}.called`, given);
		return p.promise;
	};
	$name(f, name);
	return f;
}
function tell_spec(event, about) {
	const f = search.on[event];
	if (f === undefined) return;
	const list = [search.ghost];
	for (let i = 0; i < about.length; i++) $push(list, about[i]);
	$apply(f, undefined, list);
}

/** front/component.mjs calls this from the first module, with what the spec exports. */
function begin_search(spec, mount) {
	const component = spec?.component,
		parts = spec?.parts;
	if (!$isCallable(component) || !$isObject(parts)) $typeError('the spec does not export spec(Component, { … })');
	for (const key in parts) if (spec_parts[key] !== true) $refuse(`spec: ${key}`);
	search.ghost = parts.ghost ?? {};
	search.on = { __proto__: null };
	for (const key in parts.on) search.on[key] = parts.on[key];
	search.rules = { __proto__: null };
	for (const key in parts.invariants) {
		if (!$isCallable(parts.invariants[key])) $typeError(`the invariant ${key} is not a function`);
		search.rules[key] = parts.invariants[key];
	}
	const props = {};
	for (const key in parts.props) {
		const v = parts.props[key];
		props[key] = $isObject(v) && v.settles !== undefined ? declared_function(key, v.settles) : v;
	}
	for (const event in search.on) {
		const dot = $indexOf(event, '.', 0),
			what = $sub(event, dot + 1, event.length);
		if (
			dot < 0 ||
			parts.props?.[$sub(event, 0, dot)]?.settles === undefined ||
			(what !== 'called' && settle_parts[what] !== true)
		)
			$typeError(`nothing is called ${event}`);
	}
	search.began = true;
	mount(component, { target: page.document.body.firstChild, props });
}

if ($setting('harness')) {
	on_error = (error) => {
		$push(search.errors, `${error}`);
	};
	on_rejection = (promise, reason) => {
		$push(search.errors, `not caught: ${reason}`);
	};
	$define(
		$global(),
		'__svelte_tla_begin',
		{
			begin(spec, mount) {
				delete $global().__svelte_tla_begin;
				begin_search(spec, mount);
			}
		}.begin,
		7
	);
	// front/component.mjs has the component call this with functions that read its variables.
	$define(
		$global(),
		'__svelte_tla_reads',
		{
			reads(all) {
				delete $global().__svelte_tla_reads;
				search.reads = all;
			}
		}.reads,
		7
	);
	delete $global().__host;
}

const short_text = (s) => {
	const list = words(s),
		all = joined(list, ' ');
	return all.length > 40 ? `${$sub(all, 0, 39)}…` : all;
};
/** Where an element is: its place among the elements of its parent, from the body down. */
function path_of(e) {
	let s = '';
	for (let x = e; x !== page.document.body; x = x.$parent) {
		let n = 0;
		for (let y = x.previousElementSibling; y !== null; y = y.previousElementSibling) n++;
		s = s === '' ? `${n}` : `${n} ${s}`;
	}
	return s;
}
function each_element(f) {
	const visit = (e) => {
		f(e);
		for (let c = e.firstElementChild; c !== null; c = c.nextElementSibling) visit(c);
	};
	visit(page.document.body);
}

const PRESSED = set_of('select option optgroup textarea video audio canvas area img iframe object embed'),
	quiet_inputs = set_of('checkbox radio button submit reset');
/**
 * Whether nobody can tell what comes between the halves of a click from what comes before it: then the press itself does
 * nothing that is looked at, and the click is one step. Whatever else a press may do keeps the halves apart.
 */
function is_one_step(e) {
	if (!$unseen(PRESS) || !$unseen(MOUSE) || !$unseen(SELECTION) || !$unseen(FOCUS)) return false;
	if (page.dialogs.length > 0 || page.popovers.length > 0 || page.hints.length > 0) return false;
	for (let x = e; x !== null; x = parent_shown(x)) {
		if (PRESSED[x.$local] === true || x.$shadow !== null || x.$ns !== HTML || is_editable(x)) return false;
		if (x.$local === 'input' && quiet_inputs[input_type(x)] !== true) return false;
		if (has_attribute(x, 'draggable') || has_attribute(x, 'tabindex')) return false;
		const f = x.$local === 'label' ? labeled(x) : null;
		if (f !== null && !(f.$local === 'input' && quiet_inputs[input_type(f)] === true)) return false;
	}
	return true;
}

/** All that can happen next, always in the same order. */
function possible_steps() {
	const list = [];
	if (timers.length > 0) $push(list, { do: 'timer', wait: $max(timers[0].at - $now(), 0) });
	for (let i = 0; i < search.open.length; i++) {
		const { name, answers } = search.open[i];
		for (const how in answers)
			for (let k = 0; k < answers[how].length; k++)
				$push(list, { do: 'answer', to: name, of: search.open.length, open: i, how, which: k, value: `${answers[how][k]}` });
	}
	if (search.click > 0) $push(list, { do: search.click === 2 ? 'press' : 'release' });
	else
		each_element((e) => {
			if (is_shown(e))
				$push(list, { do: 'click', on: `<${e.$local}> ${short_text(e.textContent)}`, at: path_of(e), whole: is_one_step(e) });
		});
	return list;
}
function do_step(step) {
	task_ran = true;
	if (step.do === 'timer') {
		$$NextTask();
		return;
	}
	if (step.do === 'answer') {
		const call = search.open[step.open],
			value = call.answers[step.how][step.which],
			about = [value];
		take_out(search.open, step.open);
		for (let i = 0; i < call.given.length; i++) $push(about, call.given[i]);
		tell_spec(`${call.name}.${step.how}`, about);
		if (step.how === 'ok') call.resolve(value);
		else call.reject($isObject(value) ? value : new Error(value));
		return;
	}
	if (step.do === 'click') {
		each_element((e) => {
			if (step.at !== undefined && path_of(e) === step.at) {
				step.at = undefined;
				mouse_move(e);
			}
		});
		page.hand.last = null;
		if (step.whole) {
			mouse_down(0);
			mouse_up(0);
			page.hand.last = null;
		} else search.click = 2;
	} else if (step.do === 'press') {
		mouse_down(0);
		search.click = 1;
	} else {
		mouse_up(0);
		page.hand.last = null;
		search.click = 0;
	}
}

/** Forgets what the person left behind and nobody has looked at, so that states that differ only in that are one. */
function forget() {
	if (search.click !== 0 || page.drag !== null) return;
	if ($unseen(MOUSE)) {
		const { hand } = page;
		hand.over = hand.under = hand.down = hand.last = hand.place = hand.press = hand.anchor = hand.dismiss = null;
		hand.x = hand.y = hand.around = hand.dismiss_dialog = hand.choosing = hand.shown_press = undefined;
		hand.behind = hand.stretches = false;
		hand.count = 0;
		const mouse = (hand.by = page.pointers[1]);
		mouse.next = mouse.now = mouse.over = mouse.around = null;
		mouse.button = -1;
		page.hovered = page.pressed = null;
		page.hover_lost = false;
	}
	const e = page.focused,
		// What is typed would go there.
		writes = e !== null && (is_text_field(e) || is_editable(e) || has_parts(e) || is_html(e, 'select'));
	if (writes) return;
	if ($unseen(FOCUS)) {
		page.focused = page.start = null;
		page.pointed = false;
		page.ring = undefined;
	}
	if ($unseen(SELECTION)) {
		select(page.selection, null);
		page.selection.$told = undefined;
	}
}

/** Events that the steps above bring about. */
const brought = set_of(
	'pointerover pointerenter pointermove pointerdown pointerup pointerout pointerleave pointerrawupdate gotpointercapture lostpointercapture mouseover mouseenter mousemove mousedown mouseup mouseout mouseleave click focus blur focusin focusout'
);
/** Whether what is declared holds now. The state is a copy that nobody goes on with. */
function judge_state() {
	const broken = [],
		unheard = { __proto__: null },
		state = {};
	for (const name in search.reads) $accessor(state, name, search.reads[name], undefined);
	for (const name in search.rules) {
		const f = search.rules[name],
			v = f({
				ghost: search.ghost,
				state,
				get view() {
					return $refuse('spec: view');
				}
			});
		if (v !== true && v !== false) $typeError(`the invariant ${name} gives ${$isObject(v) ? 'an object' : v}, not true or false`);
		if (!v) $push(broken, name);
	}
	const look = (x) => {
		const list = x.$listeners;
		if (list !== null && list !== undefined)
			for (let i = 0; i < list.length; i++) if (brought[list[i].type] !== true) unheard[list[i].type] = true;
	};
	look(page.window);
	look(page.document);
	each_element(look);
	const list = [];
	for (const type in unheard) $push(list, type);
	return { broken, unheard: list };
}

$$Check = (what, about) => {
	switch (what) {
		case 'page': {
			install_page('http://localhost/', 'text/html');
			load_page('<!DOCTYPE html><html><head></head><body><div></div></body></html>', 'text/html');
			return;
		}
		case 'began':
			return search.began;
		case 'steps': {
			const list = possible_steps(),
				out = [];
			for (let i = 0; i < list.length; i++) $push(out, to_json(list[i]));
			return out;
		}
		case 'take':
			do_step(possible_steps()[about]);
			return;
		case 'rest':
			// As between two tasks of any page.
			if (!page.motion || timers.length === 0 || timers[0].at > $now()) before_rest?.();
			forget();
			return to_json(search.errors);
		case 'judge':
			return to_json(judge_state());
	}
};
