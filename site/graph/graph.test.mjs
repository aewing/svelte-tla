// What the first page shows of a search is what the check printed, and nothing else.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { path_to } from '../src/js/steps.js';
import { checkout, depths, double_click, fixed, seats } from './draw.js';

const site = join(import.meta.dirname, '..'),
	read = (path) => readFileSync(join(site, path), 'utf8'),
	printed = (name) => read(`outputs/${name}.txt`),
	/** The last line with counts, as numbers. */
	counts = (text) =>
		/([\d,]+) states, ([\d,]+) steps/
			.exec(text)
			.slice(1)
			.map((n) => +n.replaceAll(',', ''));

for (const [name, search, result] of [
	['Checkout', checkout, 'Violated'],
	['Fixed', fixed, 'Verified']
])
	test(`the drawing of ${name} has as many states as the check printed`, () => {
		assert.deepEqual([search.states, search.steps], counts(printed(name)));
		assert.equal(search.parent.length, search.states);
		assert.match(printed(name).split('\n')[1], new RegExp(`${result} `));
		assert.equal(search.verdict, result.toLowerCase());
		search.parent.forEach((from, i) => assert.ok(i === 0 || from < i, `state ${i} was found from ${from}`));
	});

test('the way to the bug has the steps that the check printed', () => {
	const lines = path_to(checkout, checkout.way.at(-1)).flatMap(([first, ...rest], i) => [
		`  ${i + 1}. ${first}`,
		...rest.map((text) => `     in the same task, ${text}`)
	]);
	assert.ok(printed('Checkout').includes(`\n${lines.join('\n')}\n\n`), lines.join('\n'));
});
test('no state is closer to the start in which the rule is broken', () => {
	const depth = depths(checkout.parent),
		end = checkout.way.at(-1);
	assert.equal(checkout.charged[end], 2);
	checkout.charged.forEach((n, i) => assert.ok(n < 2 || depth[i] >= depth[end]));
});
test('the fixed checkout never charges twice', () => assert.ok(fixed.charged.every((n) => n < 2)));
test('a double-click test does not get to the bug', () => {
	assert.equal(path_to(checkout, double_click.at(-1)).at(-1)[0], 'submit answers: true');
	assert.ok(double_click.every((i) => checkout.charged[i] < 2));
});
test('two dots are never in the same place', () => {
	const seen = new Set(seats.map(({ r, angle }) => `${(r * Math.cos(angle)).toFixed(0)} ${(r * Math.sin(angle)).toFixed(0)}`));
	assert.equal(seen.size, checkout.states);
});
test('the numbers in the spec are at the parts that the notes are about', () => {
	const marks = /"Checkout\.spec\.ts".*?"(1: [^"]+)"/.exec(read('src/index.njk'))[1],
		lines = read('../examples/guide/Checkout.spec.ts').split('\n');
	const starts = [...marks.matchAll(/\d+: (\d+)-(\d+)/g)].map(([, from, to]) => [
		lines[from - 1].trim(),
		lines[to - 1].trimEnd()
	]);
	assert.deepEqual(starts, [
		['props: {', '\t},'],
		['ghost: { charged: 0 },', '\t},'],
		['invariants: {', '\t}']
	]);
});
