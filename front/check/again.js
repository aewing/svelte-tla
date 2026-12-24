// Whether the page shows what the component would show if it was rendered again from the same variables (DESIGN 10). The engine
// asks this on a copy of a state, and the replay at the end, because nothing can go on after it. It knows how Svelte works
// inside, so front/component.mjs only takes versions of Svelte that this was tested with.
import { active_effect, update_effect } from 'svelte-tla:runtime';
import { flushSync } from 'svelte-tla:batch';
import * as flags from 'svelte-tla:constants';

/** What the effects have in them that write the page. To run one of them again with the same values changes nothing. */
const writes_page = [
	'fn(...values.map(get))',
	'fn((fn, key = 0) => {',
	'var first_run = ++runs === 1;',
	'var key = get_key();',
	'var component = get_component() ?? null;',
	'const snippet = get_snippet() ?? null;',
	'const next_tag = get_tag() || null;',
	'if (value === (value = get_value() ??'
];
const parts = flags.ROOT_EFFECT | flags.BRANCH_EFFECT;
let root = null,
	reads = {},
	written = [];

/** The component, which notes where its effects are. */
export const noted = (component) =>
	function (anchor, props) {
		root = active_effect;
		const tell = globalThis.__svelte_tla_reads;
		globalThis.__svelte_tla_reads = (all) => {
			reads = all;
			tell?.(all);
		};
		const made = component(anchor, props);
		globalThis.__svelte_tla_reads = tell;
		// Svelte writes these only now.
		written = (globalThis.__svelte_tla_plain ?? []).map((name) => ({ name, value: reads[name]?.() }));
		return made;
	};

/** Takes the component away. Its effects are not kept after that. */
export const taken = (unmount) => (app, options) => {
	root = null;
	written = [];
	return unmount(app, options);
};

const attributes = (e) => {
	const all = [...e.attributes].map((a) => ` ${a.name}="${a.value}"`);
	if (/^(input|textarea|select)$/.test(e.localName)) all.push(` with the value "${e.value}"`);
	if (e.checked === true) all.push(', checked');
	return all.join('');
};
/** Everything that is on the page: { of, shows }, where `of` is the element. */
function shown() {
	const all = [{ of: 'the title', shows: `"${document.title}" as the title` }];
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

/** Gives what is out of date, or nothing. `allowed` are the elements that may be. */
export function out_of_date(allowed) {
	if (root === null) return undefined;
	for (const { name, value } of written) {
		const now = reads[name]?.();
		// An element that `bind:this` gives is mostly not shown at all.
		if (Object.is(now, value) || now?.nodeType || value?.nodeType || allowed.includes(name)) continue;
		return `the page is out of date: ${name} changed, and Svelte does not watch it`;
	}
	flushSync();
	const writes = [],
		seen = new Set();
	/** What an effect reads is computed again too. */
	const forget = (deps) => {
		for (const d of deps ?? [])
			if ((d.f & flags.DERIVED) !== 0 && !seen.has(d)) {
				seen.add(d);
				forget(d.deps);
				d.f = (d.f & ~flags.MAYBE_DIRTY) | flags.DIRTY;
			}
	};
	const visit = (effect) => {
		for (let e = effect.first; e !== null; e = e.next) {
			if ((e.f & flags.DESTROYED) !== 0) continue;
			if ((e.f & parts) === 0 && e.fn !== null) {
				const text = String(e.fn);
				if (writes_page.some((x) => text.includes(x))) writes.push(e);
				else {
					// What the program does besides is not done again.
					e.fn = () => {};
					e.teardown = null;
				}
			}
			visit(e);
		}
	};
	visit(root);
	const before = shown();
	for (const e of writes) forget(e.deps);
	try {
		flushSync(() => writes.forEach(update_effect));
	} catch (e) {
		return `the page is out of date: it cannot be rendered again, because of ${e}`;
	}
	const after = shown(),
		differs = (a, b) => a?.shows !== b?.shows && !allowed.includes((a ?? b).of);
	const at = [...before.keys(), ...after.keys()].find((i) => differs(before[i], after[i]));
	if (at !== undefined) {
		const [a, b] = [before[at], after[at]];
		const say = (x) => (x === undefined ? 'nothing more' : short(x.shows));
		return `the page is out of date: it shows ${say(a)}, and rendered again ${say(b)}`;
	}
	return undefined;
}
