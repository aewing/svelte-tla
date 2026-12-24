// Values between two others, sums of values, and how browsers write them.
//
// A value that can be mixed is read into an object whose `k` says what it is. Everything else is { k: 'text', s }, and
// changes at once in the middle. Only the names below can be mixed. The pinned Chrome says how, and
// gates/same/pages/blend.html compares.

const blend_kinds = { __proto__: null };
const blends = (kind, names) => {
	const list = words(names);
	for (let i = 0; i < list.length; i++) blend_kinds[list[i]] = kind;
};
blends(
	'color',
	'color background-color border-top-color border-right-color border-bottom-color border-left-color outline-color text-decoration-color text-emphasis-color column-rule-color caret-color accent-color fill stroke stop-color flood-color lighting-color -webkit-text-fill-color -webkit-text-stroke-color scrollbar-color'
);
blends(
	'pieces',
	'interest-delay-start interest-delay-end width height min-width min-height max-width max-height block-size inline-size min-block-size min-inline-size max-block-size max-inline-size margin-top margin-right margin-bottom margin-left padding-top padding-right padding-bottom padding-left top right bottom left letter-spacing word-spacing row-gap column-gap flex-basis text-indent vertical-align baseline-shift shape-margin offset-distance outline-offset outline-width column-width column-rule-width border-top-width border-right-width border-bottom-width border-left-width perspective font-size line-height stroke-width stroke-dashoffset text-decoration-thickness text-underline-offset -webkit-text-stroke-width contain-intrinsic-width contain-intrinsic-height x y cx cy r rx ry opacity fill-opacity stroke-opacity stop-opacity flood-opacity shape-image-threshold flex-grow flex-shrink stroke-miterlimit zoom tab-size font-size-adjust z-index order orphans widows column-count math-depth interest-delay-start interest-delay-end clip clip-path shape-outside offset-path offset-rotate offset-anchor offset-position object-position perspective-origin transform-origin d grid-template-columns grid-template-rows'
);
blends('layers', 'background-position background-position-x background-position-y background-size mask-position mask-size');
blends(
	'pair',
	'border-spacing border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius border-start-start-radius border-start-end-radius border-end-start-radius border-end-end-radius'
);
blends('four', 'border-image-slice border-image-outset border-image-width');
blends('font', 'font-weight font-stretch font-style');
blends('shadow', 'box-shadow text-shadow');
blends('filter', 'filter backdrop-filter');
blends('transform', 'transform');
blends('move', 'translate');
blends('turn', 'rotate');
blends('grow', 'scale');
blends('axes', 'font-variation-settings');
blends('dashes', 'stroke-dasharray');
blends('ratio', 'aspect-ratio');
const whole_numbers = set_of('z-index order orphans widows column-count math-depth'),
	least_numbers = {
		__proto__: null,
		orphans: 1,
		widows: 1,
		'column-count': 1,
		'stroke-miterlimit': 1,
		'z-index': -Infinity,
		order: -Infinity,
		'math-depth': -Infinity
	},
	whole_pixels = set_of(
		'border-top-width border-right-width border-bottom-width border-left-width outline-width outline-offset column-rule-width'
	),
	below_zero = set_of(
		'margin-top margin-right margin-bottom margin-left top right bottom left letter-spacing word-spacing text-indent vertical-align baseline-shift offset-distance outline-offset stroke-dashoffset text-underline-offset clip offset-rotate offset-anchor offset-position object-position perspective-origin transform-origin background-position background-position-x background-position-y mask-position x y cx cy d'
	),
	shape_names = set_of('clip-path shape-outside offset-path');
const text_node = (s) => ({ __proto__: null, k: 'text', s });
const root_of_number = (n) => $math(n, 26);

// Colors, with the parts multiplied by how much of the color there is

const clear_color = { __proto__: null, k: 'color', r: 0, g: 0, b: 0, a: 0 };
function color_node(e, s) {
	const c = parse_color(s);
	if (c === null || c === 'transparent') return c === null ? undefined : clear_color;
	if (c === 'currentcolor') return color_node(e, current(e, 'color'));
	if (typeof c === 'string')
		return system_colors[c] !== undefined ? color_node(e, shade_of(e, c)) : { __proto__: null, k: 'other color', s };
	return { __proto__: null, k: 'color', r: c.r * c.a, g: c.g * c.a, b: c.b * c.a, a: c.a };
}
function color_node_text(c) {
	if (c.k !== 'color') return c.s;
	const a = $min($max(c.a, 0), 1),
		part = (x) => (a === 0 ? 0 : $min($max($math_floor(x / a + 0.5), 0), 255));
	return color_text({ __proto__: null, r: part(c.r), g: part(c.g), b: part(c.b), a });
}
/** Every `mixed_` function gives what is at `x` between two values, or their sum if `x` is undefined. */
const mixed_number = (a, b, x) => (x === undefined ? a + b : a + (b - a) * x);
function mixed_color(a, b, x) {
	if (a.k !== 'color' || b.k !== 'color')
		return a.s === b.s ? a : $refuse('a color between two that are not of the usual color space');
	return {
		__proto__: null,
		k: 'color',
		r: mixed_number(a.r, b.r, x),
		g: mixed_number(a.g, b.g, x),
		b: mixed_number(a.b, b.b, x),
		a: mixed_number(a.a, b.a, x)
	};
}

// Matrices of 16 numbers, by columns, and what they are made of

