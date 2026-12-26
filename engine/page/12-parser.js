// Makes a tree of the tokens of HTML, by the steps of the HTML standard. The names of the modes are the standard's.
//
// A parser is an object with the reader, the stack of open elements, the list of active formatting elements and the mode.

const special_names = set_of(
	'address applet area article aside base basefont bgsound blockquote body br button caption center col colgroup dd details dir div dl dt embed fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hgroup hr html iframe img input keygen li link listing main marquee menu meta nav noembed noframes noscript object ol p param plaintext pre script search section select source style summary table tbody td template textarea tfoot th thead title tr track ul wbr xmp'
);
const special_math = set_of('mi mo mn ms mtext annotation-xml'),
	special_svg = set_of('foreignObject desc title');
const scope_ends = set_of('applet caption html table td th marquee object select template'),
	table_ends = set_of('html table template');
const heading = set_of('h1 h2 h3 h4 h5 h6'),
	implied = set_of('dd dt li optgroup option p rb rp rt rtc'),
	implied_all = set_of('dd dt li optgroup option p rb rp rt rtc caption colgroup tbody td tfoot th thead tr');
const formatting = set_of('a b big code em font i nobr s small strike strong tt u'),
	table_parts = set_of('table tbody tfoot thead tr');
const is_special_element = (e) =>
	(e.$ns === HTML ? special_names : e.$ns === MATHML ? special_math : special_svg)[e.$local] === true;
/** Marks where a new list of formatting elements starts, such as in a table cell. */
const MARKER = { __proto__: null };

function new_parser(document, input, scripting) {
	const reader = new_reader(html_input(input));
	return {
		__proto__: null,
		document,
		reader,
		open: [],
		formats: [],
		mode: 'initial',
		back: undefined,
		templates: [],
		head: null,
		form: null,
		frameset_ok: true,
		scripting,
		context: null,
		foster: false,
		table_text: undefined,
		skip_line: false,
		shadows: false,
		root: document,
		live: false,
		stopped: false
	};
}
const top_of = (p) => p.open[p.open.length - 1];
/** The element that decides how the next token is read: in a fragment, that is the context for the outermost one. */
const adjusted = (p) => (p.context !== null && p.open.length === 1 ? p.context : top_of(p));

/** White space that is as long as the text before a script, so that errors in the script have the lines of the file. */
function lines_before(r) {
	let s = '',
		last = -1;
	for (let i = $indexOf(r.input, '\n', 0); i >= 0 && i < r.at; i = $indexOf(r.input, '\n', i + 1)) {
		s += '\n';
		last = i;
	}
	return s + $repeat(' ', r.at - last - 1);
}
function run_parser(p) {
	const r = p.reader;
	while (!p.stopped && p.blocked === undefined) {
		const node = p.open.length > 0 ? adjusted(p) : null;
		r.foreign = node !== null && node.$ns !== HTML;
		const t = next_token(r);
		if (t === WAIT) return false;
		if (t.type === 'text' && p.skip_line) {
			p.skip_line = false;
			if ($charCode(t.data, 0) === 10) {
				if (t.data.length === 1) continue;
				t.data = $sub(t.data, 1, t.data.length);
			}
		}
		p.skip_line = false;
		process(p, t);
		if (t.type === 'eof') break;
	}
	return true;
}
function process(p, t) {
	const n = p.open.length > 0 ? adjusted(p) : null;
	if (
		n === null ||
		n.$ns === HTML ||
		t.type === 'eof' ||
		(is_text_point(n) && ((t.type === 'start' && t.name !== 'mglyph' && t.name !== 'malignmark') || t.type === 'text')) ||
		(n.$ns === MATHML && n.$local === 'annotation-xml' && t.type === 'start' && t.name === 'svg') ||
		(is_html_point(n) && (t.type === 'start' || t.type === 'text'))
	)
		by_mode(p, p.mode, t);
	else in_foreign(p, t);
}
const is_text_point = (e) =>
	e.$ns === MATHML && (e.$local === 'mi' || e.$local === 'mo' || e.$local === 'mn' || e.$local === 'ms' || e.$local === 'mtext');
const is_html_point = (e) =>
	(e.$ns === SVG && (e.$local === 'foreignObject' || e.$local === 'desc' || e.$local === 'title')) ||
	(e.$ns === MATHML &&
		e.$local === 'annotation-xml' &&
		(ascii_lower(get_attribute(e, 'encoding') ?? '') === 'text/html' ||
			ascii_lower(get_attribute(e, 'encoding') ?? '') === 'application/xhtml+xml'));

// Putting nodes in place

/** Where a new node goes: { parent, next }. */
function place_for(p, over = undefined) {
	const target = over ?? top_of(p);
	let at = { __proto__: null, parent: target, next: null };
	if (p.foster && target.$ns === HTML && table_parts[target.$local] === true) {
		let template = -1,
			table = -1;
		for (let i = p.open.length - 1; i >= 0; i--) {
			if (template < 0 && is_html(p.open[i], 'template')) template = i;
			if (table < 0 && is_html(p.open[i], 'table')) table = i;
		}
		if (template >= 0 && (table < 0 || template > table)) at = { __proto__: null, parent: p.open[template], next: null };
		else if (table < 0) at = { __proto__: null, parent: p.open[0], next: null };
		else if (p.open[table].$parent !== null) at = { __proto__: null, parent: p.open[table].$parent, next: p.open[table] };
		else at = { __proto__: null, parent: p.open[table - 1], next: null };
	}
	if (is_html(at.parent, 'template')) at = { __proto__: null, parent: at.parent.$content, next: null };
	return at;
}
/** Makes an element for a tag, with its attributes. */
function make_for(p, name, attrs, ns, parent) {
	const d = document_of(parent);
	let is = null;
	if (ns === HTML) for (let i = 0; i < attrs.length; i++) if (attrs[i][0] === 'is') is = attrs[i][1];
	const lost = names_attribute(attrs, 'customelementregistry'),
		registry = lost ? null : customs_of(parent),
		custom = p.live && find_definition(ns, name, is, registry) !== null;
	if (custom) $checkpoint();
	const make = () => {
		const e = p.live ? parsed_element(d, ns, null, name, is, registry) : plain_made(d, ns, name, is, registry);
		if (lost) keep_null(e);
		for (let i = 0; i < attrs.length; i++) {
			const a = attrs[i];
			append_attribute(e, new_attribute(d, a[2] ?? null, a[3] ?? null, a[4] ?? a[0], a[1]));
		}
		return e;
	};
	const e = custom ? reacting(make) : make();
	if (is_media(e)) starts_muted(e);
	else if (is_html(e, 'input')) starts_clean(e);
	if (is_script(e)) {
		e.$from_parser = p.live;
		e.$started = !p.live;
		if (p.live) e.$text_before = lines_before(p.reader);
	} else if (p.live && (is_html(e, 'link') || is_style(e))) {
		e.$blocks_scripts = true;
		if (is_style(e)) e.$unread = true;
	}
	if (
		(is_html(e, 'img') || (is_control(e) && listed_controls[e.$local] === true)) &&
		p.form !== null &&
		!has_open(p, 'template') &&
		(is_html(e, 'img') || !has_attribute(e, 'form')) &&
		root_of(p.form) === root_of(parent)
	) {
		e.$parser_form = p.form;
		$push(page.given_to_forms, e);
	}
	return e;
}
const names_attribute = (attrs, name) => {
	for (let i = 0; i < attrs.length; i++) if (attrs[i][0] === name) return true;
	return false;
};
function plain_made(d, ns, name, is, registry) {
	const e = plain_element(d, ns, null, name);
	set_customs(e, registry);
	e.$is = is;
	if (ns === HTML && (is !== null || valid_custom_name(name))) e.$state = 'undefined';
	return e;
}
const put_at = (p, n, at) => {
	const f = () => insert(n, at.parent, at.next);
	if (p.live) reacting(f);
	else f();
};
function open_element(p, name, attrs = [], ns = HTML, only_open = false) {
	const at = place_for(p),
		e = make_for(p, name, attrs, ns, at.parent);
	if (!only_open) put_at(p, e, at);
	$push(p.open, e);
	return e;
}
function put_text(p, data) {
	const at = place_for(p);
	if (at.parent.$node === 9) return;
	if (is_script(at.parent)) at.parent.$safe_text = (at.parent.$safe_text ?? '') + data;
	const before = at.next === null ? at.parent.$last : at.next.$before;
	if (before !== null && before.$node === 3) replace_data(before, before.$data.length, 0, data);
	else put_at(p, new_text(document_of(at.parent), data), at);
}
const put_note = (p, t, parent) => {
	const at = parent === undefined ? place_for(p) : { __proto__: null, parent, next: null },
		d = document_of(at.parent);
	if (t.type === 'instruction') {
		const n = new_data(ProcessingInstruction, 7, d, t.data);
		n.$target_name = t.name;
		put_at(p, n, at);
	} else put_at(p, new_comment(d, t.data), at);
};

