// What a person does to a text that can be edited: typing, deleting, new lines, cutting and pasting, undoing.

const refuse_edit = () => $refuse('editing commands');
/** `$undo` and `$redo` have what was done, `now` the steps of what is being done, `clip` what was copied last. */
page.edits = { __proto__: null, undo: [], redo: [], now: null, clip: null, bare: null };
/** A space that a line may drop, or one that it keeps. */
const is_gap = (c) => c === 32 || c === 9 || c === 10 || c === 0xa0;
const holds_gaps = (s) => {
	for (let i = 0; i < s.length; i++) if (is_gap($charCode(s, i))) return true;
	return false;
};

// Words

/** 0 for a space, 1 for a letter or digit, 2 for another sign. */
function sign_kind(c) {
	if (is_gap(c)) return 0;
	if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || c === 95 || (c >= 97 && c <= 122)) return 1;
	if (c < 127 || (c >= 0x2010 && c <= 0x2027)) return 2;
	return (c >= 0xc0 && c <= 0x24f && c !== 0xd7 && c !== 0xf7) || (c >= 0x5d0 && c <= 0x5ea) ? 1 : refuse_edit();
}
const is_digit_sign = (c) => c >= 48 && c <= 57;
/** Whether the sign at a place holds a word together, as in `don't` and `3.14`. */
function joins_word(s, i) {
	if (i <= 0 || i >= s.length - 1) return false;
	const c = $charCode(s, i),
		a = $charCode(s, i - 1),
		b = $charCode(s, i + 1);
	if (c === 39) return sign_kind(a) === 1 && sign_kind(b) === 1 && !is_digit_sign(a) && !is_digit_sign(b) && a !== 95 && b !== 95;
	return (c === 44 || c === 46) && is_digit_sign(a) && is_digit_sign(b);
}
const word_kind = (forward) => (forward ? 'deleteWordForward' : 'deleteWordBackward');
/** Where a word begins or ends, seen from a place in a text. At the start of a line only what deletes goes further back. */
function word_edge(s, i, forward, deletes = false) {
	const kind = (k) => (joins_word(s, k) ? 1 : sign_kind($charCode(s, k)));
	if (forward) {
		if (i < s.length && $charCode(s, i) === 10) {
			i++;
			if (i === s.length || $charCode(s, i) === 10 || kind(i) !== 0) return i;
		}
		while (i < s.length && $charCode(s, i) !== 10 && kind(i) === 0) i++;
		if (i === s.length || $charCode(s, i) === 10) return i;
		for (const k = kind(i); i < s.length && kind(i) === k;) i++;
		return i;
	}
	if (i > 0 && $charCode(s, i - 1) === 10) return deletes || i === s.length || $charCode(s, i) === 10 ? i - 1 : i;
	while (i > 0 && $charCode(s, i - 1) !== 10 && kind(i - 1) === 0) i--;
	if (i === 0 || $charCode(s, i - 1) === 10) return i;
	for (const k = kind(i - 1); i > 0 && kind(i - 1) === k;) i--;
	return i;
}

// The steps of a change, which can be taken back

function edit_data(node, at, count, added) {
	$push(page.edits.now, { __proto__: null, kind: 'data', node, at, gone: $sub(node.$data, at, at + count), added });
	replace_data(node, at, count, added);
}
function edit_put(node, parent, before) {
	$push(page.edits.now, { __proto__: null, kind: 'put', node, parent, before });
	insert(node, parent, before);
}
function edit_cut(node) {
	$push(page.edits.now, { __proto__: null, kind: 'cut', node, parent: node.$parent, before: node.$after });
	remove(node);
}
/** Where the caret or the selection is. */
function edit_state(e) {
	if (is_text_field(e)) return { __proto__: null, mark: e.$select, from: null, to: null, back: false };
	const s = page.selection,
		r = s.$range;
	if (r === null) return { __proto__: null, mark: null, from: null, to: null, back: false };
	const { $start: from, $end: to } = seen_range(in_first_block(r));
	return { __proto__: null, mark: r, from, to, back: s.$backwards };
}
/** Notes a change. What is typed in one go is taken back in one go. `how` is insert, back, forward, word, or alone.
 *  Gives whether it went on with the deletion of a word. Chrome tells of every key that deletes after that as of a word. */
