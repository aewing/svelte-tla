// The interfaces of elements, and the properties that only show an attribute.

function parse_integer(s) {
	let i = 0,
		minus = false;
	while (i < s.length && is_space($charCode(s, i))) i++;
	const c = i < s.length ? $charCode(s, i) : 0;
	if (c === 45) {
		minus = true;
		i++;
	} else if (c === 43) i++;
	const from = i;
	let n = 0;
	for (; i < s.length; i++) {
		const d = $charCode(s, i) - 48;
		if (d < 0 || d > 9) break;
		n = n * 10 + d;
	}
	return i === from ? undefined : minus ? -n || 0 : n;
}
/** A number as an attribute holds it, or undefined. */
function parse_float(s) {
	let i = 0;
	while (i < s.length && is_space($charCode(s, i))) i++;
	const from = i,
		digits = () => {
			const at = i;
			while (i < s.length && $charCode(s, i) >= 48 && $charCode(s, i) <= 57) i++;
			return i > at;
		};
	if (i < s.length && ($charCode(s, i) === 45 || $charCode(s, i) === 43)) i++;
	let some = digits();
	if (i < s.length && $charCode(s, i) === 46) {
		i++;
		const more = digits();
		if (!some && !more) return undefined;
		some = true;
	}
	if (!some) return undefined;
	if (i < s.length && ($charCode(s, i) === 101 || $charCode(s, i) === 69)) {
		const at = i;
		i++;
		if (i < s.length && ($charCode(s, i) === 45 || $charCode(s, i) === 43)) i++;
		if (!digits()) i = at;
	}
	const n = $toNumber($sub(s, $charCode(s, from) === 43 ? from + 1 : from, i));
	return n === Infinity || n === -Infinity ? undefined : n || 0;
}
/** The address in an attribute, made whole. One that makes no sense stays as it is. */
const url_in = (e, name) => {
	const v = get_attribute(e, name);
	if (v === null) return '';
	const u = parse_url($wellFormed(v), parse_url(base_url(e.$document)), e.$document.$encoding);
	return u === null ? $wellFormed(v) : url_text(u);
};
const positive = (e, name, usual, min = 0, max = 2147483647) => {
	const n = parse_integer(get_attribute(e, name) ?? '');
	return n === undefined || n < 0 || (n > 2147483647 && max === 2147483647) || (min === 1 && max === 2147483647 && n === 0)
		? usual
		: $min($max(n, min), max);
};
const html_of_kind = (x, F) => (is_element(x) && is_instance(x, F) ? x : illegal());

/** Adds properties that show attributes. Each is `name:kind=attribute`, where the kind is text if there is none. */
function reflect(F, list) {
	const all = words(list),
		own = (x) =>
			is_element(x) &&
			(x.$ns === HTML
				? brands[F_name] === undefined || brands[F_name][x.$local] === true || is_instance(x, F)
				: is_instance(x, F))
				? x
				: illegal(),
		F_name = up_name(F);
	for (let i = 0; i < all.length; i++) {
		let word = all[i],
			attribute,
			kind = 's';
		const eq = $indexOf(word, '=', 0);
		if (eq >= 0) {
			attribute = $sub(word, eq + 1, word.length);
			word = $sub(word, 0, eq);
		}
		const colon = $indexOf(word, ':', 0);
		if (colon >= 0) {
			kind = $sub(word, colon + 1, word.length);
			word = $sub(word, 0, colon);
		}
		attribute ??= ascii_lower(word);
		add_reflected(F.prototype, word, attribute, kind, own, F_name);
	}
}
const brands = { __proto__: null };
/** The element that an attribute names, or that a program gave in its place, or null. */
function element_in(e, name) {
	const x = e.$elements?.[name];
	if (x !== undefined) {
		for (let r = root_of(e); r !== undefined; r = r.$host == null ? undefined : root_of(r.$host)) if (root_of(x) === r) return x;
		return null;
	}
	const id = get_attribute(e, name);
	return id === null ? null : by_id(root_of(e), id);
}
const put_attribute = (e, name, x) => reacting(() => set_attribute(e, name, x));
function add_reflected(proto, idl, name, kind, own, F_name) {
	let get, set;
	const n = $toNumber($sub(kind, 1, kind.length));
	switch ($char($charCode(kind, 0))) {
		case 's':
			get = (e) => get_attribute(e, name) ?? '';
			set = (e, x) => put_attribute(e, name, text(x));
			break;
		case 'u':
			get = (e) => url_in(e, name);
			set = (e, x) => {
				x = well_formed(x);
				put_attribute(e, name, x);
			};
			break;
		case 'b':
			get = (e) => has_attribute(e, name);
			set = (e, x) =>
				reacting(() => {
					if (x) set_attribute(e, name, '');
					else remove_attribute(e, name);
				});
			break;
		case 'l':
			get = (e) => {
				const v = parse_integer(get_attribute(e, name) ?? '');
				return v === undefined || v > 2147483647 || v < -2147483648 ? n : v;
			};
			set = (e, x) => put_attribute(e, name, `${long(x)}`);
			break;
		case 'n':
			get = (e) => positive(e, name, n);
			set = (e, x) => {
				x = ulong(x);
				put_attribute(e, name, `${x > 2147483647 ? n : x}`);
			};
			break;
		case 'm':
			get = (e) => {
				const v = parse_integer(get_attribute(e, name) ?? '');
				return v === undefined || v > 2147483647 || v < 0 ? -1 : v;
			};
			set = (e, x) => {
				x = long(x);
				if (x < 0) dom_error('IndexSizeError', `The value provided (${x}) is not positive or 0.`);
				put_attribute(e, name, `${x}`);
			};
			break;
		case 't':
			get = (e) => token_list_for(e, name, tokens_known_to(e, idl));
			set = (e, x) => {
				token_list_for(e, name, tokens_known_to(e, idl)).value = x;
			};
			break;
		case 'e': {
			get = (e) => element_in(e, name);
			set = (e, x) => {
				if (x !== null && x !== undefined && !is_element(x))
					type_failure(`Failed to set the '${idl}' property on '${F_name}': Failed to convert value to 'Element'.`);
				reacting(() => {
					if (x === null || x === undefined) remove_attribute(e, name);
					else {
						set_attribute(e, name, '');
						(e.$elements ??= { __proto__: null })[name] = x;
					}
				});
			};
			break;
		}
		case 'x': {
			// One of a few words. The list says what comes for no word at all and for one that is not known.
			const k = enumerated[$sub(kind, 1, kind.length)];
			get = (e) => {
				const v = get_attribute(e, name);
				if (v === null) return k.missing;
				const low = ascii_lower(v);
				return k.words[low] === true ? (k.same?.[low] ?? low) : k.invalid;
			};
			set = (e, x) => {
				if (k.missing === null && (x === null || x === undefined)) reacting(() => remove_attribute(e, name));
				else put_attribute(e, name, text(x));
			};
		}
	}
	add_accessor(
		proto,
		idl,
		function () {
			return get(own(this));
		},
		function (x) {
			const e = own(this);
			set(
				e,
				kind === 'b'
					? !!x
					: kind === 's' || kind === 'u'
						? text_or_word(x, legacy_null[idl] === true && !has(null_as_text[e.$local] ?? [], idl))
						: x
			);
		}
	);
}
/** Some old properties take null as an empty text. */
const legacy_null = set_of('text link vLink aLink bgColor border marginHeight marginWidth cellPadding cellSpacing color');
const null_as_text = {
	__proto__: null,
	marquee: ['bgColor'],
	a: ['text'],
	script: ['text'],
	hr: ['color'],
	basefont: ['color'],
	table: ['border']
};
const text_or_word = (x, empties) => (x === null && empties === true ? '' : x);
const words_of = (list, missing, invalid = missing, same = undefined) => ({
	__proto__: null,
	words: set_of(list),
	missing,
	invalid,
	same
});
const policies =
	'no-referrer no-referrer-when-downgrade same-origin origin strict-origin origin-when-cross-origin strict-origin-when-cross-origin unsafe-url';
const enumerated = {
	__proto__: null,
	cors: words_of('anonymous use-credentials', null, 'anonymous'),
	referrer: words_of(policies, ''),
	loading: words_of('lazy eager', 'eager'),
	priority: words_of('high low auto', 'auto'),
	as: words_of(
		'fetch audio document embed font image manifest object report script sharedworker style track video worker xslt json text',
		''
	),
	decoding: words_of('sync async auto', 'auto'),
	preload: words_of('none metadata auto', 'metadata', 'metadata'),
	kind: words_of('subtitles captions descriptions chapters metadata', 'subtitles', 'metadata'),
	scope: words_of('row col rowgroup colgroup', ''),
	dir: words_of('ltr rtl auto', ''),
	enctype: words_of('application/x-www-form-urlencoded multipart/form-data text/plain', 'application/x-www-form-urlencoded'),
	formenctype: words_of(
		'application/x-www-form-urlencoded multipart/form-data text/plain',
		'',
		'application/x-www-form-urlencoded'
	),
	method: words_of('get post dialog', 'get'),
	formmethod: words_of('get post dialog', '', 'get'),
	inputmode: words_of('none text tel url email numeric decimal search', ''),
	enterkey: words_of('enter done go next previous search send', ''),
	capture: words_of('user environment', '', 'environment'),
	popoveraction: words_of('toggle show hide', 'toggle'),
	shadowmode: words_of('open closed', ''),
	slotting: words_of('named manual', 'named'),
	onoff: words_of('on off', 'on'),
	colorspace: words_of('limited-srgb display-p3', 'limited-srgb')
};
const link_tokens = set_of(
	'alternate stylesheet preload prefetch modulepreload dns-prefetch preconnect icon manifest next expect prerender apple-touch-icon apple-touch-icon-precomposed canonical compression-dictionary'
);
const tokens_known_to = (e, idl) => (idl === 'relList' && e.$local === 'link' ? link_tokens : known_tokens[idl]);
const known_tokens = {
	__proto__: null,
	relList: set_of('noreferrer noopener opener'),
	blocking: set_of('render'),
	focusGroup: set_of('toolbar tablist radiogroup listbox menu menubar none inline block wrap nowrap nomemory'),
	sandbox: set_of(
		'allow-downloads allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation allow-top-navigation-by-user-activation allow-top-navigation-to-custom-protocols'
	)
};

