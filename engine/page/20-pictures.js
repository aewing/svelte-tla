// Pictures: which file an `img` shows, when it is there, and how large it is.
//
// The file is an input, as `page.answers` says. Its size is read from its first bytes. If nobody says what is at an address, or
// if the choice takes a layout, nothing is refused until a page looks or waits.

const picture_types = set_of(
	'image/png image/apng image/gif image/jpeg image/jpg image/webp image/avif image/bmp image/x-icon image/vnd.microsoft.icon image/svg+xml'
);
const an_image = (x) => only(x, 'img');
/** What an element shows: `state` is none, loading, there, broken or unknown. With unknown, `why` is what a refusal names. */
const new_picture = (state, url, why) => ({ __proto__: null, state, url, why, size: undefined, density: 1 });
const can_show = (e) => {
	e.$picture = new_picture('none', '', '');
	e.$next_picture = null;
	e.$turn = 0;
	e.$asked = false;
};
make_steps.img = can_show;
/** A button that is a picture loads it when it gets an address and when it comes into the page with a box. */
function button_picture(e) {
	if (input_type(e) !== 'image') return;
	if (e.$picture === undefined) can_show(e);
	if (get_attribute(e, 'src') !== null) update_picture(e);
}
page.pictures = { __proto__: null };
page.asked_pictures = { __proto__: null };
page.loads = 0;
page.when_loaded = undefined;
const in_picture = (e) => is_html(e.$parent, 'picture');
const has_sources = (e) => {
	if (in_picture(e)) for (let x = e.$before; x !== null; x = x.$before) if (is_html(x, 'source')) return true;
	return false;
};
const has_picture = (e) => !!get_attribute(e, 'src') || !!get_attribute(e, 'srcset') || has_sources(e);