function record_edit(e, how, forward, f) {
	if (how === 'word') $seen(UNDO);
	const all = page.edits,
		before = edit_state(e),
		last = all.undo.length > 0 ? all.undo[all.undo.length - 1] : null,
		steps = [];
	all.now = steps;
	try {
		reacting(f);
	} finally {
		all.now = null;
	}
	const after = edit_state(e),
		joined =
			last !== null &&
			last.open &&
			last.target === e &&
			last.after.mark === before.mark &&
			(before.from === null || (last.after.from.node === before.from.node && last.after.from.at === before.from.at)) &&
			(how === 'insert' || how === 'forward' || (how === 'back' && last.back));
	all.redo = [];
	if (joined) {
		for (let i = 0; i < steps.length; i++) $push(last.steps, steps[i]);
		last.after = after;
		last.back = how === 'back';
		return last.by_word;
	}
	$push(all.undo, {
		__proto__: null,
		target: e,
		steps,
		before,
		after,
		open: how !== 'alone',
		back: how === 'back' || (how === 'word' && !forward),
		by_word: how === 'word'
	});
	return false;
}
function note_field(e, how, forward, change) {
	const old = field_text(e);
	return record_edit(e, how, forward, () => {
		change();
		$push(page.edits.now, { __proto__: null, kind: 'field', node: e, old, added: field_text(e) });
	});
}
/** Whether a step still finds what it left behind. Undefined if there is nothing left for it to change. */
function step_fits(x, back) {
	const { node, parent, before } = x;
	if (x.kind === 'field') return field_text(node) === (back ? x.added : x.old);
	if (x.kind === 'data') {
		if (!is_connected(node)) return undefined;
		const now = back ? x.added : x.gone;
		return $sub(node.$data, x.at, x.at + now.length) === now;
	}
	if ((x.kind === 'put') === back) return is_connected(node) ? node.$parent === parent && node.$after === before : undefined;
	if (!is_connected(parent) || (before !== null && before.$parent !== parent)) return undefined;
	return node.$parent === null;
}
function take_step(x, back) {
	if (x.kind === 'data') {
		const now = back ? x.added : x.gone;
		replace_data(x.node, x.at, now.length, back ? x.gone : x.added);
	} else if ((x.kind === 'put') === back) remove(x.node);
	else insert(x.node, x.parent, x.before);
}
/** Takes back what was done last, or does it again. */
function undo_edit(e, back) {
	$seen(UNDO);
	const all = page.edits,
		from = back ? all.undo : all.redo;
	if (from.length === 0) return;
	const kind = back ? 'historyUndo' : 'historyRedo',
		field = is_text_field(e),
		r = field ? null : shown_range(page.selection);
	if (!field && (r === null || !is_editing(e))) refuse_edit();
	if (field && not_editable(e)) refuse_edit();
	if (!input_event(e, 'beforeinput', kind, null, true, r === null ? undefined : seen_range(r))) return;
	if (from.length === 0) return;
	const it = from[from.length - 1],
		{ steps } = it,
		to = back ? it.before : it.after;
	if (it.target !== e || !is_connected(e) || it.unsure === true) refuse_edit();
	// Nothing was there to take back when this was undone. Done again, its letters come in once more.
	const twice = it.missed === true && steps[0].kind !== 'data';
	if (twice) {
		it.unsure = true;
		for (let i = 1; i < steps.length; i++)
			if (steps[i].kind === 'data' ? steps[i].gone !== '' : steps[i].kind !== 'put' || steps[i].node.$parent !== steps[i].parent)
				refuse_edit();
	}
	let done = 0;
	const { length: count } = steps;
	reacting(() => {
		for (let i = 0; i < count; i++) {
			const x = steps[back ? count - 1 - i : i],
				fits = (twice && i > 0) || step_fits(x, back);
			if (fits === undefined && done === 0) continue;
			if (fits !== true || i !== done) refuse_edit();
			done++;
			if (x.kind === 'field') {
				set_typed(e, back ? x.old : x.added, 0);
				continue;
			}
			if (!twice || x.node.$parent !== x.parent) take_step(x, back);
		}
	});
	$pop(from);
	$push(back ? all.redo : all.undo, it);
	it.open = false;
	if (all.undo.length > 0) all.undo[all.undo.length - 1].open = false;
	if (done === 0) it.missed = true;
	else if (field) {
		const [a] = to.mark,
			b = to.mark[1];
		e.$select = [a, b, to.mark[2]];
		if (a !== b && !$unseen(SELECTION)) start_timer(() => fire(e, 'select', Event, true), 0, [], false);
	} else if (to.from !== null)
		select(page.selection, range_between(edge_at(to.from.node, to.from.at), edge_at(to.to.node, to.to.at)), to.back);
	input_event(e, 'input', kind, null, false);
}

// The letters of a block

/** The letters and spaces of a block in order. A wall is what is no letter: a line break, a picture, another block. If only a part
 * of the block can be edited, which `place` is in, all others next to that are walls, too. */
