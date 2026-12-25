// CSS animations and transitions.
//
// They start when styles are worked out: after the callbacks of a frame, and when a program asks for a computed style or
// for animations. What an element looked like then is kept in `e.$motion`, because a transition starts from it. Pages
// whose sheets say nothing about animations or transitions keep nothing and get no frames for it.

/** Whether some declaration of this page said that something moves by itself. */
page.motion = false;
/** Names of all properties that were declared. Others cannot change, and so need no look. */
page.declared = { __proto__: null };
page.declared_names = [];
/** What came into the page, and whose own style or class changed, since the clock last moved. Kept only until `page.motion`. */
page.fresh = [];
page.restyled = [];
page.moving = [];
/** Whether somebody listens for the rounds of an animation. If not, no frame is made for them. */
page.hears_rounds = false;
page.motion_count = 0;
/** What sheets started comes before what a program did: animations, and transitions before those. */
const OF_ANIMATIONS = -1e9,
	OF_TRANSITIONS = -2e9;
/** Only the order in which sheets started things matters, and only of what is still there. So the numbers begin at 1 again. */
function count_motion_anew() {
	const all = [],
		add = (a) => {
			if (a.$css === undefined || has(all, a)) return;
			let at = all.length;
			while (at > 0 && started(all[at - 1]) > started(a)) at--;
			put_in(all, at, a);
		},
		first = (a) => (a.$css === 'transition' ? OF_TRANSITIONS : OF_ANIMATIONS),
		started = (a) => a.$play_id - first(a);
	for (let i = 0; i < page.animations.length; i++) add(page.animations[i]);
	for (let i = 0; i < page.animation_events.length; i++) add(page.animation_events[i].a);
	for (let i = 0; i < page.moving.length; i++)
		for (const part in page.moving[i].$motion) {
			const m = page.moving[i].$motion[part];
			for (let k = 0; k < m.animations.length; k++) add(m.animations[k].a);
			for (let k = 0; k < m.transitions.length; k++) add(m.transitions[k]);
		}
	for (let i = 0; i < all.length; i++) all[i].$play_id = first(all[i]) + i + 1;
	page.motion_count = all.length;
}

const CSSAnimation = new_interface('CSSAnimation', Animation, null, {
	get animationName() {
		return animation_of(this).$css_name ?? illegal();
	}
});
const CSSTransition = new_interface('CSSTransition', Animation, null, {
	get transitionProperty() {
		return animation_of(this).$css_name ?? illegal();
	}
});

