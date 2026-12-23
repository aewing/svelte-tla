// Turns web platform tests into jobs for an engine, and its answers into verdicts. An engine reports what happened. The
// verdict is given here. A job is
//   { id, url, page, root, replace }: open `page`, whose address is `url`. Files are read from the folder `root`, apart
// from those in `replace`, which maps an address to another file. There is no server.
// The page needs two functions beyond what browsers have. print(line) reports. drive(command, ...arguments) acts for the
// person at the page and gives a promise. Its commands are those of WebDriver, under the names testdriver.js has for them.
// The answer is { id, end, error, message, printed }, as for test262. `end` is 'done' when nothing is left to happen.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { digest, file_of, page_for, spell } from './list.mjs';

const page = (body) => `<!doctype html><title>planted</title><script src="/resources/testharness.js"></script><script src="/resources/testharnessreport.js"></script><body>${body}`;
/** Pages with a known answer. The mistakes are there to be noticed. */
export const canaries = [
	{ name: 'passes', page: page('<p id=p>one</p><script>test(() => assert_equals(document.getElementById("p").textContent, "one"), "a");</script>'), statuses: { a: 0 } },
	{ name: 'wrong text', page: page('<p id=p>one</p><script>test(() => assert_equals(document.getElementById("p").textContent, "two"), "a"); test(() => {}, "b");</script>'), statuses: { a: 1, b: 0 } },
	{ name: 'throws', page: page('<script>test(() => { null.x; }, "a");</script>'), statuses: { a: 1 } },
	{ name: 'wrong in a listener', page: page('<button id=b></button><script>async_test((t) => { b.onclick = t.step_func_done(() => assert_true(false)); b.click(); }, "a");</script>'), statuses: { a: 1 } },
	{ name: 'rejects', page: page('<script>promise_test(async () => { await null; assert_equals(1, 2); }, "a");</script>'), statuses: { a: 1 } },
	{ name: 'never ends', page: page('<script>setup({ explicit_timeout: true }); async_test((t) => { setTimeout(() => timeout(), 10); }, "a");</script>'), statuses: { a: 2 }, harness: 2 },
	{ name: 'click', page: page('<script src="/resources/testdriver.js"></script><script src="/resources/testdriver-vendor.js"></script><input id=c type=checkbox><script>promise_test(async () => { let trusted; c.onclick = (e) => { trusted = e.isTrusted; }; await test_driver.click(c); assert_true(c.checked && trusted); }, "a"); promise_test(async () => { await test_driver.click(c); assert_true(c.checked); }, "b");</script>'), statuses: { a: 0, b: 1 } },
	{ name: 'typing', page: page('<script src="/resources/testdriver.js"></script><script src="/resources/testdriver-vendor.js"></script><input id=i><script>promise_test(async () => { let n = 0; i.oninput = () => { n++; }; await test_driver.send_keys(i, "abc"); assert_equals(i.value + n, "abc3"); }, "a");</script>'), statuses: { a: 0 } },
	{ name: 'error outside a test', page: page('<script>test(() => {}, "a"); null.x;</script>'), statuses: { a: 0 }, harness: 1 }
];

/** Takes the place of the file in which the suite lets a vendor collect results. */
const report = (mark) => `add_completion_callback((tests, harness) => {
	print(${JSON.stringify(mark)} + JSON.stringify({ harness: harness.status, tests: tests.map((t) => [t.name, t.status]) }));
});
`;

/** Takes the place of the file in which the suite lets a vendor act on the page. */
const driver = `for (const name of Object.keys(window.test_driver_internal)) {
	if (typeof window.test_driver_internal[name] === 'function') window.test_driver_internal[name] = (...args) => drive(name, ...args);
}
// The suite asks for a label but declares the command as a name.
window.test_driver_internal.get_computed_label = (e) => drive('get_computed_name', e);
// The suite measures an element before it clicks or types. That is for the driver to do here.
window.test_driver.click = function (e) { return drive('click', e); };
window.test_driver.send_keys = function (e, keys) { return drive('send_keys', e, keys); };
window.test_driver_internal.in_automation = true;
`;

