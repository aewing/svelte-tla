// Lengths in SVG. The attribute holds the length, and the objects here read and write it.
//
// What a percentage or a font's size comes to depends on layout, so asking for that is refused. The unit and the number that
// were written are always known. Nothing here is animated: the elements that animate SVG do not run.

const float_of = (n) => $math(n, 15);
const svg_units = ['', '', '%', 'em', 'ex', 'px', 'cm', 'mm', 'in', 'pt', 'pc'],
	svg_unit_size = [0, 1, 0, 0, 0, 1, 96 / 2.54, 9.6 / 2.54, 96, 96 / 72, 16];
const svg_length = (x) => ($isObject(x) && x.$length_parts !== undefined ? x : illegal());
function read_length(s) {
	const d = dimension(strip(s));
	if (d === undefined) return undefined;
	if (d.unit === '') return { __proto__: null, n: d.n, unit: 1 };
	for (let i = 2; i < svg_units.length; i++)
		if (ascii_lower(d.unit) === svg_units[i]) return { __proto__: null, n: d.n, unit: i };
	return undefined;
}
/** What the length is now: from the attribute, or the usual one if there is none or it means nothing. The attribute has at most
 *  six digits, so a length that a program set is kept as well, for as long as the attribute stays as it was written. */
function svg_length_now(t) {
	const own = t.$length_parts;
	if (own.element === null) return own.held;
	const s = get_attribute(own.element, own.name);
	return (s === null ? undefined : s === own.written ? own.held : read_length(s)) ?? read_length(own.usual);
}
function keep_length(t, n, unit) {
	const own = t.$length_parts;
	if (own.fixed) dom_error('NoModificationAllowedError', 'This object is read-only.');
	own.held = { __proto__: null, n: float_of(n), unit };
	if (own.element === null) {
		if (own.list != null) write_svg_list(own.list);
		return;
	}
	own.written = `${short_float(own.held.n)}${svg_units[unit]}`;
	put_attribute(own.element, own.name, own.written);
}
const svg_pixels = (unit) => (unit === 2 || unit === 3 || unit === 4 ? $refuse('layout') : svg_unit_size[unit]);
const unit_given = (x, what) => {
	x = $toNumber(x) >>> 0;
	if (x === 0 || x > 10) dom_error('NotSupportedError', `Cannot ${what} unknown or invalid units (${x}).`);
	return x;
};
const float_given = (x) => {
	x = float_of($toNumber(x));
	if (x !== x || x === 1 / 0 || x === -1 / 0) type_failure('The provided float value is non-finite.');
	return x;
};
const SVGLength = new_interface('SVGLength', null, null, {
	get unitType() {
		return svg_length_now(svg_length(this)).unit;
	},
	get value() {
		const l = svg_length_now(svg_length(this));
		return float_of(l.n * (l.n === 0 && l.unit !== 1 ? 0 : svg_pixels(l.unit)));
	},
	set value(x) {
		const t = svg_length(this),
			n = float_given(x),
			{ unit } = svg_length_now(t);
		keep_length(t, n / svg_pixels(unit), unit);
	},
	get valueInSpecifiedUnits() {
		return float_of(svg_length_now(svg_length(this)).n);
	},
	set valueInSpecifiedUnits(x) {
		const t = svg_length(this);
		keep_length(t, float_given(x), svg_length_now(t).unit);
	},
	get valueAsString() {
		const l = svg_length_now(svg_length(this));
		return `${short_float(float_of(l.n))}${svg_units[l.unit]}`;
	},
	set valueAsString(x) {
		const t = svg_length(this),
			l = read_length(text(x));
		if (l === undefined) dom_error('SyntaxError', `The value provided ('${text(x)}') is invalid.`);
		keep_length(t, l.n, l.unit);
	},
	newValueSpecifiedUnits(unit, n) {
		const t = svg_length(this);
		unit = unit_given(unit, 'set value with');
		keep_length(t, float_given(n), unit);
	},
	convertToSpecifiedUnits(unit) {
		const t = svg_length(this),
			l = svg_length_now(t);
		unit = unit_given(unit, 'convert to');
		keep_length(t, unit === l.unit ? l.n : (l.n * svg_pixels(l.unit)) / svg_pixels(unit), unit);
	}
});
/** A number of 32 bits in as few digits as Chrome writes. */
const short_float = (n) => {
	const s = $precision(n, 6),
		at = $indexOf(s, 'e', 0);
	return at < 0
		? `${$toNumber(s)}`
		: `${$toNumber($sub(s, 0, at))}${$sub(s, at, at + 2)}${s.length - at < 4 ? '0' : ''}${$sub(s, at + 2, s.length)}`;
};
constants(SVGLength, {
	SVG_LENGTHTYPE_UNKNOWN: 0,
	SVG_LENGTHTYPE_NUMBER: 1,
	SVG_LENGTHTYPE_PERCENTAGE: 2,
	SVG_LENGTHTYPE_EMS: 3,
	SVG_LENGTHTYPE_EXS: 4,
	SVG_LENGTHTYPE_PX: 5,
	SVG_LENGTHTYPE_CM: 6,
	SVG_LENGTHTYPE_MM: 7,
	SVG_LENGTHTYPE_IN: 8,
	SVG_LENGTHTYPE_PT: 9,
	SVG_LENGTHTYPE_PC: 10
});
const new_length = (element, name, usual, fixed) => {
	const l = $make(SVGLength.prototype, 'Plain');
	l.$length_parts = {
		__proto__: null,
		element,
		name,
		usual,
		fixed,
		written: undefined,
		list: undefined,
		held: { __proto__: null, n: 0, unit: 1 }
	};
	return l;
};
const animated_length = (x) => ($isObject(x) && x.$base_length !== undefined ? x : illegal());
const SVGAnimatedLength = new_interface('SVGAnimatedLength', null, null, {
	get baseVal() {
		return animated_length(this).$base_length;
	},
	get animVal() {
		return animated_length(this).$shown_length;
	}
});
$members(SVGSVGElement.prototype, {
	createSVGLength() {
		svg_element(this);
		return new_length(null, '', '0', false);
	}
});

