// The parts of Node's `process` that Svelte's tests use. Errors that nobody caught go to those who listen for them here.
const listeners = new Map(),
	of = (name) => listeners.get(name) ?? listeners.set(name, []).get(name);

export const process = (globalThis.process = {
	env: {},
	version: 'v24.24.0',
	versions: { node: '24.24.0' },
	platform: 'linux',
	argv: [],
	pid: 1,
	cwd: () => '/',
	nextTick: (f, ...args) => queueMicrotask(() => f(...args)),
	on(name, f) {
		of(name).push(f);
		return process;
	},
	addListener: (name, f) => process.on(name, f),
	prependListener(name, f) {
		of(name).unshift(f);
		return process;
	},
	once(name, f) {
		return process.on(name, function once(...args) {
			process.off(name, once);
			f(...args);
		});
	},
	off(name, f) {
		const at = of(name).lastIndexOf(f);
		if (at >= 0) of(name).splice(at, 1);
		return process;
	},
	removeListener: (name, f) => process.off(name, f),
	removeAllListeners(name) {
		listeners.delete(name);
		return process;
	},
	rawListeners: (name) => [...of(name)],
	listeners: (name) => [...of(name)],
	emit(name, ...args) {
		const list = [...of(name)];
		for (const f of list) f.apply(process, args);
		return list.length > 0;
	}
});
globalThis.__host.on_rejection((promise, reason) => {
	process.emit('unhandledRejection', reason, promise);
});
globalThis.__host.on_error((error) => {
	process.emit('uncaughtException', error, 'uncaughtException');
});
