// Whether the page still shows what follows from the values that it was made of (DESIGN 10). Everything that the markup reads is
// read once more and compared with what it was when Svelte read it last. Each `$derived` is computed again before that, but it
// only counts if the markup comes to something else. Nothing is rendered again, except that template effects, which only write
// texts and attributes, run once more. The engine asks this on a copy of a state, and the
// replay at the end. It knows how Svelte works inside, so front/component.mjs only takes versions that this was tested with.
import { untrack } from 'svelte-tla:runtime';
import { flushSync } from 'svelte-tla:batch';
import * as flags from 'svelte-tla:constants';
import { component_context, set_component_context } from 'svelte-tla:context';

/** What a part read last, if that is not known. */
export const UNKNOWN = Symbol('unknown');

let root = null,
	/** Whether something was read that says something else each time, or that is not watched on purpose. Nothing follows from that. */
	unsure = false,
	reading = false,
	/** How often the time or a random number was asked for, if somebody counts that. */
	outside = () => 0;

/** The component, which notes where its effects are. */
export const noted = (component, effect) =>
	function (anchor, props) {
		root = effect();
		return component(anchor, props);
	};
/** Takes the component away. Its effects are not kept after that. */
export const taken = (unmount) => (app, options) => {
	root = null;
	return unmount(app, options);
};
/** For whoever gives a value of that kind. Says whether it is only read once more. */
export function not_sure() {
	if (reading) unsure = true;
	return reading;
}

export const is_reading = () => reading;

/** Object(x) would do as well, but says that all of a number matters, and one that only goes up has no last state then. */
const is_object = (x) => (typeof x === 'object' && x !== null) || typeof x === 'function';

/**
 * Whether two values have the same in them. What a derived makes each time, such as an object or a function, is another one.
 * What is behind a getter is not looked at.
 */
function same(a, b, pairs = []) {
	if (Object.is(a, b)) return true;
	if (typeof a === 'function' && typeof b === 'function') return true;
	if (!is_object(a) || !is_object(b) || typeof a === 'function' || typeof b === 'function') return false;
	if (pairs.some(([x, y]) => x === a && y === b)) return true;
	if (pairs.length > DEEPEST) throw new Error('too deep');
	pairs = [...pairs, [a, b]];
	const lists = (x, y) => x.length === y.length && x.every((v, i) => same(v, y[i], pairs));
	for (const kind of [Map, Set]) if (a instanceof kind && b instanceof kind) return lists([...a].flat(), [...b].flat());
	if (a instanceof Date && b instanceof Date) return Object.is(a.getTime(), b.getTime());
	if (a instanceof Node || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every((key) => {
		const x = Object.getOwnPropertyDescriptor(a, key),
			y = Object.getOwnPropertyDescriptor(b, key);
		return x && y && 'value' in x === 'value' in y && (!('value' in x) || same(x.value, y.value, pairs));
	});
}
/** What is as deep as this is not compared. */
const DEEPEST = 100;
/** The same once more, for when the program changes what is in it. If a value resists that, nothing is known of it. */
export function copy_of(v) {
	try {
		return copy(v, new Map(), 0);
	} catch {
		return UNKNOWN;
	}
}
function copy(v, copies, deep) {
	if (!is_object(v) || typeof v === 'function' || v instanceof Node) return v;
	if (copies.has(v)) return copies.get(v);
	if (deep > DEEPEST) throw new Error('too deep');
	const kept = (o) => (copies.set(v, o), o),
		inner = (x) => copy(x, copies, deep + 1);
	if (v instanceof Date) return kept(new Date(v.getTime()));
	if (v instanceof Map) {
		const o = kept(new Map());
		for (const [key, x] of [...v]) o.set(inner(key), inner(x));
		return o;
	}
	if (v instanceof Set) {
		const o = kept(new Set());
		for (const x of [...v]) o.add(inner(x));
		return o;
	}
	const o = kept(Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v)));
	for (const key of Object.keys(v)) {
		const x = Object.getOwnPropertyDescriptor(v, key);
		if (x) Object.defineProperty(o, key, 'value' in x ? { ...x, value: inner(x.value), configurable: true } : x);
	}
	return o;
}
/** What {#each} got when Svelte read it last. */
export class Items {
	constructor(list) {
		this.list = [...list];
		this.copies = this.list.map((x) => copy_of(x));
	}
	/**
	 * If an item is like the one that would be there now, the block shows what is in it, and that is looked at by itself. The
	 * program can have changed one that the markup made. Then the new one has to be like it was before.
	 */
	is_like(now) {
		return this.list.length === now.length && this.list.every((x, i) => alike(x, now[i]) || alike(this.copies[i], now[i]));
	}
}
/** Whether two values have the same in them, or whether at least nobody can tell. */
function alike(a, b) {
	try {
		return a === UNKNOWN || same(a, b);
	} catch {
		return true;
	}
}
/** An iterator can only be read once, so the next one who reads needs another one. */
function is_iterator(v) {
	try {
		return is_object(v) && typeof v[Symbol.iterator] === 'function' && typeof v.next === 'function';
	} catch {
		return false;
	}
}
/** The deriveds that gave an iterator. Whoever reads one uses it up. */
const iterators = new Set();
function renew() {
	const around = component_context;
	for (const d of iterators)
		try {
			set_component_context(d.ctx);
			d.v = untrack(d.fn);
		} catch {
			// Then the one before is used up, and whoever reads it is told so.
			unsure = true;
		} finally {
			set_component_context(around);
		}
}
/** What a function of a component gives now: { value }, or nothing if it fails or if that is not sure. */
function now(read, context) {
	const before = outside(),
		around = component_context;
	unsure = false;
	reading = true;
	set_component_context(context);
	try {
		renew();
		const a = untrack(read);
		renew();
		const b = untrack(read);
		return unsure || outside() !== before || !same(a, b) ? undefined : { value: a, exact: Object.is(a, b) };
	} catch {
		return undefined;
	} finally {
		set_component_context(around);
		reading = false;
	}
}

