// Styles: declarations, sheets, which rules reach an element, and what follows from them without layout.

const css_names = set_of(css_property_names);
css_names[''] = undefined;
/** How a value of a property looks. Properties that are not here take any value that is put together well. */
const css_kinds = { __proto__: null };
const kinds = (kind, names) => {
	const list = words(names);
	for (let i = 0; i < list.length; i++) css_kinds[list[i]] = kind;
};
kinds(
	'color',
	'color background-color border-top-color border-right-color border-bottom-color border-left-color outline-color text-decoration-color column-rule-color caret-color accent-color fill stroke stop-color flood-color lighting-color'
);
const box_keywords = 'auto min-content max-content fit-content stretch -webkit-fill-available';
kinds(`length ${box_keywords}`, 'width height block-size inline-size');
kinds(`length ${box_keywords}`, 'min-width min-height min-inline-size min-block-size');
kinds('length none min-content max-content fit-content stretch', 'max-width max-height max-inline-size max-block-size');
kinds('length auto', 'margin-top margin-right margin-bottom margin-left top right bottom left');
kinds('length', 'padding-top padding-right padding-bottom padding-left');
kinds('length normal', 'letter-spacing word-spacing row-gap column-gap');
kinds('length thin medium thick', 'border-top-width border-right-width border-bottom-width border-left-width outline-width');
kinds('length smaller larger xx-small x-small small medium large x-large xx-large xxx-large math', 'font-size');
kinds('percent', 'opacity');
kinds('integer auto', 'z-index');
kinds('integer', 'order');
kinds('positive', 'flex-grow flex-shrink');
kinds('delay normal', 'interest-delay-start interest-delay-end');
kinds('length', 'outline-offset');
kinds('time', 'transition-delay transition-duration animation-delay animation-duration');
const border_styles = 'none hidden dotted dashed solid double groove ridge inset outset';
kinds(`words ${border_styles}`, 'border-top-style border-right-style border-bottom-style border-left-style');
kinds(`words auto ${border_styles}`, 'outline-style');
kinds('words static relative absolute fixed sticky', 'position');
kinds('words visible hidden collapse', 'visibility');
kinds('words visible hidden clip scroll auto overlay', 'overflow-x overflow-y');
kinds('words left right none inline-start inline-end', 'float');
kinds('words none left right both inline-start inline-end', 'clear');
kinds('words border-box content-box', 'box-sizing');
kinds('words auto none visiblePainted visibleFill visibleStroke visible painted fill stroke all bounding-box', 'pointer-events');
kinds('words row row-reverse column column-reverse', 'flex-direction');
kinds('words nowrap wrap wrap-reverse', 'flex-wrap');
kinds('words left right center justify start end -webkit-center -webkit-left -webkit-right match-parent', 'text-align');
kinds('words none capitalize uppercase lowercase full-width full-size-kana', 'text-transform');
kinds('words ltr rtl', 'direction');
kinds('words normal italic oblique', 'font-style');
kinds('words normal nowrap pre pre-wrap pre-line break-spaces', 'white-space');
kinds('words visible auto hidden', 'content-visibility');
kinds('words auto smooth', 'scroll-behavior');
kinds('zoom normal', 'zoom');
kinds('words none auto text all contain', 'user-select');
kinds(
	'words block inline inline-block none flex inline-flex grid inline-grid table inline-table table-row table-cell table-row-group table-header-group table-footer-group table-column table-column-group table-caption list-item contents flow-root run-in ruby ruby-text math -webkit-box -webkit-inline-box',
	'display'
);
const box = (name, end = '') => [`${name}-top${end}`, `${name}-right${end}`, `${name}-bottom${end}`, `${name}-left${end}`];
/** Shorthands that stand for others: four sides, or two axes. */
const four_sides = {
	__proto__: null,
	margin: box('margin'),
	padding: box('padding'),
	inset: ['top', 'right', 'bottom', 'left'],
	'border-width': box('border', '-width'),
	'border-style': box('border', '-style'),
	'border-color': box('border', '-color'),
	'scroll-margin': box('scroll-margin'),
	'scroll-padding': box('scroll-padding')
};
const two_axes = {
	__proto__: null,
	overflow: ['overflow-x', 'overflow-y'],
	gap: ['row-gap', 'column-gap'],
	'interest-delay': ['interest-delay-start', 'interest-delay-end']
};
const radius_parts = [
		'border-top-left-radius',
		'border-top-right-radius',
		'border-bottom-right-radius',
		'border-bottom-left-radius'
	],
	radius_parts_of = set_of(joined(radius_parts, ' '));
/** One value for each side of a box, of which some can be left out, and the other way around. */
const four_of = (p) => [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]];
const few_of_four = (p) => joined(first_of(p, p[1] !== p[3] ? 4 : p[0] !== p[2] ? 3 : p[0] !== p[1] ? 2 : 1), ' ');
const border_sides = {
	__proto__: null,
	'border-top': 1,
	'border-right': 1,
	'border-bottom': 1,
	'border-left': 1,
	'border-inline-start': 1,
	'border-inline-end': 1,
	'border-block-start': 1,
	'border-block-end': 1,
	'border-inline': 2,
	'border-block': 2,
	border: 4,
	outline: 1,
	'column-rule': 1
};
const border_lines = (name) =>
	name === 'border'
		? box('border')
		: name === 'border-inline' || name === 'border-block'
			? [`${name}-start`, `${name}-end`]
			: [name];
/** Names that depend on where text begins: [is it where lines go, is it the end, before the side, after it]. */
const logical_names = { __proto__: null },
	logical_axes = { __proto__: null },
	logical_of = { __proto__: null };
{
	const add = (logical, about, physical) => {
		logical_names[logical] = about;
		css_kinds[logical] = css_kinds[physical[0]];
		for (let i = 0; i < physical.length; i++) $push((logical_of[physical[i]] ??= []), logical);
	};
	const heads = ['margin', 'padding', 'inset', 'scroll-margin', 'scroll-padding', 'border'];
	for (let h = 0; h < heads.length; h++)
		for (let t = 0; t < (heads[h] === 'border' ? 3 : 1); t++)
			for (let a = 0; a < 2; a++) {
				const head = heads[h] === 'inset' ? '' : `${heads[h]}-`,
					tail = heads[h] === 'border' ? ['-width', '-style', '-color'][t] : '',
					axis = a === 0 ? 'inline' : 'block',
					both = [`${heads[h]}-${axis}-start${tail}`, `${heads[h]}-${axis}-end${tail}`];
				for (let end = 0; end < 2; end++)
					add(
						both[end],
						[a === 0, end === 1, head, tail],
						[`${head}top${tail}`, `${head}right${tail}`, `${head}bottom${tail}`, `${head}left${tail}`]
					);
				logical_axes[`${heads[h]}-${axis}${tail}`] = both;
			}
	const sizes = ['', 'min-', 'max-', 'contain-intrinsic-'];
	for (let i = 0; i < sizes.length; i++) {
		add(`${sizes[i]}inline-size`, [true, undefined, sizes[i], ''], [`${sizes[i]}width`, `${sizes[i]}height`]);
		add(`${sizes[i]}block-size`, [false, undefined, sizes[i], ''], [`${sizes[i]}width`, `${sizes[i]}height`]);
	}
}
/** The name of a property for an element whose lines go somewhere. */
function physical_name(e, name, pseudo = undefined) {
	const about = logical_names[name];
	if (about === undefined || page.old !== undefined) return name;
	const mode = computed(e, 'writing-mode', pseudo) ?? 'horizontal-tb',
		flat = mode === 'horizontal-tb' || starts_with(mode, 'lr') || starts_with(mode, 'rl');
	if (about[1] === undefined) return `${about[2]}${about[0] === flat ? 'width' : 'height'}`;
	const back = about[0]
			? (computed(e, 'direction', pseudo) === 'rtl') !== (mode === 'sideways-lr')
			: ends_with(mode, '-rl') && !flat,
		last = about[1] !== back;
	return `${about[2]}${about[0] === flat ? (last ? 'right' : 'left') : last ? 'bottom' : 'top'}${about[3]}`;
}
const columns_parts = ['column-width', 'column-count'],
	list_parts = ['list-style-position', 'list-style-image', 'list-style-type'];
const sides_of = (name) => four_sides[name] ?? two_axes[name] ?? (page?.old === undefined ? logical_axes[name] : undefined);
const wide_words = set_of('inherit initial unset revert revert-layer');
const color_names =
	'aliceblue=f0f8ff antiquewhite=faebd7 aqua=00ffff aquamarine=7fffd4 azure=f0ffff beige=f5f5dc bisque=ffe4c4 black=000000 blanchedalmond=ffebcd blue=0000ff blueviolet=8a2be2 brown=a52a2a burlywood=deb887 cadetblue=5f9ea0 chartreuse=7fff00 chocolate=d2691e coral=ff7f50 cornflowerblue=6495ed cornsilk=fff8dc crimson=dc143c cyan=00ffff darkblue=00008b darkcyan=008b8b darkgoldenrod=b8860b darkgray=a9a9a9 darkgreen=006400 darkgrey=a9a9a9 darkkhaki=bdb76b darkmagenta=8b008b darkolivegreen=556b2f darkorange=ff8c00 darkorchid=9932cc darkred=8b0000 darksalmon=e9967a darkseagreen=8fbc8f darkslateblue=483d8b darkslategray=2f4f4f darkslategrey=2f4f4f darkturquoise=00ced1 darkviolet=9400d3 deeppink=ff1493 deepskyblue=00bfff dimgray=696969 dimgrey=696969 dodgerblue=1e90ff firebrick=b22222 floralwhite=fffaf0 forestgreen=228b22 fuchsia=ff00ff gainsboro=dcdcdc ghostwhite=f8f8ff gold=ffd700 goldenrod=daa520 gray=808080 green=008000 greenyellow=adff2f grey=808080 honeydew=f0fff0 hotpink=ff69b4 indianred=cd5c5c indigo=4b0082 ivory=fffff0 khaki=f0e68c lavender=e6e6fa lavenderblush=fff0f5 lawngreen=7cfc00 lemonchiffon=fffacd lightblue=add8e6 lightcoral=f08080 lightcyan=e0ffff lightgoldenrodyellow=fafad2 lightgray=d3d3d3 lightgreen=90ee90 lightgrey=d3d3d3 lightpink=ffb6c1 lightsalmon=ffa07a lightseagreen=20b2aa lightskyblue=87cefa lightslategray=778899 lightslategrey=778899 lightsteelblue=b0c4de lightyellow=ffffe0 lime=00ff00 limegreen=32cd32 linen=faf0e6 magenta=ff00ff maroon=800000 mediumaquamarine=66cdaa mediumblue=0000cd mediumorchid=ba55d3 mediumpurple=9370db mediumseagreen=3cb371 mediumslateblue=7b68ee mediumspringgreen=00fa9a mediumturquoise=48d1cc mediumvioletred=c71585 midnightblue=191970 mintcream=f5fffa mistyrose=ffe4e1 moccasin=ffe4b5 navajowhite=ffdead navy=000080 oldlace=fdf5e6 olive=808000 olivedrab=6b8e23 orange=ffa500 orangered=ff4500 orchid=da70d6 palegoldenrod=eee8aa palegreen=98fb98 paleturquoise=afeeee palevioletred=db7093 papayawhip=ffefd5 peachpuff=ffdab9 peru=cd853f pink=ffc0cb plum=dda0dd powderblue=b0e0e6 purple=800080 rebeccapurple=663399 red=ff0000 rosybrown=bc8f8f royalblue=4169e1 saddlebrown=8b4513 salmon=fa8072 sandybrown=f4a460 seagreen=2e8b57 seashell=fff5ee sienna=a0522d silver=c0c0c0 skyblue=87ceeb slateblue=6a5acd slategray=708090 slategrey=708090 snow=fffafa springgreen=00ff7f steelblue=4682b4 tan=d2b48c teal=008080 thistle=d8bfd8 tomato=ff6347 turquoise=40e0d0 violet=ee82ee wheat=f5deb3 white=ffffff whitesmoke=f5f5f5 yellow=ffff00 yellowgreen=9acd32';
const system_colors = set_of(
	'accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext activeborder activecaption appworkspace background buttonhighlight buttonshadow captiontext inactiveborder inactivecaption inactivecaptiontext infobackground infotext menu menutext scrollbar threeddarkshadow threedface threedhighlight threedlightshadow threedshadow window windowframe windowtext'
);
/** What the colors of the browser's own sheet are where the page is dark. */
const dark_twins = {
	__proto__: null,
	'rgb(0, 0, 0)': 'rgb(255, 255, 255)',
	'rgb(0, 0, 238)': 'rgb(158, 158, 255)',
	'rgb(16, 16, 16)': 'rgb(238, 238, 238)',
	'rgb(84, 84, 84)': 'rgb(170, 170, 170)',
	'rgb(118, 118, 118)': 'rgb(133, 133, 133)',
	'rgb(239, 239, 239)': 'rgb(107, 107, 107)',
	'rgb(255, 255, 255)': 'rgb(59, 59, 59)',
	'rgba(16, 16, 16, 0.3)': 'rgba(255, 255, 255, 0.3)',
	'rgba(239, 239, 239, 0.3)': 'rgba(59, 59, 59, 0.3)'
};
function dark_twin(e, v) {
	const tag = e.$local;
	if (tag === 'mark') return v;
	if (v === 'rgb(255, 255, 255)' && (tag === 'dialog' || popover_kind(e) !== null)) return 'rgb(18, 18, 18)';
	if (v === 'rgb(128, 128, 128)' && tag !== 'hr') return 'rgb(170, 170, 170)';
	if (tag === 'button' || (tag === 'input' && drawn_fields[input_type(e)] === '#button')) {
		if (v === 'rgba(239, 239, 239, 0.3)') return 'rgba(19, 1, 1, 0.3)';
		if (v === 'rgba(118, 118, 118, 0.3)') return 'rgba(195, 195, 195, 0.3)';
	}
	return dark_twins[v] ?? v;
}
const only_name = (s) => {
	for (let i = 0; i < s.length; i++) if (!is_name_char($charCode(s, i))) return false;
	return true;
};
/** The words of a `color-scheme` as they are written back, or undefined. */
function color_schemes(s) {
	const all = words(s),
		out = [];
	let only = false;
	for (let i = 0; i < all.length; i++) {
		const low = ascii_lower(all[i]);
		if (low === 'only') {
			if (only || (i > 0 && i < all.length - 1)) return undefined;
			only = true;
		} else if (low === 'normal' && all.length === 1) return low;
		else if (low === 'normal' || low === 'default' || wide_words[low] === true || is_digit_code($charCode(low, 0)))
			return undefined;
		else if (!only_name(low)) return undefined;
		else $push(out, low === 'light' || low === 'dark' ? low : all[i]);
	}
	if (out.length === 0) return undefined;
	if (only) $push(out, 'only');
	return joined(out, ' ');
}
/** Whether something says `color-scheme`. Without it, nothing can be dark. */
page.schemed = false;
page.scheme = undefined;
function page_scheme() {
	if (page.scheme !== undefined) return page.scheme;
	for (let e = page.document; e !== null; e = following(e, page.document)) {
		if (!is_html(e, 'meta') || ascii_lower(get_attribute(e, 'name') ?? '') !== 'color-scheme') continue;
		const v = color_schemes(get_attribute(e, 'content') ?? '');
		if (v !== undefined) return (page.scheme = v);
	}
	return (page.scheme = 'normal');
}
function is_dark(e) {
	if (!page.schemed || page.old !== undefined) return false;
	let v = current(e, 'color-scheme');
	if (v === 'normal') v = page_scheme();
	const all = words(v);
	return has(all, 'dark') && !has(all, 'light');
}
function meta_changed(e) {
	if (ascii_lower(get_attribute(e, 'name') ?? '') === 'color-scheme') page.schemed = true;
	page.scheme = undefined;
}

/** Splits a value at spaces or commas that are in no brackets or quotes. */
function css_split(s, by) {
	const out = [];
	let depth = 0,
		from = 0;
	for (let i = 0; i <= s.length; i++) {
		const c = i < s.length ? $charCode(s, i) : -1;
		if (c === 34 || c === 39) {
			for (i++; i < s.length && $charCode(s, i) !== c; i++) if ($charCode(s, i) === 92) i++;
			continue;
		}
		if (c === 40 || c === 91) depth++;
		else if ((c === 41 || c === 93) && depth > 0) depth--;
		if (c < 0 || (depth === 0 && (by === ' ' ? is_space(c) : $char(c) === by))) {
			if (i > from || by !== ' ') $push(out, strip($sub(s, from, i)));
			from = i + 1;
		}
	}
	return out;
}
/** The value of a color: { r, g, b, a }, a word or function, or null if it is none. With `plain`, `none` counts as 0. */
function parse_color(s, plain = false) {
	const low = ascii_lower(s);
	if (low === 'currentcolor' || low === 'transparent' || system_colors[low] !== undefined)
		return low === 'transparent' ? 'transparent' : low;
	if ($charCode(low, 0) === 35) {
		const n = low.length - 1;
		if (n !== 3 && n !== 4 && n !== 6 && n !== 8) return null;
		const v = [];
		for (let i = 1; i <= n; i++) {
			const d = hex_digit($charCode(low, i));
			if (d < 0) return null;
			$push(v, d);
		}
		const at = (i) => (n < 5 ? v[i] * 17 : v[i * 2] * 16 + v[i * 2 + 1]),
			a = n === 4 || n === 8 ? at(3) / 255 : 1;
		return { __proto__: null, r: at(0), g: at(1), b: at(2), a };
	}
	const known = $indexOf(` ${color_names} `, ` ${low}=`, 0);
	if (known >= 0 && $indexOf(low, '=', 0) < 0 && low !== '') {
		const p = $sub(color_names, known + low.length + 1, known + low.length + 7),
			two = (i) => hex_digit($charCode(p, i)) * 16 + hex_digit($charCode(p, i + 1));
		return { __proto__: null, r: two(0), g: two(2), b: two(4), a: 1, name: low };
	}
	const open = $indexOf(low, '(', 0);
	if (open < 0 || !ends_with(low, ')')) return null;
	const f = $sub(low, 0, open),
		inner = strip($sub(low, open + 1, low.length - 1));
	if (f === 'color-mix') {
		const mix = read_mix(low);
		return mix === undefined ? low : mix === null ? null : mix.text;
	}
	if (f === 'light-dark') return low;
	if (f === 'color' || lab_like[f] !== undefined) {
		const wide = wide_color(low);
		return wide === undefined ? low : wide === null ? null : wide.text;
	}
	if (f !== 'rgb' && f !== 'rgba' && f !== 'hsl' && f !== 'hsla' && f !== 'hwb') return null;
	if ($indexOf(inner, 'var(', 0) >= 0 || starts_with(inner, 'from ')) return low;
	const commas = $indexOf(inner, ',', 0) >= 0;
	let parts = css_split(inner, commas ? ',' : ' ');
	if (!commas) {
		const flat = [];
		for (let i = 0; i < parts.length; i++) {
			const bits = split(parts[i], '/');
			for (let j = 0; j < bits.length; j++) {
				if (j > 0) $push(flat, '/');
				if (bits[j] !== '') $push(flat, bits[j]);
			}
		}
		if (flat.length === 5 && flat[3] === '/') parts = [flat[0], flat[1], flat[2], flat[4]];
		else if (flat.length === 3) parts = flat;
		else return null;
	}
	if (parts.length !== 3 && parts.length !== 4) return null;
	const num = (x, whole) => {
		if (x === 'none') return 0;
		return color_part(x, whole);
	};
	const clip = (n) => $min($max(n, 0), 255),
		round = (n) => $math_floor(n + 0.5);
	const a = parts.length === 4 ? num(parts[3], 1) : 1;
	if (a === undefined) return null;
	const alpha = $min($max(a, 0), 1),
		none = has(parts, 'none') && !plain;
	if (none && commas) return null;
	if (f === 'rgb' || f === 'rgba') {
		const r = num(parts[0], 255),
			g = num(parts[1], 255),
			b = num(parts[2], 255);
		if (r === undefined || g === undefined || b === undefined) return null;
		if (commas && ends_with(parts[0], '%') !== ends_with(parts[1], '%')) return null;
		if (commas && ends_with(parts[1], '%') !== ends_with(parts[2], '%')) return null;
		const word = (i, n) => (parts[i] === 'none' ? 'none' : plain_number(round(clip(n)) / 255));
		return none
			? `color(srgb ${word(0, r)} ${word(1, g)} ${word(2, b)}${last_part(parts[3], alpha)})`
			: { __proto__: null, r: round(clip(r)), g: round(clip(g)), b: round(clip(b)), a: alpha };
	}
	if (commas && f === 'hwb') return null;
	const h = parts[0] === 'none' ? 0 : angle_of(parts[0]),
		x = num(parts[1], 100),
		y = num(parts[2], 100);
	if (
		h === undefined ||
		x === undefined ||
		y === undefined ||
		(commas && (!ends_with(parts[1], '%') || !ends_with(parts[2], '%')))
	)
		return null;
	const turn = ((h % 360) + 360) % 360;
	if (none) {
		const word = (i, n) => (parts[i] === 'none' ? 'none' : `${plain_number(n)}${i === 0 ? '' : '%'}`);
		return `${f === 'hsla' ? 'hsl' : f}(${word(0, turn)} ${word(1, x)} ${word(2, y)}${last_part(parts[3], alpha)})`;
	}
	const sat = f === 'hwb' ? 1 : $min($max(x, 0), commas ? 100 : Infinity) / 100,
		light = f === 'hwb' ? 0.5 : $min($max(y, 0), 100) / 100;
	const part = (n) => {
		const k = (n + turn / 30) % 12,
			m = sat * $min(light, 1 - light);
		return light - m * $max(-1, $min($min(k - 3, 9 - k), 1));
	};
	let c = [part(0), part(8), part(4)];
	if (f === 'hwb') {
		let w = $max(x, 0) / 100,
			k = $max(y, 0) / 100;
		if (w + k > 1) {
			const t = w + k;
			w /= t;
			k /= t;
		}
		c = [c[0] * (1 - w - k) + w, c[1] * (1 - w - k) + w, c[2] * (1 - w - k) + w];
	}
	const shade = (n) => round(clip((f === 'hwb' ? n : math_fround(n)) * 255));
	return { __proto__: null, r: shade(c[0]), g: shade(c[1]), b: shade(c[2]), a: alpha };
}
const last_part = (part, a) => (part === 'none' ? ' / none' : a === 1 ? '' : ` / ${plain_number(a)}`);
const angle_of = (s) => {
	if ($indexOf(s, '(', 0) >= 0) return color_part(in_units(s, angle_of), 0);
	const units = [
		['deg', 1],
		['grad', 0.9],
		['rad', 180 / Math.PI],
		['turn', 360]
	];
	for (let i = 0; i < units.length; i++)
		if (ends_with(s, units[i][0]) && !(units[i][0] === 'rad' && ends_with(s, 'grad'))) {
			const n = css_number($sub(s, 0, s.length - units[i][0].length));
			return n === undefined ? undefined : n * units[i][1];
		}
	return css_number(s);
};
/** A calculation with angles as one with numbers of degrees. */
const seconds_of = (word) => {
	const d = dimension(word);
	return d === undefined || time_units[d.unit] !== true ? undefined : d.unit === 'ms' ? d.n / 1000 : d.n;
};
/** Numbers with units in a formula become plain numbers of one unit. */
function in_units(s, number_of) {
	let out = '',
		i = 0;
	while (i < s.length) {
		const from = i;
		while (i < s.length && is_name_char($charCode(s, i))) i++;
		const word = $sub(s, from, i);
		if (word === '') out += $char($charCode(s, i++));
		else if (is_digit_code($charCode(word, 0))) {
			const n = number_of(word);
			out += n === undefined ? word : `${n}`;
		} else out += word;
	}
	return out;
}
const color_text = (c) =>
	typeof c === 'string' ? c : c.a === 1 ? `rgb(${c.r}, ${c.g}, ${c.b})` : `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha_text(c.a)})`;
const alpha_text = (a) => {
	// A product of fractions can be a little under the half that it stands for.
	const byte = $math_floor(a * 255 + 0.50002),
		two = $math_floor((byte / 255) * 100 + 0.5) / 100;
	return `${$math_floor(two * 255 + 0.5) === byte ? two : $math_floor((byte / 255) * 1000 + 0.5) / 1000}`;
};
/** A number of CSS, or undefined. */
function css_number(s) {
	let i = 0,
		digits = 0;
	const c = s.length > 0 ? $charCode(s, 0) : 0;
	if (c === 43 || c === 45) i++;
	while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) {
		i++;
		digits++;
	}
	if (i < s.length && $charCode(s, i) === 46) {
		i++;
		let more = 0;
		while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) {
			i++;
			more++;
		}
		if (more === 0) return undefined;
		digits += more;
	}
	if (digits === 0) return undefined;
	if (i < s.length && ($charCode(s, i) | 32) === 101) {
		i++;
		if (i < s.length && ($charCode(s, i) === 43 || $charCode(s, i) === 45)) i++;
		const at = i;
		while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) i++;
		if (i === at) return undefined;
	}
	return i === s.length ? $toNumber(c === 43 ? $sub(s, 1, s.length) : s) : undefined;
}
const length_units = set_of(
		'px em rem ex ch cap ic lh rlh vw vh vmin vmax vi vb svw svh lvw lvh dvw dvh cm mm q in pt pc cqw cqh cqi cqb cqmin cqmax %'
	),
	time_units = set_of('s ms');
/** Splits `12.5px` into its number and unit. */
function dimension(s) {
	let i = s.length;
	while (i > 0) {
		const c = $charCode(s, i - 1);
		if (!is_ascii_letter(c) && c !== 37) break;
		i--;
	}
	let n = css_number($sub(s, 0, i));
	if (n === undefined && i > 0) return undefined;
	return n === undefined ? undefined : { __proto__: null, n, unit: ascii_lower($sub(s, i, s.length)) };
}
const css_functions = (low) =>
	starts_with(low, 'calc(') ||
	starts_with(low, 'min(') ||
	starts_with(low, 'max(') ||
	starts_with(low, 'clamp(') ||
	starts_with(low, 'env(') ||
	starts_with(low, 'fit-content(') ||
	starts_with(low, 'anchor(') ||
	starts_with(low, 'anchor-size(');
