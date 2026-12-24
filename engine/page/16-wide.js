// Colors outside sRGB: color(), lab(), lch(), oklab() and oklch(), and how they turn into others.

const wide_spaces = {
	__proto__: null,
	srgb: 'srgb',
	'srgb-linear': 'srgb-linear',
	'display-p3': 'display-p3',
	'display-p3-linear': 'display-p3-linear',
	'a98-rgb': 'a98-rgb',
	'prophoto-rgb': 'prophoto-rgb',
	rec2020: 'rec2020',
	xyz: 'xyz-d65',
	'xyz-d65': 'xyz-d65',
	'xyz-d50': 'xyz-d50'
};
/** What 100% means for each part, and the least and the most of the first. */
const lab_like = {
	__proto__: null,
	lab: { whole: [100, 125, 125], most: 100, round: false },
	lch: { whole: [100, 150, 0], most: 100, round: true },
	oklab: { whole: [1, 0.4, 0.4], most: 1, round: false },
	oklch: { whole: [1, 0.4, 0], most: 1, round: true }
};
/** A color function as { space, c, a, text }, null if it is wrong, or undefined if something in it is known only later. */
function wide_color(low) {
	const open = $indexOf(low, '(', 0),
		f = $sub(low, 0, open),
		inner = strip($sub(low, open + 1, low.length - 1));
	if ($indexOf(inner, 'var(', 0) >= 0 || starts_with(inner, 'from ')) return undefined;
	const slash = css_split(inner, '/'),
		parts = css_split(slash[0], ' '),
		like = lab_like[f];
	if (slash.length > 2 || (slash.length === 2 && (slash[1] === '' || css_split(slash[1], ' ').length !== 1))) return null;
	let space = f;
	if (like === undefined) {
		if (parts.length !== 4) return null;
		space = wide_spaces[parts[0]];
		if (space === undefined) return null;
		for (let i = 0; i < 3; i++) parts[i] = parts[i + 1];
	} else if (parts.length !== 3) return null;
	const c = [0, 0, 0],
		words = ['', '', ''];
	for (let i = 0; i < 3; i++) {
		if (parts[i] === 'none') {
			words[i] = 'none';
			continue;
		}
		let n = like?.round && i === 2 ? angle_of(parts[i]) : color_part(parts[i], like === undefined ? 1 : like.whole[i]);
		if (n === undefined) return $indexOf(parts[i], '(', 0) >= 0 ? undefined : null;
		if (like !== undefined && i === 0) n = $min($max(n, 0), like.most);
		if (like?.round && i === 1) n = $max(n, 0);
		if (like?.round && i === 2) n = ((n % 360) + 360) % 360;
		c[i] = n;
		words[i] = plain_number(n);
	}
	let a = slash.length < 2 ? 1 : slash[1] === 'none' ? 0 : color_part(slash[1], 1);
	if (a === undefined) return $indexOf(slash[1], '(', 0) >= 0 ? undefined : null;
	a = $min($max(a, 0), 1);
	const last = last_part(slash[1], a),
		head = like === undefined ? `color(${space} ` : `${f}(`;
	return {
		__proto__: null,
		space,
		c,
		a,
		text: `${head}${words[0]} ${words[1]} ${words[2]}${last})`
	};
}
/** A number, a percentage of `whole`, or what calc() makes of them. */
function color_part(s, whole) {
	if ($indexOf(s, '(', 0) >= 0) {
		const p = { __proto__: null, text: s, at: 0, e: null, name: 'color' },
			x = css_term(p);
		if (x === undefined || p.at !== s.length) return undefined;
		return x.number ? x.px : x.percent === undefined || x.px !== 0 ? undefined : (x.percent / 100) * whole;
	}
	const pct = ends_with(s, '%'),
		n = css_number(pct ? $sub(s, 0, s.length - 1) : s);
	return n === undefined || !pct ? n : (n / 100) * whole;
}
const multiply = (m, c) => [
	m[0] * c[0] + m[1] * c[1] + m[2] * c[2],
	m[3] * c[0] + m[4] * c[1] + m[5] * c[2],
	m[6] * c[0] + m[7] * c[1] + m[8] * c[2]
];
const math_pow = Math.pow,
	math_fround = Math.fround,
	math_cos = Math.cos,
	math_sin = Math.sin;
