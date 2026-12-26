// Elements that load something: scripts, pictures, sound and films.
//
// What comes from the network is an input. `page.load(url)` gives the text of a script or null, and does not exist unless
// the run says what is there. Nothing says how a film loads but `page.media_input`, so asking for it is refused.
// Pictures are in 20-pictures.js.

page.load = undefined;
page.media_input = undefined;
/** Elements that wait for a file that nobody told anything about. */
page.waiting_files = [];
const media_input = (what, e) => {
	const f = page.media_input;
	return f === undefined ? $refuse('media') : f(what, e);
};

// Scripts

const script_types = set_of(
	'application/ecmascript application/javascript application/x-ecmascript application/x-javascript text/ecmascript text/javascript text/javascript1.0 text/javascript1.1 text/javascript1.2 text/javascript1.3 text/javascript1.4 text/javascript1.5 text/jscript text/livescript text/x-ecmascript text/x-javascript'
);
make_steps.script = (e) => {
	e.$from_parser = false;
	e.$started = false;
	e.$forced = true;
};
copy_steps.script = (from, to) => {
	to.$started = from.$started;
};
function script_kind(e) {
	const type = get_attribute(e, 'type'),
		language = e.$ns === HTML ? get_attribute(e, 'language') : null;
	if (type === '' || (type === null && (language === null || language === ''))) return 'classic';
	const whole = ascii_lower(type ?? `text/${language}`),
		word = type !== null ? strip(whole) : whole;
	return script_types[word] === true
		? 'classic'
		: whole === 'module' || whole === 'importmap' || whole === 'speculationrules'
			? whole
			: undefined;
}
const script_source = (e) =>
	e.$ns === SVG
		? (get_attribute(e, 'href') ?? (attribute_at(e, XLINK, 'href') < 0 ? null : xlink_href(e)))
		: get_attribute(e, 'src');
