// Svelte's tests ask Node for a garbage collection in this way: v8.setFlagsFromString('--expose_gc') and vm.runInNewContext('gc').
export const setFlagsFromString = () => {};
export function runInNewContext(code) {
	if (code !== 'gc') throw new Error(`cannot run this: ${code}`);
	return globalThis.__host.collect;
}
