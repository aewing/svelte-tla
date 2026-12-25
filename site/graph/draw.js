/** Draws the searches that record.mjs recorded. Every dot is a state that the engine visited, and every line a step that led to it. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name) => JSON.parse(readFileSync(join(import.meta.dirname, `${name}.json`), 'utf8'));
export const checkout = read('Checkout'),
	fixed = read('Fixed');

const short = (n) => String(Math.round(n * 10) / 10);
const at = (r, angle) => [r * Math.cos(angle), r * Math.sin(angle)];
const text = ([x, y]) => `${short(x)} ${short(y)}`;

/** How many steps each state is from the start. */
export function depths(parent) {
	const depth = [0];
	// A state is found from an earlier one.
	for (let i = 1; i < parent.length; i++) depth[i] = depth[parent[i]] + 1;
	return depth;
}

/** A place for each state: the ring says how many steps it takes to get there, and a state is close to the one that it was found from. */
export function places(parent, radii, turn = 0) {
	const depth = depths(parent),
		children = parent.map(() => []),
		angle = [];
	for (let i = 1; i < parent.length; i++) children[parent[i]].push(i);
	// The further in a ring is, the more of the circle a dot on it needs.
	const share = parent.map((_, i) => (children[i].length ? 0 : 1 / Math.max(radii[depth[i]], radii.at(-1) / 6))),
		all = share.reduce((a, b) => a + b);
	let used = 0;
	const visit = (i) => {
		if (!children[i].length) {
			used += share[i];
			return (angle[i] = turn + (2 * Math.PI * (used - share[i] / 2)) / all);
		}
		const list = children[i].map(visit);
		return (angle[i] = (list[0] + list.at(-1)) / 2);
	};
	visit(0);
	return parent.map((_, i) => ({ depth: depth[i], r: radii[depth[i]], angle: angle[i] }));
}

/** From one place to another, first outwards and then around. */
function curve(a, b) {
	const middle = (a.r + b.r) / 2;
	return `M${text(at(a.r, a.angle))}C${text(at(middle, a.angle))} ${text(at(middle, b.angle))} ${text(at(b.r, b.angle))}`;
}

export const radii = [0, 13, 28, 172, 256];
/** So that the way to the bug goes up and to the right. */
const turn = 0.35;
export const seats = places(checkout.parent, radii, turn);

/** The states of a test that clicks Pay twice while the server is slow. The second click changes nothing. */
export const double_click = (() => {
	const waiting = checkout.parent.findIndex((from, i) => from === 3 && checkout.open[i] === 1),
		answered = checkout.parent.findIndex(
			(from, i) => from === waiting && checkout.told[checkout.by[i]].join() === 'submit answers: true'
		);
	return [0, 1, 3, waiting, answered];
})();

const kind = (i) => `n${checkout.charged[i]}${checkout.gone[i] ? ' gone' : ''}`;
const size = (i) => (checkout.parent.includes(i) && i ? 5.5 : 3.8);
const line = (i, name = 'e') => `<path class="${name}" d="${curve(seats[checkout.parent[i]], seats[i])}"/>`;
const dot = (i, more = '') => {
	const [x, y] = at(seats[i].r, seats[i].angle);
	return `<circle class="${kind(i)}${more}" cx="${short(x)}" cy="${short(y)}" r="${size(i)}"/>`;
};
const rings = radii
	.slice(2)
	.map((r) => `<circle class="ring" r="${r}"/>`)
	.join('');