// The stack

const has_open = (p, name) => {
	for (let i = p.open.length - 1; i >= 0; i--) if (is_html(p.open[i], name)) return true;
	return false;
};
function in_scope(p, name, more = '') {
	for (let i = p.open.length - 1; i >= 0; i--) {
		const e = p.open[i];
		if (e.$ns === HTML) {
			if (typeof name === 'string' ? e.$local === name : name === e || name[e.$local] === true) return true;
			if (
				scope_ends[e.$local] === true ||
				(more === 'button' && e.$local === 'button') ||
				(more === 'list' && (e.$local === 'ol' || e.$local === 'ul'))
			)
				return false;
		} else if (e === name) return true;
		else if ((e.$ns === MATHML && special_math[e.$local] === true) || (e.$ns === SVG && special_svg[e.$local] === true))
			return false;
	}
	return false;
}
const in_table_scope = (p, name) => {
	for (let i = p.open.length - 1; i >= 0; i--) {
		const e = p.open[i];
		if (e.$ns !== HTML) continue;
		if (typeof name === 'string' ? e.$local === name : name[e.$local] === true) return true;
		if (table_ends[e.$local] === true) return false;
	}
	return false;
};
const pop = (p) => {
	const e = $pop(p.open);
	closed(p, e);
	return e;
};
/** Some elements do something once all of their contents are there. */
function closed(p, e) {
	if (e.$unread === true) all_read(e);
	if (e.$ns === HTML && e.$local === 'option') {
		const s = nearest_select(e.$parent);
		if (s !== null && e.$selected && select_of(e) === s) update_selected_content(s);
	}
}
const pop_until = (p, name) => {
	for (;;) {
		const e = pop(p);
		if (e.$ns === HTML && (typeof name === 'string' ? e.$local === name : name[e.$local] === true)) return;
	}
};
const pop_to = (p, e) => {
	while (pop(p) !== e);
};
function imply_end(p, but = undefined, names = implied) {
	for (;;) {
		const e = top_of(p);
		if (e.$ns !== HTML || names[e.$local] !== true || e.$local === but) return;
		pop(p);
	}
}
const clear_to = (p, names) => {
	for (;;) {
		const e = top_of(p);
		if (e.$ns === HTML && (names[e.$local] === true || e.$local === 'template' || e.$local === 'html')) return;
		pop(p);
	}
};
const table_context = set_of('table'),
	body_context = set_of('tbody tfoot thead'),
	row_context = set_of('tr');
const close_p = (p) => {
	if (in_scope(p, 'p', 'button')) {
		imply_end(p, 'p');
		pop_until(p, 'p');
	}
};

function reset_mode(p) {
	for (let i = p.open.length - 1; i >= 0; i--) {
		const last = i === 0,
			e = last && p.context !== null ? p.context : p.open[i];
		if (e.$ns === HTML)
			switch (e.$local) {
				case 'td':
				case 'th':
					if (!last) {
						p.mode = 'in cell';
						return;
					}
					break;
				case 'tr':
					p.mode = 'in row';
					return;
				case 'tbody':
				case 'thead':
				case 'tfoot':
					p.mode = 'in table body';
					return;
				case 'caption':
					p.mode = 'in caption';
					return;
				case 'colgroup':
					p.mode = 'in column group';
					return;
				case 'table':
					p.mode = 'in table';
					return;
				case 'template':
					p.mode = p.templates[p.templates.length - 1];
					return;
				case 'head':
					if (!last) {
						p.mode = 'in head';
						return;
					}
					break;
				case 'body':
					p.mode = 'in body';
					return;
				case 'frameset':
					p.mode = 'in frameset';
					return;
				case 'html':
					p.mode = p.head === null ? 'before head' : 'after head';
					return;
			}
		if (last) {
			p.mode = 'in body';
			return;
		}
	}
}

// Formatting elements that are opened again

function push_format(p, e) {
	let same = 0,
		first = -1;
	for (let i = p.formats.length - 1; i >= 0 && p.formats[i] !== MARKER; i--)
		if (same_tag(p.formats[i], e)) {
			same++;
			first = i;
		}
	if (same >= 3) take_out(p.formats, first);
	$push(p.formats, e);
}
const same_tag = (a, b) => {
	if (a.$local !== b.$local || a.$ns !== b.$ns || a.$attrs.length !== b.$attrs.length) return false;
	for (let i = 0; i < a.$attrs.length; i++) {
		const x = a.$attrs[i],
			at = attribute_at(b, x.$ns, x.$local);
		if (at < 0 || b.$attrs[at].$value !== x.$value) return false;
	}
	return true;
};
const tag_copy = (e) => {
	const out = [];
	for (let i = 0; i < e.$attrs.length; i++) $push(out, [e.$attrs[i].$local, e.$attrs[i].$value]);
	return out;
};
function open_formats(p) {
	const f = p.formats;
	let i = f.length - 1;
	if (i < 0 || f[i] === MARKER || has(p.open, f[i])) return;
	while (i > 0 && f[i - 1] !== MARKER && !has(p.open, f[i - 1])) i--;
	for (; i < f.length; i++) f[i] = open_element(p, f[i].$local, tag_copy(f[i]));
}
const clear_formats = (p) => {
	while (p.formats.length > 0 && $pop(p.formats) !== MARKER);
};
const format_named = (p, name) => {
	for (let i = p.formats.length - 1; i >= 0 && p.formats[i] !== MARKER; i--)
		if (p.formats[i].$local === name) return p.formats[i];
	return null;
};
const drop_format = (p, e) => {
	const at = place_of(p.formats, e);
	if (at >= 0) take_out(p.formats, at);
};

/** Closes a formatting element that is not closed in order. Gives false if the end tag is like any other. */
function adopt_formats(p, name) {
	const top = top_of(p);
	if (is_html(top, name) && !has(p.formats, top)) {
		pop(p);
		return true;
	}
	for (let outer = 0; outer < 8; outer++) {
		const f = format_named(p, name);
		if (f === null) return outer > 0;
		const at = place_of(p.open, f);
		if (at < 0) {
			drop_format(p, f);
			return true;
		}
		if (!in_scope(p, f)) return true;
		let furthest = -1;
		for (let i = at + 1; i < p.open.length; i++)
			if (is_special_element(p.open[i])) {
				furthest = i;
				break;
			}
		if (furthest < 0) {
			while (p.open.length > at) pop(p);
			drop_format(p, f);
			return true;
		}
		const block = p.open[furthest],
			common = p.open[at - 1];
		let mark = place_of(p.formats, f),
			last = block,
			node_at = furthest;
		for (let inner = 1; ; inner++) {
			node_at--;
			let node = p.open[node_at];
			if (node === f) break;
			let in_list = place_of(p.formats, node);
			if (inner > 3 && in_list >= 0) {
				take_out(p.formats, in_list);
				if (in_list < mark) mark--;
				in_list = -1;
			}
			if (in_list < 0) {
				take_out(p.open, node_at);
				closed(p, node);
				continue;
			}
			const again = make_for(p, node.$local, tag_copy(node), HTML, common);
			p.formats[in_list] = again;
			p.open[node_at] = again;
			node = again;
			if (last === block) mark = in_list + 1;
			move(p, last, { __proto__: null, parent: node, next: null });
			last = node;
		}
		move(p, last, place_for(p, common));
		const again = make_for(p, f.$local, tag_copy(f), HTML, block);
		while (block.$first !== null) move(p, block.$first, { __proto__: null, parent: again, next: null });
		put_at(p, again, { __proto__: null, parent: block, next: null });
		const old = place_of(p.formats, f);
		take_out(p.formats, old);
		put_in(p.formats, old < mark ? mark - 1 : mark, again);
		take_out(p.open, place_of(p.open, f));
		put_in(p.open, place_of(p.open, block) + 1, again);
	}
	return true;
}
const move = (p, n, at) => {
	const f = () => {
		page.adopting = p.live;
		try {
			if (n.$parent !== null) remove(n);
			insert(n, at.parent, at.next);
		} finally {
			page.adopting = false;
		}
	};
	if (p.live) reacting(f);
	else f();
};

