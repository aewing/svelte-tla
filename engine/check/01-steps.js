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
	/** Whether unmounting has ended, what went on before mounting, and what the spec says may stay. */
	away: false,
	outside: null,
	leaves: null,
	/** Tells whether the page shows what it would show if it was rendered again, and which elements may be out of date. */
	out_of_date: null,
	/** Whether a value is only read to see if the page is out of date. Nobody can answer then. */
	only_read: null,
	may_be_stale: null,
	/** Props that the parent may change: { name, cell, values, at }. */
	props: [],
	rules: null,
	/** Which of the things below never happen. */
	never: null,
	/** How many calls of each function may be open, and whether this step went beyond that. */
	limits: null,
	/** With `never: ['hurries']`: whether the last step was a person's, and the frame that has to come first. */
	acted: false,
	/** When that was, while it is less than a frame ago and the program looks at the clock. */
	acted_at: undefined,
	/** How often a person did something while a task waited that is already due. */
	rushed: 0,
	frame: null,
	cut: false,
	ghost: null,
	on: null,
	/** What is declared about whole runs and about steps, and what was before the step that is being done. */
	time: null,
	step_rules: null,
	before: null,
	/** The variables of the component: functions that read them. */
	reads: null,
	/** Calls of declared functions that were not answered yet, the oldest first. */
	open: [],
	/** Whether the button of the mouse is down. */
	down: false,
	/** The key that is down, or null. */
	key: null,
	errors: [],
	/** Whether the parent may still act in this task, which props it changed in it, and the calls that were made in it. */
	turning: false,
	changed: null,
	fresh: [],
	/** How often time passed without a timer, and whether it just did. */
	waits: 0,
	waited: false,
	/** Whether the screen is another already and the page was not told yet. */
	untold: false,
	/** Whether a component has transitions, and what no person can click because of the layout, as front/component.mjs tells. */
	moves: false,
	/** The props that the component needs and the spec does not give. */
	not_given: [],
	skip: [],
	/** What the surroundings did in the middle of this step: an act, 0 for nothing, or -1 where nobody could tell any more. */
	log: [],
	/** What each feature of the screen that the page asks about can be. */
	screens: null
};
/** One of `n` ways to go on, all of which are tried. Beyond a limit nobody goes on. */
const pick = (n) => (n > 1 && !search.cut ? $choose(n) : 0);
const spec_parts = set_of('props ghost on invariants never atMost types presses steps temporal fairness leaves mayBeStale'),
	/** What a spec can say never happens, and how the result tells that it was assumed. */
	things = {
		__proto__: null,
		unmounts: 'the component is never unmounted',
		changesProps: 'no prop ever changes',
		actsWhileCalled: 'the parent does nothing while the component calls it, but answer, and never throws',
		actsTwice: 'the parent does one thing at a time, and nothing between two microtasks',
		answersAtOnce: 'no call is answered in the task that made it',
		clicks: 'nobody clicks',
		keys: 'nobody presses a key',
		hurries: 'whoever did something waits for the next frame before doing more',
		interrupts: 'nobody does anything while a transition or an animation runs',
		waits: 'time only passes until a timer or a frame, and otherwise stands still',
		screenChanges: 'the screen stays as it is while the page is open',
		otherBrowsers: 'the browser does as Chrome does'
	},
	settle_parts = set_of('ok error throws');

/** A value that the spec declares, as it is told. */
function told_value(v) {
	if ($isCallable(v)) return 'a function';
	if (typeof v === 'string') return v;
	if (typeof v === 'symbol') return 'a symbol';
	if (!$isObject(v)) return `${v}`;
	if (v instanceof Error) return `${v.name}: ${v.message}`;
	try {
		return to_json(v) ?? 'an object';
	} catch {
		return 'an object';
	}
}
const is_declared = (v, how) => $isObject(v) && v.declares === how;

