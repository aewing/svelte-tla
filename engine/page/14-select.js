// Selectors: reading them, and asking whether an element fits.
//
// A list is an array of whole selectors. A whole selector is { parts, by, weight }: `parts` from left to right, and `by[i]`
// tells how part i is reached from the one before it: ' ', '>', '+' or '~'. A part is a list of tests { kind, ... }.

const is_name_char = (c) => is_ascii_letter(c) || (c >= 48 && c <= 57) || c === 45 || c === 95 || c >= 128;
/** Reads text of CSS by position: `s` and `at`. */
const css_reader = (s) => ({ __proto__: null, s, at: 0 });
const css_peek = (r) => (r.at < r.s.length ? $charCode(r.s, r.at) : -1);
const bad_selector = (s) => dom_error('SyntaxError', `'${s}' is not a valid selector.`);
function css_spaces(r) {
	const from = r.at;
	for (;;) {
		while (r.at < r.s.length && is_space($charCode(r.s, r.at))) r.at++;
		if (css_peek(r) === 47 && $charCode(r.s, r.at + 1) === 42) { const e = $indexOf(r.s, '*/', r.at + 2); r.at = e < 0 ? r.s.length : e + 2; } else return r.at > from;
	}
}
/** A character that is written with a backslash. */
function css_escape(r) {
	r.at++;
	if (r.at >= r.s.length) return '\ufffd';
	let n = 0, count = 0;
	while (count < 6 && r.at < r.s.length) { const d = hex_digit($charCode(r.s, r.at)); if (d < 0) break; n = n * 16 + d; count++; r.at++; }
	if (count === 0) { const c = $charCode(r.s, r.at), wide = c >= 0xd800 && c < 0xdc00 && r.at + 1 < r.s.length; r.at += wide ? 2 : 1; return $sub(r.s, r.at - (wide ? 2 : 1), r.at); }
	if (r.at < r.s.length && is_space($charCode(r.s, r.at))) r.at++;
	return n === 0 || n > 0x10ffff || (n >= 0xd800 && n < 0xe000) ? '\ufffd' : point_text(n);
}
/** Whether an identifier starts at `at`. */
const ident_at = (s, at) => { const c = at < s.length ? $charCode(s, at) : -1, d = at + 1 < s.length ? $charCode(s, at + 1) : -1; if (c === 45) return d === 45 || (d === 92 && at + 2 < s.length && $charCode(s, at + 2) !== 10) || (is_name_char(d) && !(d >= 48 && d <= 57)); return c === 92 ? d >= 0 && d !== 10 : is_name_char(c) && !(c >= 48 && c <= 57); };
function css_name(r) {
	let out = '', from = r.at;
	while (r.at < r.s.length) {
		const c = $charCode(r.s, r.at);
		if (is_name_char(c)) r.at++;
		else if (c === 0) { out += `${$sub(r.s, from, r.at)}\ufffd`; from = ++r.at; } else if (c === 92 && $charCode(r.s, r.at + 1) !== 10) { out += $sub(r.s, from, r.at) + css_escape(r); from = r.at; } else break;
	}
	return out + $sub(r.s, from, r.at);
}
/** A quoted text, or undefined if it does not end. */
function css_string(r) {
	const q = $charCode(r.s, r.at);
	let out = '';
	for (r.at++; r.at < r.s.length; ) {
		const c = $charCode(r.s, r.at);
		if (c === q) { r.at++; return out; }
		if (c === 10) return undefined;
		if (c === 92) { if (r.at + 1 >= r.s.length) { r.at++; return out; } if ($charCode(r.s, r.at + 1) === 10) { r.at += 2; continue; } out += css_escape(r); continue; }
		out += $sub(r.s, r.at, r.at + 1);
		r.at++;
	}
	return out;
}