// The modes

const void_like = set_of('area br embed img keygen wbr'),
	head_things = set_of('base basefont bgsound link meta'),
	raw_things = set_of('noframes style');
const blocks_start = set_of(
	'address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer header hgroup main menu nav ol p search section summary ul'
);
const blocks_end = set_of(
	'address article aside blockquote button center details dialog dir div dl fieldset figcaption figure footer header hgroup listing main menu nav ol pre search section select summary ul'
);
const ignored_in_body = set_of('caption col colgroup frame head tbody td tfoot th thead tr'),
	cells = set_of('td th'),
	bodies = set_of('tbody tfoot thead');

function raw_text(p, t, mode) {
	open_element(p, t.name, t.attrs);
	p.reader.mode = mode;
	p.reader.last = t.name;
	p.back = p.mode;
	p.mode = 'text';
}
const all_space = (s) => {
	for (let i = 0; i < s.length; i++) if (!is_space($charCode(s, i))) return false;
	return true;
};
/** Handles the spaces at the start of a text by `f`, and gives the rest of the token, or null. */
function split_space(t, f) {
	let i = 0;
	while (i < t.data.length && is_space($charCode(t.data, i))) i++;
	if (i > 0) f($sub(t.data, 0, i));
	return i === t.data.length ? null : i === 0 ? t : text_token($sub(t.data, i, t.data.length));
}
const only_space = (s) => {
	let out = '';
	for (let i = 0; i < s.length; i++) if (is_space($charCode(s, i))) out += $sub(s, i, i + 1);
	return out;
};