/** A number as Chrome writes it: with six digits that count. */
function plain_number(n) {
	if (n === 0 || n !== n || $math_abs(n) === Infinity) return n === 0 ? '0' : `${n}`;
	const s = $exponential(n, 5),
		at = $indexOf(s, 'e', 0),
		power = +$sub(s, at + 1, s.length);
	if (power >= -4 && power < 6) return `${+s}`;
	const p = $math_abs(power);
	return `${+$sub(s, 0, at)}e${power < 0 ? '-' : '+'}${p < 10 ? '0' : ''}${p}`;
}
/** A value as it is written back, or undefined if the property does not take it. */
function css_value(name, s) {
	if (starts_with(name, '--')) return s;
	s = strip(without_css_comments(s));
	if (s === '' || !well_built(s)) return undefined;
	const low = ascii_lower(s);
	if (wide_words[low] === true) return low;
	if ($indexOf(low, 'var(', 0) >= 0) return s;
	if (name === 'color-scheme') {
		page.schemed = true;
		return color_schemes(s);
	}
	const kind = css_kinds[name];
	if (own_values[name] !== undefined && page?.old === undefined) return own_values[name](low, s);
	if (radius_parts_of[name] === true) return radius_value(s);
	if (name === 'font-style' && starts_with(low, 'oblique ')) {
		const n = angle_of(strip($sub(low, 8, low.length)));
		return n === undefined || css_number($sub(low, 8, low.length)) !== undefined || $math_abs(n) > 90
			? undefined
			: tidy_value(low);
	}
	if (kind === undefined) return tidy_value(s);
	const all = words(kind),
		k = all[0],
		listed_word = () => {
			for (let i = 1; i < all.length; i++) if (ascii_lower(all[i]) === low) return ascii_lower(all[i]);
			return undefined;
		};
	switch (k) {
		case 'color': {
			if (
				(name === 'fill' || name === 'stroke') &&
				(low === 'none' || starts_with(low, 'url(') || low === 'context-fill' || low === 'context-stroke')
			)
				return s;
			if ((name === 'caret-color' || name === 'accent-color') && low === 'auto') return low;
			const c = parse_color(s);
			return c === null
				? undefined
				: typeof c === 'string' && starts_with(c, 'light-dark(')
					? tidy_value(c)
					: (c.name ?? color_text(c));
		}
		case 'length': {
			const w = listed_word();
			if (w !== undefined) return w;
			if (css_functions(low)) return name === 'outline-offset' && $indexOf(low, '%', 0) >= 0 ? undefined : tidy_value(low);
			const d = dimension(s);
			if (d === undefined || (d.unit === '' ? d.n !== 0 : length_units[d.unit] !== true)) return undefined;
			if (d.n < 0 && negative_ok[name] !== true) return undefined;
			if (d.unit === '%' && (starts_with(name, 'border') || name === 'outline-width' || name === 'outline-offset'))
				return undefined;
			return `${plain_number(d.n)}${d.unit === '' ? 'px' : d.unit === 'q' ? 'q' : d.unit}`;
		}
		case 'zoom': {
			if (low === 'normal') return low;
			if (css_functions(low)) return tidy_value(low);
			const share = ends_with(s, '%'),
				n = css_number(share ? $sub(s, 0, s.length - 1) : s);
			return n === undefined || n < 0 ? undefined : plain_number(n) + (share ? '%' : '');
		}
		case 'percent':
		case 'positive':
		case 'integer': {
			const w = listed_word();
			if (w !== undefined) return w;
			if (css_functions(low)) return tidy_value(low);
			if (k === 'percent' && ends_with(s, '%')) {
				const p = css_number($sub(s, 0, s.length - 1));
				return p === undefined ? undefined : plain_number(p / 100);
			}
			const n = css_number(s);
			return n === undefined || (k === 'positive' && n < 0) || (k === 'integer' && ($trunc(n) !== n || $indexOf(s, '.', 0) >= 0))
				? undefined
				: plain_number(n);
		}
		case 'delay': {
			if (low === 'normal') return low;
			if (css_functions(low)) return written_time(low);
			const d = dimension(s);
			return d === undefined || time_units[d.unit] !== true || d.n < 0 ? undefined : `${plain_number(d.n)}${d.unit}`;
		}
		case 'time': {
			const parts = css_split(s, ','),
				out = [];
			for (let i = 0; i < parts.length; i++) {
				const d = dimension(parts[i]);
				if (d === undefined || time_units[d.unit] !== true) {
					const low = ascii_lower(parts[i]),
						t = css_functions(low) ? (page.old === undefined ? written_time(low) : parts[i]) : undefined;
					if (t === undefined) return undefined;
					$push(out, t);
					continue;
				}
				$push(out, `${plain_number(d.n)}${d.unit}`);
			}
			return joined(out, ', ');
		}
		default:
			return listed_word();
	}
}
/** What `display` is written as: one word, or how a box is around others and what is inside of it. */
function display_value(low) {
	const p = words(low);
	if (p.length === 1) return p[0] === 'flow' ? 'block' : display_words[p[0]] === true ? p[0] : undefined;
	let outer, inner, item;
	for (let i = 0; i < p.length; i++) {
		if ((p[i] === 'block' || p[i] === 'inline') && outer === undefined) outer = p[i];
		else if (display_insides[p[i]] === true && inner === undefined) inner = p[i];
		else if (p[i] === 'list-item' && item === undefined) item = p[i];
		else return undefined;
	}
	if (item !== undefined)
		return inner === undefined || inner === 'flow' || inner === 'flow-root'
			? `${outer === 'inline' ? 'inline ' : ''}${inner === 'flow-root' ? 'flow-root ' : ''}list-item`
			: undefined;
	if (outer === undefined || inner === undefined) return undefined;
	if (inner === 'flow') return outer;
	if (inner === 'ruby' || inner === 'math') return outer === 'inline' ? inner : `block ${inner}`;
	return outer === 'block' ? inner : inner === 'flow-root' ? 'inline-block' : `inline-${inner}`;
}
const display_words = set_of(
		'block inline inline-block none flex inline-flex grid inline-grid table inline-table table-row table-cell table-row-group table-header-group table-footer-group table-column table-column-group table-caption list-item contents flow-root ruby ruby-text math -webkit-box -webkit-inline-box -webkit-flex -webkit-inline-flex'
	),
	display_insides = set_of('flow flow-root flex grid table ruby math');
/** Names of counters, each with a number. */
function counters_value(s, usual) {
	const p = words(s);
	if (p.length === 1 && ascii_lower(p[0]) === 'none') return 'none';
	const out = [];
	for (let i = 0; i < p.length; i++) {
		if (css_number(p[i]) !== undefined || ascii_lower(p[i]) === 'none' || $indexOf(p[i], '(', 0) >= 0) return undefined;
		const n = i + 1 < p.length ? css_number(p[i + 1]) : undefined;
		if (n !== undefined && $trunc(n) !== n) return undefined;
		$push(out, `${p[i]} ${n ?? usual}`);
		if (n !== undefined) i++;
	}
	return joined(out, ' ');
}
const clip_boxes = set_of('content-box padding-box border-box');
/** How far something can be seen outside of a box that clips. */
function clip_margin_value(low) {
	const p = css_split(low, ' ');
	let edge, by;
	for (let i = 0; i < p.length; i++) {
		if (clip_boxes[p[i]] === true) {
			if (edge !== undefined) return undefined;
			edge = p[i];
			continue;
		}
		if (by !== undefined || $indexOf(p[i], '%', 0) >= 0 || (p[i] === '0' && p.length === 1)) return undefined;
		by = css_value('margin-top', p[i]);
		if (by === undefined || by === 'auto') return undefined;
	}
	if (edge === undefined || edge === 'padding-box') return by ?? '0px';
	return by === undefined || by === '0px' ? edge : `${edge} ${by}`;
}
/** One or two lengths, for the space between cells. */
function spacing_value(low) {
	const p = css_split(low, ' '),
		a = $indexOf(low, '%', 0) < 0 && p.length < 3 ? css_value('padding-top', p[0]) : undefined,
		b = p.length > 1 ? css_value('padding-top', p[1]) : a;
	return a === undefined || b === undefined || (p.length > 1 && (wide_words[a] === true || wide_words[b] === true))
		? undefined
		: a === b
			? a
			: `${a} ${b}`;
}
const own_values = {
	__proto__: null,
	display: display_value,
	'border-spacing': spacing_value,
	'overflow-clip-margin': clip_margin_value,
	'line-height': (low) => {
		const n = css_number(low);
		return n === undefined ? (low === 'normal' ? low : css_value('padding-top', low)) : n < 0 ? undefined : plain_number(n);
	},
	'list-style-position': (low) => (low === 'inside' || low === 'outside' ? low : undefined),
	'list-style-image': (low, s) =>
		low === 'none' ? low : is_picture(low) && css_split(s, ' ').length === 1 ? tidy_value(s) : undefined,
	'list-style-type': (low, s) => list_type(low, s),
	'text-rendering': (low) =>
		low === 'auto' || low === 'optimizespeed' || low === 'optimizelegibility' || low === 'geometricprecision' ? low : undefined,
	'border-collapse': (low) => (low === 'collapse' || low === 'separate' ? low : undefined),
	'counter-reset': (low, s) => counters_value(s, 0),
	'counter-set': (low, s) => counters_value(s, 0),
	'counter-increment': (low, s) => counters_value(s, 1)
};
const list_types = set_of(
	'none disc circle square decimal decimal-leading-zero lower-roman upper-roman lower-greek lower-alpha lower-latin upper-alpha upper-latin arabic-indic armenian upper-armenian lower-armenian georgian bengali cambodian khmer cjk-decimal cjk-earthly-branch cjk-heavenly-stem cjk-ideographic devanagari gujarati gurmukhi hebrew hiragana hiragana-iroha katakana katakana-iroha kannada lao malayalam mongolian myanmar oriya persian tamil telugu thai tibetan disclosure-open disclosure-closed ethiopic-numeric japanese-formal japanese-informal korean-hangul-formal korean-hanja-formal korean-hanja-informal simp-chinese-formal simp-chinese-informal trad-chinese-formal trad-chinese-informal'
);
/** What is before the items of a list: a style that the browser knows, one that a page made, or a text. */
function list_type(low, s) {
	const c = $charCode(s, 0);
	if (list_types[low] === true) return low;
	if (is_ident(s)) return s;
	return (c === 34 || c === 39 || starts_with(low, 'symbols(')) && css_split(s, ' ').length === 1 ? tidy_value(s) : undefined;
}
/** What `list-style` says. A `none` is for what nothing else is said about. */
function expand_list(value) {
	const p = css_split(value, ' ');
	let position,
		image,
		type,
		nones = 0;
	for (let i = 0; i < p.length; i++) {
		const low = ascii_lower(p[i]);
		if (wide_words[low] === true) return null;
		let v;
		if (low === 'none') nones++;
		else if (position === undefined && (v = css_value('list-style-position', p[i])) !== undefined) position = v;
		else if (image === undefined && (v = css_value('list-style-image', p[i])) !== undefined) image = v;
		else if (type === undefined && (v = css_value('list-style-type', p[i])) !== undefined) type = v;
		else return null;
	}
	if (nones > 0 && type === undefined) {
		type = 'none';
		nones--;
	}
	if (nones > 0 && image === undefined) {
		image = 'none';
		nones--;
	}
	return nones > 0
		? null
		: [
				['list-style-position', position ?? 'initial'],
				['list-style-image', image ?? 'initial'],
				['list-style-type', type ?? 'initial']
			];
}
/** One corner: how wide and how high it is. */
function radius_value(s) {
	const p = css_split(s, ' '),
		a = css_value('padding-top', p[0]),
		b = p.length > 1 ? css_value('padding-top', p[1]) : a;
	if (a === undefined || b === undefined || p.length > 2 || (p.length > 1 && (wide_words[a] === true || wide_words[b] === true)))
		return undefined;
	return a === b ? a : `${a} ${b}`;
}
const negative_ok = set_of(
	'margin-top margin-right margin-bottom margin-left top right bottom left letter-spacing word-spacing outline-offset'
);
/** Where the comment ends that starts at `at`. */
const after_comment = (s, at) => {
	const e = $indexOf(s, '*/', at + 2);
	return e < 0 ? s.length : e + 2;
};
/** Leaves out comments. What looks like one in quotes, or in a url without quotes, is none. */
function without_css_comments(s, instead = '') {
	if ($indexOf(s, '/*', 0) < 0) return s;
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c === 92) i++;
		else if (c === 34 || c === 39) {
			for (i++; i < s.length && $charCode(s, i) !== c; i++) if ($charCode(s, i) === 92) i++;
		} else if (c === 40 && i >= 3 && ascii_lower($sub(s, i - 3, i)) === 'url') {
			const end = $indexOf(s, ')', i);
			i = end < 0 ? s.length : end;
		} else if (c === 47 && $charCode(s, i + 1) === 42) {
			out += $sub(s, from, i) + instead;
			from = after_comment(s, i);
			i = from - 1;
		}
	}
	return out + $sub(s, from, s.length);
}
/** Whether brackets and quotes match, and nothing is in it that ends a declaration. */
function well_built(s) {
	const stack = [];
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c === 34 || c === 39) {
			for (i++; ; i++) {
				if (i >= s.length || $charCode(s, i) === 10) return false;
				const d = $charCode(s, i);
				if (d === c) break;
				if (d === 92) i++;
			}
		} else if (c === 40 || c === 91 || c === 123) $push(stack, c === 40 ? 41 : c + 2);
		else if (c === 41 || c === 93 || c === 125) {
			if ($pop(stack) !== c) return false;
		} else if ((c === 59 || c === 33) && stack.length === 0) return false;
	}
	return stack.length === 0;
}
/** One space between parts and after commas. Colors, numbers and words are written as browsers do. */
function tidy_value(s) {
	const list = css_split(s, ',');
	if (list.length > 1) {
		for (let i = 0; i < list.length; i++) {
			if (list[i] === '') return undefined;
			list[i] = tidy_value(list[i]);
		}
		return joined(list, ', ');
	}
	const parts = css_split(s, ' ');
	for (let i = 0; i < parts.length; i++) {
		const p = parts[i],
			c = $charCode(p, 0),
			open = $indexOf(p, '(', 0);
		if (c === 34 || c === 39) {
			const r = css_reader(p),
				v = css_string(r);
			if (r.at === p.length && v !== undefined) parts[i] = css_quoted(v);
			continue;
		}
		if (open > 0 && ends_with(p, ')')) {
			const f = ascii_lower($sub(p, 0, open));
			if (f === 'url') {
				const inner = strip($sub(p, open + 1, p.length - 1));
				parts[i] =
					`url(${$charCode(inner, 0) === 34 || $charCode(inner, 0) === 39 ? css_url($sub(inner, 1, inner.length - 1)) : css_url(inner)})`;
				continue;
			}
			if (f === 'rgb' || f === 'rgba' || f === 'hsl' || f === 'hsla' || f === 'hwb') {
				const col = parse_color(p);
				if (col !== null) parts[i] = color_text(col);
				continue;
			}
			const inner = tidy_value($sub(p, open + 1, p.length - 1));
			if (inner !== undefined) parts[i] = `${$sub(p, 0, open + 1)}${inner})`;
			continue;
		}
		if (c === 35) {
			const col = parse_color(p);
			if (col !== null) parts[i] = color_text(col);
			continue;
		}
		const d = dimension(p);
		if (
			d !== undefined &&
			(d.unit === '' ||
				length_units[d.unit] === true ||
				time_units[d.unit] === true ||
				d.unit === 'deg' ||
				d.unit === 'turn' ||
				d.unit === 'rad' ||
				d.unit === 'fr')
		)
			parts[i] = plain_number(d.n) + d.unit;
	}
	return joined(parts, ' ');
}
const css_url = (s) => (page.old?.bare_urls === true ? s : css_quoted(s));
const css_quoted = (s) => {
	let out = '"';
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		out += c === 34 || c === 92 ? `\\${$char(c)}` : c < 32 ? `\\${hex_text(c)} ` : $char(c);
	}
	return `${out}"`;
};
const hex_text = (n) => {
	let s = '';
	do {
		s = $sub(hex_digits, n & 15, (n & 15) + 1) + s;
		n >>= 4;
	} while (n > 0);
	return s;
};

// Lists of declarations: [name, value, important]

const image_parts = [
		'border-image-source',
		'border-image-slice',
		'border-image-width',
		'border-image-outset',
		'border-image-repeat'
	],
	image_usual = ['none', '100%', '1', '0', 'stretch'];
function expand_image(value) {
	const out = [],
		held = ['', '', '', '', ''],
		fields = css_split(value, '/');
	if (fields.length > 3) return null;
	for (let f = 0; f < fields.length; f++) {
		const p = css_split(fields[f], ' ');
		for (let i = 0; i < p.length; i++) {
			const low = ascii_lower(p[i]),
				number = dimension(low) !== undefined || css_number(low) !== undefined || low === 'fill' || low === 'auto';
			const at = low === 'stretch' || low === 'repeat' || low === 'round' || low === 'space' ? 4 : number ? f + 1 : 0;
			if (at === 0 && (held[0] !== '' || !(low === 'none' || $indexOf(low, '(', 0) > 0))) return null;
			held[at] += (held[at] === '' ? '' : ' ') + (tidy_value(p[i]) ?? '');
		}
		if (f > 0 && held[f + 1] === '' && !(f === 1 && fields.length === 3)) return null;
	}
	for (let i = 0; i < 5; i++) $push(out, [image_parts[i], held[i] === '' ? image_usual[i] : held[i]]);
	return out;
}
/** What a declaration stands for as others: a list of [name, value], or null if the value is wrong. */
function css_expand(name, value) {
	if (!starts_with(name, '--')) value = without_css_comments(value);
	if (page?.old?.as_written(name) === true && longhands(name) === undefined) return [[name, strip(value)]];
	const low = ascii_lower(strip(value)),
		same = (list) => {
			const out = [];
			for (let i = 0; i < list.length; i++) $push(out, [list[i], low]);
			return out;
		};
	const sides = sides_of(name);
	if (sides !== undefined && $indexOf(low, 'var(', 0) < 0) {
		if (wide_words[low] === true) return same(sides);
		const p = css_split(value, ' ');
		if (p.length < 1 || p.length > sides.length) return null;
		const pick = sides.length === 2 ? [p[0], p[1] ?? p[0]] : [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]],
			out = [];
		for (let i = 0; i < sides.length; i++) {
			const v = css_value(sides[i], pick[i]);
			if (v === undefined || (p.length > 1 && wide_words[v] === true)) return null;
			$push(out, [sides[i], v]);
		}
		return out;
	}
	if (border_sides[name] !== undefined && $indexOf(low, 'var(', 0) < 0) {
		const to = border_lines(name);
		let width = 'medium',
			style = 'none',
			color = 'currentcolor';
		if (wide_words[low] === true) width = style = color = low;
		else {
			const p = css_split(value, ' '),
				seen = { __proto__: null };
			if (p.length < 1 || p.length > 3) return null;
			for (let i = 0; i < p.length; i++) {
				let v, what;
				if ((v = css_value('border-top-width', p[i])) !== undefined && wide_words[v] !== true) {
					what = 'w';
					width = v;
				} else if (
					(v = css_value(name === 'outline' ? 'outline-style' : 'border-top-style', p[i])) !== undefined &&
					wide_words[v] !== true
				) {
					what = 's';
					style = v;
				} else if ((v = css_value('color', p[i])) !== undefined && wide_words[v] !== true) {
					what = 'c';
					color = v;
				} else return null;
				if (seen[what] === true) return null;
				seen[what] = true;
			}
		}
		const out = [];
		for (
			let i11 = 0,
				all11 = [
					['width', width],
					['style', style],
					['color', color]
				];
			i11 < all11.length;
			i11++
		) {
			const x12 = all11[i11],
				end = x12[0],
				v = x12[1];
			for (let i = 0; i < to.length; i++) $push(out, [`${to[i]}-${end}`, v]);
		}
		if (name === 'border')
			for (let i = 0; i < image_parts.length; i++) $push(out, [image_parts[i], wide_words[low] === true ? low : image_usual[i]]);
		return out;
	}
	if (name === 'columns' && $indexOf(low, 'var(', 0) < 0) {
		if (wide_words[low] === true) return same(columns_parts);
		const p = css_split(low, ' ');
		let width, count;
		for (let i = 0; i < p.length; i++)
			if (p[i] === 'auto') continue;
			else if (css_number(p[i]) >= 1 && $indexOf(p[i], '.', 0) < 0) {
				if (count !== undefined) return null;
				count = p[i];
			} else {
				if (width !== undefined) return null;
				width = css_value('padding-top', p[i]);
				if (width === undefined || ends_with(width, '%')) return null;
			}
		return p.length > 2
			? null
			: [
					['column-width', width ?? 'auto'],
					['column-count', count ?? 'auto']
				];
	}
	if (name === 'border-radius' && $indexOf(low, 'var(', 0) < 0) {
		if (wide_words[low] === true) return same(radius_parts);
		const two = css_split(value, '/'),
			wide = css_split(two[0], ' '),
			high = css_split(two[1] ?? two[0], ' '),
			out = [];
		if (two.length > 2 || wide.length > 4 || high.length > 4 || two[0] === '' || two[1] === '') return null;
		for (let i = 0; i < 4; i++) {
			const v = css_value(radius_parts[i], `${four_of(wide)[i]} ${four_of(high)[i]}`);
			if (v === undefined) return null;
			$push(out, [radius_parts[i], v]);
		}
		return out;
	}
	if (name === 'list-style' && $indexOf(low, 'var(', 0) < 0)
		return wide_words[low] === true ? same(list_parts) : expand_list(value);
	if (name === 'border-image' && $indexOf(low, 'var(', 0) < 0)
		return wide_words[low] === true ? same(image_parts) : expand_image(value);
	const v = css_value(name, value);
	if (name === 'font' && v !== undefined && page?.old === undefined && $indexOf(low, 'var(', 0) < 0) {
		const line = font_part('line-height', v);
		if (line !== undefined && css_value('line-height', line) === undefined) return null;
	}
	return v === undefined ? null : [[name, v]];
}
const css_name_of = (s) => (starts_with(s, '--') ? s : real_name(ascii_lower(s)));
/** Names that only stand for another one. Most of them are the same with -webkit- before it. */
const old_names = { __proto__: null };
{
	const same = words(
		'align-content align-items align-self animation animation-delay animation-direction animation-duration animation-fill-mode animation-iteration-count animation-name animation-play-state animation-timing-function app-region appearance backface-visibility background-clip background-origin background-size border-bottom-left-radius border-bottom-right-radius border-radius border-top-left-radius border-top-right-radius box-shadow box-sizing clip-path column-count column-gap column-rule column-rule-color column-rule-style column-rule-width column-span column-width columns filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap font-feature-settings hyphenate-character justify-content mask mask-clip mask-composite mask-image mask-origin mask-position mask-repeat mask-size opacity order perspective perspective-origin print-color-adjust shape-image-threshold shape-margin shape-outside text-emphasis text-emphasis-color text-emphasis-position text-emphasis-style text-size-adjust transform transform-origin transform-style transition transition-delay transition-duration transition-property transition-timing-function user-select'
	);
	for (let i = 0; i < same.length; i++) old_names[`-webkit-${same[i]}`] = same[i];
	const others = words(
		'grid-column-gap=column-gap grid-gap=gap grid-row-gap=row-gap page-break-after=break-after page-break-before=break-before page-break-inside=break-inside word-wrap=overflow-wrap -webkit-column-break-after=break-after -webkit-column-break-before=break-before -webkit-column-break-inside=break-inside -webkit-logical-height=block-size -webkit-logical-width=inline-size -webkit-max-logical-height=max-block-size -webkit-max-logical-width=max-inline-size -webkit-min-logical-height=min-block-size -webkit-min-logical-width=min-inline-size'
	);
	for (let i = 0; i < others.length; i++) {
		const p = split(others[i], '=');
		old_names[p[0]] = p[1];
	}
	const sides = ['after', 'block-end', 'before', 'block-start', 'end', 'inline-end', 'start', 'inline-start'];
	for (let i = 0; i < 8; i += 2) {
		old_names[`-webkit-margin-${sides[i]}`] = `margin-${sides[i + 1]}`;
		old_names[`-webkit-padding-${sides[i]}`] = `padding-${sides[i + 1]}`;
		old_names[`-webkit-border-${sides[i]}`] = `border-${sides[i + 1]}`;
		const ends = ['color', 'style', 'width'];
		for (let j = 0; j < 3; j++) old_names[`-webkit-border-${sides[i]}-${ends[j]}`] = `border-${sides[i + 1]}-${ends[j]}`;
	}
}
const real_name = (name) => (page?.old === undefined ? (old_names[name] ?? name) : name);
const known_property = (name) => css_names[name] === true || (starts_with(name, '--') && name.length > 2);
/** Whether a shorthand that is kept whole, or a part of it, says what another property is. */
const is_part = (name, whole) =>
	has(kept_whole, whole) &&
	((starts_with(name, `${whole}-`) && name !== 'flex-direction' && name !== 'flex-wrap' && name !== 'flex-flow') ||
		(whole === 'font' && name === 'line-height' && page.old === undefined));
