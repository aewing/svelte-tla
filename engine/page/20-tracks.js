// Captions: cues, what a WebVTT file says, and the tracks that read one.

const cue_of = (x) => ($isObject(x) && x.$cue !== undefined ? x.$cue : illegal());
const finite_time = (x, where) => {
	x = $toNumber(x);
	return x !== x || x === Infinity || x === -Infinity
		? type_failure(`Failed to ${where}: The provided double value is non-finite.`)
		: x;
};
const end_time = (x, where) => {
	x = $toNumber(x);
	return x !== x
		? type_failure(`Failed to ${where}: The endTime is not a number.`)
		: x === -Infinity
			? type_failure(`Failed to ${where}: The endTime is infinite.`)
			: x;
};
/** The start or the end of a cue changes, and with it its place. */
function set_cue_time(x, name, value) {
	const c = cue_of(x);
	if (c[name] === value) return;
	c[name] = value;
	if (c.track === null) return;
	const all = c.track.$track.list;
	take_out(all, place_of(all, x));
	place_cue(all, x);
}
/** Cues go by when they start, then the longer first, and then as they came. */
function place_cue(all, x) {
	const c = x.$cue;
	let i = all.length;
	while (i > 0) {
		const o = all[i - 1].$cue;
		if (o.start < c.start || (o.start === c.start && o.end >= c.end)) break;
		i--;
	}
	put_in(all, i, x);
}
const TextTrackCue = new_interface('TextTrackCue', EventTarget, null, {
	get track() {
		return cue_of(this).track;
	},
	get id() {
		return cue_of(this).id;
	},
	set id(x) {
		cue_of(this).id = text(x);
	},
	get startTime() {
		return cue_of(this).start;
	},
	set startTime(x) {
		cue_of(this);
		set_cue_time(this, 'start', finite_time(x, "set the 'startTime' property on 'TextTrackCue'"));
	},
	get endTime() {
		return cue_of(this).end;
	},
	set endTime(x) {
		cue_of(this);
		set_cue_time(this, 'end', end_time(x, "set the 'endTime' property on 'TextTrackCue'"));
	},
	get pauseOnExit() {
		return cue_of(this).pauses;
	},
	set pauseOnExit(x) {
		cue_of(this).pauses = !!x;
	}
});
add_handlers(TextTrackCue.prototype, 'enter exit');
const auto_or_number = (x, where) =>
	typeof x === 'number'
		? finite_time(x, where)
		: text(x) === 'auto'
			? 'auto'
			: type_failure(`Failed to ${where}: The provided value '${text(x)}' is not a valid enum value of type AutoKeyword.`);
const share = (x, where) =>
	x < 0 || x > 100
		? dom_error('IndexSizeError', `Failed to ${where}: The value provided (${x}) is outside the range [0, 100].`)
		: x;
const new_cue = (t, start, end, s, id) => {
	t.$cue = {
		__proto__: null,
		track: null,
		id,
		start,
		end,
		pauses: false,
		vertical: '',
		snaps: true,
		line: 'auto',
		position: 'auto',
		size: 100,
		align: 'center',
		text: s
	};
	return t;
};
const vertical_words = set_of('rl lr'),
	align_words = set_of('start center end left right');
vertical_words[''] = true;
const VTTCue = new_interface(
	'VTTCue',
	TextTrackCue,
	function (startTime, endTime, s) {
		startTime = finite_time(startTime, "construct 'VTTCue'");
		endTime = end_time(endTime, "construct 'VTTCue'");
		return new_cue(new_target(proto_for(this, VTTCue)), startTime, endTime, text(s), '');
	},
	{
		get vertical() {
			return cue_of(this).vertical;
		},
		set vertical(x) {
			const c = cue_of(this);
			x = text(x);
			if (vertical_words[x] === true) c.vertical = x;
		},
		get snapToLines() {
			return cue_of(this).snaps;
		},
		set snapToLines(x) {
			cue_of(this).snaps = !!x;
		},
		get line() {
			return cue_of(this).line;
		},
		set line(x) {
			cue_of(this).line = auto_or_number(x, "set the 'line' property on 'VTTCue'");
		},
		get position() {
			return cue_of(this).position;
		},
		set position(x) {
			const c = cue_of(this),
				where = "set the 'position' property on 'VTTCue'";
			x = auto_or_number(x, where);
			c.position = x === 'auto' ? x : share(x, where);
		},
		get size() {
			return cue_of(this).size;
		},
		set size(x) {
			const c = cue_of(this),
				where = "set the 'size' property on 'VTTCue'";
			c.size = share(finite_time(x, where), where);
		},
		get align() {
			return cue_of(this).align;
		},
		set align(x) {
			const c = cue_of(this);
			x = text(x);
			if (align_words[x] === true) c.align = x;
		},
		get text() {
			return cue_of(this).text;
		},
		set text(x) {
			cue_of(this).text = text(x);
		},
		getCueAsHTML() {
			return cue_nodes(cue_of(this).text);
		}
	},
	3
);

