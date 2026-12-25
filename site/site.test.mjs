// The numbers on the pages are those of the README, and the marks in code and tables are where they belong.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { changed } from './changed.js';
import events from './src/_data/events.js';
import explorer from './src/_data/explorer.js';
import today from './src/_data/today.js';
import { tables } from './tables.js';

const read = (path) => readFileSync(join(import.meta.dirname, path), 'utf8'),
	readme = read('../README.md'),
	trust = readme.slice(readme.indexOf('## How far to trust it'), readme.indexOf('## Questions')),
	numbers = (text) => text.match(/\d[\d,]*\d/g) ?? [],
	section = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

test('each picture in the README is there', () => {
	for (const [, path] of readme.matchAll(/!\[[^\]]*\]\((?!https?:)([^)]+)\)/g))
		assert.ok(existsSync(join(import.meta.dirname, '..', path)), path);
});

test('the numbers of tests are those in the README', () => {
	const known = new Set(numbers(trust));
	const pages = {
		status: [4, 5, 7, 10].map((part) => today[part].replace(/test262|parts [\d, and]+/g, '')).join('\n'),
		supported: section(read('src/supported.md'), '| Tests ', '\n\n').replaceAll('test262', ''),
		home: section(read('src/index.njk'), 'How far to trust it', '</section>').replace(/<[^>]+>/g, '')
	};
	for (const [page, text] of Object.entries(pages)) {
		assert.ok(numbers(text).length > 1, `${page} has numbers`);
		for (const n of numbers(text)) assert.ok(known.has(n), `${page} says ${n}, and the README does not`);
	}
});
test('the README shows what the checks printed', () => {
	for (const name of ['Checkout', 'Fixed']) assert.ok(readme.includes(read(`outputs/${name}.txt`).trimEnd()), name);
	assert.ok(readme.includes(read('../examples/guide/Checkout.spec.ts').trimEnd()));
});
test('the events on the page are those that the engine brings about', () => {
	const steps = read('../engine/check/01-steps.js'),
		known = (name) => steps.match(new RegExp(`const ${name} = set_of\\(\\s*'([^']+)'`))[1].split(' '),
		brought = [...known('brought'), ...known('with_keys_brought')],
		names = (groups) => groups.flatMap((group) => group.names);
	assert.deepEqual([...names(events.tried), ...events.svelte].sort(), brought.sort());
	for (const name of names(events.missing)) assert.ok(!brought.includes(name), `${name} is tried`);
	for (const name of events.svelte) assert.ok(read('src/supported.md').includes(`\`${name}\``), name);
});
test('the checkout without the rule has the same steps', () => {
	const props = (name) => read(`../examples/guide/${name}.spec.ts`).match(/props: \{[\s\S]*?\n\t\}/)[0],
		spec = read('../examples/guide/CheckoutWithoutRule.spec.ts');
	assert.equal(props('CheckoutWithoutRule'), props('Checkout'));
	assert.match(spec, /'\.\/Checkout\.svelte'/);
	assert.doesNotMatch(spec, /invariants|atMost|never/);
	assert.match(read('outputs/CheckoutWithoutRule.txt'), /^✓ Verified/m);
	assert.match(explorer.whole, /^(\d+|\d{1,3}(,\d{3})+)$/);
});
test('lines that are not in the other file are marked', () => {
	assert.deepEqual(changed('a\nb\nc', 'a\nb\nc'), []);
	assert.deepEqual(changed('a\nb\nc', 'a\nx\nc\ny'), [2, 4]);
	assert.deepEqual(changed('a\nb', '\ta\nb\nb'), [3]);
});
test('each cell has the name of its column', () => {
	const html = tables(
		'<table><thead><tr><th>A</th><th><code>B</code></th></tr></thead><tbody><tr><td>1</td><td></td></tr><tr><td>3</td><td>4</td></tr></tbody></table>'
	);
	assert.deepEqual(
		[...html.matchAll(/<td role="cell" data-name="([^"]*)">(.*?)<\/td>/g)].map((m) => m.slice(1)),
		[
			['A', '<div>1</div>'],
			['B', ''],
			['A', '<div>3</div>'],
			['B', '<div>4</div>']
		]
	);
	assert.equal(html.match(/role="row"/g).length, 3);
});
test('there is a picture of each step in Chrome, and one before', () => {
	const steps = read('outputs/Checkout.txt').match(/^ {2}\d+\. /gm).length;
	for (let i = 0; i <= steps; i++) assert.ok(existsSync(join(import.meta.dirname, `src/images/recording/${i}.png`)), `${i}`);
});

test('the picture for shared links is there, in the size that the page says', () => {
	const base = read('src/_includes/base.njk'),
		said = (name) => new RegExp(`property="og:image${name}" content="([^"]+)"`).exec(base)[1],
		picture = readFileSync(join(import.meta.dirname, 'src', said('').split('/svelte-tla/')[1]));
	assert.equal(picture.toString('latin1', 1, 4), 'PNG');
	assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [+said(':width'), +said(':height')]);
});
