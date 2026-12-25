// Frames and Web Animations.
//
// Frames are at fixed times: every page.frame milliseconds after the page started. One is made only if something waits for
// it, so nothing changes while nobody looks.

page.frame = 16;
page.frame_time = undefined;
page.frame_waits = [];
page.frame_calls = [];
page.frame_count = 0;
page.frame_set = false;
page.animations = [];
page.animation_count = 0;
/** The time of the last frame, counted from the start of the page. */
const frame_now = () => page.frame_time ?? $trunc(elapsed() / page.frame) * page.frame;
/** Whether the next frame only looks whether what has the focus still can. */
page.frame_only_checks = false;
/** Whether the next frame only looks what is under the mouse. */
page.frame_only_looks = false;
/** Whether this task is a frame that does nothing but look what is under the mouse. */
page.just_looks = false;
function ask_frame(after = 0) {
	page.frame_only_checks = page.frame_only_looks = false;
	const at = ($trunc($max(elapsed(), after - 0.001) / page.frame) + 1) * page.frame;
	if (page.frame_set !== false) {
		if (page.frame_set <= at) return;
		stop_timer(page.frame_timer);
	}
	page.frame_set = at;
	page.frame_timer = start_timer(run_frame, at - elapsed(), [], false);
}
page.frame_timer = 0;
/** Whether a finished animation gets a new rate as Chrome gives it one. */
page.scales_start = false;
/** Does something at the next frame, before the callbacks of the page. */
function at_next_frame(f) {
	$push(page.frame_waits, f);
	ask_frame();
}
function run_frame() {
	task_ran = false;
	page.just_looks = page.frame_only_looks && !page.frame_only_checks;
	page.frame_set = page.frame_only_checks = page.frame_only_looks = false;
	page.frame_timer = 0;
	page.frame_time = elapsed();
	const waits = page.frame_waits;
	page.frame_waits = [];
	if (!page.revealed) {
		page.revealed = true;
		if (page.window !== undefined && page.old === undefined)
			fire(page.window, 'pagereveal', PageRevealEvent, false, false, { viewTransition: null });
	}
	for (let i = 0; i < waits.length; i++) waits[i]();
	update_animations();
	const calls = page.frame_calls,
		now = page.frame_time;
	page.frame_calls = [];
	page.frame_running = calls;
	for (let i = 0; i < calls.length; i++) if (calls[i].f !== undefined) call_back(calls[i].f, page.window, [now]);
	page.frame_running = undefined;
	const ends = page.frame_ends;
	page.frame_ends = [];
	for (let i = 0; i < ends.length; i++) ends[i]();
	update_motion();
	// What the callbacks started begins with this frame.
	for (let all = copy(page.animations), i = 0; i < all.length; i++)
		if (all[i].$waits !== null && line_time(all[i]) !== null) all[i].$starts_at ??= line_time(all[i]);
	if (page.snap_heard.length > 0) look_at_snapping();
	task_ran = false;
	observe_sizes();
	settle_lists();
	if (page.checks_focus) check_focus();
	if (page.unseen_objects.length > 0) look_for_objects();
	page.frame_time = undefined;
	ask_animation_frame();
}
page.frame_running = undefined;
page.snap_heard = [];
/** A box that snaps to a place other than its beginning scrolls by itself, and somebody waits for that. */
function look_at_snapping() {
	const snaps = (x) => (computed(x, 'scroll-snap-align') ?? 'none') !== 'none';
	const any_below = (x) => {
		for (let c = x.$first; c !== null; c = c.$after)
			if (c.$node === 1 && computed(c, 'display') !== 'none' && (snaps(c) || any_below(c))) return true;
		return false;
	};
	const starts = (x) => {
		for (let c = x.$first; c !== null; c = c.$after)
			if (c.$node === 3 ? strip(c.$data) !== '' : c.$node === 1 && computed(c, 'display') !== 'none')
				return c.$node === 1 && (snaps(c) || starts(c));
		return false;
	};
	const left = [];
	for (let i = 0; i < page.snap_heard.length; i++) {
		const e = page.snap_heard[i];
		if (!is_connected(e) || e.$document !== page.document) continue;
		if (!has_box(e)) $push(left, e);
		else if (ends_with(computed(e, 'scroll-snap-type') ?? '', 'mandatory') && any_below(e) && !starts(e)) $refuse('layout');
	}
	page.snap_heard = left;
}
const frame_functions = {
	requestAnimationFrame(callback) {
		if (!$isCallable(callback))
			type_failure("Failed to execute 'requestAnimationFrame' on 'Window': parameter 1 is not of type 'Function'.");
		// The callback is told the time, unless it cannot take anything.
		if (!$takesNone(callback)) $seen(CLOCK);
		const id = (page.frame_count = $next(page.frame_count, 1));
		$push(page.frame_calls, { __proto__: null, id, f: callback });
		ask_frame();
		return id;
	},
	cancelAnimationFrame(handle) {
		const id = $whole(handle),
			now = page.frame_running,
			next = page.frame_calls;
		for (let i = 0; i < next.length; i++)
			if (next[i].id === id) {
				take_out(next, i);
				return;
			}
		if (now !== undefined) for (let i = 0; i < now.length; i++) if (now[i].id === id) now[i].f = undefined;
	}
};

// Timelines

const timeline_of = (x) => ($isObject(x) && x.$origin_time !== undefined ? x : illegal());
const AnimationTimeline = new_interface('AnimationTimeline', null, null, {
	get currentTime() {
		return timeline_time(timeline_of(this));
	},
	get duration() {
		timeline_of(this);
		return null;
	}
});
const timeline_time = (t) => (t.$live === false ? null : ($seen(CLOCK), frame_now()) - t.$origin_time);
const DocumentTimeline = new_interface(
	'DocumentTimeline',
	AnimationTimeline,
	function (options) {
		const o = double(dictionary(options).originTime ?? 0),
			t = new_timeline(o);
		$setProto(t, proto_for(this, DocumentTimeline));
		return t;
	},
	{}
);
const new_timeline = (origin = 0) => {
	const t = $make(DocumentTimeline.prototype, 'Plain');
	t.$origin_time = origin;
	return t;
};

// Easing