page.deferred = [];
/** What the standard calls preparing a script. */
function prepare_script(e) {
	if (e.$started) return;
	const by_parser = e.$from_parser,
		// The parser took it out before its end, and puts it back now.
		is_put_back = e.$taken_out === true && page.adopting === true,
		from_page = by_parser || is_put_back;
	e.$from_parser = false;
	if (by_parser && !is_connected(e)) e.$taken_out = true;
	if (by_parser && !has_attribute(e, 'async')) e.$forced = true;
	let source = script_text(e);
	const at = script_source(e);
	if (!is_connected(e)) return;
	// Text that did not come in through a trusted value, or from the page itself, has to pass the default policy.
	if (at === null && source !== (e.$safe_text ?? '') && trust_asked().length > 0) {
		try {
			source = trusted_value('TrustedScript', source, `${e.$ns === SVG ? 'SVG' : 'HTML'}ScriptElement text`);
		} catch (error) {
			return;
		}
	}
	if ((at === null && source === '') || !is_connected(e)) return;
	const kind = script_kind(e);
	if (kind === undefined) return;
	if (by_parser) {
		e.$from_parser = true;
		e.$forced = false;
	}
	e.$started = true;
	if (e.$document !== page.document) return;
	if (kind === 'classic' && e.$ns === HTML && has_attribute(e, 'nomodule')) return;
	const event = get_attribute(e, 'event'),
		target = get_attribute(e, 'for');
	if (
		kind === 'classic' &&
		e.$ns === HTML &&
		event !== null &&
		target !== null &&
		(ascii_lower(strip(target)) !== 'window' ||
			(ascii_lower(strip(event)) !== 'onload' && ascii_lower(strip(event)) !== 'onload()'))
	)
		return;
	if (kind === 'speculationrules') return;
	if (at === null && !may_run_inline(e, 'element', source, nonce_of(e), from_page)) return;
	if (kind === 'module' && (at !== null || $indexOf(source, 'import', 0) >= 0) && !modules_allowed(nonce_of(e), from_page))
		$refuse('Content-Security-Policy script-src for modules');
	if (kind === 'importmap') {
		if (at !== null) start_timer(() => fire(e, 'error'), 0, [], false);
		else add_import_map(source, base_url(e.$document));
		return;
	}
	if (at !== null) {
		const u = at === '' ? null : parse_url($wellFormed(at), parse_url(base_url(e.$document)), e.$document.$encoding);
		if (u === null) {
			start_timer(() => fire(e, 'error'), 0, [], false);
			return;
		}
		const encoding = encoding_name(get_attribute(e, 'charset') ?? '') ?? e.$document.$encoding,
			integrity = e.$ns === HTML ? (get_attribute(e, 'integrity') ?? '') : '',
			run = () => run_loaded(e, u, kind, encoding, integrity);
		if (!may_load_script(e, u, integrity, from_page)) {
			start_timer(() => fire(e, 'error'), 0, [], false);
			return;
		}
		if (
			(by_parser && has_attribute(e, 'defer') && !has_attribute(e, 'async')) ||
			(by_parser && kind === 'module' && !has_attribute(e, 'async'))
		)
			$push(page.deferred, run);
		else if (by_parser && !has_attribute(e, 'async')) {
			if (waiting_parser !== null) waiting_parser.blocked = run;
			else {
				settle_sheets();
				run();
			}
		} else start_timer(run, 0, [], false);
		return;
	}
	if (kind === 'module') {
		const run = () => run_text(e, source, kind);
		if (by_parser && page.document.$ready === 'loading') $push(page.deferred, run);
		else start_timer(run, 0, [], false);
		return;
	}
	if (by_parser) settle_sheets();
	run_text(e, source, kind);
}
const script_text = (e) => e.$script_text ?? own_text(e);
function run_loaded(e, u, kind, encoding, integrity) {
	if (page.never_loads === true) return;
	if (page.load !== undefined) note_file(u, 'script');
	const url = url_text(u);
	if (integrity !== '') {
		const a = file_at(u);
		if (a !== null && !keeps_integrity(body_bytes(a), integrity)) {
			fire(e, 'error');
			return;
		}
	}
	if (kind === 'module') {
		run_module(e, url, undefined);
		return;
	}
	if (page.load === undefined) $refuse('network');
	if (u.scheme !== 'http' && u.scheme !== 'https' && u.scheme !== 'data' && u.scheme !== 'blob') {
		fire(e, 'error');
		return;
	}
	const source = page.load(url, encoding);
	if (source === null || source === undefined) {
		fire(e, 'error');
		return;
	}
	run_text(e, source, kind, url, '');
	fire(e, 'load');
}
function run_text(e, source, kind, url = page.document.$url, before = e.$text_before) {
	if (kind === 'module') {
		run_module(e, base_url(e.$document), source);
		return;
	}
	note_nonce(nonce_of(e));
	const outer = page.document.$script ?? null;
	page.document.$script = kind === 'classic' && root_of(e).$mode === undefined ? e : null;
	try {
		$evalScript(source, url, before);
	} catch (error) {
		report_error(error);
	} finally {
		page.document.$script = outer;
		$checkpoint();
	}
}
/** Runs a module and what it imports. One whose file is not there has an error of its own, and all other errors are reported. */
function run_module(e, url, source) {
	const outer = page.document.$script ?? null;
	page.document.$script = null;
	note_nonce(nonce_of(e));
	let there = true;
	try {
		const done = $runModule(url, source, source === undefined ? undefined : e.$text_before);
		if (done === null) there = false;
		else
			$then(
				done,
				() => {},
				(error) => report_error(error)
			);
	} catch (error) {
		report_error(error);
	} finally {
		page.document.$script = outer;
		$checkpoint();
	}
	if (!there) fire(e, 'error');
	else if (source === undefined) fire(e, 'load');
}
$$MetaMade = (meta, url) => {
	$define(
		meta,
		'resolve',
		$anonymous((name) => {
			name = text(name);
			const r = find_module(name, url);
			if (r.why !== '') type_failure(`Failed to resolve module specifier ${name}: ${r.why}`);
			return r.address;
		}),
		7
	);
};
const is_script = (e) => e.$local === 'script' && (e.$ns === HTML || e.$ns === SVG);
/** The parser is at the end of a script. */
/** What a script writes while the page is read goes right behind the script. */
function parsed_script(p, e) {
	$checkpoint();
	if (p === undefined) {
		e.$safe_text = own_text(e);
		prepare_script(e);
		return;
	}
	const r = p.reader,
		before = r.write_at,
		outer = p.in_script,
		outer_wait = waiting_parser;
	const during = (f) => {
		p.in_script = true;
		waiting_parser = outer === true ? p : null;
		r.write_at = r.at;
		try {
			f();
		} finally {
			p.in_script = outer;
			waiting_parser = outer_wait;
			r.write_at = before;
		}
	};
	during(() => prepare_script(e));
	// Files that this script wrote scripts for run after it. The rest of the page waits.
	while (outer !== true && p.blocked !== undefined) {
		const f = p.blocked;
		p.blocked = undefined;
		settle_sheets();
		during(f);
	}
}
/** The parser that a script was written to by another script, while it prepares that script. */
let waiting_parser = null;
after_insert_steps.script = (e) => {
	if (!e.$from_parser) prepare_script(e);
};
children_steps.script = (e) => {
	if (is_connected(e) && !e.$from_parser) prepare_script(e);
};
attribute_steps.script = (e, local, old, value) => {
	if (local === 'async' && value !== null) e.$forced = false;
	if (local === (e.$ns === SVG ? 'href' : 'src') && value !== null && is_connected(e) && !e.$from_parser) prepare_script(e);
};
const write_script = (e, x, part) => {
	const s = script_value(x === null && part === 'text' ? 'null' : x, `HTMLScriptElement ${part}`);
	e.$safe_text = s;
	reacting(() => replace_all(s === '' ? null : new_text(e.$document, s), e));
};
const a_script = (x) => only(x, 'script');
const HTMLScriptElement = html_interface(
	'HTMLScriptElement',
	'script',
	'type noModule:b charset defer:b crossOrigin:xcors referrerPolicy:xreferrer fetchPriority:xpriority event htmlFor=for integrity blocking:t',
	{
		get src() {
			return url_in(a_script(this), 'src');
		},
		set src(x) {
			const e = a_script(this);
			put_attribute(e, 'src', attribute_text(e, 'src', null, x));
		},
		get async() {
			const e = a_script(this);
			return (e.$forced && !e.$from_parser) || has_attribute(e, 'async');
		},
		set async(x) {
			const e = a_script(this);
			e.$forced = false;
			reacting(() => {
				if (x) set_attribute(e, 'async', '');
				else remove_attribute(e, 'async');
			});
		},
		get text() {
			return own_text(a_script(this));
		},
		set text(x) {
			write_script(a_script(this), x, 'text');
		},
		get textContent() {
			return text_in(a_script(this));
		},
		set textContent(x) {
			write_script(a_script(this), x, 'textContent');
		},
		get innerText() {
			return shown_text(a_script(this));
		},
		set innerText(x) {
			write_script(a_script(this), x, 'innerText');
		}
	}
);
$members(HTMLScriptElement, {
	supports(type) {
		type = text(type);
		return type === 'classic' || type === 'module' || type === 'importmap';
	}
});

// Sound and films. What was loaded is an input, so without one an element stays as it is before anything arrived.