// The text of a cue

const cue_tags = { __proto__: null, c: 'span', i: 'i', b: 'b', u: 'u', ruby: 'ruby', rt: 'rt', v: 'span', lang: 'span' };
const is_cue_space = (c) => c === 32 || c === 9 || c === 12;
/** The text from `at` up to one of two characters, with what stands for characters read. */
function cue_words(s, at, stop) {
	const r = { __proto__: null, input: s, end: s.length, closed: true };
	let out = '';
	while (at < s.length && $charCode(s, at) !== stop) {
		if ($charCode(s, at) === 38) {
			const x = reference(r, at, false);
			out += x.text;
			at = x.at;
		} else out += $sub(s, at, ++at);
	}
	return { __proto__: null, text: out, at };
}
/** What stands between `<` and `>`: { name, classes, note, closes, at }. */
function cue_tag(s, at) {
	const closes = $charCode(s, at) === 47;
	if (closes) at++;
	const from_end = at;
	if (closes) {
		while (at < s.length && $charCode(s, at) !== 62) at++;
		return { __proto__: null, name: $sub(s, from_end, at), classes: '', note: '', closes, at: at + 1 };
	}
	const from = at,
		ends = (c) => c === 46 || c === 62 || c === 10 || is_cue_space(c);
	while (at < s.length && !ends($charCode(s, at))) at++;
	const name = $sub(s, from, at);
	let classes = '',
		note = '';
	while (at < s.length && $charCode(s, at) === 46) {
		const start = ++at;
		while (at < s.length && !ends($charCode(s, at))) at++;
		if (classes !== '') classes += ' ';
		classes += $sub(s, start, at);
	}
	if (at < s.length && $charCode(s, at) !== 62) {
		const a = cue_words(s, at + 1, 62);
		note = a.text;
		at = a.at;
	}
	return { __proto__: null, name, classes, note, closes, at: at + 1 };
}
function put_time(on, time) {
	const n = new_data(ProcessingInstruction, 7, page.document, time_written(time));
	n.$target_name = 'timestamp';
	insert(n, on, null);
}
function cue_nodes(s) {
	const d = page.document,
		top = new_fragment(d);
	if (s === '') insert(new_text(d, ''), top, null);
	let on = top;
	for (let at = 0; at < s.length;) {
		if ($charCode(s, at) !== 60) {
			const t = cue_words(s, at, 60);
			at = t.at;
			insert(new_text(d, t.text), on, null);
			continue;
		}
		const tag = cue_tag(s, at + 1);
		at = tag.at;
		if (!tag.closes && is_digit_code($charCode(tag.name, 0))) {
			// The dot of a time ends its name as that of a class does.
			const r = { __proto__: null, s: tag.classes === '' ? tag.name : `${tag.name}.${tag.classes}`, at: 0 },
				time = cue_time(r);
			if (time !== undefined) put_time(on, time);
			continue;
		}
		const made = cue_tags[tag.name];
		if (made === undefined) continue;
		const here = on === top ? '' : on.$cue_tag;
		if (tag.closes) {
			if (here === tag.name) on = on.$parent;
			else if (here === 'rt' && tag.name === 'ruby') on = on.$parent.$parent;
			continue;
		}
		if (tag.name === 'rt' && here !== 'ruby') continue;
		const e = plain_element(d, HTML, null, made);
		e.$cue_tag = tag.name;
		if (tag.name === 'v') set_attribute(e, 'title', tag.note);
		if (tag.name === 'lang') set_attribute(e, 'lang', tag.note);
		if (tag.classes !== '') set_attribute(e, 'class', tag.classes);
		insert(e, on, null);
		on = e;
	}
	return top;
}
/** Seconds as in '00:01:02.345'. */
function time_written(x) {
	const all = $math_floor(x * 1000 + 0.5),
		seconds = $math_floor(all / 1000);
	return `${padded($math_floor(seconds / 3600), 2)}:${padded($math_floor(seconds / 60) % 60, 2)}:${padded(seconds % 60, 2)}.${padded(all % 1000, 3)}`;
}

