// node gates/page/record.mjs FOLDER [--write]
// Makes the committed list from the reports of the suite's own runner: FOLDER/page-BROWSER-PART/report.json.
// Without --write, compares it with the list already there.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pins, suite } from '../../toolchain/get.mjs';
import { folders_left_out, item_of } from './folders.mjs';
import { allowed, digest, file_of } from './list.mjs';

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' } } });
const dir = suite('wpt'), browsers = ['chrome', 'firefox', 'safari'], versions = {}, results = new Map(), parts = {};
for (const name of readdirSync(folder).sort()) {
	const browser = /^page-(\w+)-\d+$/.exec(name)?.[1];
	if (!browsers.includes(browser)) throw new Error(`what is ${name}?`);
	const report = JSON.parse(readFileSync(join(folder, name, 'report.json'), 'utf8'));
	parts[browser] = (parts[browser] ?? 0) + 1;
	versions[browser] = report.run_info.browser_version ?? versions[browser] ?? null;
	for (const t of report.results) {
		const all = results.get(t.test) ?? results.set(t.test, {}).get(t.test);
		if (all[browser]) throw new Error(`${browser} ran ${t.test} twice`);
		all[browser] = t;
	}
}
if (browsers.some((b) => parts[b] !== parts.chrome)) throw new Error(`parts are missing: ${JSON.stringify(parts)}`);

const tests = {}, left_out = {}, sizes = {};
for (const [url, by] of [...results].sort(([a], [b]) => (a < b ? -1 : 1))) {
	const path = url.slice(1), item = item_of(path);
	if (!item) {
		if (!Object.keys(folders_left_out).some((f) => path.startsWith(`${f}/`))) throw new Error(`no item for ${url}`);
		continue;
	}
	const finished = browsers.filter((b) => by[b]?.status === 'OK'), votes = new Map();
	for (const b of browsers) for (const s of by[b]?.subtests ?? []) {
		const v = votes.get(s.name) ?? votes.set(s.name, new Map()).get(s.name);
		// Some tests use a name more than once. It counts as passed if all of that name pass.
		v.set(b, (v.get(b) ?? true) && s.status === 'PASS');
	}
	const passed = (name) => [...votes.get(name).values()].filter(Boolean).length;
	const asked = [...votes.keys()].filter((n) => passed(n) >= 2), not = [...votes.keys()].filter((n) => passed(n) < 2).sort();
	const why = /\.(any|window)?\.?(shared|service)?worker(-module)?\.html$/.test(path) || /\.(any\.(shared|service)?worker(-module)?|worker)\.html/.test(path) ? 'runs in a worker'
		: finished.length < 2 ? 'fewer than two browsers finish it' : !asked.length ? 'no subtest that two browsers pass' : null;
	if (why) { (left_out[why] ??= []).push(url); continue; }
	const refuse = allowed(dir, file_of(dir, url));
	tests[url] = { asked: asked.length, names: digest(asked), ...(not.length && { not }), ...(refuse.length && { refuse }) };
	const size = (sizes[item] ??= { tests: 0, subtests: 0, 'may be refused': 0 });
	size.tests++, size.subtests += asked.length, size['may be refused'] += !!refuse.length;
}
console.log(versions, sizes, Object.fromEntries(Object.entries(left_out).map(([k, v]) => [k, v.length])));

const file = join(import.meta.dirname, 'tests.json'), now = { commit: pins.suites.wpt.commit, versions, tests, left_out };
if (values.write) writeFileSync(file, `{\n"commit": ${JSON.stringify(now.commit)},\n"versions": ${JSON.stringify(versions)},\n"tests": {\n${Object.entries(tests).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n},\n"left_out": ${JSON.stringify(left_out, null, '\t')}\n}\n`);
else {
	const was = JSON.parse(readFileSync(file, 'utf8')), flat = (x) => ({ ...x.tests, ...Object.fromEntries(Object.entries(x.left_out).flatMap(([why, urls]) => urls.map((u) => [u, why]))) });
	const a = flat(was), b = flat(now), problems = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
	for (const k of problems.slice(0, 40)) console.log(`${k}: listed as ${JSON.stringify(a[k])?.slice(0, 150)}, now ${JSON.stringify(b[k])?.slice(0, 150)}`);
	console.log(problems.length ? `${problems.length} problems` : 'the committed list matches this run');
	process.exitCode = problems.length ? 1 : 0;
}
