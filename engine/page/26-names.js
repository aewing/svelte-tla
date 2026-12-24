// The roles and names of elements, as assistive technology and queries like getByRole see them: ARIA, HTML-AAM and the
// computation of accessible names.

const known_roles = set_of(
	'alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox sectionfooter sectionheader separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem'
);
/** Parts that mean something only inside of others. */
const role_parents = {
	__proto__: null,
	listitem: 'list',
	row: 'table grid treegrid rowgroup',
	rowgroup: 'table grid treegrid',
	gridcell: 'row',
	columnheader: 'row',
	rowheader: 'row',
	option: 'listbox group',
	tab: 'tablist',
	treeitem: 'tree group',
	menuitem: 'menu menubar group',
	menuitemcheckbox: 'menu menubar group',
	menuitemradio: 'menu menubar group'
};
const role_synonyms = { __proto__: null, presentation: 'none', directory: 'list', img: 'image' };
const plain_roles = {
	__proto__: null,
	article: 'article',
	address: 'group',
	aside: 'complementary',
	blockquote: 'blockquote',
	button: 'button',
	caption: 'caption',
	code: 'code',
	dd: 'definition',
	del: 'deletion',
	details: 'group',
	dfn: 'term',
	dialog: 'dialog',
	dir: 'list',
	dt: 'term',
	em: 'emphasis',
	fieldset: 'group',
	figure: 'figure',
	form: 'form',
	h1: 'heading',
	h2: 'heading',
	h3: 'heading',
	h4: 'heading',
	h5: 'heading',
	h6: 'heading',
	hgroup: 'group',
	hr: 'separator',
	html: 'generic',
	ins: 'insertion',
	li: 'listitem',
	main: 'main',
	mark: 'mark',
	math: 'math',
	menu: 'list',
	meter: 'meter',
	nav: 'navigation',
	ol: 'list',
	optgroup: 'group',
	option: 'option',
	output: 'status',
	p: 'paragraph',
	progress: 'progressbar',
	s: 'deletion',
	search: 'search',
	strong: 'strong',
	sub: 'subscript',
	sup: 'superscript',
	table: 'table',
	tbody: 'rowgroup',
	textarea: 'textbox',
	tfoot: 'rowgroup',
	thead: 'rowgroup',
	time: 'time',
	tr: 'row',
	ul: 'list'
};
const sectioning = set_of('article aside main nav section');
const input_roles = {
	__proto__: null,
	button: 'button',
	checkbox: 'checkbox',
	color: 'button',
	email: 'textbox',
	file: 'button',
	image: 'button',
	number: 'spinbutton',
	password: 'textbox',
	radio: 'radio',
	range: 'slider',
	reset: 'button',
	search: 'searchbox',
	submit: 'button',
	tel: 'textbox',
	text: 'textbox',
	url: 'textbox'
};
const wide_aria = words(
	'aria-atomic aria-busy aria-controls aria-current aria-describedby aria-description aria-details aria-dropeffect aria-flowto aria-grabbed aria-hidden aria-keyshortcuts aria-label aria-labelledby aria-live aria-owns aria-relevant aria-roledescription'
);
const is_named_by_author = (e) =>
	strip(told(e, 'aria-label') ?? '') !== '' ||
	referred(e, 'aria-labelledby').length > 0 ||
	strip(get_attribute(e, 'title') ?? '') !== '';
/** What an attribute says, or if there is none what a custom element says of itself through its ElementInternals. */
const told = (e, name) => get_attribute(e, name) ?? e.$aria?.[name] ?? null;
/** The elements that an attribute names by their ids, or that a program has given in its place. */
function referred(e, local) {
	const given = e.$aria_elements?.[local] ?? (has_attribute(e, local) ? undefined : e.$aria?.[`${local}s`]);
	if (given !== undefined && given !== null) {
		const list = [];
		for (let i = 0; i < given.length; i++) if (can_refer(e, given[i])) $push(list, given[i]);
		return list;
	}
	const out = [],
		names = words(get_attribute(e, local) ?? ''),
		root = root_of(e);
	for (let i = 0; i < names.length; i++)
		for (let x = root; x !== null; x = following(x, root))
			if (x.$node === 1 && get_attribute(x, 'id') === names[i]) {
				$push(out, x);
				break;
			}
	return out;
}
const inside_section = (e) => {
	for (let p = parent_shown(e); p !== null; p = parent_shown(p))
		if (
			p.$ns === HTML &&
			(sectioning[p.$local] === true || has(['article', 'complementary', 'main', 'navigation', 'region'], role_given(p)))
		)
			return true;
	return false;
};