/** The parts of a `srcset`: [address, density or undefined, width or undefined]. A part that makes no sense is left out. */
function read_srcset(s) {
	const out = [],
		end = s.length,
		blank = (i) => is_space($charCode(s, i));
	let i = 0;
	while (i < end) {
		while (i < end && (blank(i) || $charCode(s, i) === 44)) i++;
		if (i >= end) break;
		let from = i;
		while (i < end && !blank(i)) i++;
		let to = i;
		const words_after = [];
		if ($charCode(s, to - 1) === 44) while (to > from && $charCode(s, to - 1) === 44) to--;
		else {
			let word = '',
				depth = 0;
			for (; i < end; i++) {
				const c = $charCode(s, i);
				if (depth === 0 && c === 44) break;
				if (depth === 0 && is_space(c)) {
					if (word !== '') $push(words_after, word);
					word = '';
					continue;
				}
				if (c === 40) depth = 1;
				else if (c === 41) depth = 0;
				word += $sub(s, i, i + 1);
			}
			if (word !== '') $push(words_after, word);
			i++;
		}
		const part = [$sub(s, from, to), undefined, undefined];
		let height,
			fits = true;
		for (let j = 0; j < words_after.length; j++) {
			const w = words_after[j],
				kind = $sub(w, w.length - 1, w.length),
				n = $sub(w, 0, w.length - 1);
			if (kind === 'w' && all_digits(n) && $toNumber(n) > 0 && part[1] === undefined && part[2] === undefined)
				part[2] = $toNumber(n);
			else if (kind === 'h' && all_digits(n) && $toNumber(n) > 0 && part[1] === undefined && height === undefined)
				height = $toNumber(n);
			else if (
				kind === 'x' &&
				is_float(n) &&
				$toNumber(n) >= 0 &&
				part[1] === undefined &&
				part[2] === undefined &&
				height === undefined
			)
				part[1] = $toNumber(n);
			else fits = false;
		}
		if (fits && (height === undefined || part[2] !== undefined)) $push(out, part);
	}
	return out;
}
const all_digits = (s) => s !== '' && only_digits(s);
const is_float = (s) => {
	const c = $charCode(s, 0);
	return (
		s !== '' &&
		c !== 43 &&
		!is_space(c) &&
		!is_space($charCode(s, s.length - 1)) &&
		$charCode(s, s.length - 1) !== 46 &&
		$toNumber(s) === $toNumber(s) &&
		$indexOf(ascii_lower(s), 'n', 0) < 0 &&
		$indexOf(ascii_lower(s), 'x', 0) < 0
	);
};
/** Which file an element shows: { url, density, width }, null for none, or the name of what the choice takes. */
function choose_picture(e) {
	const from = (parts, plain) => {
		let sized = false;
		const all = [];
		for (let i = 0; i < parts.length; i++) if (parts[i][2] !== undefined) sized = true;
		for (let i = 0; i < parts.length; i++) $push(all, parts[i]);
		if (!sized && plain) {
			let one = false;
			for (let i = 0; i < all.length; i++) if ((all[i][1] ?? 1) === 1) one = true;
			if (!one) $push(all, [plain, undefined, undefined]);
		}
		if (all.length === 0) return null;
		if (all.length === 1) return { __proto__: null, url: all[0][0], density: all[0][1] ?? 1, sized };
		const ratio = page.media === undefined ? undefined : media_value('resolution');
		for (let i = 1; i < all.length; i++) if (sized || ratio === undefined) return 'layout';
		let best = all[0];
		for (let i = 1; i < all.length; i++) {
			const d = all[i][1] ?? 1,
				b = best[1] ?? 1;
			if ((b < ratio && d > b) || (d >= ratio && d < b)) best = all[i];
		}
		return { __proto__: null, url: best[0], density: best[1] ?? 1, sized: best[2] !== undefined };
	};
	if (in_picture(e))
		for (let x = e.$parent.$first; x !== null && x !== e; x = x.$after) {
			if (!is_html(x, 'source') || !has_attribute(x, 'srcset')) continue;
			const parts = read_srcset(get_attribute(x, 'srcset'));
			if (parts.length === 0) continue;
			const type = ascii_lower(strip(split(get_attribute(x, 'type') ?? '', ';')[0]));
			if (type !== '' && picture_types[type] !== true) continue;
			const query = strip(get_attribute(x, 'media') ?? '');
			if (query !== '' && query !== 'all') {
				if (page.media === undefined) return 'layout';
				if (!media_holds(query)) continue;
			}
			return from(parts, undefined);
		}
	return from(read_srcset(get_attribute(e, 'srcset') ?? ''), get_attribute(e, 'src') ?? '');
}