function note_declared(name, value) {
	if (page.declared[name] === true && page.motion) return;
	if (page.declared[name] !== true) {
		page.declared[name] = true;
		put_sorted(page.declared_names, name);
		if (name === 'background') note_declared('background-color');
		if (page.old === undefined && has(all_shorthands, name)) {
			page.declared.variables = true;
			for (let parts = longhands(name), i = 0; i < parts.length; i++) note_declared(parts[i]);
		}
		if (logical_names[name] !== undefined && page.old === undefined) {
			page.declared.logical = true;
			for (const other in logical_of) if (has(logical_of[other], name)) note_declared(other);
		}
	}
	if (page.motion || page.old?.no_motion === true || !(starts_with(name, 'transition') || starts_with(name, 'animation'))) return;
	const low = ascii_lower(value);
	if (low === 'none' || low === '0s' || low === 'initial' || low === 'all') return;
	begin_motion();
}
/** From now on it matters what things looked like. So look now, before what was just declared counts. */
function begin_motion() {
	page.motion = true;
	const fresh = page.fresh,
		doubt = page.restyled;
	page.fresh = [];
	page.restyled = [];
	if (page.document === undefined || root_element(page.document) === null) return;
	look_at_all((e, shown) => {
		if (!shown) return;
		for (let i = 0; i < fresh.length; i++) if (contains_through_shadows(fresh[i], e)) return;
		const m = motion_of(e, '');
		m.seen = seen_style(e, undefined);
		m.doubt = has(doubt, e);
	});
}
/** Before a style attribute gets its first word about movement, the page is looked at as it is. */
const look_ahead = (e, value) => {
	if (($indexOf(value, 'transition', 0) >= 0 || $indexOf(value, 'animation', 0) >= 0) && is_connected(e))
		parse_declarations(value);
};
before_rest = () => {
	if (!page.motion) forget_changes();
	else if (task_ran && page.old?.no_motion !== true && !stays_still()) ask_frame();
};
/** Whether sheets move nothing now but what is only seen. Then it needs no frame to know how the page looks from here on. */
function stays_still() {
	if (!page.tries_screens || !$unseen(LOOKS) || page.frame_set !== false || page.moving.length > 0) return false;
	const all = [];
	let still = true;
	look_at_all((e, shown) => {
		if (!still || !shown) return;
		$push(all, e);
		for (let i = -1; i < 2 && still; i++) {
			const pseudo = i < 0 ? undefined : motion_pseudos[i];
			if (pseudo !== undefined && !has_pseudo_rule(e, pseudo)) continue;
			const names = css_list(e, 'animation-name', pseudo);
			for (let k = 0; k < names.length; k++) {
				const rule = names[k] === 'none' ? undefined : keyframes_named(e, names[k]);
				if (names[k] !== 'none' && (rule === undefined || !moves_unseen(rule))) still = false;
			}
			const moved = css_list(e, 'transition-property', pseudo),
				takes = (list) => {
					for (let k = 0; k < list.length; k++) if (css_seconds(list[k]) > 0) return true;
					return false;
				};
			if (still && (takes(css_list(e, 'transition-duration', pseudo)) || takes(css_list(e, 'transition-delay', pseudo))))
				for (let k = 0; k < page.declared_names.length; k++)
					if (can_move(page.declared_names[k]) && covers(e, moved, page.declared_names[k]) >= 0) still = false;
		}
	});
	if (!still) return false;
	for (let i = 0; i < all.length; i++) {
		const m = motion_of(all[i], '');
		m.seen = seen_style(all[i], undefined);
		m.doubt = false;
	}
	return true;
}
function forget_changes() {
	if (page.fresh.length > 0) page.fresh = [];
	if (page.restyled.length > 0) page.restyled = [];
}

/** Calls `f` with every element of the page, and whether it has a box. */
function look_at_all(f) {
	const visit = (e, shown) => {
		if (e.$node !== 1) return;
		if (shown) shown = computed(e, 'display') !== 'none' || is_leaving(e);
		f(e, shown);
		if (is_html(e, 'select') && pops_up(e) && is_page_drawn(e)) shown &&= is_list_open(e) || is_leaving(options_popover(e));
		const closed = is_html(e, 'details') && !has_attribute(e, 'open');
		if (e.$shadow !== null) for (let c = e.$shadow.$first; c !== null; c = c.$after) visit(c, shown);
		for (let c = e.$first; c !== null; c = c.$after) {
			if (c.$node !== 1) continue;
			const slot = e.$shadow === null ? undefined : slot_of(c);
			visit(c, slot === null ? false : slot !== undefined ? has_box(slot) : shown && !(closed && !activated.summary(c)));
		}
	};
	with_known_rules(() => visit(root_element(page.document), true));
}
function motion_of(e, part) {
	const all = (e.$motion ??= { __proto__: null });
	return (all[part] ??= {
		__proto__: null,
		seen: undefined,
		doubt: false,
		animations: [],
		transitions: [],
		done: { __proto__: null }
	});
}
const no_transition = set_of(
	'animation transition background flex font grid columns direction unicode-bidi writing-mode content quotes will-change contain'
);
/** What moves and is only seen. It changes nothing that a script gets to know, unless it asks or listens. */
const only_seen = set_of(
		'opacity mask mask-image mask-position mask-size -webkit-mask-position -webkit-mask-image -webkit-mask-size opacity filter backdrop-filter color background background-position outline outline-width outline-style background-color background-image background-position-x background-position-y background-size background-repeat background-attachment background-origin background-clip border-top-color border-right-color border-bottom-color border-left-color border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius outline-color outline-offset box-shadow text-shadow text-decoration-color text-underline-offset caret-color accent-color fill stroke stroke-dashoffset stroke-dasharray stroke-width fill-opacity stroke-opacity'
	),
	/** These say where something is and how large. That matters once a browser found that nobody can click there. */
	only_moved = set_of(
		'transform transform-origin perspective translate scale rotate offset-distance clip-path width height min-width min-height max-width max-height block-size inline-size max-block-size max-inline-size aspect-ratio top right bottom left margin-top margin-right margin-bottom margin-left padding-top padding-right padding-bottom padding-left border-top-width border-right-width border-bottom-width border-left-width font-size letter-spacing word-spacing line-height text-indent gap row-gap column-gap flex-basis flex-grow flex-shrink grid-template-rows grid-template-columns vertical-align z-index'
	);