// Files

/** Reads a time at `r.at`, in seconds. */
function cue_time(r) {
	const digits = () => {
			const from = r.at;
			while (r.at < r.s.length && is_digit_code($charCode(r.s, r.at))) r.at++;
			return $sub(r.s, from, r.at);
		},
		goes = (c) => $charCode(r.s, r.at) === c && ++r.at > 0;
	const a = digits();
	if (a === '' || !goes(58)) return undefined;
	const b = digits();
	if (b.length !== 2) return undefined;
	let h = 0,
		m = +a,
		s = +b;
	if (a.length !== 2 || m > 59 || $charCode(r.s, r.at) === 58) {
		if (!goes(58)) return undefined;
		const c = digits();
		if (c.length !== 2) return undefined;
		h = m;
		m = s;
		s = +c;
	}
	if (!goes(46)) return undefined;
	const ms = digits();
	return ms.length !== 3 || m > 59 || s > 59 ? undefined : h * 3600 + m * 60 + s + +ms / 1000;
}
/** A line such as '00:01.000 --> 00:02.000 align:end', as a cue. */
function timed_cue(line, id) {
	const r = { __proto__: null, s: line, at: 0 },
		skip = () => {
			while (r.at < line.length && is_cue_space($charCode(line, r.at))) r.at++;
		};
	skip();
	const start = cue_time(r);
	skip();
	if (start === undefined || $sub(line, r.at, r.at + 3) !== '-->') return undefined;
	r.at += 3;
	skip();
	const end = cue_time(r);
	if (end === undefined) return undefined;
	const x = new_cue(new_target(VTTCue.prototype), start, end, '', id),
		all = split(joined(split($sub(line, r.at, line.length), '\t'), ' '), ' ');
	for (let i = 0; i < all.length; i++) {
		const at = $indexOf(all[i], ':', 0);
		if (at > 0 && at < all[i].length - 1) cue_setting(x.$cue, $sub(all[i], 0, at), $sub(all[i], at + 1, all[i].length));
	}
	return x;
}
/** A number as in a setting, such as '12.5%'. */
function setting_number(s, share_only) {
	const percent = ends_with(s, '%'),
		negative = starts_with(s, '-'),
		parts = split($sub(s, negative ? 1 : 0, s.length - (percent ? 1 : 0)), '.');
	if (parts.length > 2 || (share_only && !percent)) return undefined;
	for (let i = 0; i < parts.length; i++) {
		if (parts[i] === '') return undefined;
		for (let k = 0; k < parts[i].length; k++) if (!is_digit_code($charCode(parts[i], k))) return undefined;
	}
	const n = +$sub(s, 0, s.length - (percent ? 1 : 0));
	return percent && (negative || n > 100) ? undefined : { __proto__: null, n, percent };
}
const line_words = set_of('start center end'),
	spot_words = set_of('line-left center line-right');
