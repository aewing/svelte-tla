// What engine/explore.blood asks of the library: which steps a page can take next, to take one, and whether what is declared
// about the component still holds. Everything here is a part of the state, so it is kept small.

const search = {
	__proto__: null,
	/** What the spec exports, and what front/component.mjs gives to mount the component with. */
	component: null,
	parts: null,
	mount: null,
	unmount: null,
	cell: null,
	/** The mounted component, and whether it was unmounted. */
	app: undefined,
	gone: false,
	/** Props that the parent may change: { name, cell, values, at }. */
	props: [],
	rules: null,
	/** Which of the things below never happen. */
	never: null,
	/** How many calls of each function may be open, and whether this step went beyond that. */
	limits: null,
	cut: false,
	ghost: null,
	on: null,
	/** The variables of the component: functions that read them. */
	reads: null,
	/** Calls of declared functions that were not answered yet, the oldest first. */
	open: [],
	/** Whether the button of the mouse is down. */
	down: false,
	errors: [],
	/** How many calls may still be answered in this task. */
	waiting: 0,
	/** What the parent did in the middle of this step, for whoever reads it, and every answer of `pick`, for the browser. */
	chosen: [],
	log: []
};
/** One of `n` ways to go on, all of which are tried. */
function pick(n) {
	const k = n > 1 ? $choose(n) : 0;
	$push(search.log, k);
	return k;
}
const spec_parts = set_of('props ghost on invariants never atMost'),
	/** What a spec can say never happens, and how the result tells that it was assumed. */
	things = {
		__proto__: null,
		unmounts: 'the component is never unmounted',
		changesProps: 'no prop ever changes',
		actsWhileCalled: 'the parent does nothing to the component while the component calls it, and never throws',
		answersAtOnce: 'no call is answered in the task that made it',
		clicks: 'nobody clicks',
		otherBrowsers: 'the browser does as Chrome does'
	},
	settle_parts = set_of('ok error throws');

/** A value that the spec declares, as it is told. */
const told_value = (v) => ($isCallable(v) ? 'a function' : $isObject(v) ? to_json(v) : typeof v === 'string' ? v : `${v}`);
const is_declared = (v, how) => $isObject(v) && v.declares === how;

/** What the parent may do while it is called: change a prop, take the component away, or throw. */
function acts_of_parent(call) {
	const list = [];
	if (search.never.actsWhileCalled) return list;
	if (search.app !== undefined && !search.gone) {
		changes_of_props(list);
		if (!search.never.unmounts) $push(list, { do: 'unmount' });
	}
	const throws = call.answers.throws ?? [];
	for (let i = 0; i < throws.length; i++) $push(list, { do: 'throw', which: i, value: told_value(throws[i]) });
	return list;
}
function changes_of_props(list) {
	if (search.never.changesProps) return;
	for (let i = 0; i < search.props.length; i++) {
		const { name, values, at } = search.props[i];
		for (let k = 0; k < values.length; k++)
			if (k !== at) $push(list, { do: 'change', prop: name, open: i, which: k, value: told_value(values[k]) });
	}
}
function change_prop({ open, which }) {
	const p = search.props[open];
	p.at = which;
	p.cell.set(p.values[which]);
}
function unmount_component() {
	search.gone = true;
	search.unmount(search.app);
}
/** Every answer that a call may get, as steps. */
function answers_of(call, open) {
	const list = [];
	for (const how in call.answers)
		if (how !== 'throws')
			for (let k = 0; k < call.answers[how].length; k++)
				$push(list, {
					do: 'answer',
					to: call.name,
					of: search.open.length,
					open,
					how,
					which: k,
					value: told_value(call.answers[how][k])
				});
	return list;
}
const as_error = (value) => ($isObject(value) ? value : new Error(value));
function give_answer({ open, how, which }) {
	const call = search.open[open],
		value = call.answers[how][which],
		about = [value];
	take_out(search.open, open);
	for (let i = 0; i < call.given.length; i++) $push(about, call.given[i]);
	tell_spec(`${call.name}.${how}`, about);
	if (how === 'throws') return as_error(value);
	if (how === 'ok') call.resolve(value);
	else call.reject(as_error(value));
}
/**
 * The answer may be there when the function returns, or come after any of the turns that a chain of promises of the parent
 * takes, as long as the page has something left to do in this task. After that it is a step of its own.
 */
