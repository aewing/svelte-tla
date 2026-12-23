// node gates/svelte/record.mjs SVELTE_CHECKOUT OUT SETTING=REPORT.json ...   (with SETTING's REPORT.json.unhandled beside it)
// Turns reports from Svelte's own test runner into the committed list, and compares them with the one already there.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pins } from '../../toolchain/get.mjs';
import {
	canary_passes,
	canary_samples,
	compiler_only,
	fails_in_svelte,
	is_canary,
	one_fewer_by_chance,
	settings
} from './list.mjs';

const [checkout, out, ...reports] = process.argv.slice(2),
	root = resolve(checkout, 'packages/svelte'),
	problems = [];
const { version, commit } = pins.suites.svelte,
	found = { version, commit, settings: {} };
if (!reports.length) throw new Error('no reports given');

for (const report of reports) {
	const [setting, path] = report.split('='),
		files = {},
		seen = new Set();
	if (!settings.includes(setting)) throw new Error(`unknown setting ${setting}`);
	for (const error of JSON.parse(readFileSync(`${path}.unhandled`, 'utf8')))
		problems.push(`${setting}: an error outside of any test: ${error}`);
	for (const result of JSON.parse(readFileSync(path, 'utf8')).testResults) {
		const name_of_file = relative(root, result.name);
		if (name_of_file.startsWith('..')) throw new Error(`outside the package: ${result.name}`);
		if (compiler_only.some((p) => p.test(name_of_file))) continue;
		if (!result.assertionResults.length) problems.push(`${setting} ${name_of_file}: no tests ran: ${result.message}`);
		const tests = (files[name_of_file] ??= { pass: {}, fail: {}, skip: {}, fails_in_svelte: {} });
		for (const t of result.assertionResults) {
			let name = [...t.ancestorTitles, t.title].filter(Boolean).join(' > ');
			// A shard with nothing to do adds a placeholder.
			if (name.startsWith('[SKIP] ')) continue;
			// Svelte has a few tests with the same name in one file. Later ones get a number, in the order they run.
			const base = name;
			for (let n = 2; seen.has(`${name_of_file}|${name}`); n++) name = `${base} #${n}`;
			seen.add(`${name_of_file}|${name}`);
			let state = { passed: 'pass', failed: 'fail', skipped: 'skip' }[t.status];
			if (!state) {
				problems.push(`${setting} ${name_of_file}: ${name} did not finish: ${t.status}`);
				continue;
			}
			if (state === 'fail' && fails_in_svelte.includes(`${setting}|${name_of_file}|${name}`)) state = 'fails_in_svelte';
			const wrong = is_canary(name) ? state !== (canary_passes(name, setting) ? 'pass' : 'fail') : state === 'fail';
			if (wrong) problems.push(`${setting} ${name_of_file}: ${name}: ${state}: ${t.failureMessages?.[0]?.split('\n')[0]}`);
			if (state === 'pass' && !Number.isInteger(t.meta?.checks))
				problems.push(`${setting} ${name_of_file}: ${name}: checks were not counted`);
			// The page's variants make 102 checks, or 101. The server's makes one, or none.
			if (state === 'pass' && one_fewer_by_chance.test(name) && [101, 0].includes(t.meta?.checks)) t.meta.checks++;
			// Of a failure, only the kind of error is kept.
			tests[state][name] =
				state === 'pass' ? (t.meta?.checks ?? null) : state === 'skip' ? null : /^\w+/.exec(t.failureMessages[0])?.[0];
		}
	}
	for (const { file, name } of canary_samples) {
		if (
			files[file] &&
			![...seen].some(
				(s) =>
					s.startsWith(`${file}|`) &&
					s
						.slice(file.length + 1)
						.split(' > ')
						.at(-1)
						.split(' (')[0] === name
			)
		)
			problems.push(`${setting}: ${file}: ${name} did not run`);
	}
	for (const [file, tests] of Object.entries(files))
		if (!Object.keys(tests.fail).some(is_canary)) problems.push(`${setting}: ${file} has no planted mistake`);
	for (const tests of Object.values(files)) {
		for (const state of Object.keys(tests)) {
			tests[state] = Object.fromEntries(Object.entries(tests[state]).sort(([a], [b]) => (a < b ? -1 : 1)));
			if (!Object.keys(tests[state]).length) delete tests[state];
		}
	}
	found.settings[setting] = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
	const sum = (k) => Object.values(files).reduce((n, t) => n + Object.keys(t[k] ?? {}).length, 0);
	const idle = Object.entries(files).flatMap(([f, t]) =>
		Object.entries(t.pass ?? {})
			.filter(([, n]) => n === 0)
			.map(([n]) => `${f}: ${n}`)
	);
	console.log(
		`${idle.length} passing tests make no check${idle
			.map((n) => `\n    ${n}`)
			.slice(0, 30)
			.join('')}`
	);
	console.log(
		`${setting}: ${Object.keys(files).length} files, ${sum('pass')} pass, ${sum('fail')} fail, ${sum('skip')} skipped by Svelte, ${sum('fails_in_svelte')} fail in Svelte itself`
	);
}
writeFileSync(out, JSON.stringify(found, null, '\t') + '\n');

const committed = join(import.meta.dirname, 'tests.json');
if (!existsSync(committed)) problems.push('gates/svelte/tests.json is not committed yet');
else {
	const old = JSON.parse(readFileSync(committed, 'utf8'));
	if (old.commit !== commit) problems.push(`the committed list is for ${old.commit}`);
	const flat = (files = {}) =>
		new Set(
			Object.entries(files).flatMap(([f, tests]) =>
				Object.entries(tests).flatMap(([state, names]) =>
					Object.entries(names).map(([n, detail]) => `${state} ${f} ${n} (${detail})`)
				)
			)
		);
	for (const setting of Object.keys(found.settings)) {
		const before = flat(old.settings[setting]),
			now = flat(found.settings[setting]);
		for (const t of before.difference(now)) problems.push(`${setting}: only in the committed list: ${t}`);
		for (const t of now.difference(before)) problems.push(`${setting}: only in this run: ${t}`);
	}
}
for (const p of problems.slice(0, 40)) console.log(p);
console.log(problems.length ? `${problems.length} problems` : 'the committed list matches this run');
process.exitCode = problems.length ? 1 : 0;