// What every element has that a page can show

/** Whether text of the attribute stands for true, false or for nothing. */
const inherited_word = (e, name, yes, no) => {
	for (let x = e; x !== null; x = parent_element(x)) {
		const v = x.$ns === HTML ? get_attribute(x, name) : null;
		if (v !== null) {
			const low = ascii_lower(v);
			if (yes[low] === true) return true;
			if (no[low] === true) return false;
		}
	}
	return undefined;
};
const HTMLElement = new_interface(
	'HTMLElement',
	Element,
	function () {
		return custom_constructor(this, HTMLElement);
	},
	{
		get translate() {
			return inherited_word(html_element(this), 'translate', yes_words, no_words) ?? true;
		},
		set translate(x) {
			put_attribute(html_element(this), 'translate', x ? 'yes' : 'no');
		},
		get hidden() {
			const e = html_element(this),
				v = get_attribute(e, 'hidden');
			return v === null ? false : ascii_lower(v) === 'until-found' ? 'until-found' : true;
		},
		set hidden(x) {
			const e = html_element(this);
			if (typeof x === 'string' && ascii_lower(x) === 'until-found') put_attribute(e, 'hidden', 'until-found');
			else if (x === false || x === '' || x === null || x === undefined || x === 0 || x !== x)
				reacting(() => remove_attribute(e, 'hidden'));
			else put_attribute(e, 'hidden', '');
		},
		click() {
			const e = html_element(this);
			if ((is_disabled(e) && e.$local !== 'fieldset') || e.$clicking === true) return;
			e.$clicking = true;
			try {
				fire_untrusted_click(e);
			} finally {
				e.$clicking = undefined;
			}
		},
		// Chrome gives nothing here. Firefox and Safari name the keys.
		get accessKeyLabel() {
			// Chrome lacks this one, and takes Alt and the key.
			const key = get_attribute(html_element(this), 'accesskey') ?? '',
				code = $charCode(key, 0);
			return key.length === 0 || is_space(code) || key.length !== (code >= 0xd800 && code < 0xdc00 ? 2 : 1) ? '' : `Alt+${key}`;
		},
		get draggable() {
			const e = html_element(this),
				v = ascii_lower(get_attribute(e, 'draggable') ?? '');
			return v === 'true' ? true : v === 'false' ? false : is_html(e, 'img') || (is_html(e, 'a') && has_attribute(e, 'href'));
		},
		set draggable(x) {
			put_attribute(html_element(this), 'draggable', x ? 'true' : 'false');
		},
		get spellcheck() {
			return inherited_word(html_element(this), 'spellcheck', true_words, false_words) ?? true;
		},
		set spellcheck(x) {
			put_attribute(html_element(this), 'spellcheck', x ? 'true' : 'false');
		},
		get writingSuggestions() {
			for (let e = html_element(this); e !== null; e = parent_element(e)) {
				const v = e.$ns === HTML ? get_attribute(e, 'writingsuggestions') : null;
				if (v !== null) return ascii_lower(v) === 'false' ? 'false' : 'true';
			}
			return 'true';
		},
		set writingSuggestions(x) {
			put_attribute(html_element(this), 'writingsuggestions', text(x));
		},
		get autocapitalize() {
			const e = html_element(this),
				own = (x) => {
					const v = get_attribute(x, 'autocapitalize');
					if (v === null || v === '') return '';
					const low = ascii_lower(v);
					return low === 'off' || low === 'none' ? 'none' : low === 'words' || low === 'characters' ? low : 'sentences';
				};
			const v = own(e);
			return v === '' && takes_capitals[e.$local] === true && form_of(e) !== null ? own(form_of(e)) : v;
		},
		set autocapitalize(x) {
			put_attribute(html_element(this), 'autocapitalize', text(x));
		},
		get autocorrect() {
			const e = html_element(this);
			if (is_html(e, 'input') && (input_type(e) === 'url' || input_type(e) === 'email' || input_type(e) === 'password'))
				return false;
			const v = get_attribute(e, 'autocorrect');
			if (v !== null) return ascii_lower(v) !== 'off';
			const f = takes_capitals[e.$local] === true ? form_of(e) : null;
			return f === null || ascii_lower(get_attribute(f, 'autocorrect') ?? '') !== 'off';
		},
		set autocorrect(x) {
			put_attribute(html_element(this), 'autocorrect', x ? 'on' : 'off');
		},
		get innerText() {
			return shown_text(html_element(this));
		},
		set innerText(x) {
			const e = html_element(this),
				f = text_with_breaks(e.$document, text_or_empty(x));
			reacting(() => replace_all(f, e));
		},
		get outerText() {
			return shown_text(html_element(this));
		},
		set outerText(x) {
			const e = html_element(this),
				f = text_with_breaks(e.$document, text_or_empty(x));
			if (e.$parent === null) dom_error('NoModificationAllowedError', 'The element has no parent.');
			reacting(() => {
				const next = e.$after,
					before = e.$before,
					parent = e.$parent;
				if (f.$first === null) insert(new_text(e.$document, ''), f, null);
				replace(f, e, parent);
				const join = (n) => {
					if (n !== null && n.$node === 3 && n.$after !== null && n.$after.$node === 3) {
						const m = n.$after;
						replace_data(n, n.$data.length, 0, m.$data);
						remove(m);
					}
				};
				if (next !== null) join(next.$before);
				join(before);
			});
		},
		attachInternals() {
			const e = html_element(this);
			if (e.$is !== null) dom_error('NotSupportedError', 'Unable to attach ElementInternals to a customized built-in element.');
			const d = definition_of(e, null);
			if (d === null) dom_error('NotSupportedError', 'Unable to attach ElementInternals to non-custom elements.');
			if (!d.internals) dom_error('NotSupportedError', 'ElementInternals is disabled by disabledFeature static field.');
			if (e.$internals === true)
				dom_error('NotSupportedError', 'ElementInternals for the specified element was already attached.');
			if (e.$state !== 'precustomized' && e.$state !== 'custom')
				dom_error(
					'NotSupportedError',
					'The attachInternals() function cannot be called prior to the execution of the custom element constructor.'
				);
			e.$internals = true;
			const i = $make(ElementInternals.prototype, 'Plain');
			i.$inside = e;
			return i;
		},
		showPopover(options = undefined) {
			show_popover(html_element(this), true, source_in(dictionary(options, 'ShowPopoverOptions'), 'showPopover'));
		},
		hidePopover() {
			hide_popover(html_element(this), true, true, true);
		},
		togglePopover(options = undefined) {
			const e = html_element(this);
			let force,
				source = null;
			if ($isObject(options)) {
				force = options.force;
				source = source_in(options, 'togglePopover');
			} else force = options;
			const open = e.$popover_open === true;
			if (open && (force === undefined || !force)) hide_popover(e, true, true, true);
			else if (!open && (force === undefined || force)) show_popover(e, true, source);
			else check_popover(e, open, true);
			return e.$popover_open === true;
		},
		get popover() {
			return popover_kind(html_element(this));
		},
		set popover(x) {
			const e = html_element(this);
			x = text_or_null(x);
			reacting(() => {
				if (x === null) remove_attribute(e, 'popover');
				else set_attribute(e, 'popover', x);
			});
		},
		get contentEditable() {
			const v = get_attribute(html_element(this), 'contenteditable');
			if (v === null) return 'inherit';
			const low = ascii_lower(v);
			return low === '' || low === 'true' ? 'true' : low === 'false' || low === 'plaintext-only' ? low : 'inherit';
		},
		set contentEditable(x) {
			const e = html_element(this),
				low = ascii_lower(text(x));
			if (low === 'inherit') reacting(() => remove_attribute(e, 'contenteditable'));
			else if (low === 'true' || low === 'false' || low === 'plaintext-only') put_attribute(e, 'contenteditable', low);
			else dom_error('SyntaxError', `The value provided ('${x}') is not one of 'true', 'false', 'plaintext-only', or 'inherit'.`);
		},
		get isContentEditable() {
			return is_editable(html_element(this));
		},
		get offsetParent() {
			html_element(this);
			return layout_of(this, 'offsetParent');
		},
		get offsetTop() {
			return layout_of(html_element(this), 'offsetTop');
		},
		get offsetLeft() {
			return layout_of(html_element(this), 'offsetLeft');
		},
		get offsetWidth() {
			return layout_of(html_element(this), 'offsetWidth');
		},
		get offsetHeight() {
			return layout_of(html_element(this), 'offsetHeight');
		}
	}
);
const html_element = (x) => (is_element(x) && x.$ns === HTML ? x : illegal());
const yes_words = set_of('yes'),
	no_words = set_of('no'),
	true_words = set_of('true'),
	false_words = set_of('false'),
	takes_capitals = set_of('button fieldset input output select textarea');
yes_words[''] = true;
true_words[''] = true;
function is_editable(e) {
	for (let x = e; x !== null; x = parent_element(x)) {
		const v = x.$ns === HTML ? get_attribute(x, 'contenteditable') : null;
		if (v !== null) {
			const low = ascii_lower(v);
			if (low === '' || low === 'true' || low === 'plaintext-only') return true;
			if (low === 'false') return false;
		}
	}
	return document_of(e).$editable === true;
}
/** A text in which each line break is an element. */
function text_with_breaks(d, s) {
	const f = new_fragment(d);
	for (let i = 0; i < s.length;) {
		let j = i;
		while (j < s.length && $charCode(s, j) !== 10 && $charCode(s, j) !== 13) j++;
		if (j > i) insert(new_text(d, $sub(s, i, j)), f, null);
		while (j < s.length && ($charCode(s, j) === 10 || $charCode(s, j) === 13)) {
			if ($charCode(s, j) === 13 && j + 1 < s.length && $charCode(s, j + 1) === 10) j++;
			j++;
			insert(plain_element(d, HTML, null, 'br'), f, null);
		}
		i = j;
	}
	return f;
}
const group_words = 'focusGroup:t=focusgroup focusGroupStart:b=focusgroupstart';
reflect(HTMLElement, group_words);
reflect(HTMLElement, 'title lang inert:b accessKey dir:xdir inputMode:xinputmode enterKeyHint:xenterkey');
add_accessor(
	HTMLElement.prototype,
	'nonce',
	function () {
		const e = element_of(this);
		return e.$nonce ?? get_attribute(e, 'nonce') ?? '';
	},
	function (x) {
		element_of(this).$nonce = text(x);
	}
);