function by_mode(p, mode, t) {
	const { type } = t,
		name = type === 'start' || type === 'end' ? t.name : '';
	const again = (m) => {
		p.mode = m;
		process(p, t);
	};
	switch (mode) {
		case 'initial': {
			if (type === 'text') {
				const rest = split_space(t, () => {});
				if (rest === null) return;
				t = rest;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t, p.document);
				return;
			}
			if (type === 'doctype') {
				insert(new_doctype(p.document, t.name ?? '', t.public_id ?? '', t.system_id ?? ''), p.document, null);
				p.document.$mode_name = is_quirky(t) ? 'BackCompat' : 'CSS1Compat';
				p.mode = 'before html';
				return;
			}
			p.document.$mode_name = p.srcdoc ? 'CSS1Compat' : 'BackCompat';
			p.mode = 'before html';
			process(p, t);
			return;
		}
		case 'before html': {
			if (type === 'doctype') return;
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t, p.document);
				return;
			}
			if (type === 'text') {
				const rest = split_space(t, () => {});
				if (rest === null) return;
				t = rest;
			}
			if (type === 'end' && name !== 'head' && name !== 'body' && name !== 'html' && name !== 'br') return;
			const e = make_for(p, 'html', type === 'start' && name === 'html' ? t.attrs : [], HTML, p.document);
			put_at(p, e, { __proto__: null, parent: p.document, next: null });
			$push(p.open, e);
			p.mode = 'before head';
			if (type === 'start' && name === 'html') return;
			process(p, t);
			return;
		}
		case 'before head': {
			if (type === 'text') {
				const rest = split_space(t, () => {});
				if (rest === null) return;
				t = rest;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start' && name === 'html') {
				by_mode(p, 'in body', t);
				return;
			}
			if (type === 'end' && name !== 'head' && name !== 'body' && name !== 'html' && name !== 'br') return;
			p.head = open_element(p, 'head', type === 'start' && name === 'head' ? t.attrs : []);
			p.mode = 'in head';
			if (type === 'start' && name === 'head') return;
			process(p, t);
			return;
		}
		case 'in head': {
			if (type === 'text') {
				const rest = split_space(t, (s) => put_text(p, s));
				if (rest === null) return;
				t = rest;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start') {
				if (name === 'html') {
					by_mode(p, 'in body', t);
					return;
				}
				if (head_things[name] === true) {
					open_element(p, name, t.attrs);
					pop(p);
					return;
				}
				if (name === 'title') {
					raw_text(p, t, 'rcdata');
					return;
				}
				if ((name === 'noscript' && p.scripting) || raw_things[name] === true) {
					raw_text(p, t, 'rawtext');
					return;
				}
				if (name === 'noscript') {
					open_element(p, name, t.attrs);
					p.mode = 'in head noscript';
					return;
				}
				if (name === 'script') {
					const at = place_for(p),
						e = make_for(p, 'script', t.attrs, HTML, at.parent);
					put_at(p, e, at);
					$push(p.open, e);
					p.reader.mode = 'script';
					p.reader.last = 'script';
					p.back = p.mode;
					p.mode = 'text';
					return;
				}
				if (name === 'template') {
					open_template(p, t);
					return;
				}
				if (name === 'head') return;
			}
			if (type === 'end') {
				if (name === 'head') {
					pop(p);
					p.mode = 'after head';
					return;
				}
				if (name === 'template') {
					if (!has_open(p, 'template')) return;
					imply_end(p, undefined, implied_all);
					pop_until(p, 'template');
					clear_formats(p);
					$pop(p.templates);
					reset_mode(p);
					return;
				}
				if (name !== 'body' && name !== 'html' && name !== 'br') return;
			}
			pop(p);
			p.mode = 'after head';
			process(p, t);
			return;
		}
		case 'in head noscript': {
			if (type === 'doctype') return;
			if (type === 'start' && name === 'html') {
				by_mode(p, 'in body', t);
				return;
			}
			if (type === 'end' && name === 'noscript') {
				pop(p);
				p.mode = 'in head';
				return;
			}
			if (type === 'text') {
				const rest = split_space(t, (s) => put_text(p, s));
				if (rest === null) return;
				t = rest;
			}
			if (
				type === 'comment' ||
				type === 'instruction' ||
				(type === 'start' &&
					(name === 'basefont' ||
						name === 'bgsound' ||
						name === 'link' ||
						name === 'meta' ||
						name === 'noframes' ||
						name === 'style'))
			) {
				by_mode(p, 'in head', t);
				return;
			}
			if ((type === 'start' && (name === 'head' || name === 'noscript')) || (type === 'end' && name !== 'br')) return;
			pop(p);
			p.mode = 'in head';
			process(p, t);
			return;
		}
		case 'after head': {
			if (type === 'text') {
				const rest = split_space(t, (s) => put_text(p, s));
				if (rest === null) return;
				t = rest;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start') {
				if (name === 'html') {
					by_mode(p, 'in body', t);
					return;
				}
				if (name === 'body') {
					open_element(p, 'body', t.attrs);
					p.frameset_ok = false;
					p.mode = 'in body';
					return;
				}
				if (name === 'frameset') {
					open_element(p, 'frameset', t.attrs);
					p.mode = 'in frameset';
					return;
				}
				if (
					head_things[name] === true ||
					raw_things[name] === true ||
					name === 'script' ||
					name === 'template' ||
					name === 'title'
				) {
					$push(p.open, p.head);
					by_mode(p, 'in head', t);
					const at = place_of(p.open, p.head);
					if (at >= 0) take_out(p.open, at);
					return;
				}
				if (name === 'head') return;
			}
			if (type === 'end') {
				if (name === 'template') {
					by_mode(p, 'in head', t);
					return;
				}
				if (name !== 'body' && name !== 'html' && name !== 'br') return;
			}
			open_element(p, 'body');
			p.mode = 'in body';
			process(p, t);
			return;
		}
		case 'in body':
			in_body(p, t);
			return;
		case 'text': {
			if (type === 'text') {
				put_text(p, t.data);
				return;
			}
			const e = top_of(p);
			if (type === 'eof') {
				if (is_html(e, 'script')) {
					e.$started = true;
					e.$unclosed = true;
				}
				pop(p);
				p.mode = p.back;
				process(p, t);
				return;
			}
			p.reader.mode = 'data';
			p.mode = p.back;
			pop(p);
			if (is_html(e, 'script')) {
				if (p.live) parsed_script(p, e);
			} else if (is_html(e, 'style') && p.live) $checkpoint();
			return;
		}
		case 'in table': {
			if (type === 'text' && table_parts[top_of(p).$local] === true && top_of(p).$ns === HTML) {
				p.table_text = '';
				p.back_table = p.mode;
				p.mode = 'in table text';
				process(p, t);
				return;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start')
				switch (name) {
					case 'caption':
						clear_to(p, table_context);
						$push(p.formats, MARKER);
						open_element(p, name, t.attrs);
						p.mode = 'in caption';
						return;
					case 'colgroup':
						clear_to(p, table_context);
						open_element(p, name, t.attrs);
						p.mode = 'in column group';
						return;
					case 'col':
						clear_to(p, table_context);
						open_element(p, 'colgroup');
						again('in column group');
						return;
					case 'tbody':
					case 'tfoot':
					case 'thead':
						clear_to(p, table_context);
						open_element(p, name, t.attrs);
						p.mode = 'in table body';
						return;
					case 'td':
					case 'th':
					case 'tr':
						clear_to(p, table_context);
						open_element(p, 'tbody');
						again('in table body');
						return;
					case 'table':
						if (!in_table_scope(p, 'table')) return;
						pop_until(p, 'table');
						reset_mode(p);
						process(p, t);
						return;
					case 'style':
					case 'script':
					case 'template':
						by_mode(p, 'in head', t);
						return;
					case 'input': {
						let hidden = false;
						for (let i = 0; i < t.attrs.length; i++)
							if (t.attrs[i][0] === 'type' && ascii_lower(t.attrs[i][1]) === 'hidden') hidden = true;
						if (hidden) {
							open_element(p, name, t.attrs);
							pop(p);
							return;
						}
						break;
					}
					case 'form':
						if (has_open(p, 'template') || p.form !== null) return;
						p.form = open_element(p, name, t.attrs);
						pop(p);
						return;
				}
			if (type === 'end') {
				if (name === 'table') {
					if (!in_table_scope(p, 'table')) return;
					pop_until(p, 'table');
					reset_mode(p);
					return;
				}
				if (name === 'body' || name === 'html' || (ignored_in_body[name] === true && name !== 'head' && name !== 'frame')) return;
				if (name === 'template') {
					by_mode(p, 'in head', t);
					return;
				}
			}
			if (type === 'eof') {
				in_body(p, t);
				return;
			}
			p.foster = true;
			in_body(p, t);
			p.foster = false;
			return;
		}
		case 'in table text': {
			if (type === 'text') {
				let s = t.data;
				if (!t.raw && $indexOf(s, '\0', 0) >= 0) s = joined(split(s, '\0'), '');
				p.table_text += s;
				return;
			}
			const s = p.table_text;
			p.table_text = undefined;
			if (s !== '') {
				if (all_space(s)) put_text(p, s);
				else {
					p.foster = true;
					in_body(p, text_token(s));
					p.foster = false;
				}
			}
			again(p.back_table);
			return;
		}
		case 'in caption': {
			if (
				(type === 'end' && (name === 'caption' || name === 'table')) ||
				(type === 'start' &&
					(cells[name] === true ||
						bodies[name] === true ||
						name === 'caption' ||
						name === 'col' ||
						name === 'colgroup' ||
						name === 'tr'))
			) {
				if (!in_table_scope(p, 'caption')) return;
				imply_end(p);
				pop_until(p, 'caption');
				clear_formats(p);
				p.mode = 'in table';
				if (type === 'start' || name === 'table') process(p, t);
				return;
			}
			if (
				type === 'end' &&
				(name === 'body' ||
					name === 'html' ||
					name === 'col' ||
					name === 'colgroup' ||
					cells[name] === true ||
					bodies[name] === true ||
					name === 'tr')
			)
				return;
			in_body(p, t);
			return;
		}
		case 'in column group': {
			if (type === 'text') {
				const rest = split_space(t, (s) => put_text(p, s));
				if (rest === null) return;
				t = rest;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start') {
				if (name === 'html') {
					in_body(p, t);
					return;
				}
				if (name === 'col') {
					open_element(p, name, t.attrs);
					pop(p);
					return;
				}
				if (name === 'template') {
					by_mode(p, 'in head', t);
					return;
				}
			}
			if (type === 'end') {
				if (name === 'colgroup') {
					if (!is_html(top_of(p), 'colgroup')) return;
					pop(p);
					p.mode = 'in table';
					return;
				}
				if (name === 'col') return;
				if (name === 'template') {
					by_mode(p, 'in head', t);
					return;
				}
			}
			if (type === 'eof') {
				in_body(p, t);
				return;
			}
			if (!is_html(top_of(p), 'colgroup')) return;
			pop(p);
			again('in table');
			return;
		}
		case 'in table body': {
			if (type === 'start' && name === 'tr') {
				clear_to(p, body_context);
				open_element(p, name, t.attrs);
				p.mode = 'in row';
				return;
			}
			if (type === 'start' && cells[name] === true) {
				clear_to(p, body_context);
				open_element(p, 'tr');
				again('in row');
				return;
			}
			if (type === 'end' && bodies[name] === true) {
				if (!in_table_scope(p, name)) return;
				clear_to(p, body_context);
				pop(p);
				p.mode = 'in table';
				return;
			}
			if (
				(type === 'start' && (name === 'caption' || name === 'col' || name === 'colgroup' || bodies[name] === true)) ||
				(type === 'end' && name === 'table')
			) {
				if (!in_table_scope(p, bodies)) return;
				clear_to(p, body_context);
				pop(p);
				again('in table');
				return;
			}
			if (
				type === 'end' &&
				(name === 'body' ||
					name === 'caption' ||
					name === 'col' ||
					name === 'colgroup' ||
					name === 'html' ||
					cells[name] === true ||
					name === 'tr')
			)
				return;
			by_mode(p, 'in table', t);
			return;
		}
		case 'in row': {
			if (type === 'start' && cells[name] === true) {
				clear_to(p, row_context);
				open_element(p, name, t.attrs);
				p.mode = 'in cell';
				$push(p.formats, MARKER);
				return;
			}
			const close = () => {
				clear_to(p, row_context);
				pop(p);
				p.mode = 'in table body';
			};
			if (type === 'end' && name === 'tr') {
				if (in_table_scope(p, 'tr')) close();
				return;
			}
			if (
				(type === 'start' &&
					(name === 'caption' || name === 'col' || name === 'colgroup' || bodies[name] === true || name === 'tr')) ||
				(type === 'end' && name === 'table')
			) {
				if (!in_table_scope(p, 'tr')) return;
				close();
				process(p, t);
				return;
			}
			if (type === 'end' && bodies[name] === true) {
				if (!in_table_scope(p, name) || !in_table_scope(p, 'tr')) return;
				close();
				process(p, t);
				return;
			}
			if (
				type === 'end' &&
				(name === 'body' ||
					name === 'caption' ||
					name === 'col' ||
					name === 'colgroup' ||
					name === 'html' ||
					cells[name] === true)
			)
				return;
			by_mode(p, 'in table', t);
			return;
		}
		case 'in cell': {
			if (type === 'end' && cells[name] === true) {
				if (!in_table_scope(p, name)) return;
				imply_end(p);
				pop_until(p, name);
				clear_formats(p);
				p.mode = 'in row';
				return;
			}
			const close = () => {
				imply_end(p);
				pop_until(p, cells);
				clear_formats(p);
				p.mode = 'in row';
			};
			if (
				type === 'start' &&
				(name === 'caption' ||
					name === 'col' ||
					name === 'colgroup' ||
					bodies[name] === true ||
					cells[name] === true ||
					name === 'tr')
			) {
				if (!in_table_scope(p, cells)) return;
				close();
				process(p, t);
				return;
			}
			if (type === 'end' && (name === 'body' || name === 'caption' || name === 'col' || name === 'colgroup' || name === 'html'))
				return;
			if (type === 'end' && (name === 'table' || bodies[name] === true || name === 'tr')) {
				if (!in_table_scope(p, name)) return;
				close();
				process(p, t);
				return;
			}
			in_body(p, t);
			return;
		}
		case 'in template': {
			if (type === 'text' || type === 'comment' || type === 'instruction' || type === 'doctype') {
				in_body(p, t);
				return;
			}
			if (type === 'start') {
				if (
					head_things[name] === true ||
					raw_things[name] === true ||
					name === 'script' ||
					name === 'template' ||
					name === 'title'
				) {
					by_mode(p, 'in head', t);
					return;
				}
				const m =
					name === 'caption' || name === 'colgroup' || bodies[name] === true
						? 'in table'
						: name === 'col'
							? 'in column group'
							: name === 'tr'
								? 'in table body'
								: cells[name] === true
									? 'in row'
									: 'in body';
				p.templates[p.templates.length - 1] = m;
				again(m);
				return;
			}
			if (type === 'end') {
				if (name === 'template') by_mode(p, 'in head', t);
				return;
			}
			if (!has_open(p, 'template')) {
				p.stopped = true;
				return;
			}
			pop_until(p, 'template');
			clear_formats(p);
			$pop(p.templates);
			reset_mode(p);
			process(p, t);
			return;
		}
		case 'after body': {
			if (type === 'text' && all_space(t.data)) {
				in_body(p, t);
				return;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t, p.open[0]);
				return;
			}
			if (type === 'doctype') return;
			if (type === 'start' && name === 'html') {
				in_body(p, t);
				return;
			}
			if (type === 'end' && name === 'html') {
				if (p.context === null) p.mode = 'after after body';
				return;
			}
			if (type === 'eof') {
				p.stopped = true;
				return;
			}
			again('in body');
			return;
		}
		case 'in frameset': {
			if (type === 'text') {
				const s = only_space(t.data);
				if (s !== '') put_text(p, s);
				return;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t);
				return;
			}
			if (type === 'start') {
				if (name === 'html') in_body(p, t);
				else if (name === 'frameset') open_element(p, name, t.attrs);
				else if (name === 'frame') {
					open_element(p, name, t.attrs);
					pop(p);
				} else if (name === 'noframes') by_mode(p, 'in head', t);
				return;
			}
			if (type === 'end' && name === 'frameset') {
				if (p.open.length === 1) return;
				pop(p);
				if (p.context === null && !is_html(top_of(p), 'frameset')) p.mode = 'after frameset';
				return;
			}
			if (type === 'eof') p.stopped = true;
			return;
		}
		case 'after frameset':
		case 'after after frameset': {
			if (type === 'text') {
				const s = only_space(t.data);
				if (s !== '') put_text(p, s);
				return;
			}
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t, mode === 'after frameset' ? undefined : p.document);
				return;
			}
			if (type === 'start' && name === 'html') {
				in_body(p, t);
				return;
			}
			if (type === 'end' && name === 'html' && mode === 'after frameset') {
				p.mode = 'after after frameset';
				return;
			}
			if (type === 'start' && name === 'noframes') {
				by_mode(p, 'in head', t);
				return;
			}
			if (type === 'eof') p.stopped = true;
			return;
		}
		case 'after after body': {
			if (type === 'comment' || type === 'instruction') {
				put_note(p, t, p.document);
				return;
			}
			if (type === 'doctype' || (type === 'text' && all_space(t.data)) || (type === 'start' && name === 'html')) {
				if (type !== 'doctype') in_body(p, t);
				return;
			}
			if (type === 'eof') {
				p.stopped = true;
				return;
			}
			again('in body');
		}
	}
}
const quirky_ids = words(
	"+//silmaril//dtd_html_pro_v0r11_19970101// -//as//dtd_html_3.0_aswedit_+_extensions// -//advasoft_ltd//dtd_html_3.0_aswedit_+_extensions// -//ietf//dtd_html_2.0_level_1// -//ietf//dtd_html_2.0_level_2// -//ietf//dtd_html_2.0_strict_level_1// -//ietf//dtd_html_2.0_strict_level_2// -//ietf//dtd_html_2.0_strict// -//ietf//dtd_html_2.0// -//ietf//dtd_html_2.1e// -//ietf//dtd_html_3.0// -//ietf//dtd_html_3.2_final// -//ietf//dtd_html_3.2// -//ietf//dtd_html_3// -//ietf//dtd_html_level_0// -//ietf//dtd_html_level_1// -//ietf//dtd_html_level_2// -//ietf//dtd_html_level_3// -//ietf//dtd_html_strict_level_0// -//ietf//dtd_html_strict_level_1// -//ietf//dtd_html_strict_level_2// -//ietf//dtd_html_strict_level_3// -//ietf//dtd_html_strict// -//ietf//dtd_html// -//metrius//dtd_metrius_presentational// -//microsoft//dtd_internet_explorer_2.0_html_strict// -//microsoft//dtd_internet_explorer_2.0_html// -//microsoft//dtd_internet_explorer_2.0_tables// -//microsoft//dtd_internet_explorer_3.0_html_strict// -//microsoft//dtd_internet_explorer_3.0_html// -//microsoft//dtd_internet_explorer_3.0_tables// -//netscape_comm._corp.//dtd_html// -//netscape_comm._corp.//dtd_strict_html// -//o'reilly_and_associates//dtd_html_2.0// -//o'reilly_and_associates//dtd_html_extended_1.0// -//o'reilly_and_associates//dtd_html_extended_relaxed_1.0// -//sq//dtd_html_2.0_hotmetal_+_extensions// -//softquad_software//dtd_hotmetal_pro_6.0::19990601::extensions_to_html_4.0// -//softquad//dtd_hotmetal_pro_4.0::19971010::extensions_to_html_4.0// -//spyglass//dtd_html_2.0_extended// -//sun_microsystems_corp.//dtd_hotjava_html// -//sun_microsystems_corp.//dtd_hotjava_strict_html// -//w3c//dtd_html_3_1995-03-24// -//w3c//dtd_html_3.2_draft// -//w3c//dtd_html_3.2_final// -//w3c//dtd_html_3.2// -//w3c//dtd_html_3.2s_draft// -//w3c//dtd_html_4.0_frameset// -//w3c//dtd_html_4.0_transitional// -//w3c//dtd_html_experimental_19960712// -//w3c//dtd_html_experimental_970421// -//w3c//dtd_w3_html// -//w3o//dtd_w3_html_3.0// -//webtechs//dtd_mozilla_html_2.0// -//webtechs//dtd_mozilla_html//"
);
function is_quirky(t) {
	if (t.quirks || t.name !== 'html') return true;
	const id = t.public_id === null ? null : joined(split(ascii_lower(t.public_id), ' '), '_'),
		system = t.system_id === null ? null : ascii_lower(t.system_id);
	if (system === 'http://www.ibm.com/data/dtd/v11/ibmxhtml1-transitional.dtd') return true;
	if (id === null) return false;
	if (id === '-//w3o//dtd_w3_html_strict_3.0//en//' || id === '-/w3c/dtd_html_4.0_transitional/en' || id === 'html') return true;
	if (
		system === null &&
		(starts_with(id, '-//w3c//dtd_html_4.01_frameset//') || starts_with(id, '-//w3c//dtd_html_4.01_transitional//'))
	)
		return true;
	for (let i = 0; i < quirky_ids.length; i++) if (starts_with(id, quirky_ids[i])) return true;
	return false;
}
function open_template(p, t) {
	$push(p.formats, MARKER);
	p.frameset_ok = false;
	p.mode = 'in template';
	$push(p.templates, 'in template');
	let mode;
	const says = { __proto__: null };
	for (let i = 0; i < t.attrs.length; i++) says[t.attrs[i][0]] = t.attrs[i][1];
	if (says.shadowrootmode !== undefined) {
		const low = ascii_lower(says.shadowrootmode);
		if (low === 'open' || low === 'closed') mode = low;
	}
	const at = place_for(p),
		host = at.parent;
	if (
		mode === undefined ||
		!p.shadows ||
		(p.context !== null && p.open.length === 1) ||
		host.$node !== 1 ||
		(p.config !== undefined && !keeps_shadow_template(p.config, host))
	) {
		open_element(p, 'template', t.attrs);
		return;
	}
	const e = make_for(p, 'template', t.attrs, HTML, host);
	const manual = ascii_lower(says.shadowrootslotassignment ?? '') === 'manual' ? 'manual' : 'named';
	if (host.$shadow !== null || host.$ns !== HTML || (shadow_hosts[host.$local] !== true && !valid_custom_name(host.$local))) {
		put_at(p, e, at);
		$push(p.open, e);
		return;
	}
	const d = definition_of(host);
	if (d !== null && !d.$shadow_allowed) {
		put_at(p, e, at);
		$push(p.open, e);
		return;
	}
	const s = attach_shadow(
		host,
		mode,
		says.shadowrootclonable !== undefined,
		says.shadowrootserializable !== undefined,
		says.shadowrootdelegatesfocus !== undefined,
		manual
	);
	if (says.shadowrootcustomelementregistry !== undefined) keep_null(s);
	s.$declarative = true;
	s.$for_internals = true;
	e.$content = s;
	$push(p.open, e);
}