function parse_selectors(s) {
	const r = css_reader(s), list = selector_list(r, s, { __proto__: null, relative: false });
	if (r.at < s.length) bad_selector(s);
	return list;
}
/** Selectors with commas between them, up to the end or a closing bracket. With `loose`, those that make no sense are left out. */
function selector_list(r, all, how) {
	const out = [];
	css_spaces(r);
	if (how.loose && (css_peek(r) === 41 || css_peek(r) < 0)) return out;
	for (;;) {
		if (how.loose) {
			const from = r.at;
			try { $push(out, whole_selector(r, all, how)); if (css_peek(r) !== 44 && css_peek(r) !== 41 && css_peek(r) >= 0) bad_selector(all); } catch (e) {
				if (!$isObject(e) || e.$name !== 'SyntaxError') throw e;
				r.at = from;
				let depth = 0;
				for (; r.at < r.s.length; r.at++) { const c = $charCode(r.s, r.at); if (c === 40 || c === 91) depth++; else if (c === 93) depth--; else if (c === 41) { if (depth === 0) break; depth--; } else if (c === 44 && depth === 0) break; }
			}
		} else $push(out, whole_selector(r, all, how));
		if (css_peek(r) !== 44) return out;
		r.at++;
		css_spaces(r);
	}
}
function whole_selector(r, all, how) {
	const x = { __proto__: null, parts: [], by: [], weight: 0, pseudo: undefined };
	let by = ' ';
	css_spaces(r);
	if (how.relative) { const c = css_peek(r); if (c === 62 || c === 43 || c === 126) { by = $char(c); r.at++; css_spaces(r); } $push(x.parts, [{ __proto__: null, kind: 'scope' }]); $push(x.by, ' '); }
	for (;;) {
		const part = compound(r, all, how, x);
		if (part.length === 0) bad_selector(all);
		$push(x.parts, part);
		$push(x.by, by);
		const gap = css_spaces(r), c = css_peek(r);
		if (c < 0 || c === 44 || c === 41) return x;
		if (x.pseudo !== undefined) bad_selector(all);
		if (c === 62 || c === 43 || c === 126) { by = $char(c); r.at++; css_spaces(r); } else if (gap) by = ' '; else bad_selector(all);
	}
}
const heavier = (list) => { let n = 0; for (let i = 0; i < list.length; i++) n = $max(n, list[i].weight); return n; };
const A_ID = 1000000, A_CLASS = 1000, A_TYPE = 1;
function compound(r, all, how, x) {
	const tests = [], add = (t, weight) => { $push(tests, t); x.weight += weight; };
	const c = css_peek(r);
	if (c === 42 || c === 124 || ident_at(r.s, r.at)) {
		let first = null, any_ns = true;
		const word = () => { if (css_peek(r) === 42) { r.at++; return '*'; } if (!ident_at(r.s, r.at)) bad_selector(all); return css_name(r); };
		if (c !== 124) first = word();
		if (css_peek(r) === 124 && $charCode(r.s, r.at + 1) !== 61) {
			// `*|name` is any namespace and `|name` none. Others would have to be declared, which nobody can here.
			r.at++;
			if (first !== null && first !== '*') bad_selector(all);
			any_ns = first === '*';
			first = word();
		}
		if (first !== '*') add({ __proto__: null, kind: 'type', name: first, low: ascii_lower(first), any_ns }, A_TYPE); else $push(tests, { __proto__: null, kind: any_ns ? 'any' : 'no-ns' });
	}
	for (;;) {
		const d = css_peek(r);
		if (x.pseudo !== undefined && d !== 58) return tests;
		if (d === 35) { r.at++; if (r.at >= r.s.length || !(is_name_char(css_peek(r)) || css_peek(r) === 92)) bad_selector(all); if (!ident_at(r.s, r.at)) bad_selector(all); add({ __proto__: null, kind: 'id', name: css_name(r) }, A_ID); } else if (d === 46) { r.at++; if (!ident_at(r.s, r.at)) bad_selector(all); add({ __proto__: null, kind: 'class', name: css_name(r) }, A_CLASS); } else if (d === 91) add(attribute_test(r, all), A_CLASS);
		else if (d === 38) { r.at++; add({ __proto__: null, kind: 'nest' }, 0); } else if (d === 58) pseudo(r, all, how, x, add);
		else return tests;
	}
}
const loose_values = set_of('accept accept-charset align alink axis bgcolor charset checked clear codetype color compact declare defer dir direction disabled enctype face frame hreflang http-equiv lang language link media method multiple nohref noresize noshade nowrap readonly rel rev rules scope scrolling selected shape target text type valign valuetype vlink');
function attribute_test(r, all) {
	r.at++;
	css_spaces(r);
	let any_ns = false;
	if (css_peek(r) === 42) { r.at++; if (css_peek(r) !== 124) bad_selector(all); r.at++; any_ns = true; } else if (css_peek(r) === 124) r.at++;
	if (!ident_at(r.s, r.at)) bad_selector(all);
	const name = css_name(r), t = { __proto__: null, kind: 'attribute', name, low: ascii_lower(name), any_ns, op: '', value: '', fold: undefined };
	if (css_peek(r) === 124 && $charCode(r.s, r.at + 1) !== 61) bad_selector(all);
	css_spaces(r);
	const c = css_peek(r);
	if (c === 93) { r.at++; return t; }
	if (c < 0) return t;
	if (c === 61) { t.op = '='; r.at++; } else { t.op = $char(c); if ($indexOf('~|^$*', t.op, 0) < 0 || $charCode(r.s, r.at + 1) !== 61) bad_selector(all); r.at += 2; }
	css_spaces(r);
	const q = css_peek(r);
	if (q === 34 || q === 39) { const v = css_string(r); if (v === undefined) bad_selector(all); t.value = v; } else { if (!ident_at(r.s, r.at)) bad_selector(all); t.value = css_name(r); }
	css_spaces(r);
	const flag = css_peek(r) | 32;
	if (css_peek(r) >= 0 && (flag === 105 || flag === 115)) { t.fold = flag === 105; r.at++; css_spaces(r); }
	if (css_peek(r) === 93) r.at++; else if (css_peek(r) >= 0) bad_selector(all);
	return t;
}
const plain_states = set_of('active any-link autofill -webkit-autofill checked default defined disabled empty enabled first-child first-of-type focus focus-visible focus-within fullscreen -webkit-full-screen hover in-range indeterminate invalid last-child last-of-type link modal muted only-child only-of-type open optional out-of-range paused placeholder-shown playing popover-open read-only read-write required root scope seeking stalled target user-invalid user-valid valid visited buffering volume-locked picture-in-picture host');
const functions_of = set_of('is where not has -webkit-any matches nth-child nth-last-child nth-of-type nth-last-of-type lang dir state host host-context');
const old_pseudo_elements = set_of('before after first-line first-letter'), pseudo_elements = set_of('before after first-line first-letter backdrop placeholder selection marker file-selector-button cue grammar-error spelling-error target-text details-content search-text checkmark picker-icon view-transition scroll-marker scroll-marker-group column');
function pseudo(r, all, how, x, add) {
	r.at++;
	const element = css_peek(r) === 58;
	if (element) r.at++;
	if (!ident_at(r.s, r.at)) bad_selector(all);
	const name = ascii_lower(css_name(r)), call = css_peek(r) === 40;
	if (element || (old_pseudo_elements[name] === true && !call)) {
		if (how.inside) bad_selector(all);
		let more = '';
		if (call) { if (name !== 'part' && name !== 'slotted' && name !== 'highlight' && name !== 'picker' && !starts_with(name, 'view-transition-') && name !== 'cue') bad_selector(all); const from = r.at + 1; let depth = 0; do { const c = css_peek(r); if (c === 40) depth++; else if (c === 41) depth--; r.at++; } while (depth > 0 && r.at < r.s.length); more = $sub(r.s, from, r.at - 1); } else if (pseudo_elements[name] !== true && !starts_with(name, '-webkit-')) bad_selector(all);
		x.pseudo = `::${name}`;
		x.pseudo_args = more;
		if (name === 'slotted') { const inner = css_reader(more); x.slotted = selector_list(inner, all, { __proto__: null, inside: true }); }
		add({ __proto__: null, kind: 'pseudo-element', name }, A_TYPE);
		return;
	}
	if (x.pseudo !== undefined && !call && name !== 'hover' && name !== 'active' && name !== 'focus') bad_selector(all);
	if (!call) { if (plain_states[name] !== true) bad_selector(all); add({ __proto__: null, kind: 'state', name }, name === 'scope' && how.relative ? A_CLASS : A_CLASS); return; }
	if (functions_of[name] !== true) bad_selector(all);
	r.at++;
	css_spaces(r);
	const t = { __proto__: null, kind: name, list: undefined };
	let weight = A_CLASS;
	switch (name) {
		case 'is': case 'where': case '-webkit-any': case 'matches': t.kind = 'is'; t.list = selector_list(r, all, { __proto__: null, inside: true, loose: true }); weight = name === 'where' ? 0 : heavier(t.list); break;
		case 'not': t.list = selector_list(r, all, { __proto__: null, inside: true }); weight = heavier(t.list); break;
		case 'has': if (how.in_has) bad_selector(all); t.list = selector_list(r, all, { __proto__: null, inside: true, relative: true, in_has: true }); weight = heavier(t.list); break;
		case 'nth-child': case 'nth-last-child': case 'nth-of-type': case 'nth-last-of-type': {
			const n = read_nth(r);
			if (n === undefined) bad_selector(all);
			t.kind = 'nth';
			t.a = n[0];
			t.b = n[1];
			t.last = name === 'nth-last-child' || name === 'nth-last-of-type';
			t.type = name === 'nth-of-type' || name === 'nth-last-of-type';
			css_spaces(r);
			if (!t.type && ascii_lower($sub(r.s, r.at, r.at + 2)) === 'of' && !is_name_char(r.at + 2 < r.s.length ? $charCode(r.s, r.at + 2) : 0)) { r.at += 2; t.list = selector_list(r, all, { __proto__: null, inside: true }); weight += heavier(t.list); }
			break;
		}
		case 'lang': { t.names = []; for (;;) { css_spaces(r); const c = css_peek(r); if (c === 34 || c === 39) { const v = css_string(r); if (v === undefined) bad_selector(all); $push(t.names, v); } else { const star = c === 42 ? (r.at++, '*') : ''; if (star === '' && !ident_at(r.s, r.at)) bad_selector(all); $push(t.names, star + css_name(r)); } css_spaces(r); if (css_peek(r) !== 44) break; r.at++; } break; }
		case 'dir': case 'state': if (!ident_at(r.s, r.at)) bad_selector(all); t.name = css_name(r); break;
		case 'host': case 'host-context': t.list = [whole_selector(r, all, { __proto__: null, inside: true })]; weight += t.list[0].weight; break;
	}
	css_spaces(r);
	if (css_peek(r) === 41) r.at++; else if (css_peek(r) >= 0) bad_selector(all);
	add(t, weight);
}
/** `an+b`, `odd` or `even` as [a, b]. */
function read_nth(r) {
	const s = r.s, word = (w) => ascii_lower($sub(s, r.at, r.at + w.length)) === w && !is_name_char(r.at + w.length < s.length ? $charCode(s, r.at + w.length) : 0);
	if (word('odd')) { r.at += 3; return [2, 1]; }
	if (word('even')) { r.at += 4; return [2, 0]; }
	const sign = () => { const c = css_peek(r); if (c === 43 || c === 45) { r.at++; return c === 45 ? -1 : 1; } return 0; };
	const number = () => { const from = r.at; let n = 0; while (r.at < s.length && $charCode(s, r.at) >= 48 && $charCode(s, r.at) <= 57) n = n * 10 + $charCode(s, r.at++) - 48; return r.at === from ? undefined : n; };
	const first = sign(), n = number();
	if ((css_peek(r) | 32) !== 110) return n === undefined ? undefined : [0, (first || 1) * n];
	r.at++;
	const a = (first || 1) * (n ?? 1);
	if (css_peek(r) === 45 && r.at + 1 < s.length && $charCode(s, r.at + 1) >= 48 && $charCode(s, r.at + 1) <= 57) { r.at++; return [a, -number()]; }
	const back = r.at;
	css_spaces(r);
	const second = sign();
	if (second === 0) { r.at = back; return is_name_char(css_peek(r)) ? undefined : [a, 0]; }
	css_spaces(r);
	const b = number();
	return b === undefined ? undefined : [a, second * b];
}