function nobody_looks(name) {
	if (!page.tries_screens || !$unseen(LOOKS)) return false;
	if (only_seen[name] === true) return true;
	if (only_moved[name] === true) {
		$asksScreen('places');
		return $unseen(PLACES);
	}
	const parts = longhands(name);
	if (parts === undefined) return false;
	for (let i = 0; i < parts.length; i++) if (!nobody_looks(parts[i])) return false;
	return true;
}
function moves_unseen(rule) {
	for (let i = 0; i < rule.$rules.length; i++) {
		const list = rule.$rules[i].$list;
		for (let k = 0; k < list.length; k++) if (!starts_with(list[k][0], 'animation-') && !nobody_looks(list[k][0])) return false;
	}
	return page.tries_screens && $unseen(LOOKS);
}
/** Whether sheets can move a property of an element, or what it inherits. */
function may_move(e, name) {
	const parts = longhands(name) ?? [name],
		touches = (list, x) => {
			for (let i = 0; i < parts.length; i++) if (covers(x, list, parts[i]) >= 0) return true;
			return false;
		};
	for (let x = e; x !== null && x.$node === 1; x = flat_parent(x)) {
		// Few read a pseudo element, and then all counts.
		const names = css_list(x, 'animation-name');
		for (let k = 0; k < names.length; k++) {
			const rule = names[k] === 'none' ? undefined : keyframes_named(x, names[k]);
			for (let i = 0; rule !== undefined && i < rule.$rules.length; i++) {
				const list = rule.$rules[i].$list;
				for (let j = 0; j < list.length; j++) if (touches([list[j][0]], x)) return true;
			}
		}
		if (touches(css_list(x, 'transition-property'), x)) {
			const times = css_list(x, 'transition-duration'),
				waits = css_list(x, 'transition-delay');
			for (let k = 0; k < times.length; k++) if (css_seconds(times[k]) > 0) return true;
			for (let k = 0; k < waits.length; k++) if (css_seconds(waits[k]) > 0) return true;
		}
	}
	return false;
}
const can_move = (name) =>
	no_transition[name] !== true &&
	!starts_with(name, 'transition-') &&
	!starts_with(name, 'animation-') &&
	(logical_names[name] === undefined || page.old !== undefined) &&
	longhands(name) === undefined &&
	!nobody_looks(name);