/** The whole search. The script on the page shows it state by state, and without the script all of it is there. */
export function search() {
	const { parent, more, way } = checkout,
		all = parent.map((_, i) => i).slice(1),
		[x, y] = at(seats[way.at(-1)].r, seats[way.at(-1)].angle);
	return `<svg class="graph" viewBox="-276 -276 552 552" role="img" aria-label="The ${parent.length} states of the checkout that the check visited, in rings around the start. The way to the state in which the customer is charged twice is lit.">
<g class="rings">${rings}</g>
<g class="more">${more.map(([a, b]) => `<path class="m" data-n="${Math.max(a, b)}" d="${curve(seats[a], seats[b])}"/>`).join('')}</g>
<g class="lines">${all.map((i) => line(i)).join('')}</g>
<g class="way">${way
		.slice(1)
		.map((i) => line(i, `w n${checkout.charged[i]}`))
		.join('')}</g>
<g class="dots">${parent.map((_, i) => dot(i)).join('')}</g>
<circle class="here" r="11" cx="${short(x)}" cy="${short(y)}"/>
<text class="flag" x="${short(x + 17)}" y="${short(y - 12)}">charged twice</text>
</svg>`;
}

/** All states of the checkout as a field of dots, from the top down: first those of a test, then those that the check visited until it
 * found the bug, and then the rest, which it visits if there is no rule. */
export function field(test, found, all, rows, name) {
	const columns = Math.ceil(all / rows),
		/** The first `n` dots: whole columns, and a part of the next. */
		first = (n, kind) => {
			const whole = Math.floor(n / rows),
				rest = n % rows;
			return `<path class="${kind}" fill="url(#${name}-${kind})" d="M0 0H${(whole + (rest ? 1 : 0)) * 10}V${(rest || rows) * 10}H${whole * 10}${rest ? `V${rows * 10}` : ''}H0Z"/>`;
		},
		kinds = [
			['rest', all],
			['n0', found],
			['n1', test]
		],
		n = (x) => x.toLocaleString('en');
	return `<svg class="field ${name}" viewBox="0 0 ${columns * 10} ${rows * 10}" role="img" aria-label="${n(all)} dots, one for each state of the checkout. The ${test} of the test and the ${found} that the check needed to find the bug are lit."><defs>${kinds.map(([kind]) => `<pattern id="${name}-${kind}" width="10" height="10" patternUnits="userSpaceOnUse"><rect class="ground" width="10" height="10"/><circle class="${kind}" cx="5" cy="5" r="${kind === 'rest' ? 2.6 : 3.4}"/></pattern>`).join('')}</defs>${kinds.map(([kind, count]) => first(count, kind)).join('')}</svg>`;
}