/** What may be in a select, as it was until lately. */
const plain_select_takes = set_of('option optgroup hr select script template input keygen textarea');
function in_body(p, t) {
	const { type } = t,
		name = type === 'start' || type === 'end' ? t.name : '';
	if (
		page.old?.plain_select === true &&
		(type === 'start' || type === 'end') &&
		!plain_select_takes[name] &&
		(in_scope(p, 'select') || is_html(p.context, 'select'))
	)
		return;
	switch (type) {
		case 'text': {
			let s = t.data;
			if (!t.raw && $indexOf(s, '\0', 0) >= 0) s = joined(split(s, '\0'), '');
			if (s === '') return;
			open_formats(p);
			put_text(p, s);
			if (!all_space(s)) p.frameset_ok = false;
			return;
		}
		case 'comment':
		case 'instruction':
			put_note(p, t);
			return;
		case 'doctype':
			return;
		case 'eof':
			if (p.templates.length > 0) {
				by_mode(p, 'in template', t);
				return;
			}
			p.stopped = true;
			return;
		case 'end':
			end_in_body(p, t);
			return;
	}
	if (head_things[name] === true || raw_things[name] === true || name === 'script' || name === 'template' || name === 'title') {
		by_mode(p, 'in head', t);
		return;
	}
	if (blocks_start[name] === true) {
		close_p(p);
		open_element(p, name, t.attrs);
		return;
	}
	if (heading[name] === true) {
		close_p(p);
		if (heading[top_of(p).$local] === true && top_of(p).$ns === HTML) pop(p);
		open_element(p, name, t.attrs);
		return;
	}
	if (formatting[name] === true && name !== 'a' && name !== 'nobr') {
		open_formats(p);
		push_format(p, open_element(p, name, t.attrs));
		return;
	}
	if (void_like[name] === true) {
		open_formats(p);
		open_element(p, name, t.attrs);
		pop(p);
		p.frameset_ok = false;
		return;
	}
	if (ignored_in_body[name] === true) return;
	switch (name) {
		case 'html': {
			if (has_open(p, 'template')) return;
			const e = p.open[0];
			for (let i = 0; i < t.attrs.length; i++)
				if (!has_attribute(e, t.attrs[i][0])) set_attribute(e, t.attrs[i][0], t.attrs[i][1]);
			return;
		}
		case 'body': {
			if (p.open.length < 2 || !is_html(p.open[1], 'body') || has_open(p, 'template')) return;
			p.frameset_ok = false;
			const e = p.open[1];
			for (let i = 0; i < t.attrs.length; i++)
				if (!has_attribute(e, t.attrs[i][0])) set_attribute(e, t.attrs[i][0], t.attrs[i][1]);
			return;
		}
		case 'frameset': {
			if (p.open.length < 2 || !is_html(p.open[1], 'body') || !p.frameset_ok) return;
			if (p.open[1].$parent !== null) remove(p.open[1]);
			while (p.open.length > 1) pop(p);
			open_element(p, name, t.attrs);
			p.mode = 'in frameset';
			return;
		}
		case 'pre':
		case 'listing':
			close_p(p);
			open_element(p, name, t.attrs);
			p.skip_line = true;
			p.frameset_ok = false;
			return;
		case 'form': {
			if (p.form !== null && !has_open(p, 'template')) return;
			close_p(p);
			const e = open_element(p, name, t.attrs);
			if (!has_open(p, 'template')) p.form = e;
			return;
		}
		case 'li': {
			p.frameset_ok = false;
			for (let i = p.open.length - 1; i >= 0; i--) {
				const e = p.open[i];
				if (is_html(e, 'li')) {
					imply_end(p, 'li');
					pop_until(p, 'li');
					break;
				}
				if (is_special_element(e) && !(e.$ns === HTML && (e.$local === 'address' || e.$local === 'div' || e.$local === 'p')))
					break;
			}
			close_p(p);
			open_element(p, name, t.attrs);
			return;
		}
		case 'dd':
		case 'dt': {
			p.frameset_ok = false;
			for (let i = p.open.length - 1; i >= 0; i--) {
				const e = p.open[i];
				if (is_html(e, 'dd') || is_html(e, 'dt')) {
					const n = e.$local;
					imply_end(p, n);
					pop_until(p, n);
					break;
				}
				if (is_special_element(e) && !(e.$ns === HTML && (e.$local === 'address' || e.$local === 'div' || e.$local === 'p')))
					break;
			}
			close_p(p);
			open_element(p, name, t.attrs);
			return;
		}
		case 'plaintext':
			close_p(p);
			open_element(p, name, t.attrs);
			p.reader.mode = 'plaintext';
			return;
		case 'button':
			if (in_scope(p, 'button')) {
				imply_end(p);
				pop_until(p, 'button');
			}
			open_formats(p);
			open_element(p, name, t.attrs);
			p.frameset_ok = false;
			return;
		case 'a': {
			const old = format_named(p, 'a');
			if (old !== null) {
				adopt_formats(p, 'a');
				drop_format(p, old);
				const at = place_of(p.open, old);
				if (at >= 0) take_out(p.open, at);
			}
			open_formats(p);
			push_format(p, open_element(p, name, t.attrs));
			return;
		}
		case 'nobr':
			open_formats(p);
			if (in_scope(p, 'nobr')) {
				adopt_formats(p, 'nobr');
				open_formats(p);
			}
			push_format(p, open_element(p, name, t.attrs));
			return;
		case 'applet':
		case 'marquee':
		case 'object':
			open_formats(p);
			open_element(p, name, t.attrs);
			$push(p.formats, MARKER);
			p.frameset_ok = false;
			return;
		case 'table':
			if (p.document.$mode_name !== 'BackCompat') close_p(p);
			open_element(p, name, t.attrs);
			p.frameset_ok = false;
			p.mode = 'in table';
			return;
		case 'image':
			t.name = 'img';
			in_body(p, t);
			return;
		case 'input': {
			if (is_html(p.context, 'select')) return;
			if (in_scope(p, 'select')) pop_until(p, 'select');
			open_formats(p);
			open_element(p, name, t.attrs);
			pop(p);
			let hidden = false;
			for (let i = 0; i < t.attrs.length; i++)
				if (t.attrs[i][0] === 'type' && ascii_lower(t.attrs[i][1]) === 'hidden') hidden = true;
			if (!hidden) p.frameset_ok = false;
			return;
		}
		case 'param':
		case 'source':
		case 'track':
			open_element(p, name, t.attrs);
			pop(p);
			return;
		case 'hr':
			close_p(p);
			if (in_scope(p, 'select')) imply_end(p);
			open_element(p, name, t.attrs);
			pop(p);
			p.frameset_ok = false;
			return;
		case 'textarea':
			raw_text(p, t, 'rcdata');
			p.skip_line = true;
			p.frameset_ok = false;
			return;
		case 'xmp':
			close_p(p);
			open_formats(p);
			p.frameset_ok = false;
			raw_text(p, t, 'rawtext');
			return;
		case 'iframe':
			p.frameset_ok = false;
			raw_text(p, t, 'rawtext');
			return;
		case 'noembed':
			raw_text(p, t, 'rawtext');
			return;
		case 'noscript':
			if (p.scripting) {
				raw_text(p, t, 'rawtext');
				return;
			}
			break;
		case 'select': {
			if (is_html(p.context, 'select')) return;
			if (in_scope(p, 'select')) {
				pop_until(p, 'select');
				return;
			}
			open_formats(p);
			open_element(p, name, t.attrs);
			p.frameset_ok = false;
			return;
		}
		case 'option':
			if (in_scope(p, 'select')) imply_end(p, 'optgroup');
			else if (is_html(top_of(p), 'option')) pop(p);
			open_formats(p);
			open_element(p, name, t.attrs);
			return;
		case 'optgroup':
			if (in_scope(p, 'select')) imply_end(p);
			else if (is_html(top_of(p), 'option')) pop(p);
			open_formats(p);
			open_element(p, name, t.attrs);
			return;
		case 'rb':
		case 'rtc':
			if (in_scope(p, 'ruby')) imply_end(p);
			open_element(p, name, t.attrs);
			return;
		case 'rp':
		case 'rt':
			if (in_scope(p, 'ruby')) imply_end(p, 'rtc');
			open_element(p, name, t.attrs);
			return;
		case 'math':
		case 'svg': {
			open_formats(p);
			const ns = name === 'math' ? MATHML : SVG;
			open_element(p, name, foreign_attributes(t.attrs, ns), ns);
			if (t.self_closing) pop(p);
			return;
		}
	}
	open_formats(p);
	open_element(p, name, t.attrs);
}
function end_in_body(p, t) {
	const { name } = t;
	if (blocks_end[name] === true) {
		if (!in_scope(p, name)) return;
		imply_end(p);
		pop_until(p, name);
		return;
	}
	if (heading[name] === true) {
		if (!in_scope(p, heading)) return;
		imply_end(p);
		pop_until(p, heading);
		return;
	}
	if (formatting[name] === true) {
		if (!adopt_formats(p, name)) any_end(p, name);
		return;
	}
	switch (name) {
		case 'template':
			by_mode(p, 'in head', t);
			return;
		case 'body':
		case 'html':
			if (!in_scope(p, 'body')) return;
			p.mode = 'after body';
			if (name === 'html') process(p, t);
			return;
		case 'form': {
			if (has_open(p, 'template')) {
				if (!in_scope(p, 'form')) return;
				imply_end(p);
				pop_until(p, 'form');
				return;
			}
			const f = p.form;
			p.form = null;
			if (f === null || !in_scope(p, f)) return;
			imply_end(p);
			const at = place_of(p.open, f);
			if (at >= 0) take_out(p.open, at);
			return;
		}
		case 'p':
			if (!in_scope(p, 'p', 'button')) open_element(p, 'p');
			close_p(p);
			return;
		case 'li':
			if (!in_scope(p, 'li', 'list')) return;
			imply_end(p, 'li');
			pop_until(p, 'li');
			return;
		case 'dd':
		case 'dt':
			if (!in_scope(p, name)) return;
			imply_end(p, name);
			pop_until(p, name);
			return;
		case 'applet':
		case 'marquee':
		case 'object':
			if (!in_scope(p, name)) return;
			imply_end(p);
			pop_until(p, name);
			clear_formats(p);
			return;
		case 'br':
			open_formats(p);
			open_element(p, 'br');
			pop(p);
			p.frameset_ok = false;
			return;
	}
	any_end(p, name);
}
function any_end(p, name) {
	for (let i = p.open.length - 1; i >= 0; i--) {
		const e = p.open[i];
		if (is_html(e, name)) {
			imply_end(p, name);
			while (p.open.length > i) pop(p);
			return;
		}
		if (is_special_element(e)) return;
	}
}