/** What elements of HTML, SVG and MathML share. */
const shared_members = () => ({
	get dataset() {
		const e = element_of(this);
		return kept(e, 'dataset', () => new_list(DOMStringMap, data_list, e));
	},
	get autofocus() {
		return has_attribute(element_of(this), 'autofocus');
	},
	set autofocus(x) {
		const e = element_of(this);
		reacting(() => {
			if (x) set_attribute(e, 'autofocus', '');
			else remove_attribute(e, 'autofocus');
		});
	},
	get tabIndex() {
		return told_tab_index(element_of(this));
	},
	get headingOffset() {
		return $min($max(parse_integer(get_attribute(element_of(this), 'headingoffset') ?? '') ?? 0, 0), 8);
	},
	set headingOffset(x) {
		put_attribute(element_of(this), 'headingoffset', `${ulong(x)}`);
	},
	get headingReset() {
		return has_attribute(element_of(this), 'headingreset');
	},
	set headingReset(x) {
		const e = element_of(this);
		reacting(() => {
			if (x) set_attribute(e, 'headingreset', '');
			else remove_attribute(e, 'headingreset');
		});
	},
	set tabIndex(x) {
		put_attribute(element_of(this), 'tabindex', `${long(x)}`);
	},
	focus(options = undefined) {
		const e = element_of(this),
			given = options === undefined ? undefined : dictionary(options),
			still = !!given?.preventScroll,
			visible = given?.focusVisible,
			before = page.focused;
		page.asked_ring = visible === undefined ? undefined : !!visible;
		// This makes Chrome load what is skipped until then.
		if ((is_html(e, 'embed') || is_html(e, 'object')) && is_connected(e) && is_skipped(e)) $refuse('frame');
		try {
			if (still) focus_element(e);
			else focus_in_view(e);
		} finally {
			page.asked_ring = undefined;
		}
		// That can come between the halves of a click.
		if (page.focused !== before && !$unseen(FOCUS)) $seen(PRESS);
	},
	blur() {
		const e = element_of(this);
		// A host that hands the focus on also gives it up for what is in its shadow tree.
		if (page.focused === e || (hands_on(e) && page.focused !== null && contains_through_hosts(e.$shadow, page.focused))) {
			move_focus(null);
			if (!$unseen(FOCUS)) $seen(PRESS);
		}
	},
	get style() {
		const e = element_of(this);
		return kept(e, 'style', () => new_style(inline_style, e));
	},
	set style(x) {
		this.style.cssText = x;
	}
});
$members(HTMLElement.prototype, shared_members());
$members(HTMLElement.prototype, {
	get attributeStyleMap() {
		html_element(this);
		$refuse('CSS Typed OM');
	}
});

const HTMLUnknownElement = new_interface('HTMLUnknownElement', HTMLElement, null, {});
/** Which interface an element has, by its local name. */
const html_interfaces = { __proto__: null },
	svg_interfaces = { __proto__: null };
const plain_names = words(
	'abbr acronym address article aside b basefont bdi bdo big center cite code dd dfn dt em figcaption figure footer header hgroup i kbd main mark nav nobr noembed noframes noscript plaintext rb rp rt rtc ruby s samp search section small strike strong sub summary sup tt u var wbr'
);
function element_interface(ns, local) {
	if (ns === HTML) return html_interfaces[local] ?? (valid_custom_name(local) ? HTMLElement : HTMLUnknownElement);
	if (ns === SVG) return svg_interfaces[local] ?? SVGElement;
	return ns === MATHML ? MathMLElement : Element;
}
/** Makes the interface of the elements `names`. */
function html_interface(name, names, reflected_list, members = {}, up = HTMLElement) {
	const F = new_interface(
			name,
			up,
			function () {
				return custom_constructor(this, F);
			},
			{}
		),
		list = words(names);
	$members(F.prototype, members);
	brands[name] = set_of(names);
	for (let i = 0; i < list.length; i++) html_interfaces[list[i]] = F;
	reflect(F, reflected_list);
	return F;
}
for (let i = 0; i < plain_names.length; i++) html_interfaces[plain_names[i]] = HTMLElement;
/** The checks that a member of an element's interface does. */
const only = (x, name) => (is_html(x, name) ? x : illegal());
const direct = (e, test) => {
	for (let c = e.$first; c !== null; c = c.$after) if (test(c)) return c;
	return null;
};

const HTMLHtmlElement = html_interface('HTMLHtmlElement', 'html', 'version');
const HTMLHeadElement = html_interface('HTMLHeadElement', 'head', '');
const HTMLTitleElement = html_interface('HTMLTitleElement', 'title', '', {
	get text() {
		return own_text(only(this, 'title'));
	},
	set text(x) {
		only(this, 'title').textContent = x;
	}
});
const HTMLBaseElement = html_interface('HTMLBaseElement', 'base', 'target', {
	get href() {
		const e = only(this, 'base'),
			v = get_attribute(e, 'href') ?? '',
			u = parse_url($wellFormed(v), parse_url(e.$document.$url), e.$document.$encoding);
		return u === null ? v : url_text(u);
	},
	set href(x) {
		put_attribute(only(this, 'base'), 'href', well_formed(x));
	}
});
const HTMLLinkElement = html_interface(
	'HTMLLinkElement',
	'link',
	'href:u crossOrigin:xcors rel as:xas relList:t=rel media integrity hreflang type sizes:t imageSrcset imageSizes referrerPolicy:xreferrer blocking:t disabled:b fetchPriority:xpriority charset rev target',
	{
		get sheet() {
			return sheet_for(only(this, 'link'));
		}
	}
);
const HTMLMetaElement = html_interface('HTMLMetaElement', 'meta', 'name httpEquiv=http-equiv content media scheme');
const HTMLStyleElement = html_interface('HTMLStyleElement', 'style', 'media type blocking:t', {
	get disabled() {
		return sheet_for(only(this, 'style'))?.disabled ?? false;
	},
	set disabled(x) {
		const s = sheet_for(only(this, 'style'));
		if (s !== null) s.disabled = x;
	},
	get sheet() {
		return sheet_for(only(this, 'style'));
	}
});
const HTMLBodyElement = html_interface('HTMLBodyElement', 'body', 'text link vLink aLink bgColor background');
const HTMLHeadingElement = html_interface('HTMLHeadingElement', 'h1 h2 h3 h4 h5 h6', 'align');
const HTMLParagraphElement = html_interface('HTMLParagraphElement', 'p', 'align');
const HTMLHRElement = html_interface('HTMLHRElement', 'hr', 'align color noShade:b size width');
const HTMLPreElement = html_interface('HTMLPreElement', 'pre listing xmp', 'width:l');
const HTMLQuoteElement = html_interface('HTMLQuoteElement', 'blockquote q', 'cite:u');
const HTMLOListElement = html_interface('HTMLOListElement', 'ol', 'reversed:b start:l1 type compact:b');
const HTMLUListElement = html_interface('HTMLUListElement', 'ul', 'compact:b type');
const HTMLMenuElement = html_interface('HTMLMenuElement', 'menu', 'compact:b');
const HTMLLIElement = html_interface('HTMLLIElement', 'li', 'value:l type');
const HTMLDListElement = html_interface('HTMLDListElement', 'dl', 'compact:b');
const HTMLDivElement = html_interface('HTMLDivElement', 'div', 'align');
const HTMLDataElement = html_interface('HTMLDataElement', 'data', 'value');
const HTMLTimeElement = html_interface('HTMLTimeElement', 'time', 'dateTime');
const HTMLSpanElement = html_interface('HTMLSpanElement', 'span', '');
const HTMLBRElement = html_interface('HTMLBRElement', 'br', 'clear');
const HTMLModElement = html_interface('HTMLModElement', 'ins del', 'cite:u dateTime');
const HTMLPictureElement = html_interface('HTMLPictureElement', 'picture', '');
const HTMLSourceElement = html_interface('HTMLSourceElement', 'source', 'src:u type srcset sizes media width:n0 height:n0');
const HTMLMapElement = html_interface('HTMLMapElement', 'map', 'name', {
	get areas() {
		const e = only(this, 'map');
		return kept(e, 'areas', () => collection(e, (x) => is_html(x, 'area')));
	}
});
const HTMLDataListElement = html_interface('HTMLDataListElement', 'datalist', '', {
	get options() {
		const e = only(this, 'datalist');
		return kept(e, 'options', () => collection(e, (x) => is_html(x, 'option')));
	}
});
const HTMLLegendElement = html_interface('HTMLLegendElement', 'legend', 'align', {
	get form() {
		const p = only(this, 'legend').$parent;
		return is_html(p, 'fieldset') ? retarget_form(p, this) : null;
	}
});
const HTMLDirectoryElement = html_interface('HTMLDirectoryElement', 'dir', 'compact:b');
const HTMLFontElement = html_interface('HTMLFontElement', 'font', 'color face size');
const HTMLParamElement = html_interface('HTMLParamElement', 'param', 'name value type valueType');
const HTMLMarqueeElement = html_interface(
	'HTMLMarqueeElement',
	'marquee',
	'behavior bgColor direction height hspace:n0 scrollAmount:n6 scrollDelay:n85 trueSpeed:b vspace:n0 width',
	{
		get loop() {
			const n = parse_integer(get_attribute(only(this, 'marquee'), 'loop') ?? '');
			return n === undefined || n === 0 || n < -1 ? -1 : n;
		},
		set loop(x) {
			x = long(x);
			if (x === 0 || x < -1) dom_error('IndexSizeError', `The provided value (${x}) is neither positive nor -1.`);
			put_attribute(only(this, 'marquee'), 'loop', `${x}`);
		},
		start() {
			only(this, 'marquee');
		},
		stop() {
			only(this, 'marquee');
		}
	}
);
const HTMLFrameSetElement = html_interface('HTMLFrameSetElement', 'frameset', 'cols rows');
const frame_members = (...names) => {
	const of = (x) => {
		for (let i = 0; i < names.length; i++) if (is_html(x, names[i])) return x;
		return illegal();
	};
	return {
		get contentDocument() {
			return framed(of(this));
		},
		get contentWindow() {
			return framed(of(this));
		},
		getSVGDocument() {
			return framed(of(this));
		}
	};
};
/** What is in a frame. Before it is in the page there is nothing. */
const framed = (e) =>
	is_connected(e) &&
	e.$document === page.document &&
	e.$no_page !== true &&
	(e.$local === 'iframe' || e.$local === 'frame' || get_attribute(e, 'data') || get_attribute(e, 'src'))
		? $refuse('frame')
		: null;
