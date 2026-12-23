// The parts of node:timers/promises that Svelte's tests use.
export const setImmediate = (value) => new Promise((done) => globalThis.setTimeout(done, 0, value));
export const setTimeout = (wait, value) => new Promise((done) => globalThis.setTimeout(done, wait, value));
