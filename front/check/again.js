// Whether the page still shows what follows from the values that it was made of (DESIGN 10). Everything that the markup reads is
// read once more and compared with what it was when Svelte read it last. Nothing is rendered again for that, except that
// template effects, which only write texts and attributes, run once more. The engine asks this on a copy of a state, and the
// replay at the end. It knows how Svelte works inside, so front/component.mjs only takes versions that this was tested with.
import { untrack } from 'svelte-tla:runtime';
import { flushSync } from 'svelte-tla:batch';
import * as flags from 'svelte-tla:constants';

let root = null,
	/** Whether something was read that says something else each time, or that is not watched on purpose. Nothing follows from that. */
	unsure = false,
	reading = false;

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

/** Whether two values have the same in them. What a derived makes each time, such as an object or a function, is another one. */
function same(a, b, pairs = []) {
	if (Object.is(a, b)) return true;
	if (typeof a === 'function' && typeof b === 'function') return true;
	if (Object(a) !== a || Object(b) !== b || typeof a === 'function' || typeof b === 'function') return false;
	if (a.nodeType !== undefined || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
	if (pairs.some(([x, y]) => x === a && y === b)) return true;
	pairs = [...pairs, [a, b]];
	const lists = (x, y) => x.length === y.length && x.every((v, i) => same(v, y[i], pairs));
	if (Array.isArray(a)) return lists([...a], [...b]);
	if (a instanceof Map) return lists([...a].flat(), [...b].flat());
	if (a instanceof Set) return lists([...a], [...b]);
	if (a instanceof Date) return Object.is(a.getTime(), b.getTime());
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && same(a[key], b[key], pairs));
}
/** What a function gives now: { value } or { error }, or nothing if that is not sure. */
function now(read) {
	const once = () => {
		try {
			return { value: untrack(read) };
		} catch (error) {
			return { error };
		}
	};
	unsure = false;
	reading = true;
	const a = once(),
		b = once();
	reading = false;
	return unsure || 'error' in a !== 'error' in b || !same(a.value, b.value) ? undefined : a;
}

/** What tells the time or gives something random. */
function watch_the_clock() {
	const { Date: OfPage, Math: math, performance: clock } = globalThis,
		{ random } = math;
	const tick = clock?.now;
	globalThis.Date = new Proxy(OfPage, {
		get: (_, key) => {
			if (key === 'now') not_sure();
			return OfPage[key];
		},
		construct: (_, given, as) => {
			if (given.length === 0) not_sure();
			return Reflect.construct(OfPage, given, as);
		},
		apply: () => {
			not_sure();
			return OfPage();
		}
	});
	math.random = () => {
		not_sure();
		return random();
	};
	if (tick)
		clock.now = () => {
			not_sure();
			return tick.call(clock);
		};
	return () => {
		globalThis.Date = OfPage;
		math.random = random;
		if (tick) delete clock.now;
	};
}

const attributes = (e) => {
	const all = [...e.attributes].map((a) => ` ${a.name}="${a.value}"`);
	if (/^(input|textarea|select)$/.test(e.localName)) all.push(` with the value "${e.value}"`);
	if (e.checked === true) all.push(', checked');
	return all.join('');
};
/** Everything that is on the page: { of, shows }, where `of` is the element. */
function shown() {
	const all = [{ of: '<title>', shows: `"${document.title}" in <title>` }];
	const visit = (n) => {
		if (n.nodeType === 3) {
			const of = `<${n.parentNode.localName ?? 'shadow'}>`;
			if (n.data.trim() !== '') all.push({ of, shows: `"${n.data.trim()}" in ${of}` });
		}
		if (n.nodeType === 1) {
			const of = `<${n.localName}>`;
			all.push({ of, shows: `${of}${attributes(n)}` });
			if (n.shadowRoot) n.shadowRoot.childNodes.forEach(visit);
		}
		n.childNodes.forEach(visit);
	};
	visit(document.body);
	return all;
}
const short = (s) => (s.length > 80 ? `${s.slice(0, 79)}…` : s);
const simple = (v) => Object(v) !== v;
const told = (v) => (typeof v === 'string' ? short(JSON.stringify(v)) : Object(v) === v ? 'something else' : String(v));

/** Gives all that is out of date. `allowed` are the elements that may be, or '$derived'. */
export function out_of_date(allowed) {
	if (root === null) return [];
	flushSync();
	const go_back = watch_the_clock();
	try {
		return find_old(allowed);
	} finally {
		go_back();
	}
}
function find_old(allowed) {
	const parts = [],
		seen = new Set(),
		old = [];
	const say = (what) => old.push(`the page is out of date: ${what}`);
	const changed = (what, was, read, exact = false) => {
		const is = now(read);
		if (is === undefined) return;
		// Which component or snippet it is, and not whether both are one.
		if (exact && 'value' in is)
			return is.value === was || is.value !== untrack(read) ? undefined : say(`${what} is another one now than when it was read`);
		if (what.startsWith('{#if}') && 'value' in is)
			return same(was, is.value) ? undefined : say(`${what} would show something else now`);
		if ('error' in is) say(`${what} cannot be read any more: ${is.error}`);
		else if (!same(was, is.value))
			say(
				simple(was) || simple(is.value)
					? `${what} was ${told(was)} when it was read, and is ${told(is.value)}`
					: `${what} has something else in it now than when it was read`
			);
	};
	const deriveds = (deps) => {
		for (const d of deps ?? []) {
			if ((d.f & flags.DERIVED) === 0 || (d.f & (flags.ASYNC | flags.DESTROYED | flags.INERT | flags.DIRTY)) !== 0 || seen.has(d))
				continue;
			seen.add(d);
			deriveds(d.deps);
			// What the markup itself computes is looked at where it is written.
			if (d.fn.of_markup !== true && !allowed.includes('$derived')) changed('a $derived', d.v, d.fn);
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
	for (const p of parts)
		if (p.read && !allowed.includes(place(p.node))) changed(`${p.what} in ${place(p.node)}`, p.last, p.read, p.exact);
	// A template effect writes only what it reads, so to run it once more shows whether that changed.
	const write = () => {
		for (const p of parts)
			if (p.write) {
				const values = p.reads.map((read, i) => {
					const is = now(read);
					return is === undefined || 'error' in is || same(is.value, p.last[i]) ? p.last[i] : is.value;
				});
				unsure = false;
				reading = true;
				p.write(...values);
				reading = false;
				if (unsure) doubt = true;
			}
		return shown();
	};
	const before = shown();
	let doubt = false,
		after,
		again;
	try {
		after = untrack(write);
		again = untrack(write);
	} catch (error) {
		reading = false;
		if (!unsure) say(`it cannot be written any more: ${error}`);
	}
	if (doubt || unsure || after === undefined || again === undefined) return old;
	const differs = (a, b) => a?.shows !== b?.shows && !allowed.includes((a ?? b).of);
	const first = (a, b) => [...a.keys(), ...b.keys()].find((i) => differs(a[i], b[i]));
	// What is another one each time says nothing.
	if (first(after, again) !== undefined) return old;
	const at = first(before, after);
	for (const i of before.length === after.length ? before.keys() : at === undefined ? [] : [at])
		if (differs(before[i], after[i]))
			say(`it shows ${short(before[i]?.shows ?? 'nothing more')}, and now that would be ${short(after[i]?.shows ?? 'nothing')}`);
	return old;
}