/** Whether an element fits one of the selectors. `scope` is what `:scope` means. */
function matches(e, list, scope) { for (let i = 0; i < list.length; i++) if (list[i].pseudo === undefined && fits(e, list[i], list[i].parts.length - 1, scope)) return true; return false; }
function fits(e, x, i, scope, in_root = undefined) {
	const part = x.parts[i];
	for (let j = 0; j < part.length; j++) if (!passes(e, part[j], scope, in_root)) return false;
	if (i === 0) return true;
	switch (x.by[i]) {
		case '>': { const p = up_from(e, x.parts[i - 1], in_root); return p !== null && fits(p, x, i - 1, scope, in_root); }
		case '+': { const p = previous_element(e); return p !== null && fits(p, x, i - 1, scope, in_root); }
		case '~': for (let p = previous_element(e); p !== null; p = previous_element(p)) if (fits(p, x, i - 1, scope, in_root)) return true; return false;
		default: for (let p = up_from(e, x.parts[i - 1], in_root); p !== null; p = up_from(p, x.parts[i - 1], in_root)) if (fits(p, x, i - 1, scope, in_root)) return true; return false;
	}
}
const asks_host = (part) => { for (let j = 0; j < part.length; j++) if (part[j].kind === 'host' || part[j].kind === 'host-context' || (part[j].kind === 'state' && part[j].name === 'host')) return true; return false; };
/** The one above. A sheet of a shadow tree also sees the host. A fragment counts only for `:scope`. */
function up_from(e, part, in_root) {
	if (e.$node !== 1) return null;
	const p = e.$parent;
	if (p === null) return null;
	if (p.$node === 1) return p;
	if (in_root !== undefined && p === in_root && asks_host(part)) return p.$host;
	return p.$node === 11 && part.length === 1 && (part[0].kind === 'scope' || (part[0].kind === 'state' && part[0].name === 'scope')) ? p : null;
}
const same_kind = (a, b) => a.$local === b.$local && a.$ns === b.$ns;
function passes(e, t, scope, in_root) {
	if (e.$node !== 1) return (t.kind === 'scope' || (t.kind === 'state' && t.name === 'scope')) && e === scope;
	switch (t.kind) {
		case 'any': return true;
		case 'no-ns': return e.$ns === null;
		case 'type': return (e.$ns === HTML && e.$document.$html ? e.$local === t.low : e.$local === t.name) && (t.any_ns || e.$ns === null);
		case 'id': { const id = get_attribute(e, 'id'); return id !== null && (id === t.name || (e.$document.$mode_name === 'BackCompat' && ascii_lower(id) === ascii_lower(t.name))); }
		case 'class': { const c = get_attribute(e, 'class'); if (c === null) return false; const quirky = e.$document.$mode_name === 'BackCompat'; return has(words(quirky ? ascii_lower(c) : c), quirky ? ascii_lower(t.name) : t.name); }
		case 'attribute': {
			const html = e.$ns === HTML && e.$document.$html, want = html ? t.low : t.name;
			for (let i = 0; i < e.$attrs.length; i++) { const a = e.$attrs[i]; if (a.$local === want && (t.any_ns || a.$ns === null) && value_fits(a.$value, t, t.fold ?? (html && loose_values[t.low] === true))) return true; }
			return false;
		}
		case 'state': return in_state(e, t.name, scope, in_root);
		case 'scope': return e === scope;
		case 'nest': return e === (scope ?? root_element(e.$document));
		case 'is': return any_fits(e, t.list, scope, in_root);
		case 'not': return !any_fits(e, t.list, scope, in_root);
		case 'has': return has_below(e, t.list);
		case 'host': return in_root !== undefined && in_root.$host === e && any_fits(e, t.list, scope, undefined);
		case 'host-context': if (in_root === undefined || in_root.$host !== e) return false; for (let x = e; x !== null; x = flat_parent(x)) if (any_fits(x, t.list, scope, undefined)) return true; return false;
		case 'nth': {
			if (t.list !== undefined && !any_fits(e, t.list, scope, in_root)) return false;
			let n = 1;
			for (let x = t.last ? next_element(e) : previous_element(e); x !== null; x = t.last ? next_element(x) : previous_element(x)) if (t.type ? same_kind(x, e) : t.list === undefined || any_fits(x, t.list, scope, in_root)) n++;
			const d = n - t.b;
			return t.a === 0 ? d === 0 : d % t.a === 0 && d / t.a >= 0;
		}
		case 'lang': {
			let lang = null;
			for (let x = e; x !== null && lang === null; x = parent_element(x)) { const at = attribute_at(x, XML, 'lang'); lang = at >= 0 ? x.$attrs[at].$value : x.$ns === HTML || x.$ns === SVG ? get_attribute(x, 'lang') : null; }
			if (lang === null) return has(t.names, '');
			for (let i = 0; i < t.names.length; i++) if (lang_fits(lang, t.names[i])) return true;
			return false;
		}
		case 'dir': return direction_of(e) === ascii_lower(t.name);
		case 'state-of': return false;
		case 'pseudo-element': return true;
	}
	if (t.kind === 'state') return false;
	return false;
}
const lang_fits = (lang, range) => {
	if (range === '') return lang === '';
	if (lang === '') return false;
	const a = split(ascii_lower(lang), '-'), b = split(ascii_lower(range), '-');
	if (b[0] !== '*' && b[0] !== a[0]) return false;
	let i = 1;
	for (let j = 1; j < b.length; ) { if (b[j] === '*') { j++; continue; } if (i >= a.length) return false; if (a[i] === b[j]) { i++; j++; } else if (a[i].length === 1) return false; else i++; }
	return true;
};
const any_fits = (e, list, scope, in_root) => { for (let i = 0; i < list.length; i++) if (list[i].pseudo === undefined && fits(e, list[i], list[i].parts.length - 1, scope, in_root)) return true; return false; };
function has_below(e, list) {
	for (let i = 0; i < list.length; i++) {
		const x = list[i], by = x.by[1], last = x.parts.length - 1;
		if (by === ' ' || by === '>') { for (let n = following(e, e); n !== null; n = following(n, e)) if (n.$node === 1 && fits(n, x, last, e)) return true; } else for (let s = next_element(e); s !== null; s = next_element(s)) for (let n = s; n !== null; n = following(n, s)) if (n.$node === 1 && fits(n, x, last, e)) return true;
	}
	return false;
}
function value_fits(v, t, fold) {
	let want = t.value;
	if (fold) { v = ascii_lower(v); want = ascii_lower(want); }
	switch (t.op) {
		case '': return true;
		case '=': return v === want;
		case '~': return want !== '' && has(words(v), want) && words(want).length === 1;
		case '|': return v === want || starts_with(v, `${want}-`);
		case '^': return want !== '' && starts_with(v, want);
		case '$': return want !== '' && ends_with(v, want);
		default: return want !== '' && $indexOf(v, want, 0) >= 0;
	}
}
const can_disable = set_of('button input select textarea optgroup option fieldset');
const is_link = (e) => (is_html(e, 'a') || is_html(e, 'area') || (e.$ns === SVG && e.$local === 'a')) && (has_attribute(e, 'href') || (e.$ns === SVG && attribute_at(e, XLINK, 'href') >= 0));
const is_writable = (e) => { if (e.$ns !== HTML) return false; if (e.$local === 'input') return takes_readonly[input_type(e)] === true && !has_attribute(e, 'readonly') && !is_disabled(e); if (e.$local === 'textarea') return !has_attribute(e, 'readonly') && !is_disabled(e); return is_editable(e); };
const is_checked = (e) => (is_html(e, 'input') ? (input_type(e) === 'checkbox' || input_type(e) === 'radio') && e.$checked : is_html(e, 'option') && e.$selected);
function in_state(e, name, scope, in_root) {
	switch (name) {
		case 'scope': return scope === undefined || scope === null || scope.$node === 9 ? e === root_element(e.$document) : e === scope;
		case 'root': return e.$parent !== null && e.$parent.$node === 9;
		case 'host': return in_root !== undefined && in_root.$host === e;
		case 'empty': for (let c = e.$first; c !== null; c = c.$after) if (c.$node === 1 || (is_text(c) && c.$data !== '')) return false; return true;
		case 'first-child': return previous_element(e) === null;
		case 'last-child': return next_element(e) === null;
		case 'only-child': return previous_element(e) === null && next_element(e) === null;
		case 'first-of-type': case 'only-of-type': for (let x = previous_element(e); x !== null; x = previous_element(x)) if (same_kind(x, e)) return false; if (name === 'first-of-type') return true;
		// falls through
		case 'last-of-type': for (let x = next_element(e); x !== null; x = next_element(x)) if (same_kind(x, e)) return false; return true;
		case 'any-link': case 'link': return is_link(e);
		case 'visited': return false;
		case 'checked': return is_checked(e);
		case 'indeterminate': if (is_html(e, 'progress')) return !has_attribute(e, 'value'); if (!is_html(e, 'input')) return false; if (input_type(e) === 'checkbox') return e.$mixed; if (input_type(e) !== 'radio' || e.$checked) return false; { const all = radio_group(e); for (let i = 0; i < all.length; i++) if (all[i].$checked) return false; return true; }
		case 'disabled': return e.$ns === HTML && (can_disable[e.$local] === true || is_custom_control(e)) && is_disabled(e);
		case 'enabled': return e.$ns === HTML && (can_disable[e.$local] === true || is_custom_control(e)) && !is_disabled(e);
		case 'required': return e.$ns === HTML && has_attribute(e, 'required') && ((e.$local === 'input' && takes_required[input_type(e)] === true) || e.$local === 'select' || e.$local === 'textarea');
		case 'optional': return e.$ns === HTML && (e.$local === 'input' || e.$local === 'select' || e.$local === 'textarea') && !in_state(e, 'required');
		case 'read-write': return is_writable(e);
		case 'read-only': return !is_writable(e);
		case 'valid': case 'invalid': {
			let ok;
			if (is_html(e, 'form') || is_html(e, 'fieldset')) { ok = true; const all = is_html(e, 'form') ? all_controls(e) : []; if (all.length === 0) for (let x = following(e, e); x !== null; x = following(x, e)) if (x.$node === 1 && is_control(x)) $push(all, x); for (let i = 0; i < all.length; i++) if (can_validate(all[i]) && !valid_now(all[i])) ok = false; } else { if (!is_control(e) || !can_validate(e)) return false; ok = valid_now(e); }
			return name === 'valid' ? ok : !ok;
		}
		case 'user-valid': case 'user-invalid': return e.$touched === true && is_control(e) && can_validate(e) && valid_now(e) === (name === 'user-valid');
		case 'in-range': case 'out-of-range': {
			if (!is_html(e, 'input') || ranged[input_type(e)] !== true || !can_validate(e)) return false;
			const t = input_type(e), l = limits_of(e, t);
			if (l.min === undefined && l.max === undefined) return false;
			const p = problems_of(e), out = p.rangeUnderflow === true || p.rangeOverflow === true;
			return name === 'in-range' ? !out : out;
		}
		case 'placeholder-shown': return (is_html(e, 'input') || is_html(e, 'textarea')) && has_attribute(e, 'placeholder') && (e.$local === 'input' ? (text_types[input_type(e)] === true || input_type(e) === 'email' || input_type(e) === 'number') && e.$value === '' : area_value(e) === '');
		case 'default': {
			if (is_html(e, 'option')) return has_attribute(e, 'selected');
			if (is_html(e, 'input') && (input_type(e) === 'checkbox' || input_type(e) === 'radio')) return has_attribute(e, 'checked');
			if (!is_submitter(e)) return false;
			const f = form_of(e);
			if (f === null) return false;
			const all = all_controls(f), root = root_of(f);
			for (let x = root; x !== null; x = following(x, root)) if (x.$node === 1 && is_submitter(x) && form_of(x) === f) return x === e;
			return all.length < 0;
		}
		case 'defined': return e.$state === 'uncustomized' || e.$state === 'custom';
		case 'focus': return page.focused !== null && page.has_focus && (page.focused === e || (e.$shadow !== null && e.$shadow.$delegates && contains_through_shadows(e, page.focused)));
		case 'focus-visible': return page.focused === e && page.has_focus && (page.pointed !== true || is_writable(e));
		case 'focus-within': for (let x = page.has_focus ? page.focused : null; x !== null; x = flat_parent(x)) if (x === e) return true; return false;
		case 'hover': for (let x = page.hovered; x !== null; x = flat_parent(x)) if (x === e) return true; return false;
		case 'active': for (let x = page.pressed; x !== null; x = flat_parent(x)) if (x === e) return true; return false;
		case 'target': { const u = e.$document === page.document ? parse_url(page.document.$url) : null; return u !== null && !!u.fragment && target_element(e.$document, u.fragment) === e; }
		case 'open': return ((is_html(e, 'details') || is_html(e, 'dialog')) && has_attribute(e, 'open'));
		case 'popover-open': return e.$popover_open === true;
		case 'modal': return e.$modal === true || page.fullscreen === e;
		case 'fullscreen': case '-webkit-full-screen': return page.fullscreen === e;
		case 'muted': return is_media(e) && e.$muted;
		case 'paused': return is_media(e) && e.$paused;
		case 'playing': return is_media(e) && !e.$paused;
		default: return false;
	}
}
page.hovered = null;
page.pressed = null;
const target_element = (d, fragment) => by_id(d, fragment) ?? by_id(d, percent_decoded(fragment));
function select_first(root, s) {
	const list = parse_selectors(s);
	for (let n = following(root, root); n !== null; n = following(n, root)) if (n.$node === 1 && matches(n, list, root)) return n;
	return null;
}
function select_all(root, s) {
	const list = parse_selectors(s), out = [];
	for (let n = following(root, root); n !== null; n = following(n, root)) if (n.$node === 1 && matches(n, list, root)) $push(out, n);
	return out;
}