function cue_setting(c, name, value) {
	if (name === 'vertical' && vertical_words[value] === true) c.vertical = value;
	if (name === 'align' && align_words[value] === true) c.align = value;
	const parts = split(value, ','),
		n = name === 'line' || name === 'position' || name === 'size' ? setting_number(parts[0], name !== 'line') : undefined;
	if (n === undefined) return;
	if (parts.length > (name === 'size' ? 1 : 2)) return;
	if (parts.length === 2 && (name === 'line' ? line_words : spot_words)[parts[1]] !== true) return;
	c[name] = n.n;
	if (name === 'line') c.snaps = !n.percent;
}
/** The cues of a file, or nothing if it is of another kind. */
function read_captions(s) {
	const lines = split(joined(split(joined(split(joined(split(s, '\0'), '\ufffd'), '\r\n'), '\n'), '\r'), '\n'), '\n');
	if (!starts_with(lines[0], 'WEBVTT')) return undefined;
	if (lines[0].length > 6 && $charCode(lines[0], 6) !== 32 && $charCode(lines[0], 6) !== 9) return undefined;
	const cues = [];
	// Where the reader is: 'name' before a cue, 'time' after its name, 'text' in it, 'bad' after times that make no sense, and
	// 'style' in style sheets, which nobody can see.
	let state = 'name',
		id = '',
		x;
	for (let i = 1; i < lines.length; i++) {
		const line = lines[i];
		if (line === '') {
			state = 'name';
			id = '';
		} else if ($indexOf(line, '-->', 0) >= 0) {
			x = timed_cue(line, state === 'time' ? id : '');
			if (x !== undefined) $push(cues, x);
			state = x !== undefined ? 'text' : state === 'time' || state === 'style' ? 'name' : 'bad';
		} else if (state === 'text') x.$cue.text += (lines[i - 1] === '' || $indexOf(lines[i - 1], '-->', 0) >= 0 ? '' : '\n') + line;
		else if ((state === 'time' || state === 'name') && strip(line) === 'STYLE' && starts_with(line, 'S')) state = 'style';
		else if (state === 'time') state = 'name';
		else if (state === 'name') {
			state = 'time';
			id = line;
		}
	}
	return cues;
}

// Tracks

const is_cue = (x) => $isObject(x) && x.$cue !== undefined;
const not_a_cue = (name, count) =>
	type_failure(
		`Failed to execute '${name}' on 'TextTrack': ${count === 0 ? '1 argument required, but only 0 present' : "parameter 1 is not of type 'TextTrackCue'"}.`
	);
function add_cue(track, x) {
	const c = x.$cue;
	if (c.track !== null) remove_cue(c.track, x);
	c.track = track;
	place_cue(track.$track.list, x);
	cues_in_time(track);
}
function remove_cue(track, x) {
	const all = track.$track.list;
	take_out(all, place_of(all, x));
	x.$cue.track = null;
	cues_in_time(track);
}
const film_of = (t) => t.media ?? (t.element !== null && is_media(t.element.$parent) ? t.element.$parent : null);
/** Cues begin and end with the time of a film. Nobody here says when, so whoever waits for that cannot go on. */
function cues_in_time(track) {
	const t = track.$track,
		m = film_of(t);
	if (t.mode === 'disabled' || t.list.length === 0 || m === null || m.$ready === 0) return;
	let heard = listens(track, 'cuechange') || (t.element !== null && listens(t.element, 'cuechange'));
	for (let i = 0; i < t.list.length && !heard; i++)
		heard = listens(t.list[i], 'enter') || listens(t.list[i], 'exit') || t.list[i].$cue.pauses;
	if (heard) $refuse('media');
}
function film_goes_on(m) {
	const all = tracks_now(m);
	for (let i = 0; i < all.length; i++) cues_in_time(all[i]);
}
/** The file of a track, if it is known what is in it: its text, null if there is none, or undefined if nobody knows. */
function captions_at(u) {
	if (u.scheme === 'http' || u.scheme === 'https') {
		if ((page.answers?.(u, 'GET') ?? null) === null && page.missing?.(u) !== true) return undefined;
	}
	const a = file_at(u);
	if (a === null || (a.status !== undefined && a.status !== 200)) return null;
	return decode_marked('utf-8', body_bytes(a));
}
/** Reads the file of a track. */
function load_track(t) {
	const e = t.element,
		at = t.address,
		finish = (cues) => {
			for (let i = 0; i < t.list.length; i++) t.list[i].$cue.track = null;
			$setLength(t.list, 0);
			for (let i = 0; cues !== undefined && i < cues.length; i++) add_cue(track_for(e), cues[i]);
			t.state = cues === undefined ? 3 : 2;
			fire(e, cues === undefined ? 'error' : 'load');
		};
	const u = at === '' ? null : parse_url($wellFormed(at), parse_url(base_url(e.$document)), e.$document.$encoding),
		s = u === null ? null : captions_at(u);
	if (s === undefined) {
		t.waits = true;
		return;
	}
	if (u !== null && s !== null) note_file(u, 'track');
	finish(s === null ? undefined : read_captions(s));
}
