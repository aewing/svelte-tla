// Plays the steps that lead to a violation in a real Chrome: the same modules, real clicks, and the spec's own functions. None
// of it uses the engine, so a mistake there does not repeat itself here.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentCheck } from '../front/component.mjs';
import { connect } from './browser.mjs';

/**
 * What the page does for the spec there. engine/check/01-steps.js does the same in the engine. Each step comes with a log of what
 * the surroundings did in the middle of it: what the parent did, 0 where it did nothing more, and -1 after the last turn that
 * it got. Timers of the page wait until a step runs them, as they may in any browser that is busy, and its clock stands still in
 * between.
 */
const in_page = `
	const errors = [], open = [], changing = [], roots = new WeakMap(), later = setTimeout;
	let ghost, on, rules, reads, log = [], given_mount, app, gone = false, away = false, turning = false;
	const tell = (event, ...about) => on[event]?.(ghost, ...about);
	const guarded = (f) => { try { return f(); } catch (e) { errors.push(String(e)); } };
	addEventListener('error', (e) => errors.push(String(e.error ?? e.message)));
	addEventListener('unhandledrejection', (e) => errors.push('not caught: ' + e.reason));

	// The page has loaded long before the component is there. The program hears of it at the step where the search has it.
	// The page is not loaded as long as this has no answer.
	new Image().src = '/svelte-tla-load';
	globalThis.__loads = new Promise((done) => addEventListener('pageshow', () => later(done)));
	// What the browser loads by itself is there at once. The steps say when the page hears of it.
	const heard_late = { sheet: [], picture: [] };
	for (const type of ['load', 'error']) document.addEventListener(type, (e) => {
		const { target } = e, all = target instanceof HTMLImageElement ? heard_late.picture : target instanceof HTMLStyleElement ? heard_late.sheet : undefined;
		if (!e.isTrusted || !all) return;
		e.stopImmediatePropagation();
		all.push(() => target.dispatchEvent(new Event(type)));
	}, true);
	globalThis.__hears = async (what) => {
		for (let i = 0; i < 50 && !heard_late[what].length; i++) await new Promise((done) => later(done));
		guarded(heard_late[what].shift() ?? (() => {}));
	};
	// So is the time when nothing else is to be done.
	const idle = [];
	let idles = 0;
	globalThis.requestIdleCallback = (f, about) => { idle.push({ id: ++idles, f }); return idles; };
	globalThis.cancelIdleCallback = (id) => { const i = idle.findIndex((x) => x.id === +id); if (i >= 0) idle.splice(i, 1); };
	globalThis.__idles = (is_late) => {
		const next = idle.shift(), until = performance.now() + 50;
		if (next) guarded(() => next.f(Object.create(IdleDeadline.prototype, { didTimeout: { value: is_late }, timeRemaining: { value: () => (is_late ? 0 : Math.max(until - performance.now(), 0)) } })));
	};
	const text_of = Function.prototype.toString;
	let now = Date.now(), last = 0;
	const began = now, timers = [];
	// How often the program asked for the time or a random number.
	let outside = 0;
	Date.now = () => (outside++, now);
	globalThis.Date = new Proxy(Date, {
		construct: (F, list, self) => (list.length || outside++, Reflect.construct(F, list.length ? list : [now], self)),
		apply: () => (outside++, new Date(now).toString())
	});
	const counted = (o, name) => {
		const f = o[name];
		o[name] = function (...list) { outside++; return Reflect.apply(f, this, list); };
	};
	// The same row of numbers that the engine gives, in engine/numbers.blood.
	let chance = 0n;
	const next_number = () => {
		const cut = (n) => BigInt.asUintN(64, n);
		let z = chance = cut(chance + 0x9e3779b97f4a7c15n);
		z = cut((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
		z = cut((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
		return Number((z ^ (z >> 31n)) >> 11n) * 2 ** -53;
	};
	Math.random = () => next_number();
	const real_values = Crypto.prototype.getRandomValues;
	Crypto.prototype.getRandomValues = function (array) {
		real_values.call(this, array);
		const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
		for (let i = 0; i < bytes.length; i++) bytes[i] = Math.trunc(next_number() * 256);
		return array;
	};
	counted(Math, 'random');
	const real_id = Crypto.prototype.randomUUID;
	let ids = [];
	Crypto.prototype.randomUUID = function () { return ids.shift() ?? real_id.call(this); };
	counted(Crypto.prototype, 'randomUUID');
	counted(Crypto.prototype, 'getRandomValues');
	// Without a date these take the time that it is.
	const format = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, 'format');
	Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
		...format,
		get() { const f = format.get.call(this); return (date) => f(date === undefined ? (outside++, now) : date); }
	});
	// What the browser stamps by its own clock is told as what the clock of the page showed then.
	const real_now = Performance.prototype.now, shown = [], stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp');
	Performance.prototype.now = () => (outside++, now - began);
	const goes_to = (t) => { if (late && since !== undefined && t - since > 17 && (frames.size || waiting.length)) forgotten = true; now = t; shown.push([real_now.call(performance), t]); };
	Object.defineProperty(Event.prototype, 'timeStamp', {
		...stamp,
		get() { const real = stamp.get.call(this); return (shown.findLast(([at]) => at <= real)?.[1] ?? began) - began; }
	});
	globalThis.File = new Proxy(File, {
		construct: (F, [parts, name, about], self) => Reflect.construct(F, [parts, name, { ...about, lastModified: about?.lastModified ?? now }], self)
	});
	const { mark, measure } = Performance.prototype;
	Performance.prototype.mark = function (name, o) { return mark.call(this, name, { ...o, startTime: o?.startTime ?? now - began }); };
	Performance.prototype.measure = function (name, from, to) {
		const o = Object(from) === from ? { ...from } : { start: from ?? 0, end: to };
		if (o.end === undefined && (o.start === undefined || o.duration === undefined)) o.end = now - began;
		return measure.call(this, name, o);
	};
	// Cookies end by the clock of the page, not by that of the browser.
	const jar = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie'), ends = new Map();
	Object.defineProperty(Document.prototype, 'cookie', {
		...jar,
		get() {
			for (const [key, { gone, end }] of ends) if (end <= now) { jar.set.call(this, gone); ends.delete(key); }
			return jar.get.call(this);
		},
		set(text) {
			const [first, ...about] = String(text).split(';'), of = (name) => about.findLast((x) => x.split('=')[0].trim().toLowerCase() === name)?.split('=').slice(1).join('=').trim();
			const age = of('max-age'), until = of('expires'), rest = about.filter((x) => !/^\\s*(max-age|expires)\\s*=/i.test(x));
			const end = age !== undefined && !isNaN(parseInt(age)) ? now + parseInt(age) * 1000 : Date.parse(until), key = [first.split('=')[0].trim(), of('path'), of('domain')].join(';');
			ends.delete(key);
			const gone = [first, ...rest, 'max-age=0'].join(';');
			if (end <= now) return void jar.set.call(this, gone);
			jar.set.call(this, [first, ...rest].join(';'));
			if (end > now) ends.set(key, { gone, end });
		}
	});
	// Timers of no time that start one another take 4 ms each after a while.
	let nesting = 0;
	const nested = (ms) => {
		const level = ms < 4 ? Math.min(nesting + 1, 6) : undefined;
		return level === 6 ? { level, at: now + 4 } : { level };
	};
	const put = (t) => {
		let i = timers.length;
		while (i > 0 && (timers[i - 1].at > t.at || (timers[i - 1].at === t.at && timers[i - 1].after.includes(t.start)))) i--;
		timers.splice(i, 0, t);
	};
	const wait = (every) => (f, ms = 0, ...list) => {
		// As in any browser: 32 bits, and Infinity is 0.
		ms = Math.max(+ms | 0, 0);
		// Nobody can tell when Svelte lets go of an event, so the steps do not have this.
		if (ms === 0 && !every && typeof f === 'function' && text_of.call(f).replace(/\\s+/g, '') === '()=>{last_propagated_event_clear_scheduled=false;last_propagated_event=null;}') return void later(f);
		const how = nested(ms);
		// Those that start together with a round of an interval come after it for ever, as in engine/lib/16-tasks.js.
		how.start = {};
		how.after = timers.filter((t) => t.at > now && (t.every ? (t.at - now) % t.every === 0 : every && t.at - t.wait === now)).map((t) => t.start);
		how.wait = how.at === undefined ? ms : 4;
		put({ id: ++last, at: now + ms, every: every && Math.max(ms, 1), f, list, ...how });
		return last;
	};
	// If nothing more happens in a run, no frame comes either. So they wait until a step says that one does.
	const frame = requestAnimationFrame, no_frame = cancelAnimationFrame, frames = new Map();
	let held_back = false;
	/** Chrome tells the page about another screen in a frame of its own. */
	globalThis.__shown = () => new Promise((done) => frame(() => frame(done)));
	globalThis.requestAnimationFrame = (f) => {
		if (!held_back) return frame(f);
		frames.set(--last_frame, f);
		if (late) since ??= now;
		return last_frame;
	};
	let last_frame = 0;
	globalThis.cancelAnimationFrame = (id) => { if (!frames.delete(id)) no_frame(id); };
	globalThis.__hold = () => { held_back = true; };
	// A browser that is busy is late with a frame, and with the events that come with one. If a run needs that, they wait for the
	// step with the frame. What waited is sent again, because nobody can hold an event of the browser itself.
	let late = false, shut = false;
	// A frame can only be late by what a frame takes. If a run goes on for longer, it is the engine that forgot the frame.
	let since, forgotten = false;
	const waiting = [];
	/** Whether somebody listens for what sheets move. If not, the steps leave out the frames for it. */
	let hears_motion = false;
	const add = EventTarget.prototype.addEventListener;
	EventTarget.prototype.addEventListener = function (type, ...about) { if (/^(webkit)?(animation|transition)/i.test(type)) hears_motion = true; return add.call(this, type, ...about); };
	/** What the browser tells in a task of its own, and not with a frame. */
	const told = [];
	const hold = (e, to = waiting) => {
		if (!shut || !e.isTrusted || (!hears_motion && !e.type.match(/^(close|finish|cancel|remove|resize|change|toggle|message)$/))) return;
		e.stopImmediatePropagation();
		if (to === waiting) since ??= now;
		const { target, type, bubbles, cancelable } = e, about = { bubbles, cancelable };
		for (const key of ['currentTime', 'timelineTime', 'animationName', 'propertyName', 'elapsedTime', 'pseudoElement', 'matches', 'media', 'oldState', 'newState', 'data', 'origin', 'lastEventId', 'source', 'ports']) if (key in e) about[key] = e[key];
		to.push(() => target.dispatchEvent(new e.constructor(type, about)));
	};
	const hold_all = (a) => { for (const type of ['finish', 'cancel', 'remove']) a.addEventListener(type, hold); return a; };
	/** Nobody outside of a shadow tree hears of these there. */
	const hold_in = (root) => {
		for (const type of ['run', 'start', 'end', 'cancel']) add.call(root, 'transition' + type, hold, true);
		for (const type of ['start', 'iteration', 'end', 'cancel']) add.call(root, 'animation' + type, hold, true);
		add.call(root, 'toggle', (e) => { if (e instanceof ToggleEvent) hold(e, told); }, true);
		root.addEventListener('close', (e) => { if (e.target instanceof HTMLDialogElement) hold(e); }, true);
	};
	// The window around the page has no size of its own here.
	for (const [outer, inner] of [['outerWidth', 'innerWidth'], ['outerHeight', 'innerHeight']]) Object.defineProperty(globalThis, outer, { configurable: true, get: () => globalThis[inner] });
	globalThis.__late = () => {
		late = shut = held_back = true;
		add.call(globalThis, 'resize', (e) => { if (e.target === globalThis) hold(e); }, true);
		add.call(visualViewport, 'resize', hold, true);
		const { matchMedia } = globalThis;
		globalThis.matchMedia = (text) => { const q = matchMedia(text); add.call(q, 'change', hold, true); return q; };
		hold_in(globalThis);
		// A message that the page sends to itself comes in a task of its own, too, and a timer can come before it.
		const heard = (e) => hold(e, told);
		add.call(globalThis, 'message', heard, true);
		globalThis.MessageChannel = new Proxy(MessageChannel, {
			construct: (C, list, self) => { const c = Reflect.construct(C, list, self); for (const port of [c.port1, c.port2]) add.call(port, 'message', heard); return c; }
		});
		const { animate } = Element.prototype;
		for (const o of [Element.prototype, Document.prototype, ShadowRoot.prototype]) {
			const { getAnimations } = o;
			o.getAnimations = function (...about) { return getAnimations.apply(this, about).map(hold_all); };
		}
		Element.prototype.animate = function (...about) { return hold_all(animate.apply(this, about)); };
		globalThis.Animation = new Proxy(Animation, { construct: (A, list, self) => hold_all(Reflect.construct(A, list, self)) });
	};
	globalThis.__forgotten = () => forgotten;
	const late_frame = () => {
		shut = false;
		since = undefined;
		for (const send of waiting.splice(0)) send();
		const all = [...frames.values()];
		frames.clear();
		all.forEach((f) => guarded(() => f(now - began)));
	};
	const let_frames = () => {
		const all = [...frames.values()];
		frames.clear();
		if (all.length) frame((t) => all.forEach((f) => f(t)));
	};
	const stop = (id) => { const i = timers.findIndex((t) => t.id === +id); if (i >= 0) timers.splice(i, 1); };
	Object.assign(globalThis, { setTimeout: wait(false), setInterval: wait(true), clearTimeout: stop, clearInterval: stop });
	const run_timer = (nth = 0) => {
		// Two that are due at nearly the same time can come in either order.
		const t = timers[nth];
		nesting = t.level ?? 0;
		goes_to(Math.max(now, t.at));
		stop(t.id);
		if (t.every) put({ ...t, at: now + t.every, ...(t.level && nested(t.every)) });
		if (typeof t.f === 'function') t.f(...t.list); else (0, eval)(String(t.f));
	};

	const attach = Element.prototype.attachShadow;
	Element.prototype.attachShadow = function (how) {
		const root = attach.call(this, how);
		roots.set(this, root);
		if (late) hold_in(root);
		return root;
	};

	const as_error = (value) => (Object(value) === value ? value : new Error(value));
	const give = (call, { how, which }) => {
		const value = call.answers[how][which];
		open.splice(open.indexOf(call), 1);
		tell(call.name + '.' + how, value, ...call.given);
		if (how === 'throws') return as_error(value);
		if (how === 'ok') call.resolve(value); else call.reject(as_error(value));
	};
	const change = ({ open, which }) => { const p = changing[open]; p.at = which; p.cell.set(p.values[which]); };
	const take_away = ({ outro }) => { gone = true; given_mount.unmount(app, { outro: outro === true }).then(() => { away = true; }); };
	const act = (step) => {
		if (step.do === 'answer') give(open[step.open], step);
		if (step.do === 'change') change(step);
		if (step.do === 'unmount') take_away(step);
	};
	const acts = (call) => {
		for (let next; (next = log.shift()); ) {
			if (next === -1) return void log.unshift(next);
			if (next.do === 'throw') throw give(call, { how: 'throws', which: next.which });
			act(next);
		}
	};
	const turns = () => {
		if (turning) return;
		turning = true;
		const turn = () => {
			if (log.length === 0 || log[0] === -1) {
				log.shift();
				turning = false;
				return;
			}
			acts(null);
			queueMicrotask(turn);
		};
		queueMicrotask(turn);
	};
	const settling = (name, answers) => {
		const f = function (...given) {
			if (given_mount.only_read()) return undefined;
			let resolve, reject;
			const p = new Promise((yes, no) => { resolve = yes; reject = no; }), call = { name, given, answers, resolve, reject };
			open.push(call);
			tell(name + '.called', ...given);
			turns();
			acts(call);
			return p;
		};
		return Object.defineProperty(f, 'name', { value: name });
	};
	const choosing = (name, values) => {
		const f = function (...given) {
			if (given_mount.only_read()) return undefined;
			tell(name + '.called', ...given);
			turns();
			acts(null);
			return values[log.shift()?.which ?? 0];
		};
		return Object.defineProperty(f, 'name', { value: name });
	};

	globalThis.__svelte_tla_reads = (all) => { delete globalThis.__svelte_tla_reads; reads = all; };
	globalThis.__svelte_tla_begin = (spec, mount, unmount, cell, skip, out_of_date, only_read) => { given_mount = { spec, mount, unmount, cell, out_of_date, only_read }; };
	globalThis.__passes = (ms) => goes_to(now + ms);
	// What sheets move goes by the browser's own clock, which is never quite where that of the page is. Whoever reads a style half way
	// gets it as it is by the clock of the page.
	const moving = new Map(), { getAnimations } = Document.prototype, read_style = globalThis.getComputedStyle;
	// A person clicks at one moment, however long it takes to say so to a browser.
	let still = [];
	globalThis.__stops = async () => {
		__starts(true);
		still = put_right().map(([a]) => a).filter((a) => a.playState === 'running');
		if (!still.length) return;
		for (const a of still) a.pause();
		await __shown();
		// One that had not begun yet goes on until it stops.
		for (const a of still) a.currentTime = now - moving.get(a);
	};
	globalThis.__moves_again = () => { for (const a of still.splice(0)) if (a.playState === 'paused') a.play(); };
	/** What begins to move does so in the next frame, or as soon as the mouse asks what is under it. Until then it is only in "begun". */
	const begun = new Set();
	globalThis.__starts = (now_too) => {
		for (const a of getAnimations.call(document))
			if (a.playState === 'running' && !moving.has(a)) { moving.set(a, now); begun.add(a); }
		if (!now_too) return;
		for (const a of begun) moving.set(a, now);
		begun.clear();
	};
	/** Puts all that moves where it is by the clock of the page. Gives where it was. */
	const put_right = () => {
		const before = [];
		for (const [a, from] of moving) {
			const e = a.effect?.target, length = a.effect?.getComputedTiming().endTime;
			if (!e?.isConnected || !(now - from < length) || !['running', 'finished'].includes(a.playState)) continue;
			before.push([a, a.currentTime]);
			a.currentTime = now - from;
		}
		return before;
	};
	globalThis.getComputedStyle = (...about) => {
		const style = read_style(...about), before = put_right();
		if (before.length) later(() => { for (const [a, at] of before) a.currentTime = at; });
		return style;
	};
	globalThis.__do = (step) => {
		log = (step.log ?? []).filter((x) => x.do !== 'finds');
		ids = [...(step.ids ?? [])];
		if (late) shut = true;
		const twice = !given_mount.spec.parts.never?.includes('actsTwice');
		if (step.do !== 'timer') nesting = 0;
		if (['answer', 'change', 'unmount'].includes(step.do)) guarded(() => { turns(); act(step); if (twice) acts(null); });
		// The browser does its own by itself.
		if (step.do === 'timer') { if (step.own) guarded(() => run_timer(step.nth)); else { goes_to(now + step.wait); if (!late) let_frames(); else if (step.frame) late_frame(); else told.shift()?.(); } }
		if (step.do === 'wait') goes_to(now + step.wait);
		if (step.do === 'mount') guarded(() => {
			goes_to(began + step.after);
			const { spec: { component, parts }, mount, cell } = given_mount, props = {};
			ghost = parts.ghost ?? {}, on = parts.on ?? {};
			// One that always holds is an invariant.
			const always = Object.entries(parts.temporal ?? {}).filter(([, x]) => x.temporal === 'always' && typeof x.of[0] === 'function');
			rules = { ...parts.invariants, ...Object.fromEntries(always.map(([name, x]) => [name, x.of[0]])) };
			const first = Object.fromEntries(step.with.map((w) => [w.prop, w.which]));
			for (const [name, v] of Object.entries(parts.props ?? {})) {
				if (v?.declares === 'settles') props[name] = settling(name, v.values);
				else if (v?.declares === 'returns') props[name] = choosing(name, v.values);
				else if (v?.declares === 'oneOf') props[name] = v.values[first[name]];
				else if (v?.declares === 'any') {
					const c = cell(v.values[first[name]]);
					changing.push({ cell: c, values: v.values, at: first[name] });
					Object.defineProperty(props, name, { get: c.get, enumerable: true, configurable: true });
				} else props[name] = v;
			}
			app = mount(component, { target: document.body.firstChild, props });
			turns();
			if (twice) acts(null);
		});
	};
	// What goes on by itself, which a component has to end. Only the debugger can tell the listeners.
	const queries = [], watching = new Map(), match = matchMedia;
	globalThis.matchMedia = (text) => { const q = match(text); queries.push(q); return q; };
	for (const name of ['MutationObserver', 'ResizeObserver', 'IntersectionObserver', 'PerformanceObserver']) {
		const { observe, unobserve, disconnect } = globalThis[name].prototype, of = (o) => watching.get(o) ?? (watching.set(o, { name, all: new Set() }), watching.get(o));
		Object.assign(globalThis[name].prototype, {
			observe(e, ...more) { observe.call(this, e, ...more); of(this).all.add(name === 'PerformanceObserver' ? null : e); },
			disconnect() { disconnect.call(this); watching.delete(this); }
		});
		if (unobserve) globalThis[name].prototype.unobserve = function (e) { unobserve.call(this, e); of(this).all.delete(e); };
	}
	let there = [];
	const called = (x) => (x === window ? 'the window' : x === document ? 'the document' : '<' + x.localName + '>');
	globalThis.__outside = () => { there = [window, document, ...document.querySelectorAll('*')]; };
	globalThis.__away = () => away;
	/** The thing with this number that may have listeners, and what it is called. */
	globalThis.__heard = (i) => (i < there.length ? there[i] : queries[i - there.length]);
	globalThis.__heard_names = () => [...there.map(called), ...queries.map(() => 'a media query')];
	globalThis.__going_on = () => [
		...[...watching.values()].flatMap(({ name, all }) => [...all].filter((e) => e === null || there.includes(e)).map((e) => (e === null ? 'a PerformanceObserver' : (/^I/.test(name) ? 'an ' : 'a ') + name + ' of ' + called(e)))),
		...there.filter((e) => e.nodeType === 1 && e.localName !== 'head').flatMap((e) => [...e.children].filter((c) => !there.includes(c)).map((c) => 'an element <' + c.localName + '> in ' + called(e))),
		...timers.filter((t) => t.every).map((t) => 'a timer that goes every ' + t.every + ' ms')
	];
	globalThis.__leaves = () => given_mount.spec.parts.leaves ?? [];
	globalThis.__ready = () => given_mount !== undefined && document.readyState !== 'loading';

	/** The innermost element at a place, in shadow trees too. */
	const at_place = (x, y) => {
		let e = document.elementFromPoint(x, y);
		for (let inner; e && roots.has(e) && (inner = roots.get(e).elementFromPoint(x, y)) && inner !== e; ) e = inner;
		return e;
	};
	const holds = (e, x) => { for (; x; x = x.parentNode ?? x.host) if (x === e) return true; return false; };
	/** A place on an element, as near to its middle as there is one that is not on something in it. */
	globalThis.__place = (path, beside, aside) => {
		const found = [], look = (box, right) => {
			for (let i = 0; i <= 20; i++) for (let k = 0; k <= 20; k++) {
				const x = box.x + 1 + ((box.width - 2) * i) / 20, y = box.y + 1 + ((box.height - 2) * k) / 20, hit = at_place(x, y);
				if (hit && right(hit, x, y)) found.push({ x, y, far: Math.hypot(i - 10, k - 10) });
			}
			return found.sort((a, b) => a.far - b.far)[0] ?? null;
		};
		const all = { x: 0, y: 0, width: innerWidth, height: innerHeight };
		if (beside) return look(all, (hit, x, y) => {
			const r = hit.getBoundingClientRect();
			return hit.localName === 'dialog' && (x < r.x || y < r.y || x > r.right || y > r.bottom);
		});
		if (path === 'root') return look(all, (hit) => hit === document.documentElement);
		const e = path === 'pressed' ? under : element_at(path);
		if (!e?.isConnected) return null;
		e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
		if (!r.width || !r.height) return null;
		// A click on a scroll bar is none for the page.
		const css = getComputedStyle(e), px = (name) => parseFloat(css[name]) || 0, from = { x: r.x + px('borderLeftWidth'), y: r.y + px('borderTopWidth') },
			exact = r.width === e.offsetWidth && r.height === e.offsetHeight, bar = (how, more) => exact && (how === 'scroll' || (how === 'auto' && more)),
			right = bar(css.overflowY, e.scrollHeight > e.clientHeight), below = bar(css.overflowX, e.scrollWidth > e.clientWidth);
		const on_bar = (x, y) => (right || below) && x >= from.x && y >= from.y && x < r.right - px('borderRightWidth') && y < r.bottom - px('borderBottomWidth') &&
			((right && (x < r.x + e.clientLeft || x >= r.x + e.clientLeft + e.clientWidth)) || (below && y >= r.y + e.clientTop + e.clientHeight));
		return look(r, (hit, x, y) => hit === e && !on_bar(x, y)) ?? (!aside && holds(e, at_place(x, y)) ? { x, y } : null);
	};
	/** A place right next to that of the mouse, on the same element. */
	globalThis.__near = (path, x, y) => {
		const e = path === 'root' ? document.documentElement : element_at(path);
		for (const by of [1, 2]) for (const [a, b] of [[by, 0], [-by, 0], [0, by], [0, -by]]) if (at_place(x, y) === e && at_place(x + a, y + b) === e) return { x: x + a, y: y + b };
		return null;
	};
	const element_at = (path) => {
		let e = document.body;
		for (const n of path.split(' ').filter(Boolean)) e = n === 'h' ? document.documentElement : n === 's' ? roots.get(e) : e?.children[n];
		return e;
	};
	const path_to = (e) => {
		if (e === document.documentElement || !e) return 'root';
		const places = [];
		for (let x = e; x !== document.body; ) {
			if (x === document.documentElement) return ['h', ...places].join(' ');
			const up = x.parentNode;
			places.unshift([...up.children].indexOf(x));
			if (up.host) places.unshift('s');
			x = up.host ?? up;
		}
		return places.join(' ');
	};
	/**
	 * Every place in a box where what is there can differ from what is beside it: the middle between any two edges of elements that
	 * follow each other, and just inside of their corners, which may be round. Nothing if there are too many.
	 */
	const places_in = (boxes) => {
		const xs = new Set(), ys = new Set(), cut = (r) => {
			for (const [set, from, to] of [[xs, r.left, r.right], [ys, r.top, r.bottom]]) for (const x of [from, from + 2, to - 2, to]) set.add(x);
		};
		const visit = (tree) => { for (const e of tree.querySelectorAll('*')) { for (const r of e.getClientRects()) cut(r); if (roots.has(e)) visit(roots.get(e)); } };
		visit(document);
		boxes.forEach(cut);
		const middles = (set, end) => { const all = [0, ...[...set].filter((x) => x > 0 && x < end).sort((a, b) => a - b), end]; return all.slice(1).flatMap((x, i) => (x - all[i] < 0.02 ? [] : [(x + all[i]) / 2])); },
			within = (x, y) => boxes.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom), found = [];
		const across = middles(xs, innerWidth), down = middles(ys, innerHeight);
		if (across.length * down.length > 250000) return undefined;
		for (const x of across) for (const y of down) if (within(x, y)) found.push({ x, y });
		return found;
	};
	/** What the mouse is on, each box in which it was since then, and what the browser said that is under the mouse. */
	let mouse_on = null, boxes = [], unsure = false, hovers = [];
	const only_looks = ['opacity', 'color', 'backgroundColor', 'borderColor', 'boxShadow', 'filter', 'offset', 'computedOffset', 'easing', 'composite'];
	const moves_now = (e) => document.getAnimations().some(({ effect }) => {
		if (effect?.getKeyframes().every((frame) => Object.keys(frame).every((name) => only_looks.includes(name)))) return false;
		for (let x = e; x; x = x.parentNode ?? x.host) if (x === effect?.target) return true;
		return false;
	});
	/** Whether something that a style sheet adds to the element may be in another place than the element. Nothing tells where. */
	const has_loose = (e) => ['::before', '::after'].some((name) => {
		const { content, position, transform, float } = getComputedStyle(e, name);
		return content !== 'none' && content !== 'normal' && (position !== 'static' || transform !== 'none' || float !== 'none');
	});
	const goes_on = (e) => { if (e !== mouse_on) { mouse_on = e; boxes = []; unsure = false; } note_box(); };
	/** Keeps where the element is now, with its text, which can stick out of it. */
	const note_box = () => {
		const e = mouse_on;
		if (!e?.isConnected) return;
		if (moves_now(e) || has_loose(e)) unsure = true;
		const range = document.createRange(), texts = [...e.childNodes].filter((x) => x.nodeType === 3).flatMap((x) => { range.selectNodeContents(x); return [...range.getClientRects()]; });
		for (const { left, right, top, bottom } of [e.getBoundingClientRect(), ...texts])
			if (!boxes.some((b) => b.left === left && b.right === right && b.top === top && b.bottom === bottom)) boxes.push({ left, right, top, bottom });
	};
	globalThis.__note_box = note_box;
	globalThis.__goes_on = (x, y) => goes_on(at_place(x, y));
	const now_at_spots = () => {
		const all = unsure ? undefined : places_in(boxes);
		return all?.map((p) => ({ ...p, at: path_to(at_place(p.x, p.y)) }));
	};
	addEventListener('pointerover', (e) => {
		// When the mouse moves, that comes next. When the browser looks by itself, nothing does.
		if (e.isTrusted) hovers.push({ at: path_to(e.composedPath()[0]), again: e.relatedTarget === e.target, spots: mouse_on && (!mouse_on.isConnected || mouse_on.getClientRects().length === 0) ? now_at_spots() : undefined });
	}, true);
	addEventListener('pointermove', (e) => { if (e.isTrusted) hovers = []; }, true);
	globalThis.__is_at = (x, y, a, b) => at_place(x, y) === at_place(a, b);
	/** Whether the browser looked by itself since then. */
	globalThis.__looked = () => hovers.some((h) => !h.again);
	globalThis.__forget_hovers = () => { hovers = []; };
	/**
	 * What the browser finds under a mouse that did not move: whether it is what the search says, a place of the mouse from which it
	 * would be, and all that it can be, if that is known. A minus is that it does not look.
	 */
	globalThis.__finds = async ({ at, now, lost, rest }, x, y, by_hand) => {
		// The search counts the page around the component as one element.
		const name = (at) => (rest.includes(at) ? rest[0] : at), on = name(now);
		// It looks when it draws, which a busy machine can put off.
		for (let i = 0; i < 25 && (i < 6 || (!by_hand && hovers.length === 0)); i++) {
			frame(() => {});
			await new Promise((done) => later(done, 20));
		}
		// A press or a release makes it look even if it has not yet.
		const last = hovers.at(-1), looks = last !== undefined && (lost || !last.again), spots = (last?.spots ?? now_at_spots())?.map((p) => ({ ...p, at: name(p.at) })),
			wanted = at === '-' && !lost ? on : at, here = name(path_to(at_place(x, y))), there = looks ? name(last.at) : by_hand ? here : lost ? '-' : on;
		hovers = [];
		goes_on(at_place(x, y));
		return {
			same: there === wanted,
			looks: looks || by_hand,
			from: spots?.filter((p) => p.at === wanted),
			// It does not always look, for example after a key. Then the search goes on as if it never did here.
			all: !looks && !by_hand ? ['-'] : spots && [...new Set(spots.map((p) => (p.at === on && !lost ? '-' : p.at)))]
		};
	};
	/** Whether the same is still under the mouse as when its button went down. */
	let under = null;
	globalThis.__goes_down = (x, y) => { under = at_place(x, y); };
	globalThis.__still = (x, y) => at_place(x, y) === under;
	globalThis.__went = (x, y) => under?.isConnected === true && at_place(x, y) !== under;
	globalThis.__goes_away = () => { under = null; };
	/** Whether an element has the focus. */
	globalThis.__focused = (path) => {
		let e = document.activeElement;
		while (roots.get(e)?.activeElement) e = roots.get(e).activeElement;
		return e === element_at(path);
	};
	globalThis.__leave = () => document.activeElement?.blur();
	/** How far down in its list an option of the select with the focus is, over those that can be chosen. */
	globalThis.__rank = (which) => {
		let e = document.activeElement;
		while (roots.get(e)?.activeElement) e = roots.get(e).activeElement;
		return [...e.options].slice(0, which).filter((o) => !o.disabled && !o.parentNode.disabled && getComputedStyle(o).display !== 'none').length;
	};
	globalThis.__rest = () => new Promise((done) => later(done));
	const state_of = (get_of) => Object.defineProperties({}, Object.fromEntries(Object.entries(reads ?? {}).map(([name, read]) => [name, { get: get_of(name, read), enumerable: true }])));
	let looked, asked;
	/** What a rule says: true, false, or undefined if it is about the variables of a component that was taken away. */
	const says = (rule, ...about) => {
		looked = asked = false;
		let holds;
		try { holds = rule(...about); } catch (e) { if (!gone || !looked || asked) throw e; }
		return gone && looked && !asked ? undefined : holds;
	};
	// A rule may sort a list that it reads. That must not reach the page. Only what has another prototype, such as a Set, cannot be
	// copied. Then nothing is, because the rule may ask whether something is the same object as what is in it.
	const plain = (v, seen = new Set()) => {
		if (Object(v) !== v || typeof v === 'function' || v instanceof Node || seen.has(v)) return true;
		seen.add(v);
		const proto = Object.getPrototypeOf(v);
		return (Array.isArray(v) || proto === null || proto === Object.prototype) && Object.values(v).every((x) => plain(x, seen));
	};
	const all_plain = () => plain(ghost) && Object.values(reads ?? {}).every((read) => {
		try { return plain(read()); } catch { return true; }
	});
	const apart = (v, made) => {
		if (made === null) return v;
		const proto = Object(v) === v && typeof v !== 'function' ? Object.getPrototypeOf(v) : undefined;
		if (!Array.isArray(v) && proto !== null && proto !== Object.prototype) return v;
		if (made.has(v)) return made.get(v);
		const out = Array.isArray(v) ? [] : Object.create(proto);
		made.set(v, out);
		for (const key of Reflect.ownKeys(v)) if (key !== 'length') out[key] = apart(v[key], made);
		return out;
	};
	const now_about = (made = all_plain() ? new Map() : null) => ({ ghost: apart(ghost, made), state: state_of((_, read) => () => { looked = true; return apart(read(), made); }), get gone() { asked = true; return gone; } });
	// For rules that compare two states: copies in which what has the same in it is the same object.
	let known = new Map(), numbers = new Map();
	const copy = (v) => {
		if (Object(v) !== v || typeof v === 'function') return v;
		const list = Array.isArray(v), all = Object.entries(v).map(([k, x]) => [k, copy(x)]);
		const key = [list, ...all.map(([k, x]) => JSON.stringify(k) + ' ' + (typeof x) + ' ' + (Object(x) === x ? number_of(x) : Object.is(x, -0) ? '-0' : String(x)))].join('\\n');
		if (!known.has(key)) known.set(key, list ? all.map(([, x]) => x) : Object.fromEntries(all));
		return known.get(key);
	};
	const number_of = (x) => numbers.get(x) ?? (numbers.set(x, numbers.size), numbers.size - 1);
	const snapshot = () => {
		const is_gone = gone, values = Object.fromEntries(Object.entries(reads ?? {}).map(([name, read]) => {
			try { return [name, apart(read(), new Map())]; } catch { return [name, undefined]; }
		})), then = apart(ghost, new Map());
		return () => {
			const own = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, copy(v)]));
			return { ghost: copy(then), state: state_of((name) => () => { looked = true; return own[name]; }), get gone() { asked = true; return is_gone; } };
		};
	};
	/** What a rule for steps says. Each gets copies of its own, because one can change what the next one reads. */
	const step_says = (rule, after) => {
		known = new Map();
		numbers = new Map();
		return says(rule, before(), after());
	};
	let before;
	/** What a rule says between the last events of a person and those that the browser then sends by itself. Those can hide it. */
	const soon = [];
	let expected = [];
	globalThis.__judge_soon = (first) => {
		expected = first;
		let last;
		for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'keydown', 'keyup', 'pointermove', 'mousemove'])
			addEventListener(type, (e) => { if (e.isTrusted) last = stamp.get.call(e); }, true);
		// Before the next frame, with which an element that was disabled loses the focus.
		addEventListener('keydown', (e) => { if (e.isTrusted) later(globalThis.__judge_now); }, true);
		// An event with the same time belongs to the same task, which is not over.
		addEventListener('pointerover', (e) => { if (e.isTrusted && last !== undefined && stamp.get.call(e) !== last) soon.push(...globalThis.__judge(first).broken); }, true);
	};
	globalThis.__judge_now = () => { soon.push(...globalThis.__judge(expected).broken); };
	globalThis.__soon = () => soon;
	globalThis.__before = () => { before = snapshot(); };
	globalThis.__judge = (first) => {
		// What was found comes first, before a rule can change something.
		const is_old = () => (gone ? [] : given_mount.out_of_date(given_mount.spec.parts.mayBeStale ?? [], () => outside)), at_once = first.some((x) => x.startsWith('the page is out of date')),
			old = at_once ? is_old() : [];
		// The one that was found comes first, before any other can change something.
		const names = Object.keys(rules).sort((a, b) => first.includes(b) - first.includes(a)), broken = names.filter((name) => says(rules[name], now_about()) === false), { steps } = given_mount.spec.parts;
		if (before) {
			const after = snapshot();
			broken.push(...Object.keys(steps ?? {}).filter((name) => step_says(steps[name], after) === false));
		}
		broken.push(...(at_once ? old : is_old()));
		return { errors, broken };
	};
	// What was seen of a property of whole runs: whether what has to come is still to come, and whether it came or failed in this round.
	let waits, came, failed;
	globalThis.__watch = (name) => {
		const x = given_mount.spec.parts.temporal[name], [p, q] = x.of, about = now_about();
		const [first, then] = x.temporal === 'leadsTo' ? [p, q] : [x.temporal === 'always' ? () => true : undefined, p.temporal ? p.of[0] : p];
		waits ??= first === undefined;
		if (first && says(first, about) === true) waits = true;
		if (says(then, about) === false) failed = true;
		else { came = true; if (p.temporal !== 'always') waits = false; }
	};
	/** Whether a round went by in which the property was broken. A new one begins. */
	globalThis.__round = (name) => {
		const x = given_mount.spec.parts.temporal[name], wrong = x.of[0].temporal === 'always' ? failed === true : waits === true && !came;
		came = failed = false;
		return wrong;
	};
	/** Whether a call is open that is declared to get an answer. */
	globalThis.__owed = () => {
		const fair = (given_mount.spec.parts.fairness ?? []).flatMap((f) => f.names);
		return open.some((call) => fair.includes(call.name)) || (fair.includes('timers') && timers.length > 0);
	};
`;

