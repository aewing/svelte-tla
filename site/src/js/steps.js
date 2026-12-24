/** The steps that lead to a state, as a check prints them: each step, and then what happened in the same task. */
export function path_to({ parent, by, told }, state) {
	const steps = [];
	for (let i = state; i; i = parent[i]) steps.unshift(told[by[i]]);
	const list = [];
	for (const [first, ...rest] of steps)
		// The search can stop in the middle of a task and go on from there. That is no step of its own.
		if (first !== null || !list.length) list.push([first, ...rest]);
		else list.at(-1).push(...rest);
	// Everything begins with mounting. It is only told if something happened during it.
	return list.filter(([first, ...rest]) => first !== 'the component is mounted' || rest.length);
}
