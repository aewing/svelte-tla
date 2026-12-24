// What Svelte's test files import from their test runner. `expect`, spies and chai are the real ones. This file only collects
// tests and runs the one that is asked for, which run.js names.
import * as chai from 'chai';
import {
	ASYMMETRIC_MATCHERS_OBJECT,
	GLOBAL_EXPECT,
	JestAsymmetricMatchers,
	JestChaiExpect,
	JestExtend,
	addCustomEqualityTesters,
	customMatchers,
	getState,
	setState
} from '@vitest/expect';
import { clearAllMocks, fn, isMockFunction, resetAllMocks, restoreAllMocks, spyOn } from '@vitest/spy';

export { chai };
export const assert = chai.assert,
	should = chai.should;

chai.use(JestExtend);
chai.use(JestChaiExpect);
chai.use(JestAsymmetricMatchers);

/** The test that is running. */
let running;

export const expect = (value, message) => {
	setState({ assertionCalls: getState(expect).assertionCalls + 1 }, expect);
	const made = chai.expect(value, message);
	return running ? made.withTest(running) : made;
};
Object.assign(expect, chai.expect);
Object.assign(expect, globalThis[ASYMMETRIC_MATCHERS_OBJECT]);
expect.getState = () => getState(expect);
expect.setState = (state) => setState(state, expect);
const before_any = getState(globalThis[GLOBAL_EXPECT]) ?? {};
setState(
	{
		...before_any,
		assertionCalls: 0,
		isExpectingAssertions: false,
		isExpectingAssertionsError: null,
		expectedAssertionsNumber: null,
		expectedAssertionsNumberErrorGen: null,
		environment: 'node',
		testPath: '',
		currentTestName: ''
	},
	expect
);
expect.assert = chai.assert;
expect.extend = (matchers) => chai.expect.extend(expect, matchers);
expect.addEqualityTesters = (testers) => addCustomEqualityTesters(testers);
expect.unreachable = (message) => {
	chai.assert.fail(`expected${message ? ` "${message}" ` : ' '}not to be reached`);
};
expect.extend(customMatchers);
Object.defineProperty(globalThis, GLOBAL_EXPECT, { value: expect, writable: true, configurable: true });

const new_suite = (name, parent) => ({
	name,
	parent,
	tests: [],
	suites: [],
	before_all: [],
	before_each: [],
	after_each: [],
	after_all: []
});
const top = new_suite('', undefined);
/** The suite that tests are being added to, and suites whose bodies have not run yet. */
let current = top;
const all = [];

const only_object = (x) => (typeof x === 'object' && x !== null ? x : {});
function add_test(marks, name, a, b) {
	const body = typeof a === 'function' ? a : b,
		options = { ...only_object(a), ...only_object(b), ...marks };
	all.push({
		name: String(name),
		suite: current,
		body,
		skip: !!options.skip || options.todo || !body,
		only: !!options.only,
		fails: !!options.fails
	});
}
const later = [];
function add_suite(marks, name, a, b) {
	const suite = new_suite(typeof name === 'function' ? name.name : String(name), current),
		body = typeof a === 'function' ? a : b;
	const at = all.length;
	suite.skip = !!marks.skip || current.skip;
	later.push({ suite, body, at });
}

