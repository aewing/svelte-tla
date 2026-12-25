// Which screens to search on. The engine tells what the page asked about its screen, and each answer that it could get is on one.

/** What everybody has here who uses a mouse. No other value is tried. */
const always = {
	type: 'screen',
	hover: 'hover',
	'any-hover': 'hover',
	pointer: 'fine',
	'any-pointer': 'fine',
	color: 8,
	'color-index': 0,
	monochrome: 0,
	grid: 0,
	update: 'fast',
	scripting: 'enabled',
	'overflow-block': 'scroll',
	'overflow-inline': 'scroll',
	'horizontal-viewport-segments': 1,
	'vertical-viewport-segments': 1
};
/** The answers to a question that has only a few. The first is the usual one. */
const words = {
	'prefers-color-scheme': ['light', 'dark'],
	'prefers-reduced-motion': ['no-preference', 'reduce'],
	'prefers-reduced-transparency': ['no-preference', 'reduce'],
	'prefers-contrast': ['no-preference', 'more', 'less', 'custom'],
	'forced-colors': ['none', 'active']
};
/** Sizes come in steps, whole pixels or thousandths. `some` is what is tried if the page takes the number itself. */
const sizes = {
	width: { step: 1, usual: 1280, some: [390], least: 100, most: 8000 },
	height: { step: 1, usual: 720, some: [400], least: 100, most: 8000 },
	resolution: { step: 1000, usual: 1, some: [2], least: 0.25, most: 8 }
};
const same_as = { 'device-width': 'width', 'device-height': 'height' };
const MOST = 24;

/** One size for each way in which the comparisons can come out. */
function sizes_for({ step, usual, some, least, most }, bounds, itself) {
	const cuts = new Set();
	for (const [how, n] of bounds) {
		// The first value for which it comes out another way than below.
		if (how !== '>' && how !== '<=') cuts.add(Math.ceil(n * step));
		if (how !== '<' && how !== '>=') cuts.add(Math.floor(n * step) + 1);
	}
	const all = [...cuts].filter((x) => x > least * step && x <= most * step).sort((a, b) => a - b),
		found = [usual];
	[least * step, ...all].forEach((from, i, list) => {
		const to = (list[i + 1] ?? most * step + 1) - 1;
		if (usual * step < from) found.push(from / step);
		else if (usual * step > to) found.push(to / step);
	});
	return [...new Set(itself ? [...found, ...some] : found)];
}

/** The screens that the questions tell apart, and what is left open about them. */
export function screens_for(asked) {
	const bounds = { width: [], height: [], resolution: [] },
		itself = new Set(),
		choices = {};
	for (const line of asked) {
		const [name, how, n] = line.split(' '),
			size = same_as[name] ?? name;
		if (words[name]) choices[name] = words[name];
		else if (/^(orientation|(device-)?aspect-ratio)$/.test(name)) itself.add('width').add('height');
		else if (sizes[size]) {
			// Whoever asks for one pixel ratio only wants to hear when it changes.
			if (how === '=' && size === 'resolution') itself.add(size);
			else if (how) bounds[size].push([how, +n]);
			else if (!line.endsWith(' ')) itself.add(size);
		}
	}
	for (const name in sizes)
		if (itself.has(name) || bounds[name].length) choices[name] = sizes_for(sizes[name], bounds[name], itself.has(name));
	let all = [{}];
	for (const [name, values] of Object.entries(choices)) all = all.flatMap((s) => values.map((v) => ({ ...s, [name]: v })));
	const usual = (s) => Object.keys(s).filter((name) => s[name] !== choices[name][0]).length,
		few = all.length > MOST;
	// If there are too many, each thing is tried alone.
	if (few) all = all.filter((s) => usual(s) < 2);
	all.sort((a, b) => usual(a) - usual(b));
	const given = [];
	for (const name of itself)
		given.push(
			`${told_name[name]} is ${told_list(
				choices[name].toSorted((a, b) => a - b),
				name
			)}`
		);
	if (few) given.push('no more than one thing about the screen is unusual at a time');
	return { all, given, choices };
}
const told_name = { width: "the window's width", height: "the window's height", resolution: 'the pixel ratio' };
const told_list = (list, name) => `${list.slice(0, -1).join(', ')} or ${list.at(-1)}${name === 'resolution' ? '' : ' pixels'}`;

/** All that the engine wants to know about a screen: as JSON. */
export function whole_screen(screen, others, places) {
	const { width = sizes.width.usual, height = sizes.height.usual, resolution = 1 } = screen,
		all = {
			...always,
			...Object.fromEntries(Object.entries(words).map(([name, [usual]]) => [name, usual])),
			...screen,
			width,
			height,
			resolution,
			'device-width': width,
			'device-height': height,
			'aspect-ratio': width / height,
			'device-aspect-ratio': width / height,
			orientation: width > height ? 'landscape' : 'portrait'
		};
	return JSON.stringify({ now: all, others, places });
}

/** What is said of a screen. */
export function told_screen(screen) {
	const parts = [];
	if (screen.width) parts.push(`${screen.width} pixels wide`);
	if (screen.height) parts.push(`${screen.height} pixels high`);
	if (screen.resolution) parts.push(`pixel ratio ${screen.resolution}`);
	const scheme = screen['prefers-color-scheme'];
	if (scheme) parts.push(scheme);
	for (const name in words)
		if (screen[name] !== undefined && name !== 'prefers-color-scheme') parts.push(`${name}: ${screen[name]}`);
	return parts.join(', ');
}