// SVG and MathML in HTML

const breaks_out = set_of(
	'b big blockquote body br center code dd div dl dt em embed h1 h2 h3 h4 h5 h6 head hr i img li listing menu meta nobr ol p pre ruby s small span strong strike sub sup table tt u ul var'
);
const mixed_case = (s) => {
	const o = { __proto__: null },
		list = words(s);
	for (let i = 0; i < list.length; i++) o[ascii_lower(list[i])] = list[i];
	return o;
};
const svg_tags = mixed_case(
	'altGlyph altGlyphDef altGlyphItem animateColor animateMotion animateTransform clipPath feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence foreignObject glyphRef linearGradient radialGradient textPath'
);
const svg_attributes = mixed_case(
	'attributeName attributeType baseFrequency baseProfile calcMode clipPathUnits diffuseConstant edgeMode filterUnits glyphRef gradientTransform gradientUnits kernelMatrix kernelUnitLength keyPoints keySplines keyTimes lengthAdjust limitingConeAngle markerHeight markerUnits markerWidth maskContentUnits maskUnits numOctaves pathLength patternContentUnits patternTransform patternUnits pointsAtX pointsAtY pointsAtZ preserveAlpha preserveAspectRatio primitiveUnits refX refY repeatCount repeatDur requiredExtensions requiredFeatures specularConstant specularExponent spreadMethod startOffset stdDeviation stitchTiles surfaceScale systemLanguage tableValues targetX targetY textLength viewBox viewTarget xChannelSelector yChannelSelector zoomAndPan'
);
const with_namespace = { __proto__: null };
for (const n of ['actuate', 'arcrole', 'href', 'role', 'show', 'title', 'type'])
	with_namespace[`xlink:${n}`] = [XLINK, 'xlink', n];