const easing_words = {
	__proto__: null,
	linear: 'linear',
	ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
	'ease-in': 'cubic-bezier(0.42, 0, 1, 1)',
	'ease-out': 'cubic-bezier(0, 0, 0.58, 1)',
	'ease-in-out': 'cubic-bezier(0.42, 0, 0.58, 1)',
	'step-start': 'steps(1, start)',
	'step-end': 'steps(1, end)'
};
function without_escapes(s) {
	const r = css_reader(s);
	let out = '';
	while (r.at < s.length) out += $charCode(s, r.at) === 92 ? css_escape(r) : $sub(s, r.at, ++r.at);
	return out;
}
/** Reads an easing: { text, at }, where `at(x, before)` gives its value. */
function read_easing(given) {
	const s = ascii_lower(strip(without_css_comments($indexOf(given, '\\', 0) < 0 ? given : without_escapes(given)))),
		wrong = () => type_failure(`'${given}' is not a valid value for easing`);
	if (s === 'linear') return { __proto__: null, text: s, kind: 'linear' };
	const whole = easing_words[s] ?? s,
		open = $indexOf(whole, '(', 0);
	if (open < 0 || !ends_with(whole, ')')) return wrong();
	const name = $sub(whole, 0, open),
		parts = css_split($sub(whole, open + 1, whole.length - 1), ',');
	if (name === 'cubic-bezier') {
		if (parts.length !== 4) return wrong();
		const v = [];
		for (let i = 0; i < 4; i++) {
			const n = css_number(parts[i]);
			if (n === undefined) return wrong();
			$push(v, n);
		}
		if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return wrong();
		return {
			__proto__: null,
			text: easing_words[s] !== undefined ? s : `cubic-bezier(${v[0]}, ${v[1]}, ${v[2]}, ${v[3]})`,
			kind: 'curve',
			v
		};
	}
	if (name === 'steps') {
		const n = css_number(parts[0]),
			how = parts[1] ?? 'end';
		if (
			parts.length > 2 ||
			n === undefined ||
			$trunc(n) !== n ||
			$indexOf(' start end jump-start jump-end jump-none jump-both ', ` ${how} `, 0) < 0 ||
			n < (how === 'jump-none' ? 2 : 1)
		)
			return wrong();
		return {
			__proto__: null,
			text:
				s === 'step-start'
					? 'steps(1, start)'
					: how === 'end' || how === 'jump-end'
						? `steps(${n})`
						: `steps(${n}, ${how === 'jump-start' ? 'start' : how})`,
			kind: 'steps',
			n,
			how: how === 'start' ? 'jump-start' : how === 'end' ? 'jump-end' : how
		};
	}
	if (name === 'linear') {
		const stops = [];
		for (let i = 0; i < parts.length; i++) {
			const w = css_split(parts[i], ' ');
			let y,
				x = [];
			for (let j = 0; j < w.length; j++) {
				if (ends_with(w[j], '%')) {
					const p = css_number($sub(w[j], 0, w[j].length - 1));
					if (p === undefined) return wrong();
					$push(x, p / 100);
				} else {
					if (y !== undefined) return wrong();
					y = css_number(w[j]);
					if (y === undefined) return wrong();
				}
			}
			if (y === undefined || x.length > 2) return wrong();
			$push(stops, [x[0], y]);
			if (x.length === 2) $push(stops, [x[1], y]);
		}
		if (stops.length < 2 && parts.length < 1) return wrong();
		if (stops[0][0] === undefined) stops[0][0] = 0;
		if (stops[stops.length - 1][0] === undefined) stops[stops.length - 1][0] = 1;
		let most = -Infinity;
		for (let i = 0; i < stops.length; i++) if (stops[i][0] !== undefined) most = stops[i][0] = $max(stops[i][0], most);
		for (let i = 1; i < stops.length; i++) {
			if (stops[i][0] !== undefined) continue;
			let j = i;
			while (stops[j][0] === undefined) j++;
			const from = stops[i - 1][0],
				step = (stops[j][0] - from) / (j - i + 1);
			for (let k = i; k < j; k++) stops[k][0] = from + step * (k - i + 1);
		}
		let out = '';
		for (let i = 0; i < stops.length; i++) out += `${i > 0 ? ', ' : ''}${stops[i][1]} ${plain_number(stops[i][0] * 100)}%`;
		return { __proto__: null, text: `linear(${out})`, kind: 'stops', stops };
	}
	return wrong();
}
function eased(e, x, before = false) {
	switch (e.kind) {
		case 'linear':
			return x;
		case 'steps': {
			const { n, how } = e,
				jumps = how === 'jump-none' ? n - 1 : how === 'jump-both' ? n + 1 : n;
			let step = $math_floor(x * n + 1e-12 * $math_abs(x * n));
			if (how === 'jump-start' || how === 'jump-both') step++;
			if (before && (x * n) % 1 === 0) step--;
			if (x >= 0 && step < 0) step = 0;
			if (x <= 1 && step > jumps) step = jumps;
			return step / jumps;
		}
		case 'stops': {
			const s = e.stops;
			if (s.length === 1) return s[0][1];
			let i = 0;
			while (i < s.length - 2 && s[i + 1][0] <= x) i++;
			const a = s[i],
				b = s[i + 1];
			return a[0] === b[0] ? b[1] : a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
		}
	}
	const v = e.v,
		x1 = v[0],
		y1 = v[1],
		x2 = v[2],
		y2 = v[3];
	if (x <= 0) {
		const slope = x1 > 0 ? y1 / x1 : y1 === 0 && x2 > 0 ? y2 / x2 : y1 === 0 && y2 === 0 ? 1 : 0;
		return x * slope;
	}
	if (x >= 1) {
		const slope = x2 < 1 ? (y2 - 1) / (x2 - 1) : y2 === 1 && x1 < 1 ? (y1 - 1) / (x1 - 1) : y1 === 1 && y2 === 1 ? 1 : 0;
		return 1 + (x - 1) * slope;
	}
	const at = (a, b, t) => ((1 + 3 * a - 3 * b) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
	let low = 0,
		high = 1,
		t = x;
	for (let i = 0; i < 60; i++) {
		const got = at(x1, x2, t);
		if (got === x) break;
		if (got < x) low = t;
		else high = t;
		t = (low + high) / 2;
	}
	return at(y1, y2, t);
}

// Timing

const fills = ['none', 'forwards', 'backwards', 'both', 'auto'],
	directions = ['normal', 'reverse', 'alternate', 'alternate-reverse'];
const new_timing = () => ({
	__proto__: null,
	delay: 0,
	endDelay: 0,
	fill: 'auto',
	iterationStart: 0,
	iterations: 1,
	duration: 'auto',
	direction: 'normal',
	easing: { __proto__: null, text: 'linear', kind: 'linear' }
});
/** Changes timing by what a page gives. Nothing changes if part of it is wrong. */
function set_timing(t, o) {
	const n = { __proto__: null },
		number_of = (key) => {
			const v = o[key];
			if (v !== undefined) n[key] = double(v);
		};
	number_of('delay');
	const d = o.direction;
	if (d !== undefined) n.direction = one_of(text(d), directions, 'PlaybackDirection');
	const length = o.duration;
	if (length !== undefined) {
		if (typeof length === 'string' || ($isObject(length) && typeof length !== 'number')) {
			if (text(length) !== 'auto') type_failure('duration must be non-negative or auto');
			n.duration = 'auto';
		} else {
			const v = unrestricted(length);
			if (v !== v || v < 0) type_failure('duration must be non-negative or auto');
			n.duration = v;
		}
	}
	const easing = o.easing;
	if (easing !== undefined) n.easing = read_easing(text(easing));
	number_of('endDelay');
	const fill = o.fill;
	if (fill !== undefined) n.fill = one_of(text(fill), fills, 'FillMode', 'fill', 'EffectTiming');
	number_of('iterationStart');
	if (n.iterationStart < 0) type_failure('iterationStart must be non-negative.');
	if (o.iterations !== undefined) {
		const v = unrestricted(o.iterations);
		if (v !== v || v < 0) type_failure('iterationCount must be non-negative');
		n.iterations = v;
	}
	for (const key in n) t[key] = n[key];
}
const duration_of = (t) => (t.duration === 'auto' ? 0 : t.duration),
	active_time_of = (t) => (duration_of(t) === 0 || t.iterations === 0 ? 0 : duration_of(t) * t.iterations),
	end_of = (t) => $max(t.delay + active_time_of(t) + t.endDelay, 0);
/** Where an effect is at a time of its own: phase, progress and the number of the iteration. */
function where_in(t, time, rate) {
	const out = { __proto__: null, phase: 'idle', active: null, progress: null, iteration: null, before: false };
	if (time === null) return out;
	const active_for = active_time_of(t),
		end = end_of(t),
		from = $max($min(t.delay, end), 0),
		to = $max($min(t.delay + active_for, end), 0),
		fill = t.fill === 'auto' ? 'none' : t.fill;
	out.phase =
		time < from || (rate < 0 && time === from) ? 'before' : time > to || (rate >= 0 && time === to) ? 'after' : 'active';
	if (out.phase === 'before') {
		if (fill === 'backwards' || fill === 'both') out.active = $max(time - t.delay, 0);
	} else if (out.phase === 'active') out.active = time - t.delay;
	else if (fill === 'forwards' || fill === 'both') out.active = $max($min(time - t.delay, active_for), 0);
	if (out.active === null) return out;
	const d = duration_of(t),
		overall = (d === 0 ? (out.phase === 'before' ? 0 : t.iterations) : out.active / d) + t.iterationStart;
	let simple = overall === Infinity ? t.iterationStart % 1 : overall % 1;
	if (simple === 0 && (out.phase === 'active' || out.phase === 'after') && out.active === active_for && t.iterations !== 0)
		simple = 1;
	out.iteration =
		out.phase === 'after' && t.iterations === Infinity
			? Infinity
			: simple === 1
				? $math_floor(overall) - 1
				: $math_floor(overall);
	const odd = out.iteration !== Infinity && out.iteration % 2 === 1,
		forwards = t.direction === 'normal' || (t.direction === 'alternate' && !odd) || (t.direction === 'alternate-reverse' && odd);
	out.before = (out.phase === 'before' && forwards) || (out.phase === 'after' && !forwards);
	out.progress = eased(t.easing, forwards ? simple : 1 - simple, out.before);
	return out;
}
const effect_of = (x) => ($isObject(x) && x.$timing !== undefined ? x : illegal());
function settled_effect(x) {
	const a = effect_of(x).$animation;
	if (a !== null) settled_animation(a, false);
	return x;
}
const effect_where = (f) => {
	const a = f.$animation;
	return where_in(f.$timing, a === null ? null : animation_time(a), a === null ? 1 : next_rate(a));
};
const AnimationEffect = new_interface('AnimationEffect', null, null, {
	getTiming() {
		const t = settled_effect(this).$timing;
		return {
			delay: t.delay,
			direction: t.direction,
			duration: t.duration,
			easing: t.easing.text,
			endDelay: t.endDelay,
			fill: t.fill,
			iterationStart: t.iterationStart,
			iterations: t.iterations
		};
	},
	getComputedTiming() {
		const f = effect_of(this),
			t = f.$timing,
			w = effect_where(f),
			a = f.$animation;
		reads_motion(a);
		return {
			delay: t.delay,
			direction: t.direction,
			duration: duration_of(t),
			easing: t.easing.text,
			endDelay: t.endDelay,
			fill: t.fill === 'auto' ? 'none' : t.fill,
			iterationStart: t.iterationStart,
			iterations: t.iterations,
			activeDuration: active_time_of(t),
			currentIteration: w.iteration,
			endTime: end_of(t),
			localTime: a === null ? null : animation_time(a),
			progress: w.progress
		};
	},
	updateTiming(timing = undefined) {
		const f = effect_of(this);
		set_timing(f.$timing, dictionary(timing));
		if (f.$animation !== null) settle_finish(f.$animation, false, false);
	}
});

// Keyframes: { offset, at, easing, composite, values } with the properties by their CSS names

const composites = ['replace', 'add', 'accumulate', 'auto'];
const css_from_idl = (s) => {
	if (s === 'cssFloat') return 'float';
	if (s === 'cssOffset') return 'offset';
	if (starts_with(s, '--')) return s;
	if (starts_with(s, 'webkit')) s = `W${$sub(s, 1, s.length)}`;
	let out = '';
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		out += c >= 65 && c <= 90 ? `-${$char(c + 32)}` : $char(c);
	}
	return out === 'font-width' ? 'font-stretch' : real_name(out);
};
const idl_from_css = (s) => {
	if (s === 'float') return 'cssFloat';
	if (s === 'offset') return 'cssOffset';
	if (starts_with(s, '--')) return s;
	let out = '',
		up = false;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c === 45) {
			up = true;
			continue;
		}
		out += up ? ascii_upper($char(c)) : $char(c);
		up = false;
	}
	return out;
};
const animatable = (idl) => {
	if (
		idl === 'float' ||
		idl === 'offset' ||
		starts_with(idl, 'webkit') ||
		starts_with(idl, 'Webkit') ||
		($indexOf(idl, '-', 0) >= 0 && !starts_with(idl, '--'))
	)
		return false;
	const css = css_from_idl(idl);
	return (
		(known_property(css) &&
			old_names[css] === undefined &&
			!starts_with(css, 'animation') &&
			!starts_with(css, 'transition') &&
			css !== 'direction' &&
			css !== 'unicode-bidi' &&
			css !== 'writing-mode' &&
			css !== 'contain' &&
			css !== 'text-combine-upright' &&
			css !== 'text-orientation' &&
			css !== 'will-change' &&
			css !== 'container-type' &&
			css !== 'container-name' &&
			css !== 'timeline-scope' &&
			css !== 'view-timeline-name' &&
			css !== 'overlay') ||
		css === 'offset'
	);
};
const offset_value = (x) => {
	if (x === null || x === undefined) return null;
	const n = double(x);
	if (n < 0 || n > 1) type_failure('Offsets must be null or in the range [0,1].');
	return n;
};
function read_keyframes(x) {
	const out = [];
	if (x === null || x === undefined) return out;
	if (!$isObject(x)) type_failure("parameter 1 is not of type 'object'.");
	const f = x[$$iterator];
	const properties = (o) => {
		const names = $ownNames(o),
			found = [];
		for (let i = 0; i < names.length; i++) {
			const d = $getOwn(o, names[i]);
			if (d !== undefined && d.enumerable && animatable(names[i])) put_sorted(found, names[i]);
		}
		return found;
	};
	if (f !== undefined && f !== null) {
		const list = sequence(x, (y) => {
			if (y !== undefined && y !== null && !$isObject(y)) type_failure('Keyframes must be objects, or null or undefined.');
			return y ?? {};
		});
		for (let i = 0; i < list.length; i++) {
			const o = list[i],
				composite = o.composite,
				easing = o.easing,
				offset = o.offset,
				k = {
					__proto__: null,
					offset: null,
					at: null,
					easing: undefined,
					raw: easing === undefined ? 'linear' : text(easing),
					composite: composite === undefined ? 'auto' : one_of(text(composite), composites, 'CompositeOperationOrAuto'),
					values: []
				};
			k.offset =
				offset === undefined || offset === null ? null : typeof offset === 'string' ? css_offset(offset) : double(offset);
			const names = properties(o);
			for (let j = 0; j < names.length; j++) add_keyframe_value(k, names[j], text(o[names[j]]));
			$push(out, k);
		}
	} else {
		const as_list = (v, convert) => {
			if (v === undefined) return [];
			if ($isObject(v)) {
				const g = v[$$iterator];
				if (g !== undefined && g !== null) return sequence(v, convert);
			}
			return [convert(v)];
		};
		const composite = as_list(x.composite, (v) => one_of(text(v), composites, 'CompositeOperationOrAuto')),
			easings = as_list(x.easing, text),
			offsets = as_list(x.offset, (v) =>
				v === null || v === undefined ? null : typeof v === 'string' ? css_offset(v) : double(v)
			),
			names = properties(x);
		for (let i = 0; i < names.length; i++) {
			const values = as_list(x[names[i]], text);
			for (let j = 0; j < values.length; j++) {
				const at = values.length === 1 ? 1 : j / (values.length - 1);
				let k = 0;
				while (k < out.length && out[k].at < at) k++;
				if (k >= out.length || out[k].at !== at)
					put_in(out, k, { __proto__: null, offset: null, at, easing: undefined, raw: 'linear', composite: 'auto', values: [] });
				add_keyframe_value(out[k], names[i], values[j]);
			}
		}
		for (let i = 0; i < out.length; i++) {
			if (i < offsets.length) out[i].offset = offsets[i];
			if (easings.length > 0) out[i].raw = easings[i % easings.length];
			if (composite.length > 0) out[i].composite = composite[i % composite.length];
		}
		for (let i = out.length; i < easings.length; i++) read_easing(easings[i]);
	}
	let last = -Infinity;
	for (let i = 0; i < out.length; i++) {
		const o = out[i].offset;
		if (o === null) continue;
		if (o < last) type_failure('Offsets must be monotonically non-decreasing.');
		if (o < 0 || o > 1) type_failure('Offsets must be null or in the range [0,1].');
		last = o;
	}
	for (let i = 0; i < out.length; i++) out[i].easing = read_easing(out[i].raw);
	space_keyframes(out);
	return out;
}
const css_offset = (s) => {
	const n = number_said(s);
	if (n === undefined) type_failure(`'${s}' is not a valid offset.`);
	return n !== n ? 0 : n;
};
const put_sorted = (list, x) => {
	let at = list.length;
	while (at > 0 && x < list[at - 1]) at--;
	put_in(list, at, x);
};
function add_keyframe_value(k, idl, value) {
	const name = css_from_idl(idl),
		made = name === 'all' ? everything(value) : css_expand(name, value);
	$push(k.values, [name, made === null ? undefined : made.length === 1 && made[0][0] === name ? made[0][1] : strip(value), made]);
}
/** What `all` stands for. */
function everything(value) {
	const v = ascii_lower(strip(value)),
		out = [];
	if (wide_words[v] !== true) return null;
	for (let i = 0; i < computed_list.length; i++)
		if (animatable(idl_from_css(computed_list[i][0]))) $push(out, [computed_list[i][0], v]);
	return out;
}
function space_keyframes(all) {
	const n = all.length;
	for (let i = 0; i < n; i++) all[i].at = all[i].offset;
	if (n === 0) return;
	if (all[n - 1].at === null) all[n - 1].at = 1;
	if (n > 1 && all[0].at === null) all[0].at = 0;
	for (let i = 1; i < n; i++) {
		if (all[i].at !== null) continue;
		let j = i;
		while (all[j].at === null) j++;
		const from = all[i - 1].at,
			step = (all[j].at - from) / (j - i + 1);
		for (let k = i; k < j; k++) all[k].at = from + step * (k - i + 1);
	}
}
/** Pseudo-elements that an animation cannot have as its target. */
const never_animated = set_of('::cue ::part ::slotted');
const pseudo_target = (x) => {
	if (x === null || x === undefined) return null;
	const s = text(x);
	try {
		const list = parse_selectors(s);
		if (
			list.length === 1 &&
			list[0].parts.length === 1 &&
			list[0].parts[0].length === 1 &&
			list[0].pseudo !== undefined &&
			never_animated[list[0].pseudo] !== true &&
			(!starts_with(list[0].pseudo, '::-webkit-') || list[0].pseudo === '::-webkit-scrollbar') &&
			starts_with(s, ':')
		)
			return `::${$sub(list[0].pseudo, 2, list[0].pseudo.length)}${list[0].pseudo_args ? `(${list[0].pseudo_args})` : ''}`;
	} catch (e) {
		if (!$isObject(e) || e.$name === undefined) throw e;
	}
	return dom_error('SyntaxError', `'${s}' is not a valid pseudo-element.`);
};
function new_effect(target, keyframes, options) {
	const f = $make(KeyframeEffect.prototype, 'Plain');
	f.$timing = new_timing();
	f.$animation = null;
	f.$pseudo = null;
	f.$composite = 'replace';
	f.$iteration_composite = 'replace';
	f.$target = target;
	if (options !== undefined && options !== null) {
		if ($isObject(options)) {
			if (options.composite !== undefined)
				f.$composite = one_of(text(options.composite), ['replace', 'add', 'accumulate'], 'CompositeOperation');
			if (options.iterationComposite !== undefined)
				f.$iteration_composite = one_of(
					text(options.iterationComposite),
					['replace', 'accumulate'],
					'IterationCompositeOperation'
				);
			if (options.pseudoElement !== undefined) f.$pseudo = pseudo_target(options.pseudoElement);
			set_timing(f.$timing, options);
		} else
			set_timing(f.$timing, {
				__proto__: null,
				duration: typeof options === 'string' && text(options) !== 'auto' ? $toNumber(options) : options
			});
	}
	f.$frames = read_keyframes(keyframes);
	return f;
}
const KeyframeEffect = new_interface(
	'KeyframeEffect',
	AnimationEffect,
	function (target, keyframes, options) {
		const proto = proto_for(this, KeyframeEffect);
		if ($count(arguments) === 1 && $isObject(target) && target.$frames !== undefined) {
			const from = target,
				f = new_effect(from.$target, null);
			$setProto(f, proto);
			for (const key in from.$timing) f.$timing[key] = from.$timing[key];
			f.$pseudo = from.$pseudo;
			f.$composite = from.$composite;
			f.$iteration_composite = from.$iteration_composite;
			for (let i = 0; i < from.$frames.length; i++) {
				const k = { __proto__: null };
				for (const key in from.$frames[i]) k[key] = from.$frames[i][key];
				$push(f.$frames, k);
			}
			return f;
		}
		if (target !== null && target !== undefined && !is_element(target))
			type_failure("Failed to construct 'KeyframeEffect': parameter 1 is not of type 'Element'.");
		const f = new_effect(target ?? null, keyframes, options);
		$setProto(f, proto);
		return f;
	},
	{
		get target() {
			return effect_of(this).$target;
		},
		set target(x) {
			const f = effect_of(this);
			if (x !== null && x !== undefined && !is_element(x)) type_failure("Failed to convert value to 'Element'.");
			if (f.$animation !== null) unlist(f.$animation);
			f.$target = x ?? null;
			if (f.$animation !== null) list_animation(f.$animation);
		},
		get pseudoElement() {
			return effect_of(this).$pseudo;
		},
		set pseudoElement(x) {
			const f = effect_of(this);
			f.$pseudo = pseudo_target(x);
		},
		get composite() {
			return effect_of(this).$composite;
		},
		set composite(x) {
			x = text(x);
			if (has(['replace', 'add', 'accumulate'], x)) effect_of(this).$composite = x;
		},
		get iterationComposite() {
			return effect_of(this).$iteration_composite;
		},
		set iterationComposite(x) {
			x = text(x);
			if (x === 'replace' || x === 'accumulate') effect_of(this).$iteration_composite = x;
		},
		getKeyframes() {
			const all = settled_effect(this).$frames,
				out = [];
			for (let i = 0; i < all.length; i++) {
				const k = all[i],
					o = { offset: k.offset, easing: k.easing.text, composite: k.composite, computedOffset: k.at };
				for (let j = 0; j < k.values.length; j++)
					if (k.values[j][1] !== undefined) o[idl_from_css(k.values[j][0])] = k.values[j][1];
				$push(out, o);
			}
			return out;
		},
		setKeyframes(keyframes) {
			effect_of(this).$frames = read_keyframes(keyframes);
		}
	},
	1
);

