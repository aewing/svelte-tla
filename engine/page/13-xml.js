// XML: reading a document, and writing one.

// Half a pair is let through here, and checked for being whole in xml_name.
const name_start = (c) =>
	is_ascii_letter(c) ||
	c === 95 ||
	c === 58 ||
	(c >= 0xc0 &&
		c !== 0xd7 &&
		c !== 0xf7 &&
		c < 0xfffe &&
		c !== 0x37e &&
		!(c >= 0x300 && c <= 0x36f) &&
		!(c >= 0x2000 && c <= 0x206f && c !== 0x200c && c !== 0x200d) &&
		!(c >= 0x2190 && c <= 0x2bff) &&
		!(c >= 0xe000 && c <= 0xf8ff));
const name_part = (c) =>
	name_start(c) ||
	(c >= 48 && c <= 57) ||
	c === 45 ||
	c === 46 ||
	c === 0xb7 ||
	(c >= 0x300 && c <= 0x36f) ||
	c === 0x203f ||
	c === 0x2040;
const xml_name = (s) => {
	if (s === '' || $wellFormed(s) !== s || !name_start($charCode(s, 0))) return false;
	// Of the wide characters, those from U+F0000 on are in no name. Their first halves begin at U+DB80.
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if ((i > 0 && !name_part(c)) || (c >= 0xdb80 && c < 0xdc00)) return false;
	}
	return true;
};
const xml_entities = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** Stands for "this is not well-formed". */
const BAD_XML = { __proto__: null };

