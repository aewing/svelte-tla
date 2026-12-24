/** The drawings on the pages. Their colours come from the style sheet, so that they follow light and dark. */

const line = (from, to, kind = '') => `<path class="edge ${kind}" d="M${from} L${to}"/>`;
const dot = ([x, y], kind = '', r = 6) => `<circle class="node ${kind}" cx="${x}" cy="${y}" r="${r}"/>`;

/** The checkout on the first page: some of the orders that are tried, and the one that charges twice. */
export function orders() {
	const at = {
			open: [220, 34],
			more: [90, 116],
			pay: [220, 116],
			gone: [350, 116],
			yes: [55, 206],
			no: [165, 206],
			lost: [275, 206],
			offline: [385, 206],
			more2: [165, 296],
			again: [275, 296],
			gone2: [385, 296],
			no2: [165, 386],
			twice: [275, 386],
			lost2: [385, 386]
		},
		edges = [
			['open', 'more'],
			['open', 'gone'],
			['pay', 'yes'],
			['pay', 'no'],
			['pay', 'offline'],
			['lost', 'more2'],
			['lost', 'gone2'],
			['again', 'no2'],
			['again', 'lost2'],
			['open', 'pay', 'bad'],
			['pay', 'lost', 'bad'],
			['lost', 'again', 'bad'],
			['again', 'twice', 'bad']
		],
		labels = {
			more: 'click +',
			pay: 'click Pay',
			gone: 'unmount',
			yes: 'answer: yes',
			no: 'answer: no',
			lost: 'answer lost',
			offline: 'offline',
			more2: 'click +',
			again: 'click Pay',
			gone2: 'unmount',
			no2: 'answer: no',
			twice: 'answer: yes',
			lost2: 'answer lost'
		},
		bad = ['pay', 'lost', 'again', 'twice'],
		/** These go on, too. */
		more = ['more', 'gone', 'yes', 'no', 'offline', 'more2', 'gone2', 'no2', 'lost2'];
	/** Under its name, so that no line crosses a word. */
	const below = (name) => (name === 'open' ? at.open : [at[name][0], at[name][1] + 32]);
	const stubs = more
		.flatMap((name) => {
			const [x, y] = at[name];
			return [-14, 0, 14].map((d) => line([x + d * 0.65, y + 31], [x + d, y + 45], 'stub'));
		})
		.join('');
	return `<svg class="orders" viewBox="0 0 440 452" role="img" aria-labelledby="orders-title orders-text">
<title id="orders-title">Some of the orders in which a checkout can be used</title>
<desc id="orders-text">A tree. From the open checkout, somebody can click plus, click Pay, or the checkout can be unmounted. After Pay the server can say yes, say no, lose its answer, or be offline. Each of these goes on in several ways. One path is red: click Pay, the answer is lost, click Pay again, the answer is yes. It ends in: charged twice.</desc>
${edges.map(([a, b, kind]) => line(below(a), at[b], kind)).join('')}${stubs}
${Object.entries(at)
	.map(([name, place]) => dot(place, bad.includes(name) ? 'bad' : '', name === 'twice' ? 9 : 6))
	.join('')}
<text class="start" x="220" y="17">checkout opens</text>
${Object.entries(labels)
	.map(
		([name, text]) => `<text${bad.includes(name) ? ' class="bad"' : ''} x="${at[name][0]}" y="${at[name][1] + 23}">${text}</text>`
	)
	.join('')}
<g class="result"><rect x="205" y="420" width="140" height="28" rx="14"/><text x="275" y="439">charged twice</text></g>
</svg>`;
}

/** The same small tree twice: with one path in it, as a test runs it, or with all. The last step of one path is wrong. */
export function paths(all) {
	const width = 324,
		rows = [16, 62, 108, 154],
		place = (depth, i) => [((i + 0.5) * width) / 3 ** depth, rows[depth]],
		tested = [0, 1, 4, 12],
		wrong = [0, 2, 6, 19],
		quiet = [],
		seen = [];
	for (let depth = 0; depth < 4; depth++)
		for (let i = 0; i < 3 ** depth; i++) {
			const kind = all ? (wrong[depth] === i && depth > 0 ? 'bad' : 'seen') : tested[depth] === i ? 'seen' : '',
				/** What is lit is drawn over the rest. */
				list = kind ? seen : quiet;
			if (depth > 0) list.unshift(line(place(depth - 1, Math.floor(i / 3)), place(depth, i), kind));
			const missed = !all && depth === 3 && wrong[3] === i;
			list.push(dot(place(depth, i), missed ? 'missed' : kind, depth === 3 ? (i === wrong[3] ? 5.5 : 3.5) : 5));
		}
	const text = all
		? 'A tree of 27 orders of events. All of them are tried, and the one that ends in a bug is found.'
		: 'The same tree. One of the 27 orders is tried. The one that ends in a bug is another one.';
	return `<svg class="paths" viewBox="0 0 ${width} 170" role="img" aria-label="${text}">${quiet.join('')}${seen.join('')}</svg>`;
}