/** A shorthand replaces its parts, and all of its parts replace what it was while there were variables in it. */
function drop_covered(list, name, made, any) {
	if (page.old !== undefined || !has(all_shorthands, name)) return;
	const kept = made.length === 1 && made[0][0] === name;
	let to = 0;
	for (let i = 0; i < list.length; i++) {
		const of = shorthands_of[list[i][0]];
		if ((kept ? of === undefined || !has(of, name) : list[i][0] !== name) || (!any && list[i][2])) list[to++] = list[i];
	}
	$setLength(list, to);
}
function put_declaration(list, name, value, important) {
	const made = css_expand(name, value);
	if (made === null) return false;
	const whole = page.old === undefined && made.length > 1 && has(all_shorthands, name) ? declared(list, name) : undefined;
	if (whole !== undefined) {
		// Its parts take the place that it had while there were variables in it.
		const all = [];
		for (let i = 0; i < list.length; i++)
			if (list[i] === whole)
				for (let j = 0; j < made.length; j++) {
					note_declared(made[j][0], made[j][1]);
					$push(all, [made[j][0], made[j][1], important]);
				}
			else if (shorthands_of[list[i][0]] === undefined || !has(shorthands_of[list[i][0]], name)) $push(all, list[i]);
		$setLength(list, 0);
		for (let i = 0; i < all.length; i++) $push(list, all[i]);
		return true;
	}
	for (let i = 0; i < made.length; i++) {
		const x13 = made[i],
			n = x13[0],
			v = x13[1];
		note_declared(n, v);
		let at = -1,
			to = 0;
		for (let j = 0; j < list.length; j++) if (!is_part(list[j][0], n)) list[to++] = list[j];
		$setLength(list, to);
		for (let j = 0; j < list.length; j++) if (list[j][0] === n) at = j;
		// Which of two names for the same thing counts depends on their order.
		if (
			at >= 0 &&
			((page.declared.logical === true && (logical_names[n] !== undefined || logical_of[n] !== undefined)) ||
				(page.declared.variables === true && shorthands_of[n] !== undefined))
		) {
			take_out(list, at);
			at = -1;
		}
		if (at >= 0) list[at] = [n, v, important];
		else $push(list, [n, v, important]);
	}
	drop_covered(list, name, made, true);
	return true;
}
/** Reads what is between the braces of a rule, or in an attribute. */
function parse_declarations(s) {
	const list = [],
		parts = css_split_blocks(s);
	for (let i = 0; i < parts.length; i++) {
		let start = 0;
		while (start < parts[i].length)
			if (is_space($charCode(parts[i], start))) start++;
			else if ($charCode(parts[i], start) === 47 && $charCode(parts[i], start + 1) === 42) start = after_comment(parts[i], start);
			else break;
		const colon = $indexOf(parts[i], ':', start);
		if (colon <= start) continue;
		const name = css_name_of(strip(without_css_comments($sub(parts[i], start, colon))));
		let value = strip($sub(parts[i], colon + 1, parts[i].length)),
			important = false;
		const mark = last_mark(value);
		if (mark >= 0 && ascii_lower(strip($sub(value, mark + 1, value.length))) === 'important') {
			important = true;
			value = strip($sub(value, 0, mark));
		}
		if (!known_property(name)) continue;
		// A value that is not important does not replace one that is.
		if (!important) {
			let held = false;
			for (let j = 0; j < list.length; j++) if (list[j][0] === name && list[j][2]) held = true;
			if (held) continue;
		}
		const made = css_expand(name, value);
		if (made === null) continue;
		for (let k = 0; k < made.length; k++) {
			note_declared(made[k][0], made[k][1]);
			let to = 0,
				held = false;
			for (let j = 0; j < list.length; j++)
				if (list[j][0] !== made[k][0] && !is_part(list[j][0], made[k][0])) list[to++] = list[j];
				else if (list[j][2] && !important) {
					if (list[j][0] === made[k][0]) held = true;
					list[to++] = list[j];
				}
			$setLength(list, to);
			if (!held) $push(list, [made[k][0], made[k][1], important]);
		}
		drop_covered(list, name, made, important);
	}
	return list;
}
const last_mark = (s) => {
	for (let i = s.length - 1; i >= 0; i--) if ($charCode(s, i) === 33) return i;
	return -1;
};
/** Splits at semicolons outside of brackets and quotes. */
function css_split_blocks(s) {
	const out = [];
	let depth = 0,
		from = 0;
	for (let i = 0; i <= s.length; i++) {
		const c = i < s.length ? $charCode(s, i) : -1;
		if (c === 34 || c === 39) {
			for (i++; i < s.length && $charCode(s, i) !== c && $charCode(s, i) !== 10; i++) if ($charCode(s, i) === 92) i++;
			continue;
		}
		if (c === 92) {
			i++;
			continue;
		}
		if (c === 47 && $charCode(s, i + 1) === 42) {
			i = after_comment(s, i) - 1;
			continue;
		}
		if (c === 40 || c === 91 || c === 123) depth++;
		else if ((c === 41 || c === 93 || c === 125) && depth > 0) depth--;
		if (c < 0 || (c === 59 && depth === 0)) {
			$push(out, $sub(s, from, i));
			from = i + 1;
		}
	}
	return out;
}
const declared = (list, name) => {
	for (let i = 0; i < list.length; i++) if (list[i][0] === name) return list[i];
	return undefined;
};
/** The value of a shorthand if all that it stands for is there. */
function shorthand_value(list, name) {
	const sides = sides_of(name),
		take = (names) => {
			const out = [];
			let important;
			for (let i = 0; i < names.length; i++) {
				const d = declared(list, names[i]);
				if (d === undefined || (important ??= d[2]) !== d[2]) return undefined;
				$push(out, d[1]);
			}
			return { __proto__: null, values: out, important };
		};
	if (sides !== undefined) {
		const t = take(sides);
		if (t === undefined) return undefined;
		const v = t.values;
		for (let i = 0; i < v.length; i++)
			if (wide_words[v[i]] === true) {
				for (let j = 0; j < v.length; j++) if (v[j] !== v[0]) return undefined;
				return [v[0], t.important];
			}
		if (v.length === 2) return [v[0] === v[1] ? v[0] : `${v[0]} ${v[1]}`, t.important];
		const n = v[1] !== v[3] ? 4 : v[0] !== v[2] ? 3 : v[0] !== v[1] ? 2 : 1;
		return [joined(first_of(v, n), ' '), t.important];
	}
	if (border_sides[name] !== undefined) {
		const to = border_lines(name),
			names = [];
		for (let i = 0; i < to.length; i++)
			($push(names, `${to[i]}-width`), $push(names, `${to[i]}-style`), $push(names, `${to[i]}-color`));
		const t = take(names);
		if (t === undefined) return undefined;
		const v = t.values;
		for (let i = 3; i < v.length; i++) if (v[i] !== v[i % 3]) return undefined;
		if (name === 'border') {
			const image = take(image_parts);
			if (image === undefined || image.important !== t.important) return undefined;
			for (let i = 0; i < 5; i++) if (image.values[i] !== (wide_words[v[0]] === true ? v[0] : image_usual[i])) return undefined;
		}
		if (wide_words[v[0]] === true) return v[0] === v[1] && v[1] === v[2] ? [v[0], t.important] : undefined;
		const out = [];
		if (v[0] !== 'medium') $push(out, v[0]);
		if (v[1] !== 'none') $push(out, v[1]);
		if (v[2] !== 'currentcolor') $push(out, v[2]);
		return [out.length === 0 ? 'medium' : joined(out, ' '), t.important];
	}
	if (name === 'columns') {
		const t = take(columns_parts);
		if (t === undefined) return undefined;
		const v = t.values;
		if (v[0] === v[1]) return [v[0], t.important];
		if (wide_words[v[0]] === true || wide_words[v[1]] === true) return undefined;
		return [v[0] === 'auto' ? v[1] : v[1] === 'auto' ? v[0] : `${v[0]} ${v[1]}`, t.important];
	}
	if (name === 'list-style') {
		const t = take(list_parts);
		if (t === undefined) return undefined;
		const v = t.values,
			out = [];
		if (wide_words[v[0]] === true && v[0] === v[1] && v[1] === v[2]) return [v[0], t.important];
		for (let i = 0; i < 3; i++)
			if (v[i] === 'initial') continue;
			else if (wide_words[v[i]] === true) return undefined;
			else $push(out, v[i]);
		return [joined(out, ' '), t.important];
	}
	if (name === 'border-radius') {
		const t = take(radius_parts);
		if (t === undefined) return undefined;
		const v = t.values,
			wide = [],
			high = [];
		for (let i = 0; i < 4; i++) {
			if (wide_words[v[i]] === true) {
				for (let j = 0; j < 4; j++) if (v[j] !== v[0]) return undefined;
				return [v[0], t.important];
			}
			const p = css_split(v[i], ' ');
			$push(wide, p[0]);
			$push(high, p[1] ?? p[0]);
		}
		const a = few_of_four(wide),
			b = few_of_four(high);
		return [a === b ? a : `${a} / ${b}`, t.important];
	}
	if (name === 'border-image') {
		const t = take(image_parts);
		if (t === undefined) return undefined;
		const v = t.values;
		for (let i = 0; i < 5; i++)
			if (wide_words[v[i]] === true) {
				for (let j = 0; j < 5; j++) if (v[j] !== v[0]) return undefined;
				return [v[0], t.important];
			}
		return [
			v[1] === '100%' && v[2] === '1' && v[3] === '0' && v[4] === 'stretch'
				? v[0]
				: `${v[0]} ${v[1]} / ${v[2]} / ${v[3]} ${v[4]}`,
			t.important
		];
	}
	return undefined;
}
const first_of = (list, n) => {
	const out = [];
	for (let i = 0; i < n; i++) $push(out, list[i]);
	return out;
};
const all_shorthands = [
	'interest-delay',
	'border',
	'border-width',
	'border-style',
	'border-color',
	'border-image',
	'border-radius',
	'border-top',
	'border-right',
	'border-bottom',
	'border-left',
	'margin',
	'padding',
	'inset',
	'scroll-margin',
	'scroll-padding',
	'outline',
	'column-rule',
	'overflow',
	'gap',
	'columns',
	'list-style',
	'margin-inline',
	'margin-block',
	'padding-inline',
	'padding-block',
	'inset-inline',
	'inset-block',
	'scroll-margin-inline',
	'scroll-margin-block',
	'scroll-padding-inline',
	'scroll-padding-block',
	'border-inline',
	'border-block',
	'border-inline-width',
	'border-inline-style',
	'border-inline-color',
	'border-block-width',
	'border-block-style',
	'border-block-color',
	'border-inline-start',
	'border-inline-end',
	'border-block-start',
	'border-block-end'
];
const longhands = (name) => {
	const sides = sides_of(name);
	if (sides !== undefined) return sides;
	if (name === 'border-image') return image_parts;
	if (page?.old === undefined && name === 'border-radius') return radius_parts;
	if (page?.old === undefined && name === 'columns') return columns_parts;
	if (page?.old === undefined && name === 'list-style') return list_parts;
	if (border_sides[name] === undefined) return undefined;
	const to = border_lines(name),
		out = [];
	for (let i = 0; i < to.length; i++) ($push(out, `${to[i]}-width`), $push(out, `${to[i]}-style`), $push(out, `${to[i]}-color`));
	if (name === 'border') for (let i = 0; i < 5; i++) $push(out, image_parts[i]);
	return out;
};
function declarations_text(list) {
	const done = { __proto__: null },
		out = [];
	for (let i = 0; i < list.length; i++) {
		const x14 = list[i],
			name = x14[0],
			value = x14[1],
			important = x14[2];
		if (done[name] === true) continue;
		let whole;
		for (let j = 0; j < all_shorthands.length && whole === undefined; j++) {
			const parts = longhands(all_shorthands[j]);
			if (parts === undefined || !has(parts, name)) continue;
			let fresh = true;
			for (let k = 0; k < parts.length; k++) if (done[parts[k]] === true) fresh = false;
			const v = fresh ? shorthand_value(list, all_shorthands[j]) : undefined;
			if (v !== undefined) {
				whole = `${all_shorthands[j]}: ${v[0]}${v[1] ? ' !important' : ''};`;
				for (let k = 0; k < parts.length; k++) done[parts[k]] = true;
			}
		}
		$push(out, whole ?? `${name}: ${value}${important ? ' !important' : ''};`);
		done[name] = true;
	}
	return joined(out, ' ');
}

/** A style is { read, write }: where its declarations are. Those of an element are in its attribute. */
const inline_style = {
	__proto__: null,
	read: (e) => parse_declarations(get_attribute(e, 'style') ?? ''),
	write(e, list) {
		page.styling = true;
		reacting(() => set_attribute(e, 'style', declarations_text(list)));
		page.styling = false;
	}
};
const rule_style = {
	__proto__: null,
	read: (rule) => rule.$list,
	write(rule, list) {
		rule.$list = list;
	}
};
const style_ops = {
	__proto__: null,
	kind: 'CSSStyleDeclaration',
	length: (t) => t.$about.how.read(t.$about.owner).length,
	at: (t, i) => t.$about.how.read(t.$about.owner)[i][0]
};
function new_style(how, owner, F = CSSStyleDeclaration) {
	const s = new_list(F, style_ops, { __proto__: null, how, owner });
	s.$style = how;
	s.$owner = owner;
	return s;
}
const style_of = (x) => ($isObject(x) && x.$style !== undefined ? x : illegal());
const read_only_style = () =>
	dom_error('NoModificationAllowedError', 'These styles are computed, and therefore the property is read-only.');
function get_property(s, name) {
	if (s.$style === computed_style) return computed_value(s.$owner, name);
	const list = s.$style.read(s.$owner),
		whole = longhands(name);
	if (whole !== undefined) {
		const kept_one = declared(list, name);
		return kept_one !== undefined ? kept_one[1] : (shorthand_value(list, name)?.[0] ?? '');
	}
	return declared(list, name)?.[1] ?? '';
}
function drop_property(list, name) {
	const gone = longhands(name) ?? [],
		out = [];
	for (let i = 0; i < list.length; i++) if (list[i][0] !== name && !has(gone, list[i][0])) $push(out, list[i]);
	return out;
}
function set_property(s, name, value, important) {
	if (s.$style === computed_style) read_only_style();
	const list = copy(s.$style.read(s.$owner));
	if (value === '') {
		const left = drop_property(list, name);
		if (left.length !== list.length) s.$style.write(s.$owner, left);
		return;
	}
	const before = declarations_text(list);
	// What is there already is not written again, and nobody is told.
	if (put_declaration(list, name, value, important) && declarations_text(list) !== before) s.$style.write(s.$owner, list);
}
const CSSStyleDeclaration = new_interface('CSSStyleDeclaration', null, null, {
	get cssText() {
		const s = style_of(this);
		return s.$style === computed_style ? '' : declarations_text(s.$style.read(s.$owner));
	},
	set cssText(x) {
		const s = style_of(this);
		if (s.$style === computed_style) read_only_style();
		s.$style.write(s.$owner, parse_declarations(text(x)));
	},
	get length() {
		const s = style_of(this);
		return s.$style.read(s.$owner).length;
	},
	get parentRule() {
		return style_of(this).$style === rule_style ? this.$owner : null;
	},
	item(index) {
		const s = style_of(this);
		return s.$style.read(s.$owner)[ulong(index)]?.[0] ?? '';
	},
	getPropertyValue(name) {
		return get_property(style_of(this), css_name_of(text(name)));
	},
	getPropertyPriority(name) {
		const s = style_of(this),
			n = css_name_of(text(name));
		if (s.$style === computed_style) return '';
		const list = s.$style.read(s.$owner),
			d = declared(list, n) ?? (longhands(n) !== undefined ? shorthand_value(list, n) : undefined);
		return d !== undefined && d[d.length - 1] ? 'important' : '';
	},
	setProperty(name, value, priority = '') {
		const s = style_of(this);
		name = css_name_of(text(name));
		value = text_or_empty(value);
		priority = text_or_empty(priority);
		if (s.$style === computed_style) read_only_style();
		if (!known_property(name)) return;
		if (priority !== '' && ascii_lower(priority) !== 'important') return;
		set_property(s, name, value, priority !== '');
	},
	removeProperty(name) {
		const s = style_of(this),
			n = css_name_of(text(name));
		if (s.$style === computed_style) read_only_style();
		const old = get_property(s, n);
		set_property(s, n, '', false);
		return old;
	}
});
$define(CSSStyleDeclaration.prototype, $$iterator, $$ArrayValues, 5);
{
	const camel = (s) => {
		let out = '',
			up = false;
		for (let i = 0; i < s.length; i++) {
			const c = $charCode(s, i);
			if (c === 45) {
				up = true;
				continue;
			}
			out += up ? ascii_upper($char(c)) : $char(c);
			up = false;
		}
		return out;
	};
	const add = (idl, name) =>
		add_accessor(
			CSSStyleDeclaration.prototype,
			idl,
			function () {
				return get_property(style_of(this), real_name(name));
			},
			function (x) {
				set_property(style_of(this), real_name(name), text_or_empty(x), false);
			}
		);
	const all = words(css_property_names);
	for (let i = 0; i < all.length; i++) {
		const name = all[i],
			one = camel(name);
		if (starts_with(name, '-webkit-')) add($sub(one, 0, 1) === 'W' ? `w${$sub(one, 1, one.length)}` : one, name);
		add(one, name);
		if ($indexOf(name, '-', 1) >= 0) add(name, name);
	}
	add('cssFloat', 'float');
	// Chrome does not know this name yet, but the others do.
	add('fontWidth', 'font-stretch');
	add('font-width', 'font-stretch');
}

// Rules and sheets

const CSSRule = new_interface('CSSRule', null, null, {
	get cssText() {
		return rule_text(rule_of(this));
	},
	set cssText(x) {
		rule_of(this);
	},
	get parentRule() {
		return rule_of(this).$up;
	},
	get parentStyleSheet() {
		return rule_of(this).$sheet;
	},
	get type() {
		return rule_types[rule_of(this).$rule] ?? 0;
	}
});
constants(CSSRule, {
	STYLE_RULE: 1,
	CHARSET_RULE: 2,
	IMPORT_RULE: 3,
	MEDIA_RULE: 4,
	FONT_FACE_RULE: 5,
	PAGE_RULE: 6,
	KEYFRAMES_RULE: 7,
	KEYFRAME_RULE: 8,
	MARGIN_RULE: 9,
	NAMESPACE_RULE: 10,
	COUNTER_STYLE_RULE: 11,
	SUPPORTS_RULE: 12,
	FONT_FEATURE_VALUES_RULE: 14
});
const rule_types = {
	__proto__: null,
	style: 1,
	import: 3,
	media: 4,
	'font-face': 5,
	page: 6,
	keyframes: 7,
	keyframe: 8,
	namespace: 10,
	'counter-style': 11,
	supports: 12
};
const rule_of = (x) => ($isObject(x) && x.$rule !== undefined ? x : illegal());
const kind_of_rule = (x, kind) => ($isObject(x) && x.$rule === kind ? x : illegal());
const group_of = (x) => ($isObject(x) && x.$rules !== undefined ? x : illegal());
const rule_ops = {
	__proto__: null,
	kind: 'CSSRuleList',
	length: (t) => t.$about.$rules.length,
	at: (t, i) => t.$about.$rules[i]
};
const CSSRuleList = new_interface('CSSRuleList', null, null, {
	get length() {
		return list_for(this, 'CSSRuleList').$about.$rules.length;
	},
	item(index) {
		return item_of(list_for(this, 'CSSRuleList'), index);
	}
});
list_iteration(CSSRuleList);
const rules_shown = (x) => kept(x, 'rules', () => new_list(CSSRuleList, rule_ops, x));
const style_shown = (x) => kept(x, 'style', () => new_style(rule_style, x));
const group_members = {
	get cssRules() {
		return rules_shown(group_of(this));
	},
	insertRule(rule, index = 0) {
		return insert_rule(group_of(this), text(rule), ulong(index));
	},
	deleteRule(index) {
		delete_rule(group_of(this), ulong(index));
	}
};
const CSSStyleRule = new_interface('CSSStyleRule', CSSRule, null, {
	get selectorText() {
		return kind_of_rule(this, 'style').$selector;
	},
	set selectorText(x) {
		const r = kind_of_rule(this, 'style'),
			s = strip(text(x));
		try {
			const list = parse_selectors(s, r.$sheet?.$spaces);
			if ($indexOf(s, ':hover', 0) >= 0 || $indexOf(s, ':active', 0) >= 0) page.feels = true;
			r.$parsed = list;
			r.$selector = selectors_text(list);
		} catch (e) {
			if (!$isObject(e) || e.$name !== 'SyntaxError') throw e;
		}
	},
	get style() {
		return style_shown(kind_of_rule(this, 'style'));
	},
	set style(x) {
		this.style.cssText = x;
	},
	...{}
});
const add_group = (F) =>
	$members(F.prototype, {
		get cssRules() {
			return rules_shown(group_of(this));
		},
		insertRule(rule, index = 0) {
			return insert_rule(group_of(this), text(rule), ulong(index));
		},
		deleteRule(index) {
			delete_rule(group_of(this), ulong(index));
		}
	});
add_group(CSSStyleRule);
$setFlags(CSSStyleRule.prototype.insertRule, 'length', 4);
const CSSGroupingRule = new_interface('CSSGroupingRule', CSSRule, null, {});
add_group(CSSGroupingRule);
const CSSConditionRule = new_interface('CSSConditionRule', CSSGroupingRule, null, {
	get conditionText() {
		return group_of(this).$text;
	}
});
const CSSMediaRule = new_interface('CSSMediaRule', CSSConditionRule, null, {
	get media() {
		const r = kind_of_rule(this, 'media');
		return kept(r, 'media', () => new_media_list(r));
	}
});
const CSSSupportsRule = new_interface('CSSSupportsRule', CSSConditionRule, null, {});
const CSSContainerRule = new_interface('CSSContainerRule', CSSConditionRule, null, {});
const CSSLayerBlockRule = new_interface('CSSLayerBlockRule', CSSGroupingRule, null, {
	get name() {
		return kind_of_rule(this, 'layer').$text;
	}
});
const CSSKeyframesRule = new_interface('CSSKeyframesRule', CSSRule, null, {
	get name() {
		return kind_of_rule(this, 'keyframes').$text;
	},
	set name(x) {
		kind_of_rule(this, 'keyframes').$text = text(x);
	},
	get cssRules() {
		return rules_shown(kind_of_rule(this, 'keyframes'));
	},
	get length() {
		return kind_of_rule(this, 'keyframes').$rules.length;
	},
	appendRule(rule) {
		const r = kind_of_rule(this, 'keyframes'),
			made = parse_rules(text(rule), 'keyframes', r, r.$sheet);
		if (made.length > 0) $push(r.$rules, made[0]);
	},
	deleteRule(select) {
		const r = kind_of_rule(this, 'keyframes'),
			key = frame_key(text(select));
		for (let i = r.$rules.length - 1; i >= 0; i--)
			if (r.$rules[i].$text === key) {
				take_out(r.$rules, i);
				return;
			}
	},
	findRule(select) {
		const r = kind_of_rule(this, 'keyframes'),
			key = frame_key(text(select));
		for (let i = r.$rules.length - 1; i >= 0; i--) if (r.$rules[i].$text === key) return r.$rules[i];
		return null;
	}
});
const CSSKeyframeRule = new_interface('CSSKeyframeRule', CSSRule, null, {
	get keyText() {
		return kind_of_rule(this, 'keyframe').$text;
	},
	set keyText(x) {
		kind_of_rule(this, 'keyframe').$text = frame_key(text(x));
	},
	get style() {
		return style_shown(kind_of_rule(this, 'keyframe'));
	},
	set style(x) {
		this.style.cssText = x;
	}
});
const CSSFontFaceRule = new_interface('CSSFontFaceRule', CSSRule, null, {
	get style() {
		return style_shown(kind_of_rule(this, 'font-face'));
	}
});
const CSSPageRule = new_interface('CSSPageRule', CSSGroupingRule, null, {
	get selectorText() {
		return kind_of_rule(this, 'page').$text;
	},
	get style() {
		return style_shown(kind_of_rule(this, 'page'));
	}
});
const CSSImportRule = new_interface('CSSImportRule', CSSRule, null, {
	get href() {
		return kind_of_rule(this, 'import').$import.url;
	},
	get media() {
		const r = kind_of_rule(this, 'import');
		return kept(r, 'media', () => new_media_list(r));
	},
	set media(x) {
		this.media.mediaText = x;
	},
	get styleSheet() {
		return imported_sheet(kind_of_rule(this, 'import'));
	},
	get layerName() {
		return kind_of_rule(this, 'import').$import.layer;
	},
	get supportsText() {
		return kind_of_rule(this, 'import').$import.supports;
	}
});
const CSSNamespaceRule = new_interface('CSSNamespaceRule', CSSRule, null, {});
const CSSPropertyRule = new_interface('CSSPropertyRule', CSSRule, null, {
	get name() {
		return kind_of_rule(this, 'property').$text;
	}
});
const rule_interfaces = {
	__proto__: null,
	style: CSSStyleRule,
	media: CSSMediaRule,
	supports: CSSSupportsRule,
	container: CSSContainerRule,
	layer: CSSLayerBlockRule,
	keyframes: CSSKeyframesRule,
	keyframe: CSSKeyframeRule,
	'font-face': CSSFontFaceRule,
	page: CSSPageRule,
	import: CSSImportRule,
	namespace: CSSNamespaceRule,
	property: CSSPropertyRule
};
const frame_key = (s) => {
	const all = split(s, ',');
	for (let i = 0; i < all.length; i++) {
		const k = ascii_lower(strip(all[i]));
		all[i] = k === 'from' ? '0%' : k === 'to' ? '100%' : k;
	}
	return joined(all, ', ');
};
const tidy_selector = (s) => {
	let out = '';
	const parts = css_split(joined(words(s), ' '), ',');
	for (let i = 0; i < parts.length; i++) out += (i > 0 ? ', ' : '') + parts[i];
	return out;
};
function new_rule(kind, sheet, up, words_of_rule) {
	const r = $make((rule_interfaces[kind] ?? CSSRule).prototype, 'Plain');
	r.$rule = kind;
	r.$sheet = sheet;
	r.$up = up;
	r.$text = words_of_rule;
	return r;
}

/** `@namespace`, with a name or without, and an address in quotes or in `url()`. Says whether it makes sense. */
function declare_space(sheet, head) {
	const r = css_reader(head);
	let name = '';
	css_spaces(r);
	if (ident_at(head, r.at) && ascii_lower($sub(head, r.at, r.at + 4)) !== 'url(') {
		name = css_name(r);
		css_spaces(r);
	}
	let ns = $sub(head, r.at, head.length);
	if (ascii_lower($sub(ns, 0, 4)) === 'url(' && ends_with(ns, ')')) ns = strip($sub(ns, 4, ns.length - 1));
	else if ($charCode(ns, 0) !== 34 && $charCode(ns, 0) !== 39) return false;
	if ($charCode(ns, 0) === 34 || $charCode(ns, 0) === 39) {
		const v = css_string(css_reader(ns));
		if (v === undefined) return false;
		ns = v;
	}
	if (sheet !== undefined && sheet !== null) {
		sheet.$spaces ??= { __proto__: null };
		sheet.$spaces[name] = ns;
	}
	return true;
}

