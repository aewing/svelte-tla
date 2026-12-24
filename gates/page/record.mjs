// node gates/page/record.mjs FOLDER [--seen FILE]... [--write]
// Makes the committed list from the reports of the suite's own runner: FOLDER/page-BROWSER-PART/report.json.
// The files from run.mjs --engine chrome --seen FILE say what each test uses that may be refused, and how our own run of
// Chrome ends. Without them, that part of the list stays as it is.
// Later files count over earlier ones, so a few tests can be watched again. A test that could not be watched counts for nothing.
// A page that both passed and failed with the names it is asked for now is listed as unsteady, and stays so until those or Chrome change.
// Without --write, compares it with the list already there.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pins, suite } from '../../toolchain/get.mjs';
import { chrome_decides, folders_left_out, item_of } from './folders.mjs';
import { digest, file_of, unsteady } from './list.mjs';
import { missing_files } from './references.mjs';

const {
	values,
	positionals: [folder]
} = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' }, seen: { type: 'string', multiple: true } } });
const dir = suite('wpt'),
	browsers = ['chrome', 'firefox', 'safari'],
	versions = {},
	results = new Map(),
	parts = {};
for (const [path, from] of missing_files(dir)) throw new Error(`the pinned part of the suite lacks ${path}, which ${from} names`);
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

const file = join(import.meta.dirname, 'tests.json'),
	before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { tests: {}, left_out: {} };
const known_file = join(import.meta.dirname, 'chrome-known.json'),
	were_unsteady = new Set(existsSync(known_file) ? JSON.parse(readFileSync(known_file, 'utf8'))[unsteady] : []);
/** Whether something was drawn before a late file came, or a file was asked for before its address changed. The answer
 * depends on how fast the machine is. */
const races = /^\/html\/dom\/render-blocking\/|\/track-element-src-aborted-load\.html$/;
const ends = new Map(),
	seen = values.seen && {},
	no_hands = 'acts on the browser in a way that the gate cannot',
	crashes = 'crashes Chrome';
for (const f of values.seen ?? [])
	for (const [url, s] of Object.entries(JSON.parse(readFileSync(f, 'utf8')))) {
		if (s.used || !seen[url]) seen[url] = s;
		const key = `${url} ${s.names}`;
		if (s.names) (ends.get(key) ?? ends.set(key, new Set()).get(key)).add(s.verdict === 'pass');
	}
const tests = {},
	left_out = {},
	sizes = {},
	known = {},
	unwatched = [];
for (const [url, by] of [...results].sort(([a], [b]) => (a < b ? -1 : 1))) {
	const path = url.slice(1),
		item = item_of(path);
	if (!item) {
		if (!Object.keys(folders_left_out).some((f) => path.startsWith(`${f}/`))) throw new Error(`no item for ${url}`);
		continue;
	}
	const finished = browsers.filter((b) => by[b]?.status === 'OK'),
		votes = new Map();
	for (const b of browsers)
		for (const s of by[b]?.subtests ?? []) {
			const v = votes.get(s.name) ?? votes.set(s.name, new Map()).get(s.name);
			v.set(b, (v.get(b) ?? true) && s.status === 'PASS');
		}
	const passed = (name) => [...votes.get(name).values()].filter(Boolean).length;
	const alone = chrome_decides.some((f) => path.startsWith(`${f}/`)),
		good = (n) => (alone ? votes.get(n).get('chrome') : passed(n) >= 2);
	const asked = [...votes.keys()].filter(good),
		not = [...votes.keys()].filter((n) => !good(n)).sort();
	const why =
		/\.(any|window)?\.?(shared|service)?worker(-module)?\.html$/.test(path) ||
		/\.(any\.(shared|service)?worker(-module)?|worker)\.html/.test(path)
			? 'runs in a worker'
			: alone && !finished.includes('chrome')
				? 'Chrome does not finish it'
				: !alone && finished.length < 2
					? 'fewer than two browsers finish it'
					: !asked.length
						? `no subtest that ${alone ? 'Chrome passes' : 'two browsers pass'}`
						: (seen ? seen[url]?.used?.includes('driver') : before.left_out[no_hands]?.includes(url))
							? no_hands
							: by.chrome?.status === 'CRASH' &&
								  (seen ? /: crash:/.test(seen[url]?.verdict) : before.left_out[crashes]?.includes(url))
								? crashes
								: null;
	if (why) {
		(left_out[why] ??= []).push(url);
		continue;
	}
	file_of(dir, url);
	// A page that Chrome was not watched with, or that crashed it, may be refused for nothing.
	const watched = Array.isArray(seen?.[url]?.used);
	if (seen && !watched) unwatched.push(url);
	const refuse = seen ? (watched ? seen[url].used : []) : (before.tests[url]?.refuse ?? []);
	const names = digest(asked);
	if (
		races.test(url) ||
		ends.get(`${url} ${names}`)?.size === 2 ||
		(before.versions?.chrome === versions.chrome && were_unsteady.has(url) && before.tests[url]?.names === names)
	)
		(known[unsteady] ??= []).push(url);
	else if (watched && seen[url].verdict !== 'pass') {
		const statuses = new Map((by.chrome?.subtests ?? []).map((s) => [s.name, s.status]));
		// Without a wrong subtest, some are missing, or there is another end.
		const wrong = seen[url].failed.length ? seen[url].failed : asked,
			only_here = seen[url].failed.length
				? wrong.some((n) => statuses.get(n) === 'PASS')
				: wrong.every((n) => statuses.get(n) === 'PASS');
		const cause =
			by.chrome?.status !== 'OK' || !only_here
				? "Chrome fails this in the suite's own runner too"
				: refuse.includes('network')
					? "needs the suite's server"
					: 'only fails here';
		(known[cause] ??= []).push(url);
	}
	tests[url] = { asked: asked.length, names, ...(not.length && { not }), ...(refuse.length && { refuse }) };
	const size = (sizes[item] ??= { tests: 0, subtests: 0, 'may be refused': 0 });
	(size.tests++, (size.subtests += asked.length), (size['may be refused'] += !!refuse.length));
}
console.log(
	versions,
	Object.fromEntries(Object.entries(known).map(([k, v]) => [k, v.length])),
	sizes,
	Object.fromEntries(Object.entries(left_out).map(([k, v]) => [k, v.length]))
);
if (unwatched.length)
	(console.log(`Chrome was not watched running these ${unwatched.length}. Run it again with the new list:`),
		console.log(unwatched.join('\n')));

const now = { commit: pins.suites.wpt.commit, versions, tests, left_out };
if (values.write && seen) writeFileSync(known_file, JSON.stringify(known, null, '\t') + '\n');
if (values.write)
	writeFileSync(
		file,
		`{\n"commit": ${JSON.stringify(now.commit)},\n"versions": ${JSON.stringify(versions)},\n"tests": {\n${Object.entries(tests)
			.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
			.join(',\n')}\n},\n"left_out": ${JSON.stringify(left_out, null, '\t')}\n}\n`
	);
else {
	const was = before,
		flat = (x) => ({
			...x.tests,
			...Object.fromEntries(Object.entries(x.left_out).flatMap(([why, urls]) => urls.map((u) => [u, why])))
		});
	const a = flat(was),
		b = flat(now),
		problems = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
	for (const k of problems.slice(0, 40))
		console.log(`${k}: listed as ${JSON.stringify(a[k])?.slice(0, 150)}, now ${JSON.stringify(b[k])?.slice(0, 150)}`);
	console.log(problems.length ? `${problems.length} problems` : 'the committed list matches this run');
	process.exitCode = problems.length ? 1 : 0;
}
