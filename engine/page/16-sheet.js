// The browser's own style sheet, and what old attributes say about style. Each row has the names of elements, and what they
// get. The values are what the pinned Chrome says, and gates/same/pages/sheet.html compares all of them with it.

const sheet_rows = [
	'html address article aside blockquote body center dd details dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 header hgroup hr legend listing main menu nav ol optgroup option p plaintext pre search section summary ul xmp|display:block',
	'area base basefont datalist head link meta noembed noframes param rp script style template title|display:none',
	'li|display:list-item;text-align:match-parent',
	'table|display:table;box-sizing:border-box;text-indent:0px;border-spacing:2px;border-collapse:separate',
	'thead tbody tfoot tr|border-color:inherit',
	'caption|display:table-caption;text-align:-webkit-center',
	'colgroup|display:table-column-group',
	'col|display:table-column',
	'thead|display:table-header-group',
	'tbody|display:table-row-group',
	'tfoot|display:table-footer-group',
	'tr|display:table-row',
	'td th|display:table-cell',
	'button input meter progress select textarea|display:inline-block',
	'meter progress button select|box-sizing:border-box',
	'marquee|display:inline-block;overflow-x:hidden;overflow-y:hidden;white-space:nowrap;text-align:start',
	'ruby|display:ruby',
	'ruby rt|text-indent:0px',
	'slot|display:contents',
	'body|margin-top:8px;margin-right:8px;margin-bottom:8px;margin-left:8px',
	'blockquote figure|margin-top:1em;margin-right:40px;margin-bottom:1em;margin-left:40px',
	'dir dl menu ol p ul listing plaintext pre xmp|margin-top:1em;margin-bottom:1em',
	'dir menu ol ul|padding-left:40px',
	'dir menu ul|list-style-type:disc',
	'ol|list-style-type:decimal',
	'dd|margin-left:40px',
	'h1|font-size:2em;margin-top:0.67em;margin-bottom:0.67em',
	'h2|font-size:1.5em;margin-top:0.83em;margin-bottom:0.83em',
	'h3|font-size:1.17em;margin-top:1em;margin-bottom:1em',
	'h4|margin-top:1.33em;margin-bottom:1.33em',
	'h5|font-size:0.83em;margin-top:1.67em;margin-bottom:1.67em',
	'h6|font-size:0.67em;margin-top:2.33em;margin-bottom:2.33em',
	'h1 h2 h3 h4 h5 h6 th|font-weight:700',
	'b strong optgroup|font-weight:bolder',
	'address cite dfn em i var|font-style:italic',
	'big|font-size:larger',
	'small sub sup|font-size:smaller',
	'code kbd samp tt listing plaintext pre xmp|font-family:monospace',
	'listing plaintext pre xmp|white-space:pre',
	'nobr|white-space:nowrap',
	'mark|background-color:rgb(255, 255, 0);color:rgb(0, 0, 0)',
	'label|cursor:default',
	'hr|color:rgb(128, 128, 128);margin-top:0.5em;margin-bottom:0.5em;overflow-x:hidden;overflow-y:hidden',
	'hr iframe|border-style:inset',
	'hr|border-width:1px',
	'iframe|border-width:2px',
	'canvas embed iframe img object video|overflow-x:clip;overflow-y:clip',
	'canvas embed iframe img object select video #image|overflow-clip-margin:content-box',
	'video|object-fit:contain',
	'legend|padding-left:2px;padding-right:2px',
	'fieldset|margin-left:2px;margin-right:2px;padding-top:0.35em;padding-right:0.75em;padding-bottom:0.625em;padding-left:0.75em;border-style:groove;border-width:2px;border-color:buttonface',
	'td th|padding-top:1px;padding-right:1px;padding-bottom:1px;padding-left:1px',
	'option|font-weight:400;padding-right:2px;padding-bottom:1px;padding-left:2px;white-space:nowrap',
	'button input select textarea|color:fieldtext;cursor:default;font-family:Arial;font-size:13.3333px;font-style:normal;font-weight:400;letter-spacing:normal;word-spacing:0px;text-indent:0px;text-transform:none;text-align:start;line-height:normal;text-shadow:none;text-rendering:auto',
	'select|background-color:buttonface;color:buttontext;border-style:solid;border-width:1px;border-color:-edge;overflow-x:clip;overflow-y:clip;white-space:pre;user-select:auto',
	'textarea|background-color:field;border-style:solid;border-width:1px;border-color:-edge;overflow-x:auto;overflow-y:auto;padding-top:2px;padding-right:2px;padding-bottom:2px;padding-left:2px;white-space:pre-wrap;cursor:text;font-family:monospace',
	'input|overflow-x:clip;overflow-y:clip',
	'dialog #popover|width:fit-content;height:fit-content;background-color:canvas;color:canvastext;border-style:solid;border-width:3px;margin-top:auto;margin-right:auto;margin-bottom:auto;margin-left:auto',
	'dialog|left:0px;right:0px;padding-top:1em;padding-right:1em;padding-bottom:1em;padding-left:1em;position:absolute',
	'#modal|top:0px;bottom:0px;visibility:visible;position:fixed;overflow-x:auto;overflow-y:auto',
	'#popover|top:0px;right:0px;bottom:0px;left:0px;padding-top:0.25em;padding-right:0.25em;padding-bottom:0.25em;padding-left:0.25em;overflow-x:auto;overflow-y:auto;position:fixed',
	'#button button|background-color:buttonface;color:buttontext;border-style:outset;border-width:2px;padding-top:1px;padding-right:6px;padding-bottom:1px;padding-left:6px;text-align:center',
	'#button|box-sizing:border-box;user-select:none;white-space:pre',
	'#field #date|background-color:field;border-style:inset;border-width:2px;border-color:-edge',
	'#field #color|padding-top:1px;padding-right:2px;padding-bottom:1px;padding-left:2px',
	'#field|cursor:text',
	'#date|padding-left:1px;direction:ltr;font-family:monospace',
	'#color|background-color:buttonface;color:buttontext;border-style:solid;border-width:1px;border-color:currentcolor;box-sizing:border-box',
	'#checkbox|margin-top:3px;margin-right:3px;margin-bottom:3px;margin-left:4px',
	'#radio|border-top-left-radius:50%;border-top-right-radius:50%;border-bottom-left-radius:50%;border-bottom-right-radius:50%;margin-top:3px;margin-right:3px;margin-bottom:0px;margin-left:5px',
	'#checkbox #radio #search|box-sizing:border-box',
	'#checkbox #radio #range|overflow-x:visible;overflow-y:visible',
	'#range|background-color:rgb(255, 255, 255);color:rgb(157, 150, 142);margin-top:2px;margin-right:2px;margin-bottom:2px;margin-left:2px',
	'#file|white-space:pre;color:inherit',
	'#image|cursor:pointer',
	'#listbox|overflow-clip-margin:0px;border-top-left-radius:2px;border-top-right-radius:2px;border-bottom-left-radius:2px;border-bottom-right-radius:2px;background-color:field;overflow-x:hidden;overflow-y:scroll;white-space:nowrap',
	'#disabled|cursor:default;color:-off',
	'#disabled_box|background-color:-off-box;border-color:rgba(118, 118, 118, 0.3)',
	'#disabled_button|color:rgba(16, 16, 16, 0.3)',
	'#disabled_select|color:rgb(128, 128, 128);opacity:0.7;border-color:rgba(118, 118, 118, 0.3)',
	'#disabled_option|color:rgb(128, 128, 128)',
	'#drawn|border-style:solid;border-width:1px;border-color:currentcolor;text-align:start;text-indent:0px;text-transform:none;user-select:none',
	'#drawn_line|display:inline-flex;box-sizing:border-box;column-gap:0.5em;row-gap:0.5em;padding-top:0.25em;padding-right:0.5em;padding-bottom:0.25em;padding-left:0.5em;border-top-left-radius:0.5em;border-top-right-radius:0.5em;border-bottom-left-radius:0.5em;border-bottom-right-radius:0.5em',
	'#drawn_box|display:inline-block;overflow-x:auto;overflow-y:auto;field-sizing:content',
	'#drawn_option|display:flex;align-items:center;column-gap:0.5em;row-gap:0.5em;padding-right:0.5em;padding-left:0.5em;font-weight:400;white-space:nowrap',
	'#drawn_off|color:color-mix(in oklab, currentcolor 50%, transparent)',
	'#picker|background-color:canvas;color:canvastext;border-style:solid;border-width:1px;box-sizing:border-box;position:fixed;overflow-x:auto;overflow-y:auto;white-space:normal;unicode-bidi:isolate;max-height:stretch;position-area:self-end span-self-end;position-try-fallbacks:self-start span-self-end, self-end span-self-start, self-start span-self-start;position-try-order:most-block-size',
	'#picker_plain|color:inherit;border-top-left-radius:2px;border-top-right-radius:2px;border-bottom-left-radius:2px;border-bottom-right-radius:2px'
];
const sheet_edges = ['top', 'right', 'bottom', 'left'];
/** What the rows say, by element and property. */
const browser_sheet = { __proto__: null };
for (let i = 0; i < sheet_rows.length; i++) {
	const bar = $indexOf(sheet_rows[i], '|', 0),
		names = split($sub(sheet_rows[i], 0, bar), ' '),
		all = split($sub(sheet_rows[i], bar + 1, sheet_rows[i].length), ';');
	for (let j = 0; j < names.length; j++) {
		const to = (browser_sheet[names[j]] ??= { __proto__: null });
		for (let k = 0; k < all.length; k++) {
			const at = $indexOf(all[k], ':', 0),
				name = $sub(all[k], 0, at),
				value = $sub(all[k], at + 1, all[k].length);
			if (name === 'border-style' || name === 'border-width' || name === 'border-color')
				for (let n = 0; n < 4; n++) to[`border-${sheet_edges[n]}-${$sub(name, 7, name.length)}`] = value;
			else to[name] = value;
		}
	}
}

