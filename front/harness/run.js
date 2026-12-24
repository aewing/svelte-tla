// Runs one of Svelte's own tests in the engine. globalThis.__job says which, and the answer is left in __result as text.
// gates/README.md describes both.
import { process } from './process.js';
import './buffer.js';

const job = JSON.parse(globalThis.__job),
	{ ask } = globalThis.__host;
/** What was compared, where chai only shows the start of it. */
const compared = (error) => {
	const text = (x) =>
		typeof x === 'string' ? x : JSON.stringify(x, (_, v) => (v instanceof Error ? `${v.constructor?.name} ${v}` : v));
	try {
		return error?.showDiff ? `\ngot: ${text(error.actual)}\nwanted: ${text(error.expected)}` : '';
	} catch {
		return '';
	}
};

// Components are never given text to run as code. Some of the tests' own code is.
const { run_script } = globalThis.__host;
globalThis.eval = (text) => (typeof text === 'string' ? run_script(text) : text);
const made_of = (_, given) => run_script(`(function (${given.slice(0, -1).join(', ')}) {\n${given.at(-1) ?? ''}\n})`);
globalThis.Function = new Proxy(Function, { construct: made_of, apply: (f, self, given) => made_of(f, given) });
// Pages have no memory that they share, unless a server isolates them.
delete globalThis.SharedArrayBuffer;
Object.assign(process.env, {
	NODE_ENV: 'test',
	VITEST: 'true',
	TEST: 'true',
	NO_COMPILE_CACHE: 'true',
	TZ: 'America/Los_Angeles'
});
if (job.setting === 'no-async') process.env.SVELTE_NO_ASYNC = 'true';
process.env.FRAGMENTS = job.setting === 'tree' ? 'tree' : 'html';
// Vitest gives the page to the test files that ask for one, at this address.
const about = ask('read', `${job.root}/${job.file}`);
const page = /@vitest-environment\s+(jsdom|\S*xhtml\S*)/.exec(about)?.[1];
if (page === 'jsdom')
	globalThis.__host.page('http://localhost:3000/', '<!DOCTYPE html><html><head></head><body></body></html>', 'text/html', false);
else if (page)
	globalThis.__host.page(
		'http://localhost:3000/',
		'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML Basic 1.0//EN" "http://www.w3.org/TR/xhtml-basic/xhtml-basic10.dtd">\n<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body></body></html>',
		'application/xhtml+xml',
		false
	);
globalThis.global = globalThis;

const runner = await import('vitest');
await import(`${job.canaries}/../count.js`);
/** The modules that a test file and its helpers import from outside of the folder `tests`. They are the same for every test
 *  of a file, so they are loaded once, and each test starts from there. */
const outside_modules = (path, seen = new Set(), found = new Set()) => {
	if (seen.has(path)) return found;
	seen.add(path);
	const text = ask('read', path);
	if (/\bvi\.(mock|doMock)\(/.test(text)) found.mocks = true;
	for (const [, name] of text.matchAll(/^(?:import|export)\s(?!type\b)(?:[^;']*?from\s+)?'([^']+)';/gm)) {
		if (!name.startsWith('.')) {
			if (/^svelte(\/|$)/.test(name)) found.add(name);
			continue;
		}
		const parts = path.split('/').slice(0, -1);
		for (const part of name.split('/'))
			if (part === '..') parts.pop();
			else if (part !== '.') parts.push(part);
		const to = parts.join('/');
		if (!to.startsWith(`${job.root}/tests/`)) found.add(to);
		else
			for (const file of [to, to.replace(/\.js$/, '.ts'), `${to}.ts`, `${to}.js`])
				if (ask('exists', file)) {
					outside_modules(file, seen, found);
					if (to.endsWith('/tests/helpers.js')) found.add(to);
					break;
				}
	}
	return found;
};
const common = outside_modules(`${job.root}/${job.file}`);
if (!common.mocks) for (const name of common) await import(name);

globalThis.__run = async (which) => {
	const job = JSON.parse(which);
	ask('fresh');
	const answer = (what) => {
		globalThis.__result ??= JSON.stringify({ id: job.id, ...what });
	};
	const failed = (error) =>
		answer({
			end: 'threw',
			error: /^\w+/.exec(String(error?.name || typeof error))?.[0] ?? 'unknown',
			message: `${error?.message ?? error}\n${error?.stack ?? ''}${compared(error)}`.slice(0, 4000)
		});
	// Only the sample that is asked for has to be loaded.
	const folder = `${job.root}/${job.file.slice(0, job.file.lastIndexOf('/'))}`,
		sample = job.name
			.split(' > ')
			.at(-1)
			.replace(/ \([^()]*\)$/, '');
	if (ask('exists', `${folder}/samples`) || ask('exists', `${folder}/samples-dom`)) process.env.FILTER = sample;

	try {
		runner.set_shard(
			sample.startsWith('inspect-trace')
				? { index: 0, count: 1, include: 'inspect-trace' }
				: { index: 0, count: 1, exclude: ['inspect-trace'] }
		);
		// Errors outside of the test fail it, unless something else listens for them too. This is vitest's rule.
		let outside;
		for (const event of ['unhandledRejection', 'uncaughtException'])
			process.on(event, (error) => {
				if (process.listeners(event).length === 1) outside ??= { error };
			});
		await import(`${job.root}/${job.file}`);
		await Promise.all(globalThis.__later ?? []);
		const tests = await runner.collect(),
			test = tests.find((t) => t.full === job.name);
		if (!test)
			throw new Error(
				`the file has no test of this name, but ${tests
					.map((t) => t.full)
					.slice(0, 5)
					.join(', ')}`
			);
		const checks = await runner.run(test);
		// Whatever the test left behind has a chance to fail.
		await new Promise((done) => setTimeout(done, 0));
		if (outside) failed(outside.error);
		else answer({ end: 'done', checks });
	} catch (error) {
		failed(error);
	}
};
globalThis.__ready = true;