/** A value as vitest writes it in a title. */
const shown = (value) => {
	if (typeof value === 'number') return Object.is(value, 0) ? '+0' : Object.is(value, -0) ? '-0' : String(value);
	if (typeof value === 'string') return `'${value}'`;
	if (typeof value !== 'object' || value === null) return String(value);
	const parts = Array.isArray(value) ? value.map(shown) : Object.entries(value).map(([k, v]) => `${k}: ${shown(v)}`),
		[open, close] = Array.isArray(value) ? '[]' : '{}';
	return parts.length ? `${open} ${parts.join(', ')} ${close}` : open + close;
};
/** A title of `each`, in which %s and $name stand for parts of a row. */
function title_of(template, row, index) {
	let n = 0;
	const text = template.replace(/%([sdifjo#$%])/g, (whole, kind) => {
		if (kind === '%') return '%';
		if (kind === '#') return String(index);
		if (kind === '$') return String(index + 1);
		if (n >= row.length) return whole;
		const value = row[n++];
		if (kind === 's')
			return typeof value === 'bigint'
				? `${value}n`
				: typeof value === 'object' && value !== null
					? JSON.stringify(value)
					: String(value);
		if (kind === 'j' || kind === 'o') return JSON.stringify(value);
		return kind === 'i' ? String(Math.trunc(Number(value))) : String(Number(value));
	});
	if (typeof row[0] !== 'object' || row[0] === null) return text;
	return text.replace(/\$([$\w.]+)/g, (whole, path) => {
		const value = path.split('.').reduce((o, k) => o?.[k], row[0]);
		return value === undefined ? (path.split('.')[0] in row[0] ? 'undefined' : whole) : shown(value);
	});
}
const each = (add, marks) => (cases) => (name, a, b) => {
	cases.forEach((given, index) => {
		const row = Array.isArray(given) ? given : [given],
			body = typeof a === 'function' ? a : b;
		add(marks, title_of(String(name), row, index), typeof a === 'function' ? undefined : a, () => body(...row));
	});
};
function chain(add, marks = {}) {
	const made = (name, a, b) => add(marks, name, a, b);
	const get = (name, f) => Object.defineProperty(made, name, { get: f, configurable: true });
	for (const mark of ['skip', 'only', 'todo', 'fails', 'concurrent', 'sequential', 'shuffle'])
		get(mark, () => chain(add, { ...marks, [mark]: true }));
	made.each = made.for = each(add, marks);
	made.skipIf = (condition) => chain(add, condition ? { ...marks, skip: true } : marks);
	made.runIf = (condition) => chain(add, condition ? marks : { ...marks, skip: true });
	return made;
}
export const test = chain(add_test),
	it = test;
export const describe = chain(add_suite),
	suite = describe;
export const beforeAll = (f) => {
	current.before_all.push(f);
};
export const beforeEach = (f) => {
	current.before_each.push(f);
};
export const afterEach = (f) => {
	current.after_each.unshift(f);
};
export const afterAll = (f) => {
	current.after_all.unshift(f);
};
const finished = [];
export const onTestFinished = (f) => {
	finished.push(f);
};
export const onTestFailed = () => {};

/** What Svelte's vitest.config.js tells the parts of a big suite about themselves. */
let shard;
export const inject = (name) => (name === 'shard' ? shard : undefined);
export const set_shard = (value) => {
	shard = value;
};

// Timers that a test moves on by itself. The run's own clock moves only if something waits for it, so this only has to wait.
const stubbed = new Map();
export const vi = {
	fn,
	spyOn,
	isMockFunction,
	clearAllMocks,
	resetAllMocks,
	restoreAllMocks,
	mocked: (f) => f,
	hoisted: (f) => f(),
	useFakeTimers() {
		return vi;
	},
	useRealTimers() {
		return vi;
	},
	async runAllTimersAsync() {
		await globalThis.__host.all_tasks();
		return vi;
	},
	async advanceTimersByTimeAsync(wait) {
		await new Promise((done) => setTimeout(done, wait));
		return vi;
	},
	/** Svelte mocks one module in one file. project.mjs gives that file the other module. */
	mock() {},
	stubGlobal(name, value) {
		if (!stubbed.has(name)) stubbed.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
		globalThis[name] = value;
		return vi;
	},
	unstubAllGlobals() {
		for (const [name, was] of stubbed) {
			if (was) Object.defineProperty(globalThis, name, was);
			else delete globalThis[name];
		}
		stubbed.clear();
		return vi;
	}
};
export const vitest = vi;

/** Every test of the file, by its full name. Suites run their bodies once the file is loaded. */
export async function collect() {
	const visit = async (from, to) => {
		// Suites that were found in this body, in order. Their tests go where the suite stands.
		const mine = later.splice(from);
		let moved = 0;
		for (const { suite, body, at } of mine) {
			const rest = all.splice(at + moved),
				before = all.length,
				outer = current;
			current = suite;
			await body?.();
			await visit(0);
			current = outer;
			moved += all.length - before;
			all.push(...rest);
		}
		void to;
	};
	await visit(0);
	const seen = new Set();
	for (const t of all) {
		const names = [];
		for (let s = t.suite; s.parent; s = s.parent) names.unshift(s.name);
		const base = [...names, t.name].filter(Boolean).join(' > ');
		t.full = base;
		for (let n = 2; seen.has(t.full); n++) t.full = `${base} #${n}`;
		seen.add(t.full);
		t.skip ||= t.suite.skip;
	}
	return all;
}

/** Runs one test with everything that belongs around it. Gives how many checks it made, or throws what went wrong. */
export async function run(t) {
	const suites = [];
	for (let s = t.suite; s; s = s.parent) suites.unshift(s);
	const task = { type: 'test', name: t.name, fullName: t.full, meta: {}, result: { state: 'run' }, context: undefined },
		stop = new AbortController();
	const context = {
		task,
		expect,
		signal: stop.signal,
		onTestFinished,
		onTestFailed,
		skip: () => {
			throw new Error('skipped');
		}
	};
	task.context = context;
	let failed = false,
		error;
	const attempt = async (f) => {
		try {
			return await f();
		} catch (e) {
			if (!failed) {
				failed = true;
				error = e;
			}
		}
	};
	await attempt(async () => {
		for (const s of suites)
			for (const f of s.before_all) {
				const after = await f();
				if (typeof after === 'function') s.after_all.unshift(after);
			}
	});
	if (!failed) {
		running = task;
		const cleanups = [];
		await attempt(async () => {
			for (const s of suites)
				for (const f of s.before_each) {
					const after = await f(context);
					if (typeof after === 'function') cleanups.unshift(after);
				}
			const result = t.body(context);
			await result;
			const state = getState(expect);
			if (state.expectedAssertionsNumber !== null && state.assertionCalls !== state.expectedAssertionsNumber)
				throw state.expectedAssertionsNumberErrorGen();
			if (state.isExpectingAssertions && !state.assertionCalls) throw state.isExpectingAssertionsError;
		});
		for (const s of suites.toReversed()) for (const f of s.after_each) await attempt(() => f(context));
		for (const f of cleanups) await attempt(() => f(context));
		for (const f of finished.splice(0).toReversed()) await attempt(() => f(context));
		running = undefined;
	}
	for (const s of suites.toReversed()) for (const f of s.after_all) await attempt(() => f());
	if (t.fails) {
		if (!failed) throw new Error('Expect test to fail');
		return task.meta.checks;
	}
	if (failed) throw error;
	return task.meta.checks;
}
