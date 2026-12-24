// What is left behind by a component that was taken away (DESIGN 10). Everything that was not there before it was mounted, and
// that goes on without it, counts, unless the spec says that it leaves that.

/** What `x` is called. Only what was on the page before the component was mounted is asked for. */
const told_target = (x) => (x === page.window ? 'the window' : x === page.document ? 'the document' : `<${x.$local}>`);
/** Everything on the page that a component does not bring along. */
function outside() {
	const all = [page.window, page.document, root_element(page.document)];
	const head = root_element(page.document).$first;
	if (head !== null && head.$local === 'head') $push(all, head);
	each_element((e) => $push(all, e));
	return all;
}
/** Svelte listens once for all forms that are reset, and never stops. */
const stays_on_purpose = (l) =>
	l.type === 'reset' &&
	$isCallable(l.callback) &&
	ends_with($fileOf(l.callback), 'svelte/src/internal/client/dom/elements/misc.js');
/** How often each thing is there that goes on by itself, under the name that it is told by. */
function going_on(there) {
	const all = { __proto__: null };
	const add = (name) => (all[name] = (all[name] ?? 0) + 1);
	const listeners = (x, name) => {
		const list = x.$listeners;
		if (list !== null && list !== undefined)
			for (let i = 0; i < list.length; i++) if (!stays_on_purpose(list[i])) add(`a listener for ${list[i].type} on ${name}`);
	};
	for (let i = 0; i < there.length; i++) {
		const x = there[i],
			name = told_target(x);
		listeners(x, name);
		if (x === page.window) continue;
		if (x.$observers !== undefined)
			for (let k = 0; k < x.$observers.length; k++)
				if (x.$observers[k].source === undefined) add(`a MutationObserver of ${name}`);
		if (x.$node !== 1 || x.$local === 'head') continue;
		for (let c = x.$first; c !== null; c = c.$after)
			if (c.$node === 1 && !has(there, c)) add(`an element <${c.$local}> in ${name}`);
	}
	for (let i = 0; i < page.queries.length; i++) listeners(page.queries[i], 'a media query');
	for (let i = 0; i < page.size_observers.length; i++) {
		const list = page.size_observers[i].$watched;
		for (let k = 0; k < list.length; k++) if (has(there, list[k].e)) add(`a ResizeObserver of ${told_target(list[k].e)}`);
	}
	for (let i = 0; i < page.view_observers.length; i++) {
		const list = page.view_observers[i].$targets;
		for (let k = 0; k < list.length; k++) if (has(there, list[k].e)) add(`an IntersectionObserver of ${told_target(list[k].e)}`);
	}
	for (let i = 0; i < page.observers_of_time.length; i++) add('a PerformanceObserver');
	for (let i = 0; i < timers.length; i++)
		if (timers[i].every && typeof timers[i].id === 'number') add(`a timer that goes every ${timers[i].every} ms`);
	return all;
}
/** Notes what goes on before the component is there. */
function note_outside() {
	const there = outside();
	search.outside = { __proto__: null, there, before: going_on(there) };
}
/** What goes on although nothing of the component is there any more, neither on the page nor in a job. */
function left_behind() {
	const left = [];
	if (!search.away || $jobs() > 0) return left;
	const now = going_on(search.outside.there);
	for (const name in now)
		if (now[name] > (search.outside.before[name] ?? 0) && !has(search.leaves, name)) $push(left, `left behind: ${name}`);
	return left;
}