function native_role(e) {
	const n = e.$local;
	if (e.$ns === SVG)
		return n === 'svg'
			? 'graphics-document'
			: n === 'a'
				? has_activation(e)
					? 'link'
					: 'group'
				: n === 'image'
					? 'image'
					: n === 'g' && is_named_by_author(e)
						? 'group'
						: 'generic';
	if (e.$ns === MATHML) return n === 'math' ? 'math' : 'generic';
	if (e.$ns !== HTML) return 'generic';
	switch (n) {
		case 'a':
		case 'area':
			return has_attribute(e, 'href') ? 'link' : 'generic';
		case 'img':
			return has_attribute(e, 'alt') && strip(get_attribute(e, 'alt')) === '' && !is_named_by_author(e) && !is_focusable(e)
				? 'none'
				: 'image';
		case 'input': {
			const t = input_type(e);
			if (t === 'hidden') return 'none';
			if (t === 'checkbox' && has_attribute(e, 'switch')) return 'switch';
			if (
				has_attribute(e, 'list') &&
				(input_roles[t] === 'textbox' || input_roles[t] === 'searchbox') &&
				t !== 'password' &&
				e.list !== null
			)
				return 'combobox';
			return input_roles[t] ?? 'textbox';
		}
		case 'select':
			return is_list_box(e) ? 'listbox' : 'combobox';
		case 'header':
			return inside_section(e) ? 'sectionheader' : 'banner';
		case 'footer':
			return inside_section(e) ? 'sectionfooter' : 'contentinfo';
		case 'aside':
			return inside_section(e) && !is_named_by_author(e) && !only_in_main(e) ? 'generic' : 'complementary';
		case 'section':
			return is_named_by_author(e) ? 'region' : 'generic';
		case 'li':
			return has_role_around(e, ['list']) ? 'listitem' : 'generic';
		case 'td':
		case 'th': {
			let t = e;
			while (t !== null && !is_html(t, 'table')) t = parent_shown(t);
			if (t === null) return 'generic';
			const kind = computed_role(t),
				cell = kind === 'grid' || kind === 'treegrid' ? 'gridcell' : 'cell';
			if (kind !== 'table' && cell !== 'gridcell') return 'generic';
			if (n === 'td') return cell;
			const scope = ascii_lower(get_attribute(e, 'scope') ?? '');
			if (scope === 'row' || scope === 'rowgroup') return 'rowheader';
			if (scope === 'col' || scope === 'colgroup') return 'columnheader';
			const row = parent_shown(e);
			for (let c = row === null ? null : row.$first; c !== null; c = c.$after) if (is_html(c, 'td')) return 'rowheader';
			return 'columnheader';
		}
		case 'tr':
		case 'tbody':
		case 'thead':
		case 'tfoot': {
			let t = e;
			while (t !== null && !is_html(t, 'table')) t = parent_shown(t);
			return t !== null && has(['table', 'grid', 'treegrid'], computed_role(t)) ? plain_roles[n] : 'generic';
		}
	}
	return plain_roles[n] ?? 'generic';
}
const only_in_main = (e) => {
	for (let p = parent_shown(e); p !== null; p = parent_shown(p))
		if (p.$ns === HTML && sectioning[p.$local] === true && p.$local !== 'main') return false;
	return true;
};
/** The role that the page gives, or undefined if it gives none that counts. */
function role_given(e) {
	const all = words(told(e, 'role') ?? '');
	for (let i = 0; i < all.length; i++) {
		const r = ascii_lower(all[i]);
		if (
			known_roles[r] !== true &&
			!(starts_with(r, 'graphics-') && (r === 'graphics-document' || r === 'graphics-object' || r === 'graphics-symbol'))
		)
			continue;
		if ((r === 'region' || r === 'form') && !is_named_by_author(e)) continue;
		if (role_parents[r] !== undefined && !has_role_around(e, words(role_parents[r]))) continue;
		return role_synonyms[r] ?? r;
	}
	return undefined;
}
/** Whether what the element belongs to has one of these roles. What has no meaning in between does not count. */
function has_role_around(e, wanted) {
	const root = root_of(e),
		id = get_attribute(e, 'id');
	if (id !== null)
		for (let x = root; x !== null; x = following(x, root))
			if (x.$node === 1 && has_attribute(x, 'aria-owns') && has(referred(x, 'aria-owns'), e))
				return has(wanted, computed_role(x)) || has_role_around(x, wanted);
	for (let p = parent_shown(e); p !== null; p = parent_shown(p)) {
		const r = computed_role(p);
		if (r === 'group' && has(wanted, 'group')) return true;
		if (has(wanted, r)) return true;
		if (r !== 'generic' && r !== 'none') return false;
	}
	return false;
}
const computed_role = (e) => (page.groups ? role_in_group(e, role_alone(e)) : role_alone(e));
function role_alone(e) {
	const given = role_given(e);
	if (given === undefined) {
		const r = native_role(e);
		return r !== 'generic'
			? r
			: e.$ns === HTML && popover_kind(e) !== null
				? has_box(e)
					? group_said(e)
						? r
						: 'group'
					: 'none'
				: has_own_children_role(e)
					? 'none'
					: e.$ns === HTML &&
						  told(e, 'role') === null &&
						  (has_attribute(e, 'autofocus') ||
								(has_attribute(e, 'draggable') && ascii_lower(get_attribute(e, 'draggable')) !== 'false'))
						? 'group'
						: r;
	}
	if (given !== 'none') return given;
	if (is_focusable(e)) return native_role(e);
	for (let i = 0; i < wide_aria.length; i++)
		if (has_attribute(e, wide_aria[i]) && !(wide_aria[i] === 'aria-hidden' && ascii_lower(told(e, 'aria-hidden')) !== 'true'))
			return native_role(e);
	return 'none';
}
/** Rows and cells of a table that means nothing mean nothing either. */
const has_own_children_role = (e) => {
	if (
		e.$ns !== HTML ||
		!(
			e.$local === 'li' ||
			e.$local === 'tr' ||
			e.$local === 'td' ||
			e.$local === 'th' ||
			e.$local === 'tbody' ||
			e.$local === 'thead' ||
			e.$local === 'tfoot'
		)
	)
		return false;
	for (let p = parent_shown(e); p !== null; p = parent_shown(p)) {
		const r = role_given(p);
		if (p.$local === 'table' || p.$local === 'ul' || p.$local === 'ol' || p.$local === 'menu') return r === 'none';
	}
	return false;
};

