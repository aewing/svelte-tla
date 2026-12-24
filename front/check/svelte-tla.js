// What a spec imports from 'svelte-tla'.

const declares = (how, values) => ({ declares: how, values });
/** A component, and what is declared about it. */
export const spec = (component, parts) => ({ component, parts });
/** A prop that is one of these at first, and that the parent may change to any other of them at any time. */
export const any = (...values) => declares('any', values);
/** A prop that is one of these, and stays that. */
export const oneOf = (...values) => declares('oneOf', values);
/** A function that gives one of these at once. */
export const returns = (...values) => declares('returns', values);
/**
 * A function that gives a promise, which is kept or broken with one of these now, later or never: { ok: [values],
 * error: [values] }. With `throws: [values]` it may also throw one of those instead.
 */
export const settles = (answers) => declares('settles', answers);
