// Events and those who listen for them.

/** The members that each kind of event adds to its dictionary: name, conversion and what it is without one. */
const event_fields = { __proto__: null };
const of_kind = (test, what) => (x) =>
	x === undefined || x === null ? null : test(x) ? x : type_failure(`member is not of type ${what}.`);
const a_target = of_kind((x) => is_target(x), "'EventTarget'"),
	a_window = of_kind((x) => x === page.window, "'Window'");

const is_event = (e) => $isObject(e) && e.$event === true;
const event_of = (e) => (is_event(e) ? e : illegal());
/** An event without the parts that are only given to some kinds. */
function plain_event(proto, type, bubbles, cancelable, composed) {
	const e = $make(proto, 'Plain');
	e.$event = true;
	e.$type = type;
	e.$target = e.$current = e.$related = null;
	e.$path = undefined;
	e.$phase = 0;
	e.$stopped = e.$ended = e.$canceled = e.$passive = e.$dispatching = e.$trusted = false;
	e.$ready = true;
	e.$bubbles = bubbles;
	e.$cancelable = cancelable;
	e.$composed = composed;
	// What a state has no use for is not kept. Who asks for the time brings it back.
	e.$time = $unseen(CLOCK) ? 0 : $now() - started;
	e.$init = undefined;
	$accessor(e, 'isTrusted', trusted_getter, undefined);
	$setFlags(e, 'isTrusted', 2);
	return e;
}
const trusted_getter = $getOwn(
	{
		get isTrusted() {
			return event_of(this).$trusted;
		}
	},
	'isTrusted'
).get;
function make_event(F, target, name, type, given) {
	const init = dictionary(given, `${name}Init`),
		bubbles = bool(init.bubbles),
		cancelable = bool(init.cancelable),
		composed = bool(init.composed);
	const e = plain_event(proto_for(target, F), type, bubbles, cancelable, composed),
		fields = event_fields[name];
	if (fields === undefined) return e;
	const values = { __proto__: null };
	for (let i = 0; i < fields.length; i++) {
		const f = fields[i],
			x = init[f[0]];
		values[f[0]] =
			x === undefined
				? f[2] === LIST
					? []
					: f[2] === REQUIRED
						? type_failure(
								`Failed to construct '${name}': Failed to read the '${f[0]}' property from '${name}Init': Required member is undefined.`
							)
						: f[2]
				: f[1](x);
	}
	if (values.clientX !== undefined) whole_places(name, type, values);
	e.$init = values;
	if (values.relatedTarget !== undefined) e.$related = values.relatedTarget;
	return e;
}
/** Marks a member that is an empty list if it is not given, and one that has to be given. */
const LIST = { __proto__: null },
	REQUIRED = { __proto__: null };

const Event = new_interface(
	'Event',
	null,
	function (type, init) {
		type = text(type);
		return make_event(Event, this, 'Event', type, init);
	},
	{
		get type() {
			return event_of(this).$type;
		},
		get target() {
			return event_of(this).$target;
		},
		get srcElement() {
			return event_of(this).$target;
		},
		get currentTarget() {
			return event_of(this).$current;
		},
		composedPath() {
			const path = event_of(this).$path,
				out = [];
			if (path === undefined || path.length === 0) return out;
			let at = 0,
				hidden = 0;
			for (let i = path.length - 1; i >= 0; i--) {
				if (path[i].closed) hidden++;
				if (path[i].target === this.$current) {
					at = i;
					break;
				}
				if (path[i].slot_closed) hidden--;
			}
			// What is in a closed shadow tree that the current target is not in stays out.
			$push(out, this.$current);
			let level = hidden,
				most = hidden;
			const before = [];
			for (let i = at - 1; i >= 0; i--) {
				if (path[i].closed) level++;
				if (level <= most) $push(before, path[i].target);
				if (path[i].slot_closed) {
					level--;
					if (level < most) most = level;
				}
			}
			const all = [];
			for (let i = before.length - 1; i >= 0; i--) $push(all, before[i]);
			$push(all, this.$current);
			level = most = hidden;
			for (let i = at + 1; i < path.length; i++) {
				if (path[i].slot_closed) level++;
				if (level <= most) $push(all, path[i].target);
				if (path[i].closed) {
					level--;
					if (level < most) most = level;
				}
			}
			return all;
		},
		get eventPhase() {
			return event_of(this).$phase;
		},
		stopPropagation() {
			event_of(this).$stopped = true;
		},
		get cancelBubble() {
			return event_of(this).$stopped;
		},
		set cancelBubble(x) {
			if (event_of(this) && x) this.$stopped = true;
		},
		stopImmediatePropagation() {
			event_of(this).$stopped = this.$ended = true;
		},
		get bubbles() {
			return event_of(this).$bubbles;
		},
		get cancelable() {
			return event_of(this).$cancelable;
		},
		get returnValue() {
			return !event_of(this).$canceled;
		},
		set returnValue(x) {
			if (event_of(this) && !x) cancel_event(this);
		},
		preventDefault() {
			cancel_event(event_of(this));
		},
		get defaultPrevented() {
			return event_of(this).$canceled;
		},
		get composed() {
			return event_of(this).$composed;
		},
		get timeStamp() {
			$seen(CLOCK);
			return event_of(this).$time;
		},
		initEvent(type, bubbles = false, cancelable = false) {
			start_event(event_of(this), text(type), !!bubbles, !!cancelable);
		}
	},
	1
);
constants(Event, { NONE: 0, CAPTURING_PHASE: 1, AT_TARGET: 2, BUBBLING_PHASE: 3 });
const cancel_event = (e) => {
	if (e.$cancelable && !e.$passive) e.$canceled = true;
};
function start_event(e, type, bubbles, cancelable) {
	if (e.$dispatching) return false;
	e.$ready = true;
	e.$stopped = e.$ended = e.$canceled = e.$trusted = false;
	e.$target = null;
	e.$type = type;
	e.$bubbles = bubbles;
	e.$cancelable = cancelable;
	return true;
}