const attributes = (e) => {
	const all = [...e.attributes].map((a) => ` ${a.name}="${a.value}"`);
	if (/^(input|textarea|select)$/.test(e.localName)) all.push(` with the value "${e.value}"`);
	if (e.checked === true) all.push(', checked');
	return all.join('');
};
/** Everything that is on the page: { of, shows }, where `of` is the element. */
function shown() {
	const all = [{ node: document.querySelector('title') ?? document, of: '<title>', shows: `"${document.title}" in <title>` }];
	const visit = (n) => {
		if (n.nodeType === 3) {
			const of = `<${n.parentNode.localName ?? 'shadow'}>`;
			// One without a text has its place in the list, too, or the ones after it are compared with something else.
			const text = n.data.trim();
			all.push({ node: n, of, shows: text === '' ? `nothing in ${of}` : `"${text}" in ${of}` });
		}
		if (n.nodeType === 1) {
			const of = `<${n.localName}>`;
			all.push({ node: n, field: 'value' in n, of, shows: `${of}${attributes(n)}` });
			if (n.shadowRoot) n.shadowRoot.childNodes.forEach(visit);
		}
		n.childNodes.forEach(visit);
	};
	visit(document.body);
	return all;
}
const short = (s) => (s.length > 80 ? `${s.slice(0, 79)}…` : s);
/** Whether a part of the markup shows the same with both. */
function shows_same(a, b) {
	if (a instanceof Items && Array.isArray(b)) return a.is_like(b);
	return simple(a) || simple(b) ? Object.is(a, b) : alike(a, b);
}
const simple = (v) => !is_object(v);
const told = (v) => (typeof v === 'string' ? short(JSON.stringify(v)) : is_object(v) ? 'something else' : String(v));