with_namespace['xml:lang'] = [XML, 'xml', 'lang'];
with_namespace['xml:space'] = [XML, 'xml', 'space'];
with_namespace.xmlns = [XMLNS, null, 'xmlns'];
with_namespace['xmlns:xlink'] = [XMLNS, 'xmlns', 'xlink'];
/** Each attribute as [name, value, namespace, prefix, local name]. */
function foreign_attributes(attrs, ns) {
	const out = [];
	for (let i = 0; i < attrs.length; i++) {
		const x8 = attrs[i],
			name = x8[0],
			value = x8[1],
			n = with_namespace[name];
		if (n !== undefined) $push(out, [name, value, n[0], n[1], n[2]]);
		else
			$push(out, [
				ns === SVG ? (svg_attributes[name] ?? name) : ns === MATHML && name === 'definitionurl' ? 'definitionURL' : name,
				value
			]);
	}
	return out;
}
function in_foreign(p, t) {
	const { type } = t;
	if (type === 'text') {
		const s = without_nul(t.data);
		put_text(p, s);
		if (!all_space(t.data) && !all_space(joined(split(t.data, '\0'), ''))) p.frameset_ok = false;
		return;
	}
	if (type === 'comment' || type === 'instruction') {
		put_note(p, t);
		return;
	}
	if (type === 'doctype') return;
	const { name } = t;
	if (type === 'start' || name === 'br' || name === 'p') {
		let out = breaks_out[name] === true;
		if (name === 'font')
			for (let i = 0; i < t.attrs.length; i++)
				if (t.attrs[i][0] === 'color' || t.attrs[i][0] === 'face' || t.attrs[i][0] === 'size') out = true;
		if (out) {
			for (;;) {
				const e = top_of(p);
				if (e.$ns === HTML || is_text_point(e) || is_html_point(e) || p.open.length === 1) break;
				pop(p);
			}
			by_mode(p, p.mode, t);
			return;
		}
		if (type === 'start') {
			const { $ns: ns } = adjusted(p),
				e = open_element(p, ns === SVG ? (svg_tags[name] ?? name) : name, foreign_attributes(t.attrs, ns), ns);
			if (t.self_closing) {
				pop(p);
				if (ns === SVG && name === 'script' && p.live) parsed_script(p, e);
			}
			return;
		}
	}
	const top = top_of(p);
	if (name === 'script' && top.$ns === SVG && top.$local === 'script') {
		pop(p);
		if (p.live) parsed_script(p, top);
		return;
	}
	for (let i = p.open.length - 1; i > 0; i--) {
		const e = p.open[i];
		if (e.$ns === HTML) {
			by_mode(p, p.mode, t);
			return;
		}
		if (ascii_lower(e.$local) === name) {
			while (p.open.length > i) pop(p);
			return;
		}
	}
}