/** The kinds of fields that are drawn in another way than text. */
const drawn_fields = {
	__proto__: null,
	button: '#button',
	submit: '#button',
	reset: '#button',
	checkbox: '#checkbox',
	radio: '#radio',
	range: '#range',
	color: '#color',
	file: '#file',
	image: '#image',
	search: '#field',
	hidden: '',
	date: '#date',
	time: '#date',
	month: '#date',
	week: '#date',
	'datetime-local': '#date'
};
/** What the first of these parts of the sheet that has the property says about it. */
function of_sheet(name, a, b, c = '', d = '', f = '') {
	return (
		browser_sheet[a]?.[name] ??
		browser_sheet[b]?.[name] ??
		browser_sheet[c]?.[name] ??
		browser_sheet[d]?.[name] ??
		browser_sheet[f]?.[name]
	);
}
const flat_lists = set_of('dir dl menu ol ul'),
	plain_lists = set_of('dir menu ul'),
	from_start = set_of('dir menu ol ul dd input'),
	image_like = set_of('img iframe object embed video marquee'),
	spaced = set_of('img object embed marquee input'),
	around_forms = set_of('table thead tbody tfoot tr');
/** How many lists are around an element. */
function lists_around(e, kinds) {
	let n = 0;
	for (let x = parent_element(e); x !== null; x = parent_element(x)) if (x.$ns === HTML && kinds[x.$local] === true) n++;
	return n;
}