/** Whether an event at this element would be noticed by a listener, on it or on the way to it. */
function is_heard(e, type) {
	for (let x = e; x !== null; x = x === page.window ? null : x === page.document ? page.window : (x.$parent ?? x.$host ?? null)) {
		const list = x.$listeners;
		if (list !== undefined && list !== null)
			for (let i = 0; i < list.length; i++) if (list[i].type === type && (x === e || list[i].capture)) return true;
	}
	return false;
}
function load_is_heard(e) {
	if (is_heard(e, 'load')) return true;
	// What is in a frame can also write to the window.
	const to = page.window?.$listeners;
	if (frame_is_filled(e) && to !== undefined && to !== null)
		for (let i = 0; i < to.length; i++) if (to[i].type === 'message') return true;
	return false;
}
const frame_is_filled = (e) => {
	const src = strip(get_attribute(e, 'src') ?? '');
	return has_attribute(e, 'srcdoc') || (src !== '' && ascii_lower(src) !== 'about:blank');
};
/** What is in a frame is not modelled. A frame with something in it is refused as soon as a page wants to know that it is there. */
/** The windows of frames are on the page's window under their numbers. */
page.frame_numbers = 0;
function number_frames() {
	const n = page.frame_numbers++;
	$accessor(page.window, `${n}`, () => $refuse('frame'), undefined);
	$setFlags(page.window, `${n}`, 2);
}
remove_steps.iframe = remove_steps.frame = (e) => {
	if (e.$numbered !== true) return;
	e.$numbered = false;
	const name = `${--page.frame_numbers}`;
	$setFlags(page.window, name, 6);
	$delete(page.window, name);
};
function load_frame(e, again = false) {
	if (!is_connected(e) || e.$document !== page.document || page.old?.empty_frames === true) return;
	if (e.$numbered !== true) {
		e.$numbered = true;
		number_frames();
	}
	if (!frame_is_filled(e)) {
		const tell = () => {
			if (is_connected(e) && load_is_heard(e)) fire(e, 'load', Event);
		};
		// An empty frame is there at once, but later it goes to its address.
		if (again) start_timer(tell, 0, [], false);
		else tell();
		return;
	}
	start_timer(
		() => {
			if (is_connected(e) && load_is_heard(e)) $refuse('frame');
		},
		0,
		[],
		false
	);
}
after_insert_steps.iframe = load_frame;
attribute_steps.iframe = (e, local, old, value) => {
	if (local === 'srcdoc' || (local === 'src' && value !== null && !has_attribute(e, 'srcdoc'))) load_frame(e, true);
};
// One of the old kind has no text of its own to show.
after_insert_steps.frame = (e) => {
	if (page.old === undefined) load_frame(e);
};
attribute_steps.frame = (e, local, old, value) => {
	if (local === 'src' && value !== null && page.old === undefined) load_frame(e, true);
};
const HTMLFrameElement = html_interface(
	'HTMLFrameElement',
	'frame',
	'name scrolling src:u frameBorder longDesc:u noResize:b marginHeight marginWidth',
	frame_members('frame')
);
$delete(HTMLFrameElement.prototype, 'getSVGDocument');
const HTMLIFrameElement = html_interface(
	'HTMLIFrameElement',
	'iframe',
	'src:u name sandbox:t allow allowFullscreen:b width height referrerPolicy:xreferrer loading:xloading align scrolling frameBorder longDesc:u marginHeight marginWidth',
	{
		get srcdoc() {
			return get_attribute(only(this, 'iframe'), 'srcdoc') ?? '';
		},
		set srcdoc(x) {
			const e = only(this, 'iframe');
			put_attribute(e, 'srcdoc', attribute_text(e, 'srcdoc', null, x));
		}
	}
);
$members(HTMLIFrameElement.prototype, frame_members('iframe'));
const HTMLEmbedElement = html_interface('HTMLEmbedElement', 'embed', 'src:u type width height align name', {
	getSVGDocument() {
		return framed(only(this, 'embed'));
	}
});
const HTMLTableCaptionElement = html_interface('HTMLTableCaptionElement', 'caption', 'align');
const HTMLTableColElement = html_interface('HTMLTableColElement', 'col colgroup', 'align ch=char chOff=charoff vAlign width', {
	get span() {
		return positive(html_element(this), 'span', 1, 1, 1000) || 1;
	},
	set span(x) {
		x = ulong(x);
		put_attribute(html_element(this), 'span', `${x > 2147483647 ? 1 : x}`);
	}
});

// Hyperlinks

const link_url = (e) => {
	const v = get_attribute(e, 'href') ?? (e.$ns === SVG && attribute_at(e, XLINK, 'href') >= 0 ? xlink_href(e) : null);
	return v === null ? null : parse_url($wellFormed(v), parse_url(base_url(e.$document)), e.$document.$encoding);
};
const link_part = (name, read, write) => [name, read, write];
const a_link = (x) => (is_html(x, 'a') || is_html(x, 'area') ? x : illegal());
function add_link_members(F) {
	const proto = F.prototype;
	$members(proto, {
		get href() {
			return url_in(a_link(this), 'href');
		},
		set href(x) {
			put_attribute(a_link(this), 'href', well_formed(x));
		},
		get origin() {
			const u = link_url(a_link(this));
			return u === null ? '' : origin_text(u);
		},
		toString() {
			return url_in(a_link(this), 'href');
		}
	});
	for (let i5 = 0, all5 = url_parts; i5 < all5.length; i5++) {
		const part = all5[i5];
		add_accessor(
			proto,
			part,
			function () {
				const u = link_url(a_link(this));
				return u === null ? (part === 'protocol' ? ':' : '') : url_part(u, part);
			},
			function (x) {
				const e = a_link(this),
					u = link_url(e);
				x = well_formed(x);
				if (u === null) return;
				write_part(u, part, x);
				put_attribute(e, 'href', url_text(u));
			}
		);
	}
}
const url_parts = ['protocol', 'username', 'password', 'host', 'hostname', 'port', 'pathname', 'search', 'hash'];
const HTMLAnchorElement = html_interface(
	'HTMLAnchorElement',
	'a',
	'target download ping rel relList:t=rel hreflang type referrerPolicy:xreferrer coords charset name rev shape',
	{
		get text() {
			return text_in(only(this, 'a'));
		},
		set text(x) {
			only(this, 'a').textContent = text(x);
		}
	}
);
const HTMLAreaElement = html_interface(
	'HTMLAreaElement',
	'area',
	'alt coords shape target download ping rel relList:t=rel referrerPolicy:xreferrer noHref:b'
);
add_link_members(HTMLAnchorElement);
add_link_members(HTMLAreaElement);

// Tables