// Animations

const animation_of = (x) => ($isObject(x) && x.$play_id !== undefined ? x : illegal());
/** The same, for the few questions that look at the style first. A transition looks for fewer than an animation. */
function settled_animation(x, transitions_too) {
	const css = animation_of(x).$css;
	if (css === 'animation' || (css === 'transition' && transitions_too)) update_motion();
	return x;
}
/** Only differences between such times are used here. A page that is given one asks for the time. */
const line_time = (a) => (a.$line === null || a.$line.$live === false ? null : frame_now() - a.$line.$origin_time);
/** The program reads how far an animation is. While it runs, that is the time. */
const reads_motion = (a) => {
	if (a !== null && a !== undefined && a.$hold === null && a.$start !== null) $seen(CLOCK);
};
function animation_time(a) {
	if (a.$hold !== null) return a.$hold;
	const t = line_time(a);
	return t === null || a.$start === null ? null : (t - a.$start) * a.$rate + 0;
}
const next_rate = (a) => a.$next_rate ?? a.$rate,
	effect_end = (a) => (a.$effect === null ? 0 : end_of(a.$effect.$timing));
function play_state(a) {
	const t = animation_time(a);
	if (t === null && a.$start === null && a.$waits === null) return 'idle';
	if (a.$waits === 'pause' || (a.$start === null && a.$waits !== 'play')) return 'paused';
	const r = next_rate(a);
	return t !== null && ((r > 0 && t >= effect_end(a)) || (r < 0 && t <= 0)) ? 'finished' : 'running';
}
const apply_rate = (a) => {
	if (a.$next_rate !== null) {
		a.$rate = a.$next_rate;
		a.$next_rate = null;
	}
};
const promise_quietly = () => {
	const p = new_promise();
	$then(p.promise, undefined, () => {});
	return p;
};
const settled = (x) => {
	const p = new_promise();
	p.resolve(x);
	p.done = true;
	return p;
};
/** Keeps the promises of an animation. */
const keep = (p, x) => {
	p.done = true;
	p.resolve(x);
};
function settle_finish(a, seeked, at_once) {
	const t = seeked ? animation_time(a) : unlimited_time(a),
		end = effect_end(a);
	if (a.$over !== undefined && a.$over !== end) $seen(CLOCK);
	if (t !== null && a.$start !== null && a.$waits === null) {
		if (a.$rate > 0 && t >= end) a.$hold = seeked ? t : a.$before === null ? end : $max(a.$before, end);
		else if (a.$rate < 0 && t <= 0) a.$hold = seeked ? t : a.$before === null ? 0 : $min(a.$before, 0);
		else if (a.$rate !== 0) {
			if (seeked && a.$hold !== null) {
				const l = line_time(a);
				a.$start = l === null ? null : l - a.$hold / a.$rate;
			}
			a.$hold = null;
		}
	}
	a.$before = animation_time(a);
	const now = play_state(a) === 'finished';
	if (now && a.$finished.done !== true) {
		const finish = () => {
			a.$finishing = false;
			if (play_state(a) !== 'finished' || a.$finished.done === true) return;
			keep(a.$finished, a);
			$push(page.animation_events, {
				__proto__: null,
				a,
				type: 'finish',
				time: animation_time(a),
				line: line_time(a),
				due: a.$start === null || a.$rate === 0 ? undefined : a.$start + (a.$rate > 0 ? effect_end(a) : 0) / a.$rate
			});
			flush_events_later();
		};
		if (at_once) {
			a.$finishing = false;
			finish();
		} else if (!a.$finishing) {
			a.$finishing = true;
			$job(() => {
				if (a.$finishing) finish();
			});
		}
	}
	if (!now) {
		a.$over = undefined;
		if (a.$finished.done === true) a.$finished = promise_quietly();
		a.$finishing = false;
	}
	ask_animation_frame();
}
const unlimited_time = (a) => {
	const t = line_time(a);
	return t === null || a.$start === null ? animation_time(a) : (t - a.$start) * a.$rate + 0;
};
/**
 * Turns every animation back by so much, together with the clock. Gives false, and does nothing, if a time is not such that
 * this is exact. How long ago one ended is forgotten. It only matters if the end is moved.
 */
