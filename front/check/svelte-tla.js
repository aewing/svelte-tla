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

const temporal = (name, ...of) => ({ temporal: name, of });
/** This holds in every state, or `eventually(…)` holds again and again. */
export const always = (what) => temporal('always', what);
/** This holds at some time in every run, or from some time on if it is `always(…)`. */
export const eventually = (what) => temporal('eventually', what);
/** Whenever the first holds, the second holds then or at some time after that. */
export const leadsTo = (first, then) => temporal('leadsTo', first, then);
/**
 * No call of these props stays open for ever, each call by itself. For 'timers': a timer runs at some time if there is one from
 * some time on.
 */
export const weak = (...names) => ({ fairness: 'weak', names });
/** As `weak`, and a timer also runs at some time if there is only one again and again. */
export const strong = (...names) => ({ fairness: 'strong', names });
