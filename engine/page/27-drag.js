// What is dragged: DataTransfer, and the drags of a person.

/** `$items` is shared by all who see the same drag. `$mode` says what may be done with it: 'write', 'read' the data,
 *  'names' for its types alone, or nothing. */
function new_transfer(items, mode, dragged) {
	const d = $make(DataTransfer.prototype, 'Plain');
	d.$items = items;
	d.$mode = mode;
	d.$dragged = dragged;
	d.$allowed = d.$effect = 'none';
	d.$types = undefined;
	d.$items_seen = null;
	return d;
}
const is_transfer = (x) => $isObject(x) && x.$items !== undefined && x.$dragged !== undefined;
const transfer_of = (x) => (is_transfer(x) ? (x.$unknown === true ? refuse_edit() : x) : illegal());
const seen_items = (d) => (d.$mode === 'none' ? [] : d.$items);
/** What `text` and `url` stand for. */
function type_of_data(x) {
	const s = strip(ascii_lower(text(x)));
	return s === 'text' || starts_with(s, 'text/plain;') ? 'text/plain' : s === 'url' ? 'text/uri-list' : s;
}
/** The list of files is the same one as long as the object lives. A field that shows it too may have emptied it. */
function fill_files(d) {
	if (d.$file_list === undefined) return;
	const seen = d.$file_list.$about,
		all = d.$mode === 'write' || d.$mode === 'read' ? d.$items : [];
	$setLength(seen, 0);
	for (let i = 0; i < all.length; i++) if (all[i].file !== null) $push(seen, known_file(all[i]));
}
/** The file that a dragged picture gives has the bytes of the picture. */
const known_file = (item) => (item.file === undefined ? $refuse('canvas') : item.file);
const string_at = (items, type) => {
	for (let i = 0; i < items.length; i++) if (items[i].file === null && items[i].type === type) return i;
	return -1;
};
/** The first address of a list in which lines with `#` are remarks. */
function first_address(s) {
	for (let from = 0; from <= s.length;) {
		let to = $indexOf(s, '\n', from);
		if (to < 0) to = s.length;
		const line = strip($sub(s, from, to));
		from = to + 1;
		if (line !== '' && $charCode(line, 0) !== 35) return line;
	}
	return '';
}
const effects = set_of('none copy move link'),
	allowed_effects = set_of('none copy copyLink copyMove link linkMove move all uninitialized');
const DataTransfer = new_interface(
	'DataTransfer',
	null,
	function () {
		const d = new_transfer([], 'write', false);
		$setProto(d, proto_for(this, DataTransfer));
		return d;
	},
	{
		get dropEffect() {
			return transfer_of(this).$effect;
		},
		set dropEffect(x) {
			const d = transfer_of(this);
			x = text(x);
			if (d.$dragged && effects[x] === true) d.$effect = x;
		},
		get effectAllowed() {
			return transfer_of(this).$allowed;
		},
		set effectAllowed(x) {
			const d = transfer_of(this);
			x = text(x);
			if (d.$dragged && d.$mode === 'write' && allowed_effects[x] === true) d.$allowed = x;
		},
		get items() {
			return new_list(DataTransferItemList, transfer_items, transfer_of(this));
		},
		get types() {
			const d = transfer_of(this),
				all = seen_items(d),
				out = [];
			let files = false;
			for (let i = 0; i < all.length; i++)
				if (all[i].file !== null) files = true;
				else $push(out, all[i].type);
			if (files) $push(out, 'Files');
			let same = d.$types !== undefined && d.$types.length === out.length;
			for (let i = 0; same && i < out.length; i++) same = d.$types[i] === out[i];
			if (!same) {
				$freeze(out);
				d.$types = out;
			}
			return d.$types;
		},
		get files() {
			const d = transfer_of(this),
				made = d.$file_list === undefined;
			d.$file_list ??= new_file_list([]);
			if (made || d.$dragged) fill_files(d);
			return d.$file_list;
		},
		clearData(format = undefined) {
			const d = transfer_of(this),
				all = d.$items;
			if (d.$mode !== 'write') return;
			const type = format === undefined ? undefined : type_of_data(format);
			for (let i = all.length - 1; i >= 0; i--)
				if (all[i].file === null && (type === undefined || all[i].type === type)) {
					take_out(all, i);
					d.$types = undefined;
				}
		},
		getData(format) {
			const d = transfer_of(this),
				type = type_of_data(format);
			if (d.$mode !== 'write' && d.$mode !== 'read') return '';
			const at = string_at(d.$items, type);
			if (at < 0) return '';
			if (d.$items[at].data === null) refuse_edit();
			return strip(ascii_lower(text(format))) === 'url' ? first_address(d.$items[at].data) : d.$items[at].data;
		},
		setData(format, data) {
			const d = transfer_of(this),
				type = type_of_data(format);
			data = text(data);
			if (d.$mode !== 'write') return;
			const at = string_at(d.$items, type);
			if (at >= 0) take_out(d.$items, at);
			$push(d.$items, { __proto__: null, type, data, file: null });
			d.$types = undefined;
		},
		setDragImage(image, x, y) {
			transfer_of(this);
			if (!is_element(image))
				type_failure("Failed to execute 'setDragImage' on 'DataTransfer': parameter 1 is not of type 'Element'.");
			long(x);
			long(y);
		}
	}
);
$define(DataTransfer.prototype.clearData, 'length', 0, 4);