// Names

const named_by_content = set_of(
	'button cell checkbox columnheader gridcell heading link menuitem menuitemcheckbox menuitemradio option radio rowheader switch tab tooltip treeitem sectionhead comment'
);
/** Whether nobody sees or hears it. A part of an image has no box of its own. */
const is_silent = (e) => {
	if (is_html(e, 'area')) e = parent_shown(e) ?? e;
	for (let p = e; p !== null; p = is_owned(p) ? null : parent_shown(p))
		if (ascii_lower(get_attribute(p, 'aria-hidden') ?? '') === 'true') return true;
	return !has_box(e) || is_skipped(e);
};
const is_unseen = (e) => computed(e, 'visibility') !== 'visible';
const breaks_line = (e) => {
	if (is_html(e, 'br')) return true;
	const d = computed(e, 'display') ?? 'inline';
	return d !== 'inline' && d !== 'contents' && !starts_with(d, 'ruby');
};
/** The words of a text as they are shown. */
function cased(s, how) {
	if (how === 'uppercase') return $upper(s);
	if (how === 'lowercase') return $lower(s);
	if (how !== 'capitalize') return s;
	let out = '',
		start = true;
	for (let i = 0; i < s.length; i++) {
		const c = $char(code_point(s, i));
		if (start && $lower(c) !== $upper(c)) {
			out += $upper(c);
			start = false;
		} else {
			out += c;
			if (is_space($charCode(c, 0))) start = true;
			else if (is_digit_code($charCode(c, 0))) start = false;
		}
		i += c.length - 1;
	}
	return out;
}
const is_digit_code = (c) => c >= 48 && c <= 57;

// Counters