function letters_of(box, place) {
	const out = [],
		host = is_editable(box) ? null : editing_host(place),
		is_outside = (n) => host !== null && !contains(host, n);
	let gap = null,
		blank = true;
	const line_ends = () => {
			if (gap !== null) gap.shown = false;
			gap = null;
			blank = true;
		},
		wall = (n) =>
			$push(out, {
				__proto__: null,
				node: n.$parent,
				from: place_in_parent(n),
				to: place_in_parent(n) + 1,
				shown: true,
				wall: n
			});
	const visit = (n) => {
		if (is_text(n)) {
			const p = parent_element(n),
				ws = computed(p, 'white-space'),
				keeps = ws !== 'normal' && ws !== 'nowrap',
				{ $data: s } = n,
				outside = is_outside(n);
			let seen = false;
			if (s !== '' && !outside && (computed(p, 'visibility') !== 'visible' || (keeps && $indexOf(s, '\n', 0) >= 0)))
				refuse_edit();
			for (let i = 0; i < s.length;) {
				const c = $charCode(s, i),
					end = next_place(s, i),
					space = is_space(c) && !keeps,
					x = { __proto__: null, node: n, from: i, to: end, shown: !space || !blank, wall: null };
				if (!outside) $push(out, x);
				else if (x.shown) seen = true;
				if (space) {
					if (!blank) gap = x;
					blank = true;
				} else {
					gap = null;
					blank = false;
				}
				i = end;
			}
			if (seen) wall(n);
			return;
		}
		if (n.$node !== 1) return;
		const d = computed(n, 'display');
		if (d === 'none') return;
		if (is_html(n, 'br') || block_displays[d] === true) {
			line_ends();
			wall(n);
			return;
		}
		if (
			d !== 'inline' ||
			(!is_editable(n) && !is_outside(n)) ||
			is_control(n) ||
			takes_room[n.$local] === true ||
			n.$shadow !== null
		) {
			wall(n);
			gap = null;
			blank = false;
			return;
		}
		for (let c = n.$first; c !== null; c = c.$after) visit(c);
	};
	for (let c = box.$first; c !== null; c = c.$after) visit(c);
	line_ends();
	return out;
}
/** The number of letters before a place. */
function letters_before(all, p) {
	let node = null,
		after = false;
	for (let i = 0; i < all.length; i++) {
		const x = all[i];
		if (x.node === p.node) {
			if (x.from >= p.at) return i;
			continue;
		}
		if (x.node !== node || x.wall !== null) {
			({ node } = x);
			after = compare_edges(edge_at(x.node, x.from), p) >= 0;
		}
		if (after) return i;
	}
	return all.length;
}
const shown_from = (all, i, step) => {
	while (i >= 0 && i < all.length && !all[i].shown) i += step;
	return i >= 0 && i < all.length ? i : -1;
};
/** Where the caret is seen: behind a letter rather than in front of one. */
function caret_place(all, p) {
	const i = letters_before(all, p),
		last = shown_from(all, i - 1, -1),
		next = shown_from(all, i, 1);
	if (is_text(p.node) && p.at > 0 && !(i > 0 && all[i - 1].node === p.node && !all[i - 1].shown)) return p;
	if (last >= 0 && all[last].wall === null) return edge_at(all[last].node, all[last].to);
	if (next >= 0 && all[next].wall === null) return edge_at(all[next].node, all[next].from);
	return p;
}
const seen_range = (r) => {
	const box = block_around(r.$start.node);
	if (compare_edges(r.$start, r.$end) === 0) {
		const at = caret_place(letters_of(box, r.$start.node), r.$start);
		return range_between_still(at, at);
	}
	const it = letters_chosen(r);
	return range_between_still(it.start, it.end);
};
/** The same for the caret that a key moves, where the lines of the text do not matter. */
function settled_place(p) {
	if (!is_text(p.node) || (p.at > 0 && !is_space($charCode(p.node.$data, p.at - 1)))) return p;
	const box = block_around(p.node);
	return !drops_gaps(p.node) && $indexOf(text_in(box), '\n', 0) >= 0 ? p : caret_place(letters_of(box, p.node), p);
}
function range_between_still(a, b) {
	const r = new_range(StaticRange.prototype, a.node);
	r.$start = edge_at(a.node, a.at);
	r.$end = edge_at(b.node, b.at);
	return r;
}
/** What a range takes of the letters of one block. */
function letters_chosen(r) {
	const box = block_around(r.$start.node);
	if (box === null || block_around(r.$end.node) !== box || !is_editable(box)) refuse_edit();
	const all = letters_of(box, r.$start.node),
		first = shown_from(all, letters_before(all, r.$start), 1),
		last = shown_from(all, letters_before(all, r.$end) - 1, -1);
	if (first < 0 || last < first) refuse_edit();
	return chosen_letters(box, all, first, last);
}
function chosen_letters(box, all, first, last) {
	for (let i = first; i <= last; i++) if (all[i].wall !== null) refuse_edit();
	return {
		__proto__: null,
		box,
		all,
		first,
		last,
		start: edge_at(all[first].node, all[first].from),
		end: edge_at(all[last].node, all[last].to)
	};
}
/** Whether nothing that can be edited comes before a block, or after it. */
function is_last_block(box, host, forward) {
	for (let x = box; x !== host; x = x.$parent)
		for (let y = forward ? x.$after : x.$before; y !== null; y = forward ? y.$after : y.$before)
			if (y.$node === 1 || (is_text(y) && strip(y.$data) !== '')) return false;
	return true;
}
const plain_blocks = set_of('p div');
/** What a key deletes: `first` is -1 if there is nothing. */
function letters_to_delete(host, r, forward, by_word) {
	if (compare_edges(r.$start, r.$end) !== 0) return letters_chosen(r);
	const box = block_around(r.$start.node);
	if (box === null || !contains(host, box)) refuse_edit();
	const all = letters_of(box, r.$start.node),
		i = letters_before(all, r.$start),
		at = shown_from(all, forward ? i : i - 1, forward ? 1 : -1);
	if (at < 0) {
		if (all.length > 0 && shown_from(all, 0, 1) < 0) refuse_edit();
		if (!is_last_block(box, host, forward)) refuse_edit();
		if (box !== host && (all.length === 0 || plain_blocks[box.$local] !== true || box.$parent !== host)) refuse_edit();
		if (box !== host && !forward && all[0].wall !== null) refuse_edit();
		const place = caret_place(all, r.$start);
		return { __proto__: null, box, all, first: -1, last: -1, start: place, end: place };
	}
	const joined = (k) =>
		k >= 0 && k < all.length && all[k].wall === null && joins_letter(code_point(all[k].node.$data, all[k].from));
	if (all[at].wall !== null || joined(at) || joined(at + 1)) refuse_edit();
	if (!by_word) return chosen_letters(box, all, at, at);
	let s = '';
	const places = [],
		end = (k) => shown_from(all, k, forward ? 1 : -1);
	for (let k = at; k >= 0 && all[k].wall === null; k = end(k + (forward ? 1 : -1))) {
		const part = $sub(all[k].node.$data, all[k].from, all[k].to);
		if (part.length > 1) refuse_edit();
		s = forward ? s + part : part + s;
		$push(places, k);
	}
	const edge = word_edge(s, forward ? 0 : s.length, forward),
		other = places[(forward ? edge : s.length - edge) - 1];
	return forward ? chosen_letters(box, all, at, other) : chosen_letters(box, all, other, at);
}

/** Where the word next to a place begins or ends, for the caret. */
function word_place(host, p, forward) {
	const it = letters_to_delete(host, range_between_still(p, p), forward, true);
	if (it.first < 0) return it.start.node === p.node ? it.start : p;
	return forward ? it.end : caret_place(it.all, it.start);
}

// Changes