/** The search of the fixed checkout, as a picture of its own. It has colours of its own because it is always on a dark ground. */
export function bloom() {
	const { parent, charged, gone } = fixed,
		last = Math.max(...depths(parent)),
		seats = places(
			parent,
			Array.from({ length: last + 1 }, (_, d) => 485 * (d / last) ** 0.85),
			-1.2
		),
		groups = {};
	parent.forEach((_, i) => {
		const [x, y] = at(seats[i].r, seats[i].angle);
		(groups[`${Math.min(charged[i], 1)}${gone[i]}`] ??= []).push(`M${text([x, y])}h0`);
	});
	const colour = ['#5ee0bb', '#ffc56b'];
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" fill="none" stroke-linecap="round">
<path stroke="#5ee0bb" stroke-opacity=".13" d="${parent.map((from, i) => (i ? curve(seats[from], seats[i]) : '')).join('')}"/>
${Object.entries(groups)
	// An unmounted state is hollow: a dot of the ground's colour lies on it.
	.toSorted(([a], [b]) => b[1] - a[1])
	.map(([key, dots]) => {
		const d = dots.join('');
		return key[1] === '1'
			? `<path stroke="${colour[key[0]]}" stroke-width="5.4" stroke-opacity=".6" d="${d}"/><path stroke="#0b1412" stroke-width="3" d="${d}"/>`
			: `<path stroke="${colour[key[0]]}" stroke-width="6.4" d="${d}"/>`;
	})
	.join('\n')}
</svg>
`;
}

/** The first states of the checkout, for the page that explains the search. Each step in these pictures was recorded. */
export const opened = checkout.way[2];
const step_is = (list, words) => {
	const found = list.find(([, by]) => checkout.told[by].join() === words.join());
	if (!found) throw new Error(`no such step was recorded: ${words}`);
	return found[0];
};
const pay = (...answer) => ['click <button> Pay 5', ...answer],
	children = checkout.parent.map((from, i) => [i, checkout.by[i], from]).filter(([i, , from]) => i && from === opened);
/** The page as it opens, after a refusal, and after a payment. */
export const refused = step_is(children, pay('submit answers: false')),
	paid = step_is(children, pay('submit answers: true'));
/** Paying after a refusal leads to a state that was already found, and another refusal changes nothing. */
step_is(
	checkout.more.filter(([from, to]) => from === refused && to === paid).map(([, to, by]) => [to, by]),
	pay('submit answers: true')
);
step_is(
	checkout.same.filter(([i]) => i === refused),
	pay('submit answers: false')
);

const spots = { open: [46, 120], refused: [104, 36], paid: [186, 98] },
	bow = ([a, b], [c, d]) => `M${a} ${b}Q${(a + c) / 2 + (b - d) * 0.16} ${(b + d) / 2 + (c - a) * 0.16} ${c} ${d}`,
	/** A dot with a name next to it. */
	spot = (name, word, kind = '') =>
		`<circle class="${kind}" cx="${spots[name][0]}" cy="${spots[name][1]}" r="7"/><text x="${spots[name][0] + (name === 'refused' ? 20 : 0)}" y="${spots[name][1] + (name === 'refused' ? 4 : 28)}"${name === 'refused' ? '' : ' text-anchor="middle"'}>${word}</text>`,
	frame = (label, inside) =>
		`<svg class="few" viewBox="0 0 230 160" role="img" aria-label="${label}"><g class="far"><circle cx="46" cy="120" r="100"/><circle cx="46" cy="120" r="150"/></g>${inside}</svg>`,
	ring = (name) => `<circle class="here" cx="${spots[name][0]}" cy="${spots[name][1]}" r="13"/>`;
export const frames = [
	frame('One dot: the page is open.', spot('open', 'open', 'now') + ring('open')),
	frame(
		'A line from the first dot to a second one: the payment is refused.',
		`<path class="now" d="${bow(spots.open, spots.refused)}"/>${spot('open', 'open')}${spot('refused', 'refused', 'now')}${ring('refused')}`
	),
	frame(
		'Another line from the first dot, to a third one: the payment is accepted.',
		`<path d="${bow(spots.open, spots.refused)}"/><path class="now" d="${bow(spots.open, spots.paid)}"/>${spot('open', 'open')}${spot('refused', 'refused')}${spot('paid', 'paid', 'now')}${ring('paid')}`
	),
	frame(
		'A dashed line from the second dot to the third one, which is there already.',
		`<path d="${bow(spots.open, spots.refused)}"/><path d="${bow(spots.open, spots.paid)}"/><path class="now known" d="${bow(spots.refused, spots.paid)}"/>${spot('open', 'open')}${spot('refused', 'refused')}${spot('paid', 'paid', 'now')}${ring('paid')}`
	)
];
/** Another refusal leads back to where it was. */
export const loop = `<svg class="few wide" viewBox="0 0 460 150" role="img" aria-label="From open, a refused payment leads to refused. From there, a refused payment leads back to refused."><path d="M70 90H262"/><path class="now known" d="M286 76C300 14 372 34 352 78C344 98 312 100 292 92"/><circle cx="60" cy="90" r="8"/><circle class="now" cx="276" cy="90" r="8"/><circle class="here" cx="276" cy="90" r="14"/><text x="60" y="122" text-anchor="middle">open</text><text x="276" y="128" text-anchor="middle">refused</text><text class="step" x="166" y="78" text-anchor="middle">Pay, refused</text><text class="step" x="366" y="56">Pay, refused,</text><text class="step" x="366" y="74">again and again</text></svg>`;
