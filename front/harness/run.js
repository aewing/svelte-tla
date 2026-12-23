// Runs one of Svelte's own tests in the engine. globalThis.__job says which, and the answer is left in __result as text.
// gates/README.md describes both.
import { process } from './process.js';
import './buffer.js';

const job = JSON.parse(globalThis.__job), { ask } = globalThis.__host;
const answer = (what) => { globalThis.__result ??= JSON.stringify({ id: job.id, ...what }); };
const failed = (error) => answer({ end: 'threw', error: /^\w+/.exec(String(error?.name || typeof error))?.[0] ?? 'unknown', message: `${error?.message ?? error}\n${error?.stack ?? ''}`.slice(0, 4000) });

// Components are never given text to run as code. Some of the tests' own code is.
const { run_script } = globalThis.__host;
globalThis.eval = (text) => (typeof text === 'string' ? run_script(text) : text);
const made_of = (_, given) => run_script(`(function (${given.slice(0, -1).join(', ')}) {\n${given.at(-1) ?? ''}\n})`);
globalThis.Function = new Proxy(Function, { construct: made_of, apply: (f, self, given) => made_of(f, given) });
// Pages have no memory that they share, unless a server isolates them.
delete globalThis.SharedArrayBuffer;
Object.assign(process.env, { NODE_ENV: 'test', VITEST: 'true', TEST: 'true', NO_COMPILE_CACHE: 'true', TZ: 'America/Los_Angeles' });
if (job.setting === 'no-async') process.env.SVELTE_NO_ASYNC = 'true';
process.env.FRAGMENTS = job.setting === 'tree' ? 'tree' : 'html';
// Only the sample that is asked for has to be loaded.
const folder = `${job.root}/${job.file.slice(0, job.file.lastIndexOf('/'))}`, sample = job.name.split(' > ').at(-1).replace(/ \([^()]*\)$/, '');
if (ask('exists', `${folder}/samples`) || ask('exists', `${folder}/samples-dom`)) process.env.FILTER = sample;

// Vitest gives the page to the test files that ask for one, at this address.
const about = ask('read', `${job.root}/${job.file}`);
if (/@vitest-environment\s+(jsdom|\S*xhtml\S*)/.test(about)) globalThis.__host.page('http://localhost:3000/', '<!DOCTYPE html><html><head></head><body></body></html>');

try {
	const runner = await import('vitest');
	runner.set_shard(sample.startsWith('inspect-trace') ? { index: 0, count: 1, include: 'inspect-trace' } : { index: 0, count: 1, exclude: ['inspect-trace'] });
	// Errors outside of the test fail it, unless the test takes the listener away.
	let outside;
	const listen = (error) => { outside ??= { error }; };
	process.on('unhandledRejection', listen);
	process.on('uncaughtException', listen);
	await import(`${job.canaries}/../count.js`);
	await import(`${job.root}/${job.file}`);
	await Promise.all(globalThis.__later ?? []);
	const tests = await runner.collect(), test = tests.find((t) => t.full === job.name);
	if (!test) throw new Error(`the file has no test of this name, but ${tests.map((t) => t.full).slice(0, 5).join(', ')}`);
	const checks = await runner.run(test);
	// Whatever the test left behind has a chance to fail.
	await new Promise((done) => setTimeout(done, 0));
	if (outside) failed(outside.error);
	else answer({ end: 'done', checks });
} catch (error) { failed(error); }
