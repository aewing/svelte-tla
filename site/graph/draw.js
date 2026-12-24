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
<text class="flag" x="${short(x + 6)}" y="${short(y - 21)}">charged twice</text>
</svg>`;
}

/** The same search with only some of its states lit. */
export function part(list, label) {
	const { parent } = checkout,
		lit = new Set(list);
	return `<svg class="graph small" viewBox="-268 -268 536 536" role="img" aria-label="${label}">
<g class="lines">${parent
		.map((_, i) => i)
		.slice(1)
		.map((i) => line(i, lit.has(i) ? `e lit n${checkout.charged[i]}` : 'e'))
		.join('')}</g>
<g class="dots">${parent.map((_, i) => dot(i, lit.has(i) ? ' lit' : '')).join('')}</g>
</svg>`;
}

/** The search of the fixed checkout, as a picture of its own. It has colours of its own because it is always on a dark ground. */
export function bloom() {
	const { parent, charged, gone } = fixed,
		last = Math.max(...depths(parent)),
		seats = places(
			parent,
			Array.from({ length: last + 1 }, (_, d) => 480 * (d / last) ** 0.9),
			-1.2
		),
		groups = {};
	parent.forEach((_, i) => {
		const [x, y] = at(seats[i].r, seats[i].angle);
		(groups[`${Math.min(charged[i], 1)}${gone[i]}`] ??= []).push(`M${text([x, y])}h0`);
	});
	const colour = ['#5ee0bb', '#ffc56b'];
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" fill="none" stroke-linecap="round">
<path stroke="#8fd9c4" stroke-opacity=".16" d="${parent.map((from, i) => (i ? curve(seats[from], seats[i]) : '')).join('')}"/>
${Object.entries(groups)
	.map(
		([key, dots]) =>
			`<path stroke="${colour[key[0]]}" stroke-width="${key[1] === '1' ? 4.4 : 7}" stroke-opacity="${key[1] === '1' ? 0.55 : 1}" d="${dots.join('')}"/>`
	)
	.join('\n')}
</svg>
`;
}