/** Reads the rules of a sheet or a group. */
function parse_rules(s, inside, up, sheet) {
	const out = [],
		n = s.length;
	let i = 0;
	const skip = () => {
		const r = css_reader(s);
		r.at = i;
		css_spaces(r);
		i = r.at;
	};
	/** Up to one of these characters outside of brackets and quotes. */
	const until = (stops) => {
		let depth = 0;
		for (; i < n; i++) {
			const c = $charCode(s, i);
			if (depth === 0 && $indexOf(stops, $char(c), 0) >= 0) return c;
			if (c === 34 || c === 39) {
				for (i++; i < n && $charCode(s, i) !== c && $charCode(s, i) !== 10; i++) if ($charCode(s, i) === 92) i++;
			} else if (c === 92) i++;
			else if (c === 47 && $charCode(s, i + 1) === 42) {
				const e = $indexOf(s, '*/', i + 2);
				i = e < 0 ? n : e + 1;
			} else if (c === 40 || c === 91 || c === 123) depth++;
			else if (depth > 0 && (c === 41 || c === 93 || c === 125)) depth--;
		}
		return -1;
	};
	const block = () => {
		i++;
		const from = i;
		until('}');
		const body = $sub(s, from, i);
		i++;
		return body;
	};
	for (;;) {
		skip();
		if (inside === 'sheet' && ($sub(s, i, i + 4) === '<!--' || $sub(s, i, i + 3) === '-->')) {
			i += $charCode(s, i) === 60 ? 4 : 3;
			continue;
		}
		if (i >= n) return out;
		if ($charCode(s, i) === 125) {
			i++;
			continue;
		}
		const from = i;
		if ($charCode(s, i) !== 64) {
			const stop = until(inside === 'style' ? '{;' : '{');
			if (stop < 0 || stop === 59) {
				i++;
				if (stop < 0) return out;
				continue;
			}
			const head = strip(without_css_comments($sub(s, from, i))),
				body = block();
			if (inside === 'keyframes') {
				const r = new_rule('keyframe', sheet, up, frame_key(head));
				r.$list = parse_declarations(body);
				$push(out, r);
				continue;
			}
			let parsed;
			try {
				const r = css_reader(head);
				r.spaces = sheet?.$spaces;
				parsed = selector_list(r, head, { __proto__: null, relative: false, nested: inside === 'style' });
				if (r.at < head.length || head === '') bad_selector(head);
			} catch (e) {
				if (!$isObject(e) || e.$name !== 'SyntaxError') throw e;
				continue;
			}
			const r = new_rule('style', sheet, up, '');
			r.$selector = selectors_text(parsed);
			r.$parsed = parsed;
			style_block(r, body, sheet);
			$push(out, r);
			continue;
		}
		i++;
		const at = i;
		while (i < n && is_name_char($charCode(s, i))) i++;
		const name = ascii_lower($sub(s, at, i)),
			head_from = i,
			stop = until('{;'),
			raw = $sub(s, head_from, i),
			head = strip(joined(words(without_css_comments(raw)), ' '));
		if (stop !== 123 && name === 'namespace' && !declare_space(sheet, head)) {
			i++;
			continue;
		}
		if (stop !== 123) {
			i++;
			if (name === 'import') {
				const about = inside === 'sheet' && may_import(out) ? read_import(head) : undefined;
				if (about === undefined) continue;
				const r = new_rule(name, sheet, up, about.media);
				r.$import = about;
				$push(out, r);
				continue;
			}
			if (name === 'namespace' || (name === 'layer' && inside === 'sheet'))
				$push(out, new_rule(name === 'layer' ? 'layer-list' : name, sheet, up, head));
			continue;
		}
		const body = block(),
			plain = starts_with(name, '-webkit-') ? $sub(name, 8, name.length) : name;
		if (plain === 'keyframes') {
			const r = new_rule(
				'keyframes',
				sheet,
				up,
				$charCode(head, 0) === 34 || $charCode(head, 0) === 39 ? $sub(head, 1, head.length - 1) : head
			);
			r.$rules = parse_rules(body, 'keyframes', r, sheet);
			$push(out, r);
		} else if (
			name === 'media' ||
			name === 'supports' ||
			name === 'container' ||
			name === 'layer' ||
			name === 'starting-style' ||
			name === 'scope'
		) {
			const r = new_rule(name, sheet, up, name === 'media' ? media_text(raw) : head);
			if (name === 'starting-style') page.has_starts = true;
			if (inside === 'style') {
				r.$rules = [];
				const wrap = new_rule('style', sheet, r, '');
				wrap.$selector = '&';
				wrap.$parsed = parse_selectors('&');
				style_block(wrap, body, sheet);
				if (wrap.$list.length > 0) $push(r.$rules, wrap);
				for (let k = 0; k < wrap.$rules.length; k++) $push(r.$rules, wrap.$rules[k]);
			} else r.$rules = parse_rules(body, inside, r, sheet);
			$push(out, r);
		} else if (name === 'font-face' || name === 'page' || name === 'property' || name === 'counter-style') {
			const r = new_rule(name, sheet, up, head);
			r.$list = name === 'font-face' || name === 'property' ? loose_declarations(body) : parse_declarations(body);
			if (name === 'page') r.$rules = [];
			$push(out, r);
		}
	}
}
/** `@import` comes before all rules but `@layer` without a block. */
const may_import = (rules) => {
	for (let i = 0; i < rules.length; i++) if (rules[i].$rule !== 'import' && rules[i].$rule !== 'layer-list') return false;
	return true;
};
/** Descriptors are kept as they are. */
const loose_declarations = (s) => {
	const out = [],
		parts = css_split_blocks(without_css_comments(s));
	for (let i = 0; i < parts.length; i++) {
		const c = $indexOf(parts[i], ':', 0);
		if (c > 0)
			$push(out, [
				ascii_lower(strip($sub(parts[i], 0, c))),
				tidy_value(strip($sub(parts[i], c + 1, parts[i].length))) ?? '',
				false
			]);
	}
	return out;
};
/** What is in the braces of a style rule: declarations, and rules inside of it. */
function style_block(r, body, sheet) {
	if ($indexOf(body, '{', 0) < 0) {
		r.$list = parse_declarations(body);
		r.$rules = [];
		return;
	}
	let plain = '',
		nested = '',
		from = 0,
		depth = 0;
	for (let i = 0; i <= body.length; i++) {
		const c = i < body.length ? $charCode(body, i) : 59;
		if (c === 34 || c === 39) {
			for (i++; i < body.length && $charCode(body, i) !== c; i++) if ($charCode(body, i) === 92) i++;
			continue;
		}
		if (c === 123) depth++;
		else if (c === 125) {
			depth--;
			if (depth === 0) {
				nested += $sub(body, from, i + 1);
				from = i + 1;
			}
		} else if (c === 59 && depth === 0) {
			plain += `${$sub(body, from, i)};`;
			from = i + 1;
		}
	}
	r.$list = parse_declarations(plain);
	r.$rules = parse_rules(nested, 'style', r, sheet);
}
function rule_text(r) {
	const inner = (list) => {
		let out = '';
		for (let i = 0; i < list.length; i++) out += `\n  ${rule_text(list[i])}`;
		return `${out}\n`;
	};
	switch (r.$rule) {
		case 'style': {
			const d = declarations_text(r.$list);
			return r.$rules.length === 0
				? `${r.$selector} { ${d}${d === '' ? '' : ' '}}`
				: `${r.$selector} {${d === '' ? '' : `\n  ${d}`}${inner(r.$rules)}}`;
		}
		case 'keyframe': {
			const d = declarations_text(r.$list);
			return `${r.$text} { ${d}${d === '' ? '' : ' '}}`;
		}
		case 'keyframes':
			return `@keyframes ${r.$text} { ${inner(r.$rules)}}`;
		case 'font-face':
		case 'property':
		case 'page':
		case 'counter-style': {
			const d = declarations_text(r.$list);
			return `@${r.$rule}${r.$text === '' ? '' : ` ${r.$text}`} { ${d}${d === '' ? '' : ' '}}`;
		}
		case 'import': {
			const x = r.$import;
			return `@import url(${css_quoted(x.url)})${x.layer === null ? '' : x.layer === '' ? ' layer' : ` layer(${x.layer})`}${x.supports === null ? '' : ` supports(${x.supports})`}${r.$text === '' ? '' : ` ${r.$text}`};`;
		}
		case 'namespace':
			return `@${r.$rule} ${r.$text};`;
		case 'layer-list':
			return `@layer ${r.$text};`;
		default:
			return `@${r.$rule}${r.$text === '' ? '' : ` ${r.$text}`} {${inner(r.$rules)}}`;
	}
}
function insert_rule(group, s, index) {
	if (index > group.$rules.length)
		dom_error('IndexSizeError', `The index provided (${index}) is larger than the maximum index (${group.$rules.length}).`);
	const sheet = group.$sheet ?? group,
		inside = group.$rule === 'keyframes' ? 'keyframes' : group.$rule === 'style' ? 'style' : 'sheet',
		made = parse_rules(s, inside, group.$rule === undefined ? null : group, sheet);
	if (made.length !== 1) dom_error('SyntaxError', `Failed to parse the rule '${s}'.`);
	if (made[0].$rule === 'import' && sheet.$made)
		dom_error('SyntaxError', "Can't insert @import rules into a constructed stylesheet.");
	if (made[0].$rule === 'import')
		for (let i = 0; i < index; i++)
			if (group.$rules[i].$rule !== 'import' && group.$rules[i].$rule !== 'layer-list')
				dom_error('HierarchyRequestError', 'Failed to insert the rule.');
	put_in(group.$rules, index, made[0]);
	if (made[0].$rule === 'import' && sheet.$owner !== null && page.load !== undefined) reload_imports(sheet);
	return index;
}
function delete_rule(group, index) {
	if (index >= group.$rules.length)
		dom_error(
			'IndexSizeError',
			group.$rules.length === 0
				? 'Style sheet is empty (length 0).'
				: `The index provided (${index}) is larger than the maximum index (${group.$rules.length - 1}).`
		);
	const r = group.$rules[index];
	take_out(group.$rules, index);
	r.$up = null;
	r.$sheet = null;
}

const StyleSheet = new_interface('StyleSheet', null, null, {
	get type() {
		sheet_of(this);
		return 'text/css';
	},
	get href() {
		return sheet_of(this).$href;
	},
	get ownerNode() {
		return sheet_of(this).$owner;
	},
	get parentStyleSheet() {
		return sheet_of(this).$by?.$sheet ?? null;
	},
	get title() {
		const s = sheet_of(this);
		return s.$owner === null ? null : said_by(s.$owner, 'title') || null;
	},
	get media() {
		const s = sheet_of(this);
		return kept(s, 'media', () => new_media_list(s));
	},
	set media(x) {
		this.media.mediaText = x;
	},
	get disabled() {
		return sheet_of(this).$off;
	},
	set disabled(x) {
		sheet_of(this).$off = !!x;
	}
});
const as_sheet = (x) => ($isObject(x) && x.$off !== undefined ? x : type_failure("Failed to convert value to 'CSSStyleSheet'."));
const sheet_of = (x) => ($isObject(x) && x.$off !== undefined ? x : illegal());
function new_sheet(proto, owner, href, media, s) {
	const sheet = $make(proto, 'Plain');
	sheet.$off = false;
	sheet.$owner = owner;
	sheet.$href = href;
	sheet.$from = sheet_base(owner, href);
	sheet.$text = media_text(media);
	sheet.$made = owner === null;
	sheet.$rules = [];
	sheet.$rules = parse_rules(s, 'sheet', null, sheet);
	return sheet;
}
/** What the addresses in a sheet go by, from when it was read: where it came from, or the page. */
const sheet_base = (owner, href) =>
	href !== null && parse_url('a', parse_url(href)) !== null ? href : base_for_files(owner?.$document ?? page.document);
/** The addresses in a style of an element go by the base of the page at that time. After another one, some can go by either. */
function note_style_base(e, before, value) {
	if ($indexOf(value, 'url(', 0) < 0) return;
	const base = base_url(e.$document);
	e.$style_base = $indexOf(before, 'url(', 0) < 0 || e.$style_base === undefined || e.$style_base === base ? base : null;
}
$$SheetOf = (s, url) => {
	const sheet = new_sheet(CSSStyleSheet.prototype, null, null, '', s);
	sheet.$from = sheet_base(null, url);
	sheet.$rules = without_imports(sheet.$rules);
	return sheet;
};
const without_imports = (rules) => {
	const out = [];
	for (let i = 0; i < rules.length; i++) if (rules[i].$rule !== 'import') $push(out, rules[i]);
	return out;
};
const CSSStyleSheet = new_interface(
	'CSSStyleSheet',
	StyleSheet,
	function (options) {
		options = dictionary(options);
		const media = options.media,
			s = new_sheet(
				proto_for(this, CSSStyleSheet),
				null,
				null,
				media === undefined ? '' : text($isObject(media) && media.$media_of !== undefined ? media.mediaText : media),
				''
			);
		s.$off = !!options.disabled;
		return s;
	},
	{
		get ownerRule() {
			return sheet_of(this).$by ?? null;
		},
		get cssRules() {
			return rules_shown(sheet_of(this));
		},
		get rules() {
			return rules_shown(sheet_of(this));
		},
		insertRule(rule, index = 0) {
			return insert_rule(sheet_of(this), text(rule), ulong(index));
		},
		deleteRule(index) {
			delete_rule(sheet_of(this), ulong(index));
		},
		addRule(selector = 'undefined', style = 'undefined', index) {
			const s = sheet_of(this);
			insert_rule(s, `${selector}{${style}}`, index === undefined ? s.$rules.length : ulong(index));
			return -1;
		},
		removeRule(index = 0) {
			delete_rule(sheet_of(this), ulong(index));
		},
		replace(s) {
			sheet_of(this);
			try {
				this.replaceSync(s);
			} catch (e) {
				return new_rejected(e);
			}
			return new_resolved(this);
		},
		replaceSync(s) {
			const sheet = sheet_of(this);
			if (!sheet.$made) dom_error('NotAllowedError', "Can't call replaceSync on non-constructed CSSStyleSheets.");
			sheet.$rules = without_imports(parse_rules(text(s), 'sheet', null, sheet));
		}
	}
);
for (const name of ['insertRule', 'addRule', 'removeRule']) $setFlags(CSSStyleSheet.prototype[name], 'length', 4);
const media_of = (x) => ($isObject(x) && x.$media_of !== undefined ? x.$media_of : illegal());
const media_ops = {
	__proto__: null,
	kind: 'MediaList',
	length: (t) => media_parts(t.$about).length,
	at: (t, i) => media_parts(t.$about)[i]
};
const media_parts = (o) => (o.$text === '' ? [] : css_split(o.$text, ','));
const MediaList = new_interface('MediaList', null, null, {
	get mediaText() {
		return media_of(this).$text;
	},
	set mediaText(x) {
		media_of(this).$text = media_text(text_or_empty(x));
	},
	get length() {
		return media_parts(media_of(this)).length;
	},
	item(index) {
		return media_parts(media_of(this))[ulong(index)] ?? null;
	},
	appendMedium(x) {
		const o = media_of(this),
			m = media_text(text(x));
		if (!has(media_parts(o), m)) o.$text = o.$text === '' ? m : `${o.$text}, ${m}`;
	},
	deleteMedium(x) {
		const o = media_of(this),
			m = media_text(text(x)),
			all = media_parts(o),
			at = place_of(all, m);
		if (at < 0) dom_error('NotFoundError', `Failed to delete '${m}'.`);
		take_out(all, at);
		o.$text = joined(all, ', ');
	},
	toString() {
		return media_of(this).$text;
	}
});
const new_media_list = (o) => {
	const l = new_list(MediaList, media_ops, o);
	l.$media_of = o;
	return l;
};
const sheet_list = {
	__proto__: null,
	kind: 'StyleSheetList',
	length: (t) => sheets_in(t.$about).length,
	at: (t, i) => sheets_in(t.$about)[i]
};
const StyleSheetList = new_interface('StyleSheetList', null, null, {
	get length() {
		return sheets_in(list_for(this, 'StyleSheetList').$about).length;
	},
	item(index) {
		return item_of(list_for(this, 'StyleSheetList'), index);
	}
});
list_iteration(StyleSheetList);
const new_sheet_list = (root) => new_list(StyleSheetList, sheet_list, root);
function sheets_in(root) {
	const out = [];
	for (let n = root; n !== null; n = following(n, root)) if (n.$sheet !== undefined && n.$sheet !== null) $push(out, n.$sheet);
	return out;
}
/** The sheet of an element. The text of a style element is read when it changes. */
const sheet_for = (e) => e.$sheet ?? null;
function read_sheet(e) {
	const type = ascii_lower(get_attribute(e, 'type') ?? ''),
		turn = (e.$turn = $next(e.$turn ?? 0, 1));
	e.$sheet = undefined;
	// The parser reads it once all of its text is there.
	if (e.$unread === true) return;
	if (!is_connected(e) || (type !== '' && type !== 'text/css')) return;
	e.$sheet = new_sheet(CSSStyleSheet.prototype, e, null, get_attribute(e, 'media') ?? '', own_text(e));
	const sheet = e.$sheet,
		imports = page.load !== undefined && asks_imports(sheet);
	if (!imports) {
		// Each time that it is read, it says so, unless it has gone by then.
		if (e.$document === page.document && e.$ns === HTML)
			start_timer(
				() => {
					if (is_connected(e)) fire(e, 'load');
				},
				0,
				[],
				false
			).loads = 'sheet';
		return;
	}
	let good = true;
	sheet_task(
		e.$blocks_scripts === true && media_holds(sheet.$text),
		() => {
			if (e.$turn === turn) good = load_imports(sheet, base_for_files(e.$document), e.$document);
		},
		() => {
			if (e.$turn === turn) fire(e, good ? 'load' : 'error');
		}
	);
}
const is_style = (e) => e.$node === 1 && e.$local === 'style' && (e.$ns === HTML || e.$ns === SVG);
function all_read(e) {
	e.$unread = undefined;
	if (is_connected(e)) read_sheet(e);
}
insert_steps.style = (e, connected) => {
	if (connected) read_sheet(e);
};
children_steps.style = (e) => {
	if (is_connected(e)) read_sheet(e);
};
remove_steps.style = (e) => {
	e.$turn = $next(e.$turn ?? 0, 1);
	e.$sheet = undefined;
};
attribute_steps.style = (e, local, old, value) => {
	if (local === 'media' && e.$sheet !== undefined) e.$sheet.$text = media_text(value ?? '');
	else if (local === 'type' && is_connected(e)) read_sheet(e);
};

// Media queries. What they ask about is an input, as `page.media` says.

const media_text = (s) => {
	const parts = css_split(without_css_comments(s, '/**/'), ','),
		out = [];
	if (parts.length === 1) {
		const r = css_reader(parts[0]);
		css_spaces(r);
		if (r.at >= r.s.length) return '';
	}
	if (parts.length === 0) return 'not all';
	for (let i = 0; i < parts.length; i++) $push(out, query_text(parts[i]) ?? 'not all');
	return joined(out, ', ');
};
const no_media_type = set_of('not and or only layer');
/** The next character if no more spaces and comments are before it. */
const after_space = (r) => {
	css_spaces(r);
	return css_peek(r);
};
/** A name, but not that of a function, in small letters. The reader stays where it is if there is none. */
const query_word = (r) => {
	const from = r.at;
	if (!ident_at(r.s, r.at)) return undefined;
	const name = css_name(r);
	if (css_peek(r) !== 40) return ascii_lower(name);
	r.at = from;
	return undefined;
};
/** One query as it is written back, or undefined if it makes no sense. */
function query_text(s) {
	const r = css_reader(s);
	let first = after_space(r),
		type = query_word(r),
		way = '';
	if (type === 'not' || type === 'only') {
		way = `${type} `;
		first = after_space(r);
		type = query_word(r);
		if (type === undefined && way === 'only ') return undefined;
		if (type === undefined) r.at = 0;
	}
	let out = '';
	if (type !== undefined) {
		if (no_media_type[type] === true) return undefined;
		out = way + css_escaped(type);
		first = after_space(r);
		if (r.at >= r.s.length) return out;
		if (query_word(r) !== 'and') return undefined;
		out = out === 'all' ? '' : `${out} and `;
	}
	const c = condition_text(r, type === undefined);
	css_spaces(r);
	return c === undefined || r.at < r.s.length ? undefined : out + c;
}
function condition_text(r, may_or) {
	const from = (css_spaces(r), r.at);
	if (query_word(r) === 'not') {
		const x = in_brackets(r);
		return x === undefined ? undefined : `not ${x}`;
	}
	r.at = from;
	let out = in_brackets(r),
		by;
	while (out !== undefined) {
		const c = after_space(r);
		if (r.at >= r.s.length || c === 41) return out;
		const word = query_word(r);
		if ((word !== 'and' && word !== 'or') || (by !== undefined && by !== word) || (word === 'or' && !may_or)) return undefined;
		by = word;
		const x = in_brackets(r);
		if (x === undefined) return undefined;
		out += ` ${by} ${x}`;
	}
	return out;
}
function in_brackets(r) {
	const c = after_space(r),
		from = r.at;
	if (c !== 40) {
		if (!ident_at(r.s, r.at)) return undefined;
		css_name(r);
		if (css_peek(r) !== 40) return undefined;
	}
	const open = r.at,
		end = query_block(r);
	if (end === undefined) return undefined;
	const raw = $sub(r.s, from, end);
	if (c !== 40) return raw;
	const closed = $charCode(r.s, end - 1) === 41 && end - 1 > open,
		inside = css_reader($sub(r.s, open + 1, closed ? end - 1 : end));
	const x = condition_text(inside, true);
	css_spaces(inside);
	if (x !== undefined && inside.at >= inside.s.length) return `(${x})`;
	const f = feature_text(without_css_comments(inside.s, '/**/'));
	return f === undefined ? raw : `(${f})`;
}
/** The end of the brackets that open here. Undefined if other brackets in them do not match. */
function query_block(r) {
	const stack = [];
	while (r.at < r.s.length) {
		const c = $charCode(r.s, r.at);
		if (c === 92) {
			css_escape(r);
			continue;
		}
		if (c === 34 || c === 39) {
			if (css_string(r) === undefined) return undefined;
			continue;
		}
		if (c === 47 && $charCode(r.s, r.at + 1) === 42) {
			r.at = after_comment(r.s, r.at);
			continue;
		}
		r.at++;
		if (c === 40 || c === 91 || c === 123) $push(stack, c === 40 ? 41 : c + 2);
		else if (c === 41 || c === 93 || c === 125) {
			if (stack[stack.length - 1] !== c) return undefined;
			stack.length--;
			if (stack.length === 0) return r.at;
		}
	}
	return r.at;
}
/** The name of a feature, and `min` or `max` if it starts so. */
const feature_name = (name) => {
	const webkit = starts_with(name, '-webkit-'),
		rest = webkit ? $sub(name, 8, name.length) : name,
		bound = starts_with(rest, 'min-') ? 'min' : starts_with(rest, 'max-') ? 'max' : undefined,
		plain = (webkit ? '-webkit-' : '') + (bound === undefined ? rest : $sub(rest, 4, rest.length));
	const fits =
		bound === undefined ||
		(range_features[plain] === true && !ends_with(plain, 'segments') && (webkit || !starts_with(plain, '-')));
	return { __proto__: null, name: fits ? plain : '', bound };
};
function feature_text(s) {
	const r = css_reader(s);
	css_spaces(r);
	const name = query_word(r),
		next = after_space(r);
	if (name !== undefined && r.at >= s.length) {
		const f = feature_name(name);
		return f.bound === undefined && (range_features[f.name] === true || feature_words[f.name] !== undefined) ? name : undefined;
	}
	if (name !== undefined && next === 58) {
		const f = feature_name(name),
			v = feature_value(f.name, $sub(s, r.at + 1, s.length));
		return v === undefined ? undefined : `${name}: ${v}`;
	}
	const marks = range_marks(s);
	if (marks.length === 3) {
		const left = strip(ascii_lower(marks[0])),
			right = strip(ascii_lower(marks[2]));
		if (range_features[left] === true) {
			const v = feature_value(left, marks[2]);
			return v === undefined ? undefined : `${left} ${marks[1]} ${v}`;
		}
		const v = range_features[right] === true ? feature_value(right, marks[0]) : undefined;
		return v === undefined ? undefined : `${v} ${marks[1]} ${right}`;
	}
	if (marks.length === 5) {
		const f = strip(ascii_lower(marks[2]));
		if (range_features[f] !== true || marks[1] === '=' || $charCode(marks[1], 0) !== $charCode(marks[3], 0)) return undefined;
		const v = feature_value(f, marks[0]),
			w = feature_value(f, marks[4]);
		return v === undefined || w === undefined ? undefined : `${v} ${marks[1]} ${f} ${marks[3]} ${w}`;
	}
	return undefined;
}
/** What stands between the marks of a range, and the marks. */
const range_marks = (s) => {
	const marks = [];
	let from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c !== 60 && c !== 62 && c !== 61) continue;
		$push(marks, strip($sub(s, from, i)));
		const two = c !== 61 && $charCode(s, i + 1) === 61;
		$push(marks, $sub(s, i, i + (two ? 2 : 1)));
		if (two) i++;
		from = i + 1;
	}
	$push(marks, strip($sub(s, from, s.length)));
	return marks;
};
/** The value of a feature as it is written back, or undefined if the feature does not take it. */
function feature_value(name, s) {
	const r = css_reader(s);
	let out = '';
	// What is written with backslashes means the same without them.
	while (r.at < s.length) out += $charCode(s, r.at) === 92 ? css_escape(r) : $sub(s, r.at, ++r.at);
	s = ascii_lower(joined(words(without_css_comments(out)), ' '));
	if (range_features[name] !== true) {
		if (feature_words[name] === undefined) return undefined;
		if (feature_words[name] === '0 1') {
			const n = css_functions(s) ? calculated(s)?.[''] : css_number(s);
			return n === 0 || n === 1 ? (css_functions(s) ? `calc(${n})` : `${n}`) : undefined;
		}
		return has(words(feature_words[name]), s) ? s : undefined;
	}
	if (ends_with(name, 'aspect-ratio')) {
		const slash = $indexOf(s, '/', 0);
		const part = (x) => {
			const n = ratio_part(x);
			return n === undefined || n < 0 ? undefined : css_functions(x) ? `calc(${plain_number(n)})` : plain_number(n);
		};
		// A division in a calculation is none of the ratio.
		const whole = css_functions(s) && calculated(s) !== undefined;
		const a = part(strip(slash < 0 || whole ? s : $sub(s, 0, slash))),
			b = slash < 0 || whole ? '1' : part(strip($sub(s, slash + 1, s.length)));
		return a === undefined || b === undefined ? undefined : `${a} / ${b}`;
	}
	if (css_functions(s)) {
		const got = calculated(s);
		if (got === undefined) return undefined;
		if (got.text !== undefined)
			return name === 'width' || ends_with(name, 'height') || ends_with(name, 'width') ? got.text : undefined;
		const units = [],
			fits = (u) =>
				name === 'resolution'
					? u === 'dppx'
					: ends_with(name, 'pixel-ratio') || whole_features[name] === true
						? u === ''
						: u !== '' && u !== '%' && length_units[u] === true;
		let text = '';
		for (const u in got) put_sorted(units, u);
		for (let i = 0; i < units.length; i++) {
			const n = got[units[i]];
			if (!fits(units[i])) return undefined;
			if ($math_abs(n) === Infinity || n !== n) return undefined;
			text += `${i === 0 ? '' : n < 0 ? ' - ' : ' + '}${plain_number(i === 0 ? n : $math_abs(n))}${units[i]}`;
		}
		return `calc(${text})`;
	}
	if (whole_features[name] === true) {
		const n = $indexOf(s, '.', 0) >= 0 || $indexOf(s, 'e', 0) >= 0 ? undefined : css_number(s);
		return n === undefined ? undefined : `${n}`;
	}
	if (name === '-webkit-device-pixel-ratio') {
		const n = css_number(s);
		return n === undefined ? undefined : plain_number(n);
	}
	const d = dimension(s);
	if (d === undefined) return undefined;
	if (name === 'resolution') return resolution_units[d.unit] === undefined || d.n < 0 ? undefined : plain_number(d.n) + d.unit;
	if (d.unit === '') return d.n === 0 ? '0' : undefined;
	return d.unit === '%' || length_units[d.unit] !== true ? undefined : plain_number(d.n) + d.unit;
}
const ratio_part = (s) => (css_functions(s) ? calculated(s)?.[''] : css_number(s));
const resolution_units = { __proto__: null, x: 1, dppx: 1, dpi: 1 / 96, dpcm: 2.54 / 96 };
/** Works out a calculation as far as its units let it: a sum with a number for each unit, or `text` if it is no sum. */
function calculated(s) {
	const p = { __proto__: null, text: s, at: 0 },
		x = unit_term(p);
	skip_space(p);
	return p.at < s.length ? undefined : x;
}
function unit_term(p) {
	const s = p.text,
		c = p.at < s.length ? $charCode(s, p.at) : 0,
		from = p.at;
	if (is_digit_code(c) || c === 46 || c === 45 || c === 43) {
		let i = from + 1;
		for (; i < s.length; i++) {
			const d = $charCode(s, i);
			if (is_digit_code(d) || is_ascii_letter(d) || d === 46 || d === 37) continue;
			if ((d === 43 || d === 45) && ($charCode(s, i - 1) | 32) === 101 && is_digit_code($charCode(s, i - 2))) continue;
			break;
		}
		p.at = i;
		const d = dimension($sub(s, from, i));
		if (d === undefined || (d.unit !== '' && length_units[d.unit] !== true && resolution_units[d.unit] === undefined))
			return undefined;
		const pixel = fixed_lengths[d.unit];
		return resolution_units[d.unit] !== undefined
			? { __proto__: null, dppx: d.n * resolution_units[d.unit] }
			: pixel !== undefined
				? { __proto__: null, px: d.n * pixel }
				: { __proto__: null, [d.unit]: d.n };
	}
	let i = from;
	while (i < s.length && is_name_char($charCode(s, i))) i++;
	const f = $sub(s, from, i);
	if (i >= s.length || $charCode(s, i) !== 40) {
		p.at = i;
		return calc_words[f] === undefined ? undefined : { __proto__: null, '': calc_words[f] };
	}
	if (f !== '' && f !== 'calc' && f !== 'min' && f !== 'max' && f !== 'clamp') return undefined;
	const all = [];
	p.at = i + 1;
	for (;;) {
		const x = unit_sum(p);
		if (x === undefined || x.text !== undefined) return undefined;
		$push(all, x);
		skip_space(p);
		const d = p.at < s.length ? $charCode(s, p.at++) : 41;
		if (d === 41) break;
		if (d !== 44) return undefined;
	}
	if (f === '' || f === 'calc') return all.length === 1 ? all[0] : undefined;
	if (f === 'clamp' && all.length !== 3) return undefined;
	let one,
		same = true;
	for (let j = 0; j < all.length; j++)
		for (const u in all[j]) {
			if (u === '') return undefined;
			one ??= u;
			same = same && one === u;
		}
	if (one === undefined) return undefined;
	if (!same || (fixed_lengths[one] === undefined && one !== 'dppx'))
		return { __proto__: null, text: `${f}(${joined(css_split($sub(s, i + 1, p.at - 1), ','), ', ')})` };
	let n = all[0][one];
	if (f === 'clamp') n = $max(n, $min(all[1][one], all[2][one]));
	else for (let j = 1; j < all.length; j++) n = f === 'min' ? $min(n, all[j][one]) : $max(n, all[j][one]);
	return { __proto__: null, [one]: n };
}
function unit_product(p) {
	skip_space(p);
	let a = unit_term(p);
	while (a !== undefined) {
		const back = p.at;
		skip_space(p);
		const c = p.at < p.text.length ? $charCode(p.text, p.at) : 0;
		if (c !== 42 && c !== 47) {
			p.at = back;
			return a;
		}
		p.at++;
		skip_space(p);
		const b = unit_term(p),
			plain = (x) => {
				for (const u in x) if (u !== '') return false;
				return true;
			};
		if (b === undefined || a.text !== undefined || b.text !== undefined || (!plain(b) && (c === 47 || !plain(a))))
			return undefined;
		const by = plain(b) ? (c === 42 ? b[''] : 1 / b['']) : a[''],
			from = plain(b) ? a : b,
			x = { __proto__: null };
		for (const u in from) x[u] = from[u] * by;
		a = x;
	}
	return a;
}
function unit_sum(p) {
	const a = unit_product(p);
	while (a !== undefined) {
		const back = p.at;
		skip_space(p);
		const c = p.at < p.text.length ? $charCode(p.text, p.at) : 0;
		if ((c !== 43 && c !== 45) || p.at === back || !is_space($charCode(p.text, p.at + 1))) {
			p.at = back;
			return a;
		}
		p.at++;
		const b = unit_product(p);
		if (b === undefined || a.text !== undefined || b.text !== undefined || (a[''] === undefined) !== (b[''] === undefined))
			return undefined;
		for (const u in b) a[u] = (a[u] ?? 0) + (c === 43 ? b[u] : -b[u]);
	}
	return a;
}
page.media = undefined;
/** Whether a search runs, which tries each screen that makes a difference. */
page.tries_screens = false;
/** `at` is what it is compared with, if that is all that anybody learns about it. */
const media_value = (name, at = undefined) => {
	if (page.tries_screens) $asksScreen(at === undefined ? name : `${name} ${at}`);
	if (page.media === undefined) $refuse('layout');
	if (page.media[name] === undefined) $refuse(page.tries_screens ? `media query: ${name}` : 'layout');
	return page.media[name];
};
const fixed_lengths = {
	__proto__: null,
	px: 1,
	in: 96,
	cm: 96 / 2.54,
	mm: 9.6 / 2.54,
	q: 2.4 / 2.54,
	pt: 96 / 72,
	pc: 16
};
/** DESIGN 6: a window whose size is not declared has at least so much room. */
const least_room = (side, usual) => (page.tries_screens ? $min(page.media[side], usual) : (page.media?.[side] ?? usual));
/** The size of a length in pixels, as far as a query can know it. */
const query_length = (s) => {
	const d = dimension(s);
	if (d === undefined) return undefined;
	const k =
		d.unit === '' && d.n === 0
			? 1
			: d.unit === 'em' || d.unit === 'rem'
				? 16
				: d.unit === 'ex' || d.unit === 'ch' || d.unit === 'vw' || d.unit === 'vh'
					? undefined
					: fixed_lengths[d.unit];
	return k === undefined ? undefined : d.n * k;
};
const query_number = (name, s) => {
	if (css_functions(s) && !ends_with(name, 'aspect-ratio')) {
		const all = calculated(s);
		if (all === undefined || all.text !== undefined) return $refuse('layout');
		let n = 0;
		for (const u in all) n += u === '' || u === 'dppx' ? all[u] : (query_size(all[u], u) ?? $refuse('layout'));
		return n;
	}
	const d = dimension(s);
	if (d !== undefined && resolution_units[d.unit] !== undefined) return d.n * resolution_units[d.unit];
	if (d !== undefined && d.unit !== '') return query_size(d.n, d.unit) ?? $refuse('layout');
	const slash = $indexOf(s, ' / ', 0);
	return slash > 0 ? ratio_part($sub(s, 0, slash)) / ratio_part($sub(s, slash + 3, s.length)) : css_number(s);
};
/** A length of a query, or undefined if it needs the size of letters. */
const query_size = (n, unit) => {
	const side = $sub(unit, unit.length - 2, unit.length);
	if ((side === 'vw' || side === 'vh') && unit.length < 4) return (n * media_value(side === 'vw' ? 'width' : 'height')) / 100;
	return query_length(`${n}${unit}`);
};
const range_features = set_of(
		'width height aspect-ratio resolution color color-index monochrome device-width device-height device-aspect-ratio horizontal-viewport-segments vertical-viewport-segments -webkit-device-pixel-ratio'
	),
	whole_features = set_of('color color-index monochrome horizontal-viewport-segments vertical-viewport-segments'),
	feature_words = {
		__proto__: null,
		orientation: 'portrait landscape',
		hover: 'none hover',
		'any-hover': 'none hover',
		pointer: 'none coarse fine',
		'any-pointer': 'none coarse fine',
		'prefers-color-scheme': 'light dark',
		'prefers-reduced-motion': 'no-preference reduce',
		'prefers-contrast': 'no-preference more less custom',
		'prefers-reduced-transparency': 'no-preference reduce',
		'forced-colors': 'none active',
		scripting: 'none initial-only enabled',
		update: 'none slow fast',
		'overflow-block': 'none scroll paged',
		'overflow-inline': 'none scroll',
		'display-mode': 'fullscreen standalone minimal-ui browser window-controls-overlay picture-in-picture tabbed unframed',
		'color-gamut': 'srgb p3 rec2020',
		'dynamic-range': 'standard high',
		scan: 'progressive interlace',
		'device-posture': 'continuous folded',
		grid: '0 1',
		'-webkit-transform-3d': '0 1'
	};