const picture_key = (e, url) => `${cors_state(get_attribute(e, 'crossorigin'))} ${url}`;
const picture_task = (e, f) => {
	start_timer(f, 0, [], false).picture = true;
};
/** What the standard calls updating the image data. */
function update_picture(e) {
	const turn = (e.$turn = $next(e.$turn, 1));
	if (page.never_loads === true || e.$document !== page.document) return;
	const src = get_attribute(e, 'src');
	if (src && !has_attribute(e, 'srcset') && !has_sources(e)) {
		const u = parse_url(src, parse_url(base_url(e.$document)), e.$document.$encoding),
			known = u === null ? undefined : page.pictures[picture_key(e, url_text(u))];
		if (known !== undefined) {
			e.$next_picture = null;
			e.$picture = known;
			e.$asked = false;
			picture_task(e, () => {
				if (e.$turn === turn) fire(e, 'load');
			});
			return;
		}
		// A file that is on its way is asked for at once too.
		if (u !== null && page.asked_pictures[picture_key(e, url_text(u))] === true) {
			e.$asked = false;
			ask_picture(e, turn);
			return;
		}
	}
	if (src === null && !has_attribute(e, 'srcset') && !has_sources(e)) {
		e.$next_picture = null;
		e.$picture = new_picture('none', '', '');
		e.$asked = false;
		return;
	}
	e.$asked = true;
	$job(() => {
		if (e.$turn === turn) {
			e.$asked = false;
			ask_picture(e, turn);
		}
	});
}
function ask_picture(e, turn) {
	const chosen = choose_picture(e),
		src = get_attribute(e, 'src');
	if (chosen === null) {
		e.$next_picture = null;
		e.$picture = new_picture('none', '', '');
		if (src !== null || get_attribute(e, 'srcset') || has_sources(e))
			picture_task(e, () => {
				if (e.$turn === turn) fire(e, 'error');
			});
		return;
	}
	const unknown = (url, why) => {
		e.$next_picture = null;
		e.$picture = new_picture('unknown', url, why);
		$push(page.waiting_files, e);
	};
	if (typeof chosen === 'string') {
		unknown(undefined, chosen);
		return;
	}
	const u = parse_url(chosen.url, parse_url(base_url(e.$document)), e.$document.$encoding);
	if (u === null) {
		e.$next_picture = null;
		e.$picture = new_picture('broken', chosen.url, '');
		picture_task(e, () => {
			if (e.$turn === turn) fire(e, 'error');
		});
		return;
	}
	const url = url_text(u),
		now = e.$picture;
	if (e.$next_picture !== null && e.$next_picture.url === url) return;
	if (now.url === url && now.state === 'loading') {
		e.$next_picture = null;
		return;
	}
	const next = new_picture('loading', url, '');
	next.density = chosen.density;
	if (now.state === 'there') e.$next_picture = next;
	else {
		e.$next_picture = null;
		e.$picture = next;
	}
	// Whether a picture that may wait does so depends on where it is.
	if (ascii_lower(get_attribute(e, 'loading') ?? '') === 'lazy') {
		unknown(url, 'layout');
		return;
	}
	const mine = () => e.$picture === next || e.$next_picture === next;
	page.loads++;
	page.asked_pictures[picture_key(e, url)] = true;
	picture_task(e, () => {
		delete page.asked_pictures[picture_key(e, url)];
		if (mine()) {
			const known = page.pictures[picture_key(e, url)],
				got = known === undefined ? picture_at(u) : (known.size ?? 'layout');
			if (typeof got === 'string') unknown(url, got);
			else {
				e.$next_picture = null;
				e.$picture = next;
				if (got === null) next.state = 'broken';
				else {
					next.state = 'there';
					next.size = chosen.sized || (got.length < 3 && got[0] === undefined) ? undefined : got;
					if (chosen.density === 1 && !chosen.sized) page.pictures[picture_key(e, url)] = next;
				}
				fire(e, got === null ? 'error' : 'load');
			}
		}
		if (--page.loads === 0) {
			const f = page.when_loaded;
			page.when_loaded = undefined;
			if (f !== undefined) start_timer(f, 0, [], false);
		}
	});
}
/** What is at an address: [width, height], null if it is no picture, or the name of what is missing. A size can be undefined. */
function picture_at(u) {
	let bytes;
	if (u.scheme === 'http' || u.scheme === 'https') {
		const a = page.answers?.(u, 'GET') ?? null;
		if (a === null) return page.missing?.(u) === true ? null : 'network';
		note_file(u, 'img');
		if (ascii_lower(strip(split(a.type, ';')[0])) === 'image/svg+xml') return size_of_drawing(body_text(a));
		if (a.bytes === undefined) return null;
		bytes = a.bytes;
	} else {
		const a = ask_address(u, 'GET');
		if (a === undefined) return null;
		if (ascii_lower(strip(split(a.type, ';')[0])) === 'image/svg+xml') return size_of_drawing(body_text(a));
		bytes = a.bytes;
	}
	return size_in_file(bytes);
}
/** What an SVG drawing says of its size: [width, height, their ratio]. Each can be undefined, but not all of them where one is needed. */
function size_of_drawing(s) {
	const e = root_element(parse_xml_document(s, 'image/svg+xml'));
	if (e === null || e.$ns !== SVG || e.$local !== 'svg') return null;
	const side = (name) => {
			const v = get_attribute(e, name);
			if (v === null) return undefined;
			const l = read_length(v);
			if (l === undefined || svg_units[l.unit] === '%') return undefined;
			const unit = svg_units[l.unit] === 'em' ? 16 : svg_unit_size[l.unit];
			return unit === 0 ? $refuse('layout') : $max(l.n * unit, 0);
		},
		width = side('width'),
		height = side('height'),
		box = [],
		parts = split(get_attribute(e, 'viewBox') ?? '', ',');
	for (let i = 0; i < parts.length; i++) {
		const more = words(parts[i]);
		for (let j = 0; j < more.length; j++) $push(box, more[j]);
	}
	let ratio;
	if (width !== undefined && height !== undefined) ratio = height > 0 && width > 0 ? width / height : undefined;
	else if (box.length === 4 && strip(get_attribute(e, 'preserveAspectRatio') ?? '') !== 'none') {
		const w = $toNumber(box[2]),
			h = $toNumber(box[3]);
		if (w > 0 && h > 0) ratio = w / h;
	}
	return [width, height, ratio];
}
const ratio_of = (size) => (size.length > 2 ? size[2] : size[0] > 0 && size[1] > 0 ? size[0] / size[1] : undefined);
/** The size of a picture where nothing else decides: what its file leaves open comes from a box of 300 by 150. */
function size_on_its_own(size) {
	let w = size[0],
		h = size[1];
	const r = ratio_of(size);
	if (w === undefined && h === undefined) {
		if (r === undefined) return [300, 150];
		return r >= 2 ? [300, 300 / r] : [150 * r, 150];
	}
	w ??= r === undefined ? 300 : h * r;
	h ??= r === undefined ? 150 : w / r;
	return [w, h];
}
/** The size of a picture as its first bytes give it. Whether the rest is whole is not looked at. */
function size_in_file(b) {
	const at = (from, ...values) => {
		for (let i = 0; i < values.length; i++) if (b[from + i] !== values[i]) return false;
		return true;
	};
	const big = (i, n) => {
			let x = 0;
			for (let j = 0; j < n; j++) x = x * 256 + b[i + j];
			return x;
		},
		small = (i, n) => {
			let x = 0;
			for (let j = n - 1; j >= 0; j--) x = x * 256 + b[i + j];
			return x;
		};
	if (at(0, 137, 80, 78, 71, 13, 10, 26, 10)) return at(12, 73, 72, 68, 82) && b.length >= 33 ? [big(16, 4), big(20, 4)] : null;
	if (at(0, 71, 73, 70, 56)) return b.length > 13 ? [small(6, 2), small(8, 2)] : null;
	if (at(0, 66, 77))
		return b.length > 26 ? [small(18, 4), small(22, 4) > 2147483647 ? 4294967296 - small(22, 4) : small(22, 4)] : null;
	if (at(0, 255, 216)) {
		for (let i = 2; i + 9 < b.length;) {
			if (b[i] !== 255) {
				i++;
				continue;
			}
			const mark = b[i + 1];
			if (mark === 255 || mark === 0 || mark === 1 || (mark >= 208 && mark <= 217)) {
				i += mark === 255 ? 1 : 2;
				continue;
			}
			// A turned picture swaps its sides, and that is written elsewhere.
			if (mark === 225 && at(i + 4, 69, 120, 105, 102)) return [undefined, undefined];
			if (mark >= 192 && mark <= 207 && mark !== 196 && mark !== 200 && mark !== 204) return [big(i + 7, 2), big(i + 5, 2)];
			i += 2 + big(i + 2, 2);
		}
		return null;
	}
	if (at(0, 82, 73, 70, 70) && at(8, 87, 69, 66, 80))
		return at(12, 86, 80, 56, 32)
			? [small(26, 2) & 16383, small(28, 2) & 16383]
			: at(12, 86, 80, 56, 76)
				? [(small(21, 2) & 16383) + 1, ((small(22, 3) >> 6) & 16383) + 1]
				: at(12, 86, 80, 56, 88)
					? [small(24, 3) + 1, small(27, 3) + 1]
					: null;
	if (at(0, 0, 0, 1, 0) || at(4, 102, 116, 121, 112)) return [undefined, undefined];
	return null;
}

