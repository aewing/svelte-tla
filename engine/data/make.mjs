// node engine/data/make.mjs [--check]
// Makes unicode.bin, what the engine knows about characters, from this Node's V8. The names of the properties and the
// sequences of emoji come from test262. With --check, says whether the file is what it would make.
//
// The file is a list of whole numbers, each in groups of 7 bits, the lowest first. All but the last byte of a number have
// their highest bit set. The parts are, in order, with lists starting with how long they are:
//   lower, upper     for each character that changes: distance from the one before, and the characters that it becomes
//   fold             for each character that matches others when case does not matter: distance, and the lowest of them
//   canonical        for each character that has parts: distance, and all its parts
//   compatible       the same for its compatible parts, if they are others
//   order            for each combining character that takes part in reordering: distance, and its place in the order
//   pairs            first, second and what they are together
//   sets             ranges, as the distance from the end of the one before, and the length less one
//   names            length, ASCII characters, and the number of the set
//   sequences        length, characters, and for each a list of strings, each a list of characters
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { suite } from '../../toolchain/get.mjs';

const file = join(import.meta.dirname, 'unicode.bin'),
	out = [],
	put = (...list) => {
		for (let n of list) {
			for (; n > 127; n = Math.floor(n / 128)) out.push((n % 128) | 128);
			out.push(n);
		}
	};
const points = (s) => Array.from(s, (c) => c.codePointAt(0)),
	all = [];
for (let c = 0; c < 0x110000; c++) if (c < 0xd800 || c > 0xdfff) all.push(c);
/** Writes a map from characters to lists. */
const put_map = (entries, write) => {
	let before = 0;
	put(entries.length);
	for (const [c, v] of entries) {
		put(c - before);
		before = c;
		write(v);
	}
};
const put_list = (list) => put(list.length, ...list);
const changed = (f) =>
	all
		.map((c) => [c, f(String.fromCodePoint(c))])
		.filter(([c, s]) => s !== String.fromCodePoint(c))
		.map(([c, s]) => [c, points(s)]);

const lower = changed((s) => s.toLowerCase()),
	upper = changed((s) => s.toUpperCase());
put_map(lower, put_list);
put_map(upper, put_list);

// Which characters match each other is asked of V8, for all that case mapping connects.
const near = new Map(),
	connect = (a, b) => {
		for (const [x, y] of [
			[a, b],
			[b, a]
		])
			(near.get(x) ?? near.set(x, new Set()).get(x)).add(y);
	};
for (const [c, to] of [...lower, ...upper]) if (to.length === 1) connect(c, to[0]);
// These are connected by case folding alone.
for (const c of all) {
	const f = points(String.fromCodePoint(c).toLowerCase().toUpperCase());
	if (f.length === 1 && f[0] !== c) connect(c, f[0]);
}
connect(0x1e9e, 0xdf);
connect(0xfb05, 0xfb06);
for (const a of [0x1fd3, 0x1fe3]) connect(a, a === 0x1fd3 ? 0x390 : 0x3b0);
const fold = [],
	done = new Set();
for (const c of [...near.keys()].sort((a, b) => a - b)) {
	if (done.has(c)) continue;
	const group = new Set([c]);
	for (const x of group) for (const y of near.get(x)) group.add(y);
	const left = [...group].sort((a, b) => a - b);
	for (const x of left) {
		if (done.has(x)) continue;
		const same = new RegExp(`^[\\u{${x.toString(16)}}]$`, 'iu');
		for (const y of left)
			if (!done.has(y) && same.test(String.fromCodePoint(y))) {
				done.add(y);
				if (y !== x) fold.push([y, x]);
			}
	}
}
// None of these may match a character that was not looked at.
const looked_at = new RegExp(`[${[...near.keys()].map((c) => `\\u{${c.toString(16)}}`).join('')}]`, 'iu');
for (const c of all)
	if (!near.has(c) && looked_at.test(String.fromCodePoint(c))) throw new Error(`U+${c.toString(16)} was left out`);
fold.sort(([a], [b]) => a - b);
put_map(fold, (v) => put(v));

const hangul = (c) => c >= 0xac00 && c <= 0xd7a3,
	canonical = changed((s) => s.normalize('NFD')).filter(([c]) => !hangul(c)),
	parts = new Map(canonical);
put_map(canonical, put_list);
put_map(
	changed((s) => s.normalize('NFKD')).filter(([c, v]) => !hangul(c) && String(v) !== String(parts.get(c))),
	put_list
);

// Two combining characters change places if the first belongs after the second. That is all that can be seen of their classes.
const after = (a, b) => {
	const s = String.fromCodePoint(0x61, a, b).normalize('NFD');
	return s === String.fromCodePoint(0x61, b, a) && a !== b;
};
const marks = all.filter((c) => !parts.has(c) && /\p{M}/u.test(String.fromCodePoint(c))),
	movable = marks.filter((c) => after(0x345, c) || after(c, 0x334) || c === 0x345),
	classes = [];