export function prepare(suite, tests, scratch) {
	mkdirSync(scratch, { recursive: true });
	const vendor = join(scratch, 'driver.js'), idl = join(scratch, 'idlharness.js');
	writeFileSync(vendor, driver);
	// The tests of interfaces fetch their definitions. They get them without the network here.
	const files = readdirSync(join(suite, 'interfaces')).filter((f) => f.endsWith('.idl'));
	writeFileSync(idl, `${readFileSync(join(suite, 'resources/idlharness.js'), 'utf8')}
globalThis.fetch_spec = ((files) => async (spec) => { if (!Object.hasOwn(files, spec)) throw new Error('no definitions for ' + spec); return { spec, idl: files[spec] }; })(${JSON.stringify(Object.fromEntries(files.map((f) => [f.slice(0, -4), readFileSync(join(suite, 'interfaces', f), 'utf8')])))});
`);
	const replace = { '/resources/testdriver-vendor.js': vendor, '/resources/idlharness.js': idl, '/resources/WebIDLParser.js': join(suite, 'resources/webidl2/lib/webidl2.js') };
	const jobs = [], all = [...tests];
	for (const c of canaries) all.splice(Math.floor(Math.random() * (all.length + 1)), 0, { url: null, canary: c });
	all.forEach((test, i) => {
		// The mark is new for every test, so a result cannot be left over from another one.
		const id = String(i), mark = randomBytes(8).toString('hex'), reporter = join(scratch, `${id}.report.js`);
		writeFileSync(reporter, report(mark));
		let file, url = test.url;
		if (test.canary) {
			file = join(scratch, `${id}.html`), url = `/dom/planted-${id}.html`;
			writeFileSync(file, test.canary.page);
		} else {
			const source = file_of(suite, url);
			file = join(suite, source);
			if (source.endsWith('.js')) {
				file = join(scratch, `${id}.html`);
				writeFileSync(file, page_for(source, readFileSync(join(suite, source), 'utf8')));
			}
		}
		jobs.push({ test, mark, job: { id, url, page: file, root: suite, replace: { ...replace, '/resources/testharnessreport.js': reporter } } });
	});
	return jobs;
}

const names = ['passed', 'failed', 'timed out', 'did not run', 'was not supported'];
/** 'pass', 'refused: NAME' or 'fail: WHY'. */
export function decide({ test, mark }, seen) {
	const fail = (why) => `fail: ${why}`;
	if (!seen) return fail('no answer');
	if (seen.end === 'refused') return `refused: ${seen.error}`;
	if (seen.end !== 'done') return fail(`${seen.end}: ${seen.error}: ${seen.message ?? ''}`.slice(0, 200));
	const lines = seen.printed.filter((l) => l.startsWith(mark));
	if (lines.length !== 1) return fail(`gave its results ${lines.length} times`);
	let result;
	try { result = JSON.parse(lines[0].slice(mark.length)); } catch { return fail('gave results that cannot be read'); }
	if (test.canary) {
		const want = JSON.stringify({ harness: test.canary.harness ?? 0, tests: Object.entries(test.canary.statuses) });
		return JSON.stringify(result) === want ? 'pass' : fail(`planted test gave ${JSON.stringify(result)}, not ${want}`.slice(0, 300));
	}
	// A name that is used more than once passes if all of that name pass.
	const by_name = new Map();
	for (const [name, status] of result.tests) by_name.set(spell(name), by_name.get(spell(name)) || status);
	const not = new Set(test.not), asked = [...by_name].filter(([name]) => !not.has(name)), bad = asked.filter(([, status]) => status !== 0);
	if (bad.length) return fail(`${bad.length} of ${test.asked} subtests: ${JSON.stringify(bad[0][0]).slice(0, 120)} ${names[bad[0][1]] ?? 'ended oddly'}`);
	if (asked.length !== test.asked) return fail(`${asked.length} subtests, not ${test.asked}`);
	if (digest(asked.map(([name]) => name)) !== test.names) return fail('the subtests have other names than in the browsers');
	if (result.harness !== 0) return fail(`the harness ended with ${result.harness}`);
	return 'pass';
}

export function judge(jobs, seen) {
	const bad = [], count = { pass: 0, refused: 0 };
	for (const j of jobs) {
		const { test } = j, got = decide(j, seen.get(j.job.id)), id = test.canary ? `planted: ${test.canary.name}` : test.url;
		const refused = !test.canary && got.startsWith('refused: ') && test.refuse.includes(got.slice(9));
		if (got === 'pass') count.pass += !test.canary;
		else if (refused) count.refused++;
		else bad.push([id, got]);
	}
	return { bad, count };
}