// Whole documents and parts of them

/** A document made from text. No script in it runs. */
function parse_document(html, shadows, config = undefined) {
	const d = new_document(Document, 'text/html', true),
		p = new_parser(d, html, false);
	d.$origin = page.document?.$origin;
	p.shadows = d.$shadows = shadows;
	p.config = config;
	run_parser(p);
	if (config !== undefined) sanitize(d, config);
	return d;
}
/** Leaves out what does not go through, and lets the scripts run that may. */
function finish_fragment(f, how) {
	if (how.config !== undefined) sanitize(f, how.config);
	if (how.run)
		for (let x = f; x !== null; x = following(x, f))
			// Scripts of SVG stay as they are in Chrome.
			if (is_html(x, 'script')) {
				x.$started = x.$unclosed === true;
				x.$from_parser = false;
			}
}
/** Makes a fragment out of text, as it would be read inside of `context`. `how` says what is left out of it and whether scripts run. */
function parse_fragment(html, context, shadows = false, around = context, how = undefined) {
	const target = is_html(context, 'template') ? context.$content.$document : context.$document;
	const f = new_fragment(target);
	if (!shadows && !document_of(context).$html) {
		parse_xml_fragment(html, context, f, is_html(context, 'template') ? null : customs_of(around));
		if (how !== undefined) finish_fragment(f, how);
		return f;
	}
	// Plain text is what most of these are.
	if (html === '' && !is_html(context, 'html')) return f;
	const special = context.$ns === HTML ? raw_contexts[context.$local] : undefined;
	if (
		special === undefined &&
		context.$ns === HTML &&
		special_names[context.$local] !== true &&
		$indexOf(html, '<', 0) < 0 &&
		$indexOf(html, '&', 0) < 0 &&
		$indexOf(html, '\0', 0) < 0 &&
		$indexOf(html, '\r', 0) < 0
	) {
		insert(new_text(target, html), f, null);
		return f;
	}
	const p = new_parser(document_of(context), html, target === page.document),
		root = plain_element(target, HTML, null, 'html');
	if (!is_html(context, 'template')) set_customs(root, customs_of(around));
	p.context = context;
	p.shadows = shadows;
	p.config = how?.config;
	if (special !== undefined && (special !== 'noscript' || p.scripting)) {
		p.reader.mode = special === 'noscript' ? 'rawtext' : special;
		p.reader.last = context.$local;
		if (special === 'rcdata' || special === 'rawtext' || special === 'script' || special === 'noscript') p.reader.last = '\0';
	}
	$push(p.open, root);
	if (is_html(context, 'template')) $push(p.templates, 'in template');
	reset_mode(p);
	for (let n = context; n !== null; n = parent_element(n))
		if (is_html(n, 'form')) {
			p.form = n;
			break;
		}
	run_parser(p);
	const nodes = children_of(root);
	for (let i = 0; i < nodes.length; i++) {
		unlink(nodes[i]);
		link(nodes[i], f, null);
	}
	if (how !== undefined) finish_fragment(f, how);
	// What the page defined is that also where it is not in the document yet, but not in a template.
	if (page.has_customs) for (let x = f; x !== null; x = following(x, f)) if (x.$node === 1) try_upgrade(x);
	return f;
}
const raw_contexts = {
	__proto__: null,
	title: 'rcdata',
	textarea: 'rcdata',
	style: 'rawtext',
	xmp: 'rawtext',
	iframe: 'rawtext',
	noembed: 'rawtext',
	noframes: 'rawtext',
	script: 'script',
	noscript: 'noscript',
	plaintext: 'plaintext'
};

// Back to text

const void_names = set_of('area base basefont bgsound br col embed frame hr img input keygen link meta param source track wbr'),
	raw_out = set_of('style script xmp iframe noembed noframes plaintext');
function escape_html(s, attribute) {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i),
			r =
				c === 38
					? '&amp;'
					: c === 160
						? '&nbsp;'
						: c === 60
							? '&lt;'
							: c === 62
								? '&gt;'
								: attribute && c === 34
									? '&quot;'
									: undefined;
		if (r !== undefined) {
			out += $sub(s, from, i) + r;
			from = i + 1;
		}
	}
	return from === 0 ? s : out + $sub(s, from, s.length);
}
const attribute_shown = (a) =>
	a.$ns === null
		? a.$local
		: a.$ns === XML
			? `xml:${a.$local}`
			: a.$ns === XMLNS
				? a.$local === 'xmlns'
					? 'xmlns'
					: `xmlns:${a.$local}`
				: a.$ns === XLINK
					? `xlink:${a.$local}`
					: full_name(a);
function html_of(n, outer = false, shadows = undefined, d = document_of(n)) {
	if (!d.$html) return xml_of(n, !outer, true);
	if (outer) return node_html(n, shadows);
	return is_html(n) && void_names[n.$local] === true ? '' : children_html(n, shadows);
}
/** Whether a shadow root has another registry than its document would give it. */
const says_customs = (s) => {
	const r = customs_of(s);
	return r === null ? customs_of(s.$document) !== null : is_scoped(r);
};
function children_html(n, shadows) {
	let out = '';
	if (
		shadows !== undefined &&
		n.$node === 1 &&
		n.$shadow !== null &&
		((shadows.all && n.$shadow.$serializable) || has(shadows.roots, n.$shadow))
	) {
		const s = n.$shadow;
		out += `<template shadowrootmode="${s.$mode}"${s.$delegates ? ' shadowrootdelegatesfocus=""' : ''}${s.$serializable ? ' shadowrootserializable=""' : ''}${s.$assignment === 'manual' ? ' shadowrootslotassignment="manual"' : ''}${s.$clonable ? ' shadowrootclonable=""' : ''}${says_customs(s) ? ' shadowrootcustomelementregistry=""' : ''}>${children_html(s, shadows)}</template>`;
	}
	if (is_html(n, 'template')) n = n.$content;
	for (let c = n.$first; c !== null; c = c.$after) out += node_html(c, shadows);
	return out;
}
function node_html(n, shadows) {
	switch (n.$node) {
		case 1: {
			const name = n.$ns === HTML || n.$ns === SVG || n.$ns === MATHML ? n.$local : full_name(n);
			let out = `<${name}`;
			if (n.$is !== null && !has_attribute(n, 'is')) out += ` is="${escape_html(n.$is, true)}"`;
			for (let i = 0; i < n.$attrs.length; i++)
				out += ` ${attribute_shown(n.$attrs[i])}="${escape_html(n.$attrs[i].$value, true)}"`;
			out += '>';
			return n.$ns === HTML && void_names[n.$local] === true ? out : `${out}${children_html(n, shadows)}</${name}>`;
		}
		case 3:
		case 4: {
			const p = n.$parent;
			return p !== null &&
				p.$node === 1 &&
				p.$ns === HTML &&
				(raw_out[p.$local] === true || (p.$local === 'noscript' && p.$document === page.document))
				? n.$data
				: escape_html(n.$data, false);
		}
		case 7:
			return `<?${n.$target_name} ${n.$data}${n.$document.$html ? '?' : ''}>`;
		case 8:
			return `<!--${n.$data}-->`;
		case 10:
			return `<!DOCTYPE ${n.$name}>`;
		default:
			return children_html(n, shadows);
	}
}
function html_with_shadows(n, options) {
	options = dictionary(options);
	const all = !!options.serializableShadowRoots,
		roots =
			options.shadowRoots === undefined
				? []
				: sequence(options.shadowRoots, (x) =>
						$isObject(x) && x.$mode !== undefined ? x : type_failure("Failed to convert value to 'ShadowRoot'.")
					);
	return html_of(n, false, { __proto__: null, all, roots });
}