const no_matrix = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function matrix_product(a, b) {
	const out = [];
	for (let c = 0; c < 4; c++)
		for (let r = 0; r < 4; r++) {
			let n = 0;
			for (let i = 0; i < 4; i++) n += a[i * 4 + r] * b[c * 4 + i];
			$push(out, n);
		}
	return out;
}
const flat_places = [0, 1, 4, 5, 12, 13];
const is_flat_matrix = (m) => {
	const plain = no_matrix();
	for (let i = 0; i < 16; i++) if (!has(flat_places, i) && m[i] !== plain[i]) return false;
	return true;
};
function matrix_text(m, whole = false) {
	const out = [],
		flat = !whole && is_flat_matrix(m);
	for (let i = 0; i < 16; i++) if (!flat || has(flat_places, i)) $push(out, plain_number(m[i]));
	return `${flat ? 'matrix' : 'matrix3d'}(${joined(out, ', ')})`;
}
const one_radian = 180 / 3.141592653589793;
/** Sine and cosine of an angle in degrees. Quarters of a turn are exact. */
function sine_and_cosine(deg) {
	const n = deg / 90;
	if ($trunc(n) === n && $math_abs(n) < 1e15) {
		const q = ((n % 4) + 4) % 4;
		return q === 0 ? [0, 1] : q === 1 ? [1, 0] : q === 2 ? [0, -1] : [-1, 0];
	}
	return [$math(deg / one_radian, 22), $math(deg / one_radian, 11)];
}
function rotation_matrix(x, y, z, deg) {
	const size = root_of_number(x * x + y * y + z * z),
		m = no_matrix();
	if (size === 0) return m;
	x /= size;
	y /= size;
	z /= size;
	const sc = sine_and_cosine(deg),
		s = sc[0],
		c = sc[1],
		t = 1 - c;
	if (x === 0 && y === 0) {
		m[0] = m[5] = c;
		m[1] = z * s;
		m[4] = -z * s;
		return m;
	}
	m[0] = x * x * t + c;
	m[1] = y * x * t + z * s;
	m[2] = x * z * t - y * s;
	m[4] = x * y * t - z * s;
	m[5] = y * y * t + c;
	m[6] = y * z * t + x * s;
	m[8] = x * z * t + y * s;
	m[9] = y * z * t - x * s;
	m[10] = z * z * t + c;
	return m;
}
const quaternion = (x, y, z, w) => ({ __proto__: null, x, y, z, w });
function turn_of(a) {
	const size = root_of_number(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
	if (size === 0) return quaternion(0, 0, 0, 1);
	const half = a[3] / one_radian / 2,
		s = $math(half, 22) / size;
	return quaternion(a[0] * s, a[1] * s, a[2] * s, $math(half, 11));
}
const quaternion_product = (a, b) =>
	quaternion(
		a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
		a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
		a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
		a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
	);
function between_turns(a, b, t) {
	let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
	const sign = dot < 0 ? -1 : 1;
	dot = $min(dot * sign, 1);
	let p = 1 - t,
		q = t;
	if (dot < 1 - 1e-5) {
		const angle = $math(dot, 1),
			w = root_of_number(1 - dot * dot);
		q = $math(t * angle, 22) / w;
		p = $math((1 - t) * angle, 22) / w;
	}
	q *= sign;
	return quaternion(a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q, a.w * p + b.w * q);
}
const cube_size = (m) =>
	m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
/** Takes a matrix apart into { move, grow, skew, view, turn }, or gives undefined if it cannot be undone. */
function matrix_parts(m) {
	const out = { __proto__: null, move: [0, 0, 0], grow: [1, 1, 1], skew: [0, 0, 0], view: [0, 0, 0, 1], turn: undefined };
	if (is_flat_matrix(m)) {
		let a = m[0],
			b = m[1],
			c = m[4],
			d = m[5];
		const size = a * d - c * b;
		if (size === 0) return undefined;
		out.move = [m[12], m[13], 0];
		if (size < 0) out.grow[a < d ? 0 : 1] = -1;
		out.grow[0] *= root_of_number(a * a + b * b);
		a /= out.grow[0];
		b /= out.grow[0];
		const lean = a * c + b * d;
		c -= a * lean;
		d -= b * lean;
		out.grow[1] *= root_of_number(c * c + d * d);
		out.skew[0] = lean / out.grow[1];
		const angle = $atan2(b, a);
		out.turn = quaternion(0, 0, $math(0.5 * angle, 22), $math(0.5 * angle, 11));
		return out;
	}
	if (m[15] === 0) return undefined;
	m = copy(m);
	for (let i = 0, w = m[15]; i < 16; i++) m[i] /= w;
	const size = cube_size(m);
	if (size === 0) return undefined;
	if (m[3] !== 0 || m[7] !== 0 || m[11] !== 0) {
		// The last row is the view times the rest.
		const v = [m[3], m[7], m[11]];
		for (let i = 0; i < 3; i++) {
			const n = copy(m);
			for (let c = 0; c < 3; c++) n[c * 4 + i] = v[c];
			out.view[i] = cube_size(n) / size;
		}
		out.view[3] = 1 - out.view[0] * m[12] - out.view[1] * m[13] - out.view[2] * m[14];
	}
	out.move = [m[12], m[13], m[14]];
	const row = [
			[m[0], m[1], m[2]],
			[m[4], m[5], m[6]],
			[m[8], m[9], m[10]]
		],
		dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
		without = (a, b, by) => [a[0] - b[0] * by, a[1] - b[1] * by, a[2] - b[2] * by],
		part = (a, by) => [a[0] / by, a[1] / by, a[2] / by];
	out.grow[0] = root_of_number(dot(row[0], row[0]));
	row[0] = part(row[0], out.grow[0]);
	out.skew[0] = dot(row[0], row[1]);
	row[1] = without(row[1], row[0], out.skew[0]);
	out.grow[1] = root_of_number(dot(row[1], row[1]));
	row[1] = part(row[1], out.grow[1]);
	out.skew[0] /= out.grow[1];
	out.skew[1] = dot(row[0], row[2]);
	row[2] = without(row[2], row[0], out.skew[1]);
	out.skew[2] = dot(row[1], row[2]);
	row[2] = without(row[2], row[1], out.skew[2]);
	out.grow[2] = root_of_number(dot(row[2], row[2]));
	row[2] = part(row[2], out.grow[2]);
	out.skew[1] /= out.grow[2];
	out.skew[2] /= out.grow[2];
	if (size < 0)
		for (let i = 0; i < 3; i++) {
			out.grow[i] *= -1;
			row[i] = part(row[i], -1);
		}
	const x = row[0][0],
		y = row[1][1],
		z = row[2][2],
		t = x + y + z + 1;
	if (t > 1e-4) {
		const s = 0.5 / root_of_number(t);
		out.turn = quaternion((row[1][2] - row[2][1]) * s, (row[2][0] - row[0][2]) * s, (row[0][1] - row[1][0]) * s, 0.25 / s);
	} else if (x > y && x > z) {
		const s = root_of_number(1 + x - y - z) * 2;
		out.turn = quaternion(0.25 * s, (row[1][0] + row[0][1]) / s, (row[2][0] + row[0][2]) / s, (row[1][2] - row[2][1]) / s);
	} else if (y > z) {
		const s = root_of_number(1 + y - x - z) * 2;
		out.turn = quaternion((row[1][0] + row[0][1]) / s, 0.25 * s, (row[2][1] + row[1][2]) / s, (row[2][0] - row[0][2]) / s);
	} else {
		const s = root_of_number(1 + z - x - y) * 2;
		out.turn = quaternion((row[2][0] + row[0][2]) / s, (row[2][1] + row[1][2]) / s, 0.25 * s, (row[0][1] - row[1][0]) / s);
	}
	return out;
}
function matrix_of_parts(p) {
	const { x, y, z, w } = p.turn,
		turn = no_matrix(),
		move = no_matrix(),
		grow = no_matrix();
	let m = no_matrix();
	m[3] = p.view[0];
	m[7] = p.view[1];
	m[11] = p.view[2];
	m[15] = p.view[3];
	for (let i = 0; i < 3; i++) {
		move[12 + i] = p.move[i];
		grow[i * 5] = p.grow[i];
	}
	turn[0] = 1 - 2 * (y * y + z * z);
	turn[1] = 2 * (x * y + z * w);
	turn[2] = 2 * (x * z - y * w);
	turn[4] = 2 * (x * y - z * w);
	turn[5] = 1 - 2 * (x * x + z * z);
	turn[6] = 2 * (y * z + x * w);
	turn[8] = 2 * (x * z + y * w);
	turn[9] = 2 * (y * z - x * w);
	turn[10] = 1 - 2 * (x * x + y * y);
	m = matrix_product(matrix_product(m, move), turn);
	for (let i = 2; i >= 0; i--) {
		if (p.skew[i] === 0) continue;
		const lean = no_matrix();
		lean[i === 0 ? 4 : i === 1 ? 8 : 9] = p.skew[i];
		m = matrix_product(m, lean);
	}
	return matrix_product(m, grow);
}
function mixed_matrix(a, b, x) {
	const p = matrix_parts(a),
		q = matrix_parts(b);
	if (p === undefined || q === undefined) return undefined;
	const each = (key, one) => {
		const out = [];
		for (let i = 0; i < p[key].length; i++)
			$push(out, mixed_number(p[key][i], q[key][i], x) - (x === undefined && (one || i === 3) ? 1 : 0));
		return out;
	};
	return matrix_of_parts({
		__proto__: null,
		move: each('move', false),
		grow: each('grow', true),
		skew: each('skew', false),
		view: each('view', false),
		turn: x === undefined ? quaternion_product(p.turn, q.turn) : between_turns(p.turn, q.turn, x)
	});
}

// Lengths with a percentage: { px, pc }

const length_node = (px, pc = undefined) => ({ __proto__: null, k: 'length', px, pc });
const mixed_length = (a, b, x) =>
	length_node(
		mixed_number(a.px, b.px, x),
		a.pc === undefined && b.pc === undefined ? undefined : mixed_number(a.pc ?? 0, b.pc ?? 0, x)
	);
const length_text = (l, least = -Infinity) => {
	if (l.pc === undefined) return `${plain_number($max(l.px, least))}px`;
	if (l.px === 0) return `${plain_number($max(l.pc, least))}%`;
	return `calc(${plain_number(l.pc)}% ${l.px < 0 ? '-' : '+'} ${plain_number($math_abs(l.px))}px)`;
};
/** The one length or percentage that a text is, or undefined. */
function length_in(e, s) {
	const p = { __proto__: null, e, name: 'width', text: strip(s), at: 0 },
		x = css_term(p);
	return x === undefined || p.at !== p.text.length || (x.number && x.px !== 0) ? undefined : length_node(x.px, x.percent);
}
/** The one number that a text is. A percentage is a part of one. */
function number_said(s) {
	s = strip(s);
	const p = { __proto__: null, e: null, name: 'width', text: s, at: 0 },
		x = css_term(p);
	if (x === undefined || p.at !== s.length) return undefined;
	return x.number ? x.px : x.percent !== undefined && x.px === 0 ? x.percent / 100 : undefined;
}

// The functions of `transform`: { f, a, as }, where `f` is what they can be mixed as, and `as` how they were written

function transform_functions(e, v) {
	const out = [],
		all = ascii_lower(v) === 'none' ? [] : split_functions(ascii_lower(v));
	for (let i = 0; i < all.length; i++) {
		const open = $indexOf(all[i], '(', 0);
		if (open < 0 || !ends_with(all[i], ')')) return undefined;
		const as = strip($sub(all[i], 0, open)),
			a = css_split($sub(all[i], open + 1, all[i].length - 1), ','),
			len = (n) => (n < a.length ? length_in(e, a[n]) : length_node(0)),
			deg = (n) => (n < a.length ? angle_of(a[n]) : 0),
			at = ends_with(as, 'x') ? 0 : ends_with(as, 'y') ? 1 : ends_with(as, 'z') ? 2 : -1;
		let f = as,
			got = [];
		switch (as) {
			case 'translate':
			case 'translate3d':
			case 'translatex':
			case 'translatey':
			case 'translatez':
				f = 'translate';
				for (let j = 0; j < 3; j++) $push(got, at < 0 ? len(j) : at === j ? len(0) : length_node(0));
				break;
			case 'scale':
			case 'scale3d':
			case 'scalex':
			case 'scaley':
			case 'scalez':
				f = 'scale';
				for (let j = 0; j < 3; j++)
					$push(
						got,
						at < 0 ? (j < a.length ? number_said(a[j]) : j === 1 ? number_said(a[0]) : 1) : at === j ? number_said(a[0]) : 1
					);
				break;
			case 'rotate':
			case 'rotatex':
			case 'rotatey':
			case 'rotatez':
				f = 'rotate';
				got = [at === 0 ? 1 : 0, at === 1 ? 1 : 0, at === 2 || at < 0 ? 1 : 0, deg(0)];
				break;
			case 'rotate3d':
				if (a.length !== 4) return undefined;
				f = 'rotate';
				got = [number_said(a[0]), number_said(a[1]), number_said(a[2]), deg(3)];
				break;
			case 'skew':
			case 'skewx':
				got = [deg(0), deg(1)];
				break;
			case 'skewy':
				got = [0, deg(0)];
				break;
			case 'matrix':
			case 'matrix3d':
				if (a.length !== (as === 'matrix' ? 6 : 16)) return undefined;
				f = 'matrix';
				got = no_matrix();
				for (let j = 0; j < a.length; j++) got[as === 'matrix' ? flat_places[j] : j] = number_said(a[j]);
				break;
			case 'perspective': {
				const l = a[0] === 'none' ? length_node(Infinity) : len(0);
				got = [l === undefined ? undefined : 1 / $max(l.px, 1)];
				break;
			}
			default:
				return undefined;
		}
		if (has(got, undefined)) return undefined;
		$push(out, { __proto__: null, f, a: got, as });
	}
	return out;
}
/** The functions or words in a text, also if nothing is between two functions. */
function split_functions(s) {
	const out = [],
		all = css_split(s, ' ');
	for (let n = 0; n < all.length; n++) {
		let depth = 0,
			from = 0;
		for (let i = 0; i < all[n].length; i++) {
			const c = $charCode(all[n], i);
			if (c === 34 || c === 39) for (i++; i < all[n].length && $charCode(all[n], i) !== c;) i++;
			else if (c === 40) depth++;
			else if (c === 41 && --depth === 0) {
				$push(out, $sub(all[n], from, i + 1));
				from = i + 1;
			}
		}
		if (from < all[n].length) $push(out, $sub(all[n], from, all[n].length));
	}
	return out;
}
/** Percentages of a transform are parts of the box. */
const part_of_box = (e, l, side) =>
	!l.pc ? l.px : l.px + (l.pc * (page.layout?.box === undefined ? $refuse('layout') : page.layout.box(e)[side])) / 100;
function function_matrix(e, x) {
	const a = x.a,
		m = no_matrix();
	switch (x.f) {
		case 'translate':
			m[12] = part_of_box(e, a[0], 'width');
			m[13] = part_of_box(e, a[1], 'height');
			m[14] = a[2].px;
			return m;
		case 'scale':
			m[0] = a[0];
			m[5] = a[1];
			m[10] = a[2];
			return m;
		case 'rotate':
			return rotation_matrix(a[0], a[1], a[2], a[3]);
		case 'perspective':
			m[11] = -a[0];
			return m;
		case 'matrix':
			return a;
	}
	m[4] = $math(a[0] / one_radian, 24);
	m[1] = $math(a[1] / one_radian, 24);
	return m;
}
function transform_matrix(e, list, from = 0) {
	let m = no_matrix();
	for (let i = from; i < list.length; i++)
		m = i === from ? function_matrix(e, list[i]) : matrix_product(m, function_matrix(e, list[i]));
	return m;
}
/** Turns are [x, y, z, angle]. */
function mixed_turn(a, b, x) {
	const p = root_of_number(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
		q = root_of_number(b[0] * b[0] + b[1] * b[1] + b[2] * b[2]),
		still = a[3] === 0 || p === 0;
	if (still || b[3] === 0 || q === 0 || $math_abs((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (p * q) - 1) < 1e-6) {
		const c = still ? b : a;
		return [c[0], c[1], c[2], mixed_number(a[3], b[3], x)];
	}
	const r = x === undefined ? quaternion_product(turn_of(a), turn_of(b)) : between_turns(turn_of(a), turn_of(b), x),
		s = root_of_number($max(1 - r.w * r.w, 0));
	return s < 1e-8 ? [0, 0, 1, 0] : [r.x / s, r.y / s, r.z / s, 2 * $math($min($max(r.w, -1), 1), 1) * one_radian];
}
function mixed_function(a, b, x) {
	const f = a.f;
	let as = a.as === b.as ? a.as : f,
		got = [];
	if (f === 'matrix') {
		got = mixed_matrix(a.a, b.a, x);
		if (got === undefined) return undefined;
		if (as === 'matrix' && !is_flat_matrix(got)) as = 'matrix3d';
	} else if (f === 'rotate') {
		got = mixed_turn(a.a, b.a, x);
		if (as === 'rotate' && (got[0] !== 0 || got[1] !== 0)) as = 'rotate3d';
	} else
		for (let i = 0; i < a.a.length; i++)
			$push(
				got,
				f === 'translate'
					? mixed_length(a.a[i], b.a[i], x)
					: mixed_number(a.a[i], b.a[i], x) - (f === 'scale' && x === undefined ? 1 : 0)
			);
	if (f === 'perspective') got[0] = $max(got[0], 0);
	if (as === 'translate' && got[2].px !== 0) as = 'translate3d';
	if (as === 'scale' && got[2] !== 1) as = 'scale3d';
	return { __proto__: null, f, a: got, as };
}
const does_nothing = (x) => {
	const a = [];
	for (let i = 0; i < x.a.length; i++)
		$push(a, x.f === 'translate' ? length_node(0) : x.f === 'scale' ? 1 : x.f === 'rotate' && i < 3 ? x.a[i] : 0);
	return { __proto__: null, f: x.f, a: x.f === 'matrix' ? no_matrix() : a, as: x.as };
};
function mixed_transforms(e, a, b, x) {
	const out = [];
	for (let i = 0; i < a.length || i < b.length; i++) {
		if (i < a.length && i < b.length && a[i].f !== b[i].f) {
			const m = mixed_matrix(transform_matrix(e, a, i), transform_matrix(e, b, i), x);
			if (m === undefined) return undefined;
			$push(out, { __proto__: null, f: 'matrix', a: m, as: 'matrix3d' });
			return out;
		}
		const made = mixed_function(a[i] ?? does_nothing(b[i]), b[i] ?? does_nothing(a[i]), x);
		if (made === undefined) return undefined;
		$push(out, made);
	}
	return out;
}
function function_text(x) {
	const { f, a, as } = x,
		end = ascii_upper($sub(as, as.length - 1, as.length)),
		at = end === 'X' ? 0 : end === 'Y' ? 1 : end === 'Z' ? 2 : -1,
		name = at < 0 ? as : $sub(as, 0, as.length - 1) + end,
		list = (n, one) => {
			const out = [];
			for (let i = 0; i < n; i++) $push(out, one(a[i]));
			return `${name}(${joined(out, ', ')})`;
		},
		degrees = (n) => `${plain_number(n)}deg`;
	switch (f) {
		case 'translate':
			if (at >= 0) return `${name}(${length_text(a[at])})`;
			return list(as === 'translate3d' ? 3 : a[1].px === 0 && !a[1].pc ? 1 : 2, length_text);
		case 'scale':
			if (at >= 0) return `${name}(${plain_number(a[at])})`;
			return list(as === 'scale3d' ? 3 : a[0] === a[1] ? 1 : 2, plain_number);
		case 'rotate':
			return as === 'rotate3d'
				? `rotate3d(${plain_number(a[0])}, ${plain_number(a[1])}, ${plain_number(a[2])}, ${degrees(a[3])})`
				: `${name}(${degrees(a[3])})`;
		case 'perspective':
			return `perspective(${a[0] === 0 ? 'none' : `${plain_number(1 / a[0])}px`})`;
		case 'matrix':
			return matrix_text(a, as === 'matrix3d');
	}
	return as === 'skewy' ? `skewY(${degrees(a[1])})` : list(as === 'skew' && a[1] !== 0 ? 2 : 1, degrees);
}

// Shadows and filters

const no_shadow = (inset) => ({ __proto__: null, color: clear_color, at: [0, 0, 0, 0], inset });
function read_shadow(e, s) {
	const p = css_split(s, ' '),
		out = { __proto__: null, color: undefined, at: [], inset: false };
	for (let i = 0; i < p.length; i++) {
		const l = length_in(e, p[i]);
		if (ascii_lower(p[i]) === 'inset') out.inset = true;
		else if (l !== undefined) $push(out.at, l.px);
		else {
			if (out.color !== undefined) return undefined;
			out.color = color_node(e, p[i]);
			if (out.color === undefined) return undefined;
		}
	}
	if (out.at.length < 2 || out.at.length > 4) return undefined;
	while (out.at.length < 4) $push(out.at, 0);
	out.color ??= color_node(e, 'currentcolor');
	return out;
}
function mixed_shadow(a, b, x) {
	if (a.inset !== b.inset) return undefined;
	const at = [];
	for (let i = 0; i < 4; i++) $push(at, mixed_number(a.at[i], b.at[i], x));
	return { __proto__: null, color: mixed_color(a.color, b.color, x), at, inset: a.inset };
}
const shadow_text = (s, n) => {
	let out = color_node_text(s.color);
	for (let i = 0; i < n; i++) out += ` ${plain_number(i === 2 ? $max(s.at[i], 0) : s.at[i])}px`;
	return `${out}${s.inset ? ' inset' : ''}`;
};
const filter_ones = set_of('brightness contrast opacity saturate'),
	filter_parts = set_of('grayscale invert opacity sepia');
function read_filters(e, v) {
	const out = [],
		all = ascii_lower(v) === 'none' ? [] : split_functions(v);
	for (let i = 0; i < all.length; i++) {
		const open = $indexOf(all[i], '(', 0);
		if (open < 0) return undefined;
		const f = ascii_lower($sub(all[i], 0, open)),
			inner = strip($sub(all[i], open + 1, all[i].length - 1));
		let n;
		if (f === 'drop-shadow') n = read_shadow(e, inner);
		else if (f === 'blur') n = inner === '' ? 0 : length_in(e, inner)?.px;
		else if (f === 'hue-rotate') n = inner === '' ? 0 : angle_of(ascii_lower(inner));
		else if (filter_ones[f] === true || filter_parts[f] === true) n = inner === '' ? 1 : number_said(inner);
		if (n === undefined && f !== 'url') return undefined;
		$push(out, { __proto__: null, f, n, s: all[i] });
	}
	return out;
}
function mixed_filters(a, b, x) {
	const out = [];
	for (let i = 0; i < a.length || i < b.length; i++) {
		const f = (a[i] ?? b[i]).f,
			one = filter_ones[f] === true ? 1 : 0,
			none = f === 'drop-shadow' ? no_shadow(false) : one,
			u = i < a.length ? a[i].n : none,
			v = i < b.length ? b[i].n : none;
		if (f === 'url' || (i < b.length && b[i].f !== f)) return undefined;
		$push(out, {
			__proto__: null,
			f,
			n: f === 'drop-shadow' ? mixed_shadow(u, v, x) : mixed_number(u, v, x) - (x === undefined ? one : 0)
		});
	}
	return out;
}
function filters_text(list) {
	const out = [];
	for (let i = 0; i < list.length; i++) {
		const { f, n, s } = list[i];
		$push(
			out,
			f === 'url'
				? s
				: f === 'drop-shadow'
					? `drop-shadow(${shadow_text(n, 3)})`
					: f === 'blur'
						? `blur(${plain_number($max(n, 0))}px)`
						: f === 'hue-rotate'
							? `hue-rotate(${plain_number(n)}deg)`
							: `${f}(${plain_number($min($max(n, 0), filter_parts[f] === true ? 1 : Infinity))})`
		);
	}
	return out.length === 0 ? 'none' : joined(out, ' ');
}

// All other values are pieces: numbers, lengths and angles, with what is between them

const piece_units = {
	__proto__: null,
	deg: 'angle',
	grad: 'angle',
	rad: 'angle',
	turn: 'angle',
	s: 'time',
	ms: 'time',
	fr: 'fr'
};
/** Text and values take turns. Undefined if a part of the text is not understood. */
function read_pieces(e, name, v) {
	const out = [],
		path = $indexOf(v, 'path(', 0) >= 0 || (name === 'd' && v !== 'none'),
		lengths = !path && (shape_names[name] === true || name === 'stroke-dasharray');
	let from = 0,
		i = 0;
	const take = (node, to) => {
		$push(out, $sub(v, from, i));
		$push(out, lengths && node.k === 'number' && node.n === 0 ? length_node(0) : node);
		i = from = to;
	};
	while (i < v.length) {
		const c = $charCode(v, i),
			next = i + 1 < v.length ? $charCode(v, i + 1) : 0,
			number =
				is_digit_code(c) || (c === 46 && is_digit_code(next)) || ((c === 45 || c === 43) && (is_digit_code(next) || next === 46));
		if ((c === 34 || c === 39) && !path) return undefined;
		if (!number && (path || !is_ascii_letter(c))) {
			i++;
			continue;
		}
		let j = i + 1;
		if (number) {
			while (j < v.length && (is_digit_code($charCode(v, j)) || $charCode(v, j) === 46)) j++;
			if (path) {
				take({ __proto__: null, k: 'number', n: $toNumber($sub(v, i, j)) }, j);
				continue;
			}
			let k = j;
			while (k < v.length && is_ascii_letter($charCode(v, k))) k++;
			const unit = ascii_lower($sub(v, j, k)),
				kind = piece_units[unit];
			if (kind !== undefined) {
				const n = $toNumber($sub(v, i, j));
				take({ __proto__: null, k: kind, n: kind === 'angle' ? angle_of(`${n}${unit}`) : unit === 'ms' ? n / 1000 : n }, k);
				continue;
			}
		}
		const p = { __proto__: null, e, name, text: v, at: i },
			x = css_term(p);
		if (x !== undefined) {
			take(x.number ? { __proto__: null, k: 'number', n: x.px } : length_node(x.px, x.percent), p.at);
			continue;
		}
		if (number) return undefined;
		while (i < v.length && is_name_char($charCode(v, i))) i++;
	}
	$push(out, $sub(v, from, v.length));
	return out;
}
function mixed_pieces(a, b, x) {
	if (a.length !== b.length) return undefined;
	const out = [];
	for (let i = 0; i < a.length; i++) {
		let p = a[i],
			q = b[i];
		if (i % 2 === 0) {
			if (p !== q) return undefined;
			$push(out, p);
			continue;
		}
		if (p.k !== q.k) {
			// Zero is also a length.
			if (p.k === 'number' && p.n === 0 && q.k === 'length') p = length_node(0);
			else if (q.k === 'number' && q.n === 0 && p.k === 'length') q = length_node(0);
			else return undefined;
		}
		$push(out, p.k === 'length' ? mixed_length(p, q, x) : { __proto__: null, k: p.k, n: mixed_number(p.n, q.n, x) });
	}
	return out;
}
/** Boxes are laid out in parts of a pixel. */
const snapped_names = set_of('border-spacing perspective-origin');
/** Lines are drawn in whole pixels. A thin one is still a line. */
const whole_pixel = (n) => (n > 0 && n < 1 ? 1 : $trunc(n));
function piece_text(name, x, least) {
	switch (x.k) {
		case 'length':
			return whole_pixels[name] === true && x.pc === undefined ? `${whole_pixel($max(x.px, least))}px` : length_text(x, least);
		case 'angle':
			return `${plain_number(x.n)}deg`;
		case 'time':
			return `${plain_number($max(x.n, 0))}s`;
		case 'fr':
			return `${plain_number(x.n)}fr`;
	}
	if (shape_names[name] === true || name === 'd') return plain_number(x.n);
	if (opacities[name] === true) return plain_number($min($max(x.n, 0), 1));
	return plain_number($max(whole_numbers[name] === true ? $math_floor(x.n + 0.5) : x.n, least_numbers[name] ?? 0));
}
function pieces_text(name, list) {
	if (snapped_names[name] === true) {
		list = copy(list);
		for (let i = 1; i < list.length; i += 2)
			if (list[i].k === 'length' && list[i].pc === undefined) list[i] = length_node($trunc(list[i].px * 64) / 64);
	}
	let out = list[0],
		round = false;
	for (let i = 1; i < list.length; i += 2) {
		// The size of a circle is never less than nothing, but it can be anywhere.
		if ($indexOf(list[i - 1], 'circle(', 0) >= 0 || $indexOf(list[i - 1], 'ellipse(', 0) >= 0) round = true;
		else if ($indexOf(list[i - 1], ' at ', 0) >= 0) round = false;
		out +=
			piece_text(name, list[i], round || (shape_names[name] !== true && below_zero[name] !== true) ? 0 : -Infinity) + list[i + 1];
	}
	return out;
}
function pieces_of(e, name, list) {
	const out = [];
	for (let i = 0; i < list.length; i++) {
		const p = read_pieces(e, name, list[i]);
		if (p === undefined) return undefined;
		$push(out, p);
	}
	return out;
}
const in_pixels = (list) => {
	for (let i = 0; i < list.length; i++) if (css_number(list[i]) !== undefined) list[i] += 'px';
	return list;
};
const place_words = { __proto__: null, left: '0%', top: '0%', center: '50%', right: '100%', bottom: '100%' };
/** Words for places as percentages, and what was left out. */
function full_layers(name, list) {
	for (let i = 0; i < list.length; i++) {
		let p = css_split(list[i], ' ');
		if (name === 'background-size' || name === 'mask-size') {
			if (p.length === 1 && p[0] !== 'cover' && p[0] !== 'contain' && p[0] !== 'auto') list[i] += ' auto';
			else if (list[i] === 'auto auto') list[i] = 'auto';
			continue;
		}
		const two = ends_with(name, '-position');
		if (p.length === 1 && two) $push(p, 'center');
		if (two && (p[0] === 'top' || p[0] === 'bottom' || p[1] === 'left' || p[1] === 'right') && p.length === 2) p = [p[1], p[0]];
		if (p.length === 4 || (p.length === 2 && !two)) {
			const at = (side, l) => (side === 'left' || side === 'top' ? l : `calc(100% - ${l})`);
			p =
				p.length === 2
					? [at(p[0], p[1])]
					: p[0] === 'top' || p[0] === 'bottom'
						? [at(p[2], p[3]), at(p[0], p[1])]
						: [at(p[0], p[1]), at(p[2], p[3])];
		}
		for (let j = 0; j < p.length; j++) p[j] = place_words[p[j]] ?? p[j];
		list[i] = joined(p, ' ');
	}
	return list;
}
/** `inset()` with all that can be left out, or without it. */
function long_inset(v) {
	const inner = $sub(v, 6, v.length - 1),
		at = $indexOf(inner, 'round', 0),
		sides = four_of(css_split(at < 0 ? inner : $sub(inner, 0, at), ' ')),
		two = at < 0 ? ['0px'] : split($sub(inner, at + 5, inner.length), '/'),
		first = joined(four_of(css_split(two[0], ' ')), ' ');
	return `inset(${joined(sides, ' ')} round ${first} / ${two.length > 1 ? joined(four_of(css_split(two[1], ' ')), ' ') : first})`;
}
function short_inset(v) {
	const inner = $sub(v, 6, v.length - 1),
		at = $indexOf(inner, 'round', 0);
	if (at < 0) return v;
	const two = split($sub(inner, at + 5, inner.length), '/'),
		round = css_split(two[0], ' '),
		other = css_split(two[1], ' '),
		none = (p) => {
			for (let i = 0; i < p.length; i++) if (!(dimension(p[i])?.n <= 0)) return false;
			return true;
		},
		a = few_of_four(round),
		b = few_of_four(other),
		sides = few_of_four(css_split($sub(inner, 0, at), ' '));
	return none(round) && none(other) ? `inset(${sides})` : `inset(${sides} round ${a === b ? a : `${a} / ${b}`})`;
}

const stretches = {
	__proto__: null,
	'ultra-condensed': 50,
	'extra-condensed': 62.5,
	condensed: 75,
	'semi-condensed': 87.5,
	normal: 100,
	'semi-expanded': 112.5,
	expanded: 125,
	'extra-expanded': 150,
	'ultra-expanded': 200
};
/** Reads a value that `resolved` gave. */
function read_blend(e, name, v) {
	const kind = blend_kinds[name],
		other = text_node(v);
	if (kind === undefined || v === undefined || v === '') return other;
	const low = ascii_lower(v),
		node = (k, x) =>
			x === undefined || (typeof x === 'object' && x.k === undefined && has(x, undefined))
				? other
				: { __proto__: null, k, x, s: v };
	switch (kind) {
		case 'color': {
			const p = name === 'scrollbar-color' ? css_split(v, ' ') : [v],
				out = [];
			if (low === 'auto' || low === 'none') return other;
			for (let i = 0; i < p.length; i++) $push(out, color_node(e, p[i]));
			return node('colors', out);
		}
		case 'pieces': {
			if ((name === 'letter-spacing' || name === 'word-spacing') && low === 'normal') v = '0px';
			if ((name === 'clip-path' || name === 'shape-outside') && starts_with(low, 'inset(')) v = long_inset(low);
			if (name === 'offset-rotate') {
				const p = css_split(low, ' '),
					auto = has(p, 'auto') || has(p, 'reverse');
				let deg = has(p, 'reverse') ? 180 : 0;
				for (let i = 0; i < p.length; i++) if (p[i] !== 'auto' && p[i] !== 'reverse') deg += angle_of(p[i]) ?? 0;
				v = `${auto ? 'auto ' : ''}${deg}deg`;
			}
			if (name === 'offset-path' && starts_with(low, 'ray(')) v = joined(split(low, ' closest-side'), '');
			if (name === 'transform-origin' && css_split(v, ' ').length === 2) v += ' 0px';
			const p = read_pieces(e, name, v);
			return p === undefined || p.length === 1 ? other : node('pieces', p);
		}
		case 'layers':
			return node('layers', pieces_of(e, name, full_layers(name, css_split(low, ','))));
		case 'pair': {
			const p = css_split(v, ' ');
			return node('pair', pieces_of(e, name, [p[0], p[1] ?? p[0]]));
		}
		case 'four':
			return node('four', pieces_of(e, name, four_of(css_split(v, ' '))));
		case 'dashes':
			return low === 'none' ? other : node('dashes', pieces_of(e, name, in_pixels(css_split(joined(split(v, ','), ' '), ' '))));
		case 'font': {
			if (name === 'font-weight') return node('number', low === 'normal' ? 400 : low === 'bold' ? 700 : css_number(v));
			if (name === 'font-stretch')
				return node('number', stretches[low] ?? (ends_with(v, '%') ? css_number($sub(v, 0, v.length - 1)) : undefined));
			if (low === 'normal') return node('number', 0);
			if (!starts_with(low, 'oblique')) return other;
			return node('number', low === 'oblique' ? 14 : angle_of(strip($sub(low, 7, low.length))));
		}
		case 'ratio': {
			const p = split(v, '/'),
				a = number_said(p[0]),
				b = p.length > 1 ? number_said(p[1]) : 1;
			return p.length > 2 || !(a > 0) || !(b > 0) ? other : node('ratio', a / b);
		}
		case 'shadow': {
			const all = low === 'none' ? [] : css_split(v, ','),
				out = [];
			for (let i = 0; i < all.length; i++) $push(out, read_shadow(e, all[i]));
			return node('shadow', out);
		}
		case 'filter':
			return node('filter', read_filters(e, v));
		case 'transform':
			return node('transform', transform_functions(e, v));
		case 'move': {
			const p = low === 'none' ? [] : css_split(v, ' '),
				out = [];
			for (let i = 0; i < 3; i++) $push(out, i < p.length ? length_in(e, p[i]) : length_node(0));
			return node('move', out);
		}
		case 'grow': {
			const p = low === 'none' ? ['1'] : css_split(v, ' ');
			return node('grow', [number_said(p[0]), number_said(p[1] ?? p[0]), number_said(p[2] ?? '1')]);
		}
		case 'turn': {
			const p = low === 'none' ? ['0deg'] : css_split(low, ' '),
				axis = [];
			let deg;
			for (let i = 0; i < p.length; i++)
				if (p[i] === 'x' || p[i] === 'y' || p[i] === 'z') {
					$push(axis, p[i] === 'x' ? 1 : 0);
					$push(axis, p[i] === 'y' ? 1 : 0);
					$push(axis, p[i] === 'z' ? 1 : 0);
				} else if (css_number(p[i]) !== undefined) $push(axis, css_number(p[i]));
				else deg = angle_of(p[i]);
			return axis.length === 0
				? node('turn', [0, 0, 1, deg])
				: axis.length !== 3
					? other
					: node('turn', [axis[0], axis[1], axis[2], deg]);
		}
		case 'axes': {
			const all = css_split(v, ','),
				names = [],
				values = [];
			for (let i = 0; i < all.length; i++) {
				const p = css_split(all[i], ' '),
					n = css_number(p[1] ?? '');
				if (p.length !== 2 || n === undefined) return other;
				let at = 0;
				while (at < names.length && names[at] < p[0]) at++;
				if (names[at] === p[0]) values[at] = n;
				else {
					put_in(names, at, p[0]);
					put_in(values, at, n);
				}
			}
			return { __proto__: null, k: 'axes', names, x: values, s: v };
		}
	}
	return other;
}
/** A list as often as it takes to be as long as others that repeat too. */
function as_long(a, b) {
	let n = a.length;
	while (n % b.length !== 0) n += a.length;
	const out = [];
	for (let i = 0; i < n; i++) $push(out, a[i % a.length]);
	return out;
}
/** Undefined if there is nothing between two values. */
function mixed_nodes(e, a, b, x) {
	if (a.k !== b.k || a.k === 'text') return undefined;
	const out = { __proto__: null, k: a.k, x: [], names: a.names, s: undefined },
		done = (v) => {
			out.x = v;
			return v === undefined ? undefined : out;
		},
		each = (p, q, f) => {
			if (p.length !== q.length) return undefined;
			for (let i = 0; i < p.length; i++) {
				const v = f(p[i], q[i], x);
				if (v === undefined) return undefined;
				$push(out.x, v);
			}
			return out;
		};
	switch (a.k) {
		case 'colors':
			return each(a.x, b.x, mixed_color);
		case 'pieces':
			return done(mixed_pieces(a.x, b.x, x));
		case 'layers':
			return each(as_long(a.x, b.x), as_long(b.x, a.x), mixed_layer);
		case 'dashes':
			return x === undefined ? undefined : each(as_long(a.x, b.x), as_long(b.x, a.x), mixed_pieces);
		case 'pair':
		case 'four':
			return each(a.x, b.x, mixed_pieces);
		case 'number':
			return done(mixed_number(a.x, b.x, x));
		case 'ratio':
			return done($math(mixed_number($math(a.x, 16), $math(b.x, 16), x), 13));
		case 'shadow': {
			for (let i = 0; i < a.x.length || i < b.x.length; i++) {
				const s = mixed_shadow(a.x[i] ?? no_shadow(b.x[i].inset), b.x[i] ?? no_shadow(a.x[i].inset), x);
				if (s === undefined) return undefined;
				$push(out.x, s);
			}
			return out;
		}
		case 'filter':
			return done(mixed_filters(a.x, b.x, x));
		case 'transform':
			return done(mixed_transforms(e, a.x, b.x, x));
		case 'move':
			return each(a.x, b.x, mixed_length);
		case 'grow':
			return each(a.x, b.x, x === undefined ? (p, q) => p * q : mixed_number);
		case 'turn':
			return done(mixed_turn(a.x, b.x, x));
		case 'axes':
			return joined(a.names, ' ') === joined(b.names, ' ') ? each(a.x, b.x, mixed_number) : undefined;
	}
	return undefined;
}
/** Words such as `auto` cannot be mixed. */
const mixed_layer = (p, q, x) => (p.length === 1 ? undefined : mixed_pieces(p, q, x));
/** `b` put onto `a`, by adding or by accumulating. What cannot be put onto anything takes its place. */
function node_onto(e, a, b, how) {
	if (a.k !== b.k) return b;
	if (how === 'add' && (a.k === 'shadow' || a.k === 'filter' || a.k === 'transform')) {
		const x = copy(a.x);
		for (let i = 0; i < b.x.length; i++) $push(x, b.x[i]);
		return { __proto__: null, k: a.k, x, s: undefined };
	}
	return mixed_nodes(e, a, b, undefined) ?? b;
}
const quarters = (n) => $trunc(n * 4) / 4;
function node_text(name, v) {
	if (v.s !== undefined || v.k === 'text') return v.s;
	const x = v.x,
		each = (f, by) => {
			const out = [];
			for (let i = 0; i < x.length; i++) $push(out, f(x[i], i));
			return joined(out, by);
		},
		pieces = (p) => pieces_text(name, p);
	switch (v.k) {
		case 'colors':
			return each(color_node_text, ' ');
		case 'pieces': {
			const s = pieces(x);
			if (name === 'transform-origin' && ends_with(s, ' 0px')) return $sub(s, 0, s.length - 4);
			return starts_with(s, 'inset(') ? short_inset(s) : s;
		}
		case 'layers':
		case 'dashes':
			return each(pieces, ', ');
		case 'pair': {
			const a = pieces(x[0]),
				b = pieces(x[1]);
			return a === b ? a : `${a} ${b}`;
		}
		case 'four':
			return few_of_four([pieces(x[0]), pieces(x[1]), pieces(x[2]), pieces(x[3])]);
		case 'number':
			if (name === 'font-weight') return plain_number($min($max(quarters(x), 1), 1000));
			if (name === 'font-stretch') return `${plain_number($max(quarters(x), 0))}%`;
			return x === 0 ? 'normal' : quarters(x) === 14 ? 'oblique' : `oblique ${plain_number($min($max(quarters(x), -90), 90))}deg`;
		case 'ratio':
			return `${plain_number(x)} / 1`;
		case 'shadow':
			return x.length === 0 ? 'none' : each((s) => shadow_text(s, name === 'box-shadow' ? 4 : 3), ', ');
		case 'filter':
			return filters_text(x);
		case 'transform':
			return x.length === 0 ? 'none' : each(function_text, ' ');
		case 'move': {
			const y = x[1].px !== 0 || !!x[1].pc,
				all = [length_text(x[0]), length_text(x[1]), length_text(x[2])];
			return joined(first_of(all, x[2].px !== 0 ? 3 : y ? 2 : 1), ' ');
		}
		case 'grow': {
			const all = [plain_number(x[0]), plain_number(x[1]), plain_number(x[2])];
			return joined(first_of(all, all[2] !== '1' ? 3 : all[0] !== all[1] ? 2 : 1), ' ');
		}
		case 'turn': {
			const deg = `${plain_number(x[3])}deg`;
			if (x[0] === 0 && x[1] === 0 && x[2] >= 0) return deg;
			if (x[1] === 0 && x[2] === 0 && x[0] > 0) return `x ${deg}`;
			if (x[0] === 0 && x[2] === 0 && x[1] > 0) return `y ${deg}`;
			return `${plain_number(x[0])} ${plain_number(x[1])} ${plain_number(x[2])} ${deg}`;
		}
		case 'axes':
			return each((n, i) => `${v.names[i]} ${plain_number(n)}`, ', ');
	}
	return '';
}
/** Whether there is anything between two values, so that one can turn into the other. */
const can_mix = (e, name, from, to) => mixed_nodes(e, read_blend(e, name, from), read_blend(e, name, to), 0.5) !== undefined;
/** Colors in a gradient, without their names. */
function with_plain_colors(v) {
	const list = css_split(v, ',');
	for (let i = 0; i < list.length; i++) {
		const p = css_split(list[i], ' ');
		for (let j = 0; j < p.length; j++) {
			const c = parse_color(p[j]),
				open = $indexOf(p[j], '(', 0);
			if (typeof c === 'string' && starts_with(c, 'color-mix(')) $refuse('computed style color-mix');
			if (c !== null) p[j] = c === 'transparent' ? 'rgba(0, 0, 0, 0)' : c === 'currentcolor' ? c : color_text(c);
			else if (open > 0 && ends_with(p[j], ')') && $indexOf(p[j], 'url(', 0) !== 0)
				p[j] = `${$sub(p[j], 0, open + 1)}${with_plain_colors($sub(p[j], open + 1, p[j].length - 1))})`;
		}
		list[i] = joined(p, ' ');
	}
	return joined(list, ', ');
}
const written_anew = set_of('shadow filter move grow turn pair axes layers dashes font');
/** What `getComputedStyle` says about an element that has a value. */
function written_node(e, name, x, pseudo = undefined) {
	const v = x.s ?? node_text(name, x),
		kind = blend_kinds[name];
	if (page.old !== undefined || ascii_lower(v) === 'none') return v;
	if (x.k === 'text') return ends_with(name, '-image') && $indexOf(v, 'gradient(', 0) >= 0 ? with_plain_colors(v) : v;
	if (kind === 'transform') return x.x.length === 0 ? v : matrix_text(transform_matrix(e, x.x));
	if (written_anew[kind] === true || shape_names[name] === true || name === 'scrollbar-color' || name === 'perspective-origin')
		return node_text(name, { __proto__: null, k: x.k, x: x.x, names: x.names, s: undefined });
	if (name === 'letter-spacing' && v === '0px') return 'normal';
	if (name === 'line-height') {
		const size = dimension(current(e, 'font-size', pseudo))?.n ?? 16,
			n = css_number(v),
			d = dimension(v);
		if (n !== undefined) return `${plain_number(n * size)}px`;
		if (d !== undefined && d.unit === '%') return `${plain_number((d.n * size) / 100)}px`;
	}
	return v;
}