/** Where a key is on a keyboard as it is sold in the United States, its number, and what it writes if that is not its name. */
const named = {
	Backspace: ['Backspace', 8],
	Tab: ['Tab', 9],
	Enter: ['Enter', 13, '\r'],
	Shift: ['ShiftLeft', 16],
	Control: ['ControlLeft', 17],
	Alt: ['AltLeft', 18],
	Escape: ['Escape', 27],
	' ': ['Space', 32],
	PageUp: ['PageUp', 33],
	PageDown: ['PageDown', 34],
	End: ['End', 35],
	Home: ['Home', 36],
	ArrowLeft: ['ArrowLeft', 37],
	ArrowUp: ['ArrowUp', 38],
	ArrowRight: ['ArrowRight', 39],
	ArrowDown: ['ArrowDown', 40],
	Delete: ['Delete', 46],
	Meta: ['MetaLeft', 91]
};
const signs = {
	...{
		'-': ['Minus', 189],
		'=': ['Equal', 187],
		'[': ['BracketLeft', 219],
		']': ['BracketRight', 221],
		'\\': ['Backslash', 220]
	},
	...{ ';': ['Semicolon', 186], "'": ['Quote', 222], '`': ['Backquote', 192], ',': ['Comma', 188], '.': ['Period', 190] },
	...{ '/': ['Slash', 191], '?': ['Slash', 191], ':': ['Semicolon', 186], '+': ['Equal', 187], _: ['Minus', 189] }
};
const key_of = (name) =>
	named[name] ??
	signs[name] ??
	(/^F([1-9]|1\d|2[0-4])$/.test(name) ? [name, 111 + +name.slice(1)] : undefined) ??
	(/^[a-z]$/i.test(name)
		? [`Key${name.toUpperCase()}`, name.toUpperCase().charCodeAt()]
		: /^\d$/.test(name)
			? [`Digit${name}`, name.charCodeAt()]
			: ['', 0]);