/** Whether a list of queries holds: true or false. What is not known counts as false. */
function media_holds(s) {
	if (s === '') return true;
	const all = css_split(s, ',');
	for (let i = 0; i < all.length; i++) if (query_holds(ascii_lower(all[i])) === true) return true;
	return false;
}
/** Undefined for what no browser understands, which is not true and not false. */
function query_holds(s) {
	let not = false,
		at = 0;
	if (starts_with(s, 'only ')) at = 5;
	else if (starts_with(s, 'not ') && $indexOf(css_split(s, ' ')[1], '(', 0) < 0) {
		not = true;
		at = 4;
	}
	const parts = css_split($sub(s, at, s.length), ' '),
		type = parts[0];
	if (type === 'not' || $indexOf(type, '(', 0) >= 0) return condition_holds(s);
	let answer = type === 'all' || type === 'screen';
	if (answer && parts.length > 1) answer = condition_holds(strip($sub(s, at + type.length + 5, s.length)));
	return answer === undefined ? undefined : not ? !answer : answer;
}
function condition_holds(s) {
	const parts = css_split(s, ' ');
	if (parts[0] === 'not') {
		const x = condition_holds(strip($sub(s, 4, s.length)));
		return x === undefined ? undefined : !x;
	}
	if (parts.length > 1) {
		const all = parts[1] === 'and';
		let doubt = false;
		if (parts.length % 2 === 0 || (!all && parts[1] !== 'or')) return undefined;
		for (let i = 3; i < parts.length; i += 2) if (parts[i] !== parts[1]) return undefined;
		for (let i = 0; i < parts.length; i += 2) {
			const x = condition_holds(parts[i]);
			if (x === undefined) doubt = true;
			else if (x !== all) return x;
		}
		return doubt ? undefined : all;
	}
	if (!starts_with(s, '(') || !ends_with(s, ')')) return undefined;
	const inner = $sub(s, 1, s.length - 1);
	if ($charCode(inner, 0) === 40 || starts_with(inner, 'not ')) return condition_holds(inner);
	// It is known if it is as it is written back.
	if (feature_text(inner) !== inner) return undefined;
	const asked = (name) => media_value(name === '-webkit-device-pixel-ratio' ? 'resolution' : name, '');
	const colon = $indexOf(inner, ': ', 0);
	if (colon > 0) {
		const { name, bound } = feature_name($sub(inner, 0, colon)),
			value = $sub(inner, colon + 2, inner.length);
		if (range_features[name] !== true) return `${asked(name)}` === (css_functions(value) ? $sub(value, 5, 6) : value);
		return is_in_order(name, bound === undefined ? '=' : bound === 'min' ? '>=' : '<=', query_number(name, value));
	}
	const marks = range_marks(inner);
	if (marks.length === 1) {
		const v = `${asked(inner)}`;
		return v !== 'none' && v !== 'no-preference' && v !== '0';
	}
	const flip = { __proto__: null, '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=' };
	if (marks.length === 3 && range_features[marks[0]] === true)
		return is_in_order(marks[0], marks[1], query_number(marks[0], marks[2]));
	return (
		is_in_order(marks[2], flip[marks[1]], query_number(marks[2], marks[0])) &&
		(marks.length === 3 || is_in_order(marks[2], marks[3], query_number(marks[2], marks[4])))
	);
}
const in_order = (a, how, b) =>
	how === '=' ? a === b : how === '<' ? a < b : how === '>' ? a > b : how === '<=' ? a <= b : a >= b;
const is_in_order = (name, how, b) =>
	in_order(media_value(name === '-webkit-device-pixel-ratio' ? 'resolution' : name, `${how} ${b}`), how, b);
const query_of = (x) => ($isObject(x) && x.$query !== undefined ? x : illegal());
page.queries = [];
const MediaQueryList = new_interface('MediaQueryList', EventTarget, null, {
	get media() {
		return query_of(this).$query;
	},
	get matches() {
		return media_holds(query_of(this).$query);
	},
	addListener(f) {
		query_of(this);
		this.addEventListener('change', f);
	},
	removeListener(f) {
		query_of(this);
		this.removeEventListener('change', f);
	}
});
add_handlers(MediaQueryList.prototype, 'change');
function match_media(s) {
	const q = new_target(MediaQueryList.prototype),
		m = media_text(s),
		all = m === '' ? [] : css_split(m, ',');
	q.$query = joined(all, ', ');
	q.$held = page.media === undefined || page.tries_screens ? undefined : media_holds(q.$query);
	return q;
}
/** The input changed, so lists that hold now and did not before, or the other way around, say so. */
function media_changed(values) {
	for (const name in values) (page.media ??= { __proto__: null })[name] = values[name];
	for (let i = 0; i < page.queries.length; i++) {
		const q = page.queries[i],
			now = media_holds(q.$query);
		if (now === q.$held) continue;
		q.$held = now;
		fire(q, 'change', MediaQueryListEvent, false, false, { matches: now, media: q.$query });
	}
}

// Which declarations reach an element

const inherited_names = set_of(
	'color cursor direction text-shadow text-rendering font-family font-size font-style font-variant font-weight font-stretch letter-spacing line-height list-style-type list-style-position list-style-image text-align text-indent text-transform visibility white-space word-spacing word-break overflow-wrap pointer-events user-select caret-color accent-color color-scheme quotes orphans widows tab-size writing-mode fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset text-anchor interactivity border-collapse border-spacing caption-side empty-cells'
);
const initial_values = {
	__proto__: null,
	'color-scheme': 'normal',
	color: 'rgb(0, 0, 0)',
	'outline-style': 'none',
	'outline-width': '3px',
	'outline-offset': '0px',
	'interest-delay-start': 'normal',
	'interest-delay-end': 'normal',
	'fill-opacity': '1',
	'stroke-opacity': '1',
	'stop-opacity': '1',
	'color-scheme': 'normal',
	'flood-opacity': '1',
	'shape-image-threshold': '0',
	'background-color': 'rgba(0, 0, 0, 0)',
	display: 'inline',
	visibility: 'visible',
	opacity: '1',
	position: 'static',
	transform: 'none',
	filter: 'none',
	float: 'none',
	clear: 'none',
	'overflow-x': 'visible',
	'overflow-y': 'visible',
	'z-index': 'auto',
	'pointer-events': 'auto',
	cursor: 'auto',
	direction: 'ltr',
	'font-style': 'normal',
	'font-weight': '400',
	'font-size': '16px',
	'text-align': 'start',
	'text-transform': 'none',
	'white-space': 'normal',
	'box-sizing': 'content-box',
	'margin-top': '0px',
	'margin-right': '0px',
	'margin-bottom': '0px',
	'margin-left': '0px',
	'padding-top': '0px',
	'padding-right': '0px',
	'padding-bottom': '0px',
	'padding-left': '0px',
	'border-top-style': 'none',
	'border-right-style': 'none',
	'border-bottom-style': 'none',
	'border-left-style': 'none',
	'border-top-width': '0px',
	'border-right-width': '0px',
	'border-bottom-width': '0px',
	'border-left-width': '0px',
	'animation-composition': 'replace',
	'animation-timeline': 'auto',
	'animation-range-start': 'normal',
	'animation-range-end': 'normal',
	'transition-behavior': 'normal',
	'animation-name': 'none',
	'animation-duration': '0s',
	'animation-delay': '0s',
	'animation-iteration-count': '1',
	'animation-direction': 'normal',
	'animation-fill-mode': 'none',
	'animation-play-state': 'running',
	'animation-timing-function': 'ease',
	'transition-property': 'all',
	'transition-duration': '0s',
	'transition-delay': '0s',
	'transition-timing-function': 'ease',
	animation: 'none',
	transition: 'all',
	'flex-direction': 'row',
	'flex-wrap': 'nowrap',
	'flex-grow': '0',
	'flex-shrink': '1',
	order: '0',
	'user-select': 'auto',
	'letter-spacing': 'normal',
	'word-spacing': '0px',
	'text-indent': '0px',
	'outline-color': 'currentcolor',
	'column-rule-color': 'currentcolor',
	'text-decoration-color': 'currentcolor',
	'text-emphasis-color': 'currentcolor',
	'border-top-color': 'currentcolor',
	'border-right-color': 'currentcolor',
	'border-bottom-color': 'currentcolor',
	'border-left-color': 'currentcolor',
	'flex-basis': 'auto',
	'content-visibility': 'visible',
	zoom: '1',
	translate: 'none',
	rotate: 'none',
	scale: 'none',
	'clip-path': 'none',
	content: 'normal',
	'counter-reset': 'none',
	'counter-increment': 'none',
	'counter-set': 'none',
	'list-style-type': 'disc',
	'list-style-position': 'outside',
	'list-style-image': 'none',
	'border-image-source': 'none',
	'border-image-slice': '100%',
	'border-image-width': '1',
	'border-image-outset': '0',
	'border-image-repeat': 'stretch',
	fill: 'rgb(0, 0, 0)',
	stroke: 'none',
	'stroke-width': '1px',
	'transform-origin': undefined
};
const more_initials = {
	__proto__: null,
	'scrollbar-gutter': 'auto',
	'row-gap': 'normal',
	'column-gap': 'normal',
	'text-shadow': 'none',
	'text-rendering': 'auto',
	'object-fit': 'fill',
	'box-shadow': 'none',
	'line-height': 'normal',
	'border-spacing': '0px',
	'border-collapse': 'separate',
	'background-image': 'none',
	'max-width': 'none',
	'max-height': 'none',
	'overflow-clip-margin': '0px',
	'align-content': 'normal',
	'border-top-left-radius': '0px',
	'border-top-right-radius': '0px',
	'border-bottom-right-radius': '0px',
	'border-bottom-left-radius': '0px'
};
const outline_ring = { __proto__: null, 'outline-style': 'auto', 'outline-width': '1px', 'outline-color': 'rgb(16, 16, 16)' },
	focus_ring = { __proto__: null, kind: 'state', name: 'focus-visible' };
const in_fullscreen = (e) => page.fullscreens.length > 0 && has(page.fullscreens, e) && e !== root_element(page.document);
/** What nothing of the page can change while an element is in fullscreen. */
const fullscreen_style = {
	__proto__: null,
	position: 'fixed',
	top: '0px',
	right: '0px',
	bottom: '0px',
	left: '0px',
	'margin-top': '0px',
	'margin-right': '0px',
	'margin-bottom': '0px',
	'margin-left': '0px',
	'box-sizing': 'border-box',
	'min-width': '0px',
	'max-width': 'none',
	'min-height': '0px',
	'max-height': 'none',
	'user-select': 'text',
	width: '100%',
	height: '100%',
	transform: 'none'
};
for (let i = 0; i < 4; i++) {
	const side = ['top', 'right', 'bottom', 'left'][i];
	fullscreen_style[`iframe border-${side}-style`] = 'none';
	fullscreen_style[`iframe border-${side}-width`] = '0px';
	fullscreen_style[`iframe border-${side}-color`] = 'currentcolor';
	fullscreen_style[`iframe padding-${side}`] = '0px';
}
/** What the browser's own sheet says, as far as the standard fixes it. */
function browser_style(e, name) {
	if (name === 'object-fit' && in_fullscreen(e)) return 'contain';
	if (e.$ns !== HTML) return page.old === undefined ? foreign_style(e, name) : undefined;
	if (name === 'content-visibility')
		return ascii_lower(get_attribute(e, 'hidden') ?? '') === 'until-found' ? 'hidden' : undefined;
	if (outline_ring[name] !== undefined) {
		$seen(FOCUS);
		return page.focused === e && passes(e, focus_ring, null, undefined) ? outline_ring[name] : undefined;
	}
	const v = attribute_style(e, name) ?? sheet_value(e, name);
	return page.old !== undefined &&
		(only_new[name] === true || v === 'match-parent' || (v === 'inherit' && starts_with(name, 'border-')))
		? undefined
		: v;
}
function browser_said(e, name) {
	const v = browser_style(e, name);
	return v !== undefined && css_kinds[name] === 'color' && is_dark(e) && attribute_style(e, name) === undefined
		? dark_twin(e, v)
		: v;
}
const only_new = set_of('border-spacing border-collapse overflow-clip-margin line-height text-shadow min-width min-height');
/** Whether a feature query holds. */
function supports_holds(s) {
	s = strip(s);
	const parts = css_split(s, ' ');
	if (ascii_lower(parts[0]) === 'not') return !supports_holds($sub(s, 4, s.length));
	if (parts.length > 2 && (ascii_lower(parts[1]) === 'and' || ascii_lower(parts[1]) === 'or') && $charCode(s, 0) === 40) {
		const and = ascii_lower(parts[1]) === 'and';
		let answer = and;
		for (let i = 0; i < parts.length; i += 2)
			answer = and ? answer && supports_holds(parts[i]) : answer || supports_holds(parts[i]);
		return answer;
	}
	if (starts_with(ascii_lower(s), 'selector(')) {
		try {
			return all_sound(parse_selectors($sub(s, 9, s.length - 1)));
		} catch {
			return false;
		}
	}
	if (!starts_with(s, '(')) return false;
	const inner = strip($sub(s, 1, s.length - 1)),
		colon = $indexOf(inner, ':', 0);
	if (starts_with(inner, '(') || starts_with(ascii_lower(inner), 'not ')) return supports_holds(inner);
	return colon > 0 && supports_value(strip($sub(inner, 0, colon)), strip($sub(inner, colon + 1, inner.length)));
}
const supports_value = (name, value) => {
	name = css_name_of(name);
	return known_property(name) && css_expand(name, value) !== null;
};
/** All layers of a tree are in one that stands for what is in none. */
const new_layer = (up, name) => ({ __proto__: null, up, name, kids: [], nth: 0 });
/** The layer that `@layer a.b` means inside another. Which one comes first in the sheets decides, as far as that rule applies. */
function layer_named(from, name, when) {
	const names = name === '' ? [''] : split(name, '.');
	let at = from;
	for (let i = 0; i < names.length; i++) {
		const called = strip(names[i]);
		let next;
		// One without a name is always a new one.
		if (called !== '') for (let k = 0; k < at.kids.length; k++) if (at.kids[k].name === called) next = at.kids[k];
		if (next === undefined) {
			next = new_layer(at, called);
			next.nth = at.kids.length;
			if (all_media_hold(when)) $push(at.kids, next);
		}
		at = next;
	}
	return at;
}
const top_layer_of = (x) => {
	while (x.up !== undefined) x = x.up;
	return x;
};
function layer_path(x) {
	const out = [];
	for (; x.up !== undefined; x = x.up) put_in(out, 0, x.nth);
	return out;
}
/** Above 0 if what is in the layer `a` wins over what is in `b`: later ones do, and what is directly in one wins over all layers in it. */
function layer_order(a, b) {
	if (a === b) return 0;
	const p = layer_path(a),
		q = layer_path(b);
	for (let i = 0; ; i++) {
		if (i >= p.length || i >= q.length) return q.length - p.length;
		if (p[i] !== q[i]) return p[i] - q[i];
	}
}
/**
 * Calls `f` for every style rule that can apply now, with the selectors that it has when it is inside of others, and with the media
 * queries around it. They are left to whoever needs the answer: most of them only say how something looks.
 */
function each_rule(rules, f, outer, when, layer) {
	for (let i = 0; i < rules.length; i++) {
		const r = rules[i];
		switch (r.$rule) {
			case 'style': {
				const list = outer === undefined ? r.$parsed : nested_in(r.$parsed, outer);
				f(r, list, when, layer);
				if (r.$rules.length > 0) each_rule(r.$rules, f, list, when, layer);
				break;
			}
			case 'media':
				each_rule(r.$rules, f, outer, { __proto__: null, text: r.$text, outer: when }, layer);
				break;
			case 'supports':
				if (supports_holds(r.$text)) each_rule(r.$rules, f, outer, when, layer);
				break;
			case 'layer':
				each_rule(r.$rules, f, outer, when, layer_named(layer, r.$text, when));
				break;
			case 'layer-list': {
				const names = css_split(r.$text, ',');
				for (let k = 0; k < names.length; k++) layer_named(layer, names[k], when);
				break;
			}
			case 'scope':
				if (page.tries_screens) $refuse('@scope');
				break;
			case 'starting-style':
				if (for_start) each_rule(r.$rules, f, outer, when, layer);
				break;
			case 'import': {
				const inner = imported_rules(r);
				if (inner !== undefined)
					each_rule(inner, f, outer, when, r.$import.layer === null ? layer : layer_named(layer, r.$import.layer, when));
				break;
			}
			case 'container':
				$refuse('layout');
		}
	}
}
/** Whether all media queries around a rule hold. */
function all_media_hold(when) {
	for (let x = when; x !== undefined; x = x.outer) if (!media_holds(x.text)) return false;
	return true;
}
/** The selectors of a rule inside another. `&` stands for the outer ones, and is in front if it is not written. */
const asks_outer = (list) => {
	for (let i = 0; i < list.length; i++)
		for (let j = 0; j < list[i].parts.length; j++)
			for (let k = 0; k < list[i].parts[j].length; k++) {
				const t = list[i].parts[j][k];
				if (t.kind === 'nest' || (t.list !== undefined && asks_outer(t.list))) return true;
			}
	return false;
};
function nested_in(list, outer, inside = false) {
	const is = { __proto__: null, kind: 'is', list: outer },
		extra = heavier(outer),
		out = [];
	for (let i = 0; i < list.length; i++) {
		const x = list[i];
		if (x.bad !== undefined) {
			$push(out, x);
			continue;
		}
		let found = 0;
		const parts = [];
		let more = 0;
		for (let j = 0; j < x.parts.length; j++) {
			const p = [];
			for (let k = 0; k < x.parts[j].length; k++) {
				const t = x.parts[j][k];
				if (t.kind === 'nest') {
					found++;
					more += extra;
					$push(p, is);
				} else if (t.list !== undefined && asks_outer(t.list)) {
					// Written inside of the brackets of another one.
					const inner = nested_in(t.list, outer, true),
						u = { __proto__: null, kind: t.kind, list: inner, shown: t.shown, a: t.a, b: t.b, last: t.last, type: t.type };
					found++;
					if (!(t.kind === 'is' && t.shown === 'where')) more += heavier(inner) - heavier(t.list);
					$push(p, u);
				} else $push(p, t);
			}
			$push(parts, p);
		}
		if (found === 0 && !inside) more = extra;
		const y = {
			__proto__: null,
			parts,
			by: copy(x.by),
			weight: x.weight + more,
			pseudo: x.pseudo,
			slotted: x.slotted,
			part: x.part,
			after: x.after,
			bad: x.bad
		};
		if (found === 0 && !inside) {
			put_in(parts, 0, [is]);
			put_in(y.by, 1, ' ');
		}
		$push(out, y);
	}
	return out;
}
const has_all = (all, some) => {
	for (let i = 0; i < some.length; i++) if (!has(all, some[i])) return false;
	return true;
};
const passes_all = (e, tests) => {
	if (tests !== undefined) for (let i = 0; i < tests.length; i++) if (!passes(e, tests[i], null, undefined)) return false;
	return true;
};
/** What `exportparts` calls these parts one tree further out. */
function names_outside(host, names) {
	const out = [],
		all = split(get_attribute(host, 'exportparts') ?? '', ',');
	for (let i = 0; i < all.length; i++) {
		const p = split(all[i], ':'),
			inner = strip(p[0]),
			outer = p.length > 1 ? strip(p[1]) : inner;
		if (p.length <= 2 && inner !== '' && outer !== '' && has(names, inner)) $push(out, outer);
	}
	return out;
}
/** While nothing can change, the rules that reach an element are found once, and each value is worked out once. */
let known_rules;
/** The element that is asked for what `@starting-style` says of it, and whether rules are looked up for that. */
let starting = null,
	for_start = false;