/** Whether an element does without the rules that pages from before the standards rely on. */
const is_strict = (e) => page.old !== undefined || e.$document.$mode_name !== 'BackCompat';
/** What the browser's sheet says and no sheet of a page can change. */
function must_be(e, name) {
	if (e.$ns !== HTML) return undefined;
	const { $local: tag } = e;
	if (name === 'display') {
		if (tag === 'input') return input_type(e) === 'hidden' ? 'none' : undefined;
		if (tag === 'audio') return has_attribute(e, 'controls') ? undefined : 'none';
		if (tag !== 'form' || e.$document.$html !== true) return undefined;
		const p = parent_element(e);
		return p !== null && p.$ns === HTML && around_forms[p.$local] === true ? 'none' : undefined;
	}
	if (name === 'overflow-x' || name === 'overflow-y' || name === 'overflow-clip-margin') {
		if (tag === 'input') {
			const drawn = drawn_fields[input_type(e)];
			if (drawn === '#checkbox' || drawn === '#radio' || drawn === '#range') return undefined;
			return name !== 'overflow-clip-margin' ? 'clip' : drawn === '#image' ? 'content-box' : '0px';
		}
		if (tag === 'iframe' || tag === 'object' || tag === 'embed' || (tag === 'select' && !is_list_box(e)))
			return name === 'overflow-clip-margin' ? 'content-box' : 'clip';
	}
	return undefined;
}
const clipped_parts = set_of('image foreignObject symbol marker pattern');
/** What the browser's sheets say about an element of SVG or MathML. */
function foreign_style(e, name) {
	const { $local: tag } = e;
	if (e.$ns === SVG) {
		if (name === 'cursor') return is_link(e) ? 'pointer' : undefined;
		if (name === 'overflow-x' || name === 'overflow-y')
			return clipped_parts[tag] === true || (tag === 'svg' && e !== root_element(e.$document)) ? 'hidden' : undefined;
		if (name === 'overflow-clip-margin') return tag === 'svg' ? 'content-box' : undefined;
		if (name === 'display') return tag === 'text' || tag === 'foreignObject' ? 'block' : undefined;
		return name === 'white-space' && tag === 'text' ? 'nowrap' : undefined;
	}
	if (e.$ns !== MATHML || name !== 'display') return undefined;
	switch (tag) {
		case 'math':
			return ascii_lower(get_attribute(e, 'display') ?? '') === 'block' ? 'block math' : 'math';
		case 'mtable':
			return 'table';
		case 'mtr':
		case 'mtd': {
			// What is laid out as a formula makes blocks of what is in it.
			const p = parent_shown(e);
			if (p !== null && p.$ns === MATHML && p.$local !== 'mtable' && p.$local !== 'mtr' && p.$local !== 'mtd') return 'block';
			return tag === 'mtr' ? 'table-row' : 'table-cell';
		}
	}
	return 'block math';
}
/** What `rules` or `frame` of a table says, if it is a word that is known. */
const table_word = (t, name, known) => {
	const v = ascii_lower(get_attribute(t, name) ?? '');
	return page.old === undefined && known[v] !== undefined ? v : undefined;
};
const line_rules = set_of('none groups rows cols all'),
	// The sides that are drawn: over, right, under and left.
	known_frames = {
		__proto__: null,
		void: '....',
		above: 'x...',
		below: '..x.',
		hsides: 'x.x.',
		lhs: '...x',
		rhs: '.x..',
		vsides: '.x.x',
		box: 'xxxx',
		border: 'xxxx'
	};