const svg_box = { __proto__: null, x: '0', y: '0', width: '0', height: '0' },
	around = { __proto__: null, x: '-10%', y: '-10%', width: '120%', height: '120%' },
	filled = { __proto__: null, x: '0%', y: '0%', width: '100%', height: '100%' };
const svg_lengths = {
	__proto__: null,
	SVGRectElement: { __proto__: null, ...svg_box, rx: '0', ry: '0' },
	SVGCircleElement: { __proto__: null, cx: '0', cy: '0', r: '0' },
	SVGEllipseElement: { __proto__: null, cx: '0', cy: '0', rx: '0', ry: '0' },
	SVGLineElement: { __proto__: null, x1: '0', y1: '0', x2: '0', y2: '0' },
	SVGSVGElement: { __proto__: null, ...svg_box, width: '100%', height: '100%' },
	SVGForeignObjectElement: svg_box,
	SVGImageElement: svg_box,
	SVGUseElement: svg_box,
	SVGPatternElement: svg_box,
	SVGMaskElement: around,
	SVGFilterElement: around,
	SVGLinearGradientElement: { __proto__: null, x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
	SVGRadialGradientElement: { __proto__: null, cx: '50%', cy: '50%', r: '50%', fx: '50%', fy: '50%', fr: '0%' },
	SVGMarkerElement: { __proto__: null, refX: '0', refY: '0', markerWidth: '3', markerHeight: '3' },
	SVGTextContentElement: { __proto__: null, textLength: '0' },
	SVGTextPathElement: { __proto__: null, startOffset: '0' }
};
for (const name of [
	'Blend',
	'ColorMatrix',
	'ComponentTransfer',
	'Composite',
	'ConvolveMatrix',
	'DiffuseLighting',
	'DisplacementMap',
	'DropShadow',
	'Flood',
	'GaussianBlur',
	'Image',
	'Merge',
	'Morphology',
	'Offset',
	'SpecularLighting',
	'Tile',
	'Turbulence'
])
	svg_lengths[`SVGFE${name}Element`] = filled;
for (const name of $ownNames(svg_lengths))
	for (const attribute of $ownNames(svg_lengths[name])) {
		const usual = svg_lengths[name][attribute];
		add_accessor(interfaces[name].prototype, attribute, function () {
			const e = svg_element(this);
			return kept(e, attribute, () => {
				const a = $make(SVGAnimatedLength.prototype, 'Plain');
				a.$base_length = new_length(e, attribute, usual, false);
				a.$shown_length = new_length(e, attribute, usual, true);
				return a;
			});
		});
	}

// Lists of lengths and numbers. A change to a list or to something in it writes the attribute again.

const listed_length = (l, list) => {
	l.$length_parts.list = list;
	return l;
};
const SVGNumber = new_interface('SVGNumber', null, null, {
	get value() {
		return svg_number(this).$number;
	},
	set value(x) {
		const t = svg_number(this);
		x = float_of(float_given(x));
		if (t.$list?.$svg_list.fixed) dom_error('NoModificationAllowedError', 'This object is read-only.');
		t.$number = x;
		if (t.$list != null) write_svg_list(t.$list);
	}
});
const svg_number = (x) => ($isObject(x) && x.$number !== undefined ? x : illegal());
const new_number = (n, list) => {
	const t = $make(SVGNumber.prototype, 'Plain');
	t.$number = n;
	t.$list = list;
	return t;
};
const svg_lists = {
	__proto__: null,
	SVGLengthList: {
		__proto__: null,
		read: (s, list) => {
			const l = read_length(s);
			if (l === undefined) return undefined;
			const t = new_length(null, '', '0', list.$svg_list.fixed);
			t.$length_parts.held = l;
			return listed_length(t, list);
		},
		write: (t) => t.valueAsString,
		given: (x) => {
			svg_length(x);
			return x;
		},
		list_of: (t) => t.$length_parts.list,
		put: (t, list) => {
			t.$length_parts.list = list;
		},
		copy: (t) => {
			const c = new_length(null, '', '0', false);
			c.$length_parts.held = svg_length_now(t);
			return c;
		}
	},
	SVGNumberList: {
		__proto__: null,
		read: (s, list) => {
			const n = css_number(s);
			return n === undefined ? undefined : new_number(float_of(n), list);
		},
		write: (t) => short_float(t.$number),
		given: (x) => svg_number(x),
		list_of: (t) => t.$list,
		put: (t, list) => {
			t.$list = list;
		},
		copy: (t) => new_number(t.$number, undefined)
	}
};
/** What is in the list now. It is read again when something else changed the attribute. */
function svg_items(t) {
	const own = t.$svg_list ?? t.list,
		now = get_attribute(own.element, own.name) ?? '';
	if (now === own.text) return own.items;
	own.text = now;
	const parts = svg_parts(own.interface === 'SVGNumberList' ? strip(now) : now),
		items = [];
	for (let i = 0; i < own.items.length; i++) own.kind.put(own.items[i], undefined);
	for (let i = 0; i < parts.length; i++) {
		const x = own.kind.read(parts[i], own.self);
		if (x === undefined) {
			$setLength(items, 0);
			break;
		}
		$push(items, x);
	}
	own.items = items;
	return items;
}
/** The parts between commas and spaces. An empty part, also one before a space at the start, ends the list. */
function svg_parts(s) {
	const out = [],
		space = (c) => c === 32 || (c >= 9 && c <= 13 && c !== 11);
	for (let i = 0; i < s.length;) {
		const start = i;
		while (i < s.length && $charCode(s, i) !== 44 && !space($charCode(s, i))) i++;
		if (i === start) break;
		$push(out, $sub(s, start, i));
		while (i < s.length && space($charCode(s, i))) i++;
		if ($charCode(s, i) === 44) i++;
		while (i < s.length && space($charCode(s, i))) i++;
	}
	return out;
}
function write_svg_list(t) {
	const own = t.$svg_list,
		out = [];
	for (let i = 0; i < own.items.length; i++) $push(out, own.kind.write(own.items[i]));
	if (out.length === 0) {
		own.text = '';
		remove_attribute(own.element, own.name);
		return;
	}
	own.text = joined(out, ' ');
	put_attribute(own.element, own.name, own.text);
}
const svg_list = (x, name) => {
	if (!$isObject(x) || x.$svg_list === undefined || x.$svg_list.interface !== name) illegal();
	return x;
};
const changing = (t) => {
	if (t.$svg_list.fixed) dom_error('NoModificationAllowedError', 'This object is read-only.');
	return svg_items(t);
};
/** Something that is in a list already is copied before it goes into one. */
const into_list = (t, x) => {
	const { kind } = t.$svg_list;
	x = kind.given(x);
	if (kind.list_of(x) != null || x.$length_parts?.element != null) x = kind.copy(x);
	kind.put(x, t);
	return x;
};
const index_in = (items, i) => {
	if (i >= items.length)
		dom_error('IndexSizeError', `The index provided (${i}) is greater than the maximum bound (${items.length}).`);
	return i;
};
const list_members = (name) => ({
	get length() {
		return svg_items(svg_list(this, name)).length;
	},
	get numberOfItems() {
		return svg_items(svg_list(this, name)).length;
	},
	clear() {
		const t = svg_list(this, name),
			items = changing(t);
		for (let i = 0; i < items.length; i++) t.$svg_list.kind.put(items[i], undefined);
		$setLength(items, 0);
		write_svg_list(t);
	},
	initialize(x) {
		const t = svg_list(this, name),
			items = changing(t);
		x = into_list(t, x);
		for (let i = 0; i < items.length; i++) t.$svg_list.kind.put(items[i], undefined);
		$setLength(items, 0);
		$push(items, x);
		write_svg_list(t);
		return x;
	},
	getItem(i) {
		const items = svg_items(svg_list(this, name));
		return items[index_in(items, ulong(i))];
	},
	insertItemBefore(x, i) {
		const t = svg_list(this, name),
			items = changing(t);
		x = into_list(t, x);
		i = ulong(i);
		if (i > items.length) i = items.length;
		$push(items, x);
		for (let j = items.length - 1; j > i; j--) items[j] = items[j - 1];
		items[i] = x;
		write_svg_list(t);
		return x;
	},
	replaceItem(x, i) {
		const t = svg_list(this, name),
			items = changing(t);
		i = index_in(items, ulong(i));
		x = into_list(t, x);
		t.$svg_list.kind.put(items[i], undefined);
		items[i] = x;
		write_svg_list(t);
		return x;
	},
	removeItem(i) {
		const t = svg_list(this, name),
			items = changing(t);
		i = index_in(items, ulong(i));
		const x = items[i];
		take_out(items, i);
		t.$svg_list.kind.put(x, undefined);
		write_svg_list(t);
		return x;
	},
	appendItem(x) {
		const t = svg_list(this, name),
			items = changing(t);
		x = into_list(t, x);
		$push(items, x);
		write_svg_list(t);
		return x;
	}
});
const animated_list = (x) => ($isObject(x) && x.$base_list !== undefined ? x : illegal());
for (const [name, whole] of [
	['SVGLengthList', 'SVGAnimatedLengthList'],
	['SVGNumberList', 'SVGAnimatedNumberList']
]) {
	list_iteration(new_interface(name, null, null, list_members(name)));
	new_interface(whole, null, null, {
		get baseVal() {
			return animated_list(this).$base_list;
		},
		get animVal() {
			return animated_list(this).$shown_list;
		}
	});
}
const svg_list_kind = {
	__proto__: null,
	kind: 'svg',
	length: (t) => svg_items(t.$about).length,
	at: (t, i) => svg_items(t.$about)[i]
};
function new_svg_list(element, attribute, name, fixed) {
	const t = new_list(interfaces[name], svg_list_kind, { __proto__: null, list: undefined });
	t.$svg_list = {
		__proto__: null,
		element,
		name: attribute,
		interface: name,
		kind: svg_lists[name],
		fixed,
		text: '',
		items: [],
		self: t
	};
	t.$about.list = t.$svg_list;
	return t;
}
for (const [attribute, name, whole] of [
	['x', 'SVGLengthList', 'SVGAnimatedLengthList'],
	['y', 'SVGLengthList', 'SVGAnimatedLengthList'],
	['dx', 'SVGLengthList', 'SVGAnimatedLengthList'],
	['dy', 'SVGLengthList', 'SVGAnimatedLengthList'],
	['rotate', 'SVGNumberList', 'SVGAnimatedNumberList']
])
	add_accessor(SVGTextPositioningElement.prototype, attribute, function () {
		const e = svg_element(this);
		return kept(e, attribute, () => {
			const a = $make(interfaces[whole].prototype, 'Plain');
			a.$base_list = new_svg_list(e, attribute, name, false);
			a.$shown_list = new_svg_list(e, attribute, name, true);
			return a;
		});
	});
$members(SVGSVGElement.prototype, {
	createSVGNumber() {
		svg_element(this);
		return new_number(0, undefined);
	}
});