const drops_gaps = (n) => {
	const ws = computed(parent_element(n), 'white-space');
	return ws === 'normal' || ws === 'nowrap';
};
/** Writes the spaces around a place so that a line shows them all. */
function mend_gaps(n, at) {
	if (!drops_gaps(n)) return;
	const { $data: s } = n;
	let from = at,
		to = at;
	while (from > 0 && is_gap($charCode(s, from - 1))) from--;
	while (to < s.length && is_gap($charCode(s, to))) to++;
	let out = '';
	for (let i = from; i < to; i++) {
		const ends = i === to - 1 && to === s.length;
		out += (to - from === 1 ? from === 0 || ends : (i - from) % 2 === 0 || ends) ? '\u00a0' : ' ';
	}
	if (out !== $sub(s, from, to)) edit_data(n, from, to - from, out);
}
const is_hidden = (all, i, n) => i >= 0 && i < all.length && all[i].wall === null && all[i].node === n && !all[i].shown;
/** Whether spaces of another text that no line shows come next. */
function hides_near(all, i, step, n) {
	while (is_hidden(all, i, n)) i += step;
	return i >= 0 && i < all.length && all[i].node !== n && !all[i].shown;
}
/** The outermost element that has nothing but this node in it, within a block. */
function lone_top(n, box) {
	while (n.$parent !== box && n.$before === null && n.$after === null) n = n.$parent;
	return n;
}
/** The kind of element that goes with its last letter and comes again with the next one. */
function lost_style(n, box) {
	const e = n.$parent;
	if (e === box) return null;
	if (e.$parent !== box || sheets_in(page.document).length > 0 || has_attribute(e, 'style')) return 'unknown';
	if (own_style[e.$local] !== undefined) return e.$local;
	return e.$local === 'span' && e.$attrs.length === 0 ? null : 'unknown';
}
/** Deletes letters. Gives where the caret is then. */
function delete_letters(it) {
	const { box, all, first, last } = it,
		parts = [];
	let left = 0;
	for (let i = 0; i < all.length; i++) if (all[i].shown && (i < first || i > last)) left++;
	for (let i = first; i <= last; i++) {
		const x = all[i],
			part = parts.length > 0 ? parts[parts.length - 1] : null;
		if (part !== null && part.node === x.node) part.to = x.to;
		else $push(parts, { __proto__: null, node: x.node, from: x.from, to: x.to });
	}
	// Spaces that no line shows go along at an end of the text. In the middle they would come to light.
	const a = parts[0],
		b = parts[parts.length - 1],
		style = lost_style(a.node, box);
	for (let i = first - 1; is_hidden(all, i, a.node); i--) a.from = all[i].from;
	for (let i = last + 1; is_hidden(all, i, b.node); i++) b.to = all[i].to;
	if (hides_near(all, first - 1, -1, a.node) || hides_near(all, last + 1, 1, b.node)) refuse_edit();
	if ((a.from !== all[first].from && a.from !== 0) || (b.to !== all[last].to && b.to !== b.node.$data.length)) refuse_edit();
	if (left === 0) {
		const tops = [];
		for (let i = 0; i < parts.length; i++) {
			const { node, from, to } = parts[i],
				top = lone_top(node, box),
				last_top = tops.length > 0 ? tops[tops.length - 1] : null;
			if (from !== 0 || to !== node.$data.length || top.$parent !== box || top.$before !== last_top) refuse_edit();
			$push(tops, top);
		}
		if (tops[tops.length - 1].$after !== null) refuse_edit();
		edit_put(new_line_break(box), box, tops[0]);
		for (let i = 0; i < tops.length; i++) edit_cut(tops[i]);
		return { __proto__: null, node: box, at: 0, style, gone: false };
	}
	if (parts.length === 1 && a.to - a.from < a.node.$data.length) {
		// Chrome takes out a text of which only a space is left, if a line does not show it.
		if (a.from === 0 && drops_gaps(a.node) && strip($sub(a.node.$data, a.to, a.node.$data.length)) === '') refuse_edit();
		// The first of the spaces behind it stays, and the others go.
		const next = last + 1 < all.length ? all[last + 1] : null;
		if (
			next !== null &&
			next.node === a.node &&
			next.shown &&
			is_space($charCode(a.node.$data, next.from)) &&
			is_hidden(all, last + 2, a.node)
		) {
			let end = last + 2;
			while (is_hidden(all, end, a.node)) end++;
			edit_data(a.node, next.to, all[end - 1].to - next.to, '');
		}
		edit_data(a.node, a.from, a.to - a.from, '');
		const beside = shown_from(all, last + 1, 1),
			other = beside >= 0 && all[beside].wall === null && all[beside].node !== a.node ? all[beside] : null;
		// A space in front of another text is seen as it is. One behind it may not be.
		if (other === null) mend_gaps(a.node, a.from);
		else if (drops_gaps(a.node) && is_gap($charCode(other.node.$data, other.from))) {
			if (is_hidden(all, beside + 1, other.node)) refuse_edit();
			edit_data(other.node, other.from, 1, '\u00a0');
		}
		return caret_place(letters_of(box, a.node), edge_at(a.node, a.from));
	}
	const before = shown_from(all, first - 1, -1),
		after = shown_from(all, last + 1, 1),
		from = before >= 0 && all[before].wall === null ? all[before] : null,
		to = after >= 0 && all[after].wall === null ? all[after] : null;
	if ((from === null && to === null) || (from !== null && from.to !== from.node.$data.length && from.node !== a.node))
		refuse_edit();
	let gone = false;
	for (let i = 0; i < parts.length; i++) {
		const { node, from: start, to: end } = parts[i];
		if (start > 0 || end < node.$data.length) {
			edit_data(node, start, end - start, '');
			continue;
		}
		const top = lone_top(node, box);
		if (top.$parent !== box) refuse_edit();
		if (i === 0) gone = true;
		edit_cut(top);
	}
	const moved = to !== null && to.node === b.node ? b.to - b.from : 0,
		space = (x) => x !== null && drops_gaps(x.node) && is_space($charCode(x.node.$data, x.from - (x === to ? moved : 0)));
	if (space(to) && is_hidden(all, after + 1, to.node)) refuse_edit();
	if (space(to)) edit_data(to.node, to.from - moved, 1, '\u00a0');
	if (space(from) && to === null) edit_data(from.node, from.from, 1, '\u00a0');
	const at = from !== null ? edge_at(from.node, from.to) : edge_at(to.node, to.from - moved);
	return { __proto__: null, node: at.node, at: at.at, style: gone ? style : null, gone: gone && style === null };
}
/** The line break that stands for an empty line at a place, or null. */
function empty_line(box, p) {
	if (p.node !== box) return null;
	const x = child_at(box, p.at);
	if (x === null || !is_html(x, 'br') || x.$after !== null) return null;
	return x.$before === null || is_html(x.$before, 'br') ? x : null;
}
/** Puts a text at a place. Gives where it ends. */
function insert_letters(p, s, mends) {
	const box = block_around(p.node),
		all = letters_of(box, p.node),
		at = caret_place(all, p);
	if (is_text(at.node)) {
		let from = at.at,
			to = at.at;
		const i = letters_before(all, at);
		for (let k = i - 1; is_hidden(all, k, at.node); k--) ({ from } = all[k]);
		for (let k = i; is_hidden(all, k, at.node); k++) ({ to } = all[k]);
		if (hides_near(all, i - 1, -1, at.node) || hides_near(all, i, 1, at.node)) refuse_edit();
		if (from < to) edit_data(at.node, from, to - from, '');
		edit_data(at.node, from, 0, s);
		if (mends) {
			mend_gaps(at.node, from + s.length);
			if (strip(s) !== '') mend_gaps(at.node, from);
		}
		return edge_at(at.node, from + s.length);
	}
	const line = empty_line(box, at),
		t = new_text(document_of(box), s);
	if (line === null && (at.node !== box || box.$first !== null)) refuse_edit();
	edit_put(t, box, line);
	if (line !== null) edit_cut(line);
	if (mends) mend_gaps(t, s.length);
	if (mends && strip(s) !== '') mend_gaps(t, 0);
	return edge_at(t, s.length);
}
const new_line_break = (box) => create_element(document_of(box), HTML, null, 'br', null, false);
/** The text of a line that a new line goes into, whether it stands alone in its block or not. */
function insert_break(p) {
	const box = block_around(p.node),
		all = letters_of(box, p.node),
		at = caret_place(all, p);
	if (is_text(at.node)) {
		const t = at.node,
			{ $data: s } = t;
		if (t.$parent !== box || !drops_gaps(t) || (at.at > 0 && at.at === s.length && t.$after !== null)) refuse_edit();
		for (let i = 0; i < all.length; i++) if (!all[i].shown) refuse_edit();
		if (at.at === 0) {
			edit_put(new_line_break(box), box, t);
			return edge_at(t, 0);
		}
		if (at.at === s.length) {
			edit_put(new_line_break(box), box, null);
			edit_put(new_line_break(box), box, null);
			return edge_at(box, place_in_parent(t) + 2);
		}
		const rest = $sub(s, at.at, s.length);
		edit_data(t, at.at, rest.length, '');
		edit_put(new_line_break(box), box, t.$after);
		const other = new_text(document_of(box), rest);
		edit_put(other, box, t.$after.$after);
		if (is_gap($charCode(rest, 0))) {
			if (rest.length > 1 && is_gap($charCode(rest, 1))) refuse_edit();
			mend_gaps(other, 0);
		}
		return edge_at(other, 0);
	}
	const line = empty_line(box, at);
	if (line === null && (at.node !== box || box.$first !== null)) refuse_edit();
	edit_put(new_line_break(box), box, line);
	if (line === null) edit_put(new_line_break(box), box, null);
	return edge_at(box, at.at + 1);
}
const headings = set_of('h1 h2 h3 h4 h5 h6');
/** Begins a new paragraph at a place, in a block that has one text or nothing. */
function insert_paragraph(p, host) {
	const box = block_around(p.node),
		all = letters_of(box, p.node),
		at = caret_place(all, p),
		document = document_of(box),
		alone = is_text(at.node) && at.node.$parent === box && at.node.$before === null && at.node.$after === null,
		empty = box.$first === null || (empty_line(box, at) !== null && box.$first.$after === null);
	if ((!alone && !empty) || (alone && !drops_gaps(at.node))) refuse_edit();
	for (let i = 0; i < all.length; i++) if (!all[i].shown) refuse_edit();
	const fresh = () => create_element(document, HTML, null, 'div', null, false),
		put_line = (e, parent, before) => {
			edit_put(e, parent, before);
			edit_put(new_line_break(e), e, null);
		},
		t = alone ? at.node : null,
		s = alone ? t.$data : '',
		whole = box === host,
		splits = alone && at.at > 0 && at.at < s.length;
	if (!whole && box.$parent !== host) refuse_edit();
	if (!whole && plain_blocks[box.$local] !== true && (headings[box.$local] !== true || !alone || at.at === 0)) refuse_edit();
	if (!whole && !splits && box.$attrs.length > 0) refuse_edit();
	if (splits) {
		const rest = $sub(s, at.at, s.length),
			next = whole ? fresh() : clone_node(box, document, false),
			other = new_text(document, rest);
		if (is_gap($charCode(rest, 0)) && (is_gap($charCode(s, at.at - 1)) || is_gap($charCode(rest, 1)))) refuse_edit();
		if (at.at > 1 && is_gap($charCode(s, at.at - 1)) && is_gap($charCode(s, at.at - 2))) refuse_edit();
		edit_data(t, at.at, rest.length, '');
		mend_gaps(t, at.at);
		edit_put(next, whole ? host : box.$parent, whole ? null : box.$after);
		edit_put(other, next, null);
		mend_gaps(other, 0);
		return edge_at(other, 0);
	}
	if (whole && box.$first === null) put_line(fresh(), host, null);
	const next = whole || headings[box.$local] === true ? fresh() : clone_node(box, document, false);
	if (alone && at.at === 0) {
		put_line(next, whole ? host : box.$parent, whole ? t : box);
		return edge_at(t, 0);
	}
	put_line(next, whole ? host : box.$parent, whole ? null : box.$after);
	return edge_at(next, 0);
}
function set_caret(p) {
	select(page.selection, range_between(edge_at(p.node, p.at), edge_at(p.node, p.at)));
	page.edits.bare = (p.style ?? null) === null ? null : { __proto__: null, at: page.selection.$range, style: p.style };
}
/** After an element went with its last letter, a new letter gets one like it again. */
const style_here = () =>
	page.edits.bare !== null && page.edits.bare.at === page.selection.$range ? page.edits.bare.style : null;