/** What old attributes of a table say about the lines around it and around its parts. */
function table_line(e, name) {
	const { $local: tag } = e,
		t = tag === 'table' ? e : element_around(e, 'table');
	if (t === null) return undefined;
	const n = table_border(t),
		cell = tag === 'td' || tag === 'th',
		color = ends_with(name, '-color'),
		width = ends_with(name, '-width'),
		given = page.old === undefined ? old_color(t, 'bordercolor') : undefined,
		rules = table_word(t, 'rules', line_rules);
	if (tag === 'table') {
		if (color) return given;
		const frame = table_word(t, 'frame', known_frames);
		if (width) return has_attribute(t, 'border') ? `${n}px` : frame === undefined ? undefined : '1px';
		if (frame !== undefined)
			for (let i = 0; i < 4; i++)
				if (starts_with(name, `border-${sheet_edges[i]}-`))
					return $char($charCode(known_frames[frame], i)) === 'x' ? 'solid' : 'hidden';
		return n > 0 ? 'outset' : rules === undefined ? undefined : 'hidden';
	}
	const level = starts_with(name, 'border-left-') || starts_with(name, 'border-right-');
	let style;
	if (rules !== undefined) {
		if (cell ? rules === 'all' || rules === (level ? 'cols' : 'rows') : rules === 'groups' && level === (tag === 'colgroup'))
			style = 'solid';
	} else if (cell && n > 0) style = 'inset';
	if (color)
		return cell && page.old === undefined && (rules === undefined ? n > 0 : rules !== 'none' && rules !== 'groups')
			? 'inherit'
			: undefined;
	return style === undefined ? undefined : width ? '1px' : style;
}
const has_lines = set_of('table td th thead tbody tfoot colgroup'),
	plain_text = {
		__proto__: null,
		'white-space': 'normal',
		'line-height': 'normal',
		'font-weight': '400',
		'font-size': 'medium',
		'font-style': 'normal',
		'font-variant': 'normal',
		'text-align': 'start'
	};
/** What the browser's sheet says about elements of pages from before the standards. */
function quirky_value(e, name) {
	const { $local: tag } = e;
	if (tag === 'table') {
		const body = name === 'color' ? body_of(e.$document) : null;
		return body === null ? plain_text[name] : current(body, name);
	}
	if (tag === 'li') {
		if (name !== 'list-style-position') return undefined;
		return lists_around(e, flat_lists) - lists_around(e, set_of('dl')) === 0 ? 'inside' : 'outside';
	}
	if (tag === 'form') return starts_with(name, 'margin-') && physical_name(e, 'margin-block-end') === name ? '1em' : undefined;
	if (tag === 'input') return name === 'box-sizing' && input_type(e) !== 'image' ? 'border-box' : undefined;
	if (tag === 'textarea') return name === 'box-sizing' ? 'border-box' : undefined;
	if (tag !== 'img' || (name !== 'margin-left' && name !== 'margin-right')) return undefined;
	const v = ascii_lower(get_attribute(e, 'align') ?? '');
	return (v === 'left' && name === 'margin-right') || (v === 'right' && name === 'margin-left') ? '3px' : undefined;
}

