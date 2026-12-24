// What a spec imports from 'svelte-tla'.

/** A component, and what is declared about it. */
export const spec = (component, parts) => ({ component, parts });
/** A function that answers later with one of these: { ok: [values], error: [values] }. */
export const settles = (answers) => ({ settles: answers });
