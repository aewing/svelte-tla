// Reference engine: runs test262 on the V8 inside Node. It shows that the gate itself is right, because a real engine
// passes it. It is never used to give the product a result.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const pass = 'pass', fail = (why) => `fail: ${String(why).split('\n')[0].slice(0, 200)}`;
const harness = new Map();

// Left out here because the product refuses them too, so V8's answer would show nothing.
const skipped = new Set(['Temporal', 'ShadowRealm', 'shared-memory']);

/** With `no_eval`, running a string as code throws, which shows whether a test depends on it. */
export async function run_one(suite, test, { no_eval = false } = {}) {
	const skip = test.refusals.find((r) => skipped.has(r));
	if (skip) return `refused: ${skip}`;
	const include = (name) => {
		if (!harness.has(name)) harness.set(name, new vm.Script(readFileSync(join(suite, 'harness', name), 'utf8'), { filename: name }));
		return harness.get(name);
	};
	const make = () => {
		const context = vm.createContext({}, { codeGeneration: { strings: !no_eval, wasm: false } }), global = vm.runInContext('globalThis', context);
		const host = vm.runInContext('({})', context);
		host.global = global;
		host.evalScript = (code) => { if (no_eval) throw new Error('evalScript'); return vm.runInContext(code, context); };
		host.createRealm = () => make().host;
		host.detachArrayBuffer = (buffer) => { structuredClone(buffer, { transfer: [buffer] }); return null; };
		host.gc = () => { throw new Error('no gc'); };
		host.IsHTMLDDA = vm.runInContext('%GetUndetectable()', context);
		Object.defineProperty(global, '$262', { value: host, writable: true, configurable: true });
		return { context, global, host };
	};
	const { context, global } = make();
	let report = null, done;
	const finished = new Promise((r) => (done = r));
	global.print = (message) => { report ??= String(message); done(); };
	const path = test.path ? join(suite, 'test', test.path) : resolve('canary.js');
	const source = test.source ?? readFileSync(path, 'utf8');
	const is_async = test.flags.includes('async');
	const options = { filename: path, importModuleDynamically: (specifier, from) => load(specifier, from?.identifier ?? path) };
	const modules = new Map();
	// A module may be imported again while it is still being linked or evaluated, so both are started once and shared.
	const linking = new Map(), evaluating = new Map();
	const linked = (m) => { if (!linking.has(m)) linking.set(m, m.link((s, r) => fetch_module(s, r.identifier))); return linking.get(m); };
	const evaluated = (m, o) => { if (!evaluating.has(m)) evaluating.set(m, m.evaluate(o)); return evaluating.get(m); };
	const load = async (specifier, from) => {
		const m = await link(resolve(dirname(from), specifier));
		if (m.status === 'unlinked' || linking.has(m)) await linked(m);
		await evaluated(m);
		return m;
	};
	const fetch_module = (specifier, from) => link(resolve(dirname(from), specifier));
	const link = async (file) => {
		if (!modules.has(file)) {
			const code = file === path ? source : readFileSync(file, 'utf8');
			modules.set(file, file.endsWith('.json')
				? new vm.SyntheticModule(['default'], function () { this.setExport('default', vm.runInContext('JSON', context).parse(code)); }, { context, identifier: file })
				: new vm.SourceTextModule(code, { context, identifier: file, importModuleDynamically: (s, m) => load(s, m.identifier), initializeImportMeta: () => {} }));
		}
		return modules.get(file);
	};

	let phase = 'parse', error, threw = false;
	try {
		if (test.mode !== 'raw') for (const name of ['assert.js', 'sta.js', ...(is_async ? ['doneprintHandle.js'] : []), ...test.includes]) include(name).runInContext(context);
		if (test.mode === 'module') {
			const module = await link(path);
			phase = 'resolution';
			await linked(module);
			phase = 'runtime';
			await evaluated(module, { timeout: 20000 });
		} else {
			const script = new vm.Script((test.mode === 'strict' ? '"use strict";\n' : '') + source, options);
			phase = 'runtime';
			script.runInContext(context, { timeout: 20000 });
		}
	} catch (e) { threw = true; error = e; }

	if (test.negative) {
		if (!threw) return fail('expected an error');
		const name = error?.constructor?.name ?? typeof error;
		if (name !== test.negative.type) return fail(`expected ${test.negative.type}, got ${name}`);
		const early = (p) => p === 'parse' || p === 'resolution';
		if (early(phase) !== early(test.negative.phase)) return fail(`expected the error in ${test.negative.phase}, got it in ${phase}`);
		return pass;
	}
	if (threw) return fail(error?.message ?? error);
	if (!is_async) return pass;
	const timer = setTimeout(() => done(), test.path ? 5000 : 200);
	await finished; clearTimeout(timer);
	return report === 'Test262:AsyncTestComplete' ? pass : fail(report ?? 'never finished');
}