/** What a counter property names: [{ name, value }]. */
function counter_parts(v, usual) {
	const out = [],
		all = v === undefined || v === 'none' ? [] : words(v);
	for (let i = 0; i < all.length; i++) {
		const n = i + 1 < all.length ? css_number(all[i + 1]) : undefined;
		$push(out, { __proto__: null, name: all[i], value: n ?? usual });
		if (n !== undefined) i++;
	}
	return out;
}
/** The counters at a place: the element itself, or its `::marker`, `::before` or `::after`. Each name has its scopes, the inner one last. */
function counters_at(target, which) {
	const scopes = { __proto__: null };
	const apply = (e, at, owner, level) => {
		if (computed(e, 'display', at) === 'none') return;
		const reset = counter_parts(computed(e, 'counter-reset', at), 0),
			more = counter_parts(computed(e, 'counter-increment', at), 1),
			set = counter_parts(computed(e, 'counter-set', at), 0);
		if (at === undefined && e.$ns === HTML) {
			if (e.$local === 'ol' || e.$local === 'ul' || e.$local === 'menu')
				$push(reset, { __proto__: null, name: 'list-item', value: e.$local === 'ol' ? first_of_list(e) - step_of_list(e) : 0 });
			if (starts_with(computed(e, 'display') ?? '', 'list-item')) {
				const p = parent_element(e),
					own = is_html(e, 'li') ? whole_or(get_attribute(e, 'value'), undefined) : undefined;
				$push(more, { __proto__: null, name: 'list-item', value: is_html(p, 'ol') ? step_of_list(p) : 1 });
				if (own !== undefined) $push(set, { __proto__: null, name: 'list-item', value: own });
			}
		}
		const begin = (name, value) => {
			const list = (scopes[name] ??= []),
				last = list.length === 0 ? undefined : list[list.length - 1];
			if (last !== undefined && last.owner === owner) last.value = value;
			else $push(list, { __proto__: null, owner, level, value });
		};
		for (let i = 0; i < reset.length; i++) begin(reset[i].name, reset[i].value);
		for (let i = 0; i < more.length; i++) {
			const list = scopes[more[i].name];
			if (list === undefined || list.length === 0) begin(more[i].name, more[i].value);
			else list[list.length - 1].value += more[i].value;
		}
		for (let i = 0; i < set.length; i++) {
			const list = scopes[set[i].name];
			if (list === undefined || list.length === 0) begin(set[i].name, set[i].value);
			else list[list.length - 1].value = set[i].value;
		}
	};
	const visit = (e, level) => {
		if (computed(e, 'display') === 'none') return false;
		apply(e, undefined, e.$parent, level);
		if (e === target && which === undefined) return true;
		if (which === '::marker' && e === target) return true;
		apply(e, '::before', e, level + 1);
		if (e === target && which === '::before') return true;
		const list =
			e.$shadow !== null ? children_of(e.$shadow) : is_html(e, 'slot') && e.$assigned.length > 0 ? e.$assigned : children_of(e);
		for (let i = 0; i < list.length; i++) if (list[i].$node === 1 && visit(list[i], level + 1)) return true;
		apply(e, '::after', e, level + 1);
		if (e === target) return true;
		// What began inside of an element ends with it.
		for (const name in scopes) {
			const all = scopes[name];
			while (all.length > 0 && all[all.length - 1].level > level) $pop(all);
		}
		return false;
	};
	visit(root_element(target.$document), 0);
	return scopes;
}
const whole_or = (s, usual) => (s === null ? usual : (parse_integer(s) ?? usual));
const step_of_list = (e) => (has_attribute(e, 'reversed') ? -1 : 1);
function first_of_list(e) {
	const start = whole_or(get_attribute(e, 'start'), undefined);
	if (start !== undefined || !has_attribute(e, 'reversed')) return start ?? 1;
	let n = 0;
	for (let c = e.$first; c !== null; c = c.$after) if (is_html(c, 'li')) n++;
	return n;
}
function roman(n) {
	const all = [
		1000,
		'm',
		900,
		'cm',
		500,
		'd',
		400,
		'cd',
		100,
		'c',
		90,
		'xc',
		50,
		'l',
		40,
		'xl',
		10,
		'x',
		9,
		'ix',
		5,
		'v',
		4,
		'iv',
		1,
		'i'
	];
	let out = '';
	for (let i = 0; i < all.length; i += 2)
		while (n >= all[i]) {
			out += all[i + 1];
			n -= all[i];
		}
	return out;
}
const letters = (n) => {
	let out = '';
	while (n > 0) {
		n--;
		out = $char(97 + (n % 26)) + out;
		n = $trunc(n / 26);
	}
	return out;
};
/** A number in a counter style, with what follows it in a list. */
function in_style(n, style, listed) {
	const end = listed ? '. ' : '',
		plain = `${n}`;
	switch (style) {
		case 'none':
			return '';
		case 'disc':
			return listed ? '\u2022 ' : '\u2022';
		case 'circle':
			return listed ? '\u25e6 ' : '\u25e6';
		case 'square':
			return listed ? '\u25a0 ' : '\u25a0';
		case 'decimal':
			return plain + end;
		case 'decimal-leading-zero':
			return (n < 0 ? `-${n > -10 ? '0' : ''}${-n}` : n < 10 ? `0${n}` : plain) + end;
		case 'lower-alpha':
		case 'lower-latin':
			return (n < 1 ? plain : letters(n)) + end;
		case 'upper-alpha':
		case 'upper-latin':
			return (n < 1 ? plain : $upper(letters(n))) + end;
		case 'lower-roman':
			return (n < 1 || n > 3999 ? plain : roman(n)) + end;
		case 'upper-roman':
			return (n < 1 || n > 3999 ? plain : $upper(roman(n))) + end;
	}
	const c = $charCode(style, 0);
	return c === 34 || c === 39 ? (css_string(css_reader(style)) ?? '') : $refuse(`counter style ${style}`);
}
function marker_text(e) {
	if (!starts_with(computed(e, 'display') ?? '', 'list-item')) return '';
	const own = pseudo_text(e, '::marker');
	if (own !== undefined) return own;
	// The triangle of a summary is not a part of its name.
	if (starts_with(computed(e, 'list-style-type'), 'disclosure-')) return '';
	const list = counters_at(e, '::marker')['list-item'];
	return in_style(
		list === undefined || list.length === 0 ? 0 : list[list.length - 1].value,
		computed(e, 'list-style-type') ?? 'disc',
		true
	);
}