function with_known_rules(f) {
	if (known_rules !== undefined) return f();
	known_rules = [];
	try {
		return f();
	} finally {
		for (let i = 0; i < known_rules.length; i++) known_rules[i].$reached = known_rules[i].$worked_out = undefined;
		known_rules = undefined;
	}
}
function rules_for(e, pseudo_name) {
	if (known_rules === undefined) return find_rules(e, pseudo_name);
	if (e.$reached === undefined) {
		e.$reached = { __proto__: null };
		$push(known_rules, e);
	}
	return (e.$reached[(starting === e ? 'start ' : '') + (pseudo_name ?? '')] ??= find_rules(e, pseudo_name));
}
const has_pseudo_rule = (e, pseudo_name) => {
	const all = rules_for(e, pseudo_name);
	for (let i = 0; i < all.length; i++) if (all_media_hold(all[i][4])) return true;
	return false;
};
/** All declarations that reach an element, each as [list, weight, order, sheet, media queries, layer]. Those of its own have the weight -1. */
function find_rules(e, pseudo_name) {
	const found = [];
	for_start = starting === e;
	let order = 0,
		around = null;
	const from = (root, in_root, host = undefined, names = undefined) => {
		const all = sheets_in(root),
			adopted = root.$kept?.adopted;
		if (adopted !== undefined) for (let i = 0; i < adopted.length; i++) $push(all, adopted[i]);
		const unlayered = new_layer(undefined, '');
		for (let i = 0; i < all.length; i++) {
			const s = all[i];
			if (!sheet_applies(s, root)) continue;
			each_rule(
				s.$rules,
				(r, list, when, layer) => {
					order++;
					let weight = -1;
					for (let j = 0; j < list.length; j++) {
						const x = list[j];
						if (x.weight <= weight) continue;
						if (
							names !== undefined
								? x.part !== undefined &&
									(x.pseudo === '::part' ? undefined : x.pseudo) === pseudo_name &&
									has_all(names, x.part) &&
									fits(host, x, x.parts.length - 1, null, in_root) &&
									passes_all(e, x.after)
								: x.part !== undefined
									? false
									: x.slotted !== undefined
										? (x.pseudo === '::slotted' ? undefined : x.pseudo) === pseudo_name &&
											around !== null &&
											fits(around, x, x.parts.length - 1, null, in_root) &&
											any_fits(e, x.slotted, null, undefined)
										: x.pseudo === pseudo_name && fits(e, x, x.parts.length - 1, null, in_root)
						)
							weight = x.weight;
					}
					if (weight < 0) return;
					$push(found, [r.$list, weight, order, r.$sheet, when, layer]);
				},
				undefined,
				undefined,
				unlayered
			);
		}
	};
	const root = root_of(e);
	// Parts are named by the trees outside, one after another.
	if (root.$mode !== undefined && has_attribute(e, 'part'))
		for (let names = words(get_attribute(e, 'part')), t = root; names.length > 0 && t.$mode !== undefined;) {
			const host = t.$host,
				up = root_of(host);
			from(up, up.$mode !== undefined ? up : undefined, host, names);
			names = names_outside(host, names);
			t = up;
		}
	if (e.$shadow !== null) from(e.$shadow, e.$shadow);
	for (around = slot_of(e); around !== null; around = slot_of(around)) from(root_of(around), root_of(around));
	from(root, root.$mode !== undefined ? root : undefined);
	if (pseudo_name === undefined && has_attribute(e, 'style')) $push(found, [inline_style.read(e), -1, 0, null]);
	return found;
}
const is_important = (e, name, pseudo = undefined) => {
	const all = rules_for(e, pseudo);
	for (let i = 0; i < all.length; i++) {
		const d = declared(all[i][0], name);
		if (d !== undefined && d[2] && all_media_hold(all[i][4])) return true;
	}
	return false;
};
/** What the sheets and the element itself say about a property, or undefined. */
/** What can be said about the marker of a list. */
const marker_names = set_of(
	'color content cursor direction font-family font-feature-settings font-kerning font-language-override font-optical-sizing font-palette font-size font-size-adjust font-stretch font-style font-synthesis-small-caps font-synthesis-style font-synthesis-weight font-variant-alternates font-variant-caps font-variant-east-asian font-variant-emoji font-variant-ligatures font-variant-numeric font-variant-position font-variation-settings font-weight hyphens letter-spacing line-break line-height overflow-wrap quotes tab-size text-combine-upright text-decoration-skip-ink text-emphasis-color text-emphasis-position text-emphasis-style text-orientation text-shadow text-transform text-wrap-style word-break word-spacing'
);
const marker_style = { __proto__: null, 'white-space': 'pre', 'text-transform': 'none', 'text-indent': '0px' };
const for_marker = (name) =>
	marker_names[name] === true || starts_with(name, '--') || starts_with(name, 'animation') || starts_with(name, 'transition');
/** The sheet that the last answer of `cascaded` is from, or null for the element itself. */
let said_in;
function cascaded(e, name, pseudo_name) {
	said_in = undefined;
	if (pseudo_name === PICKER && !(is_html(e, 'select') && pops_up(e))) return undefined;
	// No page can change this one.
	if (e.$local === 'marquee' && e.$ns === HTML && pseudo_name === undefined && (name === 'overflow-x' || name === 'overflow-y'))
		return 'hidden';
	if (pseudo_name === '::marker' && page.old === undefined && !for_marker(name)) return undefined;
	if (pseudo_name === undefined && in_fullscreen(e)) {
		const v = fullscreen_style[name] ?? (is_html(e, 'iframe') ? fullscreen_style[`iframe ${name}`] : undefined);
		if (v !== undefined) return v;
	}
	if (pseudo_name === undefined && page.old === undefined) {
		const v = must_be(e, name);
		if (v !== undefined) return v;
	}
	const all = rules_for(e, pseudo_name);
	let best,
		important = false,
		inline = false,
		weight = 0,
		order = 0,
		layer,
		from;
	for (let i = 0; i < all.length; i++) {
		const r = all[i],
			d = declared_part(e, r[0], name, pseudo_name);
		if (d === undefined) continue;
		const own = r[1] < 0;
		if (best !== undefined) {
			if (important !== d[2]) {
				if (important) continue;
			} else if (inline !== own) {
				if (inline) continue;
			} else {
				// Layers of different trees have nothing to do with each other.
				const by = own || r[5] === layer || top_layer_of(r[5]) !== top_layer_of(layer) ? 0 : layer_order(r[5], layer);
				if (by !== 0) {
					if (by < 0 !== important) continue;
				} else if (r[1] !== weight) {
					if (r[1] < weight) continue;
				} else if (r[2] < order) continue;
			}
		}
		if (!all_media_hold(r[4])) continue;
		layer = r[5];
		best = d[1];
		important = d[2];
		inline = own;
		weight = r[1];
		order = r[2];
		from = r[3];
	}
	said_in = from;
	return best;
}
/** What a list says about a property: itself, or with a shorthand that is kept whole and comes later. */
function declared_part(e, list, name, pseudo) {
	let d = declared(list, name);
	const others = page.declared.logical === true ? logical_of[name] : undefined;
	if (others !== undefined)
		for (let i = 0; i < others.length; i++) {
			const x = declared(list, others[i]);
			if (x === undefined || physical_name(e, others[i], pseudo) !== name) continue;
			if (d === undefined || (x[2] === d[2] ? place_of(list, x) > place_of(list, d) : x[2])) d = x;
		}
	const s = shorthand_part(e, list, name, pseudo) ?? with_variables_part(e, list, name, pseudo);
	if (d === undefined || s === undefined) return d ?? s;
	if (d[2] !== s[2]) return d[2] ? d : s;
	return place_of(list, d) > place_of(list, s[3]) ? d : s;
}
/** The shorthands that a property is a part of. They are kept as they are while there are variables in them. */
const shorthands_of = { __proto__: null };
for (let i = 0; i < all_shorthands.length; i++)
	for (let parts = longhands(all_shorthands[i]), j = 0; j < parts.length; j++)
		$push((shorthands_of[parts[j]] ??= []), all_shorthands[i]);
function with_variables_part(e, list, name, pseudo) {
	if (page.declared.variables !== true || page.old !== undefined) return undefined;
	let d, said;
	const look = (part) => {
		const all = shorthands_of[part];
		if (all === undefined || (part !== name && physical_name(e, part, pseudo) !== name)) return;
		for (let i = 0; i < all.length; i++) {
			const x = declared(list, all[i]);
			if (x === undefined) continue;
			if (d === undefined || (x[2] === d[2] ? place_of(list, x) > place_of(list, d) : x[2])) {
				d = x;
				said = part;
			}
		}
	};
	look(name);
	const others = page.declared.logical === true ? logical_of[name] : undefined;
	if (others !== undefined) for (let i = 0; i < others.length; i++) look(others[i]);
	if (d === undefined) return undefined;
	const v = with_variables(e, d[1], 0, pseudo),
		made = v === undefined ? null : css_expand(d[0], v);
	if (made !== null) for (let i = 0; i < made.length; i++) if (made[i][0] === said) return [name, made[i][1], d[2], d];
	return [name, 'unset', d[2], d];
}
/** Parts of the shorthands that are kept whole, as far as they are simple to find. */
function shorthand_part(e, list, name, pseudo) {
	for (let i = 0; i < kept_whole.length; i++) {
		const whole = kept_whole[i];
		if (!starts_with(name, whole) && !is_part(name, whole)) continue;
		const d = declared(list, whole);
		if (d === undefined) continue;
		if (wide_words[d[1]] === true) return [name, d[1], d[2], d];
		const v = part_of_shorthand(whole, name, $indexOf(d[1], 'var(', 0) >= 0 ? (with_variables(e, d[1], 0, pseudo) ?? '') : d[1]);
		if (v !== undefined) return [name, v, d[2], d];
	}
	return undefined;
}
const is_picture = (low) => starts_with(low, 'url(') || $indexOf(low, 'gradient(', 0) >= 0 || $indexOf(low, 'image-set(', 0) >= 0;
/** An address in a style of an element, as a whole one. */
const absolute_url = (e, s, encoding = undefined, base = base_url(e.$document)) => {
	const u = parse_url(s, parse_url(base), encoding);
	return u === null ? s : url_text(u);
};
/** The same value with whole addresses. A part of the page itself stays as it is. */
function with_absolute_urls(e, v, name, pseudo) {
	cascaded(e, name, pseudo);
	const base = said_in === undefined ? undefined : said_in !== null ? said_in.$from : e.$style_base;
	if (base === null) $refuse('addresses in a style from before a new base');
	const all = css_split(v, ',');
	for (let i = 0; i < all.length; i++) {
		if (!starts_with(all[i], 'url("') || !ends_with(all[i], '")')) continue;
		const s = $sub(all[i], 5, all[i].length - 2);
		if (s !== '' && $charCode(s, 0) !== 35 && $indexOf(s, '\\', 0) < 0) all[i] = `url("${absolute_url(e, s, undefined, base)}")`;
	}
	return joined(all, ', ');
}
/** Whether only a shorthand that is kept whole says something about a property, and what that is is not worked out. */
function whole_only(e, name, pseudo) {
	for (let i = 0; i < kept_whole.length; i++) {
		if (!is_part(name, kept_whole[i])) continue;
		return cascaded(e, name, pseudo) === undefined && cascaded(e, kept_whole[i], pseudo) !== undefined;
	}
	return false;
}
const kept_whole = ['animation', 'transition', 'background', 'flex', 'font'];
const timing_words = set_of('linear ease ease-in ease-out ease-in-out step-start step-end'),
	direction_words = set_of('normal reverse alternate alternate-reverse'),
	fill_words = set_of('none forwards backwards both'),
	play_words = set_of('running paused');
function part_of_shorthand(whole, name, value) {
	if (whole === 'background') {
		if (name === 'background-image' && page.old === undefined) {
			const all = css_split(value, ',');
			for (let i = 0; i < all.length; i++) {
				const p = css_split(all[i], ' ');
				all[i] = 'none';
				for (let j = 0; j < p.length; j++) if (is_picture(ascii_lower(p[j]))) all[i] = p[j];
			}
			return joined(all, ', ');
		}
		if (name !== 'background-color') return undefined;
		const p = css_split(value, ' ');
		for (let i = 0; i < p.length; i++) {
			const c = parse_color(p[i]);
			if (c !== null) return color_text(c);
		}
		return 'rgba(0, 0, 0, 0)';
	}
	if (whole === 'font') return font_part(name, value);
	if (whole === 'flex') return flex_part(name, value);
	if (whole !== 'animation' && whole !== 'transition') return undefined;
	const all = css_split(value, ','),
		out = [],
		what = $sub(name, whole.length + 1, name.length);
	for (let i = 0; i < all.length; i++) {
		const p = css_split(all[i], ' '),
			got = { __proto__: null };
		for (let j = 0; j < p.length; j++) {
			const w = p[j],
				low = ascii_lower(w),
				d = dimension(w);
			if (d !== undefined && time_units[d.unit] === true) {
				const t = `${plain_number(d.unit === 'ms' ? d.n / 1000 : d.n)}s`;
				if (got.duration === undefined) got.duration = t;
				else got.delay = t;
			} else if (page.old === undefined && css_functions(low) && written_time(low) !== undefined) {
				got[got.duration === undefined ? 'duration' : 'delay'] = written_time(low);
			} else if (
				timing_words[low] === true ||
				starts_with(low, 'cubic-bezier(') ||
				starts_with(low, 'steps(') ||
				starts_with(low, 'linear(')
			)
				got['timing-function'] = low;
			else if (whole === 'transition') {
				if (low === 'normal' || low === 'allow-discrete') got.behavior = low;
				else got.property = low;
			} else if (low === 'infinite' || (css_number(w) !== undefined && got['iteration-count'] === undefined))
				got['iteration-count'] = low;
			else if (direction_words[low] === true && got.direction === undefined) got.direction = low;
			else if (fill_words[low] === true && got['fill-mode'] === undefined) got['fill-mode'] = low;
			else if (play_words[low] === true && got['play-state'] === undefined) got['play-state'] = low;
			else got.name = w;
		}
		$push(out, got[what] ?? initial_values[name]);
	}
	return joined(out, ', ');
}
const layout_names = set_of(
	'width height block-size inline-size top right bottom left inset perspective-origin transform-origin line-height min-width min-height'
);
/** The value of a property after everything that says something about it, or undefined if layout decides. */
function computed(e, name, pseudo_name = undefined) {
	if (e.$list_of !== undefined) return computed(e.$list_of, name, PICKER);
	// While animations are brought up to date, what an element inherits can change.
	if (known_rules === undefined || updating_motion || starting !== null) return work_out(e, name, pseudo_name);
	if (e.$worked_out === undefined) {
		e.$worked_out = { __proto__: null };
		$push(known_rules, e);
	}
	return (e.$worked_out[pseudo_name === undefined ? name : `${pseudo_name} ${name}`] ??= work_out(e, name, pseudo_name));
}
function work_out(e, name, pseudo_name) {
	name = physical_name(e, name, pseudo_name);
	return resolved(
		e,
		name,
		cascaded(e, name, pseudo_name) ?? (pseudo_name === undefined ? browser_said(e, name) : pseudo_style(e, name, pseudo_name)),
		pseudo_name
	);
}
/** What a property has now, animations included. */
const current = (e, name, pseudo = undefined) =>
	e.$list_of !== undefined
		? current(e.$list_of, name, PICKER)
		: ((updating_motion ? undefined : animated_value(e, name, pseudo)) ?? computed(e, name, pseudo));
/** What `overflow` comes to: next to a side that hides or scrolls, the other cannot just show what is outside. */
function shown_overflow(e, name, v, pseudo) {
	if (v === 'overlay') v = 'auto';
	if (pseudo === undefined && is_html(e, 'marquee')) return 'hidden';
	if (v !== 'visible') return v;
	if (pseudo === undefined && is_html(e, 'textarea')) return 'auto';
	const other = name === 'overflow-x' ? 'overflow-y' : 'overflow-x',
		w = cascaded(e, other, pseudo) ?? (pseudo === undefined ? browser_style(e, other) : undefined) ?? 'visible';
	return w === 'hidden' || w === 'auto' || w === 'scroll' || w === 'overlay' ? 'auto' : v;
}
const least_names = set_of('min-width min-height min-inline-size min-block-size');
/** The smallest width or height as it is told: only a part of a flexible box or a grid can leave it open. */
function least_size(e, name) {
	const v = computed(e, name) ?? 'auto';
	if (v !== 'auto') return v;
	const at = computed(e, 'position');
	if (at === 'absolute' || at === 'fixed' || !has_box(e)) return '0px';
	let p = flat_parent(e);
	while (p !== null && computed(p, 'display') === 'contents') p = flat_parent(p);
	return p !== null && lays_out[computed(p, 'display')] === true ? v : '0px';
}
/** A given width or height, within the smallest and the largest that is allowed. */
function size_within(e, name, n) {
	if (page.old !== undefined) return n;
	const at = physical_name(e, name);
	if (at !== 'width' && at !== 'height') return n;
	const least = computed(e, `min-${at}`),
		most = computed(e, `max-${at}`),
		bound = (v) => {
			if (v === undefined || v === 'auto' || v === 'none') return undefined;
			const d = dimension(v);
			return d === undefined || d.unit !== 'px' ? $refuse('layout') : d.n;
		},
		low = bound(least),
		high = bound(most);
	if (high !== undefined) n = $min(n, high);
	if (low !== undefined) n = $max(n, low);
	if (computed(e, 'box-sizing') !== 'border-box') return n;
	// What is around the inside is a part of it.
	let around = 0;
	for (let i = at === 'width' ? 1 : 0; i < 4; i += 2) {
		around += dimension(computed(e, `padding-${sheet_edges[i]}`))?.n ?? 0;
		around += dimension(computed(e, `border-${sheet_edges[i]}-width`))?.n ?? 0;
	}
	return $max(n, around);
}
/** Chrome has a style for this one, but no box, whatever a page says. */
const interest_button_style = {
	__proto__: null,
	'align-content': 'center',
	'box-sizing': 'border-box',
	cursor: 'help',
	display: 'inline-block',
	'min-height': '24px',
	'min-width': '24px',
	'text-align': 'center',
	'user-select': 'none',
	'vertical-align': 'middle'
};
/** What the browser's own sheet says about a pseudo-element. */
function pseudo_style(e, name, pseudo) {
	if (pseudo === '::marker') return marker_style[name];
	if (page.old !== undefined) return undefined;
	if (pseudo === PICKER || pseudo === '::picker-icon' || pseudo === '::checkmark') return picker_style(e, name, pseudo);
	if (pseudo === '::interest-button')
		return e.$ns === HTML && has_attribute(e, 'interestfor') ? interest_button_style[name] : undefined;
	if (pseudo !== '::backdrop') return undefined;
	if (name === 'display') return 'block';
	if (name === 'position') return has(page.top_layer, e) ? 'fixed' : 'absolute';
	if (name === 'pointer-events') return e.$popover_open === true ? 'none' : undefined;
	if (name === 'background-color')
		return has(page.fullscreens, e) ? 'rgb(0, 0, 0)' : e.$modal === true ? 'rgba(0, 0, 0, 0.1)' : undefined;
	return undefined;
}
const line_widths = { __proto__: null, thin: '1px', medium: '3px', thick: '5px' };
const block_twins = {
		__proto__: null,
		inline: 'block',
		'inline-block': 'block',
		'inline-flex': 'flex',
		'inline-grid': 'grid',
		'inline-table': 'table',
		'table-cell': 'block',
		'table-row': 'block',
		'table-caption': 'block',
		'table-column': 'block',
		'table-column-group': 'block',
		'table-header-group': 'block',
		'table-footer-group': 'block',
		'table-row-group': 'block',
		ruby: 'block ruby',
		'ruby-text': 'block',
		math: 'block math',
		'inline list-item': 'list-item',
		'inline flow-root list-item': 'flow-root list-item',
		'-webkit-inline-box': '-webkit-box'
	},
	// A field is a box of its own on a line, or a block.
	field_twins = {
		__proto__: null,
		inline: 'inline-block',
		'inline-table': 'inline-block',
		'table-cell': 'inline-block',
		'table-row': 'inline-block',
		'table-caption': 'inline-block',
		'table-column': 'inline-block',
		'table-column-group': 'inline-block',
		'table-header-group': 'inline-block',
		'table-footer-group': 'inline-block',
		'table-row-group': 'inline-block',
		table: 'block',
		'list-item': 'block'
	},
	field_like = set_of('input select textarea button meter progress'),
	// These have nothing to show without a box.
	needs_box = set_of('input select textarea meter progress img video audio canvas iframe object embed br wbr'),
	drawn_parts = set_of('g use tspan'),
	lays_out = set_of('flex inline-flex grid inline-grid');