/** What a film says when some of it is there, or when it fails. */
const arrivals = [
	'loadedmetadata',
	'loadeddata',
	'canplay',
	'canplaythrough',
	'durationchange',
	'progress',
	'suspend',
	'playing',
	'timeupdate',
	'ended',
	'error',
	'resize',
	'seeked'
];
/** Whoever waits for a picture, a film or a track that nobody told anything about cannot go on. Called before time passes. */
function ask_waiting() {
	const all = page.waiting_files,
		left = [];
	for (let i = 0; i < all.length; i++) {
		const e = all[i];
		if (is_html(e, 'track')) {
			if ((listens(e, 'load') || listens(e, 'error')) && track_waits(track_for(e).$track)) $refuse('network');
			$push(left, e);
			continue;
		}
		if (is_media(e)) {
			if (e.$network !== 2 || e.$ready > 0) continue;
			for (let j = 0; j < arrivals.length; j++) if (listens(e, arrivals[j])) $refuse('media');
			for (let c = e.$first; c !== null; c = c.$after) if (is_html(c, 'source') && listens(c, 'error')) $refuse('media');
			$push(left, e);
			continue;
		}
		if (e.$picture.state !== 'unknown') continue;
		if (listens(e, 'load') || listens(e, 'error')) $refuse(e.$picture.why);
		$push(left, e);
	}
	page.waiting_files = left;
}
before_time_passes = ask_waiting;
const listens = (e, type) => {
	const all = e.$listeners;
	if (all === null) return false;
	for (let i = 0; i < all.length; i++) if (all[i].type === type) return true;
	return false;
};
/** The picture of an element for somebody who asks about it. */
const told_picture = (e) => {
	if (e.$picture === undefined) can_show(e);
	const p = e.$picture;
	if (p.state === 'unknown' && page.media_input === undefined) $refuse(p.why);
	return p;
};
/** In a search nobody says what is at an address. A picture there is taken as loaded, and the result says so. */
function is_taken_as_loaded(e) {
	if (e.$picture === undefined) can_show(e);
	return e.$picture.state === 'unknown' && e.$picture.why === 'network' && page.load === undefined && page.old === undefined;
}
function natural_size(e, side) {
	if (page.media_input !== undefined && has_picture(e))
		return media_input(side === 'width' ? 'naturalWidth' : 'naturalHeight', e);
	const p = told_picture(e);
	if (p.state !== 'there') return 0;
	if (p.size === undefined) $refuse('layout');
	return $trunc(size_on_its_own(p.size)[side === 'width' ? 0 : 1] / (p.density || 1) + 0.5);
}