/** Applies a curve to a number of either sign. */
const curved = (f) => (n) => (n < 0 ? -f(-n) : f(n));
const srgb_in = curved((n) => (n <= 0.04045 ? n / 12.92 : math_pow((n + 0.055) / 1.055, 2.4))),
	srgb_out = curved((n) => (n > 0.0031308 ? 1.055 * math_pow(n, 1 / 2.4) - 0.055 : 12.92 * n)),
	a98_in = curved((n) => math_pow(n, 563 / 256)),
	prophoto_in = curved((n) => (n <= 16 / 512 ? n / 16 : math_pow(n, 1.8))),
	rec2020_in = curved((n) => math_pow(n, 2.4)),
	as_is = (n) => n;
// To XYZ with a white of D65, or of D50 for prophoto-rgb.
const to_xyz = {
	__proto__: null,
	srgb: [
		506752 / 1228815,
		87881 / 245763,
		12673 / 70218,
		87098 / 409605,
		175762 / 245763,
		12673 / 175545,
		7918 / 409605,
		87881 / 737289,
		1001167 / 1053270
	],
	p3: [
		608311 / 1250200,
		189793 / 714400,
		198249 / 1000160,
		35783 / 156275,
		247089 / 357200,
		198249 / 2500400,
		0,
		32229 / 714400,
		5220557 / 5000800
	],
	a98: [
		573536 / 994567,
		263643 / 1420810,
		187206 / 994567,
		591459 / 1989134,
		6239551 / 9945670,
		374412 / 4972835,
		53769 / 1989134,
		351524 / 4972835,
		4929758 / 4972835
	],
	prophoto: [
		0.7977666449006423, 0.13518129740053308, 0.0313477341283922, 0.2880748288194013, 0.711835234241873, 0.00008993693872564, 0, 0,
		0.8251046025104602
	],
	rec2020: [
		63426534 / 99577255,
		20160776 / 139408157,
		47086771 / 278816314,
		26158966 / 99577255,
		472592308 / 697040785,
		8267143 / 139408157,
		0,
		19567812 / 697040785,
		295819943 / 278816314
	]
};
const xyz_to_srgb = [
		12831 / 3959,
		-329 / 214,
		-1974 / 3959,
		-851781 / 878810,
		1648619 / 878810,
		36519 / 878810,
		705 / 12673,
		-2585 / 12673,
		705 / 667
	],
	xyz_to_p3 = [
		446124 / 178915,
		-333277 / 357830,
		-72051 / 178915,
		-14852 / 17905,
		63121 / 35810,
		423 / 17905,
		11844 / 330415,
		-50337 / 660830,
		316169 / 330415
	],
	d50_to_d65 = [
		0.955473421488075, -0.02309845494876471, 0.06325924320057072, -0.0283697093338637, 1.0099953980813041, 0.021041441191917323,
		0.012314014864481998, -0.020507649298898964, 1.330365926242124
	],
	oklab_to_lms = [
		1, 0.3963377773761749, 0.2158037573099136, 1, -0.1055613458156586, -0.0638541728258133, 1, -0.0894841775298119,
		-1.2914855480194092
	],
	lms_to_xyz = [
		1.2268798758459243, -0.5578149944602171, 0.2813910456659647, -0.0405757452148008, 1.112286803280317, -0.0717110580655164,
		-0.0763729366746601, -0.4214933324022432, 1.5869240198367816
	];