/** Every module at an address of its own, with the imports in it changed to such addresses. */
function serve(project) {
	const address = (path) => `/module/${encodeURIComponent(path)}`;
	const server = createServer(({ url }, response) => {
		const answer = (status, type, text) => response.writeHead(status, { 'content-type': `${type}; charset=utf-8` }).end(text);
		try {
			if (url === '/')
				return answer(
					200,
					'text/html',
					`<!DOCTYPE html><html><head><script>${in_page}</script><script type="module" src="${address(project.entry)}"></script></head><body><div></div></body></html>`
				);
			const text = url.startsWith('/module/') ? project.with_addresses(decodeURIComponent(url.slice(8)), address) : undefined;
			return text === undefined ? answer(404, 'text/plain', '') : answer(200, 'text/javascript', text);
		} catch (e) {
			answer(500, 'text/plain', e.message);
		}
	});
	return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

/**
 * Gives { same, seen, version, late }: whether the browser ends in the same violation. `film` is a folder for a picture of each
 * step. If a browser that has nothing else to do does not, it is asked again with its frames as late as the steps say.
 */
export async function replay(what, verdict, binary, film) {
	const first = await replay_once(what, verdict, binary, film, false);
	if (first.same || first.skip !== undefined) return first;
	const again = await replay_once(what, verdict, binary, film, true);
	if (!again.same) return first;
	// It may only have been too busy the first time, and then its frames need not be late.
	for (let i = 0; i < 3; i++) {
		const once_more = await replay_once(what, verdict, binary, film, false);
		if (once_more.same) return once_more;
	}
	return { ...again, late: true };
}
async function replay_once(what, verdict, binary, film, late, places = {}, tried = []) {
	const seen = await replay_from(what, verdict, binary, film, late, places, tried);
	return seen.places === undefined ? seen : replay_once(what, verdict, binary, film, late, seen.places, seen.tried);
}
/** `places` says where on its element the mouse is after one of its moves, if not in the middle. */
async function replay_from({ root, spec }, verdict, binary, film, late, places, tried) {
	const server = await serve(new ComponentCheck({ root, spec })),
		browser = await connect(binary, ['--window-size=640,400', '--block-new-web-contents']);
	try {
		const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }),
			{ sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true }),
			send = (method, params) => browser.send(method, params, sessionId);
		const run = async (expression) => {
			const { result, exceptionDetails: wrong } = await send('Runtime.evaluate', {
				expression,
				awaitPromise: true,
				returnByValue: true
			});
			if (wrong) throw new Error(wrong.exception?.description ?? wrong.text);
			return result.value;
		};
		const rest = () => run('__rest()');
		let pictures = 0;
		const picture = async () => {
			if (!film) return;
			mkdirSync(film, { recursive: true });
			const { data } = await send('Page.captureScreenshot', { format: 'png' });
			writeFileSync(join(film, `${String(pictures++).padStart(2, '0')}.png`), Buffer.from(data, 'base64'));
		};
		await send('Page.enable');
		// The size above is one with the bars of the browser, which leave less for the page.
		let shows = 0;
		const screen = { width: 640, height: 400, resolution: 1, ...verdict.screen },
			show = async () => {
				const { width, height, resolution, ...features } = screen;
				await send('Emulation.setDeviceMetricsOverride', {
					width,
					height,
					screenWidth: width,
					screenHeight: height,
					deviceScaleFactor: resolution,
					mobile: false
				});
				// Chrome tells of another pixel ratio only once something else changes too.
				shows++;
				await send('Emulation.setEmulatedMedia', {
					features: [
						...Object.entries(features).map(([name, value]) => ({ name, value })),
						{ name: 'prefers-reduced-data', value: shows % 2 ? 'no-preference' : 'reduce' }
					]
				});
			};
		await show();
		// The search takes each picture as loaded, so there is one at every address.
		let has_loaded;
		browser.listeners.set(sessionId, (method, { requestId, request }) => {
			if (method !== 'Fetch.requestPaused') return;
			const give = () =>
				send('Fetch.fulfillRequest', {
					requestId,
					responseCode: 200,
					responseHeaders: [{ name: 'content-type', value: 'image/svg+xml' }],
					body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"/>').toString('base64')
				}).catch(() => {});
			if (request.url.endsWith('/svelte-tla-load')) has_loaded = give;
			else give();
		});
		await send('Fetch.enable', { patterns: [{ resourceType: 'Image' }] });
		await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
		for (let i = 0; i < 100 && !(await run('__ready()').catch(() => false)); i++)
			await new Promise((done) => setTimeout(done, 50));
		let at = { x: 0, y: 0 },
			moves = 0,
			down = false;
		const mouse = (type, more) => send('Input.dispatchMouseEvent', { type, ...at, ...more });
		const go_to = async (path, beside, aside) => {
			const to = await run(`__place(${JSON.stringify(path)}, ${beside}, ${aside})`);
			if (!to) return false;
			at = { x: to.x, y: to.y };
			// The element may only be there once the mouse is on it.
			if (places[++moves] !== undefined && !(await run(`__is_at(${at.x}, ${at.y}, ${places[moves].x}, ${places[moves].y})`))) {
				await mouse('mouseMoved', down ? { button: 'left', buttons: 1 } : {});
				await rest();
			}
			at = places[moves] ?? at;
			await mouse('mouseMoved', down ? { button: 'left', buttons: 1 } : {});
			await run(`__goes_on(${at.x}, ${at.y})`);
			return true;
		};
		/** Whether the browser itself found something else under the mouse since it was pressed. */
		let found_new = false;
		const press = () => (
			(down = true),
			(found_new = false),
			mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 })
		);
		const release = () => ((down = false), mouse('mouseReleased', { button: 'left', clickCount: 1 }));
		const held = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
		let modifiers = 0;
		const key = (type, name, again = false) => {
			const [code, number, text = name.length === 1 ? name : undefined] = key_of(name);
			if (held[name]) modifiers = type === 'keyUp' ? modifiers & ~held[name] : modifiers | held[name];
			const writes = type === 'keyDown' && text !== undefined && !(modifiers & 7);
			return send('Input.dispatchKeyEvent', {
				type: writes || type === 'keyUp' ? type : 'rawKeyDown',
				key: name,
				code,
				windowsVirtualKeyCode: number,
				modifiers,
				autoRepeat: again,
				...(writes && { text })
			});
		};
		const press_key = async (all, last = false) => {
			const names = all === '+' ? ['+'] : all.split('+');
			for (const name of names) await key('keyDown', name);
			// The last step can already be wrong before the key comes up.
			if (last) {
				await rest();
				await run('__judge_now()');
			}
			for (const name of names.reverse()) await key('keyUp', name);
		};
		/** What a person does with the keyboard. Gives false if they cannot. */
		const with_keys = async (step, next, last) => {
			if (step.do === 'repeat') return void (await key('keyDown', step.key, true));
			if (step.do === 'let go') return void (await key('keyUp', step.key));
			if (step.do === 'tab' && step.at === undefined) return void (await run('__leave()'));
			if (step.at !== undefined)
				for (let i = 0; !(await run(`__focused(${JSON.stringify(step.at)})`)); i++) {
					if (i > 200) return false;
					await press_key('Tab');
				}
			if (step.do === 'choose') {
				if (step.at !== undefined) await press_key('Alt+ArrowDown');
				await press_key('Home');
				for (let i = await run(`__rank(${step.which})`); i > 0; i--) await press_key('ArrowDown');
				await press_key('Enter');
			}
			if (step.do === 'key')
				await (next?.do === 'let go' || next?.do === 'repeat' ? key('keyDown', step.key) : press_key(step.key, last));
		};
		/** How often each thing is there that goes on by itself. engine/check/04-gone.js tells the same by the same names. */
		const going_on = async () => {
			const all = await run('__going_on()'),
				names = await run('__heard_names()'),
				count = {};
			for (const [i, name] of names.entries()) {
				const { result } = await send('Runtime.evaluate', { expression: `__heard(${i})` }),
					{ listeners } = await send('DOMDebugger.getEventListeners', { objectId: result.objectId });
				all.push(...listeners.map(({ type }) => `a listener for ${type} on ${name}`));
			}
			for (const name of all) count[name] = (count[name] ?? 0) + 1;
			return count;
		};
		let outside = {},
			/** Whether the browser saw something else under the mouse on its own. */
			looked = false;
		/** Does one step, and gives nothing if the browser can. */
		const go = async (step, coming) => {
			if (step.do === 'mount') {
				await run('__outside()');
				outside = await going_on();
			}
			const by_hand = ['move', 'press', 'release', 'click'].includes(step.do);
			// What it finds under a mouse that did not move is its own matter. It depends on where on the element the mouse was.
			const finds = async () => {
				const found = (step.log ?? []).find((x) => x.do === 'finds');
				if (!found) return;
				found_new = true;
				const { same, from, all, looks } = await run(`__finds(${JSON.stringify(found)}, ${at.x}, ${at.y}, ${by_hand})`);
				if (same) return;
				// Then the mouse has to be at another place on it. There may be several, and it may be on the element at only some.
				const next = from?.filter((p) => !tried.some((t) => t.x === p.x && t.y === p.y));
				// If the parent is under the mouse, that looks the same as a browser that does not look.
				if (next?.length && tried.length < (looks ? 8 : 3)) {
					const p = next[Math.floor(next.length / 2)];
					return { same: false, places: { ...places, [moves]: { x: p.x, y: p.y } }, tried: [...tried, p] };
				}
				if (all === undefined || (looks && tried.length > 0)) return { same: false, left: found.was, seen: 'the layout' };
				return {
					same: false,
					seen: `${found.on || 'nothing new'} is not under the mouse`,
					left: found.was,
					skip: JSON.stringify({ name: 'finds', page: found.where, all })
				};
			};
			if (!(step.log ?? []).some((x) => x.do === 'finds') && (await run('__looked()'))) looked = true;
			if (step.at !== undefined || step.end !== undefined || ['key', 'tab', 'choose', 'repeat', 'let go'].includes(step.do))
				await run('__stops()');
			if (by_hand) {
				const wrong = await finds();
				if (wrong) return wrong;
				await run('__forget_hovers()');
			}
			if (step.later) {
				await run(`__passes(${step.later})`);
				await new Promise((done) => setTimeout(done, Math.min(step.later, 5000)));
			}
			await run(`__do(${JSON.stringify(step)})`);
			if (step.loads === 'page') {
				await has_loaded();
				await run('__loads');
			} else if (step.loads) await run(`__hears(${JSON.stringify(step.loads)})`);
			if (step.idle) await run(`__idles(${step.idle === 'late'})`);
			if (step.do === 'screen') {
				Object.assign(screen, step.set);
				await show();
				await run('__shown()');
			}
			const nobody = async (on, at, beside, aside) => ({
				same: false,
				seen: `nobody can click ${on}: it is not there, or something covers it`,
				on,
				skip: JSON.stringify({ name: `${at}${beside ? ' beside' : ''}${aside ? ' aside' : ''}`, ...JSON.parse(step.page) })
			});
			const typed = ['key', 'let go', 'repeat', 'tab', 'choose'].includes(step.do);
			if (
				typed &&
				(await with_keys(
					step,
					coming.find((s) => ['let go', 'repeat', 'key'].includes(s.do)),
					coming.length === 0 && runs === undefined
				)) === false
			)
				return { same: false, seen: `nobody can get to ${step.on} with Tab` };
			const near = step.within ? await run(`__near(${JSON.stringify(step.at)}, ${at.x}, ${at.y})`) : null;
			if (near) {
				at = near;
				await mouse('mouseMoved', down ? { button: 'left', buttons: 1 } : {});
			} else if (!typed && step.at !== undefined && !(await go_to(step.at, step.beside === true, step.aside === true)))
				return nobody(step.on, step.at, step.beside, step.aside);
			if (step.do === 'move') await run('__goes_away()');
			if (step.do === 'press' || step.do === 'click') {
				await run(`__goes_down(${at.x}, ${at.y})`);
				await press();
				await rest();
				// To press can already cover it, for example because the focus goes elsewhere.
				if (step.do === 'click' && step.end === undefined && !(await run(`__still(${at.x}, ${at.y})`)))
					return nobody(`${step.on}, which something covers as soon as the mouse is pressed`, step.at, step.beside, step.aside);
			}
			if (step.end !== undefined && !(await go_to(step.end, false, step.end_aside === true)))
				return nobody(step.until, step.end, false, step.end_aside);
			// What was pressed is somewhere else now, because the page around it changed. The hand goes along.
			if (step.do === 'release' && step.at === undefined && !found_new && (await run(`__went(${at.x}, ${at.y})`)))
				await go_to('pressed', false, false);
			if (step.do === 'release' || step.do === 'click') await release();
			if (!by_hand) {
				const wrong = await finds();
				if (wrong) return wrong;
			}
			// The browser's own clock goes on too, for what only it knows, such as transitions.
			if (step.do === 'timer') await new Promise((done) => setTimeout(done, Math.min(step.wait, 5000)));
			// After five seconds it forgets that somebody did something.
			if (step.do === 'wait') await new Promise((done) => setTimeout(done, Math.min(step.wait, 5500)));
			await run('__moves_again()');
			await run(`__starts(${step.frame === true})`);
			await rest();
			await run('__note_box()');
			if (!down && step.do !== 'move') await picture();
		};
		// Only a property of whole runs is looked at in between.
		const again = verdict.again ?? [],
			runs = again.length > 0 || verdict.stops ? JSON.stringify(verdict.why[0]) : undefined;
		const go_all = async (steps, after) => {
			for (const [i, step] of steps.entries()) {
				if (runs === undefined && i === steps.length - 1 && i > 0) await run('__before()');
				if (runs === undefined && i === steps.length - 1) await run(`__judge_soon(${JSON.stringify(verdict.why)})`);
				const wrong = await go(step, [...steps.slice(i + 1), ...after]);
				if (wrong) return wrong;
				if (runs) await run(`__watch(${runs})`);
			}
		};
		if (verdict.hangs) {
			// A page that never comes to the end of a task answers nothing any more.
			const limit = (ms) => new Promise((done) => setTimeout(done, ms, 'busy')),
				said = await Promise.race([go_all(verdict.steps, []), limit(verdict.steps.length * 1000 + 5000)]),
				busy = said === 'busy' && (await Promise.race([run('1'), limit(2000)])) === 'busy',
				{ product } = await browser.send('Browser.getVersion');
			if (said !== undefined && said !== 'busy') return said;
			return {
				same: busy,
				seen: busy ? 'the page is busy for ever' : 'the page goes on',
				version: product.replace(/^Headless/, '')
			};
		}
		if (verdict.stops) await run('__hold()');
		if (late) await run('__late()');
		let wrong = await go_all(verdict.steps, again);
		if (wrong) return wrong;
		let rounds = 0;
		if (runs) {
			await run(`__round(${runs})`);
			for (let i = 0; i < 3 && !wrong; i++) {
				wrong = await go_all(again, again);
				if (verdict.stops) await run(`__watch(${runs})`);
				if (!wrong && (await run(`__round(${runs})`))) rounds++;
			}
			if (wrong) return wrong;
			if (verdict.stops && (await run('__owed()'))) rounds = 0;
		}
		const { errors, broken } = await run(`__judge(${JSON.stringify(verdict.why)})`);
		broken.push(...(await run('__soon()')).filter((name) => !broken.includes(name)));
		if (await run('__away()')) {
			const leaves = await run('__leaves()');
			for (const [name, n] of Object.entries(await going_on()))
				if (n > (outside[name] ?? 0) && !leaves.includes(name)) broken.push(`left behind: ${name}`);
		}
		if (late && (await run('__forgotten()'))) return { same: false, seen: 'a frame that the steps do not have' };
		const { product } = await browser.send('Browser.getVersion');
		const seen = [...(rounds === 3 ? verdict.why : []), ...broken, ...errors],
			same = verdict.why.every((w) => seen.includes(w));
		// It looked before the next thing was done, or after the last. A person can be faster, but this cannot.
		if (!same && (looked || (await run('__looked()')))) return { same, left: '', seen: 'the layout' };
		return {
			same,
			seen: seen.join(', ') || 'nothing wrong',
			version: product.replace(/^Headless/, '')
		};
	} finally {
		await browser.close();
		server.close();
		server.closeAllConnections();
	}
}