const referrer_policies = set_of(
	'no-referrer no-referrer-when-downgrade same-origin origin strict-origin origin-when-cross-origin strict-origin-when-cross-origin unsafe-url'
);
const cors_state = (v) => (v === null ? 'none' : ascii_lower(v) === 'use-credentials' ? 'use-credentials' : 'anonymous'),
	referrer_state = (v) => {
		v = ascii_lower(v ?? '');
		return referrer_policies[v] === true ? v : '';
	};
attribute_steps.img = (e, local, old, value) => {
	if (
		local === 'src' ||
		local === 'srcset' ||
		local === 'sizes' ||
		(local === 'crossorigin' && cors_state(old) !== cors_state(value)) ||
		(local === 'referrerpolicy' && referrer_state(old) !== referrer_state(value))
	)
		update_picture(e);
};
copy_steps.img = (from, to) => {
	if (has_picture(to) || has_attribute(to, 'src') || has_attribute(to, 'srcset')) update_picture(to);
};
insert_steps.img = (e, connected, parent) => {
	if (e.$parent === parent && is_html(parent, 'picture')) update_picture(e);
};
remove_steps.img = (e, connected, parent, itself) => {
	if (itself && is_html(parent, 'picture')) update_picture(e);
};
move_steps.img = (e, from, itself) => {
	if (itself && (is_html(from, 'picture') || in_picture(e))) update_picture(e);
};
move_steps.source = (e, from, itself, after) => {
	if (itself) {
		film_source(e);
		source_changed(from, after);
		source_changed(e.$parent, e.$after);
	}
};
adopt_steps.img = (e) => {
	if (has_picture(e) || has_attribute(e, 'src')) update_picture(e);
};
/** A source changed, came or went: what comes after it may show something else. */
const source_changed = (parent, from) => {
	if (!is_html(parent, 'picture')) return;
	for (let x = from; x !== null; x = x.$after) if (is_html(x, 'img')) update_picture(x);
};
const film_source = insert_steps.source;
insert_steps.source = (e, connected, parent) => {
	film_source(e);
	if (e.$parent === parent) source_changed(parent, e.$after);
};
remove_steps.source = (e, connected, parent, itself, after) => {
	if (itself) source_changed(parent, after);
};
attribute_steps.source = (e, local) => {
	if (e.$parent !== null && (local === 'srcset' || local === 'sizes' || local === 'media' || local === 'type'))
		source_changed(e.$parent, e.$after);
};