const row_index = (list, at, what = undefined) => {
	if (at < -1 || at > list.length)
		dom_error(
			'IndexSizeError',
			what === undefined
				? `The value provided (${at}) is outside the range [-1, ${list.length}].`
				: `The index provided (${at}) is greater than the number of rows in the table (${list.length}).`
		);
	return at;
};
const section = (x) => (is_html(x, 'thead') || is_html(x, 'tbody') || is_html(x, 'tfoot') ? x : illegal());
const is_section = (x) => is_html(x, 'thead') || is_html(x, 'tbody') || is_html(x, 'tfoot');
function rows_of(table) {
	const head = [],
		body = [],
		foot = [],
		take = (from, to) => {
			for (let c = from.$first; c !== null; c = c.$after) if (is_html(c, 'tr')) $push(to, c);
		};
	for (let c = table.$first; c !== null; c = c.$after)
		if (is_html(c, 'tr')) $push(body, c);
		else if (is_html(c, 'thead')) take(c, head);
		else if (is_html(c, 'tbody')) take(c, body);
		else if (is_html(c, 'tfoot')) take(c, foot);
	for (let i = 0; i < body.length; i++) $push(head, body[i]);
	for (let i = 0; i < foot.length; i++) $push(head, foot[i]);
	return head;
}
const made_child = (e, name) => create_element(document_of(e), HTML, null, name, null, false);
const listed = (root, list) => new_list(HTMLCollection, element_list, { __proto__: null, root, list });
const table_part = (name) => ({
	get(t) {
		return direct(only(t, 'table'), (c) => is_html(c, name));
	},
	drop(t) {
		const c = direct(only(t, 'table'), (x) => is_html(x, name));
		if (c !== null) reacting(() => remove(c));
	}
});
const after_caption = (t, more) => {
	let c = t.$first;
	while (c !== null && (c.$node !== 1 || is_html(c, 'caption') || is_html(c, 'colgroup') || (more && is_html(c, 'thead'))))
		c = c.$after;
	return c;
};
const HTMLTableElement = html_interface(
	'HTMLTableElement',
	'table',
	'align border frame rules summary width bgColor cellPadding cellSpacing',
	{
		get caption() {
			return direct(only(this, 'table'), (c) => is_html(c, 'caption'));
		},
		set caption(x) {
			const t = only(this, 'table');
			if (x !== null && x !== undefined && !is_html(x, 'caption'))
				type_failure("Failed to convert value to 'HTMLTableCaptionElement'.");
			reacting(() => {
				const c = this.caption;
				if (c !== null) remove(c);
				if (x) insert_checked(x, t, t.$first);
			});
		},
		createCaption() {
			const t = only(this, 'table');
			return this.caption ?? reacting(() => insert_checked(made_child(t, 'caption'), t, t.$first));
		},
		deleteCaption() {
			table_part('caption').drop(this);
		},
		get tHead() {
			return table_part('thead').get(this);
		},
		set tHead(x) {
			const t = only(this, 'table');
			if (x !== null && x !== undefined && !is_section(x)) type_failure("Failed to convert value to 'HTMLTableSectionElement'.");
			if (x && x.$local !== 'thead') wrong_place('Not a thead element.');
			reacting(() => {
				const c = this.tHead;
				if (c !== null) remove(c);
				if (x) insert_checked(x, t, after_caption(t, false));
			});
		},
		createTHead() {
			const t = only(this, 'table');
			return this.tHead ?? reacting(() => insert_checked(made_child(t, 'thead'), t, after_caption(t, false)));
		},
		deleteTHead() {
			table_part('thead').drop(this);
		},
		get tFoot() {
			return table_part('tfoot').get(this);
		},
		set tFoot(x) {
			const t = only(this, 'table');
			if (x !== null && x !== undefined && !is_section(x)) type_failure("Failed to convert value to 'HTMLTableSectionElement'.");
			if (x && x.$local !== 'tfoot') wrong_place('Not a tfoot element.');
			reacting(() => {
				const c = this.tFoot;
				if (c !== null) remove(c);
				if (x) insert_checked(x, t, null);
			});
		},
		createTFoot() {
			const t = only(this, 'table');
			return this.tFoot ?? reacting(() => insert_checked(made_child(t, 'tfoot'), t, null));
		},
		deleteTFoot() {
			table_part('tfoot').drop(this);
		},
		get tBodies() {
			const t = only(this, 'table');
			return kept(t, 'bodies', () => collection(t, (e) => is_html(e, 'tbody'), true));
		},
		createTBody() {
			const t = only(this, 'table');
			return reacting(() => {
				let last = t.$last;
				while (last !== null && !is_html(last, 'tbody')) last = last.$before;
				return insert_checked(made_child(t, 'tbody'), t, last === null ? null : last.$after);
			});
		},
		get rows() {
			const t = only(this, 'table');
			return kept(t, 'rows', () => listed(t, () => rows_of(t)));
		},
		insertRow(index = -1) {
			const t = only(this, 'table'),
				rows = rows_of(t),
				at = row_index(rows, long(index), 'rows');
			return reacting(() => {
				const row = made_child(t, 'tr');
				if (rows.length === 0) {
					let body = t.$last;
					while (body !== null && !is_html(body, 'tbody')) body = body.$before;
					if (body === null) insert_checked((body = made_child(t, 'tbody')), t, null);
					return insert_checked(row, body, null);
				}
				return at === -1 || at === rows.length
					? insert_checked(row, rows[rows.length - 1].$parent, null)
					: insert_checked(row, rows[at].$parent, rows[at]);
			});
		},
		deleteRow(index) {
			const rows = rows_of(only(this, 'table')),
				at = long(index);
			if (at < -1 || at >= rows.length)
				dom_error(
					'IndexSizeError',
					`The index provided (${at}) is greater than the number of rows in the table (${rows.length}).`
				);
			if (at === -1 && rows.length === 0) return;
			reacting(() => remove(rows[at === -1 ? rows.length - 1 : at]));
		}
	}
);
/** Rows of a part of a table, or cells of a row. */
const children_named = (e, test) => {
	const out = [];
	for (let c = e.$first; c !== null; c = c.$after) if (test(c)) $push(out, c);
	return out;
};
const is_cell = (c) => is_html(c, 'td') || is_html(c, 'th');
function insert_numbered(e, list, index, name) {
	const at = row_index(list, long(index));
	return reacting(() => insert_checked(made_child(e, name), e, at === -1 || at === list.length ? null : list[at]));
}
function delete_numbered(list, index) {
	const at = long(index);
	if (at < -1 || at >= list.length)
		dom_error('IndexSizeError', `The value provided (${at}) is outside the range [0, ${list.length}).`);
	if (list.length > 0) reacting(() => remove(list[at === -1 ? list.length - 1 : at]));
}
const HTMLTableSectionElement = html_interface(
	'HTMLTableSectionElement',
	'thead tbody tfoot',
	'align ch=char chOff=charoff vAlign',
	{
		get rows() {
			const s = section(this);
			return kept(s, 'rows', () => collection(s, (e) => is_html(e, 'tr'), true));
		},
		insertRow(index = -1) {
			const s = section(this);
			return insert_numbered(
				s,
				children_named(s, (c) => is_html(c, 'tr')),
				index,
				'tr'
			);
		},
		deleteRow(index) {
			delete_numbered(
				children_named(section(this), (c) => is_html(c, 'tr')),
				index
			);
		}
	}
);
const HTMLTableRowElement = html_interface('HTMLTableRowElement', 'tr', 'align ch=char chOff=charoff vAlign bgColor', {
	get rowIndex() {
		const r = only(this, 'tr'),
			p = r.$parent;
		const t = is_html(p, 'table') ? p : p !== null && is_section(p) && is_html(p.$parent, 'table') ? p.$parent : null;
		return t === null ? -1 : place_of(rows_of(t), r);
	},
	get sectionRowIndex() {
		const r = only(this, 'tr'),
			p = r.$parent;
		return is_html(p, 'table')
			? place_of(rows_of(p), r)
			: p !== null && is_section(p)
				? place_of(
						children_named(p, (c) => is_html(c, 'tr')),
						r
					)
				: -1;
	},
	get cells() {
		const r = only(this, 'tr');
		return kept(r, 'cells', () => collection(r, is_cell, true));
	},
	insertCell(index = -1) {
		const r = only(this, 'tr');
		return insert_numbered(r, children_named(r, is_cell), index, 'td');
	},
	deleteCell(index) {
		delete_numbered(children_named(only(this, 'tr'), is_cell), index);
	}
});
const a_cell = (x) => (is_cell(x ?? null) ? x : illegal());
const HTMLTableCellElement = html_interface(
	'HTMLTableCellElement',
	'td th',
	'headers scope:xscope abbr align axis height width ch=char chOff=charoff noWrap:b vAlign bgColor',
	{
		get colSpan() {
			return positive(a_cell(this), 'colspan', 1, 1, 1000) || 1;
		},
		set colSpan(x) {
			x = ulong(x);
			put_attribute(a_cell(this), 'colspan', `${x > 2147483647 ? 1 : x}`);
		},
		get rowSpan() {
			return positive(a_cell(this), 'rowspan', 1, 0, 65534);
		},
		set rowSpan(x) {
			x = ulong(x);
			put_attribute(a_cell(this), 'rowspan', `${x > 2147483647 ? 1 : x}`);
		},
		get cellIndex() {
			const p = a_cell(this).$parent;
			return is_html(p, 'tr') ? place_of(children_named(p, is_cell), this) : -1;
		}
	}
);

// Templates and slots

const HTMLTemplateElement = html_interface(
	'HTMLTemplateElement',
	'template',
	'shadowRootMode:xshadowmode shadowRootDelegatesFocus:b shadowRootClonable:b shadowRootSerializable:b shadowRootSlotAssignment:xslotting shadowRootCustomElementRegistry htmlFor=for',
	{
		get content() {
			return only(this, 'template').$content;
		}
	}
);
const HTMLSlotElement = html_interface('HTMLSlotElement', 'slot', 'name', {
	assignedNodes(options = undefined) {
		const s = only(this, 'slot');
		return copy(dictionary(options).flatten ? flattened(s) : s.$assigned);
	},
	assignedElements(options = undefined) {
		const s = only(this, 'slot'),
			from = dictionary(options).flatten ? flattened(s) : s.$assigned,
			out = [];
		for (let i = 0; i < from.length; i++) if (from[i].$node === 1) $push(out, from[i]);
		return out;
	},
	assign(...nodes) {
		const s = only(this, 'slot');
		for (let i = 0; i < nodes.length; i++)
			if (!is_element(nodes[i]) && !(is_node(nodes[i]) && is_text(nodes[i])))
				type_failure("The provided value is not of type '(Element or Text)'.");
		if (s.$manual !== undefined) for (let i = 0; i < s.$manual.length; i++) s.$manual[i].$by_hand = undefined;
		nodes = unique(nodes);
		// A change of the list alone tells the slot too, even if none of the nodes can be in it.
		const before = s.$manual ?? [],
			root = root_of(s);
		let same = before.length === nodes.length;
		for (let i = 0; same && i < nodes.length; i++) same = before[i] === nodes[i];
		const left = [];
		for (let i = 0; i < nodes.length; i++) {
			const old = nodes[i].$by_hand;
			if (old !== undefined && old !== s) {
				take_out(old.$manual, place_of(old.$manual, nodes[i]));
				$push(left, old);
			}
			nodes[i].$by_hand = s;
		}
		s.$manual = nodes;
		if (root.$mode !== undefined)
			for (let x = root; x !== null; x = following(x, root)) if ((x === s && !same) || has(left, x)) slot_changed(x);
		for (let i = 0; i < left.length; i++) if (root_of(left[i]).$mode !== undefined) slot_changed(left[i]);
		assign_slots(root);
		for (let i = 0; i < left.length; i++) assign_slottables(left[i]);
	}
});
attribute_steps.slot = (e, local, old, value) => {
	if (local === 'name' && (old ?? '') !== (value ?? '') && root_of(e).$mode !== undefined) assign_slots(root_of(e));
};