function seen_style(e, pseudo) {
	const out = { __proto__: null };
	for (let i = 0; i < page.declared_names.length; i++) {
		const name = page.declared_names[i];
		if (can_move(name)) out[name] = computed(e, name, pseudo);
	}
	if (page.declared['transition-behavior'] === true && page.old === undefined) out.display = computed(e, 'display', pseudo);
	return out;
}
/** Whether an element without a box is still seen, because its `display` changes later than the rest of its style. */
function is_leaving(e, pseudo = undefined) {
	if (e.$list_of !== undefined) return is_leaving(e.$list_of, PICKER);
	if (!page.motion || page.old !== undefined) return false;
	const m = e.$motion?.[pseudo ?? ''];
	if (m === undefined) return false;
	for (let i = 0; i < m.transitions.length; i++)
		if (m.transitions[i].$css_name === 'display' && m.transitions[i].$end === 'none')
			return play_state(m.transitions[i]) !== 'finished';
	if (!updating_motion || m.seen?.display === undefined || m.seen.display === 'none' || computed(e, 'display', pseudo) !== 'none')
		return false;
	const names = css_list(e, 'transition-property', pseudo),
		at = covers(e, names, 'display'),
		pick = (what) => {
			const list = css_list(e, `transition-${what}`, pseudo);
			return list[at % list.length];
		};
	if (at < 0 || pick('behavior') !== 'allow-discrete' || $max(css_seconds(pick('duration')), 0) + css_seconds(pick('delay')) <= 0)
		return false;
	// Whether it stays above the page for that long is something of its own.
	if (covers(e, names, 'overlay') >= 0 && (pseudo === PICKER || popover_kind(e) !== null || is_html(e, 'dialog')))
		$refuse('layout');
	return true;
}
const DETAILS = '::details-content';
const motion_pseudos = ['::before', '::after'];
let updating_motion = false;
/** Works out the styles of the page, and starts and stops what follows from them. */
function update_motion() {
	if (!page.motion) {
		forget_changes();
		return;
	}
	if (page.old?.no_motion === true || updating_motion || root_element(page.document) === null) return;
	updating_motion = true;
	const before = page.moving;
	page.moving = [];
	try {
		look_at_all((e, shown) => {
			update_motion_of(e, undefined, shown);
			if (is_html(e, 'select') && pops_up(e) && (e.$motion?.[PICKER] !== undefined || has_pseudo_rule(e, PICKER)))
				update_motion_of(e, PICKER, shown && is_page_drawn(e) && (is_list_open(e) || is_leaving(e, PICKER)));
			if (page.tries_screens && is_html(e, 'details') && has_pseudo_rule(e, DETAILS)) {
				const names = css_list(e, 'transition-property', DETAILS);
				if (covers(e, names, 'content-visibility') >= 0 && has(css_list(e, 'transition-behavior', DETAILS), 'allow-discrete'))
					$refuse('CSS transitions of content-visibility');
			}
			for (let i = 0; i < 2; i++) {
				const m = e.$motion?.[motion_pseudos[i]],
					content = shown && has_pseudo_rule(e, motion_pseudos[i]) ? computed(e, 'content', motion_pseudos[i]) : 'none';
				if (
					content !== 'none' &&
					content !== 'normal' &&
					content !== undefined &&
					computed(e, 'display', motion_pseudos[i]) !== 'none'
				)
					update_motion_of(e, motion_pseudos[i], true);
				else if (m !== undefined) update_motion_of(e, motion_pseudos[i], false);
			}
		});
		for (let i = 0; i < before.length; i++) if (!has(page.moving, before[i])) stop_motion(before[i]);
	} finally {
		updating_motion = false;
	}
	ask_animation_frame();
}
/** What left the page, or has no box any more, moves no more. */
function stop_motion(e) {
	if (!is_connected(e) || e.$document !== page.document) for (const part in e.$motion) stop_part(e.$motion[part]);
}
function stop_part(m) {
	for (let i = 0; i < m.transitions.length; i++) drop_animation(m.transitions[i]);
	for (let i = 0; i < m.animations.length; i++) drop_animation(m.animations[i].a);
	m.animations = [];
	m.transitions = [];
	m.done = { __proto__: null };
	m.seen = undefined;
	m.doubt = false;
}
function update_motion_of(e, pseudo, shown) {
	const part = pseudo ?? '',
		had = e.$motion?.[part];
	if (!shown) {
		if (had !== undefined) stop_part(had);
		return;
	}
	const m = had ?? motion_of(e, part);
	update_css_animations(e, pseudo, m);
	update_transitions(e, pseudo, m);
	if (m.animations.length > 0 || m.transitions.length > 0) {
		if (!has(page.moving, e)) $push(page.moving, e);
	}
}

// Animations