/** Reads the nodes of `s` into `into`. `names` gives the namespaces around it. Throws BAD_XML. */
function read_xml(s, d, into, names, whole, around = null) {
	s = normal_lines(s);
	let i = 0,
		parent = into,
		scope = names;
	let n = s.length,
		spent = 0;
	const open = [],
		given = { __proto__: null },
		bad = () => {
			throw BAD_XML;
		};
	const spaces = () => {
		const from = i;
		while (i < n && is_space($charCode(s, i))) i++;
		return i > from;
	};
	const name = () => {
		const from = i;
		if (i >= n || !name_start($charCode(s, i))) bad();
		while (i < n && name_part($charCode(s, i))) i++;
		return $sub(s, from, i);
	};
	const until = (mark) => {
		const at = $indexOf(s, mark, i);
		if (at < 0) bad();
		const out = $sub(s, i, at);
		i = at + mark.length;
		return out;
	};
	const character = (word) => {
		if ($charCode(word, 0) !== 35 || word.length < 2) bad();
		const hex = $charCode(word, 1) === 120,
			digits = $sub(word, hex ? 2 : 1, word.length);
		if (digits === '') bad();
		for (let k = 0; k < digits.length; k++) {
			const v = hex_digit($charCode(digits, k));
			if (v < 0 || (!hex && v > 9)) bad();
		}
		const code = $toNumber(hex ? `0x${digits}` : digits);
		if (
			!(code <= 0x10ffff) ||
			code === 0 ||
			(code < 32 && code !== 9 && code !== 10 && code !== 13) ||
			(code >= 0xd800 && code < 0xe000)
		)
			bad();
		return point_text(code);
	};
	// A name that stands for itself in the end would never end.
	const spend = (word) => {
		spent += given[word].length + 1;
		if (spent > 1000000) bad();
		return given[word];
	};
	/** `only_characters` is for the text of an entity, whose names are read where it is used. */
	const refs = (raw, only_characters = false) => {
		let out = '',
			from = 0;
		for (let at; (at = $indexOf(raw, '&', from)) >= 0;) {
			const stop = $indexOf(raw, ';', at);
			if (stop < 0) bad();
			const word = $sub(raw, at + 1, stop);
			if (only_characters && $charCode(word, 0) !== 35) {
				out += $sub(raw, from, stop + 1);
				from = stop + 1;
				continue;
			}
			let made = xml_entities[word];
			if (made === undefined) {
				if (given[word] !== undefined && !only_characters) made = refs(spend(word));
				else made = character(word);
			}
			out += $sub(raw, from, at) + made;
			from = stop + 1;
		}
		return out + $sub(raw, from, raw.length);
	};
	const add = (x) => {
		insert(x, parent, null);
		return x;
	};
	const add_text = (data) => {
		if (data === '') return;
		if (parent.$node === 9) {
			if (!all_space(data)) bad();
			return;
		}
		const last = parent.$last;
		if (last !== null && last.$node === 3) replace_data(last, last.$data.length, 0, data);
		else add(new_text(d, data));
	};
	const apart = (q) => {
		const at = $indexOf(q, ':', 0);
		if (at < 0) return [null, q];
		const a = $sub(q, 0, at),
			b = $sub(q, at + 1, q.length);
		if (a === '' || b === '' || $indexOf(b, ':', 0) >= 0) bad();
		return [a, b];
	};
	if ($charCode(s, 0) === 0xfeff) i = 1;
	if (whole && $sub(s, i, i + 5) === '<?xml' && is_space($charCode(s, i + 5))) {
		i += 5;
		until('?>');
	}
	while (i < n) {
		if ($charCode(s, i) !== 60) {
			let at = $indexOf(s, '<', i);
			if (at < 0) at = n;
			const raw = $sub(s, i, at);
			if ($indexOf(raw, ']]>', 0) >= 0 || $indexOf(raw, '\0', 0) >= 0) bad();
			// The text of a name that the document gave can have elements. It is read as if it stood here.
			let here = -1,
				word = '';
			for (let j = $indexOf(raw, '&', 0); j >= 0 && here < 0; j = $indexOf(raw, '&', j + 1)) {
				const stop = $indexOf(raw, ';', j);
				if (stop < 0) bad();
				word = $sub(raw, j + 1, stop);
				if (given[word] !== undefined) here = j;
			}
			if (here >= 0) {
				add_text(refs($sub(raw, 0, here)));
				s = spend(word) + $sub(s, i + here + word.length + 2, n);
				n = s.length;
				i = 0;
				continue;
			}
			i = at;
			add_text(refs(raw));
			continue;
		}
		const c = i + 1 < n ? $charCode(s, i + 1) : 0;
		if (c === 33) {
			if ($sub(s, i, i + 4) === '<!--') {
				i += 4;
				const data = until('--');
				if ($charCode(s, i) !== 62) bad();
				i++;
				add(new_comment(d, data));
				continue;
			}
			if ($sub(s, i, i + 9) === '<![CDATA[') {
				if (parent.$node === 9) bad();
				i += 9;
				add(new_data(CDATASection, 4, d, until(']]>')));
				continue;
			}
			if ($sub(s, i, i + 9) === '<!DOCTYPE' && whole && parent === into && root_element(into) === null) {
				i += 9;
				if (!spaces()) bad();
				const q = name(),
					quoted = () => {
						spaces();
						const m = $sub(s, i, i + 1);
						if (m !== '"' && m !== "'") bad();
						i++;
						return until(m);
					};
				let pub = '',
					sys = '';
				spaces();
				if ($sub(s, i, i + 6) === 'PUBLIC') {
					i += 6;
					pub = quoted();
					sys = quoted();
				} else if ($sub(s, i, i + 6) === 'SYSTEM') {
					i += 6;
					sys = quoted();
				}
				spaces();
				if ($charCode(s, i) === 91) {
					i++;
					for (;;) {
						spaces();
						if ($charCode(s, i) === 93) {
							i++;
							break;
						}
						if ($sub(s, i, i + 4) === '<!--') {
							i += 4;
							until('-->');
							continue;
						}
						if ($sub(s, i, i + 2) === '<?') {
							until('?>');
							continue;
						}
						if ($sub(s, i, i + 8) === '<!ENTITY') {
							i += 8;
							if (!spaces()) bad();
							if ($charCode(s, i) === 37) $refuse('XML parameter entities');
							const word = name();
							spaces();
							const m = $charCode(s, i);
							if (m !== 34 && m !== 39) $refuse('XML external entities');
							const about = refs(quoted(), true);
							if (given[word] === undefined && xml_entities[word] === undefined) given[word] = about;
							spaces();
							if ($charCode(s, i) !== 62) bad();
							i++;
							continue;
						}
						if ($charCode(s, i) !== 60) {
							if ($charCode(s, i) === 37) $refuse('XML parameter entities');
							bad();
						}
						const what = $sub(s, i, i + 9);
						if (what === '<!ATTLIST') $refuse('XML attribute declarations');
						if (what !== '<!ELEMENT' && what !== '<!NOTATIO') bad();
						until('>');
					}
					spaces();
				}
				if ($charCode(s, i) !== 62) bad();
				i++;
				add(new_doctype(d, q, pub, sys));
				continue;
			}
			bad();
		}
		if (c === 63) {
			i += 2;
			const target = name();
			if (ascii_lower(target) === 'xml') bad();
			if (!spaces() && $sub(s, i, i + 2) !== '?>') bad();
			const x = new_data(ProcessingInstruction, 7, d, until('?>'));
			x.$target_name = target;
			add(x);
			continue;
		}
		if (c === 47) {
			i += 2;
			const q = name();
			spaces();
			if ($charCode(s, i) !== 62 || open.length === 0) bad();
			i++;
			const top = $pop(open);
			if (top.name !== q) bad();
			if (is_script(top.e) && d === page.document) parsed_script(undefined, top.e);
			if (top.e.$unread === true) all_read(top.e);
			parent = top.parent;
			scope = top.scope;
			continue;
		}
		i++;
		const q = name(),
			raw = [];
		let inner = scope;
		for (;;) {
			const gap = spaces();
			if (i >= n) bad();
			const k = $charCode(s, i);
			if (k === 62 || k === 47) break;
			if (!gap) bad();
			const a = name();
			spaces();
			if ($charCode(s, i) !== 61) bad();
			i++;
			spaces();
			const m = $sub(s, i, i + 1);
			if (m !== '"' && m !== "'") bad();
			i++;
			let v = until(m);
			if ($indexOf(v, '<', 0) >= 0) bad();
			v = refs(joined(split(joined(split(v, '\n'), ' '), '\t'), ' '));
			for (let j = 0; j < raw.length; j++) if (raw[j][0] === a) bad();
			$push(raw, [a, v]);
			if (a === 'xmlns' || starts_with(a, 'xmlns:')) {
				if (inner === scope) {
					inner = { __proto__: null };
					for (const key in scope) inner[key] = scope[key];
				}
				const p = a === 'xmlns' ? '' : $sub(a, 6, a.length);
				if (p !== '' && v === '') bad();
				inner[p] = v === '' ? null : v;
			}
		}
		const x9 = apart(q),
			prefix = x9[0],
			local = x9[1];
		if (prefix !== null && inner[prefix] === undefined) bad();
		if (parent.$node === 9 && root_element(parent) !== null) bad();
		const ns = inner[prefix ?? ''] ?? null,
			live_document = whole && d === page.document;
		let is = null;
		if (ns === HTML) for (let j = 0; j < raw.length; j++) if (raw[j][0] === 'is') is = raw[j][1];
		const lost = names_attribute(raw, 'customelementregistry'),
			registry = lost ? null : parent.$node === 11 && parent.$mode === undefined ? around : customs_of(parent);
		const e = live_document ? parsed_element(d, ns, prefix, local, is, registry) : plain_made(d, ns, local, is, registry);
		if (lost) keep_null(e);
		e.$prefix = prefix;
		if (is_script(e)) {
			e.$from_parser = live_document;
			e.$started = !live_document;
		} else if (live_document && (is_html(e, 'link') || is_style(e))) {
			e.$blocks_scripts = true;
			if (is_style(e)) e.$unread = true;
		}
		for (let j = 0; j < raw.length; j++) {
			const x10 = apart(raw[j][0]),
				p = x10[0],
				l = x10[1],
				a_ns = raw[j][0] === 'xmlns' || p === 'xmlns' ? XMLNS : p === null ? null : p === 'xml' ? XML : (inner[p] ?? bad());
			if (attribute_at(e, a_ns, l) >= 0) bad();
			append_attribute(e, new_attribute(d, a_ns, p, l, raw[j][1]));
		}
		if (is_media(e)) starts_muted(e);
		else if (is_html(e, 'input')) starts_clean(e);
		if (live_document) reacting(() => add(e));
		else add(e);
		if ($charCode(s, i) === 47) {
			if ($charCode(s, i + 1) !== 62) bad();
			i += 2;
			if (is_script(e) && live_document) parsed_script(undefined, e);
			if (e.$unread === true) all_read(e);
			continue;
		}
		i++;
		$push(open, { __proto__: null, name: q, e, parent, scope });
		parent = is_html(e, 'template') ? e.$content : e;
		scope = inner;
	}
	if (open.length > 0 || (whole && root_element(into) === null)) bad();
}
function parse_xml_document(s, type) {
	const d = new_document(XMLDocument, type, false);
	d.$origin = page.document?.$origin;
	try {
		read_xml(s, d, d, { __proto__: null, xml: XML }, true);
	} catch (e) {
		if (e !== BAD_XML) throw e;
		// Every browser says that the text is wrong, but in words and places of its own.
		while (d.$first !== null) remove(d.$first);
		const wrong = plain_element(d, 'http://www.mozilla.org/newlayout/xml/parsererror.xml', null, 'parsererror');
		insert(new_text(d, 'XML Parsing Error'), wrong, null);
		insert(wrong, d, null);
	}
	return d;
}
function parse_xml_fragment(s, context, f, around) {
	const names = { __proto__: null, xml: XML },
		chain = [];
	for (let e = context; e !== null; e = parent_element(e)) $push(chain, e);
	for (let i = chain.length - 1; i >= 0; i--) {
		const e = chain[i];
		if (e.$prefix === null) names[''] = e.$ns;
		else names[e.$prefix] = e.$ns;
		for (let j = 0; j < e.$attrs.length; j++)
			if (e.$attrs[j].$ns === XMLNS) names[e.$attrs[j].$prefix === null ? '' : e.$attrs[j].$local] = e.$attrs[j].$value || null;
	}
	try {
		read_xml(s, f.$document, f, names, false, around);
	} catch (e) {
		if (e === BAD_XML)
			dom_error('SyntaxError', 'The provided markup is invalid XML, and therefore cannot be inserted into an XML document.');
		throw e;
	}
}