/** What the browser's sheet says about a property of an element. */
function sheet_value(e, name) {
	const { $local: tag } = e;
	if (!is_strict(e)) {
		const v = quirky_value(e, name);
		if (v !== undefined) return v;
	}
	if (name === 'display') {
		if (has_attribute(e, 'hidden') && ascii_lower(get_attribute(e, 'hidden')) !== 'until-found' && tag !== 'embed') return 'none';
		if (
			(tag === 'dialog' && !has_attribute(e, 'open')) ||
			(tag === 'input' && input_type(e) === 'hidden') ||
			(tag === 'audio' && !has_attribute(e, 'controls'))
		)
			return 'none';
		if (popover_kind(e) !== null && e.$popover_open !== true && !(tag === 'dialog' && has_attribute(e, 'open'))) return 'none';
	}
	if (tag === 'summary' && page.old === undefined && activated.summary(e)) {
		if (name === 'display') return 'list-item';
		if (name === 'list-style-position') return 'inside';
		if (name === 'list-style-type') return has_attribute(parent_element(e), 'open') ? 'disclosure-open' : 'disclosure-closed';
	}
	if (name === 'direction') {
		if (has_attribute(e, 'dir') && own_direction[ascii_lower(get_attribute(e, 'dir'))] === true) return direction_of(e);
		if (tag === 'bdi') return direction_of(e);
		if (tag === 'input' && input_type(e) === 'tel') return 'ltr';
	}
	if (name === 'user-select' && ascii_lower(get_attribute(e, 'draggable') ?? '') === 'true') return 'none';
	if (name === 'user-select' && tag === 'button' && page.old === undefined && has_attribute(e, 'interestfor')) return 'none';
	if (tag === 'fieldset' && (name === 'min-width' || name === 'min-height') && physical_name(e, 'min-inline-size') === name)
		return 'min-content';
	if (name === 'cursor' && is_link(e)) return 'pointer';
	if (name === 'color' && tag === 'a' && is_link(e)) {
		if (page.old !== undefined) return 'rgb(0, 0, 238)';
		$seen(MOUSE);
		const active = is_on_way(page.pressed, e),
			body = body_of(e.$document);
		return (body === null ? undefined : old_color(body, active ? 'alink' : 'link')) ?? (active ? 'activetext' : 'linktext');
	}
	if ((name === 'margin-top' || name === 'margin-bottom') && flat_lists[tag] === true && lists_around(e, flat_lists) > 0)
		return '0px';
	if (name === 'list-style-type' && plain_lists[tag] === true) {
		const n = lists_around(e, flat_lists) - lists_around(e, set_of('dl'));
		return n === 0 ? 'disc' : n === 1 ? 'circle' : 'square';
	}
	// Lists and the like leave room on the side where text begins.
	if (from_start[tag] === true && (starts_with(name, 'padding-') || starts_with(name, 'margin-'))) {
		const to = ends_with(name, '-left') ? '-right' : ends_with(name, '-right') ? '-left' : '';
		if (
			to !== '' &&
			(tag === 'input'
				? drawn_fields[input_type(e)] === '#date' && computed(flat_parent(e) ?? e, 'direction') === 'rtl'
				: computed(e, 'direction') === 'rtl')
		)
			name = $sub(name, 0, $indexOf(name, '-', 0)) + to;
	}
	// A cell of a heading is only in the middle if nothing around it says where text goes.
	if (name === 'text-align' && tag === 'th') {
		const p = flat_parent(e);
		return p === null || current(p, name) === 'start' ? 'center' : undefined;
	}
	if (popover_kind(e) !== null) {
		const v = of_sheet(name, '#popover', '');
		if (v !== undefined) return v;
	}
	// What is in a list that opens is in a box of its own there, but the button shows the text as the select does.
	if (
		name === 'white-space' &&
		is_html(e.$parent, 'select') &&
		tag !== 'option' &&
		page.old === undefined &&
		pops_up(e.$parent)
	) {
		if (!has_attribute(e.$parent, 'multiple')) return is_select_button(e) && is_page_drawn(e.$parent) ? undefined : 'normal';
		return tag === 'button' ? 'pre' : 'normal';
	}
	if (has_drawn_style[tag] === true && page.old === undefined) {
		const v = drawn_value(e, name);
		if (v !== undefined) return v;
	}
	switch (tag) {
		case 'dialog':
			return of_sheet(name, e.$modal === true ? '#modal' : '', 'dialog');
		case 'input': {
			const t = input_type(e),
				drawn = drawn_fields[t] ?? '#field';
			if (!is_disabled(e)) return of_sheet(name, t === 'search' ? '#search' : '', drawn, 'input');
			if (drawn === '#button') return of_sheet(name, '#disabled_button', '#disabled_box', '#disabled', drawn, 'input');
			return of_sheet(
				name,
				drawn === '#field' || drawn === '#date' ? '#disabled_box' : '',
				'#disabled',
				t === 'search' ? '#search' : '',
				drawn,
				'input'
			);
		}
		case 'button':
			return is_disabled(e)
				? of_sheet(name, '#disabled_button', '#disabled_box', '#disabled', 'button')
				: of_sheet(name, 'button', '');
		case 'textarea':
			return is_disabled(e) ? of_sheet(name, '#disabled_box', '#disabled', 'textarea') : of_sheet(name, 'textarea', '');
		case 'select':
			return of_sheet(name, is_disabled(e) ? '#disabled_select' : '', !pops_up(e) ? '#listbox' : '', 'select');
		case 'option':
		case 'optgroup':
			return of_sheet(name, is_disabled(e) ? '#disabled_option' : '', tag);
	}
	return browser_sheet[tag]?.[name];
}