const css_list = (e, name, pseudo) => css_split(computed(e, name, pseudo) ?? '', ',');
const css_seconds = (s) => {
	const d = dimension(s ?? '0s');
	return d === undefined ? 0 : d.unit === 'ms' ? d.n : $math_floor(d.n * 1e6 + 0.5) / 1e3;
};
const quiet_easing = (s) => {
	try {
		return read_easing(s);
	} catch {
		return read_easing('ease');
	}
};
function keyframes_named(e, name) {
	let found;
	const look = (rules) => {
		for (let i = 0; i < rules.length; i++) {
			const r = rules[i];
			if (r.$rule === 'keyframes') {
				if (r.$text === name) found = r;
			} else if (r.$rule === 'import') {
				const inner = imported_rules(r);
				if (inner !== undefined) look(inner);
			} else if (
				r.$rule === 'layer' ||
				(r.$rule === 'media' && media_holds(r.$text)) ||
				(r.$rule === 'supports' && supports_holds(r.$text))
			)
				look(r.$rules);
		}
	};
	for (let root = root_of(e); found === undefined; root = root_of(root.$host)) {
		const all = sheets_in(root),
			adopted = root.$kept?.adopted;
		if (adopted !== undefined) for (let i = 0; i < adopted.length; i++) $push(all, adopted[i]);
		for (let i = 0; i < all.length; i++) if (sheet_applies(all[i], root)) look(all[i].$rules);
		if (root.$mode === undefined) break;
	}
	return found;
}
/** The frames that an effect takes, from the rules of `@keyframes`. */
function frames_from_rules(rule, easing) {
	const out = [];
	for (let i = 0; i < rule.$rules.length; i++) {
		const r = rule.$rules[i],
			keys = split(r.$text, ',');
		for (let j = 0; j < keys.length; j++) {
			const n = dimension(strip(keys[j]));
			if (n === undefined || n.unit !== '%' || n.n < 0 || n.n > 100) continue;
			const at = n.n / 100,
				own = declared(r.$list, 'animation-timing-function'),
				how = declared(r.$list, 'animation-composition'),
				curve = own === undefined ? easing : quiet_easing(own[1]),
				composite = how === undefined ? 'auto' : how[1];
			let k = 0;
			while (
				k < out.length &&
				(out[k].at < at || (out[k].at === at && (out[k].easing.text !== curve.text || out[k].composite !== composite)))
			)
				k++;
			if (k >= out.length || out[k].at !== at)
				put_in(out, k, { __proto__: null, offset: at, at, easing: curve, raw: curve.text, composite, values: [] });
			for (let x = 0; x < r.$list.length; x++) {
				const d = r.$list[x],
					name = d[0];
				if (d[2] || starts_with(name, 'animation-')) continue;
				const values = out[k].values,
					value = [name, d[1], css_expand(name, d[1])];
				let to = -1;
				for (let y = 0; y < values.length; y++) if (values[y][0] === name) to = y;
				if (to >= 0) values[to] = value;
				else $push(values, value);
			}
		}
	}
	return out;
}
function update_css_animations(e, pseudo, m) {
	const names = css_list(e, 'animation-name', pseudo);
	if (m.animations.length === 0 && (names.length === 0 || (names.length === 1 && names[0] === 'none'))) return;
	const get = (what) => css_list(e, `animation-${what}`, pseudo),
		durations = get('duration'),
		delays = get('delay'),
		counts = get('iteration-count'),
		ways = get('direction'),
		fill = get('fill-mode'),
		states = get('play-state'),
		curves = get('timing-function'),
		mixes = get('composition'),
		old = copy(m.animations),
		now = [];
	for (let i = names.length - 1; i >= 0; i--) {
		const at = (list, usual) => (list.length === 0 || list[0] === '' ? usual : list[i % list.length]);
		let name = names[i];
		if (name === 'none') continue;
		if ($charCode(name, 0) === 34 || $charCode(name, 0) === 39) name = $sub(name, 1, name.length - 1);
		const rule = keyframes_named(e, name);
		if (rule === undefined || moves_unseen(rule)) continue;
		const count = at(counts, '1'),
			curve = at(curves, 'ease'),
			state = at(states, 'running'),
			mix = at(mixes, 'replace');
		const timing = {
			__proto__: null,
			duration: css_seconds(at(durations, '0s')),
			delay: css_seconds(at(delays, '0s')),
			iterations: count === 'infinite' ? Infinity : (css_number(count) ?? 1),
			direction: at(ways, 'normal'),
			fill: at(fill, 'none')
		};
		const about = `${timing.duration} ${timing.delay} ${timing.iterations} ${timing.direction} ${timing.fill}`;
		let known;
		for (let j = old.length - 1; j >= 0 && known === undefined; j--)
			if (old[j].name === name) {
				known = old[j];
				take_out(old, j);
			}
		if (known === undefined) {
			const f = new_effect(e, null),
				a = make_animation(CSSAnimation.prototype, f, page.document.timeline);
			f.$pseudo = pseudo ?? null;
			known = { __proto__: null, name, a, about, state: 'running', curve: undefined, rule: undefined };
			a.$css = 'animation';
			a.$css_name = name;
			a.$phase = 'idle';
			a.$round = 0;
			// Before all that a program starts, and after transitions.
			a.$play_id = ++page.motion_count + OF_ANIMATIONS;
			for (const key in timing) f.$timing[key] = timing[key];
			play_animation(a, true);
		} else if (known.about !== about) {
			known.about = about;
			if (known.a.$effect !== null) {
				for (const key in timing) known.a.$effect.$timing[key] = timing[key];
				settle_finish(known.a, false, false);
				ask_frame();
			}
		}
		if (known.a.$effect !== null) {
			known.a.$effect.$composite = mix;
			if (known.rule !== rule || known.curve !== curve || known.size !== rule.$rules.length)
				known.a.$effect.$frames = frames_from_rules(rule, quiet_easing(curve));
		}
		known.rule = rule;
		known.curve = curve;
		known.size = rule.$rules.length;
		if (known.state !== state) {
			known.state = state;
			if (state === 'paused') pause_animation(known.a);
			else play_animation(known.a, false);
		}
		put_in(now, 0, known);
	}
	for (let i = 0; i < old.length; i++) drop_animation(old[i].a);
	m.animations = now;
}