/** What `display` comes to. Something that floats, is placed or is laid out by a flexible box or a grid is a block. */
function shown_as(e, v, pseudo_name) {
	if (page.old === undefined) {
		if (v === '-webkit-flex' || v === '-webkit-inline-flex') v = $sub(v, 8, v.length);
		if (v === 'contents' && (pseudo_name === '::backdrop' || (pseudo_name === undefined && has(page.top_layer, e))))
			return 'block';
		if (starts_with(v, 'block math') || v === 'math')
			if (pseudo_name !== undefined || e.$ns !== MATHML) v = v === 'math' ? 'inline' : 'block';
		if (pseudo_name === undefined) {
			if (e.$ns === HTML) {
				if (v === 'contents' && needs_box[e.$local] === true) return 'none';
				if (field_like[e.$local] === true && !(e.$local === 'input' && input_type(e) === 'image')) v = field_twins[v] ?? v;
				if (e.$local === 'legend') return block_twins[v] ?? v;
			} else if (
				v === 'contents' &&
				(e.$ns === MATHML ||
					(e.$ns === SVG && drawn_parts[e.$local] !== true && !(e.$local === 'svg' && parent_element(e)?.$ns === SVG)))
			)
				return 'none';
		}
	}
	const twin = block_twins[v];
	if (twin === undefined) return v;
	const at = computed(e, 'position', pseudo_name);
	if (
		at === 'absolute' ||
		at === 'fixed' ||
		computed(e, 'float', pseudo_name) !== 'none' ||
		(pseudo_name === undefined && e === root_element(e.$document))
	)
		return twin;
	let p = pseudo_name === undefined ? flat_parent(e) : e;
	while (p !== null && computed(p, 'display') === 'contents') p = flat_parent(p);
	return p !== null && lays_out[computed(p, 'display')] === true ? twin : v;
}
/** Percentages of the size of text, in the unit for that. */
function shares_of_text(v) {
	let out = '',
		from = 0;
	for (let at = $indexOf(v, '%', 0); at >= 0; at = $indexOf(v, '%', from)) {
		let i = at;
		while (i > from && (is_digit_code($charCode(v, i - 1)) || $charCode(v, i - 1) === 46)) i--;
		out += `${$sub(v, from, i)}${plain_number(+$sub(v, i, at) / 100)}em`;
		from = at + 1;
	}
	return out + $sub(v, from, v.length);
}
/** What a value comes to on an element: without words that stand for others, and with lengths in pixels. */
function resolved(e, name, v, pseudo_name = undefined) {
	const custom = starts_with(name, '--'),
		up = () => (pseudo_name !== undefined ? e : flat_parent(e)),
		inherit = () => {
			const p = up();
			// The browser puts what is in a select into a slot.
			if (name === 'display' && pseudo_name === undefined && is_html(p, 'select')) return 'contents';
			return p === null ? initial() : current(p, name);
		},
		initial = () => (custom ? '' : name === 'color' ? shade_of(e, 'canvastext') : initial_values[name]);
	if (v !== undefined && $indexOf(v, 'var(', 0) >= 0) v = with_variables(e, v, 0, pseudo_name);
	if (v === 'revert' || v === 'revert-layer') v = pseudo_name === undefined ? browser_said(e, name) : undefined;
	// The size of text that nobody gave can still differ from the size around it, because the font can.
	if (name === 'font-size' && pseudo_name === undefined) return `${plain_number(font_size(e, v))}px`;
	if ((v === undefined || v === 'unset' || v === 'initial') && initial_values[name] === 'currentcolor')
		return current(e, 'color', pseudo_name);
	if (name === 'display' && (v === undefined || v === 'unset' || v === 'initial')) v = 'inline';
	if (v === undefined || v === 'unset') return inherited_names[name] === true || custom ? inherit() : initial_values[name];
	if (v === 'initial' && name === 'color') return shade_of(e, 'canvastext');
	if (v === 'inherit') return inherit();
	if (v === 'initial') return initial();
	if (custom) return strip(v);
	const kind = css_kinds[name];
	if (name === 'line-height' && page.old === undefined) v = shares_of_text(v);
	if (kind !== 'color' && has_digit(v)) v = with_pixels(e, name, v, pseudo_name);
	if (kind === 'color') {
		// The first three are of the browser's own style.
		if (system_shades[v] !== undefined) return shade_of(e, v);
		const c = parse_color(v);
		if (c === null) return v;
		if (c === 'currentcolor') return name === 'color' ? inherit() : current(e, 'color', pseudo_name);
		if (!$isObject(c) && system_shades[c] !== undefined) return shade_of(e, c);
		if (page.old === undefined && typeof c === 'string') {
			if (starts_with(c, 'color-mix(')) return mix_outcome(c, (one) => resolved(e, name, one, pseudo_name));
			if (starts_with(c, 'light-dark(')) {
				const pair = css_split($sub(c, 11, c.length - 1), ',');
				if (pair.length === 2) return resolved(e, name, pair[is_dark(e) ? 1 : 0], pseudo_name);
			}
		}
		return c === 'transparent' ? 'rgba(0, 0, 0, 0)' : color_text(c);
	}
	if (opacities[name] === true) {
		const n = css_number(v);
		return n === undefined ? v : `${$min($max(n, 0), 1)}`;
	}
	if (name === 'font-size') {
		const p = dimension(inherit())?.n ?? 16;
		if (font_sizes[v] !== undefined) return `${font_sizes[v]}px`;
		if (v === 'larger' || v === 'smaller') return `${plain_number(v === 'larger' ? p * 1.2 : p / 1.2)}px`;
	}
	if (name === 'color-scheme' && starts_with(v, 'only ')) return `${$sub(v, 5, v.length)} only`;
	if (name === 'font-weight') {
		if (v === 'bolder') return bolder(+inherit());
		if (v === 'lighter') return lighter(+inherit());
		return v === 'normal' ? '400' : v === 'bold' ? '700' : v;
	}
	if (kind !== undefined && starts_with(kind, 'length')) {
		const d = dimension(v);
		if (d !== undefined && d.unit !== 'px' && d.unit !== '%') {
			const n = pixels(e, name, d, pseudo_name);
			if (n !== undefined) return `${plain_number(n)}px`;
		}
		if (name === 'outline-width' && line_widths[v] !== undefined) return line_widths[v];
		if (starts_with(name, 'border') && ends_with(name, '-width')) {
			const style = computed(e, `${$sub(name, 0, name.length - 5)}style`, pseudo_name);
			if (style === 'none' || style === 'hidden') return '0px';
			if (line_widths[v] !== undefined) return line_widths[v];
		}
	}
	if (kind !== undefined && starts_with(kind, 'delay')) {
		if (css_functions(v)) return `${plain_number($max(0, worked_out_time(e, v)))}s`;
		const d = dimension(v);
		return d !== undefined && d.unit === 'ms' ? `${plain_number(d.n / 1000)}s` : v;
	}
	if (kind === 'time') {
		const all = css_split(v, ',');
		for (let i = 0; i < all.length; i++) {
			const d = dimension(all[i]);
			if (d !== undefined && d.unit === 'ms') all[i] = `${plain_number(d.n / 1000)}s`;
			else if (page.old === undefined && css_functions(all[i])) {
				const n = worked_out_time(e, all[i]);
				all[i] = `${plain_number(ends_with(name, '-duration') ? $max(0, n) : n)}s`;
			}
		}
		return joined(all, ', ');
	}
	if (name === 'zoom') return plain_number(own_zoom(v));
	if (page.old === undefined) {
		if (name === 'text-align' && v === 'match-parent') {
			// A side that depends on the direction stays where it is for the parent.
			const p = up(),
				at = inherit();
			if (p === null || at !== 'start' || computed(p, 'direction') === computed(e, 'direction', pseudo_name)) return at;
			return computed(p, 'direction') === 'ltr' ? 'left' : 'right';
		}
		if ((name === 'background-image' || name === 'list-style-image') && $indexOf(v, 'url(', 0) >= 0)
			return with_absolute_urls(e, v, name, pseudo_name);
		if (name === 'overflow-x' || name === 'overflow-y') return shown_overflow(e, name, v, pseudo_name);
	}
	return name === 'display' ? shown_as(e, v, pseudo_name) : v;
}
/** The colors of the system on light pages, and on dark ones if they differ. */
/** Names of old that mean one of the others. */
const system_same = {
	__proto__: null,
	activeborder: 'buttonborder',
	activecaption: 'canvas',
	appworkspace: 'canvas',
	background: 'canvas',
	buttonhighlight: 'buttonface',
	buttonshadow: 'buttonface',
	captiontext: 'canvastext',
	inactiveborder: 'buttonborder',
	inactivecaption: 'canvas',
	inactivecaptiontext: 'graytext',
	infobackground: 'canvas',
	infotext: 'canvastext',
	menu: 'canvas',
	menutext: 'canvastext',
	scrollbar: 'canvas',
	threeddarkshadow: 'buttonborder',
	threedface: 'buttonface',
	threedhighlight: 'buttonborder',
	threedlightshadow: 'buttonborder',
	threedshadow: 'buttonborder',
	window: 'canvas',
	windowframe: 'buttonborder',
	windowtext: 'canvastext'
};
const system_shades = {
	__proto__: null,
	'-edge': ['rgb(118, 118, 118)', 'rgb(133, 133, 133)'],
	'-off': ['rgb(84, 84, 84)', 'rgb(170, 170, 170)'],
	'-off-box': ['rgba(239, 239, 239, 0.3)', 'rgba(59, 59, 59, 0.3)'],
	accentcolor: ['rgb(0, 117, 255)'],
	accentcolortext: ['rgb(255, 255, 255)'],
	activetext: ['rgb(255, 0, 0)'],
	buttonborder: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'],
	buttonface: ['rgb(239, 239, 239)', 'rgb(107, 107, 107)'],
	buttontext: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'],
	canvas: ['rgb(255, 255, 255)', 'rgb(18, 18, 18)'],
	canvastext: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'],
	field: ['rgb(255, 255, 255)', 'rgb(59, 59, 59)'],
	fieldtext: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'],
	graytext: ['rgb(128, 128, 128)'],
	highlight: ['rgba(0, 65, 198, 0.8)'],
	highlighttext: ['rgb(255, 255, 255)'],
	linktext: ['rgb(0, 0, 238)', 'rgb(158, 158, 255)'],
	mark: ['rgb(255, 255, 0)'],
	marktext: ['rgb(0, 0, 0)'],
	selecteditem: ['rgb(25, 103, 210)', 'rgb(153, 200, 255)'],
	selecteditemtext: ['rgb(255, 255, 255)', 'rgb(59, 59, 59)'],
	visitedtext: ['rgb(85, 26, 139)', 'rgb(208, 173, 240)']
};
for (const name in system_same) system_shades[name] = system_shades[system_same[name]];
/** What a color of the system is on an element. */
const shade_of = (e, name) => {
	const light = system_shades[name][0],
		dark = system_shades[name][1];
	return dark !== undefined && is_dark(e) ? dark : light;
};
function pixels(e, name, d, pseudo = undefined) {
	// The size of text in a field is 40/3 pixels. A page gets that rounded.
	const exact = (n) => (n === 13.3333 ? 40 / 3 : n),
		size = (x) => (x === null ? 16 : exact(text_size(x)));
	switch (d.unit) {
		case '':
		case 'px':
			return d.n;
		case 'em':
			if (pseudo !== undefined && name !== 'font-size') return d.n * exact(dimension(current(e, 'font-size', pseudo))?.n ?? 16);
			return d.n * size(name === 'font-size' && pseudo === undefined ? flat_parent(e) : e);
		case 'rem':
			return d.n * size(root_element(e.$document) === e && name === 'font-size' ? null : root_element(e.$document));
		case 'vw':
		case 'dvw':
		case 'svw':
		case 'lvw':
			return (d.n * media_value('width')) / 100;
		case 'vh':
		case 'dvh':
		case 'svh':
		case 'lvh':
			return (d.n * media_value('height')) / 100;
	}
	return query_length(`${d.n}${d.unit}`);
}
const opacities = set_of('opacity fill-opacity stroke-opacity stop-opacity flood-opacity shape-image-threshold');
const has_digit = (v) => {
	for (let i = 0; i < v.length; i++) if (is_digit_code($charCode(v, i))) return true;
	return false;
};
const never_negative = set_of(
	'width height min-width min-height max-width max-height block-size inline-size padding-top padding-right padding-bottom padding-left border-top-width border-right-width border-bottom-width border-left-width outline-width column-gap row-gap column-width column-rule-width font-size perspective line-height stroke-width shape-margin flex-basis border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius'
);
/** Writes all lengths in pixels, and works out calculations as far as only pixels, percentages and numbers are in them. */
function with_pixels(e, name, v, pseudo = undefined) {
	if ($indexOf(v, '"', 0) >= 0 || $indexOf(v, "'", 0) >= 0 || $indexOf(v, 'url(', 0) >= 0) return v;
	let out = '',
		from = 0,
		i = 0;
	while (i < v.length) {
		const c = $charCode(v, i);
		if (i > 0 && (is_name_char($charCode(v, i - 1)) || $charCode(v, i - 1) === 35)) {
			i++;
			continue;
		}
		const p = { __proto__: null, e, name, pseudo, text: v, at: i },
			number = is_digit_code(c) || c === 46 || c === 45 || c === 43,
			x = number || is_ascii_letter(c) ? css_term(p) : undefined;
		if (x === undefined || (!number && !x.counted)) {
			i++;
			continue;
		}
		if (x.number && !x.counted) {
			i = p.at;
			continue;
		}
		const least =
			x.counted && never_negative[name] === true && from === 0 && i === 0 && p.at === v.length ? (n) => $max(n, 0) : (n) => n;
		out +=
			$sub(v, from, i) +
			(x.number
				? plain_number(x.px)
				: x.percent === undefined
					? `${plain_number(least(x.px))}px`
					: x.px === 0
						? `${plain_number(x.percent)}%`
						: `calc(${plain_number(x.percent)}% ${x.px < 0 ? '-' : '+'} ${plain_number($math_abs(x.px))}px)`);
		i = from = p.at;
	}
	return out + $sub(v, from, v.length);
}
const css_length = (px, number, percent, counted) => ({ __proto__: null, px, number, percent, counted });
const skip_space = (p) => {
	while (p.at < p.text.length && is_space($charCode(p.text, p.at))) p.at++;
};
const calc_words = { __proto__: null, pi: 3.141592653589793, e: 2.718281828459045, infinity: Infinity, nan: NaN };
/** A number, a length, or a function that calculates one. Undefined for anything else. */
function css_term(p) {
	const s = p.text,
		from = p.at;
	let i = from;
	const c = $charCode(s, i);
	if (is_digit_code(c) || c === 46 || c === 45 || c === 43) {
		if (c === 45 || c === 43) i++;
		const digits = i;
		while (i < s.length && (is_digit_code($charCode(s, i)) || $charCode(s, i) === 46)) i++;
		if (i === digits) return undefined;
		if (
			i + 1 < s.length &&
			($charCode(s, i) | 32) === 101 &&
			(is_digit_code($charCode(s, i + 1)) ||
				(($charCode(s, i + 1) === 45 || $charCode(s, i + 1) === 43) && i + 2 < s.length && is_digit_code($charCode(s, i + 2))))
		) {
			i += 2;
			while (i < s.length && is_digit_code($charCode(s, i))) i++;
		}
		const n = $toNumber($sub(s, from, i)),
			unit = i;
		while (i < s.length && (is_ascii_letter($charCode(s, i)) || $charCode(s, i) === 37)) i++;
		p.at = i;
		if (unit === i) return css_length(n, true, undefined, false);
		const word = ascii_lower($sub(s, unit, i));
		if (word === '%')
			return p.name === 'font-size'
				? css_length(
						(n *
							(p.pseudo !== undefined
								? text_size(p.e)
								: (dimension(flat_parent(p.e) === null ? '16px' : current(flat_parent(p.e), 'font-size'))?.n ?? 16))) /
							100,
						false,
						undefined,
						false
					)
				: css_length(0, false, n, false);
		const px = length_units[word] === true ? pixels(p.e, p.name, { __proto__: null, n, unit: word }, p.pseudo) : undefined;
		return px === undefined ? undefined : css_length(px, false, undefined, false);
	}
	while (i < s.length && is_name_char($charCode(s, i))) i++;
	if (p.deep > 0 && (i >= s.length || $charCode(s, i) !== 40)) {
		const n = calc_words[ascii_lower($sub(s, from, i))];
		p.at = i;
		return n === undefined ? undefined : css_length(n, true, undefined, true);
	}
	if (i >= s.length || $charCode(s, i) !== 40) return undefined;
	const f = ascii_lower($sub(s, from, i));
	if (f !== '' && f !== 'calc' && f !== 'min' && f !== 'max' && f !== 'clamp') return undefined;
	const all = [];
	p.at = i + 1;
	p.deep = (p.deep ?? 0) + 1;
	for (;;) {
		const x = css_sum(p);
		if (x === undefined) return undefined;
		$push(all, x);
		skip_space(p);
		const d = p.at < s.length ? $charCode(s, p.at++) : 41;
		if (d === 41) break;
		if (d !== 44) return undefined;
	}
	p.deep--;
	const first = all[0];
	first.counted = true;
	if (f === '' || f === 'calc') return all.length === 1 ? first : undefined;
	// Which percentage is larger is for the layout to say.
	for (let j = 0; j < all.length; j++) if (all[j].percent !== undefined || all[j].number !== first.number) return undefined;
	if (f === 'clamp')
		return all.length === 3 ? css_length($max(all[0].px, $min(all[1].px, all[2].px)), first.number, undefined, true) : undefined;
	for (let j = 1; j < all.length; j++) first.px = f === 'min' ? $min(first.px, all[j].px) : $max(first.px, all[j].px);
	return first;
}
function css_product(p) {
	skip_space(p);
	let a = css_term(p);
	while (a !== undefined) {
		const back = p.at;
		skip_space(p);
		const c = p.at < p.text.length ? $charCode(p.text, p.at) : 0;
		if (c !== 42 && c !== 47) {
			p.at = back;
			return a;
		}
		p.at++;
		skip_space(p);
		const b = css_term(p);
		if (b === undefined || (!b.number && (c === 47 || !a.number)) || (c === 47 && b.px === 0)) return undefined;
		const by = !b.number ? a.px : c === 42 ? b.px : 1 / b.px,
			x = b.number ? a : b;
		a = css_length(x.px * by, x.number, x.percent === undefined ? undefined : x.percent * by, true);
	}
	return a;
}
function css_sum(p) {
	let a = css_product(p);
	while (a !== undefined) {
		const back = p.at;
		skip_space(p);
		const c = p.at < p.text.length ? $charCode(p.text, p.at) : 0;
		if ((c !== 43 && c !== 45) || p.at === back) {
			p.at = back;
			return a;
		}
		p.at++;
		const b = css_product(p),
			sign = c === 43 ? 1 : -1;
		if (b === undefined || a.number !== b.number) return undefined;
		a = css_length(
			a.px + sign * b.px,
			a.number,
			a.percent === undefined && b.percent === undefined ? undefined : (a.percent ?? 0) + sign * (b.percent ?? 0),
			true
		);
	}
	return a;
}
function with_variables(e, v, depth, pseudo = undefined) {
	if (depth > 20) return undefined;
	const at = $indexOf(ascii_lower(v), 'var(', 0);
	if (at < 0) return v;
	let i = at + 4,
		level = 1;
	for (; i < v.length && level > 0; i++) {
		const c = $charCode(v, i);
		if (c === 40) level++;
		else if (c === 41) level--;
	}
	const inner = $sub(v, at + 4, i - 1),
		comma = $indexOf(inner, ',', 0),
		name = strip(comma < 0 ? inner : $sub(inner, 0, comma));
	let value = computed(e, name, pseudo);
	if (value === '' || value === undefined) {
		if (comma < 0) return undefined;
		value = strip($sub(inner, comma + 1, inner.length));
	}
	return with_variables(e, $sub(v, 0, at) + value + $sub(v, i, v.length), depth + 1, pseudo);
}
const computed_style = { __proto__: null, read: () => computed_list };
const computed_list = [];
{
	const all = words(css_property_names);
	for (let i = 0; i < all.length; i++)
		if (
			longhands(all[i]) === undefined &&
			old_names[all[i]] === undefined &&
			$indexOf('all animation transition background flex font grid columns ', `${all[i]} `, 0) < 0
		)
			$push(computed_list, [all[i], '', false]);
}
/** Whether it is the program that asks for a style, and not the page itself. */
let for_program = false;
function computed_value(about, name) {
	if (page.motion && about.e !== null && (about.pseudo !== undefined || may_move(about.e, name))) $seen(LOOKS);
	update_motion();
	for_program = true;
	try {
		return find_value(about, name);
	} finally {
		for_program = false;
	}
}
function find_value(about, name) {
	const { e, pseudo } = about;
	if (!is_connected(e) || !known_property(name)) return '';
	asked_for_motion(e);
	if (pseudo === undefined && is_html(e, 'select') && is_list_open(e) && !is_page_drawn(e)) close_list(e, false);
	if (is_left_out(e)) return '';
	const parts = longhands(name);
	if (parts !== undefined) {
		const list = [];
		for (let i = 0; i < parts.length; i++) $push(list, [parts[i], find_value(about, parts[i]), false]);
		if (name === 'outline') return `${list[0][1]} ${list[1][1]} ${list[2][1]}`;
		return shorthand_value(list, name)?.[0] ?? '';
	}
	name = physical_name(e, name, pseudo);
	const shown = page.animations.length === 0 ? undefined : animated_node(e, name, pseudo);
	if (shown !== undefined && (name !== 'caret-color' || shown.s !== 'auto')) {
		const v = written_node(e, name, shown, pseudo);
		// Percentages and words become pixels where there is a box.
		if (
			page.layout === undefined &&
			(layout_names[name] === true || starts_with(name, 'margin-') || starts_with(name, 'padding-')) &&
			($indexOf(v, '%', 0) >= 0 || v === 'auto') &&
			(pseudo === undefined ? has_box(e) : pseudo_shown(e, pseudo))
		)
			$refuse('layout');
		return v;
	}
	if (page.old === undefined && pseudo === undefined && least_names[name] === true)
		return is_unsettled(e, name) ? $refuse(`computed style ${name}`) : least_size(e, name);
	if (page.layout === undefined && layout_names[name] === true && pseudo === undefined && is_unsettled(e, name))
		$refuse(`computed style ${name}`);
	if (layout_names[name] === true && pseudo === undefined && (name !== 'line-height' || page.old !== undefined)) {
		const given = page.layout?.computed?.(e, name);
		if (given !== undefined) return given;
		const v = cascaded(e, name, undefined),
			d = v === undefined ? undefined : dimension(v);
		if (computed(e, 'display') === 'none')
			return page.old !== undefined ? (v ?? 'auto') : (computed(e, name) ?? (ends_with(name, '-origin') ? '50% 50%' : 'auto'));
		if (d !== undefined && d.unit === 'px' && computed(e, 'display') !== 'inline')
			return `${plain_number(size_within(e, name, d.n))}px`;
		return page.layout === undefined ? $refuse('layout') : (v ?? 'auto');
	}
	if (name === 'caret-color' && page.old === undefined && (computed(e, name, pseudo) ?? 'auto') === 'auto') name = 'color';
	let v = computed(e, name, pseudo) ?? (page.old === undefined ? more_initials[name] : undefined);
	if (page.old === undefined && pseudo !== undefined) {
		if (name === 'content' && made_by_content[pseudo] === true && (v ?? 'normal') === 'normal') return 'none';
		if (least_names[name] === true && (v ?? 'auto') === 'auto')
			return lays_out[computed(e, 'display')] === true && pseudo_shown(e, pseudo) ? 'auto' : '0px';
	}
	if (page.layout === undefined && layout_names[name] === true && name !== 'line-height' && pseudo !== undefined) {
		const d = v === undefined ? undefined : dimension(v);
		if (!pseudo_shown(e, pseudo)) return v ?? 'auto';
		if (d !== undefined && d.unit === 'px' && computed(e, 'display', pseudo) !== 'inline') return `${plain_number(d.n)}px`;
		$refuse('layout');
	}
	// What is above the rest of the page is never placed by what is around it.
	if (name === 'position' && pseudo === undefined && v !== 'fixed' && has(page.top_layer, e)) v = 'absolute';
	if (page.layout === undefined) {
		if (v === undefined || whole_only(e, name, pseudo) || (pseudo === undefined && is_unsettled(e, name)))
			$refuse(`computed style ${name}`);
		// A margin that is 'auto' and a part of a width are pixels where an element is laid out.
		if (
			(starts_with(name, 'margin-') || starts_with(name, 'padding-')) &&
			(v === 'auto' || $indexOf(v, '%', 0) >= 0) &&
			(pseudo === undefined ? has_box(e) : pseudo_shown(e, pseudo)) &&
			computed(e, 'display', pseudo) !== 'inline'
		)
			$refuse('layout');
	}
	return v === undefined ? '' : written_node(e, name, read_blend(e, name, v), pseudo);
}
/** Whether the browser's own sheet says things about an element that are not known here. */
const is_unsettled = (e, name) => {
	const names = e.$ns === MATHML ? unsettled.math : e.$ns === HTML ? unsettled[e.$local] : undefined;
	if (names === undefined) return false;
	return (
		names[name] === true ||
		(names !== unsettled.audio && names !== unsettled.option && (starts_with(name, 'border-') || starts_with(name, 'padding-')))
	);
};
const unsettled = {
	__proto__: null,
	math: set_of(
		'min-width min-height min-inline-size min-block-size text-align visibility text-transform background-color overflow-x overflow-y'
	),
	fencedframe: set_of('object-fit overflow-clip-margin overflow-x overflow-y'),
	audio: set_of('width height inline-size block-size'),
	option: set_of('min-height min-block-size min-width min-inline-size')
};
const made_by_content = set_of('::before ::after ::interest-button');
/** Whether a pseudo-element is there, as a box of its own. */
function pseudo_shown(e, pseudo) {
	if (!has_box(e)) return false;
	switch (pseudo) {
		case '::before':
		case '::after': {
			if (!has_pseudo_rule(e, pseudo) || computed(e, 'display', pseudo) === 'none') return false;
			const v = computed(e, 'content', pseudo);
			return v !== undefined && v !== 'none' && v !== 'normal';
		}
		case '::marker':
			return computed(e, 'display') === 'list-item';
		case '::placeholder':
			return (is_html(e, 'input') || is_html(e, 'textarea')) && has_attribute(e, 'placeholder');
		case '::file-selector-button':
			return is_html(e, 'input') && input_type(e) === 'file';
		case '::details-content':
			return is_html(e, 'details');
		case '::picker(select)':
			return is_html(e, 'select') && pops_up(e);
		case '::picker-icon':
			return is_html(e, 'select') && pops_up(e) && is_page_drawn(e);
		case '::checkmark':
			return is_html(e, 'option') && select_of(e) !== null && is_page_drawn(select_of(e));
		case '::backdrop':
			return has(page.top_layer, e);
	}
	return false;
}
/** Whether an element is shown at all. */
const is_shown = (e) => with_known_rules(() => has_box(e) && shown_now(e, 'visibility') === 'visible' && !is_skipped(e));
/** What an inherited property comes to for whoever sees the page, animations of what is around an element included. */
function shown_now(e, name) {
	if (page.animations.length > 0 && !updating_motion)
		for (let x = e; x !== null && x.$node === 1; x = flat_parent(x)) {
			const v = animated_value(x, name);
			if (v !== undefined) return v;
			const own = cascaded(x, name);
			if (own !== undefined && own !== 'inherit' && own !== 'unset') break;
		}
	return computed(e, name);
}
const never_skipping = set_of(
	'none inline contents table inline-table table-row table-row-group table-header-group table-footer-group table-column table-column-group ruby ruby-text'
);
/** Whether `content-visibility` keeps what is in an element from being drawn. What is in a closed `<details>` is kept in the
 *  same way: it has a place and a size. */
const skips_content = (e) =>
	page.old === undefined && computed(e, 'content-visibility') === 'hidden' && never_skipping[computed(e, 'display')] !== true;
const is_skipped = (e) => {
	for (let x = e; x !== null; x = flat_parent(x)) {
		if (x !== e && x.$node === 1 && skips_content(x)) return true;
		if (is_html(x.$parent, 'details') && !has_attribute(x.$parent, 'open') && !activated.summary(x)) return true;
	}
	return false;
};
/** What is in a closed `<details>` moves only once code looks at it, so the look itself would start it. */
function asked_for_motion(e) {
	if (page.old !== undefined || !page.motion) return;
	const moves = (x) => {
		const time = computed(x, 'transition-duration') ?? '0s';
		return (
			(computed(x, 'animation-name') ?? 'none') !== 'none' || strip(joined(split(joined(split(time, '0s'), ''), ','), '')) !== ''
		);
	};
	let some = false;
	for (let x = e; x !== null; x = flat_parent(x)) {
		if (x.$node !== 1) continue;
		some ||= moves(x);
		const p = x.$parent;
		if (some && is_html(p, 'details') && !has_attribute(p, 'open') && !activated.summary(x))
			$refuse('a look at what moves in a closed <details>');
	}
}
function has_box(e) {
	for (let x = e; x !== null; x = flat_parent(x)) {
		if (x.$node !== 1) continue;
		if (computed(x, 'display') === 'none' && !is_leaving(x)) return false;
		if (is_left_out(x)) return false;
		const p = x.$parent;
		if (p !== null && p.$node === 1 && p.$shadow !== null && slot_of(x) === null) return false;
	}
	return true;
}
/** The text of an element as it is seen, with line breaks where boxes end. */
function shown_text(e) {
	if (!is_connected(e)) return text_in(e);
	if (is_skipped(e)) return '';
	for (let x = e; x !== null; x = flat_parent(x)) if (x.$node === 1 && computed(x, 'display') === 'none') return text_in(e);
	return told_text(e, undefined);
}
/** What a person copies when they select a range. */
function selected_text(r) {
	const top = common_ancestor(r);
	return told_text(top.$node === 1 ? top : parent_element(top), r);
}
const block_displays = set_of('block flex grid table list-item table-caption flow-root'),
	own_line_displays = set_of('inline-block inline-flex inline-grid inline-table');
const replaced_names = set_of('textarea input video audio img canvas iframe object embed meter progress'),
	table_displays = set_of('table inline-table table-row table-row-group table-header-group table-footer-group');