/** Gives all that is out of date. `counts` tells how often the time or a random number was asked for. `allowed` are the elements that may be, or '$derived'. */
export function out_of_date(allowed, counts) {
	if (root === null) return [];
	if (counts) outside = counts;
	flushSync();
	const sources = sources_of(root),
		before = [...sources].map((x) => x.wv),
		old = find_old(allowed);
	iterators.clear();
	// To read must change nothing. Where a function of the component does change the state, this has now happened once too often.
	if ([...sources].every((x, i) => x.wv === before[i])) return old;
	return Object.assign([], { gave_up: true });
}
/** All that Svelte watches for the page. What a derived makes for itself is not in it. */
function sources_of(effect, all = new Set(), seen = new Set()) {
	const add = (deps) => {
		for (const x of deps ?? []) {
			if (seen.has(x)) continue;
			seen.add(x);
			if ((x.f & flags.DERIVED) === 0) all.add(x);
			else add(x.deps);
		}
	};
	add(effect.deps);
	for (let e = effect.first; e !== null; e = e.next) sources_of(e, all, seen);
	return all;
}
function find_old(allowed) {
	const parts = [],
		seen = new Set(),
		old = [];
	const say = (what) => old.push(`the page is out of date: ${what}`);
	const changed = (what, { last: was, read, exact, context, node }) => {
		if (was === UNKNOWN) return;
		const is = now(read, context);
		if (is === undefined) return;
		if (exact) {
			// Which component, snippet or promise it is, and not whether both look the same.
			if (is.exact && !Object.is(is.value, was)) say(`${what} is another one now than when it was read`);
		} else if (node === undefined || !shows_same(was, is.value))
			say(
				simple(was) && simple(is.value) && !what.startsWith('{#if}')
					? `${what} was ${told(was)} when it was read, and is ${told(is.value)}`
					: `${what} would show something else now`
			);
	};
	const deriveds = (deps) => {
		for (const d of deps ?? []) {
			// The program can assign one. Then it is what was assigned.
			const other = flags.ASYNC | flags.DESTROYED | flags.INERT | flags.DIRTY | flags.ASSIGNED;
			if ((d.f & flags.DERIVED) === 0 || (d.f & other) !== 0 || seen.has(d)) continue;
			seen.add(d);
			deriveds(d.deps);
			// What the markup itself computes is looked at where it is written.
			if (d.fn.of_markup === true || allowed.includes('$derived')) continue;
			const is = now(d.fn, d.ctx);
			if (is === undefined) continue;
			// The program may have changed what is in it. That is not lost, unless there is something else to compute. Svelte has
			// some of its own, for props. What such a one makes anew each time is what the component falls back to.
			const kept = 'first' in d.fn ? alike(d.fn.first, is.value) : !is.exact || alike(d.v, is.value);
			if (is_iterator(is.value)) iterators.add(d);
			if (is_iterator(is.value) || !kept) d.v = is.value;
		}
	};
	const visit = (effect) => {
		parts.push(...(effect.svelte_tla ?? []));
		for (let e = effect.first; e !== null; e = e.next) {
			// What is on its way out stays as it was.
			if ((e.f & (flags.DESTROYED | flags.INERT)) !== 0) continue;
			// An effect of the program is no part of the page.
			if ((e.f & flags.EFFECT) === 0 && e.svelte_tla_own !== true) deriveds(e.deps);
			visit(e);
		}
	};
	visit(root);
	const place = (node) => `<${(node.nodeType === 1 ? node : node.parentNode)?.localName ?? 'shadow'}>`;
	for (const p of parts) if (p.read && !allowed.includes(place(p.node))) changed(`${p.what} in ${place(p.node)}`, p);
	// A template effect writes only what it reads, so to run it once more shows whether that changed.
	const written = new MutationObserver(() => {}),
		unclear = new Set();
	written.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
	const write = () => {
		for (const p of parts) {
			if (!p.write) continue;
			const values = p.reads.map((read, i) => {
				const is = now(read, p.context);
				return is === undefined || alike(is.value, p.last[i]) ? p.last[i] : is.value;
			});
			const count = outside();
			written.takeRecords();
			unsure = false;
			reading = true;
			try {
				renew();
				p.write(...values);
			} catch {
				unsure = true;
			}
			reading = false;
			if (!unsure && outside() === count) continue;
			// What it wrote says nothing. No record tells which field got another value, so none of them does.
			unclear.add('fields');
			for (const { target } of written.takeRecords()) unclear.add(target);
		}
		return shown();
	};
	const before = shown(),
		after = untrack(write),
		again = untrack(write);
	written.disconnect();
	const known = ({ node, field }) => !(unclear.has(node) || unclear.has(node.parentNode) || (field && unclear.has('fields')));
	const differs = (a, b) => a?.shows !== b?.shows && !allowed.includes((a ?? b).of) && known(a ?? b);
	const all = [...(before.length > after.length ? before : after).keys()],
		some = before.length === after.length ? all : [all.find((i) => differs(before[i], after[i])) ?? -1];
	for (const i of some)
		// What is another one each time says nothing.
		if (i >= 0 && differs(before[i], after[i]) && !differs(after[i], again[i]))
			say(`it shows ${short(before[i]?.shows ?? 'nothing more')}, and now that would be ${short(after[i]?.shows ?? 'nothing')}`);
	return old;
}