// Transitions

const covers = (e, list, name) => {
	for (let i = list.length - 1; i >= 0; i--) {
		const p = list[i];
		if (p === 'all' || p === name || (p === 'background' && name === 'background-color')) return i;
		const parts = longhands(p);
		if (parts === undefined) {
			if (physical_name(e, p) === name) return i;
			continue;
		}
		for (let j = 0; j < parts.length; j++) if (physical_name(e, parts[j]) === name) return i;
	}
	return -1;
};
/** Both ends of a change, or undefined if there is nothing between them. */
function ends_of(e, name, from, to) {
	if (from === to || from === undefined || to === undefined) return undefined;
	return (name === 'visibility' && (from === 'visible' || to === 'visible')) || can_mix(e, name, from, to)
		? [from, to]
		: undefined;
}
function update_transitions(e, pseudo, m) {
	let before = m.seen;
	if (
		page.declared.transition !== true &&
		page.declared['transition-duration'] !== true &&
		page.declared['transition-delay'] !== true
	) {
		if (before === undefined) m.seen = { __proto__: null };
		return;
	}
	const after = (m.seen = seen_style(e, pseudo));
	if (before === undefined) {
		if (page.has_starts !== true || page.old !== undefined) return;
		// It is seen for the first time, and comes from what its page says for that.
		starting = e;
		try {
			before = seen_style(e, pseudo);
		} finally {
			starting = null;
		}
	}
	const get = (what) => css_list(e, `transition-${what}`, pseudo),
		names = get('property'),
		durations = get('duration'),
		delays = get('delay'),
		curves = get('timing-function'),
		kinds_of = get('behavior');
	const running = (name) => {
		for (let i = 0; i < m.transitions.length; i++) if (m.transitions[i].$css_name === name) return m.transitions[i];
		return undefined;
	};
	const drop = (a) => take_out(m.transitions, place_of(m.transitions, a));
	// Those that are over.
	for (let i = m.transitions.length - 1; i >= 0; i--) {
		const a = m.transitions[i];
		// What nobody has been told of yet is not over.
		if (
			a.$waits === null &&
			play_state(a) !== 'running' &&
			play_state(a) !== 'paused' &&
			(a.$phase === 'after' || page.old !== undefined || play_state(a) === 'idle')
		) {
			if (play_state(a) === 'finished') m.done[a.$css_name] = a.$end;
			drop(a);
		}
	}
	// What is in there stays for a while and can be used, which nothing here follows.
	if (page.tries_screens) {
		const at = covers(e, names, 'content-visibility');
		if (
			at >= 0 &&
			has(kinds_of, 'allow-discrete') &&
			$max(css_seconds(durations[at % durations.length]), 0) + css_seconds(delays[at % delays.length]) > 0
		)
			$refuse('CSS transitions of content-visibility');
	}
	const starts = [];
	let could = false,
		did = false;
	for (const name in after) {
		// Nothing had declared it when it was last looked at.
		if (before[name] === undefined)
			before[name] = resolved(e, name, pseudo === undefined ? browser_style(e, name) : undefined, pseudo);
		const at = covers(e, names, name),
			old = running(name),
			end = after[name];
		if (at < 0) {
			if (old !== undefined) {
				drop(old);
				drop_animation(old);
			}
			delete m.done[name];
			continue;
		}
		const pick = (list) => list[at % list.length],
			duration = css_seconds(pick(durations)),
			delay = css_seconds(pick(delays)),
			lasts = $max(duration, 0) + delay > 0;
		if (lasts) could = true;
		if (old === undefined) {
			if (m.done[name] !== undefined) {
				if (m.done[name] === end) continue;
				delete m.done[name];
			}
			if (before[name] === end || !lasts || covered(e, pseudo, name)) continue;
			const ends =
				ends_of(e, name, before[name], end) ??
				(pick(kinds_of) === 'allow-discrete' && before[name] !== undefined && end !== undefined
					? [before[name], end]
					: undefined);
			if (ends === undefined) continue;
			did = true;
			$push(starts, [name, ends, end, duration, delay, pick(curves), before[name], 1]);
			continue;
		}
		if (old.$end === end) continue;
		const f = old.$effect,
			now =
				f === null
					? before[name]
					: node_text(name, value_in(f, name, transition_place(f), text_node(before[name])) ?? text_node(before[name])),
			ends = ends_of(e, name, now, end);
		drop(old);
		if (!lasts || ends === undefined) {
			drop_animation(old);
			continue;
		}
		if (old.$reversing_from === end) {
			const w = f === null ? { __proto__: null, progress: 1 } : transition_place(f),
				part = $min($max($math_abs((w.progress ?? 0) * old.$shortened + (1 - old.$shortened)), 0), 1);
			drop_animation(old);
			$push(starts, [name, ends, end, duration * part, delay < 0 ? delay * part : delay, pick(curves), old.$end, part]);
			continue;
		}
		drop_animation(old);
		$push(starts, [name, ends, end, duration, delay, pick(curves), now, 1]);
	}
	// What ends is told before what begins.
	for (let i = 0; i < starts.length; i++) {
		const x = starts[i];
		$push(m.transitions, start_transition(e, pseudo, x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7]));
	}
	// It changed before the page said for the first time that something moves, and what it was then is gone.
	if (could && !did && m.doubt) $refuse('CSS transitions of a style that changed just before');
	m.doubt = false;
}
/** What a program animates looks the same before and after, whatever the sheets say. */
const covered = (e, pseudo, name) => {
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i],
			f = a.$effect;
		if (
			a.$css !== 'transition' &&
			f !== null &&
			f.$target === e &&
			(f.$pseudo ?? undefined) === pseudo &&
			has(effect_names(f), name) &&
			effect_where(f).progress !== null
		)
			return true;
	}
	return false;
};
const transition_place = (f) => {
	const w = effect_where(f);
	return w.progress === null ? { __proto__: null, progress: w.phase === 'after' ? 1 : 0, before: false } : w;
};
function start_transition(e, pseudo, name, ends, end, duration, delay, curve, reversing_from, shortened) {
	const f = new_effect(e, null),
		plain = { __proto__: null, text: 'linear', kind: 'linear' },
		a = make_animation(CSSTransition.prototype, f, page.document.timeline);
	f.$pseudo = pseudo ?? null;
	f.$timing.duration = duration;
	f.$timing.delay = delay;
	f.$timing.fill = 'backwards';
	f.$timing.easing = quiet_easing(curve);
	for (let i = 0; i < 2; i++)
		$push(f.$frames, {
			__proto__: null,
			offset: i,
			at: i,
			easing: plain,
			raw: 'linear',
			composite: 'auto',
			values: [[name, ends[i], [[name, ends[i]]]]]
		});
	a.$css = 'transition';
	a.$css_name = name;
	a.$phase = 'idle';
	a.$round = 0;
	a.$end = end;
	a.$reversing_from = reversing_from;
	a.$shortened = shortened;
	a.$play_id = ++page.motion_count + OF_TRANSITIONS;
	play_animation(a, true);
	// It is told that it began even if it ends before the next frame. Animations are only told of at frames.
	if (page.old === undefined) note_motion_events(a, undefined, true);
	return a;
}

