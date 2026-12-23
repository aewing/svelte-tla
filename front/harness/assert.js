// The part of node:assert that Svelte's samples use. The counter of checks does not see it.
export const ok = (value, message = 'The expression evaluated to a falsy value') => {
	if (!value) throw message instanceof Error ? message : Object.assign(new Error(message), { name: 'AssertionError' });
};
export default ok;