const DataTransferItem = new_interface('DataTransferItem', null, null, {
	get kind() {
		const t = transfer_item(this);
		return t.$from.$mode === 'none' ? '' : t.$item.file === null ? 'string' : 'file';
	},
	get type() {
		const t = transfer_item(this);
		return t.$from.$mode === 'none' ? '' : (t.$item.type ?? $refuse('canvas'));
	},
	getAsFile() {
		const t = transfer_item(this);
		return t.$from.$mode === 'write' || t.$from.$mode === 'read' ? known_file(t.$item) : null;
	},
	getAsString(callback) {
		const t = transfer_item(this);
		if (callback === null || callback === undefined) return;
		if (!$isCallable(callback))
			type_failure("Failed to execute 'getAsString' on 'DataTransferItem': parameter 1 is not of type 'Function'.");
		if (t.$item.file !== null || (t.$from.$mode !== 'write' && t.$from.$mode !== 'read')) return;
		if (t.$item.data === null) refuse_edit();
		start_timer(() => call_back(callback, undefined, [t.$item.data]), 0, [], false);
	},
	webkitGetAsEntry() {
		const t = transfer_item(this);
		if (t.$item.file === null || (t.$from.$mode !== 'write' && t.$from.$mode !== 'read')) return null;
		return $refuse('FileSystemEntry');
	},
	getAsFileSystemHandle() {
		transfer_item(this);
		$refuse('FileSystemHandle');
	}
});
const transfer_item = (x) => ($isObject(x) && x.$from !== undefined && x.$item !== undefined ? x : illegal());
page.new_items = false;
/** What browsers do in two ways is done as Chrome does it, or as Firefox and Safari do. */
function like_chrome(yes) {
	page.tells_leaving = page.new_items = page.keeps_quiet = page.drops_focus = page.scales_start = yes;
	page.tells_failed = !yes;
}
function new_transfer_item(d, item) {
	$seen(BROWSER);
	if (page.new_items || item.$shown === undefined || item.$shown.$from !== d) {
		item.$shown = $make(DataTransferItem.prototype, 'Plain');
		item.$shown.$from = d;
		item.$shown.$item = item;
	}
	return item.$shown;
}
const transfer_items = {
	__proto__: null,
	kind: 'DataTransferItemList',
	length: (t) => seen_items(t.$about).length,
	at: (t, i) => new_transfer_item(t.$about, seen_items(t.$about)[i])
};
const DataTransferItemList = new_interface('DataTransferItemList', null, null, {
	get length() {
		return seen_items(list_for(this, 'DataTransferItemList').$about).length;
	},
	add(data, type = undefined) {
		const d = list_for(this, 'DataTransferItemList').$about;
		let item;
		if ($count(arguments) > 1) {
			item = { __proto__: null, type: text(type), data: text(data), file: null };
			if (d.$mode !== 'write') return null;
			if (string_at(d.$items, item.type) >= 0)
				dom_error(
					'NotSupportedError',
					`Failed to execute 'add' on 'DataTransferItemList': An item already exists for type '${item.type}'.`
				);
		} else {
			if (!is_blob(data) || data.$file_name === undefined)
				type_failure("Failed to execute 'add' on 'DataTransferItemList': parameter 1 is not of type 'File'.");
			item = { __proto__: null, type: data.type, data: undefined, file: data };
			if (d.$mode !== 'write') return null;
		}
		$push(d.$items, item);
		d.$types = undefined;
		fill_files(d);
		return new_transfer_item(d, item);
	},
	clear() {
		const d = list_for(this, 'DataTransferItemList').$about;
		if (d.$mode !== 'write') return;
		if (d.$items.length > 0) d.$types = undefined;
		$setLength(d.$items, 0);
		fill_files(d);
	},
	remove(index) {
		const d = list_for(this, 'DataTransferItemList').$about,
			i = ulong(index);
		if (d.$mode !== 'write')
			dom_error('InvalidStateError', "Failed to execute 'remove' on 'DataTransferItemList': The list is not writable.");
		if (i < d.$items.length) {
			take_out(d.$items, i);
			d.$types = undefined;
		}
		fill_files(d);
	}
});
list_iteration(DataTransferItemList);
const a_transfer = (name) => (x) =>
	x === undefined || x === null
		? null
		: is_transfer(x)
			? x
			: type_failure(
					`Failed to construct '${name}': Failed to read the 'dataTransfer' property from '${name}Init': Failed to convert value to 'DataTransfer'.`
				);