// Details and dialogs

const HTMLDetailsElement = html_interface('HTMLDetailsElement', 'details', 'name open:b');
attribute_steps.details = (e, local, old, value) => {
	if (local === 'open') {
		if ((old === null) === (value === null)) return;
		toggle_later(e, 'details_toggle', old === null ? 'closed' : 'open', value === null ? 'closed' : 'open');
		if (value !== null) close_others(e);
	} else if (local === 'name' && has_attribute(e, 'open')) close_if_other(e);
};
insert_steps.details = (e) => close_if_other(e);
const same_details = (e, x) =>
	x !== e && is_html(x, 'details') && has_attribute(x, 'open') && get_attribute(x, 'name') === get_attribute(e, 'name');
function close_others(e) {
	if (!get_attribute(e, 'name')) return;
	const root = root_of(e);
	for (let x = root; x !== null; x = following(x, root))
		if (same_details(e, x)) {
			remove_attribute(x, 'open');
			return;
		}
}
function close_if_other(e) {
	if (!has_attribute(e, 'open') || !get_attribute(e, 'name')) return;
	const root = root_of(e);
	for (let x = root; x !== null; x = following(x, root))
		if (same_details(e, x)) {
			remove_attribute(e, 'open');
			return;
		}
}
/** An event that tells of a change from one state to another. Several changes at once are told as one. */
function toggle_later(e, key, before, after, source = null) {
	const waiting = e.$toggles?.[key];
	if (waiting !== undefined) {
		waiting.after = after;
		waiting.source = source;
		stop_timer(waiting.id);
		before = waiting.before;
	}
	const t = ((e.$toggles ??= { __proto__: null })[key] = { __proto__: null, before, after, source, id: 0 });
	t.id = start_timer(
		() => {
			delete e.$toggles[key];
			fire(
				e,
				'toggle',
				ToggleEvent,
				false,
				false,
				{ oldState: t.before, newState: t.after, source: t.source },
				t.source !== null
			);
		},
		0,
		[],
		false
	);
}

/** Whatever is shown above the rest of the page, the last one on top. */
page.top_layer = [];
const to_top = (e) => {
	const at = place_of(page.top_layer, e);
	if (at >= 0) take_out(page.top_layer, at);
	$push(page.top_layer, e);
};
const from_top = (e) => {
	const at = place_of(page.top_layer, e);
	if (at >= 0) take_out(page.top_layer, at);
};
const invalid_state = (message) => dom_error('InvalidStateError', message);
const HTMLDialogElement = html_interface('HTMLDialogElement', 'dialog', 'open:b', {
	get returnValue() {
		return only(this, 'dialog').$return ?? '';
	},
	set returnValue(x) {
		only(this, 'dialog').$return = text(x);
	},
	get closedBy() {
		return closed_by(only(this, 'dialog'));
	},
	set closedBy(x) {
		put_attribute(only(this, 'dialog'), 'closedby', text(x));
	},
	show() {
		const e = only(this, 'dialog');
		if (has_attribute(e, 'open')) {
			if (e.$modal !== true) return;
			invalid_state('The dialog is already open as modal.');
		}
		if (!fire(e, 'beforetoggle', ToggleEvent, false, true, { oldState: 'closed', newState: 'open' }) || has_attribute(e, 'open'))
			return;
		toggle_later(e, 'dialog', 'closed', 'open');
		reacting(() => set_attribute(e, 'open', ''));
		e.$focused_before = page.focused;
		keep_popovers(popover_above(e, null));
		focus_dialog(e);
	},
	showModal() {
		show_modal(only(this, 'dialog'), null);
	},
	close(value = undefined) {
		close_dialog(only(this, 'dialog'), value === undefined ? undefined : text(value));
	},
	requestClose(value = undefined) {
		request_close(only(this, 'dialog'), value === undefined ? undefined : text(value));
	}
});
const closed_by = (e) => {
	const v = ascii_lower(get_attribute(e, 'closedby') ?? '');
	return v === 'any' || v === 'closerequest' || v === 'none' ? v : e.$modal === true ? 'closerequest' : 'none';
};
function show_modal(e, source) {
	if (has_attribute(e, 'open')) {
		if (e.$modal === true) return;
		invalid_state(
			"Failed to execute 'showModal' on 'HTMLDialogElement': The dialog is already open as a non-modal dialog, and therefore cannot be opened as a modal dialog."
		);
	}
	if (e.$document !== page.document)
		invalid_state(
			"Failed to execute 'showModal' on 'HTMLDialogElement': Invalid for dialogs within documents that are not fully active."
		);
	if (!is_connected(e)) invalid_state("Failed to execute 'showModal' on 'HTMLDialogElement': The element is not in a Document.");
	if (e.$popover_open === true)
		invalid_state('The dialog is already open as a Popover, and therefore cannot be opened as a modal dialog.');
	if (
		!fire(
			e,
			'beforetoggle',
			ToggleEvent,
			false,
			true,
			{ oldState: 'closed', newState: 'open', source },
			(source ?? null) !== null
		) ||
		has_attribute(e, 'open') ||
		!is_connected(e) ||
		e.$popover_open === true
	)
		return;
	toggle_later(e, 'dialog', 'closed', 'open', source);
	reacting(() => set_attribute(e, 'open', ''));
	e.$modal = true;
	to_top(e);
	e.$focused_before = page.focused;
	keep_popovers(popover_above(e, null));
	focus_dialog(e);
}
/** Whether `x` is somewhere in what `e` shows, slots included. */
const is_shown_in = (e, x) => {
	for (; x !== null; x = flat_parent(x)) if (x === e) return true;
	return false;
};
function close_dialog(e, value, source = null) {
	if (!has_attribute(e, 'open')) return;
	fire(e, 'beforetoggle', ToggleEvent, false, false, { oldState: 'open', newState: 'closed', source }, source !== null);
	if (!has_attribute(e, 'open')) return;
	toggle_later(e, 'dialog', 'open', 'closed', source);
	reacting(() => remove_attribute(e, 'open'));
	const modal = e.$modal === true;
	e.$modal = undefined;
	from_top(e);
	if (value !== undefined) e.$return = value;
	const back = e.$focused_before ?? null;
	e.$focused_before = undefined;
	if (back !== null && (modal || (page.focused !== null && is_shown_in(e, page.focused)))) focus_element(back);
	if (!$unseen(CLOSES)) at_next_frame(() => fire(e, 'close'));
}
/** Gives false if the page keeps the dialog open. */
function request_close(e, value, source = null, may = true, by_page = true) {
	if (!has_attribute(e, 'open') || !is_connected(e) || e.$document !== page.document) return true;
	e.$wish = value;
	// Whoever asks again while the page is told only changes what the dialog gives. Chrome also forgets the first wish then.
	if (e.$asking !== undefined) {
		e.$asking.by_page = false;
		return true;
	}
	const ask = (e.$asking = { __proto__: null, by_page }),
		opening = e.$opening;
	let go_on;
	try {
		go_on = fire(e, 'cancel', Event, false, may);
	} finally {
		e.$asking = undefined;
	}
	if (go_on && has_attribute(e, 'open') && e.$opening === opening && (ask.by_page || closed_by(e) !== 'none'))
		close_dialog(e, e.$wish, source);
	return go_on;
}
/** Chrome takes the focus away from what has it when a dialog that is inert is shown. The standard, Firefox and Safari do not. */
page.drops_focus = false;
function focus_dialog(e) {
	if (!is_connected(e)) return;
	const target = has_attribute(e, 'autofocus') ? e : (focus_inside(e) ?? e);
	const inert = e.$modal !== true && is_inert(e);
	if (inert && !$unseen(FOCUS)) $seen(BROWSER);
	focus_in_view(target, page.drops_focus || !inert);
	// Nothing else on the page asks for the focus after this.
	page.autofocus = undefined;
}
/** Whether a shadow host gives the focus to something in its shadow tree. */
const hands_on = (e) => e.$shadow !== null && e.$shadow.$delegates;
/** What inside takes the focus for an element: the first that can, and one with `autofocus` before all others. A shadow tree
 *  is only looked into if its host hands the focus on. */
function focus_inside(e) {
	const top = e.$shadow === null ? e : e.$shadow.$delegates ? e.$shadow : null;
	if (top === null) return null;
	const target = (x) => (hands_on(x) ? focus_inside(x) : is_focusable(x) ? x : null);
	let first = null;
	for (let x = following(top, top); x !== null; x = following(x, top)) {
		if (x.$node !== 1) continue;
		const wanted = has_attribute(x, 'autofocus');
		if (first !== null && !wanted) continue;
		const t = target(x);
		if (t !== null && wanted) return t;
		first ??= t;
	}
	return first;
}
/** All dialogs that are open, however that came. */
page.dialogs = [];
function dialog_opened(e) {
	if (!is_connected(e) || !has_attribute(e, 'open') || has(page.dialogs, e)) return;
	$push(page.dialogs, e);
	e.$opening = { __proto__: null };
	watch_closing(e);
}
insert_steps.dialog = (e, connected) => {
	if (connected && e.$document === page.document) dialog_opened(e);
};
attribute_steps.dialog = (e, local, old, value) => {
	if (local !== 'open' || (old === null) === (value === null) || e.$document !== page.document) return;
	if (value !== null) dialog_opened(e);
	else drop_from(page.dialogs, e);
};
remove_steps.dialog = (e) => {
	drop_from(page.dialogs, e);
	if (e.$modal === true) {
		e.$modal = undefined;
		from_top(e);
	}
};

// Popovers

const popover_kind = (e) => {
	const v = get_attribute(e, 'popover');
	if (v === null) return null;
	const low = ascii_lower(v);
	return low === '' || low === 'auto' ? 'auto' : low === 'hint' ? 'hint' : 'manual';
};
/** The popovers that close by themselves, each under those that were opened from it. Hints have a list of their own, which
 *  belongs to the popover that the first of them came from, if one did. */