const never_drawn = set_of(
	'defs clipPath mask marker pattern symbol linearGradient radialGradient filter title desc metadata script style stop'
);
const next_with_display = (n, display) => {
	for (let x = next_element(n); x !== null; x = next_element(x)) if (computed(x, 'display') === display) return x;
	return null;
};
const row_groups = set_of('table-row-group table-header-group table-footer-group');
/** Whether another row of the same table comes after this one. */
function has_next_row(row) {
	if (next_with_display(row, 'table-row') !== null) return true;
	const group = row.$parent;
	if (group === null || group.$node !== 1 || row_groups[computed(group, 'display')] !== true) return false;
	for (let g = next_element(group); g !== null; g = next_element(g)) {
		const d = computed(g, 'display');
		if (d === 'table-row' || (row_groups[d] === true && g.$first !== null)) return true;
	}
	return false;
}
/** How an element is laid out: what floats, is placed, or is in a flexible box or a grid is a block. */
function display_as_laid_out(n) {
	const d = computed(n, 'display');
	if (d === 'none' || d === 'contents' || block_displays[d] === true) return d;
	const p = flat_parent(n),
		around = p !== null && p.$node === 1 ? computed(p, 'display') : '',
		place = computed(n, 'position');
	if (
		around === 'flex' ||
		around === 'inline-flex' ||
		around === 'grid' ||
		around === 'inline-grid' ||
		place === 'absolute' ||
		place === 'fixed' ||
		(computed(n, 'float') ?? 'none') !== 'none'
	)
		return d === 'inline-flex' ? 'flex' : d === 'inline-grid' ? 'grid' : d === 'inline-table' ? 'table' : 'block';
	return d;
}
const is_drawn_svg_text = (n) => {
	for (let p = n.$parent; p !== null && p.$node === 1 && p.$ns === SVG; p = p.$parent) if (p.$local === 'text') return true;
	return false;
};
function capitalized(e, s, before) {
	let out = '';
	for (let i = 0; i < s.length; i++) {
		const c = $sub(s, i, i + 1),
			starts = before === '' || is_space($charCode(before, 0)) || before === '-' || before === '(' || before === '"';
		out += starts ? upper_in(e, c) : c;
		before = c;
	}
	return out;
}
const is_mark = (c) =>
	(c > 32 && c < 48) ||
	(c > 57 && c < 65) ||
	(c > 90 && c < 97) ||
	(c > 122 && c < 127) ||
	c === 161 ||
	c === 171 ||
	c === 187 ||
	c === 191 ||
	(c >= 0x2010 && c <= 0x2027);
/** Turkish has two letters i, one with a dot and one without. */
const is_turkish = (e) => has(['tr', 'az'], ascii_lower(split(language_of(e), '-')[0]));
const exchanged = (s, a, b) => joined(split(s, a), b);
const upper_in = (e, s) => $upper(is_turkish(e) ? exchanged(s, 'i', '\u0130') : s);
const lower_in = (e, s) => $lower(is_turkish(e) ? exchanged(exchanged(s, 'I', '\u0131'), '\u0130', 'i') : s);
/** Goes through what is shown like the lines of a page: spaces are drawn together, and go away at both ends of a line. */
function told_text(e, range) {
	const begun = (n) => range === undefined || compare_edges(edge_at(n, 0), range.$start) >= 0,
		ended = (n) => range === undefined || compare_edges(edge_at(n, length_of(n)), range.$end) <= 0;
	// `breaks` is how many line breaks have to come before anything else. `tail` says that the last character is a space that goes away
	// at the end of a line.
	let out = '',
		breaks = 0,
		at_start = true,
		tail = false,
		first_letter;
	const put = (s) => {
		if (breaks > 0) {
			if (out !== '') out += breaks === 2 ? '\n\n' : '\n';
			breaks = 0;
		}
		out += s;
	};
	const end_line = () => {
		if (tail) out = $sub(out, 0, out.length - 1);
		tail = false;
		at_start = true;
	};
	const put_text = (s, ws) => {
		if (ws === 'pre' || ws === 'pre-wrap' || ws === 'break-spaces') {
			if (s === '') return;
			if ($charCode(s, 0) === 10) end_line();
			put(s);
			tail = false;
			at_start = $charCode(s, s.length - 1) === 10;
			return;
		}
		let part = '';
		for (let i = 0; i < s.length; i++) {
			const c = $charCode(s, i);
			if (!is_space(c)) {
				part += $sub(s, i, i + 1);
				at_start = false;
				tail = false;
				continue;
			}
			if (c === 10 && ws === 'pre-line') {
				if (part !== '') put(part);
				part = '';
				end_line();
				put('\n');
				continue;
			}
			if (at_start || tail) continue;
			put(`${part} `);
			part = '';
			tail = true;
		}
		if (part !== '') put(part);
	};
	const text_shown = (n) => {
		const p = parent_element(n),
			d = computed(p, 'display');
		if (computed(p, 'visibility') !== 'visible') return;
		if (p.$ns === SVG && p.$local !== 'foreignObject' && !is_drawn_svg_text(n)) return;
		// A list to choose from shows the text of its options only.
		for (let x = p; x !== null && !is_html(x, 'option'); x = parent_element(x))
			if (is_html(x, 'select') && !is_page_drawn(x)) return;
		if (table_displays[d] === true && words(n.$data).length === 0) return;
		let from = 0,
			to = n.$data.length;
		if (range !== undefined) {
			if (is_inert(p) || (computed(p, 'user-select') === 'none' && !(page.old === undefined && is_editable(p)))) return;
			if (range.$start.node === n) from = range.$start.at;
			else if (compare_edges(edge_at(n, 0), range.$start) < 0) return;
			if (range.$end.node === n) to = range.$end.at;
			else if (compare_edges(edge_at(n, 0), range.$end) > 0) return;
			if (from >= to) return;
		}
		let s = $sub(n.$data, from, to);
		const change = (s, t) =>
			t === 'uppercase'
				? upper_in(p, s)
				: t === 'lowercase'
					? lower_in(p, s)
					: t === 'capitalize'
						? capitalized(p, s, at_start ? '' : $sub(out, out.length - 1, out.length))
						: s;
		const usual = computed(p, 'text-transform');
		let done = 0;
		if (first_letter !== undefined && words(s).length > 0) {
			// The marks around the first letter belong to it.
			while (is_space($charCode(s, done))) done++;
			while (done < s.length && is_mark($charCode(s, done))) done++;
			done += $char(code_point(s, done)).length;
			while (done < s.length && is_mark($charCode(s, done))) done++;
			done = $min(done, s.length);
		}
		s = change($sub(s, 0, done), first_letter) + change($sub(s, done, s.length), usual);
		if (done > 0) first_letter = undefined;
		put_text(s, computed(p, 'white-space'));
	};
	/** What the block says about its first line and its first letter. */
	const look_at_start = (n) => {
		const usual = computed(n, 'text-transform'),
			letter = computed(n, 'text-transform', '::first-letter');
		// Where the first line ends is for the layout to say.
		if (computed(n, 'text-transform', '::first-line') !== usual && words(n.textContent).length > 0) $refuse('layout');
		if (letter !== usual) first_letter = letter;
	};
	const in_element = (n) => {
		if (skips_content(n)) return;
		if (n.$ns === HTML && (replaced_names[n.$local] === true || n.$local === 'noscript')) return;
		const closed = is_html(n, 'details') && !has_attribute(n, 'open');
		for (let c = n.$first; c !== null; c = c.$after) {
			if (closed && !(c.$node === 1 && activated.summary(c))) continue;
			visit(c);
		}
	};
	const visit = (n) => {
		if (is_text(n)) {
			text_shown(n);
			return;
		}
		if (n.$node !== 1 || (n.$ns === SVG && never_drawn[n.$local] === true)) return;
		const d = display_as_laid_out(n),
			seen = computed(n, 'visibility') === 'visible';
		if (d === 'none' || is_html(n, 'noscript')) return;
		if (is_html(n, 'br')) {
			if (
				seen &&
				begun(n) &&
				ended(n) &&
				(range === undefined || (computed(n, 'user-select') !== 'none' && !is_inert(n) && is_in_flat_tree(n)))
			) {
				end_line();
				put('\n');
			}
			return;
		}
		const gap = !seen ? 0 : is_html(n, 'p') ? 2 : block_displays[d] === true ? 1 : 0;
		if (gap > 0 || block_displays[d] === true) {
			look_at_start(n);
			end_line();
			if (begun(n)) breaks = $max(breaks, gap);
			in_element(n);
			first_letter = undefined;
			end_line();
			if (ended(n)) breaks = $max(breaks, gap);
		} else if (own_line_displays[d] === true || (n.$ns === HTML && replaced_names[n.$local] === true)) {
			tail = false;
			at_start = true;
			first_letter = undefined;
			in_element(n);
			end_line();
			at_start = false;
		} else if (d === 'table-cell') {
			at_start = true;
			in_element(n);
			end_line();
			if (seen && next_with_display(n, 'table-cell') !== null) put('\t');
		} else if (d === 'table-row') {
			in_element(n);
			end_line();
			if (seen && has_next_row(n)) put('\n');
		} else in_element(n);
	};
	if (block_displays[display_as_laid_out(e)] === true) look_at_start(e);
	in_element(e);
	end_line();
	return out;
}
const last_shown = (out) => {
	for (let i = out.length - 1; i >= 0; i--)
		if (typeof out[i] === 'string') return out[i];
		else return ' ';
	return '';
};

// Layout is an input. `page.layout` has a function for each thing that somebody can ask for.

page.layout = undefined;
const layout_of = (e, what) => {
	const f = page.layout?.[what];
	return f === undefined ? $refuse('layout') : f(e);
};
const rect_of = (x) => ($isObject(x) && x.$rect !== undefined ? x.$rect : illegal());
const rect_members = {
	get left() {
		const r = rect_of(this);
		return $min(r.x, r.x + r.width);
	},
	get top() {
		const r = rect_of(this);
		return $min(r.y, r.y + r.height);
	},
	get right() {
		const r = rect_of(this);
		return $max(r.x, r.x + r.width);
	},
	get bottom() {
		const r = rect_of(this);
		return $max(r.y, r.y + r.height);
	},
	toJSON() {
		const r = rect_of(this);
		return {
			x: r.x,
			y: r.y,
			width: r.width,
			height: r.height,
			top: this.top,
			right: this.right,
			bottom: this.bottom,
			left: this.left
		};
	}
};
const make_rect = (F) =>
	function (x = 0, y = 0, width = 0, height = 0) {
		return new_rect(proto_for(this, F()), unrestricted(x), unrestricted(y), unrestricted(width), unrestricted(height));
	};
const new_rect = (proto, x, y, width, height) => {
	const r = $make(proto, 'Plain');
	r.$rect = { __proto__: null, x, y, width, height };
	return r;
};
const DOMRectReadOnly = new_interface(
	'DOMRectReadOnly',
	null,
	make_rect(() => DOMRectReadOnly),
	rect_members
);
const DOMRect = new_interface(
	'DOMRect',
	DOMRectReadOnly,
	make_rect(() => DOMRect),
	{}
);
for (const name of ['x', 'y', 'width', 'height']) {
	add_accessor(DOMRectReadOnly.prototype, name, function () {
		return rect_of(this)[name];
	});
	add_accessor(
		DOMRect.prototype,
		name,
		function () {
			return rect_of(this)[name];
		},
		function (v) {
			rect_of(this)[name] = unrestricted(v);
		}
	);
}
$members(DOMRectReadOnly, {
	fromRect(o = undefined) {
		o = dictionary(o);
		return new_rect(DOMRectReadOnly.prototype, +(o.x ?? 0), +(o.y ?? 0), +(o.width ?? 0), +(o.height ?? 0));
	}
});
$members(DOMRect, {
	fromRect(o = undefined) {
		o = dictionary(o);
		return new_rect(DOMRect.prototype, +(o.x ?? 0), +(o.y ?? 0), +(o.width ?? 0), +(o.height ?? 0));
	}
});
const layout_box = (e) => {
	const b = layout_of(e, 'box');
	return new_rect(DOMRect.prototype, b.x, b.y, b.width, b.height);
};
const rect_list = { __proto__: null, kind: 'DOMRectList', length: (t) => t.$about.length, at: (t, i) => t.$about[i] };
const DOMRectList = new_interface('DOMRectList', null, null, {
	get length() {
		return list_for(this, 'DOMRectList').$ops.length(this);
	},
	item(index) {
		return item_of(list_for(this, 'DOMRectList'), index);
	}
});
list_iteration(DOMRectList);
const has_rects = (e) => is_connected(e) && e.$document === page.document && has_box(e) && computed(e, 'display') !== 'contents';
/** How much larger an element is drawn: a number of 32 bits, as Chrome has it. */
function zoom_around(e) {
	if (page.old !== undefined || !is_connected(e) || e.$document !== page.document || !has_rects(e)) return 1;
	const all = [];
	for (let x = e; x !== null; x = flat_parent(x)) if (x.$node === 1) $push(all, own_zoom(computed(x, 'zoom')));
	let n = 1;
	for (let i = all.length - 1; i >= 0; i--) n = $math(n * $math(all[i], 15), 15);
	return n;
}
const own_zoom = (v) => {
	const d = dimension(v ?? 'normal'),
		n = d === undefined ? 1 : d.unit === '%' ? d.n / 100 : d.n;
	return n === 0 ? 1 : n;
};
/** In a page of the old ways the body stands for the window, if it does not scroll itself. */
function scrolling_body(d) {
	const root = root_element(d);
	let b = root === null || !is_html(root, 'html') ? null : root.$first;
	while (b !== null && !is_html(b, 'body') && !is_html(b, 'frameset')) b = b.$after;
	if (b === null || b.$local === 'frameset') return null;
	if (d !== page.document || never_scrolling[computed(b, 'display')] === true || computed(root, 'display') === 'none') return b;
	const scrolls = (e) => {
		for (let i = 0; i < 2; i++) {
			const v = computed(e, i === 0 ? 'overflow-x' : 'overflow-y');
			if (v !== 'visible' && (v !== 'clip' || e === root)) return true;
		}
		return false;
	};
	return scrolls(root) && scrolls(b) ? null : b;
}
const never_scrolling = set_of('none contents inline');
/** Where the window is scrolled to. It is not known after a jump to a part of the page. */
const window_scroll_now = () => ($seen(SCROLLED), page.scroll ?? $refuse('layout'));
const scroll_of = (axis) => window_scroll_now()[axis];
page.scroll = { __proto__: null, x: 0, y: 0 };
$members(Element.prototype, {
	getBoundingClientRect() {
		const e = element_of(this);
		return page.old === undefined && !has_rects(e) ? new_rect(DOMRect.prototype, 0, 0, 0, 0) : layout_box(e);
	},
	getClientRects() {
		const e = element_of(this);
		if (page.old === undefined && !has_rects(e)) return new_list(DOMRectList, rect_list, []);
		const b = layout_box(e);
		return layout_of(this, 'rects') === 0 ? [] : [b];
	},
	checkVisibility(options = undefined) {
		const e = element_of(this);
		options = dictionary(options);
		if (!is_connected(e)) return false;
		for (let x = e; x !== null; x = flat_parent(x)) {
			const d = computed(x, 'display');
			if ((d === 'none' && !is_leaving(x)) || (x === e && d === 'contents')) return false;
			if (options.opacityProperty || options.checkOpacity) {
				$seen(LOOKS);
				if (current(x, 'opacity') === '0') return false;
			}
			if (is_html(x.$parent, 'details') && !has_attribute(x.$parent, 'open') && !activated.summary(x)) return false;
		}
		if (is_skipped(e)) return false;
		if (options.contentVisibilityAuto && page.old === undefined)
			for (let x = flat_parent(e); x !== null; x = flat_parent(x))
				if (x.$node === 1 && computed(x, 'content-visibility') === 'auto' && never_skipping[computed(x, 'display')] !== true)
					$refuse('layout');
		return !(options.visibilityProperty || options.checkVisibilityCSS) || shown_now(e, 'visibility') === 'visible';
	},
	scrollIntoView(options = undefined) {
		return scroll_steps(() => {
			const e = element_of(this);
			if ($isObject(options)) {
				check_choice(options.behavior, scroll_ways, 'behavior', 'ScrollOptions', 'ScrollBehavior');
				check_choice(options.block, scroll_ends, 'block', 'ScrollIntoViewOptions', 'ScrollLogicalPosition');
				check_choice(options.inline, scroll_ends, 'inline', 'ScrollIntoViewOptions', 'ScrollLogicalPosition');
			}
			if (page.old !== undefined || (is_connected(e) && has_box(e))) scrolled(e, 'scrollIntoView');
		});
	},
	scroll(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(element_of(this), arguments, false));
	},
	scrollTo(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(element_of(this), arguments, false));
	},
	scrollBy(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(element_of(this), arguments, true));
	},
	get scrollTop() {
		depends_on('how far something is scrolled');
		return element_scroll(element_of(this)).y;
	},
	set scrollTop(x) {
		move_scroll(element_of(this), undefined, unrestricted(x));
	},
	get scrollLeft() {
		depends_on('how far something is scrolled');
		return element_scroll(element_of(this)).x;
	},
	set scrollLeft(x) {
		move_scroll(element_of(this), unrestricted(x), undefined);
	},
	get scrollWidth() {
		return layout_of(element_of(this), 'scrollWidth');
	},
	get scrollHeight() {
		return layout_of(element_of(this), 'scrollHeight');
	},
	get clientTop() {
		return layout_of(element_of(this), 'clientTop');
	},
	get clientLeft() {
		return layout_of(element_of(this), 'clientLeft');
	},
	get clientWidth() {
		return layout_of(element_of(this), 'clientWidth');
	},
	get clientHeight() {
		return layout_of(element_of(this), 'clientHeight');
	},
	get currentCSSZoom() {
		return zoom_around(element_of(this));
	}
});
for (const name of ['scroll', 'scrollTo', 'scrollBy']) $define(Element.prototype[name], 'length', 0, 4);
const is_viewport = (e) => e.$document === page.document && root_element(page.document) === e;
const element_scroll = (e) => {
	if (is_viewport(e)) return window_scroll_now();
	// The text of a field follows the caret of a person.
	if (e.$walked === true && page.old === undefined && field_text(e) !== '') layout_of(e, 'field');
	$seen(SCROLLED);
	return e.$scroll ?? { __proto__: null, x: 0, y: 0 };
};
const scroll_ways = ['auto', 'instant', 'smooth'],
	scroll_ends = ['start', 'center', 'end', 'nearest'];
const check_choice = (s, list, member, of, what) => {
	if (s !== undefined) one_of(text(s), list, what, member, of);
};
page.frame_ends = [];
/** What scrolls gives a promise, which is kept at the end of the next frame. */
function scroll_steps(f) {
	if (page.old !== undefined) {
		f();
		return undefined;
	}
	const p = new_promise();
	try {
		f();
		$push(page.frame_ends, () => p.resolve({ interrupted: false }));
		ask_frame();
	} catch (e) {
		p.reject(e);
	}
	return p.promise;
}
function scroll_element(e, given, by) {
	let x, y;
	if ($count(given) < 2) {
		const o = dictionary(given[0], 'ScrollToOptions');
		check_choice(o.behavior, scroll_ways, 'behavior', 'ScrollOptions', 'ScrollBehavior');
		x = o.left === undefined ? undefined : unrestricted(o.left);
		y = o.top === undefined ? undefined : unrestricted(o.top);
	} else {
		x = unrestricted(given[0]);
		y = unrestricted(given[1]);
	}
	if (by) {
		const now = e === null ? window_scroll_now() : element_scroll(e);
		x = now.x + (x ?? 0);
		y = now.y + (y ?? 0);
	}
	move_scroll(e, x, y);
}
/** Scrolls as far as the layout lets it. */
function move_scroll(e, x, y) {
	const window_scroll = e === null || is_viewport(e);
	if (window_scroll && page.scroll === lost_scroll && x === 0 && y === 0) page.scroll = { __proto__: null, x, y };
	const now = window_scroll ? window_scroll_now() : element_scroll(e),
		fine = (n) => (n === undefined || n !== n || n === Infinity || n === -Infinity ? 0 : n);
	if ((x === undefined || fine(x) === now.x) && (y === undefined || fine(y) === now.y)) return;
	if (e !== null && page.old === undefined && !(is_connected(e) && has_box(e))) return;
	const most = layout_of(e, 'most'),
		to = {
			__proto__: null,
			x: x === undefined ? now.x : $min($max(fine(x), 0), most.x),
			y: y === undefined ? now.y : $min($max(fine(y), 0), most.y)
		};
	if (to.x === now.x && to.y === now.y) return;
	if (window_scroll) page.scroll = to;
	else e.$scroll = to;
	const target = window_scroll ? page.document : e;
	at_next_frame(() => {
		fire(target, 'scroll', Event, window_scroll);
		if (page.old === undefined) fire(target, 'scrollend', Event, window_scroll);
	});
}
const scroll_is_heard = (e) =>
	is_heard(e, 'scroll') ||
	is_heard(e, 'scrollend') ||
	(e === page.document && (is_heard(page.window, 'scroll') || is_heard(page.window, 'scrollend')));
const upright_sizes = split(
		'height min-height margin-top margin-bottom padding-top padding-bottom border-top-width border-bottom-width top bottom row-gap',
		' '
	),
	level_sizes = split('width min-width margin-left margin-right padding-left padding-right left right column-gap', ' '),
	plain_boxes = set_of('block inline inline-block list-item contents flex inline-flex'),
	border_words = set_of('thin medium thick'),
	size_words = set_of('auto normal none unset initial');
/** At most how many pixels the sizes come to that a style gives, or Infinity if that is not plain. */
function sizes_given(e, names) {
	let sum = 0;
	for (let i = 0; i < names.length; i++) {
		const v = cascaded(e, names[i]) ?? browser_said(e, names[i]);
		if (v === undefined || size_words[v] === true) continue;
		const d = dimension(v);
		if (border_words[v] === true) sum += 5;
		else if (d === undefined || !(d.n === 0 || d.unit === 'px' || d.unit === 'em' || d.unit === 'rem')) return Infinity;
		else sum += $max(d.n, -d.n) * (d.unit === 'em' || d.unit === 'rem' ? $max(text_size(e), 16) : 1);
	}
	return sum;
}
/** At most how high something is, or Infinity if that is not easy to say. */
function height_at_most(e, narrow, left) {
	if (!is_shown(e) || is_html(e, 'script') || is_html(e, 'style')) return 0;
	const d = computed(e, 'display') ?? 'inline',
		size = cascaded(e, 'font-size'),
		control = is_control(e),
		wide = sizes_given(e, level_sizes);
	if (
		plain_boxes[d] !== true ||
		takes_room[e.$local] === true ||
		(e.$ns !== HTML && e.$ns !== null) ||
		is_html(e, 'textarea') ||
		(is_html(e, 'select') && (!pops_up(e) || is_page_drawn(e))) ||
		wide > 300 ||
		(size !== undefined && !(ends_with(size, 'px') && dimension(size)?.n <= 32)) ||
		cascaded(e, 'line-height') !== undefined ||
		!styled_as(e, 'white-space', 'normal') ||
		cascaded(e, 'letter-spacing') !== undefined ||
		cascaded(e, 'transform') !== undefined ||
		cascaded(e, 'writing-mode') !== undefined ||
		cascaded(e, 'zoom') !== undefined ||
		pseudo_shown(e, '::before') ||
		pseudo_shown(e, '::after')
	)
		return Infinity;
	if (is_html(e, 'br')) return 30;
	if (
		wide > 60 ||
		cascaded(e, 'width') !== undefined ||
		cascaded(e, 'max-width') !== undefined ||
		d === 'flex' ||
		d === 'inline-flex' ||
		!styled_as(e, 'float', 'none')
	)
		narrow = true;
	let sum = sizes_given(e, upright_sizes) + (control || is_html(e, 'details') || d === 'list-item' ? 30 : 0),
		line = starts_with(d, 'inline');
	// The first line of a box. More of them are counted by the text.
	const begin_line = () => {
		if (!line) sum += 30;
		line = true;
	};
	if (is_html(e, 'input') || is_html(e, 'select')) return sum;
	if (is_editable(e)) begin_line();
	const add = (first) => {
		for (let c = first; c !== null && sum <= left; c = c.$after)
			if (c.$node === 1) {
				if (starts_with(computed(c, 'display') ?? 'inline', 'inline')) begin_line();
				sum += height_at_most(c, narrow, left - sum);
			} else if (c.$node === 3 && strip(c.$data) !== '') {
				begin_line();
				const words = css_split(strip(c.$data), ' ');
				let lines = narrow ? words.length : c.$data.length / 30;
				for (let i = 0; i < words.length; i++) if (words[i].length > 25) lines = Infinity;
				sum += $trunc(lines) * 48;
			}
	};
	add(e.$first);
	if (e.$shadow !== null) add(e.$shadow.$first);
	return sum;
}
/** Whether all of the page is surely in view, so that nothing can scroll. */
function is_all_in_view() {
	const e = root_element(page.document),
		most = least_room('height', 480);
	return e !== null && with_known_rules(() => height_at_most(e, false, most)) <= most;
}
/** A script or a key gives the focus to something, which scrolls to it if it is not in view. */
function focus_in_view(e, or_nothing = false) {
	const from = page.focused;
	focus_element(e, or_nothing);
	if (page.old === undefined && page.focused !== null && page.focused !== from) may_have_scrolled(page.focused);
}
/** What is around an element may have scrolled, or not: that depends on the layout. */
function may_have_scrolled(e) {
	if ($unseen(SCROLLED)) return;
	const all = [];
	let x = e;
	// What is fixed stays where it is, and so does the window behind it.
	for (; x !== null && computed(x, 'position') !== 'fixed'; x = parent_shown(x)) {
		const p = parent_shown(x);
		if (p !== null && !is_viewport(p) && (scrolls_by(p, 'x') || scrolls_by(p, 'y'))) {
			p.$scroll = lost_scroll;
			$push(all, p);
		}
	}
	if (x === null && !is_all_in_view()) {
		page.scroll = lost_scroll;
		$push(all, page.document);
	}
	if (all.length === 0) return;
	refuse_heard_scroll(all);
	// Each is asked once more at the next frame, however often the focus went there until then. What moves the focus while a
	// frame is under way belongs to the one after it.
	if (page.scroll_check === null || !has(page.frame_waits, page.scroll_check)) {
		const waits = [],
			check = () => {
				if (page.scroll_check === check) page.scroll_check = page.scrolled = null;
				refuse_heard_scroll(waits);
			};
		page.scrolled = waits;
		page.scroll_check = check;
		at_next_frame(check);
	}
	for (let i = 0; i < all.length; i++) if (!has(page.scrolled, all[i])) $push(page.scrolled, all[i]);
}
page.scroll_check = page.scrolled = null;
function refuse_heard_scroll(all) {
	for (let i = 0; i < all.length; i++) if (scroll_is_heard(all[i])) $refuse('layout');
}
const scrolled = (e, what) => {
	const f = page.layout?.[what];
	if (f === undefined) $refuse('layout');
	f(e);
};

for (const F of [CSSKeyframesRule, MediaList]) list_iteration(F);