/** A color of an old attribute. Almost anything is one. */
function old_color(e, name) {
	let s = get_attribute(e, name);
	if (s === null || s === '') return undefined;
	s = ascii_lower(strip(s));
	if (s === 'transparent') return undefined;
	const known = parse_color(s);
	if ($isObject(known) && (known.name !== undefined || ($charCode(s, 0) === 35 && s.length === 4))) return color_text(known);
	let out = '';
	for (let i = $charCode(s, 0) === 35 ? 1 : 0; i < s.length && out.length < 128; i++) {
		const c = $charCode(s, i);
		out += c >= 0xd800 && c < 0xe000 ? '0' : hex_digit(c) >= 0 ? $sub(s, i, i + 1) : '0';
	}
	while (out.length === 0 || out.length % 3 !== 0) out += '0';
	const size = out.length / 3,
		n = [];
	let from = size > 8 ? size - 8 : 0;
	while (
		size - from > 2 &&
		$charCode(out, from) === 48 &&
		$charCode(out, size + from) === 48 &&
		$charCode(out, size * 2 + from) === 48
	)
		from++;
	for (let i = 0; i < 3; i++) {
		let v = 0;
		for (let j = from; j < size && j < from + 2; j++) v = v * 16 + hex_digit($charCode(out, i * size + j));
		$push(n, v);
	}
	return `rgb(${n[0]}, ${n[1]}, ${n[2]})`;
}
/** A length of an old attribute in pixels, or undefined. */
function pixels_given(e, name) {
	const s = get_attribute(e, name);
	if (s === null) return undefined;
	const t = strip(s);
	let i = 0;
	while (i < t.length && is_digit_code($charCode(t, i))) i++;
	return i === 0 || $indexOf(t, '%', 0) >= 0 ? undefined : `${+$sub(t, 0, i)}px`;
}
/** A width or height as an attribute gives it: a number with or without a part after a dot, and `%` or anything else after that. */
function dimension_given(e, name) {
	const t = strip(get_attribute(e, name) ?? '');
	let i = $charCode(t, 0) === 43 ? 1 : 0;
	const from = i;
	while (i < t.length && is_digit_code($charCode(t, i))) i++;
	if (i === from) return undefined;
	if ($charCode(t, i) === 46) {
		i++;
		while (i < t.length && is_digit_code($charCode(t, i))) i++;
	}
	return `${$toNumber($sub(t, from, i))}${$charCode(t, i) === 37 ? '%' : 'px'}`;
}
/** A part of the room around an element that an old attribute gives. */
const share_given = (e, name) => {
	const s = get_attribute(e, name);
	if (s === null || page.old !== undefined || $indexOf(s, '%', 0) < 0) return undefined;
	const n = parse_integer(s);
	return n === undefined || n < 0 ? undefined : `${n}%`;
};
const old_aligns = {
		__proto__: null,
		center: '-webkit-center',
		middle: '-webkit-center',
		left: '-webkit-left',
		right: '-webkit-right',
		justify: 'justify'
	},
	heading_aligns = { __proto__: null, center: 'center', left: 'left', right: 'right', justify: 'justify' },
	aligned = set_of('div p td th tr thead tbody tfoot col colgroup'),
	with_background = set_of('body table thead tbody tfoot tr td th marquee'),
	with_picture = set_of('body table thead tbody tfoot tr td th col colgroup'),
	old_sizes = ['', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large', 'xxx-large'],
	old_markers = { __proto__: null, 1: 'decimal', a: 'lower-alpha', A: 'upper-alpha', i: 'lower-roman', I: 'upper-roman' },
	old_bullets = set_of('disc circle square none');
const element_around = (e, name) => {
	for (let x = parent_element(e); x !== null; x = parent_element(x)) if (is_html(x, name)) return x;
	return null;
};
/** How thick an old attribute makes the lines around a table. */
const table_border = (t) => {
	if (!has_attribute(t, 'border')) return 0;
	const n = pixels_given(t, 'border');
	return n === undefined ? 1 : dimension(n).n;
};
/** The names of the lines around a box. Others that begin in the same way, such as the radius, are not among them. */
const border_line_names = { __proto__: null };
for (let i = 0; i < 4; i++) {
	border_line_names[`border-${sheet_edges[i]}-width`] = true;
	border_line_names[`border-${sheet_edges[i]}-style`] = true;
	border_line_names[`border-${sheet_edges[i]}-color`] = true;
}
/** What old attributes of an element say about a property. */
function attribute_style(e, name) {
	const { $local: tag } = e,
		side = $charCode(name, name.length - 1);
	if (name === 'background-color') {
		if (with_background[tag] === true) return old_color(e, 'bgcolor');
		return tag === 'hr' ? (old_color(e, 'color') ?? (has_attribute(e, 'noshade') ? 'rgb(128, 128, 128)' : undefined)) : undefined;
	}
	if (name === 'width' || name === 'height')
		return image_like[tag] === true || (tag === 'input' && input_type(e) === 'image') ? dimension_given(e, name) : undefined;
	if (name === 'color') return tag === 'body' ? old_color(e, 'text') : tag === 'font' ? old_color(e, 'color') : undefined;
	if (name === 'font-size' && tag === 'font' && has_attribute(e, 'size')) {
		const s = strip(get_attribute(e, 'size')),
			sign = $charCode(s, 0),
			from = sign === 43 || sign === 45 ? 1 : 0;
		let i = from;
		while (i < s.length && is_digit_code($charCode(s, i))) i++;
		if (i === from) return undefined;
		const n = +$sub(s, from, i);
		return old_sizes[$min($max(sign === 43 ? 3 + n : sign === 45 ? 3 - n : n, 1), 7)];
	}
	if (name === 'text-align') {
		const v = ascii_lower(get_attribute(e, 'align') ?? '');
		return tag === 'center'
			? '-webkit-center'
			: heading[tag] === true
				? heading_aligns[v]
				: aligned[tag] === true
					? old_aligns[v]
					: undefined;
	}
	if (name === 'white-space')
		return (tag === 'td' || tag === 'th') && has_attribute(e, 'nowrap')
			? 'nowrap'
			: tag === 'textarea' && ascii_lower(get_attribute(e, 'wrap') ?? '') === 'off'
				? 'pre'
				: undefined;
	if (name === 'list-style-type' && (tag === 'ol' || tag === 'ul' || tag === 'li')) {
		const v = get_attribute(e, 'type');
		if (v === null) return undefined;
		return (
			(tag === 'ul' ? undefined : old_markers[v]) ??
			(tag !== 'ol' && old_bullets[ascii_lower(v)] === true ? ascii_lower(v) : undefined)
		);
	}
	if (name === 'clear' && tag === 'br') {
		const v = ascii_lower(get_attribute(e, 'clear') ?? '');
		return v === 'all' || v === 'both' ? 'both' : v === 'left' || v === 'right' ? v : undefined;
	}
	if (name === 'background-image') {
		const s = page.old === undefined && with_picture[tag] === true ? strip(get_attribute(e, 'background') ?? '') : '';
		return s === '' ? undefined : `url("${absolute_url(e, s, e.$document.$encoding)}")`;
	}
	if (name === 'border-spacing') return tag === 'table' && page.old === undefined ? pixels_given(e, 'cellspacing') : undefined;
	if (name === 'border-collapse')
		return tag === 'table' && table_word(e, 'rules', line_rules) !== undefined ? 'collapse' : undefined;
	if (name === 'counter-set' && tag === 'li' && page.old === undefined) {
		const n = parse_integer(get_attribute(e, 'value') ?? '');
		return n === undefined ? undefined : `list-item ${n}`;
	}
	if (
		name === 'float' &&
		(tag === 'table' ||
			(page.old !== undefined
				? image_like[tag] === true
				: tag === 'input'
					? input_type(e) === 'image'
					: image_like[tag] === true && tag !== 'video' && tag !== 'marquee'))
	) {
		const v = ascii_lower(get_attribute(e, 'align') ?? '');
		return v === 'left' || v === 'right' ? v : undefined;
	}
	if (starts_with(name, 'margin-') && name !== 'margin-trim') {
		// Of the four sides, those that go up and down end in 'p' and 'm'.
		const level = side !== 112 && side !== 109;
		if (tag === 'body')
			return pixels_given(e, level ? 'marginwidth' : 'marginheight') ?? pixels_given(e, level ? 'leftmargin' : 'topmargin');
		if (tag === 'table' && level && ascii_lower(get_attribute(e, 'align') ?? '') === 'center') return 'auto';
		return (page.old === undefined ? spaced : image_like)[tag] === true
			? (pixels_given(e, level ? 'hspace' : 'vspace') ?? share_given(e, level ? 'hspace' : 'vspace'))
			: undefined;
	}
	if (starts_with(name, 'padding-') && (tag === 'td' || tag === 'th')) {
		const t = element_around(e, 'table');
		return t === null ? undefined : pixels_given(t, 'cellpadding');
	}
	if (border_line_names[name] === true) {
		const width = ends_with(name, '-width'),
			style = ends_with(name, '-style');
		if (tag === 'hr') {
			if (ends_with(name, '-color')) return old_color(e, 'color');
			return style && (has_attribute(e, 'color') || has_attribute(e, 'noshade')) ? 'solid' : undefined;
		}
		if (has_lines[tag] === true) return table_line(e, name);
		if (!width && !style) return undefined;
		if (tag === 'iframe')
			return width && has_attribute(e, 'frameborder') && !parse_integer(get_attribute(e, 'frameborder')) ? '0px' : undefined;
		if (tag === 'img' || (page.old === undefined && (tag === 'object' || (tag === 'input' && input_type(e) === 'image')))) {
			const n = pixels_given(e, 'border');
			return n === undefined ? undefined : width ? n : 'solid';
		}
	}
	return undefined;
}

// The size of text. The usual size of a font whose letters all have one width is smaller than that of the others.

const font_sizes = {
		__proto__: null,
		'xx-small': 9,
		'x-small': 10,
		small: 13,
		medium: 16,
		large: 18,
		'x-large': 24,
		'xx-large': 32,
		'xxx-large': 48
	},
	narrow_sizes = {
		__proto__: null,
		'xx-small': 9,
		'x-small': 10,
		small: 12,
		medium: 13,
		large: 16,
		'x-large': 20,
		'xx-large': 26,
		'xxx-large': 39
	};
const is_narrow = (e) => e !== null && ascii_lower(computed(e, 'font-family') ?? '') === 'monospace';
/** The word that the size of an element's text comes from, 'fixed' for one in pixels, or 'relative' for a part of a word's size. */
function size_origin(e) {
	let origin = 'medium';
	const own = (x) => {
		const v = cascaded(x, 'font-size') ?? browser_style(x, 'font-size');
		return v === 'revert' || v === 'revert-layer' ? browser_style(x, 'font-size') : v;
	};
	let scaled = false;
	for (let x = e; x !== null; x = flat_parent(x)) {
		const v = own(x);
		if (v === undefined || v === 'inherit' || v === 'unset') continue;
		if (v === 'initial') break;
		const low = ascii_lower(v),
			unit = dimension(low)?.unit;
		if (font_sizes[low] !== undefined) {
			origin = low;
			break;
		}
		if (unit !== 'em' && unit !== '%' && low !== 'larger' && low !== 'smaller') return 'fixed';
		scaled = true;
	}
	return scaled ? 'relative' : origin;
}
/** How large text of an element is now, in pixels and not rounded. */
function text_size(e) {
	const moved = updating_motion ? undefined : animated_value(e, 'font-size');
	return moved !== undefined
		? (dimension(moved)?.n ?? 16)
		: font_size(e, cascaded(e, 'font-size') ?? browser_style(e, 'font-size'));
}
/** How large text would be if this is what was said about it. */
function font_size(e, v) {
	if (v !== undefined && $indexOf(v, 'var(', 0) >= 0) v = with_variables(e, v, 0);
	if (v === 'revert' || v === 'revert-layer') v = browser_style(e, 'font-size');
	const p = flat_parent(e),
		low = v === undefined || v === 'unset' ? 'inherit' : ascii_lower(v),
		narrow = is_narrow(e),
		word = low === 'initial' || (p === null && low === 'inherit') ? 'medium' : low;
	if (font_sizes[word] !== undefined) return (narrow ? narrow_sizes : font_sizes)[word];
	const outside = p === null ? 16 : text_size(p),
		d = dimension(low);
	let n;
	if (low === 'inherit') n = outside;
	else if (low === 'larger') n = outside * 1.2;
	else if (low === 'smaller') n = outside / 1.2;
	else if (d?.unit === 'em') n = outside * d.n;
	else if (d?.unit === '%') n = (outside * d.n) / 100;
	else return (d?.unit === 'px' ? d : dimension(with_pixels(e, 'font-size', v)))?.n ?? outside;
	if (is_narrow(p) !== narrow) {
		const from = p === null ? 'medium' : size_origin(p);
		if (low === 'inherit' && font_sizes[from] !== undefined) return (narrow ? narrow_sizes : font_sizes)[from];
		if (from !== 'fixed') n = narrow ? (n * 13) / 16 : (n * 16) / 13;
	}
	return n;
}
const bolder = (n) => (n < 350 ? '400' : n < 550 ? '700' : `${$max(n, 900)}`),
	lighter = (n) => (n < 550 ? `${$min(n, 100)}` : n < 750 ? '400' : '700');

// The parts of the shorthands of fonts and flexible boxes

const font_slants = set_of('italic oblique'),
	font_weights = set_of('bold bolder lighter');
function font_part(name, value) {
	const p = css_split(value, ' '),
		got = { __proto__: null, 'font-style': 'normal', 'font-weight': '400' };
	for (let i = 0; i < p.length; i++) {
		const low = ascii_lower(p[i]),
			cut = split(low, '/'),
			d = dimension(cut[0]);
		if (font_slants[low] === true) got['font-style'] = low;
		else if (font_weights[low] === true || (css_number(low) !== undefined && i < p.length - 1))
			got['font-weight'] = low === 'bold' ? '700' : low;
		else if (
			d !== undefined ||
			font_sizes[cut[0]] !== undefined ||
			cut[0] === 'larger' ||
			cut[0] === 'smaller' ||
			starts_with(low, 'calc(')
		) {
			got['font-size'] = starts_with(low, 'calc(') ? css_split(p[i], '/')[0] : cut[0];
			// What is after the size: how high a line is, and the fonts.
			let after = '';
			for (let j = i; j < p.length; j++) after += (after === '' ? '' : ' ') + p[j];
			const halves = css_split(after, '/'),
				rest = css_split(halves[halves.length > 1 ? 1 : 0], ' ');
			got['line-height'] = halves.length > 1 ? rest[0] : 'normal';
			let family = '';
			for (let j = 1; j < rest.length; j++) family += (family === '' ? '' : ' ') + rest[j];
			got['font-family'] = family;
			return got[name];
		}
	}
	return undefined;
}
function flex_part(name, value) {
	const low = ascii_lower(value);
	const p = low === 'none' ? ['0', '0', 'auto'] : low === 'auto' ? ['1', '1', 'auto'] : css_split(low, ' ');
	let grow, shrink, basis;
	for (let i = 0; i < p.length; i++) {
		const n = css_number(p[i]);
		if (n === undefined || (grow !== undefined && shrink !== undefined)) basis = n === 0 ? '0px' : p[i];
		else if (grow === undefined) grow = p[i];
		else shrink = p[i];
	}
	return name === 'flex-grow'
		? (grow ?? '1')
		: name === 'flex-shrink'
			? (shrink ?? '1')
			: name === 'flex-basis'
				? (basis ?? '0%')
				: undefined;
}