function turn_animations_back(by) {
	const fits = (x) => x === null || x === undefined || ($trunc(x * 1024) === x * 1024 && $math_abs(x) < 1e9);
	let exact = true;
	const events = copy(page.animation_events);
	each_weak(live.animations, (a) => {
		if (!fits(a.$start) || !fits(a.$starts_at)) exact = false;
		if (a.$untold !== undefined) for (let i = 0; i < a.$untold.length; i++) $push(events, a.$untold[i]);
	});
	for (let i = 0; i < events.length; i++) if (!fits(events[i].line) || !fits(events[i].due)) exact = false;
	if (!exact) return false;
	each_weak(live.animations, (a) => {
		if (a.$start !== null) a.$start -= by;
		if (a.$starts_at !== undefined) a.$starts_at -= by;
	});
	for (let i = 0; i < events.length; i++) {
		if (events[i].line !== null && events[i].line !== undefined) events[i].line -= by;
		if (events[i].due !== undefined) events[i].due -= by;
	}
	return true;
}
/** Forgets how long ago animations ended. */
const forget_ends = () =>
	each_weak(live.animations, (a) => {
		if (a.$start === null || a.$hold === null || a.$waits !== null || a.$finished.done !== true || a.$rate !== 1) return;
		const end = effect_end(a),
			l = line_time(a);
		if (l === null || a.$hold !== end || unlimited_time(a) < end) return;
		a.$start = l - end;
		a.$over = end;
	});