page.popovers = [];
page.hints = [];
page.hints_of = null;
const closes_itself = (e) => e.$popover_open === true && (has(page.popovers, e) || has(page.hints, e));
const source_in = (options, method) => {
	const x = options.source;
	if (x !== undefined && !(is_element(x) && x.$ns === HTML))
		type_failure(
			`Failed to execute '${method}' on 'HTMLElement': Failed to read the 'source' property from 'ShowPopoverOptions': Failed to convert value to 'HTMLElement'.`
		);
	return x ?? null;
};
function check_popover(e, open, loud) {
	// One that just lost the attribute is still to be closed.
	if (popover_kind(e) === null && !(open && e.$popover_open === true)) {
		if (loud) dom_error('NotSupportedError', 'Not supported on elements that are not popovers.');
		return false;
	}
	if ((e.$popover_open === true) !== open) return false;
	if (!is_connected(e)) {
		if (loud) invalid_state('Invalid on disconnected popover elements.');
		return false;
	}
	if (e.$document !== page.document) {
		if (loud) invalid_state('Invalid for popovers within documents that are not fully active.');
		return false;
	}
	if (is_html(e, 'dialog') && e.$modal === true) {
		if (loud) invalid_state('The dialog is already open as modal.');
		return false;
	}
	if (has(page.fullscreens, e)) {
		if (loud) invalid_state('This element is already in fullscreen mode, and therefore cannot be opened as a popover.');
		return false;
	}
	return true;
}
function show_popover(e, loud, source) {
	if (!check_popover(e, false, loud)) return;
	if (page.popover_moves === true) {
		if (loud)
			invalid_state("Failed to execute 'showPopover' on 'HTMLElement': Invalid to show a popover during another show operation");
		return;
	}
	page.popover_moves = true;
	try {
		if (
			!fire(
				e,
				'beforetoggle',
				ToggleEvent,
				false,
				true,
				{ oldState: 'closed', newState: 'open', source },
				(source ?? null) !== null
			) ||
			!check_popover(e, false, loud)
		)
			return;
		const kind = popover_kind(e);
		let restore = false;
		let list = null;
		if (kind !== 'manual') {
			const above = popover_above(e, source),
				in_hint = above !== null && has(page.hints, above);
			list = kind === 'hint' || in_hint ? page.hints : page.popovers;
			if (in_hint || list === page.popovers) keep_popovers(above);
			else {
				hide_list(page.hints, null, true);
				page.hints_of = above;
			}
			if (popover_kind(e) !== kind) {
				if (loud) invalid_state('The popover attribute was changed.');
				return;
			}
			if (!check_popover(e, false, loud)) return;
			restore = page.popovers.length === 0 && page.hints.length === 0;
		}
		const back = page.focused;
		e.$popover_open = true;
		e.$source = source;
		e.$kind = kind;
		to_top(e);
		if (kind !== 'manual') {
			$push(list, e);
			watch_closing(e);
		}
		if (has_attribute(e, 'autofocus')) focus_in_view(e);
		else {
			const x = is_html(e, 'dialog') ? focus_inside(e) : auto_focus_inside(e);
			if (x !== null) focus_in_view(x);
		}
		if (restore && popover_kind(e) !== null) e.$focused_before = back;
		toggle_later(e, 'popover', 'closed', 'open', source);
	} finally {
		page.popover_moves = undefined;
	}
}
const auto_focus_inside = (e) => {
	for (let x = following(e, e); x !== null; x = following(x, e))
		if (x.$node === 1 && has_attribute(x, 'autofocus') && is_focusable(x)) return x;
	return null;
};
/** The popover that this element is opened from, or null: around it, or around what opens it. A hint is nearer than others. */
function popover_above(e, source) {
	let best = -1,
		hint = -1;
	const look = (n) => {
		for (; n !== null && n !== undefined; n = flat_parent(n)) {
			const at = place_of(page.popovers, n),
				h = place_of(page.hints, n);
			if (h > hint) hint = h;
			if (at > best) best = at;
			if (at >= 0 || h >= 0) return;
		}
	};
	look(flat_parent(e));
	look(source);
	return hint >= 0 ? page.hints[hint] : best < 0 ? null : page.popovers[best];
}
/** Hides what is above `keep` in a list, the last one first, or all of it. */
function hide_list(list, keep, events) {
	const at = keep === null ? -1 : place_of(list, keep);
	for (let i = list.length - 1; i > at && i < list.length; i--) {
		const x = list[i];
		if (is_connected(x)) hide_popover(x, false, events, false);
		// One that cannot be hidden, because it left the page or changed its kind, is just no longer shown.
		if (has(list, x)) close_popover(x, false);
		if (i < list.length - 1) i = list.length;
	}
}
/** Hides all popovers but the given one and those that it was opened from. */
function keep_popovers(keep) {
	if (keep !== null && has(page.hints, keep)) {
		hide_list(page.hints, keep, true);
		hide_list(page.popovers, page.hints_of, true);
		return;
	}
	hide_list(page.hints, null, true);
	hide_list(page.popovers, keep, true);
}
/** What was opened from a popover goes before it does. */
function hide_opened_from(e, events) {
	const at = place_of(page.popovers, e);
	if (has(page.hints, e)) hide_list(page.hints, e, events);
	if (at < 0) return;
	if (page.hints_of !== null && place_of(page.popovers, page.hints_of) >= at) hide_list(page.hints, null, events);
	hide_list(page.popovers, e, events);
}
function hide_popover(e, focus_back, events, loud, source = null) {
	if (!check_popover(e, true, loud)) return;
	const nested = e.$hiding,
		moves = page.popover_moves;
	if (nested === true) events = false;
	e.$hiding = true;
	page.popover_moves = true;
	try {
		hide_opened_from(e, events);
		if (!check_popover(e, true, loud)) return;
		if (events) {
			fire(e, 'beforetoggle', ToggleEvent, false, false, { oldState: 'open', newState: 'closed', source }, source !== null);
			if (!check_popover(e, true, false)) return;
		}
		if (e.$interest_from !== undefined) {
			interest_hides(e, events);
			if (!check_popover(e, true, false)) return;
		}
		close_popover(e, focus_back, events ? source : undefined);
	} finally {
		e.$hiding = nested;
		page.popover_moves = moves;
	}
}
/** With what closes it, or null for nothing, the page is told, and without that it is not. */
function close_popover(e, focus_back, told = undefined) {
	from_top(e);
	const back = e.$focused_before,
		hushes = e.$hushes;
	drop_from(page.popovers, e);
	drop_from(page.hints, e);
	if (page.hints.length === 0) page.hints_of = null;
	e.$popover_open = undefined;
	e.$source = undefined;
	e.$kind = undefined;
	e.$focused_before = undefined;
	e.$by_interest = e.$hushes = undefined;
	if (told !== undefined) toggle_later(e, 'popover', 'open', 'closed', told);
	if (e.$list_of !== undefined) {
		if (focus_back) focus_element(e.$list_of);
		else focus_may_go();
		return;
	}
	if (page.focused === null || !contains_through_shadows(e, page.focused)) return;
	if (back && focus_back) {
		// The focus that comes back from a target would show it again.
		if (hushes === true && interest_target(back) === e) back.$hushed = true;
		focus_element(back);
	} else focus_may_go();
}

// What the page says about any element

/** Handlers that a body gives to the window. */
const window_handlers =
	'afterprint beforeprint beforeunload hashchange languagechange message messageerror offline online pagehide pagereveal pageshow pageswap popstate rejectionhandled storage unhandledrejection unload';
const all_handlers =
	'abort auxclick beforeinput beforematch beforetoggle blur cancel canplay canplaythrough change click close command contextlost contextmenu contextrestored copy cuechange cut dblclick drag dragend dragenter dragleave dragover dragstart drop durationchange emptied ended error focus formdata input invalid keydown keypress keyup load loadeddata loadedmetadata loadstart mousedown mouseenter mouseleave mousemove mouseout mouseover mouseup paste pause play playing progress ratechange reset resize scroll scrollend securitypolicyviolation seeked seeking select slotchange stalled submit suspend timeupdate toggle volumechange waiting webkitanimationend webkitanimationiteration webkitanimationstart webkittransitionend wheel animationcancel animationend animationiteration animationstart transitioncancel transitionend transitionrun transitionstart gotpointercapture lostpointercapture pointercancel pointerdown pointerenter pointerleave pointermove pointerout pointerover pointerrawupdate pointerup selectionchange selectstart';
/** Chrome has these only as attributes. */
const known_handlers = set_of(
		`${all_handlers} beforecopy beforecut beforepaste contentvisibilityautostatechange installresult location mousewheel promptaction promptdismiss scrollsnapchange scrollsnapchanging stream touchcancel touchend touchmove touchstart validationstatuschange webkitfullscreenchange webkitfullscreenerror`
	),
	body_handlers = set_of(`${window_handlers} blur error focus load resize scroll`);