/** Makes a kind of event out of the members that it adds. */
const UNPLACED = { __proto__: null };
function event_interface(name, up, fields, more = {}, can_make = true) {
	const all = [],
		old = event_fields[up_name(up)] ?? [];
	for (let i = 0; i < old.length; i++) $push(all, old[i]);
	for (const key in fields) $push(all, [key, fields[key][0], fields[key][1]]);
	event_fields[name] = all;
	const F = new_interface(
		name,
		up,
		can_make
			? function (type, init) {
					type = text(type);
					return make_event(F, this, name, type, init);
				}
			: null,
		more,
		can_make ? 1 : 0
	);
	for (const key in fields)
		if (fields[key][2] !== true)
			add_accessor(F.prototype, key, function () {
				const init = event_of(this).$init;
				if (init === undefined || !(key in init)) illegal();
				if (finer[key] === true && this.$trusted) $seen(FINER);
				// Then a key that is held down is not the same as one that is pressed twice.
				if (key === 'repeat' && this.$trusted) $seen(KEY_UP);
				if (key === 'timelineTime' && this.$trusted) $seen(CLOCK);
				// Where the mouse is depends on the layout.
				if (init[key] === UNPLACED) $refuse('layout');
				return key === 'relatedTarget' ? this.$related : key === 'source' ? source_for(this, init[key]) : init[key];
			});
	return F;
}
const finer = set_of(
	'altKey ctrlKey metaKey shiftKey button which detail pointerType pointerId width height pressure tiltX tiltY twist isPrimary'
);
/** What sent an event, as whoever is told of it may see it: a shadow tree does not show what is in it. */
function source_for(event, source) {
	if (!is_element(source)) return source;
	const at = event.$current ?? null;
	if (at !== null) return is_node(at) ? retarget(source, at) : retarget(source, source.$document);
	return event.$sent === undefined ? source : retarget(source, source.$document);
}
/** Chrome has whole places for all but the events of a pointer that are no clicks. */
const mouse_places = ['clientX', 'clientY', 'screenX', 'screenY', 'movementX', 'movementY'];
const whole_places = (kind, type, init) => {
	init.raw_x = init.clientX;
	init.raw_y = init.clientY;
	for (let i = 0; i < 6; i++) {
		const key = mouse_places[i];
		if (i > 3) init[key] = long(init[key]);
		else if (
			init[key] !== UNPLACED &&
			(kind !== 'PointerEvent' || type === 'click' || type === 'auxclick' || type === 'contextmenu')
		)
			init[key] = $math_floor(init[key]);
	}
};
const up_name = (F) => F.$interface;
/** What an old init method leaves in the event. */
const refill = (e, values) => {
	for (const key in values) if (e.$init !== undefined) e.$init[key] = values[key];
};

const CustomEvent = event_interface(
	'CustomEvent',
	Event,
	{ detail: [any, null] },
	{
		initCustomEvent(type, bubbles = false, cancelable = false, detail = null) {
			if (start_event(event_of(this), text(type), !!bubbles, !!cancelable)) refill(this, { detail });
		}
	}
);
const UIEvent = event_interface(
	'UIEvent',
	Event,
	{ detail: [long, 0], view: [a_window, null], which: [ulong, 0] },
	{
		initUIEvent(type, bubbles = false, cancelable = false, view = null, detail = 0) {
			view = a_window(view);
			if (start_event(event_of(this), text(type), !!bubbles, !!cancelable)) refill(this, { view, detail: long(detail) });
		}
	}
);
/** The pseudo-element that an event is about. Only what a person does can be about one. */
const about_pseudo = (F) =>
	add_accessor(F.prototype, 'pseudoTarget', function () {
		return event_of(this).$trusted && may_hit_pseudo(this) ? $refuse(`${F.$interface}.pseudoTarget`) : null;
	});
const may_hit_pseudo = (e) => {
	const t = e.$target;
	if (e.$init?.pseudoElement !== undefined) return e.$init.pseudoElement !== '';
	return is_element(t) && (has_pseudo_rule(t, '::before') || has_pseudo_rule(t, '::after') || has_pseudo_rule(t, '::marker'));
};
about_pseudo(UIEvent);
const FocusEvent = event_interface('FocusEvent', UIEvent, { relatedTarget: [a_target, null] });
const modifier = [bool, false],
	unseen = [bool, false, true],
	number = [double, 0];