const is_media = (e) => is_html(e, 'video') || is_html(e, 'audio');
const a_media = (x) => ($isObject(x) && x.$node === 1 && is_media(x) ? x : illegal());
const seen_media = (x) => {
	const e = a_media(x);
	if (e.$lazy === true && e.$network !== 0) $refuse('layout');
	return e;
};
make_steps.video = make_steps.audio = (e) => {
	e.$muted = false;
	e.$volume = 1;
	e.$paused = true;
	e.$rate = 1;
	e.$usual_rate = 1;
	e.$pitch = true;
	e.$time = 0;
	e.$duration = NaN;
	e.$ready = 0;
	e.$network = 0;
	e.$seeking = false;
	e.$ended = false;
	e.$source = null;
	e.$current = '';
	e.$plays = [];
	e.$tracks = undefined;
	e.$load = 0;
	e.$ranges = [];
};
const media_task = (e, f) => {
	if (page.old?.sound_at_once === true) {
		f();
		return;
	}
	const turn = e.$load;
	start_timer(
		() => {
			if (e.$load === turn) f();
		},
		0,
		[],
		false
	);
};
const fail_plays = (e, error) => {
	const all = e.$plays;
	e.$plays = [];
	for (let i = 0; i < all.length; i++) all[i].reject(error);
};
/** Starts to load, as far as that goes without the network. */
function load_media(e) {
	e.$load = $next(e.$load, 1);
	const waiting = e.$plays;
	e.$plays = [];
	if (e.$network !== 0) {
		media_task(e, () => fire(e, 'emptied'));
		e.$ready = 0;
		if (!e.$paused) {
			e.$paused = true;
		}
		for (let i = 0; i < waiting.length; i++)
			waiting[i].reject(dom_exception('AbortError', 'The play() request was interrupted by a new load request.'));
		e.$seeking = false;
		if (e.$time !== 0) {
			e.$time = 0;
		}
		if (e.$duration === e.$duration) {
			e.$duration = NaN;
			media_task(e, () => fire(e, 'durationchange'));
		}
		e.$ended = false;
	} else e.$plays = waiting;
	if (e.$rate !== e.$usual_rate) {
		e.$rate = e.$usual_rate;
		media_task(e, () => fire(e, 'ratechange'));
	}
	choose_media(e);
}
/** Finds out what to load. It does so when the script is through, so what the script still changes counts. */
function choose_media(e) {
	const turn = e.$load;
	e.$network = 3;
	e.$candidate = undefined;
	$job(() => {
		if (e.$load !== turn) return;
		const first = direct(e, (c) => is_html(c, 'source')),
			attribute = e.$source === null && has_attribute(e, 'src');
		if (e.$source === null && !attribute && first === null) {
			e.$network = 0;
			return;
		}
		// Whether a film that may wait does so depends on where it is. That is refused where it can be seen.
		e.$lazy = page.old === undefined && ascii_lower(get_attribute(e, 'loading') ?? '') === 'lazy';
		e.$network = 2;
		media_task(e, () => {
			if (e.$lazy && is_heard(e, 'loadstart')) $refuse('layout');
			fire(e, 'loadstart');
		});
		if (e.$source !== null) e.$current = '';
		else if (!attribute) {
			try_source(e, first);
			return;
		} else {
			const url = url_in(e, 'src');
			if (get_attribute(e, 'src') === '' || parse_url(url) === null) {
				media_task(e, () => {
					e.$network = 3;
					e.$media_error = 4;
					fire(e, 'error');
					fail_plays(e, dom_exception('NotSupportedError', 'The element has no supported sources.'));
				});
				return;
			}
			e.$current = url;
		}
		wait_for_media(e);
	});
}
const wait_for_media = (e) => {
	if (page.media_input === undefined && page.never_loads !== true) $push(page.waiting_files, e);
};
/** Goes through the sources from this one on. Those without an address fail, and the first that has one is loaded. */
function try_source(e, c) {
	for (; c !== null; c = c.$after) {
		if (!is_html(c, 'source')) continue;
		const url = url_in(c, 'src'),
			query = strip(get_attribute(c, 'media') ?? '');
		if ((get_attribute(c, 'src') ?? '') !== '' && parse_url(url) !== null && (query === '' || media_holds(query))) {
			e.$network = 2;
			e.$candidate = c;
			e.$current = url;
			wait_for_media(e);
			return;
		}
		const failed = c;
		media_task(e, () => fire(failed, 'error'));
	}
	// Another source may still come.
	e.$network = 3;
	e.$candidate = null;
}
attribute_steps.video = attribute_steps.audio = (e, local, old, value) => {
	if (local === 'src' && value !== null) load_media(e);
	else if (local === 'loading' && e.$lazy === true && ascii_lower(value ?? '') !== 'lazy') e.$lazy = false;
};
insert_steps.source = (e) => {
	const m = e.$parent;
	if (m === null || !is_media(m) || has_attribute(m, 'src') || m.$source !== null) return;
	if (m.$network === 0) choose_media(m);
	else if (m.$candidate === null) {
		m.$candidate = undefined;
		m.$network = 2;
		const turn = m.$load;
		$job(() => {
			if (m.$load === turn) try_source(m, e.$parent === m ? e : null);
		});
	}
};
remove_steps.video = remove_steps.audio = (e) => {
	$job(() => {
		if (!is_connected(e)) pause_media(e);
	});
};
function pause_media(e) {
	if (e.$network === 0) load_media(e);
	if (e.$paused) return;
	e.$paused = true;
	const all = e.$plays;
	e.$plays = [];
	media_task(e, () => {
		fire(e, 'timeupdate');
		fire(e, 'pause');
		for (let i = 0; i < all.length; i++)
			all[i].reject(dom_exception('AbortError', 'The play() request was interrupted by a call to pause().'));
	});
}
function play_media(e) {
	const p = new_promise();
	if (e.$media_error === 4) {
		p.reject(dom_exception('NotSupportedError', 'The element has no supported sources.'));
		return p.promise;
	}
	$push(e.$plays, p);
	if (e.$network === 0) load_media(e);
	if (e.$ended && e.$rate > 0) seek_media(e, 0);
	if (e.$paused) {
		e.$paused = false;
		media_task(e, () => fire(e, 'play'));
		if (e.$ready < 3) media_task(e, () => fire(e, 'waiting'));
		else now_playing(e);
	} else if (e.$ready >= 3) {
		const all = e.$plays;
		e.$plays = [];
		media_task(e, () => {
			for (let i = 0; i < all.length; i++) all[i].resolve(undefined);
		});
	}
	return p.promise;
}
const now_playing = (e) => {
	const all = e.$plays;
	e.$plays = [];
	media_task(e, () => {
		fire(e, 'playing');
		for (let i = 0; i < all.length; i++) all[i].resolve(undefined);
	});
};
function seek_media(e, to) {
	if (e.$ready === 0) {
		e.$time = $max(to, 0);
		return;
	}
	e.$seeking = true;
	film_goes_on(e);
	e.$time = $min($max(to, 0), e.$duration === e.$duration ? e.$duration : to);
	e.$ended = false;
	media_task(e, () => {
		fire(e, 'seeking');
		media_task(e, () => {
			e.$seeking = false;
			fire(e, 'timeupdate');
			fire(e, 'seeked');
		});
	});
}
/** What the outside does to a film: it arrives, goes on, ends or fails. */
function media_happens(e, what, value) {
	switch (what) {
		case 'metadata':
			e.$ready = 1;
			film_goes_on(e);
			e.$duration = value;
			fire(e, 'durationchange');
			fire(e, 'loadedmetadata');
			break;
		case 'data': {
			const before = e.$ready;
			e.$ready = value;
			if (before < 2 && value >= 2) fire(e, 'loadeddata');
			if (before < 3 && value >= 3) {
				fire(e, 'canplay');
				if (!e.$paused) now_playing(e);
			}
			if (before < 4 && value >= 4) {
				fire(e, 'canplaythrough');
				if (e.$paused && has_attribute(e, 'autoplay')) {
					e.$paused = false;
					fire(e, 'play');
					now_playing(e);
				}
			}
			break;
		}
		case 'time':
			e.$time = value;
			film_goes_on(e);
			fire(e, 'timeupdate');
			if (value >= e.$duration) {
				if (has_attribute(e, 'loop')) seek_media(e, 0);
				else {
					e.$ended = true;
					e.$paused = true;
					fire(e, 'pause');
					fire(e, 'ended');
				}
			}
			break;
		case 'ranges':
			e.$ranges = value;
			fire(e, 'progress');
			break;
		case 'size':
			e.$size = value;
			fire(e, 'resize');
			break;
		case 'error':
			e.$media_error = value;
			e.$network = 1;
			fire(e, 'error');
			break;
	}
}
const ranges_of = (x) => ($isObject(x) && x.$ranges_shown !== undefined ? x.$ranges_shown : illegal());
const TimeRanges = new_interface('TimeRanges', null, null, {
	get length() {
		return ranges_of(this).length;
	},
	start(index) {
		const r = ranges_of(this)[ulong(index)];
		return r === undefined
			? dom_error('IndexSizeError', 'The index provided is greater than or equal to the maximum bound.')
			: r[0];
	},
	end(index) {
		const r = ranges_of(this)[ulong(index)];
		return r === undefined
			? dom_error('IndexSizeError', 'The index provided is greater than or equal to the maximum bound.')
			: r[1];
	}
});
const new_ranges = (list) => {
	const r = $make(TimeRanges.prototype, 'Plain');
	r.$ranges_shown = list;
	return r;
};
const MediaError = new_interface('MediaError', null, null, {
	get code() {
		return this.$code ?? illegal();
	},
	get message() {
		return this.$code === undefined ? illegal() : '';
	}
});
constants(MediaError, { MEDIA_ERR_ABORTED: 1, MEDIA_ERR_NETWORK: 2, MEDIA_ERR_DECODE: 3, MEDIA_ERR_SRC_NOT_SUPPORTED: 4 });
const HTMLMediaElement = new_interface('HTMLMediaElement', HTMLElement, null, {
	get error() {
		const e = a_media(this);
		if (!e.$media_error) return null;
		return kept(e, `error ${e.$media_error}`, () => {
			const x = $make(MediaError.prototype, 'Plain');
			x.$code = e.$media_error;
			return x;
		});
	},
	get currentSrc() {
		return seen_media(this).$current;
	},
	get srcObject() {
		return a_media(this).$source;
	},
	set srcObject(x) {
		const e = a_media(this);
		e.$source = x ?? null;
		load_media(e);
	},
	get networkState() {
		return seen_media(this).$network;
	},
	get readyState() {
		return a_media(this).$ready;
	},
	get seeking() {
		return a_media(this).$seeking;
	},
	get ended() {
		return a_media(this).$ended;
	},
	get paused() {
		return a_media(this).$paused;
	},
	get duration() {
		return a_media(this).$duration;
	},
	get currentTime() {
		return a_media(this).$time;
	},
	set currentTime(x) {
		seek_media(a_media(this), double(x));
	},
	fastSeek(x) {
		seek_media(a_media(this), double(x));
	},
	get defaultPlaybackRate() {
		return a_media(this).$usual_rate;
	},
	set defaultPlaybackRate(x) {
		const e = a_media(this);
		x = double(x);
		if (x === e.$usual_rate) return;
		e.$usual_rate = x;
		media_task(e, () => fire(e, 'ratechange'));
	},
	get playbackRate() {
		return a_media(this).$rate;
	},
	set playbackRate(x) {
		const e = a_media(this);
		x = double(x);
		if (x !== 0 && ($math_abs(x) < 0.0625 || $math_abs(x) > 16))
			dom_error('NotSupportedError', `The provided playback rate (${x}) is not in the supported playback range.`);
		if (x === e.$rate) return;
		e.$rate = x;
		media_task(e, () => fire(e, 'ratechange'));
	},
	get preservesPitch() {
		return a_media(this).$pitch;
	},
	set preservesPitch(x) {
		a_media(this).$pitch = !!x;
	},
	get buffered() {
		return new_ranges(a_media(this).$ranges);
	},
	get seekable() {
		const e = a_media(this);
		return new_ranges(e.$ready === 0 ? [] : [[0, e.$duration]]);
	},
	get played() {
		const e = a_media(this);
		return new_ranges(e.$time > 0 && e.$ready > 0 ? [[0, e.$time]] : []);
	},
	get volume() {
		return a_media(this).$volume;
	},
	set volume(x) {
		const e = a_media(this);
		x = double(x);
		if (x < 0 || x > 1) dom_error('IndexSizeError', `The volume provided (${x}) is outside the range [0, 1].`);
		if (x === e.$volume) return;
		e.$volume = x;
		media_task(e, () => fire(e, 'volumechange'));
	},
	get muted() {
		return a_media(this).$muted;
	},
	set muted(x) {
		const e = a_media(this);
		x = !!x;
		if (x === e.$muted) return;
		e.$muted = x;
		media_task(e, () => fire(e, 'volumechange'));
	},
	canPlayType(type) {
		a_media(this);
		return text(type) === '' || ascii_lower(text(type)) === 'application/octet-stream'
			? ''
			: media_input('canPlayType', text(type));
	},
	load() {
		load_media(a_media(this));
	},
	pause() {
		pause_media(a_media(this));
	},
	play() {
		return $isObject(this) && this.$node === 1 && is_media(this)
			? play_media(this)
			: new_rejected(new TypeError('Illegal invocation'));
	},
	get textTracks() {
		const e = a_media(this);
		return (e.$tracks ??= new_tracks(e));
	},
	addTextTrack(kind, label = '', language = '') {
		const e = a_media(this),
			t = new_track(
				one_of(text(kind), ['subtitles', 'captions', 'descriptions', 'chapters', 'metadata'], 'TextTrackKind'),
				text(label),
				text(language),
				''
			);
		t.$track.media = e;
		$push((e.$added_tracks ??= []), t);
		start_timer(() => track_event('addtrack', e, t), 0, [], false);
		set_track_mode(t.$track, 'hidden');
		return t;
	}
});
constants(HTMLMediaElement, {
	NETWORK_EMPTY: 0,
	NETWORK_IDLE: 1,
	NETWORK_LOADING: 2,
	NETWORK_NO_SOURCE: 3,
	HAVE_NOTHING: 0,
	HAVE_METADATA: 1,
	HAVE_CURRENT_DATA: 2,
	HAVE_FUTURE_DATA: 3,
	HAVE_ENOUGH_DATA: 4
});
brands.HTMLMediaElement = set_of('video audio');
reflect(
	HTMLMediaElement,
	'src:u crossOrigin:xcors preload:xpreload autoplay:b loading:xloading disableRemotePlayback:b loop:b controls:b controlsList:t defaultMuted:b=muted'
);
const HTMLVideoElement = html_interface(
	'HTMLVideoElement',
	'video',
	'width:n height:n poster:u playsInline:b disablePictureInPicture:b',
	{
		get videoWidth() {
			return only(this, 'video').$size?.[0] ?? 0;
		},
		get videoHeight() {
			return only(this, 'video').$size?.[1] ?? 0;
		}
	},
	HTMLMediaElement
);
const HTMLAudioElement = html_interface('HTMLAudioElement', 'audio', '', {}, HTMLMediaElement);
const Audio = named_constructor('Audio', HTMLAudioElement, 0, function (src) {
	const e = plain_element(page.document, HTML, null, 'audio', proto_for(this, HTMLAudioElement));
	set_attribute(e, 'preload', 'auto');
	if (src !== undefined) set_attribute(e, 'src', text(src));
	return e;
});