// Drags

page.drag = null;
/** Whether a tool drives the drags, as in the suites. Then more is told than when a person drags, and the mouse button comes up as well. */
page.tool_drags = undefined;
const says_draggable = (e) => ascii_lower(get_attribute(e, 'draggable') ?? '') === 'true';
/** A picture inside of something else that can be dragged goes with it. */
const drags_picture = (e) => is_html(e, 'img') && !says_draggable(e);
function can_be_dragged(e) {
	if (e.$node !== 1 || e.$ns !== HTML || !e.draggable) return false;
	if (!is_html(e, 'img')) return true;
	return !!get_attribute(e, 'src') && (says_draggable(e) || is_taken_as_loaded(e) || told_picture(e).state === 'there');
}
function some_can_be_dragged() {
	for (let x = page.document; x !== null; x = following(x, page.document)) if (x.$node === 1 && can_be_dragged(x)) return true;
	return false;
}
/** What a press on `e` drags. In a field for text it selects text instead. */
function drag_source(e) {
	if (is_text_field(e)) return null;
	let picture = null;
	for (let x = e; x !== null; x = parent_shown(x))
		if (can_be_dragged(x)) {
			if (!drags_picture(x)) return x;
			picture ??= x;
		}
	return picture;
}
/** Whether the middles of two elements are surely apart, one of which is a short line at the side of the other. */
const side_by_side = (a, b) => (only_inner(a) === b && stays_beside(a, b)) || (only_inner(b) === a && stays_beside(b, a));
/** In a search, a person goes as far as they like. The result says that shorter ways were not tried. */
const goes_far = () => page.load === undefined && page.old === undefined && page.layout === undefined;
/** Whether the mouse has moved so far from where it was pressed that it drags. */
function moved_away(from, to) {
	let x, y;
	if (from.x !== undefined && to.x !== undefined) {
		x = to.x - from.x;
		y = to.y - from.y;
	} else if (from.origin !== null && from.origin === to.origin) {
		x = to.dx - from.dx;
		y = to.dy - from.dy;
	} else if (
		from.origin === null ||
		to.origin === null ||
		(!is_in_list_of(to.origin, from.origin) &&
			!is_in_list_of(from.origin, to.origin) &&
			(contains_through_shadows(from.origin, to.origin) || contains_through_shadows(to.origin, from.origin)))
	)
		return (in_the_middle(from) && in_the_middle(to) && side_by_side(from.origin, to.origin)) || goes_far()
			? true
			: $refuse('layout');
	else return true;
	return x >= 4 || x <= -4 || y >= 4 || y <= -4;
}
const in_the_middle = (place) => place.origin !== null && place.dx === 0 && place.dy === 0;
function drag_event(target, type, transfer, cancelable = true, related = null) {
	const init = with_keys({ __proto__: null, dataTransfer: transfer, relatedTarget: related }),
		hand = page.hand;
	init.buttons = type === 'dragstart' || !page.tool_drags ? hand.buttons : 0;
	init.clientX = init.screenX = hand.x ?? UNPLACED;
	init.clientY = init.screenY = hand.y ?? UNPLACED;
	return fire(target, type, DragEvent, true, cancelable, init, true);
}
/** The mouse moved while its button is down. */
/** Whether dragging in an element changes what is in it, or what is selected there. */
const drags_inside = (e) => is_text_field(e) || is_html(e, 'select') || (is_html(e, 'input') && input_type(e) === 'range');
function may_start_drag(at, unplaced) {
	const hand = page.hand,
		press = hand.press;
	if (press === null) return;
	const source = is_connected(press.target) ? drag_source(press.target) : null;
	// What is dragged is what is at the place now.
	if (page.old === undefined && (source !== null || press.source !== null) && !is_in_place(press.around)) {
		if (source !== null || !$unseen(SELECTION) || some_can_be_dragged()) $refuse('layout');
		hand.press = null;
		return;
	}
	// Then all that could come of it is another selection, and nobody looks at that.
	if (source === null && $unseen(SELECTION) && !drags_inside(press.target)) return;
	if (!moved_away(press, hand.place)) return;
	hand.press = null;
	if (source === null) {
		if (is_html(press.target, 'input') && input_type(press.target) === 'range') $refuse('layout');
		// The text between the two places is selected.
		if (is_text_field(press.target)) {
			if (field_text(press.target) !== '') $refuse('layout');
		} else if (!is_control(press.target) && computed(press.target, 'user-select') !== 'none') {
			hand.stretches = true;
			if (hand.anchor === null) page.selection.$lost = true;
			else stretch_selection(at, unplaced);
		}
		return;
	}
	// Who presses on something selected drags all of it.
	const chosen = shown_range(page.selection);
	if (page.selection.$lost === true || (chosen !== null && !range_is_empty(chosen) && reaches(chosen, source))) $refuse('layout');
	const items = [],
		d = new_transfer(items, 'write', true);
	d.$allowed = 'uninitialized';
	put_dragged(source, items);
	if (!drag_event(source, 'dragstart', d)) return;
	d.$mode = 'names';
	// Nobody has looked at how a drag with a pen goes on.
	if (hand.by.type === 'pen') $refuse('dragging with a pen');
	page.drag = { __proto__: null, source, transfer: d, over: null, effect: 'none', entered: false };
	hand.down = null;
	page.pressed = null;
	const p = page.hand.by,
		{ buttons } = hand;
	if (!page.tool_drags) hand.buttons = 0;
	mouse_event(at, 'pointercancel', true, { __proto__: null, button: 0 });
	p.next = null;
	p.button = 0;
	end_capture(p, send_pointer_crossing);
	pointer_over(p, null, send_pointer_crossing);
	hand.buttons = buttons;
	if (!page.tool_drags) drag_over(at);
}
/** Whether a range may have a part of an element in it. */
function reaches(r, e) {
	if (e.$parent === null || root_of(e) !== root_of(r.$start.node)) return true;
	const at = place_in_parent(e);
	return compare_edges(edge_at(e.$parent, at), r.$end) < 0 && compare_edges(r.$start, edge_at(e.$parent, at + 1)) < 0;
}
const range_is_empty = (r) => r.$start.node === r.$end.node && r.$start.at === r.$end.at;
/** A link or a picture gives its address, and its markup with whole addresses. */
function put_dragged(source, items) {
	const picture = drags_picture(source);
	if (!picture && (!is_html(source, 'a') || !has_attribute(source, 'href'))) return;
	const to = picture ? source.src : source.href,
		like = clone_node(source, inert_document(page.document), true);
	for (let x = like; x !== null; x = following(x, like)) {
		if (x.$node !== 1) continue;
		for (let i = 0; i < x.$attrs.length; i++) {
			const a = x.$attrs[i];
			if (a.$local !== 'href' && a.$local !== 'src') continue;
			const u = parse_url(a.$value, parse_url(base_url(page.document)));
			if (u !== null) a.$value = url_text(u);
		}
	}
	$push(items, { __proto__: null, type: 'text/uri-list', data: to, file: null });
	if (picture) $push(items, { __proto__: null, type: undefined, data: undefined, file: undefined });
	else $push(items, { __proto__: null, type: 'text/plain', data: to, file: null });
	$push(items, { __proto__: null, type: 'text/html', data: html_of(like, true), file: null });
}
/** Where something may be dropped the data has an order of its own, and the effect is the first of the usual ones that is allowed. A tool leaves out files that come from the page. */
function transfer_for_target(drag, mode, ends) {
	const all = [],
		from = drag.transfer.$items,
		first = ['text/plain', 'text/uri-list', 'text/html'];
	for (let i = 0; i < 3; i++) {
		const at = string_at(from, first[i]);
		if (at >= 0) $push(all, from[at]);
	}
	for (let i = 0; i < from.length; i++)
		if ((from[i].file === null || !page.tool_drags) && !has(all, from[i])) $push(all, from[i]);
	const d = new_transfer(all, mode, true),
		allowed = drag.transfer.$allowed;
	d.$allowed = allowed === 'uninitialized' && !ends ? 'all' : allowed;
	d.$effect =
		allowed === 'none' || allowed === 'link'
			? allowed
			: allowed === 'move' || allowed === 'copyMove' || allowed === 'linkMove'
				? 'move'
				: 'copy';
	return d;
}
const allows_effect = (allowed, effect) =>
	effect !== 'none' &&
	(allowed === 'uninitialized' || allowed === 'all' || allowed === effect || $indexOf(ascii_lower(allowed), effect, 0) >= 0);