const HTMLImageElement = html_interface(
	'HTMLImageElement',
	'img',
	'alt src:u srcset sizes crossOrigin:xcors useMap isMap:b referrerPolicy:xreferrer decoding:xdecoding loading:xloading fetchPriority:xpriority name lowsrc:u align hspace:n vspace:n longDesc:u border',
	{
		get width() {
			return picture_size(an_image(this), 'width');
		},
		set width(x) {
			put_attribute(an_image(this), 'width', `${picture_length(x)}`);
		},
		get height() {
			return picture_size(an_image(this), 'height');
		},
		set height(x) {
			put_attribute(an_image(this), 'height', `${picture_length(x)}`);
		},
		get naturalWidth() {
			return natural_size(an_image(this), 'width');
		},
		get naturalHeight() {
			return natural_size(an_image(this), 'height');
		},
		get complete() {
			const e = an_image(this);
			if (!has_attribute(e, 'srcset') && !has_sources(e) && !get_attribute(e, 'src')) return true;
			if (page.media_input !== undefined) return media_input('complete', e);
			const p = told_picture(e);
			// Whether it has come by now nobody says in a search.
			if ((e.$asked || p.state === 'loading') && page.load === undefined && page.old === undefined) $refuse('network');
			return !e.$asked && e.$next_picture === null && p.state !== 'loading';
		},
		get currentSrc() {
			const e = an_image(this),
				p = e.$picture;
			if (page.media_input !== undefined && has_attribute(e, 'srcset')) return media_input('currentSrc', e);
			return p.url ?? $refuse(p.why);
		},
		get x() {
			return layout_box(an_image(this)).x;
		},
		get y() {
			return layout_box(an_image(this)).y;
		},
		decode() {
			const e = an_image(this),
				fails = () => dom_exception('EncodingError', 'The source image cannot be decoded.');
			if (page.media_input !== undefined && has_picture(e)) return media_input('decode', e);
			const p = new_promise();
			let url;
			// A picture that is broken when it is asked for fails at once. Everything else ends in a task of its own.
			const look = () => {
				const now = e.$next_picture ?? told_picture(e),
					first = url === undefined;
				url ??= now.url;
				if (e.$document !== page.document || now.url !== url || now.state === 'broken' || now.state === 'none') p.reject(fails());
				else if (now.state === 'loading' || e.$asked) start_timer(look, 0, [], false);
				else if (first) start_timer(() => p.resolve(undefined), 0, [], false);
				else p.resolve(undefined);
			};
			$job(look);
			return p.promise;
		}
	}
);
$members(interfaces.SVGImageElement.prototype, {
	decode() {
		const e = this,
			p = new_promise(),
			fails = () => p.reject(dom_exception('EncodingError', 'The source image cannot be decoded.'));
		if (!is_element(e) || e.$ns !== SVG || e.$local !== 'image') illegal();
		const address = () => get_attribute(e, 'href') ?? xlink_href(e),
			asked = address();
		start_timer(
			() => {
				const u = asked === '' || address() !== asked ? null : parse_url($wellFormed(asked), parse_url(base_url(e.$document)));
				if (u === null) {
					fails();
					return;
				}
				const got = picture_at(u);
				if (typeof got === 'string') $refuse(got);
				if (got === null) fails();
				else p.resolve(undefined);
			},
			0,
			[],
			false
		);
		return p.promise;
	}
});
const picture_length = (x) => {
	x = ulong(x);
	return x > 2147483647 ? 0 : x;
};
/** How large a picture in the page is, as far as its own style, its attributes and its file say it all. */
function size_in_page(e) {
	const parent = flat_parent(e),
		said = (name) => cascaded(e, name, undefined) ?? browser_style(e, name),
		value = (name) =>
			layout_names[name] === true && said(name) === undefined ? 'auto' : (computed(e, name) ?? $refuse('layout')),
		around = parent === null ? '' : computed(parent, 'display'),
		plain = (name, usual) => {
			if (said(name) !== undefined && value(name) !== usual) $refuse('layout');
		};
	if (around !== 'block' && around !== 'inline' && around !== 'inline-block' && around !== 'flow-root' && around !== 'list-item')
		$refuse('layout');
	if (said('inline-size') !== undefined || said('block-size') !== undefined) $refuse('layout');
	plain('min-width', 'auto');
	plain('min-height', 'auto');
	plain('max-width', 'none');
	plain('max-height', 'none');
	plain('aspect-ratio', 'auto');
	plain('zoom', '1');
	if (value('box-sizing') !== 'content-box')
		for (let i = 0; i < 4; i++) {
			const side = box_sides[i];
			plain(`padding-${side}`, '0px');
			plain(`border-${side}-width`, '0px');
		}
	const given = (name) => {
		const v = value(name),
			d = v === 'auto' ? undefined : dimension(v);
		if (v !== 'auto' && (d === undefined || d.unit !== 'px')) $refuse('layout');
		return d?.n;
	};
	let w = given('width'),
		h = given('height');
	if (w === undefined || h === undefined) {
		const p = told_picture(e);
		if (p.state !== 'there' || p.size === undefined || (p.density ?? 1) !== 1) $refuse('layout');
		const ratio = ratio_of(p.size),
			own = size_on_its_own(p.size);
		// A drawing that has nothing but a ratio fills what is around it.
		if (w === undefined && h === undefined && p.size[0] === undefined && p.size[1] === undefined && ratio !== undefined)
			$refuse('layout');
		if (w === undefined && h === undefined) {
			w = own[0];
			h = own[1];
		} else if (w === undefined) w = ratio === undefined ? own[0] : h * ratio;
		else h = ratio === undefined ? own[1] : w / ratio;
	}
	// How a part of a pixel is rounded depends on the place.
	if ($trunc(w) !== w || $trunc(h) !== h) {
		if (is_html(e, 'img')) $refuse('layout');
		return [$trunc(w), $trunc(h)];
	}
	return [w, h];
}
const box_sides = ['top', 'right', 'bottom', 'left'];
function picture_size(e, side) {
	if (page.layout !== undefined) return layout_of(e, side);
	if (is_connected(e) && has_box(e)) return size_in_page(e)[side === 'width' ? 0 : 1];
	const v = get_attribute(e, side),
		n = v === null ? undefined : parse_integer(v);
	return n !== undefined && n >= 0 ? n : natural_size(e, side);
}
const Image = named_constructor('Image', HTMLImageElement, 0, function (width, height) {
	const e = plain_element(page.document, HTML, null, 'img', proto_for(this, HTMLImageElement));
	if (width !== undefined) set_attribute(e, 'width', `${ulong(width)}`);
	if (height !== undefined) set_attribute(e, 'height', `${ulong(height)}`);
	return e;
});
