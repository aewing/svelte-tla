// What compiled components import as 'svelte/internal/client'. Everything is Svelte's own. What reads values for the markup is
// also noted at the effect that it belongs to, for again.js. Such a note is gone when its effect is.
import * as svelte from 'svelte-tla:client';
import { active_effect, untrack } from 'svelte-tla:runtime';
import { component_context } from 'svelte-tla:context';
import { STATE_SYMBOL } from 'svelte-tla:constants';
import { copy_of, is_reading, Items, not_sure, UNKNOWN } from 'svelte-tla:again';
export * from 'svelte-tla:client';

const note = (part) => {
	part.context = component_context;
	if (active_effect !== null) (active_effect.svelte_tla ??= []).push(part);
	return part;
};
/** What Svelte reads is kept, but not what again.js does. */
const keep = (part, v) => {
	if (!is_reading()) part.last = v;
	return v;
};
/** Notes what a function gives each time that Svelte calls it. */
const noted = (node, what, read, copy = (v) => v, exact = false) => {
	const part = note({ node, what, exact, last: undefined, read: () => copy(read()) });
	return () => {
		const v = read();
		if (!is_reading()) part.last = untrack(() => copy(v));
		return v;
	};
};
/** The items of a list, unless Svelte watches the list itself. */
const items_of = (v) => (Array.isArray(v) && !(STATE_SYMBOL in v) ? [...v] : v);
/** The same for {#each}, with what was in them, because the program can change those that the markup made. */
const list_of = (v) => (is_reading() || STATE_SYMBOL in v ? items_of(v) : new Items(v));
/** What Svelte makes of anything that a list can be. An iterator can only be read once. */
const used = new WeakSet();
function as_list(v) {
	if (Array.isArray(v)) return v;
	if (Object(v) === v) {
		if (used.has(v) && v[Symbol.iterator]?.() === v) not_sure();
		used.add(v);
	}
	return v == null ? [] : Array.from(v);
}

function writes(effect) {
	return (write, reads = [], ...more) => {
		if ((more[0] ?? []).length > 0 || (more[1] ?? []).length > 0) return effect(write, reads, ...more);
		const { last } = note({ write, reads, last: [] });
		return effect(
			write,
			reads.map((read, i) => {
				const noted_read = () => {
					const v = read();
					if (!is_reading()) last[i] = v;
					return v;
				};
				noted_read.of_markup = true;
				return noted_read;
			}),
			...more
		);
	};
}
export const template_effect = writes(svelte.template_effect);
export const deferred_template_effect = writes(svelte.deferred_template_effect);

export function attribute_effect(element, write, reads = [], async = [], blockers = [], ...more) {
	if (async.length > 0 || blockers.length > 0) return svelte.attribute_effect(element, write, reads, async, blockers, ...more);
	const part = note({ node: element, what: 'an attribute', last: undefined, read: () => write(...reads.map((read) => read())) });
	const kept = (...values) => {
		const v = write(...values);
		// Svelte writes into what it gets.
		keep(part, { ...v });
		return v;
	};
	return svelte.attribute_effect(element, kept, reads, async, blockers, ...more);
}
/** Notes what a derived gave when it was computed. */
const derives = (derive) => (f) => {
	const compute = () => {
		const v = f();
		if (!is_reading()) compute.first = untrack(() => copy_of(v));
		return v;
	};
	return derive(compute);
};
export const derived = derives(svelte.derived);
export const derived_safe_equal = derives(svelte.derived_safe_equal);
/** An effect of the program is no part of the page. */
export const user_pre_effect = (f) => {
	const effect = svelte.user_pre_effect(f);
	if (effect) effect.svelte_tla_own = true;
	return effect;
};
function if_block(node, choose, ...more) {
	const part = note({ node, what: '{#if}', last: null });
	part.read = () => {
		let which = null;
		choose((_, key = 0) => (which = key));
		return which;
	};
	return svelte.if(
		node,
		(render) => {
			part.last = null;
			choose((show, key = 0) => {
				part.last = key;
				render(show, key);
			});
		},
		...more
	);
}
export { if_block as if };
export const each = (node, how, read, ...more) =>
	svelte.each(
		node,
		how,
		noted(node, '{#each}', () => as_list(read()), list_of),
		...more
	);
export const key = (node, read, ...more) => svelte.key(node, noted(node, '{#key}', read), ...more);
export const component = (node, read, ...more) =>
	svelte.component(node, noted(node, 'the component', read, undefined, true), ...more);
export const element = (node, read, ...more) => svelte.element(node, noted(node, '<svelte:element>', read), ...more);
export const snippet = (node, read, ...more) => svelte.snippet(node, noted(node, '{@render}', read, undefined, true), ...more);
export const html = (node, read, ...more) => svelte.html(node, noted(node, '{@html}', read), ...more);
const await_block = (node, read, ...more) => svelte.await(node, noted(node, '{#await}', read, undefined, true), ...more);
export { await_block as await };
/** For what goes in both directions. What is there after somebody typed is only known when Svelte reads it again. */
function both_ways(node, get, set = get) {
	const part = note({ node, what: 'what is bound', last: UNKNOWN, read: () => items_of(get()) });
	return [
		() => {
			const v = get();
			if (!is_reading()) part.last = untrack(() => items_of(v));
			return v;
		},
		(v) => {
			part.last = UNKNOWN;
			return set(v);
		}
	];
}
export const bind_value = (input, ...both) => svelte.bind_value(input, ...both_ways(input, ...both));
export const bind_checked = (input, ...both) => svelte.bind_checked(input, ...both_ways(input, ...both));
export const bind_select_value = (select, ...both) => svelte.bind_select_value(select, ...both_ways(select, ...both));
export const bind_group = (inputs, index, input, ...both) =>
	svelte.bind_group(inputs, index, input, ...both_ways(input, ...both));
export const bind_content_editable = (name, element, ...both) =>
	svelte.bind_content_editable(name, element, ...both_ways(element, ...both));
export function bind_property(name, event, element, set, get) {
	if (!get) return svelte.bind_property(name, event, element, set, get);
	const [read, write] = both_ways(element, get, set);
	return svelte.bind_property(name, event, element, write, read);
}
/** Whoever reads something once more does not track it. */
export const effect_tracking = () => (not_sure(), svelte.effect_tracking());