page.animation_events = [];
/**
 * Leaves events that nobody waits for to their animation, unless somebody waits for another one of it. If nothing else leads to that any more, both are gone. In which order
 * the events of different animations came makes no difference, unless a sheet started them.
 */
function forget_events() {
	const left = [],
		waited = [];
	for (let i = 0; i < page.animation_events.length; i++) {
		const x = page.animation_events[i],
			heard = x.a.$listeners;
		let waits = x.F !== undefined;
		if (heard !== NOBODY) for (let k = 0; k < heard.length; k++) if (heard[k].type === x.type) waits = true;
		if (waits && !has(waited, x.a)) $push(waited, x.a);
	}
	for (let i = 0; i < page.animation_events.length; i++) {
		const x = page.animation_events[i];
		if (has(waited, x.a)) $push(left, x);
		else $push((x.a.$untold ??= []), x);
	}
	page.animation_events = left;
}
/** Events of animations are sent at the next frame, sorted by time. */
function flush_events_later() {
	ask_frame();
}
function send_animation_events() {
	// What was left to an animation happened before what waits here.
	const all = [],
		sorted = [];
	each_weak(live.animations, (a) => {
		if (a.$untold === undefined) return;
		for (let i = 0; i < a.$untold.length; i++) $push(all, a.$untold[i]);
		a.$untold = undefined;
	});
	for (let i = 0; i < page.animation_events.length; i++) $push(all, page.animation_events[i]);
	page.animation_events = [];
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		let at = sorted.length;
		const time = (y) => y.due ?? y.line ?? -Infinity;
		// Of what has no time of its own, the events of animations come first, and what sheets did follows as it happened.
		const first = (y) =>
			(x.at_once || y.at_once) &&
			!(ends_with(x.type, 'cancel') && ends_with(y.type, 'cancel') && (x.F === undefined) === (y.F === undefined))
				? x.F === undefined && y.F !== undefined
				: x.a.$play_id < y.a.$play_id;
		while (at > 0 && (time(x) < time(sorted[at - 1]) || (time(x) === time(sorted[at - 1]) && first(sorted[at - 1])))) at--;
		put_in(sorted, at, x);
	}
	for (let i = 0; i < sorted.length; i++)
		if (sorted[i].F !== undefined) fire(sorted[i].target, sorted[i].type, sorted[i].F, true, true, sorted[i].more);
		else
			fire(sorted[i].a, sorted[i].type, AnimationPlaybackEvent, false, false, {
				currentTime: sorted[i].type === 'cancel' ? null : sorted[i].time,
				timelineTime: $unseen(CLOCK) ? null : sorted[i].line
			});
}
/** Whether an animation still does something, so that others have to know about it. */
function relevant(a) {
	if (a.$effect === null || a.$replaced === 'removed') return false;
	const w = effect_where(a.$effect),
		state = play_state(a);
	return (
		(w.phase === 'before' && next_rate(a) > 0 && state !== 'finished') ||
		(w.phase === 'after' && next_rate(a) < 0 && state !== 'finished') ||
		w.phase === 'active' ||
		w.active !== null
	);
}
function list_animation(a) {
	if (a.$effect === null || !has(page.animations, a)) {
		let at = page.animations.length;
		while (at > 0 && page.animations[at - 1].$play_id > a.$play_id) at--;
		put_in(page.animations, at, a);
	}
}
const unlist = (a) => {
	const at = place_of(page.animations, a);
	if (at >= 0) take_out(page.animations, at);
};
/** Asks for a frame if one is needed: something waits to start, or will end. */
function ask_animation_frame() {
	if (page.animation_events.length > 0) {
		ask_frame();
		return;
	}
	let next;
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i];
		if (a.$waits !== null) {
			if (a.$line !== null) {
				ask_frame();
				return;
			}
			continue;
		}
		if (a.$line === null || a.$start === null || play_state(a) !== 'running' || a.$rate === 0) continue;
		const at = a.$start + a.$line.$origin_time + (a.$rate > 0 ? effect_end(a) : 0) / a.$rate;
		if (at !== Infinity && (next === undefined || at < next)) next = at;
		const soon = next_motion_time(a);
		if (soon !== undefined && (next === undefined || soon + a.$line.$origin_time < next)) next = soon + a.$line.$origin_time;
	}
	if (next !== undefined) ask_frame(next);
}
/** Whether something moves that comes to an end. */
function is_moving() {
	if (page.frame_set === false) return false;
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i];
		if (a.$line === null || a.$rate === 0 || (a.$rate > 0 && effect_end(a) === Infinity)) continue;
		if (a.$waits === 'play' || (a.$waits === null && a.$start !== null && play_state(a) === 'running')) return true;
	}
	return false;
}
function update_animations() {
	for (let all = copy(page.animations), i = 0; i < all.length; i++) {
		const a = all[i];
		if (a.$waits !== null && line_time(a) !== null) start_waiting(a, a.$starts_at ?? line_time(a));
		else settle_finish(a, false, false);
		note_motion_events(a);
	}
	remove_replaced();
	$checkpoint();
	send_animation_events();
	const left = [];
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i];
		if (a.$waits !== null || play_state(a) === 'running' || relevant(a)) $push(left, a);
	}
	page.animations = left;
}
/** A later animation that has finished takes the place of earlier ones for the same properties. */
function remove_replaced() {
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i],
			replaceable = (x) =>
				x.$replaced !== 'removed' &&
				play_state(x) === 'finished' &&
				x.$effect !== null &&
				x.$effect.$target !== null &&
				x.$line !== null &&
				!(x === a && follows_markup(x)) &&
				effect_where(x.$effect).active !== null;
		if (a.$replaced !== 'active' || !replaceable(a)) continue;
		const names = effect_names(a.$effect);
		let all = names.length > 0;
		for (let n = 0; n < names.length && all; n++) {
			let covered = false;
			for (let j = i + 1; j < page.animations.length; j++) {
				const b = page.animations[j];
				if (
					b.$effect !== null &&
					b.$effect.$target === a.$effect.$target &&
					b.$effect.$pseudo === a.$effect.$pseudo &&
					replaceable(b) &&
					has(effect_names(b.$effect), names[n])
				)
					covered = true;
			}
			all = covered;
		}
		if (!all) continue;
		a.$replaced = 'removed';
		$push(page.animation_events, { __proto__: null, a, type: 'remove', time: animation_time(a), line: line_time(a) });
	}
}
/** Whether an animation or a transition of a sheet is still what the sheet says. */
function follows_markup(a) {
	if (a.$css === undefined) return false;
	for (let i = 0; i < page.moving.length; i++)
		for (const part in page.moving[i].$motion) {
			const m = page.moving[i].$motion[part];
			if (has(m.transitions, a)) return true;
			for (let j = 0; j < m.animations.length; j++) if (m.animations[j].a === a) return true;
		}
	return false;
}
const effect_names = (f) => {
	const out = [],
		add = (name) => {
			name = f.$target === null ? name : physical_name(f.$target, name, f.$pseudo ?? undefined);
			if (!has(out, name)) $push(out, name);
		};
	for (let i = 0; i < f.$frames.length; i++) {
		const v = f.$frames[i].values;
		for (let j = 0; j < v.length; j++) {
			const made = v[j][2];
			if (made !== null) for (let k = 0; k < made.length; k++) add(made[k][0]);
		}
	}
	return out;
};
function start_waiting(a, ready_at) {
	const what = a.$waits;
	a.$waits = null;
	a.$starts_at = undefined;
	if (what === 'play') {
		if (a.$hold !== null) {
			apply_rate(a);
			const start = a.$rate === 0 ? ready_at : ready_at - a.$hold / a.$rate;
			if (a.$rate !== 0) a.$hold = null;
			a.$start = start;
		} else if (a.$start !== null && a.$next_rate !== null) {
			const match = (ready_at - a.$start) * a.$rate;
			apply_rate(a);
			if (a.$rate === 0) {
				a.$hold = match;
				a.$start = ready_at;
			} else a.$start = ready_at - match / a.$rate;
		}
	} else {
		if (a.$start !== null && a.$hold === null) a.$hold = (ready_at - a.$start) * a.$rate;
		apply_rate(a);
		a.$start = null;
	}
	keep(a.$ready, a);
	settle_finish(a, false, false);
}
function play_animation(a, rewind) {
	a.$starts_at = undefined;
	const paused = a.$waits === 'pause',
		t = animation_time(a),
		r = next_rate(a),
		end = effect_end(a);
	let seek = null,
		had = a.$waits !== null;
	if (rewind) {
		if (r >= 0 && (t === null || t < 0 || t >= end)) seek = 0;
		else if (r < 0 && (t === null || t <= 0 || t > end)) {
			if (end === Infinity) dom_error('InvalidStateError', 'Cannot play reversed Animation with infinite target effect end.');
			seek = end;
		}
	}
	if (seek === null && a.$start === null && t === null) seek = 0;
	if (seek !== null) {
		a.$hold = seek;
		a.$start = null;
	}
	if (a.$hold !== null && !had) a.$start = null;
	else if (a.$hold !== null) a.$start = null;
	if (had) a.$waits = null;
	if (a.$hold === null && seek === null && !paused && a.$next_rate === null) {
		if (had) a.$waits = 'play';
		return;
	}
	if (!had) a.$ready = promise_quietly();
	a.$waits = 'play';
	if (a.$replaced !== 'removed') list_animation(a);
	settle_finish(a, false, false);
}
function pause_animation(a) {
	if (a.$waits === 'pause' || play_state(a) === 'paused') return;
	const t = animation_time(a);
	if (t === null) {
		if (a.$rate >= 0) a.$hold = 0;
		else {
			const end = effect_end(a);
			if (end === Infinity) dom_error('InvalidStateError', 'Cannot pause: Infinite target effect end.');
			a.$hold = end;
		}
	}
	if (a.$waits !== 'play') a.$ready = promise_quietly();
	a.$starts_at = undefined;
	a.$waits = 'pause';
	list_animation(a);
	settle_finish(a, false, false);
}
function cancel_animation(a) {
	if (play_state(a) !== 'idle') {
		if (a.$css !== undefined) {
			const w = a.$effect === null ? undefined : effect_where(a.$effect);
			note_motion_events(a, w === undefined ? 0 : w.phase === 'active' ? w.active : 0);
		}
		if (a.$waits !== null) {
			a.$waits = null;
			apply_rate(a);
			a.$ready.reject(dom_exception('AbortError', 'The user aborted a request.'));
			a.$ready = settled(a);
		}
		if (a.$finished.done !== true) a.$finished.reject(dom_exception('AbortError', 'The user aborted a request.'));
		a.$finished = promise_quietly();
		$push(page.animation_events, { __proto__: null, a, type: 'cancel', time: null, line: line_time(a) });
		flush_events_later();
	}
	a.$hold = null;
	a.$start = null;
	a.$finishing = false;
	unlist(a);
}
function set_animation_time(a, to) {
	if (to === null) {
		if (animation_time(a) !== null) type_failure('currentTime may not be changed from resolved to unresolved');
		return false;
	}
	if (a.$hold !== null || a.$start === null || line_time(a) === null || a.$rate === 0) a.$hold = to;
	else a.$start = line_time(a) - to / a.$rate;
	if (line_time(a) === null) a.$start = null;
	a.$before = null;
	return true;
}
const number_or_null = (x) => (x === null || x === undefined ? null : double(x));
function make_animation(proto, effect, line) {
	const a = new_target(proto);
	$tableSet(live.animations, a);
	a.$starts_at = a.$over = a.$untold = undefined;
	a.$play_id = page.animation_count = $next(page.animation_count, 1);
	a.$effect = null;
	a.$line = line;
	a.$start = a.$hold = a.$before = a.$waits = a.$next_rate = null;
	a.$rate = 1;
	a.$ready = settled(a);
	a.$finished = promise_quietly();
	a.$finishing = false;
	a.$replaced = 'active';
	a.$name_given = '';
	set_effect(a, effect);
	return a;
}
function set_effect(a, f) {
	if (a.$effect === f) return;
	const had = play_state(a) === 'finished' || false;
	if (a.$effect !== null) a.$effect.$animation = null;
	if (f !== null) {
		if (f.$animation !== null) set_effect(f.$animation, null);
		f.$animation = a;
	}
	a.$effect = f;
	if (a.$waits === null && a.$start === null && a.$hold === null) return;
	list_animation(a);
	settle_finish(a, false, false);
}
const Animation = new_interface(
	'Animation',
	EventTarget,
	function (effect = null, timeline) {
		if (effect !== null && !($isObject(effect) && effect.$timing !== undefined))
			type_failure("parameter 1 is not of type 'AnimationEffect'.");
		if (timeline !== undefined && timeline !== null) timeline_of(timeline);
		return make_animation(proto_for(this, Animation), effect, timeline === undefined ? page.document.timeline : timeline);
	},
	{
		get id() {
			return animation_of(this).$name_given;
		},
		set id(x) {
			animation_of(this).$name_given = text(x);
		},
		get effect() {
			return animation_of(this).$effect;
		},
		set effect(x) {
			const a = animation_of(this);
			if (x !== null && x !== undefined) effect_of(x);
			set_effect(a, x ?? null);
		},
		get timeline() {
			return animation_of(this).$line;
		},
		set timeline(x) {
			const a = animation_of(this);
			if (x !== null && x !== undefined) timeline_of(x);
			x ??= null;
			if (x === a.$line) return;
			// Another clock may say that it is not over yet, if that was not long ago.
			if (a.$over !== undefined) $seen(CLOCK);
			a.$line = x;
			if (a.$start !== null) a.$hold = null;
			settle_finish(a, false, false);
		},
		get startTime() {
			$seen(CLOCK);
			return animation_of(this).$start;
		},
		set startTime(x) {
			const a = animation_of(this),
				to = number_or_null(x),
				l = line_time(a);
			$seen(CLOCK);
			if (l === null && to !== null) a.$hold = null;
			const before = animation_time(a);
			apply_rate(a);
			a.$start = to;
			if (to !== null) {
				if (a.$rate !== 0) a.$hold = null;
			} else a.$hold = before;
			if (a.$waits !== null) {
				a.$waits = null;
				keep(a.$ready, a);
			}
			if (to !== null) list_animation(a);
			settle_finish(a, true, false);
		},
		get currentTime() {
			reads_motion(animation_of(this));
			return animation_time(animation_of(this));
		},
		set currentTime(x) {
			const a = animation_of(this);
			if (!set_animation_time(a, number_or_null(x))) return;
			if (a.$waits === 'pause') {
				a.$hold = double(x);
				apply_rate(a);
				a.$start = null;
				a.$waits = null;
				keep(a.$ready, a);
			}
			list_animation(a);
			settle_finish(a, true, false);
		},
		get playbackRate() {
			return animation_of(this).$rate;
		},
		set playbackRate(x) {
			const a = animation_of(this),
				r = double(x),
				t = animation_time(a);
			a.$next_rate = null;
			a.$rate = r;
			if (t !== null && a.$line !== null) {
				set_animation_time(a, t);
				settle_finish(a, true, false);
			} else settle_finish(a, false, false);
		},
		get playState() {
			return play_state(settled_animation(this, true));
		},
		get replaceState() {
			return animation_of(this).$replaced;
		},
		get pending() {
			return settled_animation(this, false).$waits !== null;
		},
		get ready() {
			return settled_animation(this, false).$ready.promise;
		},
		get finished() {
			return animation_of(this).$finished.promise;
		},
		get overallProgress() {
			const a = animation_of(this),
				t = animation_time(a);
			reads_motion(a);
			if (a.$effect === null || t === null) return null;
			const end = effect_end(a);
			if (end === 0) return t < 0 ? 0 : 1;
			if (end === Infinity) return 0;
			return $min($max(t / end, 0), 1);
		},
		cancel() {
			cancel_animation(animation_of(this));
		},
		finish() {
			const a = animation_of(this),
				r = next_rate(a),
				end = effect_end(a);
			if (r === 0) dom_error('InvalidStateError', 'Cannot finish Animation with a playbackRate of 0.');
			if (r > 0 && end === Infinity)
				dom_error('InvalidStateError', 'Cannot finish Animation with an infinite target effect end.');
			apply_rate(a);
			const limit = a.$rate > 0 ? end : 0;
			set_animation_time(a, limit);
			if (a.$start === null && line_time(a) !== null) a.$start = line_time(a) - limit / a.$rate;
			if (a.$waits === 'pause' && a.$start !== null) {
				a.$hold = null;
				a.$waits = null;
				keep(a.$ready, a);
			}
			if (a.$waits === 'play' && a.$start !== null) {
				a.$waits = null;
				keep(a.$ready, a);
			}
			list_animation(a);
			settle_finish(a, true, true);
		},
		play() {
			play_animation(animation_of(this), true);
		},
		pause() {
			pause_animation(animation_of(this));
		},
		reverse() {
			const a = animation_of(this);
			if (line_time(a) === null) dom_error('InvalidStateError', 'Cannot reverse an animation with no active timeline');
			const old = a.$next_rate;
			a.$next_rate = -next_rate(a) + 0;
			try {
				play_animation(a, true);
			} catch (e) {
				a.$next_rate = old;
				throw e;
			}
		},
		updatePlaybackRate(rate) {
			const a = animation_of(this),
				before = play_state(a);
			a.$next_rate = double(rate);
			if (a.$waits !== null) return;
			if (before === 'idle' || before === 'paused' || animation_time(a) === null) {
				apply_rate(a);
				return;
			}
			if (before === 'finished') {
				if (a.$over !== undefined) $seen(CLOCK);
				const t = unlimited_time(a),
					l = line_time(a);
				if (a.$next_rate !== 1) $seen(BROWSER);
				// Chrome divides all of the start time by the rate, so a slower animation goes back to before it began.
				a.$start =
					a.$next_rate === 0
						? l
						: l === null || t === null
							? null
							: page.scales_start
								? (l - t) / a.$next_rate
								: l - t / a.$next_rate;
				apply_rate(a);
				settle_finish(a, false, false);
				return;
			}
			play_animation(a, false);
		},
		persist() {
			const a = animation_of(this);
			if (a.$replaced === 'removed') list_animation(a);
			a.$replaced = 'persisted';
		},
		commitStyles() {
			const a = animation_of(this),
				f = a.$effect;
			if (f === null || f.$target === null) return;
			update_motion();
			reads_motion(a);
			const e = f.$target;
			if (f.$pseudo !== null || (e.$ns !== HTML && e.$ns !== SVG && e.$ns !== MATHML))
				dom_error('NoModificationAllowedError', "Can't commit styles to a pseudo-element.");
			if (!is_connected(e) || !has_box(e) || computed(e, 'display') === 'contents')
				dom_error('InvalidStateError', 'Target element is not rendered.');
			const names = effect_names(f),
				list = inline_style.read(e);
			for (let i = 0; i < names.length; i++) {
				const v = animated_node(e, names[i], undefined, a),
					made = v === undefined ? computed(e, names[i]) : node_text(names[i], v);
				if (made !== undefined) put_declaration(list, names[i], made, false);
			}
			reacting(() => inline_style.write(e, list));
		}
	}
);
add_handlers(Animation.prototype, 'finish cancel remove');
$members(Element.prototype, {
	animate(keyframes, options = undefined) {
		const e = element_of(this),
			f = new_effect(e, keyframes, options),
			line =
				$isObject(options) && options.timeline !== undefined
					? options.timeline === null
						? null
						: timeline_of(options.timeline)
					: e.$document.timeline,
			a = make_animation(Animation.prototype, f, line);
		if ($isObject(options)) {
			check_range(options.rangeStart);
			check_range(options.rangeEnd);
		}
		if ($isObject(options) && options.id !== undefined) a.$name_given = text(options.id);
		play_animation(a, true);
		return a;
	},
	getAnimations(options = undefined) {
		$seen(LOOKS);
		update_motion();
		const e = element_of(this),
			below = !!dictionary(options, 'GetAnimationsOptions').subtree;
		asked_for_motion(e);
		return below ? animations_below(e) : animations_of((x, pseudo) => x === e && pseudo === null);
	}
});
$define(Element.prototype.getAnimations, 'length', 0, 4);
const range_names = set_of('cover contain entry exit entry-crossing exit-crossing scroll');
/** A part of a timeline: a name, how far, or both. */
function check_range(x) {
	if (x === undefined || x === null) return;
	if ($isObject(x)) {
		const name = x.rangeName;
		if (name !== undefined && name !== null && text(name) !== 'none' && range_names[text(name)] !== true)
			type_failure(`The provided value '${text(name)}' is not a valid enum value of type TimelineRange.`);
		return;
	}
	const p = css_split(ascii_lower(strip(text(x))), ' '),
		named = range_names[p[0]] === true,
		far = p[named ? 1 : 0];
	if (p[0] === 'normal' && p.length === 1) return;
	if (
		p.length > (named ? 2 : 1) ||
		(far === undefined ? !named : css_value('left', far) === undefined || far === 'auto' || wide_words[far] === true)
	)
		type_failure('Animation range must be a name <length-percent> pair');
}
const animations_of = (test) => {
	const out = [];
	for (let i = 0; i < page.animations.length; i++) {
		const a = page.animations[i],
			f = a.$effect;
		if (f !== null && f.$target !== null && relevant(a) && test(f.$target, f.$pseudo)) $push(out, a);
	}
	return out;
};
const animations_below = (root) =>
	animations_of(
		(x) =>
			(is_connected(x) === true && (root.$node === 9 ? root_of(x) === root : contains(root, x))) ||
			(root.$node === 1 && contains(root, x))
	);