for (const c of movable) {
	let i = 0;
	while (i < classes.length && after(c, classes[i][0])) i++;
	if (i < classes.length && !after(classes[i][0], c)) classes[i].push(c);
	else classes.splice(i, 0, [c]);
}
const order = classes.flatMap((list, i) => list.map((c) => [c, i + 1])).sort(([a], [b]) => a - b);
put_map(order, (v) => put(v));

const pairs = [];
for (const [c, v] of canonical) {
	if (v.length < 2 || String.fromCodePoint(c).normalize('NFC') !== String.fromCodePoint(c)) continue;
	const first = points(String.fromCodePoint(...v.slice(0, -1)).normalize('NFC'));
	if (first.length !== 1) throw new Error(`U+${c.toString(16)} is not a pair`);
	pairs.push([first[0], v.at(-1), c]);
}
put(pairs.length, ...pairs.flat());

const folder = join(suite('test262'), 'test/built-ins/RegExp/property-escapes/generated'),
	names = new Set(),
	sequences = [];
for (const f of readdirSync(folder))
	if (f.endsWith('.js'))
		for (const [, name] of readFileSync(join(folder, f), 'utf8').matchAll(/"\\\\p\{([^}]+)\}"/g))
			names.add(
				name
					.replace(/^(General_Category|gc)=/, 'gc=')
					.replace(/^(Script|sc)=/, 'sc=')
					.replace(/^(Script_Extensions|scx)=/, 'scx=')
			);
for (const f of readdirSync(join(folder, 'strings')).sort()) {
	if (f.includes('-negative-')) continue;
	const text = readFileSync(join(folder, 'strings', f), 'utf8'),
		name = f.replace('.js', ''),
		whole = new RegExp(`^\\p{${name}}$`, 'v');
	const list = [
		...text.slice(text.indexOf('matchStrings: ['), text.indexOf(']', text.indexOf('matchStrings: ['))).matchAll(/"([^"]+)"/g)
	].map(([, s]) =>
		s.replace(/\\u\{(\w+)\}|\\u(\w{4})|\\x(\w\w)/g, (_, a, b, c) => String.fromCodePoint(parseInt(a ?? b ?? c, 16)))
	);
	for (const s of list) if (!whole.test(s)) throw new Error(`${name} does not match ${s}`);
	sequences.push([name, list]);
}
const blocks = [
	[0, 0xd800],
	[0xe000, 0x10000],
	[0x10000, 0x110000]
].map(([from, to]) => {
	let s = '';
	for (let c = from; c < to; c += 4096)
		s += String.fromCodePoint(...Array.from({ length: Math.min(4096, to - c) }, (_, i) => c + i));
	return { from, s, step: from === 0x10000 ? 2 : 1 };
});
const sets = [],
	by_text = new Map(),
	listed = [];
for (const name of [...names].sort()) {
	const re = new RegExp(`\\p{${name}}+`, 'gu'),
		one = new RegExp(`^\\p{${name}}$`, 'u'),
		ranges = [],
		add = (from, to) => {
			if (ranges.length && ranges.at(-1)[1] === from) ranges.at(-1)[1] = to;
			else ranges.push([from, to]);
		};
	const scan = ({ from, s, step }) => {
		for (const m of s.matchAll(re)) add(from + m.index / step, from + (m.index + m[0].length) / step);
	};
	scan(blocks[0]);
	for (let c = 0xd800; c < 0xe000; c++) if (one.test(String.fromCharCode(c))) add(c, c + 1);
	scan(blocks[1]);
	scan(blocks[2]);
	const key = JSON.stringify(ranges);
	if (!by_text.has(key)) {
		by_text.set(key, sets.length);
		sets.push(ranges);
	}
	listed.push([name, by_text.get(key)]);
}
put(sets.length);
for (const ranges of sets) {
	let end = 0;
	put(ranges.length);
	for (const [from, to] of ranges) {
		put(from - end, to - from - 1);
		end = to;
	}
}
put(listed.length);
for (const [name, set] of listed) put(...[name.length, ...points(name)], set);
put(sequences.length);
for (const [name, list] of sequences) {
	put(name.length, ...points(name), list.length);
	for (const s of list) put_list(points(s));
}

const bytes = Buffer.from(out);
console.log(
	`Unicode ${process.versions.unicode}: ${lower.length} lower, ${upper.length} upper, ${fold.length} fold, ${canonical.length} canonical, ${classes.length} classes, ${pairs.length} pairs, ${sets.length} sets, ${listed.length} names, ${sequences.map(([n, l]) => `${n} ${l.length}`).join(', ')}, ${bytes.length} bytes`
);
if (!process.argv.includes('--check')) writeFileSync(file, bytes);
else if (!bytes.equals(readFileSync(file))) {
	console.log('the file is another');
	process.exitCode = 1;
}
