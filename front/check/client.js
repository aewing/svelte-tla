// What compiled components import as 'svelte/internal/client'. Everything is Svelte's own. What reads values for the markup is
// also noted at the effect that it belongs to, for again.js. Such a note is gone when its effect is.
import * as svelte from 'svelte-tla:client';
import { active_effect, untrack } from 'svelte-tla:runtime';
import { is_reading } from 'svelte-tla:again';
export * from 'svelte-tla:client';

const note = (part) => {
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
const list_of = (v) => (Array.isArray(v) ? [...v] : v);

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
	return svelte.attribute_effect(element, (...values) => keep(part, write(...values)), reads, async, blockers, ...more);
}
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
export const each = (node, how, read, ...more) => svelte.each(node, how, noted(node, '{#each}', read, list_of), ...more);
export const key = (node, read, ...more) => svelte.key(node, noted(node, '{#key}', read), ...more);
export const component = (node, read, ...more) =>
	svelte.component(node, noted(node, 'the component', read, undefined, true), ...more);
export const element = (node, read, ...more) => svelte.element(node, noted(node, '<svelte:element>', read), ...more);
export const snippet = (node, read, ...more) => svelte.snippet(node, noted(node, '{@render}', read, undefined, true), ...more);
export const html = (node, read, ...more) => svelte.html(node, noted(node, '{@html}', read), ...more);
/** For what goes in both directions, what was written last counts too. */
const both_ways =
	(bind) =>
	(input, get, set = get) => {
		const part = note({ node: input, what: 'what is bound', last: undefined, read: get });
		return bind(
			input,
			() => keep(part, get()),
			(v) => {
				const out = set(v);
				part.last = untrack(get);
				return out;
			}
		);
	};
export const bind_value = both_ways(svelte.bind_value);
export const bind_checked = both_ways(svelte.bind_checked);
export const bind_select_value = both_ways(svelte.bind_select_value);