/** What a pseudo-element says. */
function pseudo_text(e, which) {
	const v = computed(e, 'content', which);
	if (v === undefined || v === 'normal' || v === '') return which === '::marker' ? undefined : '';
	if (v === 'none') return '';
	const alternative = css_split(v, '/'),
		parts = css_split(alternative.length > 1 ? strip(alternative[1]) : v, ' ');
	let out = '',
		scopes;
	for (let i = 0; i < parts.length; i++) {
		const p = strip(parts[i]),
			c = $charCode(p, 0),
			low = ascii_lower(p);
		if (c === 34 || c === 39) out += css_string(css_reader(p)) ?? '';
		else if (starts_with(low, 'attr(')) out += get_attribute(e, strip($sub(p, 5, p.length - 1))) ?? '';
		else if (alternative.length < 2 && which !== '::marker')
			continue; // Only a counter that is meant to be read out is.
		else if (starts_with(low, 'counter(') || starts_with(low, 'counters(')) {
			const all = css_split($sub(p, $indexOf(p, '(', 0) + 1, p.length - 1), ','),
				many = starts_with(low, 'counters('),
				style = strip(all[many ? 2 : 1] ?? 'decimal');
			scopes ??= counters_at(e, which);
			const list = scopes[strip(all[0])] ?? [],
				between = many ? (css_string(css_reader(strip(all[1] ?? '""'))) ?? '') : '';
			if (list.length === 0) out += in_style(0, style, false);
			else
				for (let j = many ? 0 : list.length - 1; j < list.length; j++)
					out += `${j > 0 && many ? between : ''}${in_style(list[j].value, style, false)}`;
		}
	}
	out = cased(out, computed(e, 'text-transform', which));
	const d = computed(e, 'display', which) ?? 'inline';
	return out === '' ? '' : which === '::marker' || (d === 'inline' && alternative.length < 2) ? out : ` ${out} `;
}
/** The value of something that can be changed, inside of a label. */
function value_text(e, role) {
	if (is_text_field(e)) return field_text(e);
	if (role === 'textbox' || role === 'searchbox') return is_html(e, 'input') ? e.$value : own_words(e);
	if (role === 'combobox' || role === 'listbox') {
		if (is_html(e, 'select')) {
			const all = options_in(e);
			let out = '';
			for (let i = 0; i < all.length; i++) if (all[i].$selected) out += `${out === '' ? '' : ' '}${strip(option_text(all[i]))}`;
			return out;
		}
		if (is_html(e, 'input')) return e.$value;
		for (let x = following(e, e), out = ''; ; x = following(x, e)) {
			if (x === null) return out !== '' || role === 'listbox' ? out : own_words(e);
			if (x.$node === 1 && computed_role(x) === 'option' && get_attribute(x, 'aria-selected') === 'true')
				out += `${out === '' ? '' : ' '}${spoken_name(x, { __proto__: null, seen: [], inside: true, referred: false })}`;
		}
	}
	if (role === 'slider' || role === 'spinbutton' || role === 'progressbar' || role === 'meter' || role === 'scrollbar')
		return (
			told(e, 'aria-valuetext') ??
			told(e, 'aria-valuenow') ??
			(is_html(e, 'input') ? e.$value : (get_attribute(e, 'value') ?? ''))
		);
	return undefined;
}
const own_words = (e) => {
	let out = '';
	for (let x = following(e, e); x !== null; x = following(x, e)) if (x.$node === 3) out += x.$data;
	return out;
};
/** The words of the element inside: what it has from CSS, and its children as they are shown. */
function content_text(e, how) {
	const unseen = is_unseen(e) && how.hidden !== true;
	const mark = unseen ? '' : marker_text(e);
	let out = unseen ? '' : `${mark}${mark === '' ? '' : ' '}${pseudo_text(e, '::before')}`;
	const owned = referred(e, 'aria-owns');
	const add = (x) => {
		if (x.$node === 3) {
			if (!unseen) out += cased(x.$data, computed(e, 'text-transform'));
			return;
		}
		if (x.$node !== 1 || has(how.seen, x) || (how.skip !== undefined && has(how.skip, x))) return;
		const s = spoken_name(x, {
			__proto__: null,
			seen: how.seen,
			inside: true,
			referred: false,
			hidden: how.hidden,
			skip: how.skip
		});
		out += breaks_line(x) || is_replaced(x) ? ` ${s} ` : s;
	};
	const list =
		e.$shadow !== null ? children_of(e.$shadow) : is_html(e, 'slot') && e.$assigned.length > 0 ? e.$assigned : children_of(e);
	for (let i = 0; i < list.length; i++) if (!has(owned, list[i]) && !is_owned(list[i])) add(list[i]);
	for (let i = 0; i < owned.length; i++) {
		out += ' ';
		add(owned[i]);
	}
	return unseen ? out : out + pseudo_text(e, '::after');
}
/** Whether another element says that it owns this one. */
const is_owned = (e) => {
	if (e.$node !== 1 || !has_attribute(e, 'id') || !has_box(e)) return false;
	const root = root_of(e);
	for (let x = root; x !== null; x = following(x, root))
		if (x.$node === 1 && x !== e && has_attribute(x, 'aria-owns') && !is_silent(x) && has(referred(x, 'aria-owns'), e))
			return true;
	return false;
};
const is_replaced = (x) => is_html(x, 'input') || is_html(x, 'select') || is_html(x, 'textarea') || is_html(x, 'img');
const squeezed = (s) => joined(words(s), ' ');
/** `how`: { seen, inside: part of another's name, referred: named by aria-labelledby or a label, hidden: inside of something hidden that was referred to }. */
function spoken_name(e, how) {
	if (has(how.seen, e)) return '';
	const silent = is_silent(e);
	if (silent && !how.referred && how.hidden !== true) return '';
	$push(how.seen, e);
	const role = computed_role(e),
		hidden = how.hidden === true || (how.referred && (silent || is_unseen(e)));
	if (how.no_ids !== true) {
		const by = referred(e, 'aria-labelledby');
		let out = '';
		for (let i = 0; i < by.length; i++) {
			if (by[i] === e) take_out(how.seen, place_of(how.seen, e));
			const s = squeezed(spoken_name(by[i], { __proto__: null, seen: how.seen, inside: true, referred: true, no_ids: true }));
			if (s !== '') out += out === '' ? s : ` ${s}`;
		}
		if (out !== '') return out;
	}
	if (is_html(e, 'slot')) return content_text(e, { __proto__: null, seen: how.seen, hidden, skip: how.skip });
	const label = strip(told(e, 'aria-label') ?? '');
	if (how.inside && has_value_role(role) && !how.referred) {
		const v = value_text(e, role);
		if (v !== undefined) return v;
	}
	if (label !== '') return label;
	const own = native_name(e, role, how);
	if (own !== undefined && (squeezed(own) !== '' || get_attribute(e, 'alt') === '')) return own;
	if (how.inside && how.referred && has_value_role(role)) {
		const v = value_text(e, role);
		if (v !== undefined) return v;
	}
	let inner = '';
	if (how.inside || named_by_content[role] === true || (is_html(e, 'summary') && activated.summary(e))) {
		inner = content_text(e, {
			__proto__: null,
			seen: how.seen,
			hidden,
			skip: how.inside ? how.skip : referred(e, 'aria-actions')
		});
		if (squeezed(inner) !== '') return inner;
	}
	const title = get_attribute(e, 'title');
	if (title !== null && strip(title) !== '') return title;
	if (is_text_field(e)) return get_attribute(e, 'placeholder') ?? told(e, 'aria-placeholder') ?? '';
	return own ?? inner;
}
const has_value_role = (r) =>
	r === 'textbox' ||
	r === 'searchbox' ||
	r === 'combobox' ||
	r === 'listbox' ||
	r === 'slider' ||
	r === 'spinbutton' ||
	r === 'progressbar' ||
	r === 'meter' ||
	r === 'scrollbar';