/** What has the source hears of the drag as long as it is in the page. */
function tell_source(drag, type, cancelable) {
	if (is_connected(drag.source)) drag_event(drag.source, type, drag.transfer, cancelable);
}
function send_to_target(drag, target, type, mode, cancelable, related = null, ends = false) {
	const d = transfer_for_target(drag, mode, ends);
	if (type === 'drop') d.$effect = drag.effect;
	else if (type === 'dragleave') d.$effect = 'none';
	const free = drag_event(target, type, d, cancelable, related);
	d.$mode = 'none';
	return { __proto__: null, taken: !free, effect: d.$effect };
}
function drag_over(at) {
	const drag = page.drag;
	tell_source(drag, 'drag', true);
	if (drag.over !== at) {
		const from = drag.over !== null && is_connected(drag.over) ? drag.over : null;
		drag.over = at;
		send_to_target(drag, at, 'dragenter', 'names', true, from);
		if (from !== null) send_to_target(drag, from, 'dragleave', 'names', false, at);
		// What is there now depends on where it was.
		if (!page.tool_drags && !is_connected(at)) $refuse('layout');
		if (drag.over === null || !is_connected(at)) return;
		// To go from one place to the next only enters it. It can be dropped there after another move.
		if (from !== null && !page.tool_drags) {
			drag.effect = 'none';
			return;
		}
	}
	const answer = send_to_target(drag, at, 'dragover', 'names', true),
		taken = answer.taken || takes_text(at);
	drag.effect = taken && allows_effect(drag.transfer.$allowed, answer.effect) ? answer.effect : 'none';
}
const takes_text = (e) => is_text_field(e) || is_editing(e);
/** The first move after the start enters what is there, and is over it once more. */
function drag_to(at) {
	const drag = page.drag;
	if (page.tool_drags && !drag.entered) {
		drag.entered = true;
		drag_over(at);
	}
	drag_over(at);
}
function end_drag(at) {
	const drag = page.drag,
		by_tool = page.tool_drags;
	if (by_tool) drag_to(at);
	const to = drag.over;
	if (drag.effect === 'none') {
		page.hand.buttons = 0;
		tell_source(drag, 'drag', true);
		if (to !== null && is_connected(to)) send_to_target(drag, to, 'dragleave', 'names', false, null, !by_tool);
	} else {
		const taken = send_to_target(drag, to, 'drop', 'read', true, null, !by_tool).taken;
		if (!taken && takes_text(to)) $refuse('layout');
	}
	page.drag = null;
	page.hand.buttons = 0;
	drag.transfer.$effect = drag.effect;
	tell_source(drag, 'dragend', false);
	drag.transfer.$mode = 'none';
	if (!by_tool) {
		// The page never hears that the button came up. What the mouse is on now, it hears with the next move.
		page.hand.under = to !== null && is_connected(to) ? to : page.hand.over;
		page.hand.by.button = -1;
		return;
	}
	// The mouse comes back to the page.
	pointer_over(page.hand.by, at, send_pointer_crossing);
	page.hand.by.button = -1;
	mouse_over(at);
	mouse_event(at, 'pointerup', true, { __proto__: null, button: 0 });
	mouse_event(at, 'mouseup', false, { __proto__: null, button: 0, detail: 0 });
}