const TrackEvent = event_interface('TrackEvent', Event, { track: [any, null] });
const track_event = (type, m, track) => {
	if (m.$tracks !== undefined) dispatch(own_event(type, TrackEvent, false, false, { track }), m.$tracks);
};
/** The tracks of a film: those of its elements, as they stand in the page, and then those that addTextTrack() made. */
const tracks_now = (m) => {
	const all = [],
		added = m.$added_tracks;
	for (let c = m.$first; c !== null; c = c.$after) if (is_html(c, 'track')) $push(all, track_for(c));
	if (added !== undefined) for (let i = 0; i < added.length; i++) $push(all, added[i]);
	return all;
};
const track_items = {
	__proto__: null,
	kind: 'TextTrackList',
	length: (t) => tracks_now(t.$about).length,
	at: (t, i) => tracks_now(t.$about)[i]
};
const TextTrackList = new_interface('TextTrackList', EventTarget, null, {
	get length() {
		return tracks_now(list_for(this, 'TextTrackList').$about).length;
	},
	getTrackById(id) {
		const all = tracks_now(list_for(this, 'TextTrackList').$about);
		id = text(id);
		for (let i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
		return null;
	}
});
list_iteration(TextTrackList);
add_handlers(TextTrackList.prototype, 'change addtrack removetrack');
function new_tracks(e) {
	const l = new_list(TextTrackList, track_items, e);
	l.$listeners = NOBODY;
	return l;
}
const cue_items = { __proto__: null, kind: 'TextTrackCueList', length: (t) => t.$about.length, at: (t, i) => t.$about[i] };
const TextTrackCueList = new_interface('TextTrackCueList', null, null, {
	get length() {
		return list_for(this, 'TextTrackCueList').$about.length;
	},
	getCueById(id) {
		if ($count(arguments) === 0)
			type_failure("Failed to execute 'getCueById' on 'TextTrackCueList': 1 argument required, but only 0 present.");
		const all = list_for(this, 'TextTrackCueList').$about;
		id = text(id);
		if (id !== '') for (let i = 0; i < all.length; i++) if (all[i].$cue.id === id) return all[i];
		return null;
	}
});
list_iteration(TextTrackCueList);
const track_of = (x) => ($isObject(x) && x.$track !== undefined ? x.$track : illegal());
/** What a track says about itself. That of an element says what the element does. */
const track_word = (x, name, attribute) => {
	const t = track_of(x);
	return t.element === null ? t[name] : name === 'kind' ? t.element.kind : (get_attribute(t.element, attribute) ?? '');
};
/** Its cues are in a file, and nobody told what is in that. */
const track_waits = (t) => t.waits === true;
const cues_of = (x, name) => {
	const t = track_of(x);
	if (t.mode === 'disabled') return null;
	if (track_waits(t)) $refuse('network');
	if (name === 'active' && t.list.length > 0 && (film_of(t)?.$ready ?? 0) > 0) $refuse('media');
	return (t[name] ??= new_list(TextTrackCueList, cue_items, name === 'cues' ? t.list : []));
};
/** Reads the file of a track that somebody uses. A new mode alone does not read a second one. */
function ask_for_track(t, other_file = true) {
	const e = t.element;
	if (e !== null && t.asked === true && t.wanted !== undefined && t.wanted !== (get_attribute(e, 'src') ?? '')) t.dropped = true;
	if (e === null || t.mode === 'disabled' || t.asked === true || e.$parent === null || !is_media(e.$parent)) return;
	if ((!other_file && t.state !== 0) || t.address === (get_attribute(e, 'src') ?? '')) return;
	t.asked = true;
	t.wanted = undefined;
	const reads = () => {
		t.wanted ??= get_attribute(e, 'src') ?? '';
	};
	start_timer(reads, 0, [], false);
	start_timer(
		() => {
			t.asked = t.waits = false;
			// It asks for another file while the first one is on its way.
			if (t.dropped === true) {
				t.dropped = false;
				t.state = 3;
				ask_for_track(t);
				fire(e, 'error');
				return;
			}
			if (t.state === 0) t.state = 1;
			t.address = get_attribute(e, 'src') ?? '';
			load_track(t);
		},
		0,
		[],
		false
	);
}
attribute_steps.track = (e, local) => {
	if (local === 'src') $job(() => ask_for_track(track_for(e).$track));
};
function set_track_mode(t, mode) {
	if (t.mode === mode) return;
	t.mode = mode;
	if (t.element !== null) t.chosen = true;
	const m = t.media ?? t.element?.$parent ?? null;
	if (m !== null && is_media(m))
		start_timer(
			() => {
				if (m.$tracks !== undefined) fire(m.$tracks, 'change');
			},
			0,
			[],
			false
		);
	ask_for_track(t, false);
}
/** Shows what the page wants shown of the tracks that nobody decided about: the first with `default` of every sort. While
 * a track is on, new subtitles are shown even without it. */
function select_tracks(m) {
	const all = tracks_now(m);
	let on = false;
	for (let i = 0; i < all.length; i++) if (all[i].$track.mode === 'showing') on = true;
	for (let sort = 0; sort < 3; sort++) {
		let pick = null,
			spoken = null,
			first = null;
		for (let i = 0; i < all.length; i++) {
			const x = all[i],
				t = x.$track;
			if (track_sort(x) !== sort || t.chosen === true) continue;
			first ??= x;
			if (t.element !== null && has_attribute(t.element, 'default')) pick ??= x;
			if (user_reads(x.language)) spoken ??= x;
		}
		if (pick === null && sort === 0 && on) pick = spoken ?? first;
		if (pick !== null) set_track_mode(pick.$track, 'showing');
	}
	for (let i = 0; i < all.length; i++) {
		const t = all[i].$track;
		if (track_sort(all[i]) === 3 && t.chosen !== true && t.element !== null && has_attribute(t.element, 'default'))
			set_track_mode(t, 'hidden');
	}
}
const track_sort = (x) => {
	const k = x.kind;
	return k === 'subtitles' || k === 'captions' ? 0 : k === 'descriptions' ? 1 : k === 'chapters' ? 2 : 3;
};
/** The user of the pinned Chrome reads English. */
const user_reads = (language) => ascii_lower(split(language, '-')[0]) === 'en';
const TextTrack = new_interface('TextTrack', EventTarget, null, {
	get kind() {
		return track_word(this, 'kind', 'kind');
	},
	get label() {
		return track_word(this, 'label', 'label');
	},
	get language() {
		return track_word(this, 'language', 'srclang');
	},
	get id() {
		return track_word(this, 'id', 'id');
	},
	get mode() {
		return track_of(this).mode;
	},
	set mode(x) {
		const t = track_of(this);
		x = text(x);
		if (x === 'disabled' || x === 'hidden' || x === 'showing') set_track_mode(t, x);
	},
	get cues() {
		return cues_of(this, 'cues');
	},
	get activeCues() {
		return cues_of(this, 'active');
	},
	addCue(cue) {
		track_of(this);
		if (!is_cue(cue)) not_a_cue('addCue', $count(arguments));
		if (track_waits(this.$track)) $refuse('network');
		add_cue(this, cue);
	},
	removeCue(cue) {
		track_of(this);
		if (!is_cue(cue)) not_a_cue('removeCue', $count(arguments));
		if (cue.$cue.track !== this)
			dom_error(
				'NotFoundError',
				"Failed to execute 'removeCue' on 'TextTrack': The specified cue is not listed in the TextTrack's list of cues."
			);
		remove_cue(this, cue);
	}
});
add_handlers(TextTrack.prototype, 'cuechange');
const new_track = (kind, label, language, id, element = null) => {
	const t = new_target(TextTrack.prototype);
	t.$track = { __proto__: null, kind, label, language, id, element, media: null, mode: 'disabled', state: 0, list: [] };
	return t;
};
insert_steps.track = (e) => {
	const m = e.$parent;
	if (page.never_loads === true) return;
	if (page.media_input === undefined) $push(page.waiting_files, e);
	if (m === null || !is_media(m) || e.$film === m) return;
	e.$film = m;
	const t = track_for(e);
	start_timer(
		() => {
			track_event('addtrack', m, t);
			if (e.$film !== m) return;
			ask_for_track(t.$track);
			if (t.$track.asked === true) t.$track.wanted ??= get_attribute(e, 'src') ?? '';
		},
		0,
		[],
		false
	);
	if (m.$selects === true) return;
	m.$selects = true;
	start_timer(
		() => {
			m.$selects = false;
			select_tracks(m);
		},
		0,
		[],
		false
	);
};
remove_steps.track = (e) => {
	const m = e.$film ?? null;
	if (m === null || e.$parent === m) return;
	e.$film = null;
	start_timer(() => track_event('removetrack', m, track_for(e)), 0, [], false);
};
const track_for = (e) => (e.$text_track ??= new_track('', '', '', '', e));
const HTMLTrackElement = html_interface('HTMLTrackElement', 'track', 'kind:xkind src:u srclang label default:b', {
	get track() {
		return track_for(only(this, 'track'));
	},
	get readyState() {
		const t = track_for(only(this, 'track')).$track;
		if (track_waits(t)) $refuse('network');
		return t.state;
	}
});
constants(HTMLTrackElement, { NONE: 0, LOADING: 1, LOADED: 2, ERROR: 3 });

const HTMLCanvasElement = html_interface('HTMLCanvasElement', 'canvas', 'width:n300 height:n150', {
	getContext(contextId) {
		only(this, 'canvas');
		$refuse('canvas');
	},
	toDataURL() {
		only(this, 'canvas');
		$refuse('canvas');
	},
	toBlob(callback) {
		only(this, 'canvas');
		$refuse('canvas');
	},
	captureStream() {
		only(this, 'canvas');
		$refuse('canvas');
	},
	transferControlToOffscreen() {
		only(this, 'canvas');
		$refuse('canvas');
	}
});

// Style sheets of links. They come from the network, so a page with one waits for what the run says is there.

/** What is at an address, or null if nothing is. */
function file_at(u) {
	if (u.scheme !== 'http' && u.scheme !== 'https')
		return u.scheme === 'data' || u.scheme === 'blob' ? (ask_address(u, 'GET') ?? null) : null;
	const a = page.answers?.(u, 'GET') ?? null;
	return a === null && page.missing?.(u) !== true ? $refuse('network') : a;
}
/** The text of a sheet, or null if there is none. Only an old page takes a file of another type for a sheet. */
function sheet_text_at(u, d, integrity, by) {
	const a = file_at(u);
	note_file(u, by);
	if (a === null || a.status !== 200) return null;
	const kind = essence(a.type);
	if (kind !== 'text/css' && kind !== '' && d.$mode_name !== 'BackCompat') return null;
	if (integrity !== '' && !keeps_integrity(body_bytes(a), integrity)) return null;
	if (a.bytes === undefined) return body_text(a);
	let named;
	const start = bytes_shown(a.bytes, 1024);
	if (starts_with(start, '@charset "')) named = encoding_name($sub(start, 10, $max($indexOf(start, '";', 10), 10)));
	return decode_marked(charset_in(a.type) ?? named ?? d.$encoding ?? 'utf-8', a.bytes);
}
const bytes_shown = (b, n) => {
	let s = '';
	for (let i = 0; i < n && i < b.length; i++) s += $char(b[i]);
	return s;
};
/** What an `@import` says: { url, supports, media }, or undefined if it makes no sense. */
function read_import(head) {
	const r = css_reader(head),
		up_to = (from) => {
			let depth = 0;
			for (let i = from; i < head.length; i++) {
				const c = $charCode(head, i);
				if (c === 40) depth++;
				else if (c === 41 && --depth === 0) return i;
			}
			return head.length;
		};
	let url;
	if (ascii_lower($sub(head, 0, 4)) === 'url(') {
		const end = up_to(0);
		url = strip($sub(head, 4, end));
		if ($charCode(url, 0) === 34 || $charCode(url, 0) === 39) url = css_string(css_reader(url));
		r.at = end + 1;
	} else if ($charCode(head, 0) === 34 || $charCode(head, 0) === 39) url = css_string(r);
	if (url === undefined) return undefined;
	const skip = () => {
		while ($charCode(head, r.at) === 32) r.at++;
	};
	const word = (w) => ascii_lower($sub(head, r.at, r.at + w.length)) === w;
	let supports = null,
		layer = null;
	skip();
	if (word('layer(')) {
		const end = up_to(r.at),
			name = strip($sub(head, r.at + 6, end));
		if (name !== '') {
			layer = name;
			r.at = end + 1;
		}
	} else if (word('layer') && (r.at + 5 >= head.length || $charCode(head, r.at + 5) === 32)) {
		layer = '';
		r.at += 5;
	}
	skip();
	if (word('supports(')) {
		const end = up_to(r.at);
		supports = strip($sub(head, r.at + 9, end));
		if (!asks_condition(supports) && !supports_holds(`(${supports})`)) return undefined;
		r.at = end + 1;
	}
	return { __proto__: null, url, supports, layer, media: media_text(strip($sub(head, r.at, head.length))) };
}
const asks_condition = (s) => $charCode(s, 0) === 40 || $indexOf(s, '(', 0) > 0;
const import_holds = (r) => {
	const s = r.$import.supports;
	return s === null || supports_holds(asks_condition(s) ? s : `(${s})`);
};
/** A document without an address of its own finds files where the page does. */
const base_for_files = (d) => {
	const base = base_url(d);
	return base === 'about:blank' ? base_url(page.document) : base;
};
const asks_imports = (sheet) => {
	for (let i = 0; i < sheet.$rules.length; i++) if (sheet.$rules[i].$rule === 'import') return true;
	return false;
};
/** Loads what a sheet imports, and says whether all of it is there. */
function load_imports(sheet, base, d, above = []) {
	let good = true;
	for (let i = 0; i < sheet.$rules.length; i++) {
		const r = sheet.$rules[i];
		if (r.$rule !== 'import') continue;
		// A rule that was loaded already is not loaded again.
		if (r.$imported !== undefined || !import_holds(r)) continue;
		const u = parse_url($wellFormed(r.$import.url), parse_url(base), d.$encoding),
			address = u === null ? r.$import.url : url_text(u);
		if (has(above, address)) continue;
		const s = u === null ? null : sheet_text_at(u, d, '', 'css');
		r.$imported = new_sheet(CSSStyleSheet.prototype, null, address, '', s ?? '');
		r.$imported.$made = false;
		r.$imported.$by = r;
		if (s === null) {
			good = false;
			continue;
		}
		const next = copy(above);
		$push(next, address);
		if (!load_imports(r.$imported, address, d, next)) good = false;
	}
	return good;
}
/** What a script puts into a sheet is loaded later, and the element says it again. */
function reload_imports(sheet) {
	const e = sheet.$owner;
	let good = true;
	sheet_task(
		false,
		() => {
			good = load_imports(sheet, sheet.$href ?? base_for_files(e.$document), e.$document);
		},
		() => {
			if (e.$sheet === sheet) fire(e, good ? 'load' : 'error');
		}
	);
}
/** The sheet of an `@import`, or null. Without a word on the network nobody knows it. */
function imported_sheet(r) {
	if (r.$imported === undefined && import_holds(r) && page.load === undefined && page.never_loads !== true) $refuse('network');
	return r.$imported ?? null;
}
const imported_rules = (r) => (import_holds(r) && media_holds(r.$text) ? imported_sheet(r)?.$rules : undefined);
/** Of the sheets with a title, those apply that have the title of the first one that is no alternate. */
function sheet_applies(s, root) {
	if (s.$off || !media_holds(s.$text)) return false;
	const title = s.$owner == null || root.$node !== 9 ? null : said_by(s.$owner, 'title');
	if (title === null || title === '') return s.$owner == null || !is_alternate(s.$owner);
	const all = sheets_in(root);
	for (let i = 0; i < all.length; i++) {
		const e = all[i].$owner,
			t = said_by(e, 'title');
		if (t !== null && t !== '' && !is_alternate(e)) return t === title;
	}
	return false;
}
/** What an attribute of an element says, or what stands for one in `<?xml-stylesheet ?>`. */
const said_by = (n, name) => {
	if (n.$node === 1) return get_attribute(n, name);
	const all = instruction_attributes(n.$data),
		at = pair_at(all, name);
	return at < 0 ? null : all[at][1];
};
/** The sheet that `<?xml-stylesheet ?>` in a document asks for. */
function read_instruction(n) {
	const type = said_by(n, 'type') ?? '',
		href = said_by(n, 'href') ?? '';
	if (
		n.$target_name !== 'xml-stylesheet' ||
		page.never_loads === true ||
		href === '' ||
		(type !== '' && essence(type) !== 'text/css')
	)
		return;
	if (said_by(n, 'alternate') === 'yes' && !said_by(n, 'title')) return;
	const u = parse_url(href, parse_url(base_url(n.$document)));
	if (u === null) return;
	const source = sheet_text_at(u, n.$document, '', 'link');
	if (source === null) return;
	const address = url_text(u);
	n.$sheet = new_sheet(CSSStyleSheet.prototype, n, address, said_by(n, 'media') ?? '', source);
	load_imports(n.$sheet, address, n.$document, [address]);
}
const is_alternate = (e) =>
	(e.$node === 7 && said_by(e, 'alternate') === 'yes') ||
	(is_html(e, 'link') && has(words(ascii_lower(get_attribute(e, 'rel') ?? '')), 'alternate'));

/** Sheets that scripts of the page's text wait for. */
page.sheets_waiting = [];
/** The addresses of sheets that links loaded. */
page.sheets_seen = { __proto__: null };
/** Has a sheet come in a task of its own, or before the next script of the page's text if that needs it. */
function sheet_task(needed, come, after, at_once = false) {
	let there = false;
	const once = () => {
		if (there) return;
		there = true;
		come();
	};
	if (at_once) once();
	else if (needed) $push(page.sheets_waiting, once);
	start_timer(
		() => {
			if (needed && has(page.sheets_waiting, once)) take_out(page.sheets_waiting, place_of(page.sheets_waiting, once));
			once();
			after();
		},
		0,
		[],
		false
	);
}
function settle_sheets() {
	const all = page.sheets_waiting;
	page.sheets_waiting = [];
	for (let i = 0; i < all.length; i++) all[i]();
}
const link_is_sheet = (e) => {
	const type = ascii_lower(get_attribute(e, 'type') ?? '');
	return (
		has(words(ascii_lower(get_attribute(e, 'rel') ?? '')), 'stylesheet') &&
		(type === '' || essence(type) === 'text/css') &&
		(get_attribute(e, 'href') ?? '') !== '' &&
		!has_attribute(e, 'disabled')
	);
};
/** Loads the sheet of a link. The one that it had stays until then. */
function read_link(e) {
	const turn = (e.$turn = (e.$turn ?? 0) + 1);
	if (!is_connected(e) || e.$document !== page.document || !link_is_sheet(e)) {
		e.$sheet = undefined;
		return;
	}
	if (page.never_loads === true) return;
	if (page.load === undefined) $refuse('network');
	const u = parse_url($wellFormed(get_attribute(e, 'href')), parse_url(base_url(e.$document)), e.$document.$encoding),
		media = media_text(get_attribute(e, 'media') ?? ''),
		// The browser still has what the page loaded before.
		at_once = u !== null && (u.scheme === 'data' || page.sheets_seen[url_text(u)] === true);
	let good = false;
	sheet_task(
		e.$blocks_scripts === true && !is_alternate(e) && media_holds(media),
		() => {
			if (e.$turn !== turn) return;
			const source = u === null ? null : sheet_text_at(u, e.$document, get_attribute(e, 'integrity') ?? '', 'link');
			const address = u === null ? '' : url_text(u);
			// What cannot be loaded leaves an empty sheet.
			e.$sheet = new_sheet(CSSStyleSheet.prototype, e, address, get_attribute(e, 'media') ?? '', source ?? '');
			if (source === null) return;
			page.sheets_seen[address] = true;
			good = load_imports(e.$sheet, address, e.$document, [address]);
		},
		() => {
			if (e.$turn === turn || (at_once && is_connected(e))) fire(e, good ? 'load' : 'error');
		},
		at_once
	);
}
after_insert_steps.link = read_link;
remove_steps.link = (e) => {
	e.$turn = (e.$turn ?? 0) + 1;
	e.$sheet = undefined;
};
attribute_steps.link = (e, local, old, value) => {
	if (local === 'media') {
		if (e.$sheet !== undefined) e.$sheet.$text = media_text(value ?? '');
	} else if (old !== value && (local === 'href' || local === 'rel' || local === 'type' || local === 'disabled')) read_link(e);
};

// Objects and embedded files. A picture can be judged by its bytes, but what is a document would be a page of its own.

const is_document_type = (kind) => {
	const top = split(kind, '/')[0];
	return (
		top === 'text' ||
		top === 'video' ||
		top === 'audio' ||
		ends_with(kind, '+xml') ||
		has(['application/xml', 'application/json', 'application/pdf', 'application/javascript'], kind)
	);
};
const is_picture_type = (kind) => starts_with(kind, 'image/') && kind !== 'image/svg+xml';

function look_for_objects() {
	const all = page.unseen_objects;
	page.unseen_objects = [];
	for (let i = 0; i < all.length; i++)
		if (has_box(all[i]) && !is_skipped(all[i])) load_object(all[i]);
		else if (is_connected(all[i])) $push(page.unseen_objects, all[i]);
}
function load_object(e) {
	const turn = (e.$turn = (e.$turn ?? 0) + 1);
	e.$shows = e.$no_page = false;
	if (e.$document !== page.document || page.old !== undefined || !is_connected(e)) return;
	const object = is_html(e, 'object'),
		at = strip(get_attribute(e, object ? 'data' : 'src') ?? '');
	if (at === '') return;
	start_timer(
		() => {
			if (e.$turn !== turn || !is_connected(e)) return;
			for (let p = e.$parent; p !== null; p = p.$parent) if ((is_html(p, 'object') && p.$shows) || is_media(p)) return;
			// What is not shown is not loaded until it is.
			if (!has_box(e) || is_skipped(e)) {
				$push(page.unseen_objects, e);
				return;
			}
			const end = what_is_shown(e, object, at);
			e.$shows = end === 'load';
			e.$no_page = true;
			if (end !== undefined) fire(e, end);
		},
		0,
		[],
		false
	);
}
/** The event for an object or an embedded file, or undefined if there is none. */
function what_is_shown(e, object, at) {
	const none = object ? 'error' : undefined,
		u = parse_url($wellFormed(at), parse_url(base_url(e.$document)), e.$document.$encoding),
		wanted = essence(get_attribute(e, 'type') ?? '');
	if (u === null || u.scheme === 'javascript') return none;
	if (wanted !== '' && !is_document_type(wanted) && !starts_with(wanted, 'image/')) return none;
	if (page.load === undefined) return load_is_heard(e) ? $refuse('network') : undefined;
	if (u.scheme !== 'http' && u.scheme !== 'https' && u.scheme !== 'data' && u.scheme !== 'blob') $refuse('frame');
	const a = file_at(u),
		parts = split(url_path(u), '.'),
		ending = ascii_lower(parts[parts.length - 1]);
	// Without an answer, Chrome goes by the end of the address.
	if (a === null || a.status >= 400)
		return object || has(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico'], ending) ? 'error' : $refuse('frame');
	if (has(['mp4', 'webm', 'ogv', 'mp3', 'ogg', 'oga', 'wav'], ending)) $refuse('frame');
	const kind = is_picture_type(wanted) ? wanted : essence(a.type);
	if (is_picture_type(kind)) return size_in_file(body_bytes(a)) === null ? 'error' : 'load';
	return kind === 'image/svg+xml' || is_document_type(kind) ? $refuse('frame') : none;
}
after_insert_steps.object = after_insert_steps.embed = load_object;
attribute_steps.object = (e, local, old, value) => {
	if (local === 'data' || local === 'type') load_object(e);
};
attribute_steps.embed = (e, local, old, value) => {
	if (local === 'src' || local === 'type') load_object(e);
};