// What animations make of a style

/** Both ends count when styles are kept. */
const kept_timing = (t) => {
	const out = { __proto__: null };
	for (const key in t) out[key] = t[key];
	out.fill = 'both';
	return out;
};
function animated_node(e, name, pseudo = undefined, up_to = undefined) {
	let value;
	let all = page.animations;
	if (pseudo !== undefined && page.old === undefined && !(pseudo_shown(e, pseudo) && (pseudo !== '::marker' || for_marker(name))))
		return undefined;
	// One that was replaced still says what it did.
	if (up_to !== undefined && !has(all, up_to)) {
		all = [];
		for (let i = 0; i < page.animations.length; i++)
			if (page.animations[i].$play_id < up_to.$play_id) $push(all, page.animations[i]);
		$push(all, up_to);
	}
	for (let i = 0; i < all.length; i++) {
		const a = all[i],
			f = a.$effect;
		if (f !== null && f.$target === e && (f.$pseudo ?? undefined) === pseudo && (a.$replaced !== 'removed' || a === up_to)) {
			let w = effect_where(f);
			if (a === up_to && w.progress === null) {
				const t = animation_time(a) - f.$timing.delay;
				if (t === 0 || t === active_time_of(f.$timing)) w = where_in(kept_timing(f.$timing), animation_time(a), next_rate(a));
			}
			if (for_program) reads_motion(a);
			if (w.progress !== null && (a.$css === 'transition' || !is_important(e, name, pseudo)))
				value = value_in(f, name, w, value ?? style_node(e, name, pseudo)) ?? value;
		}
		if (a === up_to) break;
	}
	return value;
}
/** What the sheets say. The colors there are as exact as those of a screen. */
function style_node(e, name, pseudo) {
	const v = read_blend(e, name, computed(e, name, pseudo));
	if (v.k === 'colors')
		for (let i = 0; i < v.x.length; i++) {
			const c = v.x[i];
			if (c.k !== 'color' || c.a === 0) continue;
			const by = $math_floor(c.a * 255 + 0.5) / 255 / c.a;
			v.x[i] = { __proto__: null, k: 'color', r: c.r * by, g: c.g * by, b: c.b * by, a: c.a * by };
		}
	return v;
}
function animated_value(e, name, pseudo = undefined) {
	if (page.animations.length === 0) return undefined;
	const v = animated_node(e, name, pseudo);
	return v === undefined ? undefined : node_text(name, v);
}
/** What an effect makes of a value that is `under` it, or undefined if it says nothing about it. */
function value_in(f, name, w, under) {
	const points = [],
		e = f.$target,
		pseudo = f.$pseudo ?? undefined;
	for (let i = 0; i < f.$frames.length; i++) {
		const k = f.$frames[i];
		// A longhand counts more than a shorthand, and a side more than where text begins.
		let best,
			least = Infinity;
		for (let j = 0; j < k.values.length; j++) {
			const made = k.values[j][2];
			if (made === null) continue;
			for (let m = 0; m < made.length; m++) {
				const how = made.length * 2 + (made[m][0] === name ? 0 : 1);
				if (how < least && physical_name(e, made[m][0], pseudo) === name) {
					least = how;
					best = made[m][1];
				}
			}
		}
		if (best !== undefined)
			$push(points, {
				__proto__: null,
				at: k.at,
				value: best,
				easing: k.easing,
				composite: k.composite === 'auto' ? f.$composite : k.composite
			});
	}
	if (points.length === 0) return undefined;
	const plain = { __proto__: null, text: 'linear', kind: 'linear' },
		missing = (at) => ({ __proto__: null, at, value: undefined, easing: plain, composite: 'add' });
	if (points[0].at !== 0) put_in(points, 0, missing(0));
	if (points[points.length - 1].at !== 1) $push(points, missing(1));
	const p = w.progress,
		said = (q) => {
			if (opacities[name] === true && css_number(q.value) !== undefined) return read_blend(e, name, q.value);
			const v = q.value === 'revert-layer' ? computed(e, name, pseudo) : resolved(e, name, q.value, pseudo);
			return v === undefined ? (wide_words[q.value] === true ? under : text_node(q.value)) : read_blend(e, name, v);
		},
		last = f.$iteration_composite === 'accumulate' && w.iteration > 0 ? points[points.length - 1] : undefined,
		more = last === undefined || last.value === undefined ? undefined : node_times(e, said(last), w.iteration),
		put = (q) => {
			if (q.value === undefined) return under;
			let v = said(q);
			if (more !== undefined) v = node_onto(e, more, v, 'accumulate');
			return q.composite === 'replace' ? v : node_onto(e, under, v, q.composite);
		};
	let i = 0;
	if (p >= 1) i = points.length - 2;
	else if (p >= 0) while (points[i + 1].at <= p) i++;
	const a = points[i],
		b = points[i + 1],
		x = a.at === b.at ? (p < 1 ? 0 : 1) : (p - a.at) / (b.at - a.at);
	return between(e, name, put(a), put(b), eased(a.easing, x, w.before));
}
/** What a value adds up to when it is accumulated `n` times. */
function node_times(e, v, n) {
	let out;
	for (; n >= 1; n = $math_floor(n / 2)) {
		if (n % 2 === 1) out = out === undefined ? v : node_onto(e, out, v, 'accumulate');
		if (n > 1) v = node_onto(e, v, v, 'accumulate');
	}
	return out;
}
const is_one_url = (s) => s !== undefined && starts_with(s, 'url(') && css_split(s, ',').length === 1;
/** These show the other value as long as there is any of it. */
const shown_between = { __proto__: null, visibility: 'visible', display: 'none', 'content-visibility': 'hidden' };
function between(e, name, a, b, x) {
	const word = shown_between[name];
	if (word !== undefined && a.s !== b.s && (a.s === word || b.s === word))
		return x <= 0 ? a : x >= 1 ? b : (a.s === word) === (name === 'visibility') ? a : b;
	// The two images are drawn over each other.
	if (
		(name === 'background-image' || name === 'list-style-image') &&
		x > 0 &&
		x < 1 &&
		is_one_url(a.s) &&
		is_one_url(b.s) &&
		a.s !== b.s
	)
		return text_node(`cross-fade(${a.s} ${plain_number((1 - x) * 100)}%, ${b.s})`);
	if ((name === 'font-palette' || name === 'dynamic-range-limit') && a.s !== b.s && x > 0 && x < 1) $refuse(`a mix of ${name}`);
	return mixed_nodes(e, a, b, x) ?? (x < 0.5 ? a : b);
}