const modifiers = {
	altKey: modifier,
	ctrlKey: modifier,
	metaKey: modifier,
	modifierAltGraph: unseen,
	modifierCapsLock: unseen,
	modifierFn: unseen,
	modifierFnLock: unseen,
	modifierHyper: unseen,
	modifierNumLock: unseen,
	modifierScrollLock: unseen,
	modifierSuper: unseen,
	modifierSymbol: unseen,
	modifierSymbolLock: unseen,
	shiftKey: modifier
};
/** Counted from the element that the event is for. An event that was never sent has none. */
const offset_of = (e, key) => {
	const x = event_of(e).$init[key];
	return x === UNPLACED || (e.$target !== null && e.$target.$node !== undefined)
		? $refuse('layout')
		: e.clientX === init_of(e).raw_x && e.clientY === init_of(e).raw_y
			? x
			: $math_floor(x + 0.5);
};
const init_of = (e) => event_of(e).$init;
const modifier_names = { __proto__: null, Alt: 'altKey', Control: 'ctrlKey', Meta: 'metaKey', Shift: 'shiftKey' };
const has_modifier = (e, name) => {
	const init = event_of(e).$init;
	if (e.$trusted) $seen(FINER);
	return init !== undefined && (init[modifier_names[name] ?? `modifier${name}`] ?? false);
};
const MouseEvent = event_interface(
	'MouseEvent',
	UIEvent,
	{
		...modifiers,
		button: [short, 0],
		buttons: [ushort, 0],
		clientX: number,
		clientY: number,
		movementX: number,
		movementY: number,
		relatedTarget: [a_target, null],
		screenX: number,
		screenY: number
	},
	{
		get pageX() {
			return this.clientX + scroll_of('x');
		},
		get pageY() {
			return this.clientY + scroll_of('y');
		},
		get x() {
			return this.clientX;
		},
		get y() {
			return this.clientY;
		},
		get offsetX() {
			return offset_of(this, 'raw_x');
		},
		get offsetY() {
			return offset_of(this, 'raw_y');
		},
		get layerX() {
			return $math_floor(this.clientX);
		},
		get layerY() {
			return $math_floor(this.clientY);
		},
		getModifierState(name) {
			return has_modifier(this, text(name));
		},
		initMouseEvent(
			type,
			bubbles = false,
			cancelable = false,
			view = null,
			detail = 0,
			screenX = 0,
			screenY = 0,
			clientX = 0,
			clientY = 0,
			ctrlKey = false,
			altKey = false,
			shiftKey = false,
			metaKey = false,
			button = 0,
			relatedTarget = null
		) {
			view = a_window(view);
			if (!start_event(event_of(this), text(type), !!bubbles, !!cancelable)) return;
			refill(this, {
				view,
				detail: long(detail),
				screenX: long(screenX),
				screenY: long(screenY),
				clientX: long(clientX),
				clientY: long(clientY),
				ctrlKey: !!ctrlKey,
				altKey: !!altKey,
				shiftKey: !!shiftKey,
				metaKey: !!metaKey,
				button: short(button)
			});
			this.$related = a_target(relatedTarget);
		}
	}
);
const WheelEvent = event_interface('WheelEvent', MouseEvent, {
	deltaX: number,
	deltaY: number,
	deltaZ: number,
	deltaMode: [ulong, 0],
	// Set while a wheel runs on by itself, which no wheel does here.
	momentum: [bool, false]
});
constants(WheelEvent, { DOM_DELTA_PIXEL: 0, DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
const PointerEvent = event_interface(
	'PointerEvent',
	MouseEvent,
	{
		altitudeAngle: [double, Math.PI / 2],
		azimuthAngle: number,
		coalescedEvents: [(x) => pointer_events(x, 'coalescedEvents'), LIST, true],
		height: [double, 1],
		isPrimary: [bool, false],
		persistentDeviceId: [long, 0],
		pointerId: [long, 0],
		pointerType: [text, ''],
		predictedEvents: [(x) => pointer_events(x, 'predictedEvents'), LIST, true],
		pressure: [double, 0],
		tangentialPressure: number,
		tiltX: [long, 0],
		tiltY: [long, 0],
		twist: [long, 0],
		width: [double, 1]
	},
	{
		getCoalescedEvents() {
			const e = event_of(this);
			if (!e.$trusted || (e.$type !== 'pointermove' && e.$type !== 'pointerrawupdate')) return copy(e.$init.coalescedEvents);
			// The one movement that the event stands for.
			const one = own_event(e.$type, PointerEvent, false, false, e.$init);
			one.$target = e.$target;
			one.$time = e.$time;
			return [one];
		},
		getPredictedEvents() {
			return copy(event_of(this).$init.predictedEvents);
		}
	}
);
const pointer_events = (x, name) => {
	const where = `Failed to read the '${name}' property from 'PointerEventInit': `;
	if (!$isObject(x) || x[$$iterator] === undefined || x[$$iterator] === null)
		type_failure(`${where}The provided value cannot be converted to a sequence.`);
	return sequence(x, (y) =>
		is_instance(y, PointerEvent) ? y : type_failure(`${where}Failed to convert value to 'PointerEvent'.`)
	);
};
const DragEvent = event_interface('DragEvent', MouseEvent, { dataTransfer: [(x) => a_transfer('DragEvent')(x), null] });
const KeyboardEvent = event_interface(
	'KeyboardEvent',
	UIEvent,
	{
		...modifiers,
		charCode: [ulong, 0],
		code: [text, ''],
		isComposing: [bool, false],
		key: [text, ''],
		keyCode: [ulong, 0],
		location: [ulong, 0],
		repeat: [bool, false]
	},
	{
		getModifierState(name) {
			return has_modifier(this, text(name));
		},
		initKeyboardEvent(
			type,
			bubbles = false,
			cancelable = false,
			view = null,
			key = '',
			location = 0,
			ctrlKey = false,
			altKey = false,
			shiftKey = false,
			metaKey = false
		) {
			view = a_window(view);
			if (start_event(event_of(this), text(type), !!bubbles, !!cancelable))
				refill(this, {
					view,
					key: text(key),
					location: ulong(location),
					ctrlKey: !!ctrlKey,
					altKey: !!altKey,
					shiftKey: !!shiftKey,
					metaKey: !!metaKey
				});
		}
	}
);
constants(KeyboardEvent, {
	DOM_KEY_LOCATION_STANDARD: 0,
	DOM_KEY_LOCATION_LEFT: 1,
	DOM_KEY_LOCATION_RIGHT: 2,
	DOM_KEY_LOCATION_NUMPAD: 3
});
const CompositionEvent = event_interface(
	'CompositionEvent',
	UIEvent,
	{ data: [text, ''] },
	{
		initCompositionEvent(type, bubbles = false, cancelable = false, view = null, data = '') {
			view = a_window(view);
			if (start_event(event_of(this), text(type), !!bubbles, !!cancelable)) refill(this, { view, data: text(data) });
		}
	}
);
const TextEvent = event_interface(
	'TextEvent',
	UIEvent,
	{ data: [text, ''] },
	{
		initTextEvent(type, bubbles = false, cancelable = false, view = null, data = undefined) {
			view = a_window(view);
			if (start_event(event_of(this), text(type), !!bubbles, !!cancelable)) refill(this, { view, data: text(data) });
		}
	},
	false
);
const InputEvent = event_interface(
	'InputEvent',
	UIEvent,
	{
		data: [text_or_null, null],
		dataTransfer: [(x) => a_transfer('InputEvent')(x), null],
		inputType: [text, ''],
		isComposing: [bool, false],
		targetRanges: [(x) => live_ranges(sequence(x)), LIST, true]
	},
	{
		getTargetRanges() {
			const all = event_of(this).$init.targetRanges,
				out = [];
			for (let i = 0; i < all.length; i++) $push(out, still_range(all[i]));
			return out;
		}
	}
);
const an_element = of_kind((x) => is_element(x), "'HTMLElement'");
const SubmitEvent = event_interface('SubmitEvent', Event, { submitter: [an_element, null] });
const FormDataEvent = event_interface('FormDataEvent', Event, {
	formData: [
		(x) =>
			is_form_data(x)
				? x
				: type_failure(
						"Failed to construct 'FormDataEvent': Failed to read the 'formData' property from 'FormDataEventInit': Failed to convert value to 'FormData'."
					),
		REQUIRED
	]
});
const ToggleEvent = event_interface('ToggleEvent', Event, {
	newState: [text, ''],
	oldState: [text, ''],
	source: [an_element, null]
});
const CommandEvent = event_interface('CommandEvent', Event, { command: [text, ''], source: [an_element, null] });
const HashChangeEvent = event_interface('HashChangeEvent', Event, { newURL: [text, ''], oldURL: [text, ''] });
const PopStateEvent = event_interface('PopStateEvent', Event, { hasUAVisualTransition: [bool, false], state: [any, null] });
const PageRevealEvent = event_interface('PageRevealEvent', Event, { viewTransition: [any, null] });
const PageTransitionEvent = event_interface('PageTransitionEvent', Event, { persisted: [bool, false] });
const ProgressEvent = event_interface('ProgressEvent', Event, { lengthComputable: [bool, false], loaded: number, total: number });
const ErrorEvent = event_interface('ErrorEvent', Event, {
	colno: [ulong, 0],
	error: [any, undefined],
	filename: [text, ''],
	lineno: [ulong, 0],
	message: [text, '']
});
const PromiseRejectionEvent = event_interface('PromiseRejectionEvent', Event, {
	promise: [any, REQUIRED],
	reason: [any, undefined]
});
/** Three numbers of a device that was moved. */
function three_numbers(name, keys) {
	const F = new_interface(name, null, null, {});
	for (const key of keys)
		add_accessor(F.prototype, key, function () {
			return $isObject(this) && this.$three !== undefined && key in this.$three ? this.$three[key] : illegal();
		});
	return (x) => {
		x = dictionary(x, `${name}Init`);
		const o = $make(F.prototype, 'Plain');
		o.$three = { __proto__: null };
		for (let i = 0; i < 3; i++) o.$three[keys[i]] = double_or_null(x[keys[i]] ?? null);
		return o;
	};
}
const double_or_null = (x) => (x === null ? null : double(x));
const moved = three_numbers('DeviceMotionEventAcceleration', ['x', 'y', 'z']);
const DeviceMotionEvent = event_interface('DeviceMotionEvent', Event, {
	acceleration: [moved, null],
	accelerationIncludingGravity: [moved, null],
	rotationRate: [three_numbers('DeviceMotionEventRotationRate', ['alpha', 'beta', 'gamma']), null],
	interval: [double, 0]
});
const DeviceOrientationEvent = event_interface('DeviceOrientationEvent', Event, {
	alpha: [double_or_null, null],
	beta: [double_or_null, null],
	gamma: [double_or_null, null],
	absolute: [bool, false]
});
for (const F of [DeviceMotionEvent, DeviceOrientationEvent])
	$members(F, {
		requestPermission() {
			$refuse(`${F.$interface}.requestPermission`);
		}
	});
const StorageEvent = event_interface('StorageEvent', Event, {
	key: [text_or_null, null],
	newValue: [text_or_null, null],
	oldValue: [text_or_null, null],
	storageArea: [any, null],
	url: [text, '']
});
$members(StorageEvent.prototype, {
	initStorageEvent(
		type,
		bubbles = false,
		cancelable = false,
		key = null,
		oldValue = null,
		newValue = null,
		url = '',
		storageArea = null
	) {
		const values = {
			__proto__: null,
			key: text_or_null(key),
			oldValue: text_or_null(oldValue),
			newValue: text_or_null(newValue),
			url: text(url),
			storageArea
		};
		if (start_event(event_of(this), text(type), !!bubbles, !!cancelable)) refill(this, values);
	}
});
const GamepadEvent = event_interface('GamepadEvent', Event, { gamepad: [any, null] });
const AnimationEvent = event_interface('AnimationEvent', Event, {
	animationName: [text, ''],
	elapsedTime: number,
	pseudoElement: [text, '']
});
const TransitionEvent = event_interface('TransitionEvent', Event, {
	elapsedTime: number,
	propertyName: [text, ''],
	pseudoElement: [text, '']
});
about_pseudo(AnimationEvent);
about_pseudo(TransitionEvent);
const MessageEvent = event_interface('MessageEvent', Event, {
	data: [any, null],
	lastEventId: [text, ''],
	origin: [text, ''],
	ports: [(x) => sequence(x), LIST],
	source: [any, null]
});
const MediaQueryListEvent = event_interface('MediaQueryListEvent', Event, { matches: [bool, false], media: [text, ''] });
const ClipboardEvent = event_interface('ClipboardEvent', Event, { clipboardData: [any, null] });
const AnimationPlaybackEvent = event_interface('AnimationPlaybackEvent', Event, {
	currentTime: [any, null],
	timelineTime: [any, null]
});
const BeforeUnloadEvent = new_interface('BeforeUnloadEvent', Event, null, {
	get returnValue() {
		return event_of(this).$text ?? '';
	},
	set returnValue(x) {
		event_of(this).$text = text(x);
	}
});

// Those who listen

const is_target = (x) => $isObject(x) && x.$listeners !== undefined;
const NOBODY = null;
/** Functions of the window can be called without it. */
const target_of = (x) => {
	if (x === undefined || x === null) x = page.window;
	return is_target(x) ? x : illegal();
};
const new_target = (proto) => {
	const t = $make(proto, 'Plain');
	t.$listeners = NOBODY;
	return t;
};
const passive_types = set_of('touchstart touchmove wheel mousewheel');

/** Whether a listener for this type does not get to cancel the event if it does not say so itself. */
const passive_by_default = (type, target) =>
	passive_types[type] === true &&
	page.window !== undefined &&
	(target === page.window ||
		(target.$node !== undefined &&
			(target.$node === 9 ||
				(target.$document === page.document && (target === root_element(page.document) || target === body_of(page.document))))));

/** What a person leaves behind: where the mouse is, what is selected, and what has the focus. And that a click has two halves. */
const MOUSE = 1,
	SELECTION = 2,
	FOCUS = 4,
	PRESS = 8,
	// What browsers do in two ways, and what a person can do that no step of a search does yet.
	BROWSER = 16,
	FINER = 32;
/** What the program looked at that no step of a search changes. */
page.looked_at = undefined;
const depends_on = (what) => {
	(page.looked_at ??= { __proto__: null })[what] = true;
};
// CLOCK is 64, in engine/lib/12-date.js. These are for the keys, and for when they are let go.
const KEYS = 128,
	KEY_UP = 256,
	// Who listens for the focus, and does not only look where it is.
	FOCUSING = 512,
	// Whether a key or the mouse gave the focus.
	RING = 1024,
	// What was typed before, so that it can be taken back.
	UNDO = 2048,
	// How many groups of dialogs and popovers Escape may close one by one, and who hears that a dialog was closed.
	CLOSING = 4096,
	CLOSES = 8192,
	// How far a sheet has moved something that is only seen, such as a colour.
	LOOKS = 131072,
	// Where a sheet has moved something to, which decides what a person can click.
	PLACES = 262144,
	// Which addresses the page had before.
	HISTORY = 524288,
	// How far something is scrolled, which the browser changes by itself to show what has the focus.
	SCROLLED = 16384,
	// Whether the page was loaded, and who hears of that.
	LOADING = 32768;
/** Who listens for these would notice what the person left behind before. */
const looks_at = { __proto__: null };
{
	const note = (types, what) => {
		for (const type in set_of(types)) looks_at[type] = (looks_at[type] ?? 0) | what;
	};
	const crossing = 'over out enter leave move';
	for (const how in set_of(crossing)) note(`mouse${how} pointer${how}`, MOUSE);
	note('pointerrawupdate gotpointercapture lostpointercapture drag dragstart dragenter dragover dragleave dragend drop', MOUSE);
	note('mousedown mouseup pointerdown pointerup pointercancel auxclick contextmenu dblclick', PRESS);
	note('focus blur focusin focusout DOMFocusIn DOMFocusOut', FOCUSING);
	note('select selectionchange selectstart copy cut paste beforeinput', SELECTION);
	note('keydown keypress keyup', KEYS);
	note('keyup', KEY_UP);
	note('close', CLOSES);
	note('scroll scrollend scrollsnapchange scrollsnapchanging', SCROLLED);
	note('load pageshow readystatechange', LOADING);
	note('focus blur focusin focusout DOMFocusIn DOMFocusOut keydown keypress keyup copy cut paste beforeinput', FOCUS);
	note(
		'animationstart animationiteration animationend animationcancel webkitAnimationStart webkitAnimationIteration webkitAnimationEnd transitionrun transitionstart transitionend transitioncancel webkitTransitionEnd',
		LOOKS
	);
}

/** Whether this is how a page hears from another one of the same place. */
const hears_neighbor = (target, type) =>
	type === 'storage' ? target === page.window : type === 'message' && target.$channel_name !== undefined;
function add_listener(target, type, callback, capture, once, passive, signal, handler) {
	// One that nobody waits for is gone as soon as the program lets go of it.
	if (target.$query !== undefined && !has(page.queries, target)) $push(page.queries, target);
	if (page.has_neighbor === true && hears_neighbor(target, type)) $refuse('another window');
	const list = target.$listeners === null ? (target.$listeners = []) : target.$listeners;
	for (let i = 0; i < list.length; i++)
		if (list[i].type === type && list[i].callback === callback && list[i].capture === capture && !list[i].handler) return;
	const l = {
		__proto__: null,
		type,
		callback,
		capture,
		once,
		passive: passive ?? passive_by_default(type, target),
		removed: false,
		handler
	};
	$push(list, l);
	if (looks_at[type] !== undefined) $seen(looks_at[type]);
	if (signal !== undefined) on_abort(signal, () => remove_listener(target, l));
	if (type === 'error' && target === page.window) page.error_listeners++;
	if (type === 'scrollend' && target.$node === 1) $push(page.snap_heard, target);
	if (!page.hears_rounds && (type === 'animationiteration' || type === 'webkitAnimationIteration')) hear_rounds();
	return l;
}
function remove_listener(target, l) {
	if (l.removed) return;
	l.removed = true;
	// Whoever goes through the list has a copy.
	const list = target.$listeners,
		left = [];
	for (let i = 0; i < list.length; i++) if (list[i] !== l) $push(left, list[i]);
	target.$listeners = left.length === 0 ? null : left;
	if (l.type === 'error' && target === page.window) page.error_listeners--;
}
const a_listener = (x) =>
	x === null || x === undefined ? null : $isObject(x) ? x : type_failure("parameter 2 is not of type 'Object'.");

const EventTarget = new_interface(
	'EventTarget',
	null,
	function () {
		return new_target(proto_for(this, EventTarget));
	},
	{
		addEventListener(type, callback, options = undefined) {
			const target = target_of(this);
			type = text(type);
			callback = a_listener(callback);
			let capture,
				once = false,
				passive,
				signal;
			if ($isObject(options)) {
				capture = !!options.capture;
				once = !!options.once;
				passive = options.passive;
				if (passive !== undefined) passive = !!passive;
				signal = options.signal;
				if (signal !== undefined && !($isObject(signal) && signal.$aborted !== undefined))
					type_failure(
						"Failed to read the 'signal' property from 'AddEventListenerOptions': Failed to convert value to 'AbortSignal'."
					);
			} else capture = !!options;
			if (signal !== undefined && signal.$aborted) return;
			if (callback !== null) add_listener(target, type, callback, capture, once, passive, signal, false);
		},
		removeEventListener(type, callback, options = undefined) {
			const target = target_of(this);
			type = text(type);
			callback = a_listener(callback);
			const capture = $isObject(options) ? !!options.capture : !!options,
				list = target.$listeners;
			if (list !== null)
				for (let i = 0; i < list.length; i++)
					if (list[i].type === type && list[i].callback === callback && list[i].capture === capture && !list[i].handler) {
						remove_listener(target, list[i]);
						return;
					}
		},
		dispatchEvent(event) {
			const target = target_of(this);
			if (!is_event(event))
				type_failure("Failed to execute 'dispatchEvent' on 'EventTarget': parameter 1 is not of type 'Event'.");
			if (event.$dispatching || !event.$ready)
				dom_error(
					'InvalidStateError',
					event.$dispatching ? 'The event is already being dispatched.' : 'The event provided is uninitialized.'
				);
			event.$trusted = false;
			return dispatch(event, target);
		}
	}
);

/** The one that an event goes to next. */
function next_target(target, event, first) {
	if (target.$node === undefined) return null;
	if (target.$node === 9) return event.$type === 'load' || target !== page.document ? null : page.window;
	if (target.$host !== undefined && target.$host !== null)
		return target.$mode !== undefined && (event.$composed || root_of(first) !== target) ? target.$host : null;
	return slot_of(target) ?? target.$parent;
}
/** `a`, or the host of the shadow tree that it is in, or the host of that, until `b` can see it. */
function retarget(a, b) {
	while (a !== null && a.$node !== undefined) {
		const root = root_of(a);
		if (root.$mode === undefined || (b !== null && b.$node !== undefined && contains_through_shadows(root, b))) return a;
		a = root.$host;
	}
	return a;
}

/** Sends an event on its way. Gives false if somebody canceled it. */
function dispatch(event, target, to_document = false) {
	event.$dispatching = true;
	const first = to_document ? page.document : target;
	let action = null,
		clear = false;
	// What sent a command counts like the other element of an event about two.
	const other = event.$related ?? (event.$init !== undefined && is_element(event.$init.source) ? event.$init.source : null),
		by = other !== event.$related;
	let related = retarget(other, target);
	event.$sent = target;
	if (target !== related || target === other || by) {
		const path = [],
			// What may act on a click, from the inside out.
			acts = [],
			click = event.$type === 'click' && is_instance(event, MouseEvent);
		const step = (at, shadow, rel) => {
			const root = at.$node !== undefined ? root_of(at) : undefined;
			$push(path, {
				__proto__: null,
				target: at,
				shadow,
				related: by ? null : rel,
				closed: at.$mode === 'closed',
				slot_closed: slotted && root !== undefined && root.$mode === 'closed'
			});
		};
		let slotted = false,
			seen = first;
		step(target, first, related);
		if (click) $push(acts, target);
		if (click && has_activation(target)) action = target;
		let slot = target.$node !== undefined && slot_of(target) !== null,
			at = next_target(target, event, target);
		while (at !== null) {
			// A press on something inside of a disabled control ends there.
			if (event.$by_mouse === true && at.$node !== undefined && deaf(at)) break;
			slotted = slot;
			related = retarget(other, at);
			if (at === page.window || (at.$node !== undefined && contains_through_shadows(root_of(seen), at))) {
				if (click && event.$bubbles) {
					$push(acts, at);
					if (action === null && has_activation(at)) action = at;
				}
				step(at, null, related);
			} else if (at === related) break;
			else {
				seen = at;
				if (click) $push(acts, at);
				if (click && action === null && has_activation(at)) action = at;
				step(at, at, related);
			}
			slot = at.$node !== undefined && slot_of(at) !== null;
			at = next_target(at, event, target);
		}
		event.$path = path;
		let last = 0;
		for (let i = 0; i < path.length; i++) if (path[i].shadow !== null) last = i;
		const in_shadow = (x) => x !== null && x.$node !== undefined && root_of(x).$mode !== undefined;
		clear = in_shadow(path[last].shadow) || in_shadow(path[last].related);
		const undo = action === null ? undefined : before_activation(action, event);
		for (let i = path.length - 1; i >= 0; i--) {
			event.$phase = path[i].shadow !== null ? 2 : 1;
			invoke(path, i, event, true);
		}
		for (let i = 0; i < path.length; i++) {
			if (path[i].shadow !== null) event.$phase = 2;
			else if (event.$bubbles) event.$phase = 3;
			else continue;
			// A form in a form keeps these two to itself.
			if ((event.$type === 'submit' || event.$type === 'reset') && is_html(path[i].target, 'form') && path[i].target !== target)
				break;
			invoke(path, i, event, false);
		}
		event.$phase = 0;
		event.$current = null;
		event.$path = undefined;
		event.$dispatching = event.$stopped = event.$ended = false;
		if (clear) event.$target = event.$related = null;
		if (event.$canceled) {
			if (action !== null) canceled_activation(action, undo);
		} else {
			// Listeners may have changed what the elements do. One that does nothing leaves it to those around it.
			for (let i = 0; i < acts.length; i++) {
				const x = acts[i];
				if (x.$node !== undefined && has_activation(x) && activate(x, event, x === action ? undo : undefined) !== false) break;
			}
		}
		return !event.$canceled;
	}
	event.$phase = 0;
	event.$current = null;
	event.$dispatching = event.$stopped = event.$ended = false;
	return !event.$canceled;
}
const is_instance = (x, F) => {
	for (let p = $getProto(x); p !== null; p = $getProto(p)) if (p === F.prototype) return true;
	return false;
};
const old_types = {
	__proto__: null,
	animationend: 'webkitAnimationEnd',
	animationiteration: 'webkitAnimationIteration',
	animationstart: 'webkitAnimationStart',
	transitionend: 'webkitTransitionEnd'
};

function invoke(path, i, event, capture) {
	for (let j = i; j >= 0; j--)
		if (path[j].shadow !== null) {
			event.$target = path[j].shadow;
			break;
		}
	event.$related = path[i].related;
	if (event.$stopped) return;
	const target = (event.$current = path[i].target),
		list = target.$listeners;
	// A handler of the text that is asked for where nothing runs is lost for good.
	if (target.$asleep !== undefined) delete target.$asleep[event.$type];
	// What happens to a form does not reach a form around it.
	if (
		!capture &&
		event.$target !== target &&
		(event.$type === 'submit' || event.$type === 'reset') &&
		is_html(target, 'form') &&
		page.old === undefined
	) {
		event.$stopped = true;
		return;
	}
	if (list === null) return;
	const hidden = target.$node !== undefined && root_of(target).$mode !== undefined,
		found = run_listeners(event, target, list, capture, hidden);
	if (!found && event.$trusted && old_types[event.$type] !== undefined) {
		const type = event.$type;
		event.$type = old_types[type];
		run_listeners(event, target, list, capture, hidden);
		event.$type = type;
	}
}
function run_listeners(event, target, list, capture, hidden) {
	let found = false;
	const now = copy(list);
	for (let i = 0; i < now.length; i++) {
		const l = now[i];
		if (l.removed || l.type !== event.$type) continue;
		found = true;
		if (l.capture !== capture) continue;
		if (l.once) remove_listener(target, l);
		const outer = page.event;
		if (!hidden) page.event = event;
		if (l.passive) event.$passive = true;
		if (l.handler) run_handler(target, l, event);
		else
			try {
				call_method(l.callback, 'handleEvent', target, [event]);
			} catch (e) {
				report_error(e);
			}
		// An error is told before the jobs run that waited when it was thrown. For the jobs this is still the event.
		if (!page.reporting) $checkpoint();
		event.$passive = false;
		page.event = outer;
		if (event.$ended) return found;
	}
	return found;
}

/** Makes an event of the browser's own and sends it. */
const fire = (
	target,
	type,
	F = Event,
	bubbles = false,
	cancelable = false,
	values = undefined,
	composed = false,
	by_mouse = false
) => dispatch(own_event(type, F, bubbles, cancelable, values, composed, by_mouse), target);
/** An event that the browser itself fires. */
function own_event(type, F, bubbles, cancelable, values, composed = false, by_mouse = false) {
	const e = plain_event(F.prototype, type, bubbles, cancelable, composed),
		fields = event_fields[up_name(F)];
	if (fields !== undefined) {
		e.$init = { __proto__: null };
		for (let i = 0; i < fields.length; i++) {
			const f = fields[i];
			e.$init[f[0]] = values?.[f[0]] !== undefined ? values[f[0]] : f[2] === LIST ? [] : f[2] === REQUIRED ? undefined : f[2];
		}
		if (values?.relatedTarget) e.$related = values.relatedTarget;
	}
	e.$trusted = true;
	e.$by_mouse = by_mouse;
	return e;
}

// Handlers, such as `onclick`. A handler takes the place among the listeners that it got when it was first set.

/** The prefixed handlers belong to events whose names have capitals. */
const handled_types = {
	__proto__: null,
	webkitanimationend: 'webkitAnimationEnd',
	webkitanimationiteration: 'webkitAnimationIteration',
	webkitanimationstart: 'webkitAnimationStart',
	webkittransitionend: 'webkitTransitionEnd'
};
const own_handler = (target, name) => {
	name = handled_types[name] ?? name;
	const h = target.$handlers?.[name];
	if (h === undefined) return null;
	if (h.text !== undefined) {
		const source = h.text;
		h.text = undefined;
		// In a document without a window nothing is ever made of it.
		if (target.$node !== undefined && page.old === undefined && (target.$document ?? target) !== page.document) return h.value;
		// The text is part of the page, and is read as the body of a function.
		const params = name === 'error' && target === page.window ? 'event, source, lineno, colno, error' : 'event';
		try {
			h.value = compile_handler(ascii_lower(name), params, source, target);
		} catch (e) {
			h.value = null;
			report_error(e);
		}
	}
	return h.value;
};
function set_handler(target, name, value, source) {
	name = handled_types[name] ?? name;
	const all = (target.$handlers ??= { __proto__: null }),
		h = all[name];
	if (value === null && source === undefined) {
		if (h === undefined) return;
		remove_listener(target, h.listener);
		delete all[name];
	} else if (h === undefined)
		all[name] = {
			__proto__: null,
			value,
			text: source,
			listener: add_listener(target, name, null, false, false, undefined, undefined, true)
		};
	else {
		h.value = value;
		h.text = source;
	}
}
/** A handler of the page's text sees the element, its form and the document around its own names. */
function compile_handler(name, params, source, target) {
	const make = $evalScript(
		`(function (scope3, scope2, scope1) { with (scope3) with (scope2) with (scope1) return function on${name}(${params}) {\n${source}\n}; })`,
		page.document?.$url
	);
	const element = target.$node === 1 ? target : {},
		form = target.$node === 1 ? (form_of(target) ?? {}) : {};
	return $call(make, undefined, (target.$node === 1 ? page.document : null) ?? {}, form, element);
}
function run_handler(target, l, event) {
	const f = own_handler(target, l.type);
	if (f === null) return;
	const special = is_instance(event, ErrorEvent) && event.$type === 'error' && target === page.window;
	let result;
	try {
		const init = event.$init;
		result = special
			? $call(f, target, init.message, init.filename, init.lineno, init.colno, init.error)
			: $isCallable(f)
				? $call(f, target, event)
				: undefined;
	} catch (e) {
		report_error(e);
		return;
	}
	if (l.type === 'beforeunload' && target === page.window && page.old === undefined && !is_instance(event, BeforeUnloadEvent))
		return;
	if (is_instance(event, BeforeUnloadEvent) && event.$type === 'beforeunload') {
		if (result !== undefined && result !== null) {
			cancel_event(event);
			if (!event.$text) event.$text = text(result);
		}
	} else if (special ? result === true : result === false) cancel_event(event);
}
/** Adds `on...` for each of these events. `find` gives the target that keeps the handler. */
function add_handlers(proto, names, find = (x) => (is_target(x) ? x : illegal())) {
	const list = words(names);
	for (let i = 0; i < list.length; i++) {
		const name = list[i];
		add_accessor(
			proto,
			`on${name}`,
			function () {
				const t = find(this);
				if (t === null) return null;
				if (t.$asleep !== undefined) delete t.$asleep[name];
				return own_handler(t, name);
			},
			function (f) {
				const t = find(this);
				if (t?.$asleep !== undefined) delete t.$asleep[name];
				if (t !== null) set_handler(t, name, $isObject(f) ? f : null);
			}
		);
	}
}

// Aborting

const signal_of = (s) => ($isObject(s) && s.$aborted !== undefined ? s : illegal());
const as_signal = (s) =>
	$isObject(s) && s.$aborted !== undefined ? s : type_failure("Failed to convert value to 'AbortSignal'.");
const AbortSignal = new_interface('AbortSignal', EventTarget, null, {
	get aborted() {
		return signal_of(this).$aborted;
	},
	get reason() {
		return signal_of(this).$reason;
	},
	throwIfAborted() {
		if (signal_of(this).$aborted) throw this.$reason;
	}
});
add_handlers(AbortSignal.prototype, 'abort');
function new_signal() {
	const s = new_target(AbortSignal.prototype);
	s.$aborted = false;
	s.$reason = undefined;
	s.$steps = [];
	s.$sources = undefined;
	s.$dependents = [];
	return s;
}
const on_abort = (signal, f) => {
	if (!signal.$aborted) $push(signal.$steps, f);
};
function abort_signal(signal, reason) {
	if (signal.$aborted) return;
	signal.$aborted = true;
	signal.$reason = reason;
	const all = [signal];
	for (let i = 0; i < signal.$dependents.length; i++) {
		const d = signal.$dependents[i];
		if (d.$aborted) continue;
		d.$aborted = true;
		d.$reason = reason;
		$push(all, d);
	}
	for (let i = 0; i < all.length; i++) {
		const steps = all[i].$steps;
		all[i].$steps = [];
		for (let j = 0; j < steps.length; j++) steps[j]();
		fire(all[i], 'abort');
	}
}
/** A signal that follows others. */
const signal_from = (list) => {
	const s = new_signal();
	for (let i = 0; i < list.length; i++)
		if (list[i].$aborted) {
			s.$aborted = true;
			s.$reason = list[i].$reason;
			return s;
		}
	s.$sources = [];
	for (let i = 0; i < list.length; i++) {
		const from = list[i].$sources ?? [list[i]];
		for (let j = 0; j < from.length; j++)
			if (!has(s.$sources, from[j])) {
				$push(s.$sources, from[j]);
				$push(from[j].$dependents, s);
			}
	}
	return s;
};
const abort_reason = (x) => (x === undefined ? dom_exception('AbortError', 'signal is aborted without reason') : x);
$members(AbortSignal, {
	abort(reason = undefined) {
		const s = new_signal();
		s.$aborted = true;
		s.$reason = abort_reason(reason);
		return s;
	},
	timeout(milliseconds) {
		const wait = $toNumber(milliseconds);
		if (!(wait >= 0 && wait <= max_length)) type_failure("Value is outside the 'unsigned long long' value range.");
		const s = new_signal();
		start_timer(() => abort_signal(s, dom_exception('TimeoutError', 'signal timed out')), wait, [], false);
		return s;
	},
	any(signals) {
		return signal_from(sequence(signals, as_signal));
	}
});
const controller_of = (c) => ($isObject(c) && c.$signal !== undefined ? c : illegal());
const AbortController = new_interface(
	'AbortController',
	null,
	function () {
		const c = $make(proto_for(this, AbortController), 'Plain');
		c.$signal = new_signal();
		return c;
	},
	{
		get signal() {
			return controller_of(this).$signal;
		},
		abort(reason = undefined) {
			abort_signal(controller_of(this).$signal, abort_reason(reason));
		}
	}
);