/** Puts letters into a new element. */
function insert_styled(p, s, style) {
	const box = block_around(p.node),
		at = caret_place(letters_of(box, p.node), p),
		line = empty_line(box, at),
		t = is_text(at.node) ? at.node : null;
	if (own_style[style] === undefined || holds_gaps(s) || (t === null && line === null && box.$first !== null)) refuse_edit();
	if (t !== null && (t.$parent !== box || (at.at > 0 && at.at < t.$data.length))) refuse_edit();
	if (t !== null && at.at > 0 && is_gap($charCode(t.$data, at.at - 1))) {
		if (at.at > 1 && is_gap($charCode(t.$data, at.at - 2))) refuse_edit();
		if ($charCode(t.$data, at.at - 1) !== 32) edit_data(t, at.at - 1, 1, ' ');
	}
	const e = create_element(document_of(box), HTML, null, style, null, false),
		made = new_text(document_of(box), s);
	edit_put(e, box, t === null ? line : at.at > 0 ? t.$after : t);
	edit_put(made, e, null);
	if (line !== null) edit_cut(line);
	return edge_at(made, s.length);
}

/** A caret in front of the only block of an element is in that block. */
function in_first_block(r) {
	const { node, at } = r.$start;
	if (node.$node !== 1 || compare_edges(r.$start, r.$end) !== 0 || at > 0 || node.$first === null || node.$first.$after !== null)
		return r;
	const e = node.$first;
	if (e.$node !== 1 || plain_blocks[e.$local] !== true || !is_editable(e) || block_displays[computed(e, 'display')] !== true)
		return r;
	return in_first_block(range_between_still(edge_at(e, 0), edge_at(e, 0)));
}
/** Whether a part of a line that can be edited begins or ends with a space. What is next to it tells whether that is shown. */
function has_loose_ends(host) {
	const box = block_around(host);
	if (box === null || contains(host, box)) return false;
	const s = text_in(host);
	return s !== '' && drops_gaps(host.$first ?? host) && (is_space($charCode(s, 0)) || is_space($charCode(s, s.length - 1)));
}
/** Typing, deleting and new lines in an element that can be edited. */
function edit_selection(kind, s, by_program = false, by_word = false) {
	const sel = page.selection;
	let first = shown_range(sel);
	if (first === null) return;
	const host = editing_host(first.$start.node);
	if (host === null) {
		if (by_program || is_editing(key_target())) refuse_edit();
		return;
	}
	if (has_loose_ends(host)) refuse_edit();
	first = in_first_block(first);
	const deletes = starts_with(kind, 'delete'),
		forward = ends_with(kind, 'Forward'),
		chosen = () => {
			const r = shown_range(sel);
			return r !== null && is_connected(host) && contains(host, r.$start.node) && contains(host, r.$end.node)
				? in_first_block(r)
				: refuse_edit();
		},
		is_wide = (r) => compare_edges(r.$start, r.$end) !== 0;
	if (by_word && is_wide(first)) by_word = false;
	let name = by_word ? word_kind(forward) : kind;
	if (!by_program) {
		let seen;
		if (deletes) {
			const it = letters_to_delete(host, first, forward, by_word);
			seen = range_between_still(it.start, it.end);
		} else seen = seen_range(first);
		if (!input_event(host, 'beforeinput', name, s, true, seen)) return;
		if (!deletes) {
			chosen();
			const init = { __proto__: null, data: s ?? '\n', view: page.window };
			if (!fire(host, 'textInput', TextEvent, true, true, init, true)) return;
		}
	}
	const r = chosen(),
		wide = is_wide(r);
	let styled = false;
	const { length: count } = page.edits.undo;
	if (deletes) {
		const it = letters_to_delete(host, r, forward, by_word);
		if (it.first < 0) return;
		const how = by_word ? 'word' : forward ? 'forward' : 'back';
		if (record_edit(host, how, forward, () => set_caret(delete_letters(it)))) name = word_kind(forward);
	} else {
		let style = wide ? null : style_here();
		if (style !== null && kind !== 'insertText') refuse_edit();
		record_edit(host, 'insert', false, () => {
			let at = r.$start;
			if (wide) {
				const it = letters_chosen(r);
				if (kind === 'insertText' && it.start.node === it.end.node && !holds_gaps(s)) {
					edit_data(it.start.node, it.start.at, it.end.at - it.start.at, s);
					set_caret(edge_at(it.start.node, it.start.at + s.length));
					return;
				}
				at = delete_letters(it);
				style = at.style ?? null;
				if (at.gone === true || (style !== null && kind !== 'insertText')) refuse_edit();
			}
			styled = style !== null;
			set_caret(
				kind === 'insertText' && style !== null
					? insert_styled(at, s, style)
					: kind === 'insertText'
						? insert_letters(at, s, true)
						: kind === 'insertLineBreak'
							? insert_break(at)
							: insert_paragraph(at, host)
			);
		});
	}
	const last = page.edits.undo[page.edits.undo.length - 1];
	if (styled && page.edits.undo.length === count) last.open = false;
	if (by_program) last.unsure = true;
	input_event(host, 'input', name, s, false);
}