/** Changes of props from one on, over those that did not change in this task yet. */
function changes_of_props(list, from) {
	if (search.never.changesProps) return;
	for (let i = from; i < search.props.length; i++) {
		const { name, values, at } = search.props[i];
		if (search.changed?.[i] === true) continue;
		for (let k = 0; k < values.length; k++)
			if (k !== at) $push(list, { do: 'change', prop: name, open: i, which: k, value: told_value(values[k]) });
	}
}
function change_prop({ open, which }) {
	const p = search.props[open];
	p.at = which;
	search.changed ??= { __proto__: null };
	search.changed[open] = true;
	try {
		p.cell.set(p.values[which]);
	} catch (e) {
		// Where Svelte forbids to change anything, the mistake would be one of the parent. So it does not do that.
		if ($indexOf(`${e}`, 'state_unsafe_mutation', 0) < 0) throw e;
		search.cut = true;
	}
}
function unmounts(list) {
	if (search.never.unmounts) return;
	$push(list, { do: 'unmount' });
	if (search.moves) $push(list, { do: 'unmount', outro: true });
}
function unmount_component({ outro }) {
	search.gone = true;
	search.unmount(search.app, { outro: outro === true }).then(() => {
		search.away = true;
	});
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
/** The parent makes these. Where it was at that time is nothing that two states should differ in. */
function as_error(value) {
	if ($isObject(value)) return value;
	const e = new Error(value);
	e.stack = `${e}\n    at parent`;
	return e;
}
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
 * What the parent does at one moment: while it is called, or at a turn between two microtasks of the task in which it was called
 * or acted by itself. It changes each prop at most once in a task, answers calls and takes the component away, in any order, and
 * then it may throw. Only of several props that change right after each other the order makes no difference: `from` is the
 * first that may still come.
 */
function parent_acts(call, from) {
	for (;;) {
		const list = [],
			{ never } = search,
			free = !(call === null ? never.actsTwice : never.actsWhileCalled);
		if (free) changes_of_props(list, from);
		for (let i = 0; i < search.open.length; i++) {
			const fresh = has(search.fresh, search.open[i]);
			if (fresh ? never.answersAtOnce : !free) continue;
			const all = answers_of(search.open[i], i);
			for (let k = 0; k < all.length; k++) $push(list, all[k]);
		}
		if (free && search.app !== undefined && !search.gone) unmounts(list);
		if (free && call !== null && has(search.open, call)) {
			const throws = call.answers.throws ?? [];
			for (let i = 0; i < throws.length; i++) $push(list, { do: 'throw', which: i, value: told_value(throws[i]) });
		}
		const k = pick(list.length + 1);
		if (k === 0) break;
		const act = list[k - 1];
		$push(search.log, act);
		if (act.do === 'throw') throw give_answer({ open: place_of(search.open, call), how: 'throws', which: act.which });
		from = act_now(act);
		if (never.actsTwice) break;
	}
	$push(search.log, 0);
}
/** Gives the first prop that may change right after that. */
function act_now(act) {
	if (act.do === 'change') {
		change_prop(act);
		return act.open + 1;
	}
	if (act.do === 'unmount') {
		unmount_component(act);
		return 0;
	}
	give_answer(act);
	return 0;
}
/** The parent may go on after each microtask, as long as there are others. After that it is in a task of its own. */
function parent_turns() {
	if (search.turning || (search.never.actsTwice && search.never.answersAtOnce)) return;
	search.turning = true;
	const turn = () => {
		if ($jobs() === 0) {
			$push(search.log, -1);
			search.turning = false;
			return;
		}
		parent_acts(null, 0);
		$job(turn);
	};
	$job(turn);
}

/** A function that the parent gives the component. Its answers are declared. */
function declared_function(name, answers) {
	for (const key in answers) {
		if (settle_parts[key] !== true) $refuse(`settles: ${key}`);
		if (!$isArray(answers[key])) $typeError(`settles: ${key} is not a list`);
	}
	const f = function (...given) {
		if (search.only_read()) return undefined;
		const p = new_promise(),
			call = { __proto__: null, name, given, answers, resolve: p.resolve, reject: p.reject };
		$push(search.open, call);
		$push(search.fresh, call);
		let n = 0;
		for (let i = 0; i < search.open.length; i++) if (search.open[i].name === name) n++;
		if (n > search.limits[name]) search.cut = true;
		tell_spec(`${name}.called`, given);
		parent_turns();
		parent_acts(call, 0);
		return p.promise;
	};
	$name(f, name);
	return f;
}
/** A call that is over once the function returns. */
const NO_CALL = { __proto__: null };
/** A function that gives one of these at once. */
function choosing_function(name, values) {
	const f = function (...given) {
		if (search.only_read()) return undefined;
		tell_spec(`${name}.called`, given);
		parent_turns();
		parent_acts(NO_CALL, 0);
		const k = pick(values.length);
		$push(search.log, { do: 'return', to: name, which: k, value: told_value(values[k]) });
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
function begin_search(spec, mount, unmount, cell, skip) {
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
	note_temporal(parts, parts.props);
	search.never = { __proto__: null };
	for (let i = 0; i < (parts.never?.length ?? 0); i++) {
		if (things[parts.never[i]] === undefined)
			$typeError(`never: ${parts.never[i]} is not among ${joined($ownKeys(things), ', ')}`);
		search.never[parts.never[i]] = true;
	}
	search.limits = { __proto__: null };
	for (const name in parts.atMost) {
		if (!is_declared(parts.props?.[name], 'settles')) $typeError(`atMost: ${name} is not a prop that settles`);
		if (!(parts.atMost[name] >= 0)) $typeError(`atMost: ${name} is not a number`);
		search.limits[name] = parts.atMost[name];
	}
	search.leaves = parts.leaves ?? [];
	if (!$isArray(search.leaves)) $typeError('leaves is not a list');
	search.may_be_stale = parts.mayBeStale ?? [];
	if (!$isArray(search.may_be_stale)) $typeError('mayBeStale is not a list');
	search.component = component;
	search.parts = parts;
	search.mount = mount;
	search.unmount = unmount;
	search.cell = cell;
	for (let i = 0; i < skip.length; i++) $push(search.skip, $parseJson(skip[i]));
	page.look = look_under;
	page.told_place = (e) => `${path_of(e)} ${told_element(e)}`;
	const takes = $global().__svelte_tla_takes;
	delete $global().__svelte_tla_takes;
	if (takes.all !== null)
		for (const name in parts.props) if (!has(takes.all, name)) $typeError(`the component has no prop ${name}`);
	search.not_given = [];
	for (let i = 0; i < takes.needed.length; i++)
		if (parts.props === undefined || !(takes.needed[i] in parts.props)) $push(search.not_given, takes.needed[i]);
	search.moves = $global().__svelte_tla_moves === true;
	delete $global().__svelte_tla_moves;
}
/** Every way to mount the component: one for each combination of the first values of props. */
function ways_to_mount() {
	const after = elapsed();
	let list = [{ do: 'mount', after, with: [], browser: 'Chrome' }];
	// What browsers do in two ways only makes a difference to who looks at it.
	if (!$unseen(BROWSER) && !search.never.otherBrowsers) $push(list, { do: 'mount', after, with: [], browser: 'another' });
	for (const key in search.parts.props) {
		const v = search.parts.props[key];
		if (!is_declared(v, 'any') && !is_declared(v, 'oneOf')) continue;
		if (v.values.length === 0) $typeError(`the prop ${key} has no value`);
		const more = [];
		for (let i = 0; i < list.length; i++)
			for (let k = 0; k < v.values.length; k++) {
				const all = $listOf(list[i].with);
				$push(all, { prop: key, which: k, value: told_value(v.values[k]) });
				$push(more, { do: 'mount', after, with: all, browser: list[i].browser });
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
	note_outside();
	search.app = search.mount(search.component, { target: page.document.body.firstChild, props });
	parent_turns();
	if (!search.never.actsTwice) parent_acts(null, 0);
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
			begin(spec, mount, unmount, cell, skip, out_of_date, only_read, plugins) {
				delete $global().__svelte_tla_begin;
				page.given_ids = [];
				begin_search(spec, mount, unmount, cell, skip);
				search.out_of_date = out_of_date;
				search.only_read = only_read;
				search.plugins = plugins;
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
		// Beside the body.
		if (x === root_element(page.document)) return `h ${s}`;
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
	for (let c = root_element(page.document).$first; c !== null; c = c.$after) if (c.$local !== 'head') visit(c);
}
const is_zero = (v) => v === undefined || v === 'auto' || v === 'normal' || v === '0' || v === '0px';
const is_sized = (e) => {
	for (const name in set_of('width height min-width min-height')) if (!is_zero(computed(e, name))) return true;
	return false;
};
const has_edge = (e, what, end = '') => {
	const all = box(what, end);
	for (let i = 0; i < 4; i++) if (!is_zero(computed(e, all[i]))) return true;
	return false;
};
const flows = set_of('block inline inline-block list-item contents');
/** Whether CSS puts something into an element that is not in the page. */
const has_generated = (e) =>
	has_pseudo_rule(e, '::before') || has_pseudo_rule(e, '::after') || computed(e, 'display') === 'list-item';
/** What a sheet can say without a change to the places that the functions below know of. All else may make room. */
const harmless = set_of(
	'color cursor opacity visibility pointer-events user-select content quotes caret-color accent-color color-scheme box-shadow direction z-index white-space-collapse display position top right bottom left inset width height min-width min-height max-width aspect-ratio float clear box-sizing vertical-align appearance word-break word-spacing overflow-wrap hyphens letter-spacing line-height tab-size line-break transform translate scale rotate clip-path mask-image zoom'
);
const harmless_starts = words('-- background font text- outline list-style border margin padding transition');
function is_odd(e) {
	const all = rules_for(e, undefined);
	for (let i = 0; i < all.length; i++) {
		const list = all[i][0];
		for (let k = 0; k < list.length; k++) {
			const name = list[k][0];
			if (harmless[name] === true) continue;
			if (starts_with(name, 'overflow')) {
				const v = computed(e, name) ?? 'visible';
				if (v === 'visible' || v === 'hidden' || v === 'clip') continue;
			}
			let known = false;
			for (let j = 0; j < harmless_starts.length; j++) if (starts_with(name, harmless_starts[j])) known = true;
			if (!known && all_media_hold(all[i][4])) return true;
		}
	}
	return false;
}
/** Whether an element surely has no place at all, because there is nothing in it and nobody gave it a size. */
function is_empty(e) {
	if (has_content(e) || is_odd(e) || is_html(e, 'br') || is_html(e, 'pre') || has_generated(e)) return false;
	const d = computed(e, 'display') ?? 'inline';
	if (d === 'none') return true;
	if (d !== 'block' && d !== 'inline' && d !== 'inline-block') return false;
	if (is_sized(e) || has_edge(e, 'padding') || has_edge(e, 'border', '-width') || !is_zero(computed(e, 'aspect-ratio')))
		return false;
	if ((computed(e, 'position') ?? 'static') !== 'static' || starts_with(computed(e, 'white-space-collapse') ?? '', 'preserve'))
		return false;
	const around = parent_shown(e);
	if (around !== null && flows[computed(around, 'display') ?? 'inline'] !== true) return false;
	for (let c = (e.$shadow ?? e).$first; c !== null; c = c.$after) if (c.$node === 1 && !is_empty(c)) return false;
	return true;
}
const corners = words('border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius'),
	moves_itself = words('transform translate scale rotate clip-path mask-image zoom');
const is_plain = (v) => is_zero(v) || v === 'none' || v === '1';
const has_any = (e, list) => {
	for (let i = 0; i < list.length; i++) if (!is_plain(computed(e, list[i]))) return true;
	return false;
};
/**
 * Whether an element may have room next to the only thing in it. A block in a block that nobody gave a size fills it, unless it
 * has a size of its own, as a button or a picture has.
 */
const may_show = (e, inner) =>
	computed(inner, 'display') !== 'block' ||
	takes_room[inner.$local] === true ||
	is_control(inner) ||
	is_odd(e) ||
	is_odd(inner) ||
	is_sized(e) ||
	is_sized(inner) ||
	has_edge(e, 'padding') ||
	has_edge(e, 'border', '-width') ||
	has_edge(inner, 'margin') ||
	!is_plain(computed(e, 'aspect-ratio')) ||
	!is_plain(computed(inner, 'max-width')) ||
	!is_plain(computed(inner, 'float')) ||
	has_any(inner, corners) ||
	has_any(inner, moves_itself) ||
	has_generated(e) ||
	(computed(e, 'position') ?? 'static') !== 'static' ||
	(computed(inner, 'position') ?? 'static') !== 'static' ||
	computed(e, 'display') !== 'block' ||
	flows[computed(parent_shown(e) ?? e, 'display') ?? 'inline'] !== true;
/** Whether the mouse can be on an element itself. */
const element_at_edge = (e) => {
	for (let x = e; x !== null; x = parent_shown(x)) if (is_inert(x)) return false;
	return shown_now(e, 'pointer-events') !== 'none' && page.fullscreen === null;
};
/** All that the mouse can be on: { e, hit, behind }, where `e` is an element in the middle of which `hit` is. */
function targets() {
	const now_aside = page.hand.aside;
	page.hand.aside = null;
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
		$push(list, { __proto__: null, e, hit, behind, aside: false });
	};
	each_element((e) => {
		if (e === page.document.body.firstChild || !is_shown(e) || is_empty(e)) return;
		add(e);
		// Next to the only thing in it.
		const inner = takes_room[e.$local] === true || is_control(e) ? null : only_inner(e);
		if (inner !== null && may_show(e, inner) && element_hit(e) !== e && element_at_edge(e))
			$push(list, { __proto__: null, e, hit: e, behind: false, aside: true });
	});
	add(root);
	if (search.skip.length > 0) {
		const now = page_now();
		let to = 0;
		for (let i = 0; i < list.length; i++) if (!was_skipped(skip_name(list[i]), now)) list[to++] = list[i];
		$setLength(list, to);
	}
	page.hand.aside = now_aside;
	return list;
}
/**
 * Everything that decides where something is on the page: the elements with their attributes and values, what is open, the
 * sheets as they are now, what moves, what the mouse is on and what has the focus.
 */
function page_now() {
	let s = root_element(page.document).outerHTML;
	const sheets = (tree) => {
		const all = sheets_in(tree),
			adopted = tree.$kept?.adopted;
		if (adopted !== undefined) for (let i = 0; i < adopted.length; i++) $push(all, adopted[i]);
		for (let i = 0; i < all.length; i++) {
			s += `\nsheet ${all[i].disabled}`;
			const rules = all[i].cssRules;
			for (let k = 0; k < rules.length; k++) s += ` ${rules[k].cssText}`;
		}
	};
	sheets(page.document);
	each_element((e) => {
		const at = path_of(e);
		if (e.$shadow !== null) {
			s += `\nshadow ${at} ${e.$shadow.innerHTML}`;
			sheets(e.$shadow);
		}
		if (is_html(e, 'input')) s += `\n${at} ${e.checked} ${e.indeterminate} ${e.value}`;
		else if (is_html(e, 'select') || is_html(e, 'textarea')) s += `\n${at} ${e.value}`;
		if (e.$modal === true) s += `\n${at} modal`;
		if (e.$popover_open === true) s += `\n${at} open`;
	});
	if (page.fullscreen !== null) s += `\nfullscreen ${path_of(page.fullscreen)}`;
	for (let i = 0; i < page.animations.length; i++) s += `\nmoves ${animation_time(page.animations[i])}`;
	const place = (e) => (e === null || e === undefined || e === page.document.body ? '' : path_of(e));
	// Where nobody looks at the mouse or the focus, they decide nothing.
	return {
		__proto__: null,
		page: s,
		hover: $unseen(MOUSE) ? null : place(page.hovered),
		focus: $unseen(FOCUS) ? null : place(page.focused)
	};
}
function was_skipped(name, now) {
	for (let i = 0; i < search.skip.length; i++) {
		const x = search.skip[i];
		if (
			x.name === name &&
			x.page === now.page &&
			(now.hover === null || x.hover === now.hover) &&
			(now.focus === null || x.focus === now.focus)
		)
			return true;
	}
	return false;
}
/** How the browser tells what has no place that can be clicked. */
const skip_name = ({ e, behind, aside }) => `${path_of(e)}${behind ? ' beside' : ''}${aside ? ' aside' : ''}`;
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
const is_quiet = () => $unseen(PRESS) && $unseen(MOUSE) && $unseen(SELECTION) && $unseen(FOCUSING);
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

const PRESSED = set_of('select option optgroup video audio canvas area iframe object embed'),
	quiet_inputs = set_of('checkbox radio button submit reset');
/**
 * Whether nobody can tell what comes between the halves of a click from what comes before it: then the press itself does
 * nothing that is looked at, and the click is one step. Whatever else a press may do keeps the halves apart.
 */
function is_one_step(e, drags) {
	if (!is_quiet()) return false;
	// A press moves the focus. That is a step of its own as well, one that ends where no click is heard.
	if (!$unseen(FOCUS) && click_matters(root_element(page.document))) return false;
	if (page.dialogs.length > 0 || page.popovers.length > 0 || page.hints.length > 0) return false;
	for (let x = e; x !== null; x = parent_shown(x)) {
		if (PRESSED[x.$local] === true || x.$shadow !== null || x.$ns !== HTML || is_editable(x)) return false;
		if (x.$local === 'input' && quiet_inputs[input_type(x)] !== true && !is_text_field(x)) return false;
		if (has_attribute(x, 'draggable')) return false;
		// Links and pictures can always be dragged. Then no click comes, and nothing else happens unless somebody listens.
		if (drags && (x.$local === 'a' || x.$local === 'img') && can_be_dragged(x)) return false;
		const f = x.$local === 'label' ? labeled(x) : null;
		if (f !== null && !(f.$local === 'input' && quiet_inputs[input_type(f)] === true)) return false;
	}
	return true;
}

const drag_types = ['dragstart', 'drag', 'dragenter', 'dragover', 'dragleave', 'drop', 'dragend'];
/** Whether anybody on the page listens for something that is dragged. */
function hears_drags() {
	const heard = (x) => {
		for (let i = 0; i < drag_types.length; i++) if (listens(x, drag_types[i])) return true;
		return false;
	};
	if (heard(page.window) || heard(page.document)) return true;
	let any = false;
	each_element((e) => {
		if (!any && e.$listeners !== null && e.$listeners !== undefined && heard(e)) any = true;
	});
	return any;
}

/** A short name for how the page is now. */
function name_of_now() {
	const s = to_json(page_now());
	let a = 7,
		b = 11;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		a = (a * 31 + c) % 4294967291;
		b = (b * 37 + c) % 4294967279;
	}
	return `${a} ${b}`;
}
/**
 * What the browser finds under the mouse after what was there left the page or is no longer shown: any element, or it does not look.
 * `now` is what the mouse is on, if it was told that already. A replay can ask to go on with some of them only (`search.skip`).
 */
/** `stays` says whether it can be that nothing changes. */
function look_under(now, was, stays, pressed) {
	const all = targets(),
		found = [],
		where_to = [],
		list = [],
		// It also depends on what the mouse was told already, and a press always looks.
		where = `${was} ${name_of_now()} ${now === null ? 'lost' : path_of(now)}${pressed ? ' press' : ''}`;
	let can;
	for (let i = 0; i < search.skip.length; i++)
		if (search.skip[i].name === 'finds' && search.skip[i].page === where && was !== '') can = search.skip[i].all;
	// The rest of the page counts as one, as it does for a move, unless the body listens itself.
	const root = root_element(page.document),
		{ body } = page.document,
		rest = [root, body, body.firstChild],
		apart = (body.$listeners?.length ?? 0) > 0;
	let as = null;
	for (let i = 0; i < all.length; i++) if (as === null && has(rest, all[i].hit)) as = all[i].hit;
	if (apart) for (let i = 0; i < rest.length; i++) $push(all, { hit: rest[i] });
	else if (as === null) $push(all, { hit: (as = root) });
	const names = apart ? [] : [path_of(as), path_of(root), path_of(body), path_of(body.firstChild)];
	const add = (x) => {
		const e = x === null ? null : x.hit,
			at = e === null ? '-' : path_of(e);
		if (can !== undefined && !has(can, at)) return;
		$push(found, e);
		$push(where_to, x);
		$push(list, {
			do: 'finds',
			on: e === null ? '' : told_element(e),
			at,
			now: now === null ? null : path_of(now),
			lost: now === null,
			rest: names,
			was,
			where
		});
	};
	if (stays) add(null);
	if (now === null && page.hand.around?.$node === 1) $push(all, { hit: page.hand.around });
	for (let i = 0; i < all.length; i++) {
		const { hit } = all[i];
		if (hit === now || (!apart && hit !== as && has(rest, hit)) || has(found, hit)) continue;
		if (has(rest, hit) || how_gone(hit) === 0) add(all[i]);
	}
	if (list.length === 0) {
		// Chrome found nothing else there.
		if (can !== undefined) return null;
		$refuse('layout');
	}
	const k = pick(list.length);
	$push(search.log, list[k]);
	return where_to[k];
}
const told_element = (e) => `<${e.$local}> ${short_text(e.textContent)}`;
/** What a person can do with the mouse. */
/**
 * Whether nobody can tell where the mouse is while its button is down. Then it only matters where the button comes up, and to go
 * there and let go is one step. What can be dragged is another matter, and so is what can be dragged only by now.
 */
function moves_unnoticed() {
	const { press } = page.hand;
	if (!$unseen(MOUSE) || !$unseen(SELECTION) || page.drag !== null) return false;
	// The page has said that a press does nothing, or no drag began.
	if (press === null) return true;
	if (press.source !== null) return false;
	if (is_connected(press.target) && drag_source(press.target) !== null) {
		$seen(MOUSE);
		return false;
	}
	return true;
}
/** Whether somebody hears of a move on an element that the mouse is on already. */
function hears_moves(e) {
	const heard = (x) => {
		const list = x.$listeners;
		if (list !== null && list !== undefined)
			for (let i = 0; i < list.length; i++) if (tells_moves[list[i].type] === true) return true;
		return false;
	};
	const { by } = page.hand,
		from = [e, page.pointer, by.next];
	for (let i = 0; i < from.length; i++) {
		for (let x = from[i] ?? null; x !== null; x = x.$parent ?? x.$host ?? null) if (heard(x)) return true;
		// What is in a slot is in the tree of the slot too.
		for (let x = from[i] ?? null; x !== null; x = parent_shown(x)) if (heard(x)) return true;
	}
	return heard(page.document) || heard(page.window);
}
const tells_moves = set_of('pointermove mousemove pointerrawupdate');
function steps_of_person(list) {
	const all = targets(),
		drags = hears_drags(),
		quiet = is_quiet(),
		{ under, place, looks } = page.hand;
	// Something else can be there by now. Then the mouse has to move first.
	const stays =
		under !== null &&
		is_connected(under) &&
		place?.origin != null &&
		is_connected(place.origin) &&
		element_hit(place.origin) === under;
	page.hand.behind = false;
	// A press or release on the spot makes the browser look.
	if (search.down ? stays || looks : (stays || looks) && !$unseen(MOUSE)) $push(list, { do: search.down ? 'release' : 'press' });
	const step = (what, { e, hit, behind, aside }) => {
		const s = { do: what, on: behind ? 'beside the dialog' : told_element(hit), at: path_of(e) };
		if (behind) s.beside = true;
		if (aside) s.aside = true;
		$push(list, s);
		return s;
	};
	const single = [],
		focused = [page.focused],
		unnoticed = search.down && moves_unnoticed();
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (search.down || !$unseen(MOUSE)) {
			if (search.down && page.hand.press !== null && drags_inside(page.hand.press.target)) continue;
			if (x.hit !== under || !stays) step(unnoticed ? 'release' : 'move', x);
			else if (hears_moves(under)) step('move', x).within = true;
		} else if (quiet && is_one_step(x.hit, drags)) {
			$push(single, x);
			if (click_matters(x.hit)) step('click', x);
			let f = x.hit;
			while (f !== null && !is_focusable(f)) f = parent_shown(f);
			if (has(focused, f) || ($unseen(FOCUS) && !(f !== null && keeps_focus(f)))) continue;
			$push(focused, f);
			// What is selected in a field on the way out of it depends on the layout. judge_state() tells that this is left out.
			if (is_text_field(x.hit)) {
				if (!click_matters(x.hit)) step('click', x);
				continue;
			}
			const s = step('click', x);
			s.end = 'root';
			s.until = 'the page';
		} else step('press', x);
	}
	// What is dragged can go where nothing is.
	if (search.down && !unnoticed && page.drag === null && page.hand.press !== null && page.hand.press.source !== null)
		$push(list, { do: 'move', on: 'the page', at: 'root', aside: true });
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
			if (single[i].aside) s.end_aside = true;
			s.until = told_element(single[i].hit);
		}
}

const GAPS = 65536,
	/** What takes no longer than a frame is no wait. */
	A_FRAME = 17;
/** How many timers that led to one another are kept. */
const MOST_LINE = 9;
/**
 * Keeps how long a timer takes, and after which others it comes. Whoever polls starts the same again and again, and so does an interval.
 */
function hear_of_timer(timer) {
	const now = $now(),
		// Frames are at fixed times, and one for the end of an animation comes up to a frame later than that.
		wait = timer.f === run_frame ? $trunc((timer.at - now) / page.frame) * page.frame : timer.at - now;
	// Frames come all the time, and what waits for no time at all comes at once.
	if (typeof timer.id !== 'number' ? timer.at - now <= A_FRAME : wait === 0 && $functionText(timer.f) === LETS_GO) return;
	timer.took = timer.at - now;
	timer.fresh = true;
	// What the same step starts always begins together.
	for (let i = 0; i < timers.length; i++) if (timers[i].took !== undefined && timers[i].fresh !== true) $seen(GAPS);
	if ($unseen(GAPS)) return;
	if (wait <= SLOP) {
		// It can come before what is due that soon, so only what is about to be due matters.
		$noteDelay(SOON, 0, 0);
		return;
	}
	const before = search.runs_timer,
		line = [];
	if (before !== undefined) for (let i = 0; i < before.length; i++) $push(line, before[i]);
	// Each entry is a length and the code that it is for, the oldest first.
	const code = typeof timer.f === 'function' ? $functionText(timer.f) : '',
		same = (x) => x !== undefined && x.wait === wait && x.code === code;
	let every = timer.every > 0 ? wait : 0;
	for (let size = 1; size <= 4 && every === 0; size++) {
		const n = line.length;
		if (2 * size > n || !same(line[n - size]) || !same(line[n - 2 * size])) continue;
		let again = true;
		for (let i = 1; i < size; i++)
			if (line[n - i].wait !== line[n - i - size].wait || line[n - i].code !== line[n - i - size].code) again = false;
		if (!again) continue;
		for (let i = 1; i <= size; i++) every += line[n - i].wait;
		// It goes on like this, so what is known of it stays the same.
		$setLength(line, n - size);
	}
	if (timer.every > 0) {
		$noteDelay(wait, wait, wait);
		if (same(line[line.length - 1])) $setLength(line, line.length - 1);
	}
	if (line.length === MOST_LINE) {
		$noteDelay(-1, 0, 0);
		take_out(line, 0);
	}
	const goes_on = every > 0 ? every : (line[line.length - 1]?.every ?? 0);
	let all = wait;
	for (let i = line.length - 1; i >= 0; i--) {
		$noteDelay(line[i].wait, all, goes_on);
		all += line[i].wait;
	}
	$noteDelay(0, all, goes_on);
	$push(line, { __proto__: null, wait, code, every: goes_on });
	timer.line = line;
}
const more_delays = () => $delay(-1) === true;
/** When a timer that takes so long, or one that comes after it, is over, from the moment `at` on: [when, after how long again]. */
function deadlines(from, at) {
	const out = [[at, 0]];
	for (let i = 0; $delay(i) !== undefined; i += 3) if ($delay(i) === from) $push(out, [at + $delay(i + 1), $delay(i + 2)]);
	return out;
}
/** The longest time of which each length that was kept is a multiple, or 0 if there is none in whole milliseconds. */
function common_length() {
	let all = 0;
	for (let i = 0; $delay(i) !== undefined; i++) {
		if (i % 3 === 0) continue;
		let a = all,
			b = $delay(i);
		if ($trunc(b) !== b) return 0;
		while (b > 0) {
			const rest = a % b;
			a = b;
			b = rest;
		}
		all = a;
	}
	return all;
}
const MOST_CUTS = 24;
/**
 * Browsers do not run timers to the millisecond. Two that are due this close to each other can run in either order, unless the
 * standard says something about it: one that started earlier and does not take longer comes first.
 */
const SLOP = 8;
/** Stands in `deadlines` for the timers that take no longer than that. */
const SOON = 0.5;
function comes_first(a, b) {
	// Browsers are late with long ones by about as much, whatever their length.
	const alike = a.wait <= b.wait || b.wait >= 32;
	if (alike && a.at <= b.at && comes_after(b, a)) return true;
	// One that a timer started is late by as much as that timer was. So it loses against one that is due then, was not started by
	// another one, and began before the first of its row. What begins later in the same task, as in an effect, can begin some
	// milliseconds later than the clock says here.
	if (b.wait >= 32 && a.exact) {
		if (a.at === b.at && b.root !== undefined && a.id < b.root) return true;
		const together = b.root !== undefined || a.at - a.wait === b.at - b.wait;
		if (a.at < b.at && (!together || a.id < (b.root ?? b.id) || b.at - a.at >= 4)) return true;
	}
	const from = a.at - a.wait,
		to = b.at - b.wait;
	return a.wait <= b.wait && (from < to || (from === to && (a.id < b.id || a.every > 0)));
}
/** The other timers that can run next. */
function near_timers(list) {
	let nth = 0;
	for (let i = 0; i < timers.length && timers[i].at - timers[0].at <= SLOP; i++) {
		if (typeof timers[i].id !== 'number') return;
		let can = i > 0;
		for (let k = 0; k < i && can; k++) if (comes_first(timers[k], timers[i])) can = false;
		if (can) $push(list, { do: 'timer', wait: $max(timers[i].at - $now(), 0), own: true, nth });
		nth++;
	}
}
/**
 * How long somebody can wait before the next deadline so that it makes a difference to the order of what comes, now or later. Any
 * two deadlines differ by what is left of those that wait, and by whole lengths. So if the lengths have much in common, one moment
 * between each two such points is all that there is. Otherwise only those are tried where the order of two deadlines changes that
 * are already known, and the verdict says so.
 */
function moments() {
	const now = $now(),
		most = timers[0].at - now,
		unit = common_length(),
		simple = one_length(),
		all = simple ? 0 : unit === 0 ? Infinity : (most / unit) * timers.length,
		own = deadlines(0, 0),
		cuts = [],
		out = [],
		add = (cut) => {
			if (cut <= 0 || cut > most || has(cuts, cut)) return;
			let at = cuts.length;
			while (at > 0 && cuts[at - 1] > cut) at--;
			put_in(cuts, at, cut);
		};
	if (!simple && all <= MOST_CUTS) {
		for (let i = 0; i < timers.length; i++) for (let at = (timers[i].at - now) % unit || unit; at <= most; at += unit) add(at);
	} else if (!simple) $noteDelay(-1, 0, 0);
	if (deadlines(SOON, 0).length > 1)
		for (let i = 0; i < timers.length; i++) {
			// Shortly before it, and so shortly that nothing else comes first.
			add(timers[i].at - now - SLOP);
			add(timers[i].at - now - 1);
		}
	for (let i = 0; i < timers.length && all > MOST_CUTS; i++) {
		const { line } = timers[i],
			// One that a frame is for is known by its whole frames.
			theirs = deadlines(line === undefined ? -2 : line[line.length - 1].wait, timers[i].at - now);
		for (let j = 0; j < theirs.length; j++)
			for (let k = 0; k < own.length; k++) {
				const cut = theirs[j][0] - own[k][0],
					a = theirs[j][1],
					b = own[k][1],
					step = a === 0 ? b : b === 0 ? a : $min(a, b);
				if (step === 0) {
					add(cut);
					continue;
				}
				// Two that go on for ever meet in as many ways as their lengths allow.
				if (a > 0 && b > 0 && $max(a, b) % step !== 0) $noteDelay(-1, 0, 0);
				let at = cut;
				if (a > 0) for (; at <= 0;) at += step;
				if (b > 0) for (; at > most;) at -= step;
				if (a > 0 && b > 0) at = at % step || step;
				if (a > 0) for (; at <= most; at += step) add(at);
				else for (; at > 0; at -= step) add(at);
			}
	}
	// The first is as if nobody waited.
	for (let i = 1; i < cuts.length; i++) {
		const gap = cuts[i] - cuts[i - 1];
		if (gap < 1) {
			$noteDelay(-1, 0, 0);
			continue;
		}
		const at = cuts[i] - (gap < 2 ? gap / 2 : $min($trunc(gap / 2), 48)),
			// With whole frames, what does not hang together otherwise is the same more often.
			frames = $trunc(at / page.frame) * page.frame;
		$push(out, frames > cuts[i - 1] ? frames : at);
	}
	return out;
}
/** Whether all timers so far that take a while take equally long and start no others. Then the first one always comes first, however long somebody waits. */
function one_length() {
	let all;
	for (let i = 0; $delay(i) !== undefined; i += 3) {
		if ($delay(i) === SOON) continue;
		if ($delay(i) !== 0 || $delay(i + 2) !== 0 || (all !== undefined && $delay(i + 1) !== all)) return false;
		all = $delay(i + 1);
	}
	return true;
}
/** Each step again after some time, if that can make a difference. */
function at_other_moments(list) {
	if (timers.length > 0 && !search.never.waits && !search.waited) {
		// A timer can be due after the screen changed and before the page hears of it.
		const most = timers[0].at - $now();
		if (most > A_FRAME && typeof timers[0].id === 'number')
			for (let i = 0, n = list.length; i < n; i++)
				if (list[i].do === 'screen') $push(list, { do: 'screen', set: list[i].set, later: $trunc(most) - 8 });
	}
	if ($unseen(GAPS) || search.never.waits || search.waited || timers.length === 0) return list;
	const all = moments(),
		n = list.length;
	for (let i = 0; i < all.length; i++)
		for (let k = 0; k < n; k++) {
			if (list[k].do === 'timer' || list[k].do === 'wait' || list[k].later !== undefined) continue;
			const step = { later: all[i] };
			for (const name in list[k]) step[name] = list[k][name];
			$push(list, step);
		}
	return list;
}
const MOST_WAITS = 2,
	AN_HOUR = 3600000;
/**
 * Time that passes between two other things, once the program looks at the clock: just more than each limit that it compared with,
 * or an hour. There are many other lengths of time, so a search that needed this does not say that everything was tried.
 */
function waits(list) {
	if ($unseen(CLOCK) || search.never.waits || search.gone || search.waited || search.waits === MOST_WAITS) return;
	const most = timers.length > 0 ? timers[0].at - $now() : Infinity;
	let some = false;
	for (let i = 0; $limit(i) !== undefined; i++)
		if ($limit(i) + 1 < most) {
			$push(list, { do: 'wait', wait: $limit(i) + 1 });
			some = true;
		}
	if (AN_HOUR < most) $push(list, { do: 'wait', wait: AN_HOUR });
	else if (!some && most > 100) $push(list, { do: 'wait', wait: $trunc(most) - 1 });
}
/** Whether the page is told that its screen changes. */
function hears_screen() {
	if (listens(page.window, 'resize') || listens(page.viewport, 'resize')) return true;
	for (let i = 0; i < page.queries.length; i++) if (listens(page.queries[i], 'change')) return true;
	return false;
}
/** The window gets another size, or the system goes from light to dark, and so on: one thing at a time. */
function screen_changes(list) {
	if (search.gone || search.never.screenChanges || search.untold || !hears_screen()) return;
	$asksScreen('changes');
	// What they ask counts, although nobody has read an answer yet.
	for (let i = 0; i < page.queries.length; i++) if (listens(page.queries[i], 'change')) media_holds(page.queries[i].$query);
	if (listens(page.window, 'resize') || listens(page.viewport, 'resize')) {
		$asksScreen('width');
		$asksScreen('height');
	}
	const { width, height } = search.screens;
	for (const name in search.screens) {
		const all = search.screens[name];
		for (let i = 0; i < all.length; i++) if (all[i] !== page.media[name]) $push(list, { do: 'screen', set: { [name]: all[i] } });
	}
	if (width === undefined || height === undefined) return;
	for (let i = 0; i < width.length; i++)
		for (let k = 0; k < height.length; k++)
			if (width[i] !== page.media.width && height[k] !== page.media.height)
				$push(list, { do: 'screen', set: { width: width[i], height: height[k] } });
}
/** Lets the next frame be the next task. */
function frame_now_first() {
	let at = 0;
	while (timers[at].id !== page.frame_timer) at++;
	const frame = timers[at];
	for (; at > 0; at--) timers[at] = timers[at - 1];
	timers[0] = frame;
	frame.at = $now();
}
/** A browser tells the page in the frame that shows it. */
function change_screen({ set }) {
	const now = page.media,
		all = copy(page.queries),
		held = [];
	for (let i = 0; i < all.length; i++) $push(held, media_holds(all[i].$query));
	for (const name in set) now[name] = set[name];
	const sized = set.width !== undefined || set.height !== undefined;
	if (sized) {
		now['device-width'] = now.width;
		now['device-height'] = now.height;
		now['aspect-ratio'] = now['device-aspect-ratio'] = now.width / now.height;
		now.orientation = now.width > now.height ? 'landscape' : 'portrait';
	}
	ask_frame();
	search.untold = true;
	put_in(page.frame_waits, 0, () => {
		search.untold = false;
		if (sized) {
			fire(page.window, 'resize', UIEvent, false, false, { view: page.window });
			fire(page.viewport, 'resize');
		}
		for (let i = 0; i < all.length; i++) {
			const matches = media_holds(all[i].$query);
			if (matches !== held[i]) fire(all[i], 'change', MediaQueryListEvent, false, false, { matches, media: all[i].$query });
		}
	});
	// If nothing else is due before that frame, it does not matter how long it takes. So no time passes for it.
	for (let i = 0; i < timers.length; i++) if (timers[i].id !== page.frame_timer && timers[i].at - $now() <= A_FRAME) return;
	frame_now_first();
}
/** All that can happen next, always in the same order. */
const possible_steps = () => without_hurry(at_other_moments(steps_now()));
const by_others = set_of('timer wait answer change unmount screen');
/** Who is in no hurry lets a frame pass, and a program that looks at the clock can tell. What the clock brings until then comes first. */
function without_hurry(list) {
	if (search.acted_at === undefined) return list;
	const rest = search.acted_at + page.frame - $now(),
		out = [];
	if (rest <= 0) return list;
	for (let i = 0; i < list.length; i++) {
		const step = list[i];
		if (by_others[step.do] !== true && !(step.later >= rest)) {
			if (step.later !== undefined || (timers.length > 0 && timers[0].at < $now() + rest)) continue;
			step.later = rest;
		}
		$push(out, step);
	}
	return out;
}
function steps_now() {
	const list = [];
	if (timers.length > 0)
		$push(list, {
			do: 'timer',
			wait: $max(timers[0].at - $now(), 0),
			own: typeof timers[0].id === 'number',
			loads: timers[0].id.loads ?? (timers[0].id.picture ? 'picture' : undefined),
			idle: timers[0].id.idle,
			frame: page.frame_set !== false && timers[0].id === page.frame_timer
		});
	near_timers(list);
	// Nobody knows how far away the next frame is. So the browser can look before what waits for less than a frame. All that can be so
	// after the page was loaded, too.
	if (
		(page.hand.looks || page.frame_calls.length > 0) &&
		page.frame_set !== false &&
		page.document.$ready === 'complete' &&
		timers[0].id !== page.frame_timer &&
		// Not one that the program waits for, unless there is a timer to be before.
		(page.hand.looks || typeof timers[0].id === 'number')
	)
		$push(list, { do: 'timer', wait: 0, own: false, frame: true, early: true });
	for (let i = 0; i < search.open.length; i++) {
		const all = answers_of(search.open[i], i);
		for (let k = 0; k < all.length; k++) $push(list, all[k]);
	}
	changes_of_props(list, 0);
	if (!search.gone) unmounts(list);
	if (search.frame !== null && page.frame_set !== false && page.frame_timer === search.frame) return list;
	if (search.never.interrupts && is_moving()) return list;
	waits(list);
	screen_changes(list);
	if (search.rushed >= MOST_RUSHED) return list;
	if (!search.never.clicks) with_known_rules(() => steps_of_person(list));
	if (!search.never.keys) with_known_rules(() => steps_with_keys(list));
	return list;
}
/** A browser runs what is due before long. Without a limit such tasks would become more and more. */
const MOST_RUSHED = 3;
const is_due = () => timers.length > 0 && timers[0].at <= $now();
function do_step(step) {
	// If only the clock moves to the next task, nothing was done yet that a frame would have to show.
	if (step.do !== 'timer') task_ran = true;
	search.waited = step.do === 'wait';
	if (search.waited) {
		search.waits++;
		$setNow($now() + step.wait);
		return;
	}
	if (step.later !== undefined) $setNow($now() + step.later);
	if (step.do !== 'timer') {
		nesting = 0;
		by_clock = false;
	}
	if (step.nth !== undefined) {
		let at = 0;
		for (let left = step.nth; left > 0 || typeof timers[at].id !== 'number'; at++) if (typeof timers[at].id === 'number') left--;
		const next = timers[at];
		take_out(timers, at);
		put_in(timers, 0, next);
	}
	search.runs_timer = step.do === 'timer' ? timers[0].line : undefined;
	if (step.do === 'timer') {
		if (step.early === true) {
			frame_now_first();
		}
		$$NextTask();
		return;
	}
	if (step.do === 'screen') return change_screen(step);
	if (step.do === 'answer' || step.do === 'change' || step.do === 'unmount') {
		parent_turns();
		const from = act_now(step);
		if (!search.never.actsTwice) parent_acts(null, from);
		return;
	}
	search.acted = search.never.hurries === true;
	if (is_due()) search.rushed++;
	search.acted_at = search.acted && !$unseen(CLOCK) ? $now() : undefined;
	// To find what is under the mouse or can have the focus, a browser works out the styles, and what follows from them begins to move.
	update_motion();
	const go_to = (path, aside = false) => {
		let to = null;
		if (path === 'root') to = root_element(page.document);
		else
			each_element((e) => {
				if (to === null && path_of(e) === path) to = e;
			});
		page.hand.aside = aside ? to : null;
		mouse_move(to);
	};
	if (step.do === 'key' || step.do === 'let go' || step.do === 'repeat' || step.do === 'tab' || step.do === 'choose')
		return do_key(step);
	if (step.at !== undefined) go_to(step.at, step.aside === true);
	page.hand.last = null;
	if (step.do === 'press' || step.do === 'click') {
		mouse_down(0);
		// What a move selects in a field from here on depends on the layout, so there is no such step.
		if (step.do === 'press' && page.hand.press !== null && drags_inside(page.hand.press.target)) $seen(FINER);
		search.down = true;
	}
	if (step.end !== undefined) go_to(step.end, step.end_aside === true);
	if (step.do === 'release' || step.do === 'click') {
		mouse_up(0);
		search.down = false;
	}
	page.hand.last = null;
}

/** Turns the clock back while nobody has looked at it. Frames stay where they are, and everything that waits is as far away. */
function turn_back() {
	if (!$unseen(CLOCK)) return;
	forget_ends();
	const by = $trunc(elapsed() / page.frame) * page.frame;
	if (by <= 0 || !turn_animations_back(by)) return;
	$setNow($now() - by);
	for (let i = 0; i < timers.length; i++) timers[i].at -= by;
	if (page.frame_set !== false) page.frame_set -= by;
	if (search.acted_at !== undefined) search.acted_at -= by;
	if (page.history.changes > 0) page.history.changed_at -= by;
	// It only matters whether a person did something within the last five seconds.
	if (page.acted_at !== undefined) page.acted_at = $max(page.acted_at - by, $now() - 5000);
}
/**
 * A frame that only looks whether what has the focus still can, and what is under the mouse, does nothing if the focus is right and
 * the mouse has moved since. Every later change asks again.
 */
function skip_frame() {
	const waits = page.frame_waits,
		{ looks } = page.hand,
		at = looks ? -1 : place_of(waits, look_again);
	if (at >= 0) {
		for (let i = at + 1; i < waits.length; i++) waits[i - 1] = waits[i];
		$setLength(waits, waits.length - 1);
	}
	if (page.frame_set === false || !(page.frame_only_checks || page.frame_only_looks) || (looks && page.frame_only_looks)) return;
	if (page.checks_focus && page.focused !== null && !is_focusable(page.focused)) return;
	stop_timer(page.frame_timer);
	page.frame_set = page.checks_focus = page.frame_only_checks = page.frame_only_looks = false;
	page.frame_timer = 0;
}
/** Svelte has this run in a task of its own after an event. It only lets go of the event, so nobody can tell when it runs. */
const LETS_GO = '() => {\n\t\t\tlast_propagated_event_clear_scheduled = false;\n\t\t\tlast_propagated_event = null;\n\t\t}';
/** Runs at once what waits only for the task to end, if nobody can tell. Then no step has to come before or after it. */
function run_unnoticed() {
	for (let i = 0; i < timers.length;) {
		const { id, at, f, every } = timers[i];
		if (at > $now()) return;
		if (every === 0 && (typeof id === 'number' ? $functionText(f) === LETS_GO : id.loads !== undefined && $unseen(LOADING))) {
			stop_timer(id);
			$apply(f, $global(), []);
		} else i++;
	}
}
/** Forgets what the person left behind and nobody has looked at, so that states that differ only in that are one. */
function forget() {
	forget_events();
	count_motion_anew();
	search.runs_timer = root_timer = undefined;
	// A person does ten things a second at most.
	forget_address_changes(!by_clock);
	if (!is_due()) search.rushed = 0;
	const h = page.history;
	if ($unseen(HISTORY) && h.entries.length > 1) {
		h.entries = [h.entries[h.at]];
		h.at = 0;
	}
	if (search.acted_at !== undefined && $now() - search.acted_at >= page.frame) search.acted_at = undefined;
	for (let i = 0; i < timers.length; i++) if (timers[i].fresh === true) timers[i].fresh = undefined;
	const heard = [];
	for (let i = 0; i < page.queries.length; i++) if (listens(page.queries[i], 'change')) $push(heard, page.queries[i]);
	page.queries = heard;
	if ($unseen(PRESS)) {
		page.acted_at = undefined;
		page.was_active = false;
	}
	if ($unseen(RING)) {
		page.pointed = page.typed = false;
		page.ring = undefined;
	}
	closing_groups();
	if ($unseen(CLOSING)) {
		page.closing.allowed = 1;
		page.closing.grows = true;
	}
	if ($unseen(UNDO)) {
		page.edits.undo = [];
		page.edits.redo = [];
	}
	if (search.down || search.key !== null || page.drag !== null) return;
	if ($unseen(MOUSE)) {
		const { hand } = page;
		hand.over = hand.under = hand.down = hand.last = hand.place = hand.press = hand.anchor = hand.dismiss = hand.aside = null;
		hand.x = hand.y = hand.around = hand.dismiss_dialog = hand.choosing = hand.shown_press = undefined;
		hand.behind = hand.stretches = hand.looks = hand.sure = hand.pressed = false;
		hand.gone = 0;
		hand.was = null;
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
	'pointerover pointerenter pointermove pointerdown pointerup pointerout pointerleave pointerrawupdate gotpointercapture lostpointercapture mouseover mouseenter mousemove mousedown mouseup mouseout mouseleave click focus blur focusin focusout reset toggle beforetoggle cancel close introstart introend outrostart outroend'
);
/** Events that the steps in 02-keys.js bring about. */
const with_keys_brought = set_of('keydown keypress keyup input change beforeinput submit');
/** Whether all that is in here and can change is a box that a click ticks. Svelte hears of most events at the root of the page. */
const no_choice = set_of('button submit reset image hidden');
function only_boxes(x) {
	let only = true;
	each_element((e) => {
		if (!only || !contains_through_shadows(x === page.window ? page.document : x, e)) return;
		if (is_html(e, 'input'))
			only = input_type(e) === 'checkbox' || input_type(e) === 'radio' || no_choice[input_type(e)] === true;
		else if (is_html(e, 'textarea') || is_html(e, 'select') || is_editable(e)) only = false;
	});
	return only;
}
/** Whether clicks bring such an event about here, too. If nobody presses a key, that is all there is to try. */
const by_clicks_too = (x, type) => type === 'submit' || ((type === 'change' || type === 'input') && only_boxes(x));
/** Says what the parent gives as this prop, as the spec declares it. */
function told_prop(name, v) {
	const one_of = (values) => {
		let text = '';
		for (let i = 0; i < values.length; i++)
			text += `${i === 0 ? '' : i === values.length - 1 ? ' or ' : ', '}${values[i] === '' ? '""' : told_value(values[i])}`;
		return text;
	};
	if (is_declared(v, 'any'))
		return `${name} is ${one_of(v.values)}${v.values.length > 1 && !search.never.changesProps ? ', and can change' : ''}`;
	if (is_declared(v, 'oneOf')) return `${name} is ${one_of(v.values)}`;
	if (is_declared(v, 'returns')) return `${name} returns ${v.values.length === 0 ? 'nothing' : one_of(v.values)}`;
	if (!is_declared(v, 'settles')) return undefined;
	const { ok = [], error = [], throws = [] } = v.values,
		ways = [];
	if (ok.length > 0) $push(ways, `answers ${one_of(ok)}`);
	if (error.length > 0) $push(ways, `fails with ${one_of(error)}`);
	if (throws.length > 0 && !search.never.actsWhileCalled) $push(ways, `throws ${one_of(throws)}`);
	if (ways.length === 0) return `${name} never answers`;
	let text = `${name} ${ways[0]}`;
	for (let i = 1; i < ways.length; i++) text += `, or ${ways[i]}`;
	return text;
}
/** What is assumed whatever happens. */
function always_assumed() {
	const list = [];
	for (const name in search.parts.props) {
		const told = told_prop(name, search.parts.props[name]);
		if (told !== undefined) $push(list, told);
	}
	for (let i = 0; i < search.plugins.length; i++) $push(list, `the Vite plugin ${search.plugins[i]} changes nothing here`);
	for (const name in things) if (search.never[name]) $push(list, things[name]);
	for (let i = 0; i < search.not_given.length; i++) $push(list, `the parent does not give ${search.not_given[i]}`);
	for (const key in search.parts.props)
		if (is_declared(search.parts.props[key], 'any') && !search.never.changesProps) {
			$push(list, 'no prop changes twice in one task');
			break;
		}
	for (const name in search.limits)
		$push(list, `no more than ${search.limits[name]} calls of ${name} are open at once, and longer runs are not covered`);
	for (let i = 0; i < search.leaves.length; i++) $push(list, `the component may leave behind ${search.leaves[i]}`);
	for (let i = 0; i < search.may_be_stale.length; i++) $push(list, `${search.may_be_stale[i]} may be out of date`);
	for (const name in search.time.fair) $push(list, `each call of ${name} is answered at some time`);
	if (search.time.timers) $push(list, 'each timer runs at some time, unless it is stopped');
	if ($ownKeys(search.step_rules).length > 0)
		$push(list, 'rules for steps say nothing of mounting, nor of a component that is gone unless they read "gone"');
	return list;
}
/**
 * What one rule says of this state, which is a copy that nobody goes on with. First come the invariants, then the conditions of
 * properties. The variables of a component that was taken away mean nothing any more. So what reads them is judged only until
 * then, unless it asks whether the component is gone.
 */
function judge_rule(number) {
	const names = $ownKeys(search.rules),
		now = about_now(),
		assumed = [];
	if (number >= names.length) {
		const { name, f } = search.time.conditions[number - names.length],
			v = rule_holds(now, f, `the condition in ${name}`);
		if (v === undefined) $push(assumed, says_nothing(name));
		return { name, holds: v === undefined ? 2 : v ? 1 : 0, assumed };
	}
	const name = names[number],
		v = rule_holds(now, search.rules[name], `the invariant ${name}`);
	if (v === undefined) $push(assumed, says_nothing(name));
	return { name, holds: v === undefined ? 2 : v ? 1 : 0, assumed };
}
const says_nothing = (name) =>
	`${name} says nothing of what happens after the component is gone, because it reads its variables and not "gone"`;
/** What is wrong with a state whatever the spec says, and what is not covered in it. This is a copy, too. */
function judge_state() {
	const broken = left_behind(),
		unheard = { __proto__: null },
		assumed = [];
	const look = (x) => {
		const list = x.$listeners;
		if (list !== null && list !== undefined)
			for (let i = 0; i < list.length; i++) {
				const { type } = list[i];
				if (type === 'resize' && (x === page.window || x === page.viewport)) continue;
				if (brought[type] !== true && !(with_keys_brought[type] === true && (!search.never.keys || by_clicks_too(x, type))))
					unheard[type] = true;
			}
	};
	look(page.window);
	look(page.viewport);
	if (listens(page.window, 'focus') || listens(page.window, 'blur')) unheard['whether the window has the focus'] = true;
	look(page.document);
	look(root_element(page.document));
	let pictures = false,
		toggles = false;
	each_element((e) => {
		look(e);
		for (const _ in e.$toggles) toggles = true;
		if (is_html(e, 'img') && is_taken_as_loaded(e)) pictures = true;
		if (e.$shadow !== null) look(e.$shadow);
		if (!search.never.clicks && is_text_field(e) && (!$unseen(MOUSE) || !$unseen(PRESS) || click_matters(e)))
			unheard['a press in a text field that is let go elsewhere'] = true;
	});
	unheard_keys(unheard);
	if (!$unseen(FINER)) unheard['what pressed: which button, which keys with it, a finger or a pen, and how many times'] = true;
	if (!$unseen(CLOCK) && !search.never.waits) unheard['how much time passes: only some lengths of time were tried'] = true;
	if (more_delays()) unheard['how long somebody waits between timers: only some moments were tried'] = true;
	for (const name in page.looked_at) unheard[name] = true;
	const list = [];
	for (const type in unheard) $push(list, type);
	if (!$unseen(GAPS))
		$push(assumed, 'a timer runs when it is due, or up to 8 ms later. That does not add up when one timer starts the next');
	if (!$unseen(GAPS) && page.frame_calls.length > 0) $push(assumed, 'a frame comes every 16 ms');
	if (search.rushed >= MOST_RUSHED) $push(assumed, 'nobody does more than three things while a task waits that is already due');
	if (page.gave_ids) $push(assumed, 'crypto.randomUUID never gives the same twice, and what is in it makes no difference');
	if (pictures) $push(assumed, 'every picture is there and has loaded');
	if (page.hand.press !== null && page.hand.press.source !== null)
		$push(assumed, 'who presses on something that can be dragged and moves the mouse off it moves it 4 pixels or more');
	keys_assumed(assumed);
	// The last thing that is asked, because it changes everything. What was opened or closed tells the program so in a task of its own.
	if (!search.gone && !search.untold && !toggles && $jobs() === 0) {
		const old = search.out_of_date(search.may_be_stale, () => $outside(false));
		for (let i = 0; i < old.length; i++) $push(broken, old[i]);
		if (old.gave_up) $push(assumed, 'nobody looked whether the page is out of date in states where to read it changes the state');
	}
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
	if (search.log.length > 0) step.log = search.log;
	if (page.given_ids.length > 0) step.ids = page.given_ids;
	page.given_ids = [];
	search.log = [];
	search.errors = [];
	const { kept, fair } = calls_since();
	return to_json({ errors, told: to_json(step), cut, kept, fair, before: search.before ?? '' });
}

$$Check = (what, about) => {
	switch (what) {
		case 'page': {
			const { now, others, places } = $parseJson($setting('screen'));
			if (places) $seen(PLACES);
			page.media = now;
			page.tries_screens = true;
			before_wait = hear_of_timer;
			search.screens = others;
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
		case 'where':
			return to_json(page_now());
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
			// First, because what still has to run keeps the page from being looked at.
			run_unnoticed();
			// As between two tasks of any page.
			if (!page.motion || timers.length === 0 || timers[0].at > $now()) before_rest?.();
			if (page.hand.over !== null) with_known_rules(notice_hidden);
			page.just_looks = false;
			skip_frame();
			forget();
			turn_back();
			// Only the very next frame shows what somebody did. A later one is the end of an animation, and nobody waits for that.
			if (page.frame_set === false || page.frame_timer !== search.frame) search.frame = null;
			if (search.acted && page.frame_set !== false && page.frame_set - elapsed() <= page.frame) search.frame = page.frame_timer;
			search.acted = false;
			if (search.mount !== null && !search.down) with_known_rules(note_parts);
			search.changed = null;
			search.fresh = [];
			const said = told_step(about);
			search.before = null;
			return said;
		}
		case 'part':
			return told_step(about);
		case 'properties':
			return told_properties();
		case 'write':
			return write_state($parseJson(about));
		case 'before':
			search.before = about;
			return;
		case 'judge step': {
			const { before, names } = $parseJson(about);
			return judge_step(before, names);
		}
		case 'rule':
			return to_json(judge_rule(about));
		case 'judge':
			return to_json(judge_state());
	}
};
