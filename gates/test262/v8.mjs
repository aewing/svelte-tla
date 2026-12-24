// Reference engine: runs a job on the V8 inside Node and reports what happened, just as the product has to.
// It shows that the gate itself is right, because a real engine passes it. It is never used to give the product a result.
import { Session } from 'node:inspector';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const helpers = new Map();
let ran_text = false;
/** Milliseconds for one script. Two tests go through all of Unicode, which takes a busy computer more than 20 seconds. */
const LIMIT = 90000;

/** From now on, notes when text is run as code. Everything run from here has a file name, and such text has none. */
export function watch() {
	const session = new Session();
	session.connect();
	for (const event of ['Debugger.scriptParsed', 'Debugger.scriptFailedToParse'])
		session.on(event, (m) => {
			if (m.params.url === '') ran_text = true;
		});
	session.post('Debugger.enable');
}

export async function run_one(job, { no_text = false } = {}) {
	const printed = [],
		path = job.file,
		source = job.before + readFileSync(path, 'utf8') + job.after;
	let done;
	const reported = new Promise((r) => (done = r));
	const make = () => {
		// With an object of Node's as the global, V8 would look names up differently from the way the standard says.
		const context = vm.createContext(vm.constants.DONT_CONTEXTIFY, { codeGeneration: { strings: !no_text } }),
			run = (code) => vm.runInContext(code, context, { filename: 'host.js' });
		const global = run('globalThis'),
			host = run('({})'),
			transfer = run('ArrayBuffer.prototype.transfer');
		const detached = run('Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "detached").get');
		host.global = global;
		host.evalScript = (code) => vm.runInContext(code, context, { filename: 'evalScript.js' });
		host.createRealm = () => make().host;
		host.detachArrayBuffer = (buffer) => {
			if (!Reflect.apply(detached, buffer, [])) Reflect.apply(transfer, buffer, []);
			return null;
		};
		host.gc = () => {
			throw new Error('no gc');
		};
		host.IsHTMLDDA = run('%GetUndetectable()');
		Object.defineProperty(global, '$262', { value: host, writable: true, configurable: true });
		return { context, global, host };
	};
	const { context, global } = make();
	global.print = (message) => {
		message = String(message);
		printed.push(message);
		if (message.startsWith('Test262:Async')) done();
	};

	const modules = new Map(),
		linking = new Map(),
		evaluating = new Map();
	const get = async (file) => {
		if (!modules.has(file)) {
			const code = file === path && job.goal === 'module' ? source : readFileSync(file, 'utf8');
			let module;
			if (file.endsWith('.json')) {
				const value = vm.runInContext('JSON', context, { filename: 'host.js' }).parse(code);
				module = new vm.SyntheticModule(
					['default'],
					function () {
						this.setExport('default', value);
					},
					{ context, identifier: file }
				);
			} else
				module = new vm.SourceTextModule(code, {
					context,
					identifier: file,
					importModuleDynamically: (s, m) => load(s, m.identifier),
					initializeImportMeta: () => {}
				});
			modules.set(file, module);
		}
		return modules.get(file);
	};
	// A module may be imported again while it is still being linked or evaluated, so both are started once and shared.
	const link = (m) => {
		if (!linking.has(m))
			linking.set(
				m,
				m.link((s, from) => get(resolve(dirname(from.identifier), s)))
			);
		return linking.get(m);
	};
	const evaluate = (m) => {
		if (!evaluating.has(m)) evaluating.set(m, m.evaluate({ timeout: LIMIT }));
		return evaluating.get(m);
	};
	const load = async (specifier, from) => {
		const m = await get(resolve(dirname(from), specifier));
		if (m.status === 'unlinked' || linking.has(m)) await link(m);
		await evaluate(m);
		return m;
	};

	ran_text = false;
	let end = 'helper';
	const answer = (error) => ({
		id: job.id,
		end,
		printed,
		ran_text,
		...(end === 'done' ? {} : { error: name_of(error), message: message_of(error) })
	});
	try {
		for (const file of job.scripts) {
			if (!helpers.has(file)) helpers.set(file, new vm.Script(readFileSync(file, 'utf8'), { filename: file }));
			helpers.get(file).runInContext(context);
		}
		end = 'parse';
		if (job.goal === 'module') {
			const module = await get(path);
			end = 'resolution';
			await link(module);
			end = 'runtime';
			await evaluate(module);
		} else {
			const script = new vm.Script(source, { filename: path, importModuleDynamically: (s) => load(s, path) });
			end = 'runtime';
			script.runInContext(context, { timeout: LIMIT });
		}
	} catch (error) {
		return answer(error);
	}
	end = 'done';
	if (job.async) {
		const timer = setTimeout(done, 5000);
		await reported;
		clearTimeout(timer);
	}
	// Anything reported late still counts.
	await new Promise((r) => setImmediate(r));
	return answer();
}

function name_of(error) {
	try {
		return String(error?.constructor?.name ?? typeof error);
	} catch {
		return 'unknown';
	}
}
function message_of(error) {
	try {
		return String(error?.message ?? error).slice(0, 300);
	} catch {
		return '';
	}
}
