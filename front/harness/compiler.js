// Svelte's compiler. The front end runs it, in V8.
const { ask } = globalThis.__host;
const plain = (value) => {
	if (typeof value === 'function') return { $function: String(value) };
	if (Array.isArray(value)) return value.map(plain);
	if (!value || typeof value !== 'object') return value;
	return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
};
const run = (kind) => (source, options = {}) => ask('compile', kind, source, plain(options));

export const VERSION = ask('version');
export const compile = run('compile');
export const compileModule = run('compileModule');
export const preprocess = () => { throw new Error('no test that runs components preprocesses them'); };