const each_part = (f, c) => [f(c[0]), f(c[1]), f(c[2])];
function xyz_of(space, c) {
	switch (space) {
		case 'srgb':
			return multiply(to_xyz.srgb, each_part(srgb_in, c));
		case 'srgb-linear':
			return multiply(to_xyz.srgb, c);
		case 'display-p3':
			return multiply(to_xyz.p3, each_part(srgb_in, c));
		case 'display-p3-linear':
			return multiply(to_xyz.p3, c);
		case 'a98-rgb':
			return multiply(to_xyz.a98, each_part(a98_in, c));
		case 'rec2020':
			return multiply(to_xyz.rec2020, each_part(rec2020_in, c));
		case 'prophoto-rgb':
			return multiply(d50_to_d65, multiply(to_xyz.prophoto, each_part(prophoto_in, c)));
		case 'xyz-d65':
			return c;
		case 'xyz-d50':
			return multiply(d50_to_d65, c);
		case 'lch':
		case 'oklch': {
			const h = (c[2] * Math.PI) / 180;
			return xyz_of(space === 'lch' ? 'lab' : 'oklab', [c[0], c[1] * math_cos(h), c[1] * math_sin(h)]);
		}
		case 'oklab': {
			const lms = multiply(oklab_to_lms, c);
			return multiply(
				lms_to_xyz,
				each_part((n) => n * n * n, lms)
			);
		}
		default: {
			const y = (c[0] + 16) / 116,
				x = c[1] / 500 + y,
				z = y - c[2] / 200,
				e = 216 / 24389,
				k = 24389 / 27,
				back = (n) => (n * n * n > e ? n * n * n : (116 * n - 16) / k);
			return multiply(d50_to_d65, [
				(back(x) * 0.3457) / 0.3585,
				c[0] > k * e ? y * y * y : c[0] / k,
				(back(z) * (1 - 0.3457 - 0.3585)) / 0.3585
			]);
		}
	}
}
/** A color in sRGB or display-p3. Its parts may lie outside 0 to 1. */
function color_in(to, space, c) {
	if (to === space) return c;
	return each_part(srgb_out, multiply(to === 'srgb' ? xyz_to_srgb : xyz_to_p3, xyz_of(space, c)));
}
/** What a color field shows for these is not always what a page gets. */
const field_shades = { __proto__: null, buttonborder: '#767676', highlight: '#0041c6' };
/** The value of a color field. */
function clean_color(e, s) {
	const has_alpha = has_attribute(e, 'alpha'),
		p3 = ascii_lower(get_attribute(e, 'colorspace') ?? '') === 'display-p3',
		low = ascii_lower(strip(s));
	let space = 'srgb',
		c = [0, 0, 0],
		a = 1;
	// Spaces around a word make it none of the words.
	let x = $indexOf(low, '(', 0) < 0 && $charCode(low, 0) !== 35 && low.length !== s.length ? null : parse_color(low, true);
	if (x === 'transparent') a = 0;
	else if (typeof x === 'string') {
		if (system_shades[x] !== undefined) x = parse_color(field_shades[system_same[x] ?? x] ?? system_shades[x][0]);
		else {
			const wide =
				$indexOf(x, '(', 0) >= 0 && !starts_with(x, 'color-mix(') && !starts_with(x, 'light-dark(') ? wide_color(x) : null;
			if (wide !== null && wide !== undefined && $indexOf(x, 'var(', 0) < 0) {
				space = wide.space;
				c = wide.c;
				a = wide.a;
			}
		}
	}
	if ($isObject(x)) {
		c = [x.r / 255, x.g / 255, x.b / 255];
		a = $math_floor(x.a * 255 + 0.5) / 255;
	}
	c = color_in(p3 ? 'display-p3' : 'srgb', space, c);
	if (!has_alpha) a = 1;
	if (!p3 && !has_alpha) {
		let out = '#';
		for (let i = 0; i < 3; i++) out += hex2($math_floor($min($max(c[i], 0), 1) * 255 + 0.5));
		return out;
	}
	const last = a === 1 ? '' : ` / ${plain_number(a)}`;
	return `color(${p3 ? 'display-p3' : 'srgb'} ${plain_number(c[0])} ${plain_number(c[1])} ${plain_number(c[2])}${last})`;
}