// Writing

const escape_xml = (s) => joined(split(joined(split(joined(split(s, '&'), '&amp;'), '<'), '&lt;'), '>'), '&gt;');
const escape_xml_attribute = (s) =>
	joined(
		split(joined(split(joined(split(joined(split(escape_xml(s), '"'), '&quot;'), '\t'), '&#9;'), '\n'), '&#10;'), '\r'),
		'&#13;'
	);
function xml_of(n, inside, strict = false) {
	const state = { __proto__: null, count: 0, strict },
		prefixes = { __proto__: null, [XML]: ['xml'] };
	if (!inside) return write_xml(n, null, prefixes, state);
	let out = '';
	const from = is_html(n, 'template') ? n.$content : n;
	for (let c = from.$first; c !== null; c = c.$after) out += write_xml(c, null, prefixes, state);
	return out;
}
function write_xml(n, ns_around, prefixes, state) {
	const wrong = () => dom_error('InvalidStateError', 'The node cannot be written as XML.');
	switch (n.$node) {
		case 1:
			return write_xml_element(n, ns_around, prefixes, state);
		case 9:
		case 11: {
			let out = '';
			for (let c = n.$first; c !== null; c = c.$after) out += write_xml(c, ns_around, prefixes, state);
			return out;
		}
		case 3:
			return escape_xml(n.$data);
		case 4:
			return `<![CDATA[${n.$data}]]>`;
		case 7:
			if (state.strict && ($indexOf(n.$target_name, ':', 0) >= 0 || $indexOf(n.$data, '?>', 0) >= 0)) wrong();
			return `<?${n.$target_name} ${n.$data}?>`;
		case 8:
			if (state.strict && ($indexOf(n.$data, '--', 0) >= 0 || ends_with(n.$data, '-'))) wrong();
			return `<!--${n.$data}-->`;
		case 10:
			return `<!DOCTYPE ${n.$name}${n.$public !== '' ? ` PUBLIC "${n.$public}"` : n.$system !== '' ? ' SYSTEM' : ''}${n.$system !== '' ? ` "${n.$system}"` : ''}>`;
		case 2:
			return '';
	}
	return '';
}
const prefix_used = (map, prefix) => {
	for (const key in map) if (has(map[key], prefix)) return true;
	return false;
};
function write_xml_element(e, around, outer, state) {
	const map = { __proto__: null },
		local_names = { __proto__: null };
	for (const key in outer) map[key] = copy(outer[key]);
	let local_default = null,
		had_default = false;
	for (let i = 0; i < e.$attrs.length; i++) {
		const a = e.$attrs[i];
		if (a.$ns !== XMLNS) continue;
		if (a.$prefix === null) {
			local_default = a.$value;
			had_default = true;
			continue;
		}
		if (a.$value === XML) continue;
		if (map[a.$value] !== undefined && has(map[a.$value], a.$local)) continue;
		$push((map[a.$value] ??= []), a.$local);
		local_names[a.$local] = a.$value;
	}
	const ns = e.$ns,
		prefix_of = (space, wanted) => {
			const all = map[space ?? ''];
			if (all === undefined) return null;
			if (wanted !== null && has(all, wanted)) return wanted;
			return all[all.length - 1];
		};
	const fresh = (space) => {
		const p = `ns${++state.count}`;
		$push((map[space] ??= []), p);
		return p;
	};
	let name,
		inherited = around,
		skip_default = false,
		out = '<';
	if (around === ns) {
		if (had_default && local_default !== '') skip_default = true;
		name = ns === XML ? `xml:${e.$local}` : e.$local;
		out += name;
	} else {
		let prefix = e.$prefix,
			found = ns === null ? null : prefix_of(ns, prefix);
		if (prefix === 'xmlns') {
			found = 'xmlns';
		}
		if (found !== null) {
			name = `${found}:${e.$local}`;
			if (had_default && local_default !== XML) inherited = local_default === '' ? null : local_default;
			out += name;
		} else if (prefix !== null) {
			if (local_names[prefix] !== undefined) prefix = fresh(ns ?? '');
			else $push((map[ns ?? ''] ??= []), prefix);
			name = `${prefix}:${e.$local}`;
			out += `${name} xmlns:${prefix}="${escape_xml_attribute(ns ?? '')}"`;
			if (had_default) inherited = local_default === '' ? null : local_default;
		} else if (!had_default || (local_default || null) !== ns) {
			skip_default = true;
			name = e.$local;
			inherited = ns;
			out += `${name} xmlns="${escape_xml_attribute(ns ?? '')}"`;
		} else {
			name = e.$local;
			inherited = ns;
			out += name;
		}
	}
	for (let i = 0; i < e.$attrs.length; i++) {
		const a = e.$attrs[i];
		let p = null;
		if (a.$ns !== null) {
			p = prefix_of(a.$ns, a.$prefix);
			if (a.$ns === XMLNS) {
				if (
					a.$value === XML ||
					(a.$prefix === null && skip_default) ||
					(a.$prefix !== null &&
						(local_names[a.$local] === undefined || local_names[a.$local] !== a.$value) &&
						map[a.$value] !== undefined &&
						has(map[a.$value], a.$local) &&
						outer[a.$value] !== undefined &&
						has(outer[a.$value], a.$local) &&
						false)
				)
					continue;
				p = a.$prefix === 'xmlns' ? 'xmlns' : null;
			} else if (p === null) {
				p = a.$prefix !== null && local_names[a.$prefix] === undefined && !prefix_used(map, a.$prefix) ? a.$prefix : null;
				if (p !== null) {
					$push((map[a.$ns] ??= []), p);
					local_names[p] = a.$ns;
				} else p = fresh(a.$ns);
				out += ` xmlns:${p}="${escape_xml_attribute(a.$ns)}"`;
			}
		}
		out += ` ${p === null ? '' : `${p}:`}${a.$local}="${escape_xml_attribute(a.$value)}"`;
	}
	const from = is_html(e, 'template') ? e.$content : e;
	if (from.$first === null) {
		if (ns !== HTML) return `${out}/>`;
		if (void_names[e.$local] === true) return `${out} />`;
	}
	out += '>';
	for (let c = from.$first; c !== null; c = c.$after) out += write_xml(c, inherited, map, state);
	return `${out}</${name}>`;
}
