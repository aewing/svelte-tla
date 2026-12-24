// node idna.mjs
// Writes 17-idna.js: what names of hosts turn each character into, and what kind of character each is, as Unicode's IDNA
// says it. Node.js has those tables, and this finds them out by asking about every character next to others.
import { writeFileSync } from 'node:fs';
import { domainToASCII, domainToUnicode } from 'node:url';

const ok = (s) => domainToASCII(s) !== '';
// Next to each of these, some characters are fine that are not next to others: writing goes the other way, or joins.
const around = [
	['a', 'a'],
	['\u05d0', '\u05d0'],
	['\u0628', '\u0628'],
	['\u0915\u094d', '\u0937'],
	['\u05d0\u0660', '\u05d0'],
	['', ''],
	['', '\u05d0']
];
/** What a character turns into: itself, another text, nothing, or undefined if no host may have it. */
function mapped(s) {
	for (const [a, b] of around) {
		const whole = domainToUnicode(a + s + b);
		if (whole !== '' && whole.startsWith(a) && whole.endsWith(b)) return whole.slice(a.length, whole.length - b.length);
	}
	// A mark can become one with the letter before it.
	return ok(`a${s}`) || ok(`\u05d0${s}`) ? s : undefined;
}
const spans = [],
	kinds = { r: [], a: [], e: [], n: [], o: [], m: [], v: [], j: [], k: [], t: [] };
const add = (kind, c) => {
	const list = kinds[kind],
		l = list.at(-1);
	if (l && l[1] === c - 1) l[1] = c;
	else list.push([c, c]);
};
/** Whether a label holds in a host that also has one from right to left. */
const beside = (label) => ok(`\u05d0.${label}`);
let last;
for (let c = 0x21; c <= 0x10ffff; c++) {
	if (c >= 0xd800 && c < 0xe000) {
		c = 0xdfff;
		continue;
	}
	if (c < 0x80 && /[%/:<>?@[\\\]^|#.]/.test(String.fromCharCode(c))) continue;
	const s = String.fromCodePoint(c),
		to = c < 0x80 ? s.toLowerCase() : mapped(s);
	if (to === s) {
		if (/\p{M}/u.test(s)) add('m', c);
		const l = beside(`${s}a`),
			r = !l && beside(`${s}\u05d0`),
			after_l = beside(`a${s}`),
			after_r = beside(`\u05d0${s}`);
		if (r) add('r', c);
		else if (after_l && after_r) add(beside(`\u05d0\u0660${s}`) ? 'n' : 'e', c);
		else if (after_r) add('a', c);
		else if (!after_l) add('o', c);
		if (c >= 0x300) {
			if (ok(`\u0915${s}\u200d`) || ok(`\u05d0${s}\u200d`)) add('v', c);
			else {
				if (ok(`${s}\u200c\u0627`) || ok(`${s}\u200c\u1820`)) add('j', c);
				if (ok(`\u0628\u200c${s}`) || ok(`\u1820\u200c${s}`)) add('k', c);
				if (ok(`\u0628${s}\u200c\u0627`) && !ok(`${s}\u200c\u0627`)) add('t', c);
			}
		}
	}
	const what = c < 0x80 || to === s || c === 0x200c || c === 0x200d ? undefined : (to ?? '!');
	if (what === undefined) {
		last = undefined;
		continue;
	}
	const points = what === '!' ? [] : [...what].map((x) => x.codePointAt(0)),
		step = points.length === 1 ? points[0] - c : undefined;
	if (last && last.to === c - 1 && (what === '!' ? last.bad : step !== undefined && last.step === step)) {
		last.to = c;
		continue;
	}
	last = { from: c, to: c, bad: what === '!', step, points };
	spans.push(last);
}
const out = [],
	n36 = (x) => x.toString(36);
for (let i = 0; i < spans.length; i++) {
	const s = spans[i];
	let j = i;
	while (
		s.from === s.to &&
		s.step === 1 &&
		spans[j + 1]?.from === spans[j].from + 2 &&
		spans[j + 1].to === spans[j + 1].from &&
		spans[j + 1].step === 1
	)
		j++;
	if (j > i + 1) {
		out.push(`${n36(s.from)}-${n36(spans[j].from)}~`);
		i = j;
		continue;
	}
	out.push(
		`${n36(s.from)}${s.to > s.from ? `-${n36(s.to)}` : ''}${s.bad ? '!' : s.step !== undefined ? `${s.step < 0 ? '<' : '>'}${n36(Math.abs(s.step))}` : `=${s.points.map(n36).join('+')}`}`
	);
}
const lines = (list) => list.join(' ').replace(/(.{1,150})(?: |$)/g, '\t$1\n');
writeFileSync(
	new URL('17-idna.js', import.meta.url),
	`// What names of hosts turn each character into, from Unicode ${process.versions.unicode}. Made by idna.mjs. Numbers are in base 36.
// \`a-b!\` cannot be used, \`a-b>n\` and \`a-b<n\` move by n, \`a-b~\` moves every second one by one, and \`a=x+y\` becomes those.
const idna_table = \`\n${lines(out)}\`;
// Kinds of characters. r: written from right to left. a: Arabic digits. e: European digits. n: marks without a width. o: any
// other that is not written from left to right. m: marks. v: viramas. j and k: join with the next or the one before. t: do
// not stop others from joining.
const idna_kinds = {
	__proto__: null,
${Object.entries(kinds)
	.map(
		([k, list]) =>
			`\t${k}: \`\n${lines(list.map(([a, b]) => (a === b ? n36(a) : `${n36(a)}-${n36(b)}`)))
				.replace(/^/gm, '\t')
				.replace(/\t$/, '')}\t\``
	)
	.join(',\n')}
};
`
);
console.log(
	out.length,
	Object.entries(kinds)
		.map(([k, l]) => `${k} ${l.length}`)
		.join(', ')
);
