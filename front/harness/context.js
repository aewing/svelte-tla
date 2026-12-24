// The parts of node:async_hooks that Svelte uses. The engine carries one value along with everything that a program starts.
const { context, set_context } = globalThis.__host;

export class AsyncLocalStorage {
	getStore() {
		return context()?.get(this);
	}
	run(store, f, ...args) {
		const before = context();
		set_context(new Map(before).set(this, store));
		try {
			return f(...args);
		} finally {
			set_context(before);
		}
	}
	exit(f, ...args) {
		return this.run(undefined, f, ...args);
	}
	enterWith(store) {
		set_context(new Map(context()).set(this, store));
	}
}