// Copying and pasting

const plain_style = [
	'color: rgb(0, 0, 0); font-family: &quot;Times New Roman&quot;; font-size: medium;',
	' font-style: normal;',
	' font-variant-ligatures: normal; font-variant-caps: normal;',
	' font-weight: 400;',
	' letter-spacing: normal; orphans: 2; text-align: start; text-indent: 0px; text-transform: none; widows: 2; word-spacing: 0px; -webkit-text-stroke-width: 0px; white-space: normal;',
	' text-decoration-thickness: initial; text-decoration-style: initial; text-decoration-color: initial;'
];
const own_style = { __proto__: null, b: 3, strong: 3, i: 1, em: 1, u: 5 },
	plain_parents = set_of('html body div p span');
/** A copied text as HTML, with the styles it had, or null if it is not known how Chrome writes them. */
function copied_html(n, s) {
	let e = parent_element(n);
	const kind = e.$attrs.length === 0 ? own_style[e.$local] : undefined,
		name = e.$local;
	if (kind !== undefined) e = parent_element(e);
	if (sheets_in(page.document).length > 0) return null;
	for (let x = e; x !== null; x = parent_element(x)) {
		if (x.$ns !== HTML || plain_parents[x.$local] !== true) return null;
		for (let i = 0; i < x.$attrs.length; i++) {
			const a = x.$attrs[i].$local;
			if (a !== 'id' && a !== 'class' && a !== 'contenteditable' && a !== 'title' && a !== 'lang') return null;
			if (a === 'contenteditable' && ascii_lower(x.$attrs[i].$value) === 'plaintext-only') return null;
		}
	}
	let style = '';
	for (let i = 0; i < plain_style.length; i++) if (i !== kind) style += plain_style[i];
	const inner = escape_text(s);
	return kind === undefined
		? `<span style="${style} display: inline !important; float: none;">${inner}</span>`
		: `<${name} style="${style}">${inner}</${name}>`;
}
const escape_text = (s) => {
	let out = '';
	for (let i = 0; i < s.length; i++) {
		const c = $sub(s, i, i + 1);
		out += c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '\u00a0' ? '&nbsp;' : c;
	}
	return out;
};
/** What was copied last is replaced. Who still holds it sees nothing in it any more. */
function set_clip(clip) {
	const old = page.edits.clip;
	if (old !== null) for (let i = 0; i < old.items.length; i++) old.items[i].data = '';
	page.edits.clip = clip;
}
const clip_item = (type, data) => ({ __proto__: null, type, data, file: null });
function copy_selected(e) {
	if (is_text_field(e)) {
		const s = $sub(field_text(e), e.$select[0], e.$select[1]);
		if (s !== '') set_clip({ __proto__: null, items: [clip_item('text/plain', s)], from: null, text: s });
		return;
	}
	const r = shown_range(page.selection);
	if (r === null || compare_edges(r.$start, r.$end) === 0) return;
	const s = selected_text(within_host(page.selection, r)),
		one = r.$start.node === r.$end.node && is_text(r.$start.node) ? r.$start.node : null;
	if (s === '') refuse_edit();
	set_clip({
		__proto__: null,
		items: [clip_item('text/plain', s), clip_item('text/html', one === null ? null : copied_html(one, s))],
		from: one === null ? undefined : parent_element(one),
		text: s
	});
}
/** Whom a key for the clipboard is told to: what is selected, or where the caret is if the focus is around it. */
function clip_target(e) {
	if (is_text_field(e)) return e;
	const r = shown_range(page.selection),
		at = r === null ? null : r.$start.node.$node === 1 ? r.$start.node : parent_element(r.$start.node);
	if (at === null) return e;
	return page.focused === null || contains(page.focused, at) || compare_edges(r.$start, r.$end) !== 0 ? at : e;
}
function clip_event(e, type, d) {
	return fire(e, type, ClipboardEvent, true, true, { __proto__: null, clipboardData: d }, true);
}
const new_clip_transfer = (items, mode) => {
	const d = new_transfer(items, mode, true);
	d.$allowed = 'uninitialized';
	return d;
};
/** Ctrl+C and Ctrl+X. */
function copy_by_key(e, cuts) {
	const target = clip_target(e),
		field = is_text_field(target);
	if (has_parts(e)) refuse_edit();
	if (field && is_html(target, 'input') && input_type(target) === 'password') return;
	const type = cuts ? 'cut' : 'copy',
		editable = field || is_editable(target);
	if (!cuts || editable) {
		const d = new_clip_transfer([], 'write');
		clip_event(target, `before${type}`, d);
		d.$mode = 'none';
	}
	const items = [],
		d = new_clip_transfer(items, 'write'),
		go_on = clip_event(target, type, d);
	d.$mode = 'none';
	if (!go_on) {
		if (items.length > 0) {
			const at = string_at(items, 'text/plain'),
				own = [];
			for (let i = 0; i < items.length; i++) {
				if (items[i].file !== null) refuse_edit();
				$push(own, clip_item(items[i].type, items[i].data));
			}
			set_clip({
				__proto__: null,
				items: own,
				from: items.length === 1 && at === 0 ? null : undefined,
				text: at < 0 ? '' : items[at].data
			});
		}
		return;
	}
	if (cuts && (!editable || (field && not_editable(target)))) return;
	if (!is_connected(target)) return;
	if (!cuts) {
		copy_selected(target);
		return;
	}
	if (field) {
		if (target.$select[0] === target.$select[1]) return;
		copy_selected(target);
		erase(target, false, false, 'deleteByCut');
		return;
	}
	const r = shown_range(page.selection);
	if (r === null || compare_edges(r.$start, r.$end) === 0) return;
	const host = editing_host(r.$start.node),
		it = letters_chosen(r);
	copy_selected(target);
	if (!input_event(host, 'beforeinput', 'deleteByCut', null, true, range_between_still(it.start, it.end))) return;
	const now = shown_range(page.selection);
	if (now === null || !is_connected(host) || editing_host(now.$start.node) !== host) refuse_edit();
	const chosen = letters_chosen(now);
	record_edit(host, 'alone', false, () => set_caret(delete_letters(chosen)));
	input_event(host, 'input', 'deleteByCut', null, false);
}
/** Ctrl+V. What other programs have copied is not known. */
function paste_by_key(e) {
	const target = clip_target(e),
		{ clip } = page.edits;
	if (has_parts(e)) refuse_edit();
	const d = new_clip_transfer(clip === null ? [] : clip.items, 'read');
	d.$unknown = clip === null;
	const go_on = clip_event(target, 'paste', d);
	d.$mode = 'none';
	if (!go_on || !is_connected(target)) return;
	if (clip === null && (is_text_field(target) || is_editable(target))) refuse_edit();
	if (is_text_field(target)) {
		if (clip.text === '') refuse_edit();
		type_text(target, clip.text, 'insertFromPaste');
		return;
	}
	if (!is_editable(target)) return;
	const r = shown_range(page.selection),
		host = editing_host(target);
	if (r === null || host === null) refuse_edit();
	const shared = new_clip_transfer(clip.items, 'read');
	if (!input_event(host, 'beforeinput', 'insertFromPaste', null, true, seen_range(r), shared)) return;
	if (!fire(host, 'textInput', TextEvent, true, true, { __proto__: null, data: clip.text, view: page.window }, true)) return;
	const now = shown_range(page.selection);
	if (now === null || !is_connected(host) || editing_host(now.$start.node) !== host || page.edits.clip !== clip) refuse_edit();
	const gone = style_here() !== null,
		wide = compare_edges(now.$start, now.$end) !== 0;
	record_edit(host, 'alone', false, () => {
		let at = now.$start,
			bare = gone && !wide;
		if (wide) {
			at = delete_letters(letters_chosen(now));
			bare = (at.style ?? null) !== null || at.gone === true;
		}
		set_caret(paste_text(clip, at, bare));
	});
	input_event(host, 'input', 'insertFromPaste', null, false, undefined, shared);
}
function paste_text(clip, at, bare) {
	const { text: s, from } = clip;
	if (from === undefined || s === '' || $indexOf(s, '\n', 0) >= 0) refuse_edit();
	for (let i = 0; i < s.length; i++)
		if (is_gap($charCode(s, i)) && (i === 0 || i === s.length - 1 || is_gap($charCode(s, i - 1)) || $charCode(s, i) !== 32))
			refuse_edit();
	const box = block_around(at.node),
		into = parent_element(at.node) !== null && is_text(at.node) ? parent_element(at.node) : at.node;
	if (from !== null && from !== into) {
		// A text with styles of its own brings them along. That is simple only in an empty line.
		const { data } = clip.items[1];
		if (data === null || is_text(at.node) || copied_html_context(into) === null) refuse_edit();
		if (from.$attrs.length === 0 && own_style[from.$local] !== undefined) {
			const line = empty_line(box, at);
			if (line === null && box.$first !== null) refuse_edit();
			const e = create_element(document_of(box), HTML, null, from.$local, null, false),
				t = new_text(document_of(box), s);
			edit_put(t, e, null);
			edit_put(e, box, line);
			if (line !== null) edit_cut(line);
			return edge_at(t, s.length);
		}
	}
	if (bare) refuse_edit();
	if (from === null || !is_text(at.node)) return insert_letters(at, s, false);
	// What comes as HTML goes between two texts, and the spaces at their ends stay.
	const t = at.node,
		before = at.at > 0 && is_gap($charCode(t.$data, at.at - 1)),
		after = at.at < t.$data.length && is_gap($charCode(t.$data, at.at));
	if (
		(before && at.at > 1 && is_gap($charCode(t.$data, at.at - 2))) ||
		(after && at.at + 1 < t.$data.length && is_gap($charCode(t.$data, at.at + 1)))
	)
		refuse_edit();
	if (before) edit_data(t, at.at - 1, 1, '\u00a0');
	if (after) edit_data(t, at.at, 1, '\u00a0');
	if (at.at > 0 && at.at < t.$data.length) {
		const rest = $sub(t.$data, at.at, t.$data.length);
		edit_data(t, at.at, rest.length, '');
		edit_put(new_text(document_of(t), rest), t.$parent, t.$after);
	}
	edit_data(t, at.at, 0, s);
	return edge_at(t, at.at + s.length);
}
/** Whether a text in an element would have no styles but those of every page. */
function copied_html_context(e) {
	const t = { __proto__: null, $parent: e };
	return own_style[e.$local] !== undefined ? null : copied_html(t, '');
}

/** What Ctrl does with a letter or a key that deletes, or false if it is another key. */
function key_edits(e, name) {
	const low = ascii_lower(name),
		shift = page.hand.held.Shift === true;
	if (low === 'c' || low === 'x' || low === 'v') {
		if (shift) refuse_edit();
		if (low === 'v') paste_by_key(e);
		else copy_by_key(e, low === 'x');
		return true;
	}
	const field = is_text_field(e);
	if (!field && !is_editing(e)) return false;
	if (low === 'z' || low === 'y') {
		undo_edit(e, low === 'z' && !shift);
		return true;
	}
	if (name !== 'Backspace' && name !== 'Delete') return false;
	if (field) erase(e, name === 'Delete', false, undefined, true);
	else edit_selection(name === 'Delete' ? 'deleteContentForward' : 'deleteContentBackward', null, false, true);
	return true;
}