// Events

/** Ends what the sheets started. If it was over, but nobody knew yet, they never hear that it ended. */
function drop_animation(a) {
	const f = a.$effect;
	if (page.old === undefined && f !== null && a.$phase !== 'after' && a.$phase !== 'idle' && play_state(a) !== 'idle') {
		const w = effect_where(f),
			t = f.$timing,
			whole = active_time_of(t);
		if (w.phase === 'after') note_motion_events(a, $max($min(effect_end(a) - t.delay, whole), 0));
	}
	cancel_animation(a);
}
const phase_places = { __proto__: null, idle: 0, before: 1, active: 2, after: 3 };
/** Notes what has to be said about an animation or a transition of a sheet since it was last looked at. */
function note_motion_events(a, gone_at = undefined, new_now = false) {
	if (a.$css === undefined) return;
	const f = a.$effect,
		transition = a.$css === 'transition',
		was = a.$phase,
		last_round = a.$round;
	const w =
		f === null || gone_at !== undefined || play_state(a) === 'idle'
			? { __proto__: null, phase: 'idle', iteration: 0 }
			: effect_where(f);
	if (
		!new_now &&
		a.$waits !== null &&
		gone_at === undefined &&
		was === 'idle' &&
		a.$start === null &&
		a.$line !== null &&
		a.$waits !== 'pause'
	)
		return;
	a.$phase = w.phase;
	a.$round = w.iteration ?? 0;
	const target = f?.$target ?? a.$last_target,
		pseudo = f?.$pseudo ?? '';
	if (target === null || target === undefined) return;
	a.$last_target = target;
	const t = f?.$timing ?? new_timing(),
		active_for = active_time_of(t),
		first = $max($min(-t.delay, active_for), 0),
		last = $max($min(effect_end(a) - t.delay, active_for), 0);
	const say = (type, passed) => {
		const at_once = type === 'cancel' || a.$start === null,
			line = at_once ? line_time(a) : a.$start + (t.delay + passed) / (a.$rate === 0 ? 1 : a.$rate),
			F = transition ? TransitionEvent : AnimationEvent,
			more = { __proto__: null, elapsedTime: passed / 1000, pseudoElement: pseudo };
		more[transition ? 'propertyName' : 'animationName'] = a.$css_name;
		$push(page.animation_events, { __proto__: null, a, type: `${a.$css}${type}`, time: passed, line, target, F, more, at_once });
	};
	const from = phase_places[was],
		to = phase_places[w.phase];
	if (from === to) {
		if (!transition && to === 2 && a.$round !== last_round) say('iteration', duration_of(t) * (a.$round - t.iterationStart));
		return;
	}
	if (to === 0) {
		if (from !== 3) say('cancel', gone_at ?? 0);
		return;
	}
	if (transition && from === 0) say('run', first);
	if (from < 2) {
		if (to >= 2) say('start', first);
		if (to === 3) say('end', last);
		return;
	}
	if (from === 2) {
		say('end', to === 3 ? last : first);
		return;
	}
	say('start', last);
	if (to === 1) say('end', first);
}
/** When the next thing happens to an animation of a sheet that is neither its end nor its start by a program. */
function next_motion_time(a) {
	const f = a.$effect;
	if (a.$css === undefined || f === null || a.$rate <= 0) return undefined;
	const t = animation_time(a),
		d = duration_of(f.$timing),
		delay = f.$timing.delay;
	if (t < delay) return a.$start + delay / a.$rate;
	if (page.hears_rounds && a.$css === 'animation' && d > 0) {
		const next = delay + ($math_floor((t - delay) / d + 1e-9) + 1) * d;
		if (next < effect_end(a)) return a.$start + next / a.$rate;
	}
	return undefined;
}
/** Somebody listens for rounds from now on. Those that are over already are not told. */
function hear_rounds() {
	page.hears_rounds = true;
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i];
		if (a.$css === 'animation' && a.$effect !== null) a.$round = effect_where(a.$effect).iteration ?? 0;
	}
	if (page.animations.length > 0) ask_animation_frame();
}