function wake_handlers(e) {
	const all = e.$asleep,
		names = $ownKeys(all);
	e.$asleep = undefined;
	for (let i = 0; i < names.length; i++)
		if (may_run_inline(e, 'attribute', all[names[i]])) set_handler(e, names[i], null, all[names[i]]);
}
function any_attribute_changed(e, local, old, value) {
	if (starts_with(local, 'on')) {
		const name = $sub(local, 2, local.length),
			body = e.$ns === HTML && (e.$local === 'body' || e.$local === 'frameset');
		const to_window = body && body_handlers[name] === true;
		if (known_handlers[name] === true || to_window) {
			// In a document without a window nothing runs. The text waits until the element comes to one that has it.
			const target = !to_window ? e : e.$document === page.document ? page.window : null;
			if (target !== null) {
				const here = e.$document === page.document;
				if (value === null || (here && !may_run_inline(e, 'attribute', value))) set_handler(target, name, null);
				else if (here) set_handler(target, name, null, value);
				else (e.$asleep ??= { __proto__: null })[name] = value;
				if (value === null && e.$asleep !== undefined) delete e.$asleep[name];
			}
		}
	}
	// Chrome lets the elements that a program gave outlive what the attribute says, for two of the attributes.
	if (starts_with(local, 'aria-') && e.$aria_elements !== undefined && local !== 'aria-actions' && local !== 'aria-owns')
		delete e.$aria_elements[local];
	if (e.$elements !== undefined && e.$elements[local] !== undefined) delete e.$elements[local];
	if (local === 'interestfor' && page.old === undefined) interest_changes(e, old);
	if (local === 'popover' && e.$ns === HTML && e.$popover_open === true && popover_kind(e) !== e.$kind)
		hide_popover(e, true, true, false);
	if (!page.motion && (local === 'style' || local === 'class') && is_connected(e)) $push(page.restyled, e);
	if (local === 'nonce') e.$nonce = value ?? undefined;
	if (local === 'focusgroup') page.groups = true;
	if (local === 'id' || local === 'form') owner_names_changed(e, local);
	if (local === 'disabled' && e.$ns === HTML && (value === null) !== (old === null)) disabled_changed(e);
}
const body_target = (x) =>
	is_html(x, 'body') || is_html(x, 'frameset')
		? x.$document === page.document
			? page.window
			: null
		: is_target(x)
			? x
			: illegal();
add_handlers(HTMLElement.prototype, all_handlers);
for (const F of [HTMLBodyElement, HTMLFrameSetElement])
	add_handlers(F.prototype, `${window_handlers} blur error focus load resize scroll`, body_target);
add_handlers(Document.prototype, `${all_handlers} readystatechange visibilitychange pointerlockchange pointerlockerror`);

/** What a node leaves behind when it goes out of the document. */
function left_document(e) {
	if (page.interests !== null) interest_parts(e);
	if (page.focused === e) page.focused = null;
	if (e.$list !== undefined && e.$list.$popover_open === true) left_document(e.$list);
	if (e.$popover_open === true) {
		hide_opened_from(e, false);
		close_popover(e, false);
	}
	if (page.fullscreens.length > 0 && has(page.fullscreens, e)) fullscreen_left(e);
	if (page.pointer === e) leave_pointer_lock();
	if (e.$motion !== undefined && page.old === undefined) for (const part in e.$motion) stop_part(e.$motion[part]);
	for (const id in page.pointers) if (page.pointers[id].next === e) page.pointers[id].next = null;
}

// SVG and MathML

const SVGElement = new_interface('SVGElement', Element, null, {
	get ownerSVGElement() {
		for (let p = parent_element(svg_element(this)); p !== null; p = parent_element(p))
			if (p.$ns === SVG && p.$local === 'svg') return p;
		return null;
	},
	get viewportElement() {
		return this.ownerSVGElement;
	},
	get className() {
		const e = svg_element(this);
		return kept(e, 'class', () => new_animated(e, 'class'));
	}
});
const svg_element = (x) => (is_element(x) && x.$ns === SVG ? x : illegal());
$members(SVGElement.prototype, shared_members());
reflect(SVGElement, group_words);
add_accessor(
	SVGElement.prototype,
	'nonce',
	function () {
		const e = element_of(this);
		return e.$nonce ?? get_attribute(e, 'nonce') ?? '';
	},
	function (x) {
		element_of(this).$nonce = text(x);
	}
);
add_handlers(SVGElement.prototype, all_handlers);
const animated_of = (x) => ($isObject(x) && x.$animated !== undefined ? x : illegal());
const SVGAnimatedString = new_interface('SVGAnimatedString', null, null, {
	get baseVal() {
		return (
			get_attribute(animated_of(this).$animated, this.$attribute) ??
			(this.$attribute === 'href' ? xlink_href(this.$animated) : '') ??
			''
		);
	},
	set baseVal(x) {
		const e = animated_of(this).$animated;
		put_attribute(
			e,
			this.$attribute,
			attribute_text(e, this.$attribute, null, x, "set the 'baseVal' property on 'SVGAnimatedString'")
		);
	},
	get animVal() {
		return animated_of(this).baseVal;
	}
});
const xlink_href = (e) => {
	const at = attribute_at(e, XLINK, 'href');
	return at < 0 ? '' : e.$attrs[at].$value;
};
const new_animated = (e, attribute) => {
	const a = $make(SVGAnimatedString.prototype, 'Plain');
	a.$animated = e;
	a.$attribute = attribute;
	return a;
};
const svg_interface = (name, names, up, members = {}) => {
	const F = new_interface(name, up, null, members),
		list = words(names);
	for (let i = 0; i < list.length; i++) svg_interfaces[list[i]] = F;
	return F;
};
const SVGGraphicsElement = svg_interface('SVGGraphicsElement', '', SVGElement, {
	getBBox() {
		svg_element(this);
		$refuse('layout');
	},
	getCTM() {
		svg_element(this);
		$refuse('layout');
	},
	getScreenCTM() {
		svg_element(this);
		$refuse('layout');
	}
});
const SVGGeometryElement = svg_interface('SVGGeometryElement', '', SVGGraphicsElement, {
	getTotalLength() {
		return layout_of(svg_element(this), 'getTotalLength');
	},
	getPointAtLength(distance) {
		svg_element(this);
		$refuse('layout');
	}
});
const SVGSVGElement = svg_interface('SVGSVGElement', 'svg', SVGGraphicsElement, {
	getElementById(id) {
		return by_id(svg_element(this), text(id));
	}
});
const SVGTextContentElement = svg_interface('SVGTextContentElement', '', SVGGraphicsElement, {
	getComputedTextLength() {
		return layout_of(svg_element(this), 'getComputedTextLength');
	}
});
const SVGTextPositioningElement = svg_interface('SVGTextPositioningElement', '', SVGTextContentElement);
const svg_href = {
	get href() {
		const e = svg_element(this);
		return kept(e, 'href', () => new_animated(e, 'href'));
	}
};
for (const [name, tag, up] of [
	['SVGGElement', 'g', SVGGraphicsElement],
	['SVGDefsElement', 'defs', SVGGraphicsElement],
	['SVGSwitchElement', 'switch', SVGGraphicsElement],
	['SVGForeignObjectElement', 'foreignObject', SVGGraphicsElement],
	['SVGPathElement', 'path', SVGGeometryElement],
	['SVGRectElement', 'rect', SVGGeometryElement],
	['SVGCircleElement', 'circle', SVGGeometryElement],
	['SVGEllipseElement', 'ellipse', SVGGeometryElement],
	['SVGLineElement', 'line', SVGGeometryElement],
	['SVGPolylineElement', 'polyline', SVGGeometryElement],
	['SVGPolygonElement', 'polygon', SVGGeometryElement],
	['SVGTextElement', 'text', SVGTextPositioningElement],
	['SVGTSpanElement', 'tspan', SVGTextPositioningElement],
	['SVGDescElement', 'desc', SVGElement],
	['SVGMetadataElement', 'metadata', SVGElement],
	['SVGTitleElement', 'title', SVGElement],
	['SVGSymbolElement', 'symbol', SVGGraphicsElement],
	['SVGMarkerElement', 'marker', SVGElement],
	['SVGMaskElement', 'mask', SVGElement],
	['SVGClipPathElement', 'clipPath', SVGElement],
	['SVGStopElement', 'stop', SVGElement],
	['SVGFilterElement', 'filter', SVGElement],
	['SVGViewElement', 'view', SVGElement],
	['SVGStyleElement', 'style', SVGElement],
	['SVGAnimationElement', '', SVGElement],
	['SVGGradientElement', '', SVGElement]
])
	svg_interface(name, tag, up);
for (const [name, tag, up] of [
	['SVGUseElement', 'use', SVGGraphicsElement],
	['SVGImageElement', 'image', SVGGraphicsElement],
	['SVGAElement', 'a', SVGGraphicsElement],
	['SVGTextPathElement', 'textPath', SVGTextContentElement],
	['SVGScriptElement', 'script', SVGElement],
	['SVGPatternElement', 'pattern', SVGElement],
	['SVGLinearGradientElement', 'linearGradient', interfaces.SVGGradientElement],
	['SVGRadialGradientElement', 'radialGradient', interfaces.SVGGradientElement],
	['SVGMPathElement', 'mpath', SVGElement]
])
	$members(svg_interface(name, tag, up).prototype, svg_href);
reflect(interfaces.SVGScriptElement, 'async:b type');
reflect(interfaces.SVGAElement, 'download hreflang ping referrerPolicy:xreferrer rel relList:t=rel type');
$members(interfaces.SVGStyleElement.prototype, {
	get sheet() {
		return sheet_for(svg_element(this));
	}
});
for (const [name, tag] of [
	['SVGAnimateElement', 'animate'],
	['SVGAnimateMotionElement', 'animateMotion'],
	['SVGAnimateTransformElement', 'animateTransform'],
	['SVGSetElement', 'set']
])
	svg_interface(name, tag, interfaces.SVGAnimationElement);
for (const name of [
	'Blend',
	'ColorMatrix',
	'ComponentTransfer',
	'Composite',
	'ConvolveMatrix',
	'DiffuseLighting',
	'DisplacementMap',
	'DistantLight',
	'DropShadow',
	'Flood',
	'FuncA',
	'FuncB',
	'FuncG',
	'FuncR',
	'GaussianBlur',
	'Image',
	'Merge',
	'MergeNode',
	'Morphology',
	'Offset',
	'PointLight',
	'SpecularLighting',
	'SpotLight',
	'Tile',
	'Turbulence'
])
	svg_interface(`SVGFE${name}Element`, `fe${name}`, SVGElement);
const MathMLElement = new_interface('MathMLElement', Element, null, shared_members());
reflect(MathMLElement, group_words);
add_handlers(MathMLElement.prototype, all_handlers);