/** What HTML itself says about the name. */
function native_name(e, role, how) {
	if (e.$ns === SVG) {
		for (let c = e.$first; c !== null; c = c.$after)
			if (c.$node === 1 && c.$ns === SVG && c.$local === 'title') {
				const s = own_words(c);
				if (strip(s) !== '') return s;
			}
		return e.$local === 'a' ? (get_attribute(e, 'xlink:title') ?? undefined) : undefined;
	}
	if (e.$ns !== HTML) return undefined;
	const first = (local) => {
		for (let c = e.$first; c !== null; c = c.$after) if (is_html(c, local) && !is_silent(c)) return c;
		return null;
	};
	const part = (c) => spoken_name(c, { __proto__: null, seen: how.seen, inside: true, referred: true });
	if (can_be_labeled(e)) {
		const t = is_html(e, 'input') ? input_type(e) : '';
		const labels = labels_now(e);
		if (labels.length > 0 && (!how.inside || how.referred)) {
			let out = '';
			for (let i = 0; i < labels.length; i++) {
				if (is_silent(labels[i]) || has(how.seen, labels[i])) continue;
				const s = squeezed(spoken_name(labels[i], { __proto__: null, seen: how.seen, inside: true, referred: true }));
				if (s !== '') out += out === '' ? s : ` ${s}`;
			}
			if (out !== '') return out;
		}
		if (t === 'submit' || t === 'reset' || t === 'button') {
			const v = get_attribute(e, 'value');
			if (v !== null) return v;
			return t === 'button' ? undefined : t === 'submit' ? 'Submit' : 'Reset';
		}
		if (t === 'image') return get_attribute(e, 'alt') || get_attribute(e, 'value') || (get_attribute(e, 'title') ?? 'Submit');
	}
	switch (e.$local) {
		case 'img':
		case 'area':
			return get_attribute(e, 'alt') ?? undefined;
		case 'fieldset': {
			const c = first('legend');
			return c === null ? undefined : part(c);
		}
		case 'table': {
			const c = first('caption');
			return c === null ? undefined : part(c);
		}
		case 'optgroup':
			{
				let c = e.$first;
				while (c !== null && c.$node !== 1) c = c.$after;
				if (c !== null && is_html(c, 'legend') && !is_silent(c)) return part(c);
			}
			return get_attribute(e, 'label') ?? undefined;
		case 'option': {
			const l = get_attribute(e, 'label');
			return l === null || l === '' ? undefined : l;
		}
	}
	return undefined;
}
const computed_name = (e) => squeezed(spoken_name(e, { __proto__: null, seen: [], inside: false, referred: false }));