function may_answer(call) {
	const list = answers_of(call, place_of(search.open, call)),
		k = pick(list.length + 1);
	if (k === 0) return false;
	$push(search.chosen, list[k - 1]);
	give_answer(list[k - 1]);
	return true;
}
function wait_a_turn(call) {
	search.waiting++;
	$job(() => {
		search.waiting--;
		// If nobody else does anything, it makes no difference when the answer comes.
		if ($jobs() <= search.waiting) $push(search.log, -1);
		else if (!may_answer(call)) wait_a_turn(call);
	});
}

/** A function that the parent gives the component. Its answers are declared. */
function declared_function(name, answers) {
	for (const key in answers) {
		if (settle_parts[key] !== true) $refuse(`settles: ${key}`);
		if (!$isArray(answers[key])) $typeError(`settles: ${key} is not a list`);
	}
	const f = function (...given) {
		const p = new_promise(),
			call = { __proto__: null, name, given, answers, resolve: p.resolve, reject: p.reject };
		$push(search.open, call);
		let n = 0;
		for (let i = 0; i < search.open.length; i++) if (search.open[i].name === name) n++;
		if (n > search.limits[name]) search.cut = true;
		tell_spec(`${name}.called`, given);
		const acts = acts_of_parent(call),
			k = pick(acts.length + 1);
		if (k > 0) {
			const act = acts[k - 1];
			$push(search.chosen, act);
			if (act.do === 'change') change_prop(act);
			else if (act.do === 'unmount') unmount_component();
			else throw give_answer({ open: place_of(search.open, call), how: 'throws', which: act.which });
		}
		if (!search.never.answersAtOnce && !may_answer(call)) wait_a_turn(call);
		return p.promise;
	};
	$name(f, name);
	return f;
}
/** A function that gives one of these at once. */
function choosing_function(name, values) {
	const f = function (...given) {
		tell_spec(`${name}.called`, given);
		const k = pick(values.length);
		$push(search.chosen, { do: 'return', to: name, which: k, value: told_value(values[k]) });
		return values[k];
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
function begin_search(spec, mount, unmount, cell) {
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
	for (const event in search.on) {
		const dot = $indexOf(event, '.', 0),
			what = $sub(event, dot + 1, event.length),
			prop = dot < 0 ? undefined : parts.props?.[$sub(event, 0, dot)],
			settles = is_declared(prop, 'settles');
		if (!((settles && settle_parts[what] === true) || (what === 'called' && (settles || is_declared(prop, 'returns')))))
			$typeError(`nothing is called ${event}`);
	}
	search.never = { __proto__: null };
	for (let i = 0; i < (parts.never?.length ?? 0); i++) {
		if (things[parts.never[i]] === undefined)
			$typeError(`never: ${parts.never[i]} is not among ${joined($ownKeys(things), ', ')}`);
		search.never[parts.never[i]] = true;
	}
	search.limits = { __proto__: null };
	for (const name in parts.atMost) {
		if (!is_declared(parts.props?.[name], 'settles')) $typeError(`atMost: ${name} is not a prop that settles`);
		search.limits[name] = parts.atMost[name];
	}
	search.component = component;
	search.parts = parts;
	search.mount = mount;
	search.unmount = unmount;
	search.cell = cell;
}
/** Every way to mount the component: one for each combination of the first values of props. */
function ways_to_mount() {
	let list = [{ do: 'mount', with: [], browser: 'Chrome' }];
	// What browsers do in two ways only makes a difference to who looks at it.
	if (!$unseen(BROWSER) && !search.never.otherBrowsers) $push(list, { do: 'mount', with: [], browser: 'another' });
	for (const key in search.parts.props) {
		const v = search.parts.props[key];
		if (!is_declared(v, 'any') && !is_declared(v, 'oneOf')) continue;
		if (v.values.length === 0) $typeError(`the prop ${key} has no value`);
		const more = [];
		for (let i = 0; i < list.length; i++)
			for (let k = 0; k < v.values.length; k++) {
				const all = $listOf(list[i].with);
				$push(all, { prop: key, which: k, value: told_value(v.values[k]) });
				$push(more, { do: 'mount', with: all, browser: list[i].browser });
			}
		list = more;
	}
	return list;
}
function mount_component(way) {
	const props = {},
		first = { __proto__: null };
	like_chrome(way.browser === 'Chrome');
	for (let i = 0; i < way.with.length; i++) first[way.with[i].prop] = way.with[i].which;
	for (const key in search.parts.props) {
		const v = search.parts.props[key];
		if (is_declared(v, 'settles')) props[key] = declared_function(key, v.values);
		else if (is_declared(v, 'returns')) props[key] = choosing_function(key, v.values);
		else if (is_declared(v, 'oneOf')) props[key] = v.values[first[key]];
		else if (is_declared(v, 'any')) {
			const cell = search.cell(v.values[first[key]]);
			$push(search.props, { __proto__: null, name: key, cell, values: v.values, at: first[key] });
			$accessor(props, key, cell.get, undefined);
		} else props[key] = v;
	}
	search.app = search.mount(search.component, { target: page.document.body.firstChild, props });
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
			begin(spec, mount, unmount, cell) {
				delete $global().__svelte_tla_begin;
				begin_search(spec, mount, unmount, cell);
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
/** Where an element is: its place among the elements of its parent, from the body down. An s goes into a shadow tree. */
function path_of(e) {
	if (e === root_element(page.document)) return 'root';
	let s = '';
	for (let x = e; x !== page.document.body;) {
		let n = 0;
		for (let y = x.$before; y !== null; y = y.$before) if (y.$node === 1) n++;
		s = s === '' ? `${n}` : `${n} ${s}`;
		x = x.$parent;
		if (x.$host !== undefined && x.$host !== null) {
			s = `s ${s}`;
			x = x.$host;
		}
	}
	return s;
}
function each_element(f) {
	const visit = (e) => {
		if (e.$node === 1) {
			f(e);
			if (e.$shadow !== null) visit(e.$shadow);
		}
		for (let c = e.$first; c !== null; c = c.$after) visit(c);
	};
	visit(page.document.body);
}
/** All that the mouse can be on: { e, hit, behind }, where `e` is an element in the middle of which `hit` is. */
function targets() {
	const list = [],
		root = root_element(page.document);
	const add = (e) => {
		const hit = element_hit(e),
			{ behind } = page.hand;
		page.hand.behind = false;
		if (hit === root && e !== root) return;
		for (let i = 0; i < list.length; i++)
			if (list[i].hit === hit && list[i].behind === behind) {
				if (e === hit) list[i].e = e;
				return;
			}
		$push(list, { __proto__: null, e, hit, behind });
	};
	each_element((e) => {
		if (is_shown(e)) add(e);
	});
	add(root);
	return list;
}
/** The element that is clicked if the button goes down on one and up on another. */
function common_to(a, b) {
	const around = chain_of(b);
	for (let x = a; x !== null; x = parent_shown(x)) if (has(around, x)) return x;
	return null;
}
const holds_click = (x) => {
	const keys = $ownKeys(x);
	for (let i = 0; i < keys.length; i++) {
		if (typeof keys[i] !== 'symbol') continue;
		const v = $getOwn(x, keys[i])?.value;
		if ($isObject(v) && $getOwn(v, 'click') !== undefined) return true;
	}
	return false;
};
/** The one listener that Svelte puts around everything, which only looks for what `holds_click` finds. */
const only_passes_on = (f) =>
	$isCallable(f) &&
	$getOwn(f, 'name')?.value === 'handle_event_propagation' &&
	ends_with($fileOf(f), 'svelte/src/internal/client/dom/elements/events.js');
const hears_click = (x) => {
	const list = x.$listeners ?? [];
	for (let i = 0; i < list.length; i++) if (list[i].type === 'click' && !only_passes_on(list[i].callback)) return true;
	return false;
};
/**
 * Whether a click on an element does anything. Svelte hears of every click on the page, but only calls what it has put on an
 * element itself.
 */
function click_matters(e) {
	for (let x = e; x !== null; x = parent_shown(x))
		if (hears_click(x) || (x.$shadow !== null && hears_click(x.$shadow)) || holds_click(x) || has_activation(x)) return true;
	return hears_click(page.document) || hears_click(page.window);
}
const is_quiet = () => $unseen(PRESS) && $unseen(MOUSE) && $unseen(SELECTION) && $unseen(FOCUS);
/**
 * While nobody looks at the halves of a click, it is one step, also one that begins on one element and ends on another. What
 * happens in between can only matter if it takes away where such a click would have begun. This notices when only one part
 * is left in what had several, or another one than before. From then on the halves are steps of their own.
 */
function note_parts() {
	if (!$unseen(PRESS)) return;
	const list = targets(),
		around = [],
		before = [],
		parts = [];
	for (let i = 0; i < list.length; i++) {
		let below = null;
		for (let x = list[i].hit; x !== null; x = parent_shown(x)) {
			const part = below ?? x;
			if (!has(around, x)) {
				$push(around, x);
				$push(before, x.$part);
				$push(parts, part);
			} else if (parts[place_of(around, x)] !== part) parts[place_of(around, x)] = SEVERAL;
			below = x;
		}
	}
	for (let i = 0; i < around.length; i++) {
		const now = parts[i];
		if (before[i] !== now && before[i] !== GONE) around[i].$part = now;
		if (before[i] === GONE && (now === SEVERAL || now === around[i])) around[i].$part = now;
		if (before[i] === undefined || now === SEVERAL || now === around[i] || before[i] === now) continue;
		// Somebody may still begin to listen before the button comes up.
		if (click_matters(around[i])) $seen(PRESS);
		else around[i].$part = GONE;
	}
}
const SEVERAL = 1,
	GONE = 2;

const PRESSED = set_of('select option optgroup textarea video audio canvas area img iframe object embed'),
	quiet_inputs = set_of('checkbox radio button submit reset');
/**
 * Whether nobody can tell what comes between the halves of a click from what comes before it: then the press itself does
 * nothing that is looked at, and the click is one step. Whatever else a press may do keeps the halves apart.
 */
function is_one_step(e) {
	if (!is_quiet()) return false;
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

const told_element = (e) => `<${e.$local}> ${short_text(e.textContent)}`;
/** What a person can do with the mouse. */
function steps_of_person(list) {
	const all = targets(),
		quiet = is_quiet(),
		{ under, place } = page.hand;
	// Something else can be there by now. Then the mouse has to move first.
	const stays =
		under !== null &&
		is_connected(under) &&
		place?.origin != null &&
		is_connected(place.origin) &&
		element_hit(place.origin) === under;
	page.hand.behind = false;
	if (search.down ? stays : stays && !$unseen(MOUSE)) $push(list, { do: search.down ? 'release' : 'press' });
	const step = (what, { e, hit, behind }) => {
		const s = { do: what, on: behind ? 'beside the dialog' : told_element(hit), at: path_of(e) };
		if (behind) s.beside = true;
		$push(list, s);
		return s;
	};
	const single = [];
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (search.down || !$unseen(MOUSE)) {
			if (search.down && page.hand.press !== null && drags_inside(page.hand.press.target)) continue;
			if (x.hit !== under || !stays) step('move', x);
		} else if (quiet && is_one_step(x.hit)) {
			$push(single, x);
			if (click_matters(x.hit)) step('click', x);
		} else step('press', x);
	}
	// A click that begins on one element and ends on another is one on what is around both.
	const done = [];
	for (let i = 0; i < single.length; i++) $push(done, single[i].hit);
	for (let i = 0; i < single.length; i++)
		for (let k = 0; k < i; k++) {
			const x = common_to(single[i].hit, single[k].hit);
			if (x === null || has(done, x)) continue;
			$push(done, x);
			if (!click_matters(x)) continue;
			const s = step('click', single[k]);
			s.end = path_of(single[i].e);
			s.until = told_element(single[i].hit);
		}
}

/** All that can happen next, always in the same order. */
function possible_steps() {
	const list = [];
	if (timers.length > 0) $push(list, { do: 'timer', wait: $max(timers[0].at - $now(), 0), own: timers[0].id > 0 });
	for (let i = 0; i < search.open.length; i++) {
		const all = answers_of(search.open[i], i);
		for (let k = 0; k < all.length; k++) $push(list, all[k]);
	}
	if (!search.gone) {
		changes_of_props(list);
		if (!search.never.unmounts) $push(list, { do: 'unmount' });
	}
	if (!search.never.clicks) with_known_rules(() => steps_of_person(list));
	return list;
}
function do_step(step) {
	task_ran = true;
	if (step.do === 'timer') {
		$$NextTask();
		return;
	}
	if (step.do === 'answer') return void give_answer(step);
	if (step.do === 'change') return change_prop(step);
	if (step.do === 'unmount') return unmount_component();
	const go_to = (path) => {
		let to = null;
		if (path === 'root') to = root_element(page.document);
		else
			each_element((e) => {
				if (to === null && path_of(e) === path) to = e;
			});
		mouse_move(to);
	};
	if (step.at !== undefined) go_to(step.at);
	page.hand.last = null;
	if (step.do === 'press' || step.do === 'click') {
		mouse_down(0);
		// What a move selects in a field from here on depends on the layout, so there is no such step.
		if (step.do === 'press' && page.hand.press !== null && drags_inside(page.hand.press.target)) $seen(FINER);
		search.down = true;
	}
	if (step.end !== undefined) go_to(step.end);
	if (step.do === 'release' || step.do === 'click') {
		mouse_up(0);
		search.down = false;
	}
	page.hand.last = null;
}

/** Turns the clock back while nobody has looked at it. Frames stay where they are, and everything that waits is as far away. */
function turn_back() {
	if (!$unseen(CLOCK) || page.animations.length > 0) return;
	const by = $trunc(elapsed() / page.frame) * page.frame;
	if (by <= 0) return;
	$setNow($now() - by);
	for (let i = 0; i < timers.length; i++) timers[i].at -= by;
	if (page.frame_set !== false) page.frame_set -= by;
	// It only matters whether a person did something within the last five seconds.
	if (page.acted_at !== undefined) page.acted_at = $max(page.acted_at - by, $now() - 5000);
}
/** Forgets what the person left behind and nobody has looked at, so that states that differ only in that are one. */
function forget() {
	if (search.down || page.drag !== null) return;
	if ($unseen(PRESS)) {
		page.acted_at = undefined;
		page.was_active = false;
	}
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
	look(root_element(page.document));
	each_element((e) => {
		look(e);
		if (e.$shadow !== null) look(e.$shadow);
	});
	if (!$unseen(FINER)) unheard['keys and buttons during a click, or how many clicks there were'] = true;
	const list = [];
	for (const type in unheard) $push(list, type);
	const assumed = [];
	for (const name in things) if (search.never[name]) $push(assumed, things[name]);
	for (const name in search.limits)
		$push(assumed, `no more than ${search.limits[name]} calls of ${name} are open at once, and longer runs are not covered`);
	return { broken, unheard: list, assumed };
}

/** What a step throws by itself nobody caught. */
function try_to(f) {
	try {
		f();
	} catch (e) {
		$push(search.errors, `${e}`);
	}
}
function told_step(about) {
	const step = $parseJson(about),
		{ errors, cut } = search;
	if (search.chosen.length > 0) step.chosen = search.chosen;
	if (search.log.length > 0) step.log = search.log;
	search.chosen = [];
	search.log = [];
	search.errors = [];
	return to_json({ errors, told: to_json(step), cut });
}

$$Check = (what, about) => {
	switch (what) {
		case 'page': {
			install_page('http://localhost/', 'text/html');
			load_page('<!DOCTYPE html><html><head></head><body><div></div></body></html>', 'text/html');
			return;
		}
		case 'began':
			return search.mount !== null;
		case 'starts': {
			const list = ways_to_mount(),
				out = [];
			for (let i = 0; i < list.length; i++) $push(out, to_json(list[i]));
			return out;
		}
		case 'mount':
			task_ran = true;
			try_to(() => mount_component($parseJson(about)));
			return;
		case 'steps': {
			const list = possible_steps(),
				out = [];
			for (let i = 0; i < list.length; i++) $push(out, to_json(list[i]));
			return out;
		}
		case 'take':
			try_to(() => do_step($parseJson(about)));
			return;
		case 'rest': {
			// As between two tasks of any page.
			if (!page.motion || timers.length === 0 || timers[0].at > $now()) before_rest?.();
			forget();
			turn_back();
			if (search.mount !== null && !search.down) with_known_rules(note_parts);
			return told_step(about);
		}
		case 'part':
			return told_step(about);
		case 'judge':
			return to_json(judge_state());
	}
};
