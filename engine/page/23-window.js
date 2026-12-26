// The window: where the page is, what it remembers, who watches sizes, and what stands for the browser itself.

/** What `$keep` keeps. */
const KEEPS_PROTO = 2048,
	KEEPS_OPEN = 4096,
	NO_LIST = 8192;
const a_window_object = (x) => (x === undefined || x === null || x === page.window ? page.window : illegal());
/** Where a run says what becomes of whoever leaves the page, `page.leave` does it. */
page.leave = undefined;
const leaving = () => (page.leave === undefined ? $refuse('navigation') : page.leave());

// The address. Only the part after # can change without leaving the page.

const page_url = () => parse_url(page.document.$url);
/** Whether nobody on the way can have changed what comes from an address. */
const is_secure = (u) => {
	if (u.scheme === 'https' || u.scheme === 'wss' || u.scheme === 'file') return true;
	const host = url_part(u, 'hostname');
	return host === 'localhost' || ends_with(host, '.localhost') || host === '[::1]' || starts_with(host, '127.');
};
/** Goes to an address. What stays on the page is done at once. */
function leave_page(url, target = '', replaces = false) {
	const u = parse_url(url, page_url());
	if (u === null) return;
	if (u.scheme === 'javascript') {
		start_timer(
			() => {
				if (may_run_address(url_text(u))) $refuse('eval');
			},
			0,
			[],
			false
		);
		return;
	}
	const name = ascii_lower(target);
	if (name !== '' && name !== '_self' && name !== '_top' && name !== '_parent' && target !== page.name) $refuse('frame');
	if (u.fragment !== null && url_text(u, false) === url_text(page_url(), false)) {
		to_fragment(u, replaces);
		return;
	}
	leaving();
}
/**
 * Chrome lets a page change its address 200 times in ten seconds. That is once in 50 ms, so whatever took as long as its changes
 * may take is forgotten. Otherwise each change would be another state.
 */
function forget_address_changes(by_person) {
	const h = page.history;
	if (h.changes === 0 || (by_person ? h.changes > 2 : $now() - h.changed_at < 50 * h.changes)) return;
	h.changes = h.changed_at = 0;
}
function too_often() {
	const h = page.history;
	if (page.old !== undefined) return false;
	forget_address_changes(false);
	h.changes = $min(h.changes + 1, 201);
	h.changed_at = $now();
	return h.changes > 200;
}
/** Chrome keeps 50 entries. */
function add_entry_to(h, entry, replaces) {
	if (replaces) {
		h.entries[h.at] = entry;
		return;
	}
	$setLength(h.entries, h.at + 1);
	$push(h.entries, entry);
	if (h.entries.length > 50 && page.old === undefined) take_out(h.entries, 0);
	else h.at++;
}
/** Where the page is scrolled to is known to nobody without a layout. */
const lost_scroll = {
	__proto__: null,
	get x() {
		return $refuse('layout');
	},
	get y() {
		return $refuse('layout');
	}
};
function to_fragment(u, replaces) {
	const old = page.document.$url,
		now = url_text(u),
		h = page.history;
	if (too_often()) return;
	if (now !== old) {
		add_entry_to(h, { __proto__: null, url: now, state: null }, replaces);
		h.state = null;
	}
	keep_target(true);
	page.document.$url = now;
	if (now !== old || page.old === undefined) fire(page.window, 'popstate', PopStateEvent, false, false, { state: null });
	if (now !== old)
		start_timer(() => fire(page.window, 'hashchange', HashChangeEvent, false, false, { oldURL: old, newURL: now }), 0, [], false);
	go_to_target(u);
}
/** Shows what the part after # means: it comes out of what hides it, gets the focus, and the window scrolls to it. */
function go_to_target(u) {
	if (page.old !== undefined) return;
	const e = u.fragment === '' ? null : target_element(page.document, u.fragment);
	page.target = e;
	if (e === null) {
		if (u.fragment !== '' && ascii_lower(percent_decoded(u.fragment)) !== 'top') return;
		if (page.scroll === lost_scroll) page.scroll = { __proto__: null, x: 0, y: 0 };
		else if (page.scroll.x !== 0 || page.scroll.y !== 0) move_scroll(null, 0, 0);
		return;
	}
	reveal(e);
	if (is_connected(e) && has_box(e)) {
		if (page.layout?.scrollIntoView !== undefined) page.layout.scrollIntoView(e);
		else may_have_scrolled(e);
	}
	if (is_focusable(e) || hands_on(e)) focus_element(e);
	else {
		move_focus(null);
		page.start = e;
	}
}
/** Opens and uncovers what is around an element, as long as nobody changes it on the way. */
function reveal(e) {
	const all = [];
	for (let x = e; x !== null; x = flat_parent(x)) {
		if (x.$node !== 1) continue;
		if (is_until_found(x)) $push(all, [x, false]);
		const p = x.$parent;
		if (is_html(p, 'details') && !has_attribute(p, 'open') && !activated.summary(x)) $push(all, [p, true]);
	}
	for (let i = 0; i < all.length; i++) {
		const x = all[i][0];
		if (!is_connected(x)) return;
		if (all[i][1]) {
			if (has_attribute(x, 'open')) return;
			put_attribute(x, 'open', '');
			continue;
		}
		if (!is_until_found(x)) return;
		fire(x, 'beforematch', Event, true);
		if (!is_connected(x) || !is_until_found(x)) return;
		remove_attribute(x, 'hidden');
	}
}
const is_until_found = (e) => e.$ns === HTML && ascii_lower(get_attribute(e, 'hidden') ?? '') === 'until-found';
/** Notes what the address means now, before it changes without going there. */
const keep_target = (at_once) => {
	if (page.target !== undefined || (!at_once && page.document.$ready !== 'complete')) return;
	const u = page_url();
	page.target = u.fragment ? target_element(page.document, u.fragment) : null;
};
function follow_link(e, href) {
	if (href === null || e.$document !== page.document || ((page.old !== undefined || e.$local !== 'a') && !is_connected(e)))
		return;
	const u = parse_url($wellFormed(href), parse_url(base_url(e.$document)), e.$document.$encoding);
	if (u === null) return;
	if (has_attribute(e, 'download')) $refuse('navigation');
	const target = get_attribute(e, 'target') ?? '';
	// It opens in a tab of its own, which cannot reach this page.
	if (
		page.old === undefined &&
		ascii_lower(target) === '_blank' &&
		!has(words(ascii_lower(get_attribute(e, 'rel') ?? '')), 'opener')
	) {
		use_up_act();
		// It can send messages to this page, though, and share what is stored. A spec says what comes from there.
		if (page.load !== undefined && origin_text(u) === origin_text(page_url())) {
			page.has_neighbor = true;
			let heard = listens(page.window, 'storage');
			for (let i = 0; i < named_channels.length; i++) if (listens(named_channels[i], 'message')) heard = true;
			if (heard) $refuse('another window');
		}
		return;
	}
	leave_page(url_text(u), target);
}
const a_location = (x) => (x === page.location && x !== undefined ? x : illegal());
const Location = new_interface('Location', null, null, {});
function new_location() {
	const l = $make(Location.prototype, 'Plain'),
		own = (name, get, set) => {
			add_accessor(l, name, get, set);
			$setFlags(l, name, 2);
		};
	own(
		'href',
		function () {
			a_location(this);
			return page.document.$url;
		},
		function (x) {
			a_location(this);
			go_to(well_formed(x), false);
		}
	);
	own('origin', function () {
		a_location(this);
		return origin_text(page_url());
	});
	for (const part of url_parts)
		if (part !== 'username' && part !== 'password')
			own(
				part,
				function () {
					a_location(this);
					if (part === 'hash') depends_on('the hash of the address');
					return url_part(page_url(), part);
				},
				function (x) {
					a_location(this);
					const u = page_url(),
						old = url_text(u);
					write_part(u, part, well_formed(x));
					if (part === 'hash') {
						const before = page_url().fragment ?? '';
						if (u.fragment === null) u.fragment = '';
						if (u.fragment !== before) leave_page(url_text(u));
					} else if (part === 'protocol' && page.old === undefined) {
						const s = split(well_formed(x), ':')[0];
						if (!is_scheme(s))
							dom_error(
								'SyntaxError',
								`Failed to set the 'protocol' property on 'Location': '${text(x)}' is an invalid protocol.`
							);
						leave_page(url_text(u));
					} else if (url_text(u) !== old) leaving();
				}
			);
	const list = $make(DOMStringList.prototype, 'Plain');
	list.$words = [];
	own('ancestorOrigins', function () {
		a_location(this);
		return list;
	});
	const methods = {
		assign(url) {
			a_location(this);
			go_to(well_formed(url), false);
		},
		replace(url) {
			a_location(this);
			go_to(well_formed(url), true);
		},
		reload() {
			a_location(this);
			leaving();
		},
		toString() {
			a_location(this);
			return page.document.$url;
		}
	};
	for (const name in methods) {
		const f = methods[name];
		$name(f, name);
		set_arity(f, name);
		$define(l, name, f, 2);
	}
	$define(l, 'valueOf', $$ObjectPrototype.valueOf, 0);
	$define(l, $$toPrimitive, undefined, 0);
	$keep(l, KEEPS_PROTO | KEEPS_OPEN);
	return l;
}
const is_scheme = (s) => {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (!is_ascii_letter(c) && (i === 0 || !((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46))) return false;
	}
	return s !== '';
};
const set_arity = (f, name) => {
	$define(f, 'length', name === 'assign' || name === 'replace' ? 1 : 0, 4);
};
const go_to = (url, replaces) => {
	const u = parse_url(url, parse_url(base_url(page.document)), page.document.$encoding);
	if (u === null) dom_error('SyntaxError', `Failed to set the 'href' property on 'Location': '${url}' is not a valid URL.`);
	leave_page(url_text(u), '', replaces);
};
const DOMStringList = new_interface('DOMStringList', null, null, {
	get length() {
		return (this.$words ?? illegal()).length;
	},
	item(index) {
		return (this.$words ?? illegal())[ulong(index)] ?? null;
	},
	contains(string) {
		return has(this.$words ?? illegal(), text(string));
	}
});

page.history = { __proto__: null, entries: [], at: 0, state: null, scroll: 'auto', changes: 0, changed_at: 0 };
const a_history = (x) => (x === page.history_object && x !== undefined ? page.history : illegal());
function change_history(h, data, url, replaces) {
	const state = clone_value(data, []);
	let now = page.document.$url;
	if (url !== undefined && url !== null) {
		const s = well_formed(url),
			here = page_url(),
			u = s === '' && page.old === undefined ? here : parse_url(s, parse_url(base_url(page.document)), page.document.$encoding);
		if (
			u === null ||
			u.scheme !== here.scheme ||
			u.host !== here.host ||
			u.port !== here.port ||
			u.username !== here.username ||
			u.password !== here.password
		)
			dom_error(
				'SecurityError',
				`Failed to execute '${replaces ? 'replaceState' : 'pushState'}' on 'History': A history state object with URL '${text(url)}' cannot be created in a document with origin '${origin_text(here)}' and URL '${now}'.`
			);
		now = url_text(u);
	}
	if (too_often()) return;
	keep_target(false);
	page.document.$url = now;
	add_entry_to(h, { __proto__: null, url: now, state }, replaces);
	h.state = clone_value(state, []);
}
/** Goes through what the page remembers, as the buttons of the browser do. */
function move_in_history(by) {
	const h = page.history;
	$seen(HISTORY);
	if (by === 0) leaving();
	// It counts from where the page is going, or is.
	const to = (h.going ?? h.at) + by;
	if (h.entries[to] !== undefined) h.going = to;
	start_timer(
		() => {
			if (h.going === to) h.going = undefined;
			const entry = h.entries[to];
			if (entry === undefined || to === h.at) return;
			const old = page.document.$url;
			h.at = to;
			h.state = clone_value(entry.state, []);
			page.document.$url = entry.url;
			fire(page.window, 'popstate', PopStateEvent, false, false, { state: h.state });
			const u = parse_url(entry.url);
			page.target = u.fragment ? target_element(page.document, u.fragment) : null;
			if (entry.url !== old && url_text(parse_url(entry.url), false) === url_text(parse_url(old), false))
				fire(page.window, 'hashchange', HashChangeEvent, false, false, { oldURL: old, newURL: entry.url });
		},
		0,
		[],
		false
	);
}
const History = new_interface('History', null, null, {
	get length() {
		$seen(HISTORY);
		return a_history(this).entries.length;
	},
	get state() {
		return a_history(this).state;
	},
	get scrollRestoration() {
		return a_history(this).scroll;
	},
	set scrollRestoration(x) {
		const h = a_history(this);
		x = text(x);
		if (x === 'auto' || x === 'manual') h.scroll = x;
	},
	go(delta = 0) {
		a_history(this);
		move_in_history(long(delta));
	},
	back() {
		a_history(this);
		move_in_history(-1);
	},
	forward() {
		a_history(this);
		move_in_history(1);
	},
	pushState(data, unused, url = undefined) {
		const h = a_history(this);
		text(unused);
		change_history(h, data, url, false);
	},
	replaceState(data, unused, url = undefined) {
		const h = a_history(this);
		text(unused);
		change_history(h, data, url, true);
	}
});

// What the page keeps

const storage_ops = {
	__proto__: null,
	kind: 'Storage',
	named: (t, name) => stored(t, name),
	has_name: (t, name) => stored(t, name) !== undefined,
	names: (t) => {
		const out = [];
		for (let i = 0; i < t.$about.length; i++) $push(out, t.$about[i][0]);
		return out;
	},
	set_name(t, name, value) {
		store(t, name, text(value));
	},
	delete_name(t, name) {
		for (let i = 0; i < t.$about.length; i++)
			if (t.$about[i][0] === name) {
				take_out(t.$about, i);
				return;
			}
	}
};
const stored = (t, name) => {
	for (let i = 0; i < t.$about.length; i++) if (t.$about[i][0] === name) return t.$about[i][1];
	return undefined;
};
const store = (t, name, value) => {
	let size = name.length + value.length;
	for (let i = 0; i < t.$about.length; i++) {
		if (t.$about[i][0] === name) {
			t.$about[i][1] = value;
			return;
		}
		size += t.$about[i][0].length + t.$about[i][1].length;
	}
	if (size > 5242880)
		dom_error(
			'QuotaExceededError',
			`Failed to execute 'setItem' on 'Storage': Setting the value of '${name}' exceeded the quota.`
		);
	$push(t.$about, [name, value]);
};
const storage_of = (x) => list_for(x, 'Storage');
const Storage = new_interface('Storage', null, null, {
	get length() {
		return storage_of(this).$about.length;
	},
	key(index) {
		return storage_of(this).$about[ulong(index)]?.[0] ?? null;
	},
	getItem(key) {
		return stored(storage_of(this), text(key)) ?? null;
	},
	setItem(key, value) {
		const t = storage_of(this);
		key = text(key);
		store(t, key, text(value));
	},
	removeItem(key) {
		storage_ops.delete_name(storage_of(this), text(key));
	},
	clear() {
		$setLength(storage_of(this).$about, 0);
	}
});
const new_storage = () => new_list(Storage, storage_ops, []);
page.cookies = [];
/** When each of them ends, or undefined. */
page.cookie_ends = [];
function cookies_now() {
	for (let i = page.cookies.length - 1; i >= 0; i--)
		if (page.cookie_ends[i] !== undefined && page.cookie_ends[i] <= seen_time()) drop_cookie(i);
	return page.cookies;
}
function drop_cookie(at) {
	take_out(page.cookie_names, at);
	take_out(page.cookies, at);
	take_out(page.cookie_paths, at);
	take_out(page.cookie_ends, at);
}
page.cookie_names = [];
page.cookie_paths = [];
/** Whether a cookie for this path is for this page. */
const path_fits = (path) => {
	const here = url_path(page_url());
	return here === path || (starts_with(here, path) && (ends_with(path, '/') || $charCode(here, path.length) === 47));
};
function set_cookie(s) {
	for (let i = 0; i < s.length; i++) if ($charCode(s, i) < 32 || $charCode(s, i) === 127) return;
	const parts = split(s, ';'),
		first = parts[0],
		eq = $indexOf(first, '=', 0),
		name = strip(eq < 0 ? '' : $sub(first, 0, eq)),
		value = strip(eq < 0 ? first : $sub(first, eq + 1, first.length)),
		here = page_url(),
		safe = here.scheme === 'https',
		host = host_text(here.host);
	if (name === '' && (value === '' || $indexOf(value, '=', 0) >= 0)) return;
	if (bytes_of(name).length + bytes_of(value).length > 4096) return;
	const own_path = url_path(here);
	let path = $sub(own_path, 0, $max($lastIndexOf(own_path, '/', own_path.length), 1)),
		domain = '',
		gone = false,
		secure = false,
		aged = false,
		ends,
		given_path = false;
	for (let i = 1; i < parts.length; i++) {
		const at = $indexOf(parts[i], '=', 0),
			key = ascii_lower(strip(at < 0 ? parts[i] : $sub(parts[i], 0, at))),
			v = at < 0 ? '' : strip($sub(parts[i], at + 1, parts[i].length));
		if (v.length > 1024) continue;
		if (key === 'max-age') {
			const n = css_number(v);
			if (n !== undefined) {
				gone = n <= 0;
				ends = gone ? undefined : seen_time() + n * 1000;
				aged = true;
			}
		} else if (key === 'expires') {
			const d = Date.parse(v);
			if (d === d && !aged) {
				gone = d <= seen_time();
				ends = gone ? undefined : d;
			}
		} else if (key === 'httponly') return;
		else if (key === 'secure') secure = true;
		else if (key === 'samesite' && ascii_lower(v) === 'none' && !safe) return;
		else if (key === 'domain' && v !== '') {
			if (v !== host && v !== `.${host}`) return;
			domain = host;
		} else if (key === 'path') {
			given_path = $charCode(v, 0) === 47;
			if (given_path) path = v;
		}
	}
	const low = ascii_lower(name === '' ? value : name),
		for_host = starts_with(low, '__host-');
	if (secure && !safe) return;
	if ((for_host || starts_with(low, '__secure-')) && (!secure || name === '')) return;
	if (for_host && (domain !== '' || !given_path || path !== '/')) return;
	if (!path_fits(path)) return;
	const id = `${name};${domain};${path}`,
		at = place_of(page.cookie_names, id),
		item = name === '' ? value : `${name}=${value}`;
	if (at >= 0) {
		if (gone) drop_cookie(at);
		else {
			page.cookies[at] = item;
			page.cookie_ends[at] = ends;
		}
	} else if (!gone) {
		// Those of longer paths come first.
		let to = 0;
		while (to < page.cookies.length && page.cookie_paths[to] >= path.length) to++;
		put_in(page.cookie_names, to, id);
		put_in(page.cookies, to, item);
		put_in(page.cookie_ends, to, ends);
		put_in(page.cookie_paths, to, path.length);
	}
}

// Those who watch sizes and what is in view. Both come from the layout, which is an input.

page.size_observers = [];
page.view_observers = [];
const sizes_of = (x) => ($isObject(x) && x.$watched !== undefined ? x : illegal());
const size_kinds = ['content-box', 'border-box', 'device-pixel-content-box'];
const ResizeObserver = new_interface(
	'ResizeObserver',
	null,
	function (callback) {
		if (!$isCallable(callback)) type_failure("Failed to construct 'ResizeObserver': parameter 1 is not of type 'Function'.");
		const o = $make(proto_for(this, ResizeObserver), 'Plain');
		o.$callback = callback;
		o.$watched = [];
		$push(page.size_observers, o);
		return o;
	},
	{
		observe(target, options = undefined) {
			const o = sizes_of(this),
				e = is_element(target) ? target : type_failure("parameter 1 is not of type 'Element'."),
				kind = dictionary(options).box;
			const how = kind === undefined ? 'content-box' : one_of(text(kind), size_kinds, 'ResizeObserverBoxOptions');
			for (let i = 0; i < o.$watched.length; i++)
				if (o.$watched[i].e === e) {
					if (o.$watched[i].how === how) return;
					take_out(o.$watched, i);
					break;
				}
			$push(o.$watched, { __proto__: null, e, how, width: 0, height: 0 });
			ask_frame();
		},
		unobserve(target) {
			const o = sizes_of(this),
				e = is_element(target) ? target : type_failure("parameter 1 is not of type 'Element'.");
			for (let i = 0; i < o.$watched.length; i++)
				if (o.$watched[i].e === e) {
					take_out(o.$watched, i);
					return;
				}
		},
		disconnect() {
			$setLength(sizes_of(this).$watched, 0);
		}
	},
	1
);
const entry_part = (name) =>
	function () {
		return ($isObject(this) && this.$size_entry !== undefined ? this.$size_entry : illegal())[name];
	};
const ResizeObserverEntry = new_interface('ResizeObserverEntry', null, null, {}),
	ResizeObserverSize = new_interface('ResizeObserverSize', null, null, {});
for (const name of ['target', 'contentRect', 'borderBoxSize', 'contentBoxSize', 'devicePixelContentBoxSize'])
	add_accessor(ResizeObserverEntry.prototype, name, entry_part(name));
for (const name of ['inlineSize', 'blockSize']) add_accessor(ResizeObserverSize.prototype, name, entry_part(name));
const new_size = (inlineSize, blockSize) => {
	const s = $make(ResizeObserverSize.prototype, 'Plain');
	s.$size_entry = { __proto__: null, inlineSize, blockSize };
	return frozen([s]);
};
function observe_sizes() {
	let watched = false;
	for (let i = 0; i < page.size_observers.length; i++) if (page.size_observers[i].$watched.length > 0) watched = true;
	if (!watched) return;
	for (let turn = 0, depth = -1; turn < 100; turn++) {
		let told = false,
			shallowest = Infinity;
		const all = copy(page.size_observers);
		for (let i = 0; i < all.length; i++) {
			const o = all[i],
				entries = [];
			for (let j = 0; j < o.$watched.length; j++) {
				const w = o.$watched[j],
					b =
						is_connected(w.e) && computed(w.e, 'display') !== 'none'
							? layout_of(w.e, 'sizes')
							: { __proto__: null, content: [0, 0, 0, 0], border: [0, 0], device: [0, 0] };
				const now = w.how === 'border-box' ? b.border : w.how === 'content-box' ? [b.content[2], b.content[3]] : b.device;
				if (now[0] === w.width && now[1] === w.height) continue;
				let deep = 0;
				for (let x = w.e; x !== null; x = flat_parent(x)) deep++;
				if (deep <= depth) continue;
				w.width = now[0];
				w.height = now[1];
				shallowest = $min(shallowest, deep);
				const r = $make(ResizeObserverEntry.prototype, 'Plain');
				r.$size_entry = {
					__proto__: null,
					target: w.e,
					contentRect: new_rect(DOMRectReadOnly.prototype, b.content[0], b.content[1], b.content[2], b.content[3]),
					borderBoxSize: new_size(b.border[0], b.border[1]),
					contentBoxSize: new_size(b.content[2], b.content[3]),
					devicePixelContentBoxSize: new_size(b.device[0], b.device[1])
				};
				$push(entries, r);
			}
			if (entries.length > 0) {
				told = true;
				call_back(o.$callback, o, [entries, o]);
			}
		}
		if (!told) return;
		depth = shallowest;
	}
}
const view_of = (x) => ($isObject(x) && x.$targets !== undefined ? x : illegal());
const units_in_pixels = {
	__proto__: null,
	px: 1,
	in: 96,
	cm: 96 / 2.54,
	mm: 96 / 25.4,
	q: 96 / 101.6,
	pt: 96 / 72,
	pc: 16
};
const margin_text = (s, name) => {
	const p = words(s),
		out = [];
	for (let i = 0; i < p.length; i++) {
		const d = dimension(p[i]);
		if (i === 4) dom_error('SyntaxError', `Failed to construct 'IntersectionObserver': Extra text found at the end of ${name}.`);
		if (d === undefined || (d.unit !== '%' && units_in_pixels[d.unit] === undefined))
			dom_error(
				'SyntaxError',
				`Failed to construct 'IntersectionObserver': ${name} must be specified in absolute length units or percent.`
			);
		$push(out, d.unit === '%' ? `${d.n}%` : `${$trunc(d.n * units_in_pixels[d.unit])}px`);
	}
	if (out.length === 0) $push(out, '0px');
	return `${out[0]} ${out[1] ?? out[0]} ${out[2] ?? out[0]} ${out[3] ?? out[1] ?? out[0]}`;
};
const IntersectionObserver = new_interface(
	'IntersectionObserver',
	null,
	function (callback, options) {
		if (!$isCallable(callback))
			type_failure("Failed to construct 'IntersectionObserver': parameter 1 is not of type 'Function'.");
		options = dictionary(options);
		const o = $make(proto_for(this, IntersectionObserver), 'Plain'),
			root = options.root ?? null,
			limits =
				options.threshold === undefined
					? [0]
					: $isObject(options.threshold)
						? sequence(options.threshold, double)
						: [double(options.threshold)];
		if (root !== null && !is_node(root)) type_failure("member root is not of type 'Document'.");
		for (let i = 0; i < limits.length; i++)
			if (limits[i] < 0 || limits[i] > 1)
				$rangeError("Failed to construct 'IntersectionObserver': Threshold values must be numbers between 0 and 1");
		const sorted = [];
		for (let i = 0; i < limits.length; i++) put_sorted(sorted, limits[i]);
		if (sorted.length === 0) $push(sorted, 0);
		o.$callback = callback;
		o.$root = root;
		o.$margin = margin_text(text(options.rootMargin ?? '0px'), 'rootMargin');
		o.$scroll_margin = margin_text(text(options.scrollMargin ?? '0px'), 'scrollMargin');
		o.$limits = frozen(sorted);
		o.$targets = [];
		o.$found = [];
		$push(page.view_observers, o);
		return o;
	},
	{
		get root() {
			return view_of(this).$root;
		},
		get rootMargin() {
			return view_of(this).$margin;
		},
		get scrollMargin() {
			return view_of(this).$scroll_margin;
		},
		get thresholds() {
			return view_of(this).$limits;
		},
		observe(target) {
			const o = view_of(this),
				e = is_element(target) ? target : type_failure("parameter 1 is not of type 'Element'.");
			if (!has(o.$targets, e)) {
				$push(o.$targets, e);
				at_next_frame(() => {
					if (has(o.$targets, e)) view_changed(o, e, layout_of(e, 'view'));
				});
			}
		},
		unobserve(target) {
			const o = view_of(this),
				at = place_of(o.$targets, element_of(target));
			if (at >= 0) take_out(o.$targets, at);
		},
		disconnect() {
			$setLength(view_of(this).$targets, 0);
		},
		takeRecords() {
			const o = view_of(this),
				all = o.$found;
			o.$found = [];
			return all;
		}
	},
	1
);
const IntersectionObserverEntry = new_interface('IntersectionObserverEntry', null, null, {});
for (const name of [
	'time',
	'rootBounds',
	'boundingClientRect',
	'intersectionRect',
	'isIntersecting',
	'intersectionRatio',
	'target'
])
	add_accessor(IntersectionObserverEntry.prototype, name, entry_part(name));
/** An element came into view or left it: `v` is { ratio, shown, box, part, root }. */
function view_changed(o, e, v) {
	const r = $make(IntersectionObserverEntry.prototype, 'Plain'),
		rect = (b) => (b === null || b === undefined ? null : new_rect(DOMRectReadOnly.prototype, b.x, b.y, b.width, b.height));
	r.$size_entry = {
		__proto__: null,
		time: ($seen(CLOCK), elapsed()),
		rootBounds: rect(v.root),
		boundingClientRect: rect(v.box),
		intersectionRect: rect(v.part),
		isIntersecting: v.shown,
		intersectionRatio: v.ratio,
		target: e
	};
	$push(o.$found, r);
	if (o.$found.length === 1)
		start_timer(
			() => {
				const all = o.$found;
				o.$found = [];
				if (all.length > 0) call_back(o.$callback, o, [all, o]);
			},
			0,
			[],
			false
		);
}

// Fullscreen, and holding the pointer

/** The elements in fullscreen, the last one on top. */
page.fullscreens = [];
$accessor(
	page,
	'fullscreen',
	() => (page.fullscreens.length === 0 ? null : page.fullscreens[page.fullscreens.length - 1]),
	undefined
);
function top_event(type, e) {
	at_next_frame(() => {
		const target = e.$document === page.document && is_connected(e) ? e : page.document;
		fire(target, type, Event, true, false, undefined, true);
	});
}
/** Why an element cannot go into fullscreen, or undefined. */
function no_fullscreen(e) {
	if (is_html(e, 'dialog')) return 'Dialog elements are invalid';
	if (e.$ns !== HTML && !(e.$ns === SVG && e.$local === 'svg') && !(e.$ns === MATHML && e.$local === 'math'))
		return 'Permissions check failed';
	if (e.$document !== page.document || !is_connected(e)) return 'Element is not connected';
	if (e.$popover_open === true)
		return 'The element is already open as a Popover, and therefore cannot be opened via the fullscreen API.';
	return undefined;
}
const take_fullscreen = (e) => {
	drop_from(page.fullscreens, e);
	if (e.$modal !== true && e.$popover_open !== true) from_top(e);
};
function enter_fullscreen(e) {
	const p = new_promise(),
		refuse = (why) => {
			top_event('fullscreenerror', e);
			p.reject(new TypeError(why));
		},
		why = no_fullscreen(e) ?? (page.person_acts ? undefined : 'Permissions check failed');
	if (why !== undefined) {
		refuse(why);
		return p.promise;
	}
	page.acted_at = undefined;
	start_timer(
		() => {
			const late = no_fullscreen(e);
			if (late !== undefined) return refuse(late);
			if (page.fullscreen !== e) {
				keep_popovers(popover_above(e, null));
				drop_from(page.fullscreens, e);
				$push(page.fullscreens, e);
				to_top(e);
				top_event('fullscreenchange', e);
			}
			p.resolve(undefined);
		},
		0,
		[],
		false
	);
	return p.promise;
}
function leave_fullscreen() {
	const p = new_promise();
	if (page.fullscreen === null) {
		p.reject(new TypeError("Failed to execute 'exitFullscreen' on 'Document': Document not active"));
		return p.promise;
	}
	start_timer(
		() => {
			const e = page.fullscreen;
			if (e !== null) {
				take_fullscreen(e);
				top_event('fullscreenchange', e);
			}
			p.resolve(undefined);
		},
		0,
		[],
		false
	);
	return p.promise;
}
/** If the one on top goes out of the document, the next one leaves fullscreen too, but later. */
function fullscreen_left(e) {
	const top = page.fullscreen === e;
	take_fullscreen(e);
	if (!top) return;
	top_event('fullscreenchange', e);
	if (page.fullscreen !== null) leave_fullscreen();
}
const lock_event = (type) => at_next_frame(() => fire(page.document, type));
function leave_pointer_lock() {
	if (page.pointer === null) return;
	page.pointer = null;
	lock_event('pointerlockchange');
}
$members(Element.prototype, {
	requestFullscreen(options = undefined) {
		const e = element_of(this);
		try {
			if (options !== undefined && options !== null && !$isObject(options))
				type_failure(
					"Failed to execute 'requestFullscreen' on 'Element': The provided value is not of type 'FullscreenOptions'."
				);
			const bars = options?.navigationUI,
				screen = options?.screen;
			if (bars !== undefined)
				one_of(text(bars), ['auto', 'show', 'hide'], 'FullscreenNavigationUI', 'navigationUI', 'FullscreenOptions');
			if (screen !== undefined && screen !== page.window.screen)
				type_failure(
					"Failed to execute 'requestFullscreen' on 'Element': Failed to read the 'screen' property from 'FullscreenOptions': Failed to convert value to 'Screen'."
				);
		} catch (error) {
			const p = new_promise();
			p.reject(error);
			return p.promise;
		}
		return enter_fullscreen(e);
	},
	requestPointerLock(options = undefined) {
		const e = element_of(this),
			p = new_promise();
		if (options !== undefined && options !== null && !$isObject(options)) {
			p.reject(
				new TypeError(
					"Failed to execute 'requestPointerLock' on 'Element': The provided value is not of type 'PointerLockOptions'."
				)
			);
			return p.promise;
		}
		const raw = !!options?.unadjustedMovement;
		start_timer(
			() => {
				const why = !is_connected(e)
					? dom_exception(
							'WrongDocumentError',
							"Failed to execute 'requestPointerLock' on 'Element': Target Element removed from DOM"
						)
					: page.pointer === null && !page.person_acts
						? dom_exception('NotAllowedError', 'A user gesture is required to request Pointer Lock.')
						: raw
							? dom_exception('NotSupportedError', 'The options asked for in this request are not supported on this platform.')
							: undefined;
				if (why !== undefined) p.reject(why);
				else {
					page.pointer = e;
					p.resolve(undefined);
				}
				lock_event(why === undefined ? 'pointerlockchange' : 'pointerlockerror');
			},
			0,
			[],
			false
		);
		return p.promise;
	},
	setPointerCapture(pointerId) {
		const e = element_of(this);
		if (page.pointers?.[long(pointerId)] === undefined)
			dom_error('NotFoundError', 'No active pointer with the given id is found.');
		if (!is_connected(e)) invalid_state('InvalidStateError');
		const p = page.pointers[long(pointerId)];
		// A mouse can only be had while a button is down.
		$seen(MOUSE | PRESS);
		if (p.type === 'touch' || page.hand.buttons !== 0) p.next = e;
	},
	releasePointerCapture(pointerId) {
		const e = element_of(this),
			p = page.pointers?.[long(pointerId)];
		if (p === undefined) dom_error('NotFoundError', 'No active pointer with the given id is found.');
		if (p.next === e) p.next = null;
	},
	hasPointerCapture(pointerId) {
		const e = element_of(this);
		$seen(MOUSE | PRESS);
		return page.pointers?.[long(pointerId)]?.next === e;
	}
});
for (const name of ['requestFullscreen', 'requestPointerLock']) $define(Element.prototype[name], 'length', 0, 4);
add_handlers(Element.prototype, 'fullscreenchange fullscreenerror');
add_handlers(Document.prototype, 'fullscreenchange fullscreenerror');

// Documents that are written to

/** Not while the parser makes a custom element. */
const may_write = (d, what) => {
	if (!d.$html) dom_error('InvalidStateError', `Only HTML documents support ${what}().`);
	if (page.in_constructor > 0 && d === page.document)
		dom_error('InvalidStateError', 'Custom Element constructor should not use write() or open().');
};
function write_document(d, parts, end) {
	let s = '',
		all_trusted = parts.length > 0;
	for (let i = 0; i < parts.length; i++) {
		if (!trusted(parts[i], 'TrustedHTML')) all_trusted = false;
		s += trusted(parts[i], 'TrustedHTML') ? parts[i].$trusted_text : text(parts[i]);
	}
	if (!all_trusted) s = html_text(s, end === '' ? 'Document write' : 'Document writeln');
	s += end;
	may_write(d, 'write');
	if (d !== page.document) {
		if (d.$parser === undefined) open_document(d);
		add_input(d.$parser, s);
		return;
	}
	if (d.$parser === undefined) {
		if (page.document.$script !== undefined && page.document.$script !== null) return;
		open_document(d);
	}
	add_input(d.$parser, s);
}
/** Text that is written while the parser runs comes next. */
function add_input(p, s) {
	const r = p.reader,
		at = r.write_at ?? r.end;
	const added = html_input(s),
		more = r.end - at,
		closed = r.closed;
	r.input = $sub(r.input, 0, at) + added + $sub(r.input, at, r.input.length);
	r.end = at + added.length;
	r.closed = false;
	r.write_at = undefined;
	run_parser(p);
	r.write_at = r.end;
	r.end += more;
	r.closed = closed;
	if (more === 0 && !closed) r.write_at = undefined;
}
function open_document(d) {
	may_write(d, 'open');
	if (d.$parser !== undefined) return d;
	if (d === page.document) {
		const old = page.window;
		if (old.$listeners !== NOBODY) old.$listeners = NOBODY;
		old.$handlers = undefined;
	}
	d.$listeners = NOBODY;
	reacting(() => replace_all(null, d));
	d.$mode_name = 'CSS1Compat';
	d.$parser = new_parser(d, '', d === page.document);
	d.$parser.live = d === page.document;
	d.$parser.shadows = d === page.document || d.$shadows === true;
	d.$parser.reader.closed = false;
	d.$ready = 'loading';
	return d;
}
function close_document(d) {
	may_write(d, 'close');
	const p = d.$parser;
	if (p === undefined || p.reader.closed) return;
	p.reader.closed = true;
	run_parser(p);
	d.$parser = undefined;
	end_loading(d);
}

// Loading

/** What happens once the text of the page is read. */
function end_loading(d) {
	if (d !== page.document) {
		d.$ready = 'complete';
		return;
	}
	const all = page.deferred;
	page.deferred = [];
	d.$ready = 'interactive';
	fire(d, 'readystatechange');
	if (all.length > 0) settle_sheets();
	for (let i = 0; i < all.length; i++) all[i]();
	fire(d, 'DOMContentLoaded', Event, true);
	const u = page_url();
	if (u.fragment) go_to_target(u);
	const loaded = () => {
		if (page.loads > 0) {
			page.when_loaded = loaded;
			return;
		}
		ask_waiting();
		d.$ready = 'complete';
		fire(d, 'readystatechange');
		fire_load();
	};
	start_timer(loaded, 0, [], false).loads = 'page';
}
function fire_load() {
	const e = plain_event(Event.prototype, 'load', false, false, false);
	e.$trusted = true;
	dispatch(e, page.window, true);
	const shown = own_event('pageshow', PageTransitionEvent, true, true, { persisted: false });
	dispatch(shown, page.window, true);
}
/** Reads the text of a page, and runs its scripts on the way. */
function load_page(html, type = 'text/html') {
	const d = page.document;
	d.$ready = 'loading';
	if (type !== 'text/html') {
		read_xml(html, d, d, { __proto__: null, xml: XML }, true);
		end_loading(d);
		return;
	}
	const p = new_parser(d, html, true);
	p.live = true;
	p.shadows = true;
	d.$parser = p;
	run_parser(p);
	d.$parser = undefined;
	end_loading(d);
}

// Idle time

page.idle = [];
page.idle_count = 0;
const IdleDeadline = new_interface('IdleDeadline', null, null, {
	get didTimeout() {
		return this.$late ?? illegal();
	},
	timeRemaining() {
		$seen(CLOCK);
		return this.$late === undefined ? illegal() : $max(this.$until - elapsed(), 0);
	}
});
/** Runs the first callback that waits, if nothing else is due. */
function try_idle() {
	if (page.idle.length === 0) return;
	const item = page.idle[0],
		late = item.limit !== undefined && elapsed() >= item.limit;
	for (let i = 0; !late && i < timers.length && timers[i].at <= $now(); i++)
		if (timers[i].f !== try_idle) {
			start_timer(try_idle, 0, [], false).idle = 'now';
			return;
		}
	take_out(page.idle, 0);
	run_idle(item, late);
}
function run_idle(item, late) {
	if (item.f === undefined) return;
	const f = item.f,
		d = $make(IdleDeadline.prototype, 'Plain');
	item.f = undefined;
	d.$late = late;
	d.$until = late ? 0 : elapsed() + 50;
	// It ends when something else is due.
	if (!late && timers.length > 0) d.$until = $min(d.$until, elapsed() + timers[0].at - $now());
	call_back(f, page.window, [d]);
}

// The browser

const plain_getters = (F, about, values) => {
	for (const name in values)
		add_accessor(F.prototype, name, function () {
			about(this);
			return values[name]();
		});
};
const Navigator = new_interface('Navigator', null, null, {}),
	a_navigator = (x) => (x === page.navigator && x !== undefined ? x : illegal());
page.agent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
page.languages = frozen(['en-US', 'en']);
page.online = true;
plain_getters(Navigator, a_navigator, {
	userAgent: () => page.agent,
	appVersion: () => $sub(page.agent, 8, page.agent.length),
	appCodeName: () => 'Mozilla',
	appName: () => 'Netscape',
	product: () => 'Gecko',
	productSub: () => '20030107',
	vendor: () => 'Google Inc.',
	vendorSub: () => '',
	platform: () => 'Linux x86_64',
	language: () => page.languages[0],
	languages: () => page.languages,
	onLine: () => (depends_on('whether there is a network'), page.online),
	cookieEnabled: () => true,
	webdriver: () => false,
	doNotTrack: () => null,
	maxTouchPoints: () => page.touches ?? 0,
	pdfViewerEnabled: () => true,
	plugins: () => page.plugins,
	mimeTypes: () => page.mime_types,
	hardwareConcurrency: () => 4,
	userActivation: () => page.activation
});

// Every browser that can show a PDF says the same of it, whatever does so.
const named_list = (kind) => ({
	__proto__: null,
	kind,
	length: (t) => t.$about.items.length,
	at: (t, i) => t.$about.items[i],
	names: (t) => copy(t.$about.names),
	has_name: (t, name) => has(t.$about.names, name),
	named: (t, name) => t.$about.items[place_of(t.$about.names, name)],
	silent: true
});
const list_of_named = (F, name, more) =>
	$members(F.prototype, {
		get length() {
			return list_for(this, name).$ops.length(this);
		},
		item(index) {
			return item_of(list_for(this, name), index);
		},
		namedItem(key) {
			const t = list_for(this, name);
			key = text(key);
			return t.$ops.has_name(t, key) ? t.$ops.named(t, key) : null;
		}
	});
const a_kind_of_file = (x) => ($isObject(x) && x.$file_type !== undefined ? x : illegal());
const MimeType = new_interface('MimeType', null, null, {
	get type() {
		return a_kind_of_file(this).$file_type;
	},
	get suffixes() {
		a_kind_of_file(this);
		return 'pdf';
	},
	get description() {
		a_kind_of_file(this);
		return 'Portable Document Format';
	},
	get enabledPlugin() {
		a_kind_of_file(this);
		return page.plugins.$about.items[0];
	}
});
const MimeTypeArray = new_interface('MimeTypeArray', null, null, {});
list_of_named(MimeTypeArray, 'MimeTypeArray');
list_iteration(MimeTypeArray);
const Plugin = new_interface('Plugin', null, null, {
	get name() {
		return list_for(this, 'Plugin').$about.name;
	},
	get filename() {
		list_for(this, 'Plugin');
		return 'internal-pdf-viewer';
	},
	get description() {
		list_for(this, 'Plugin');
		return 'Portable Document Format';
	}
});
list_of_named(Plugin, 'Plugin');
list_iteration(Plugin);
const PluginArray = new_interface('PluginArray', null, null, {});
list_of_named(PluginArray, 'PluginArray');
$members(PluginArray.prototype, {
	refresh(reload = false) {
		list_for(this, 'PluginArray');
	}
});
list_iteration(PluginArray);
{
	const types = ['application/pdf', 'text/pdf'],
		makers = ['PDF Viewer', 'Chrome PDF Viewer', 'Chromium PDF Viewer', 'Microsoft Edge PDF Viewer', 'WebKit built-in PDF'],
		files = [],
		plugins = [];
	for (let i = 0; i < types.length; i++) {
		const t = $make(MimeType.prototype, 'Plain');
		t.$file_type = types[i];
		$push(files, t);
	}
	for (let i = 0; i < makers.length; i++)
		$push(plugins, new_list(Plugin, named_list('Plugin'), { __proto__: null, name: makers[i], items: files, names: types }));
	page.mime_types = new_list(MimeTypeArray, named_list('MimeTypeArray'), { __proto__: null, items: files, names: types });
	page.plugins = new_list(PluginArray, named_list('PluginArray'), { __proto__: null, items: plugins, names: makers });
}

const handled_schemes = set_of(
	'bitcoin cabal dat did doi dweb ethereum ftp ftps geo hyper im ipfs ipns irc ircs magnet mailto matrix mms news nntp openpgp4fpr sftp sip sms smsto ssb ssh tel urn webcal wtai xmpp'
);
/** Checks what a page wants to open addresses of a scheme with. The browser asks the person, and the page never hears of it. */
function check_protocol_handler(scheme, url) {
	const refuses = (why) => {
			throw dom_exception('SecurityError', why);
		},
		low = ascii_lower(scheme),
		own = starts_with(low, 'web+');
	let plain = scheme !== '';
	for (let i = 0; i < low.length; i++) {
		const c = $charCode(low, i),
			letter = c >= 97 && c <= 122;
		if (!letter && c < 128 && !(i > 0 && ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46))) plain = false;
	}
	if (!plain) refuses(`The scheme name '${scheme}' is not allowed by URI syntax (RFC3986).`);
	if (own) {
		let letters = low.length > 4;
		for (let i = 4; i < low.length; i++) if ($charCode(low, i) < 97 || $charCode(low, i) > 122) letters = false;
		if (!letters)
			refuses(
				`The scheme name '${scheme}' is not allowed. Schemes starting with '${scheme}' must be followed by one or more ASCII letters.`
			);
	} else if (handled_schemes[low] !== true)
		refuses(
			`The scheme '${scheme}' doesn't belong to the scheme allowlist. Please prefix non-allowlisted schemes with the string 'web+'.`
		);
	const at = $indexOf(url, '%s', 0);
	if (at < 0) throw dom_exception('SyntaxError', `The url provided ('${url}') does not contain '%s'.`);
	const base = base_url(page.document),
		u = parse_url($sub(url, 0, at) + $sub(url, at + 2, url.length), parse_url(base));
	if (u === null)
		throw dom_exception('SyntaxError', `The custom handler URL created by removing '%s' and prepending '${base}' is invalid.`);
	if (u.scheme !== 'https' && !(u.scheme === 'http' && !is_open_to_others(u)))
		refuses('The scheme of the url provided must be HTTP(S).');
	if (origin_text(u) !== page.document.$origin) refuses("Can only register custom handler in the document's origin.");
}
$members(Navigator.prototype, {
	registerProtocolHandler(scheme, url) {
		a_navigator(this);
		check_protocol_handler(text(scheme), text(url));
	},
	unregisterProtocolHandler(scheme, url) {
		a_navigator(this);
		check_protocol_handler(text(scheme), text(url));
	},
	javaEnabled() {
		a_navigator(this);
		return false;
	},
	sendBeacon(url) {
		a_navigator(this);
		$refuse('network');
	},
	vibrate(pattern) {
		a_navigator(this);
		return true;
	}
});
page.navigator = $make(Navigator.prototype, 'Plain');
page.touches = 0;
page.was_active = false;
const UserActivation = new_interface('UserActivation', null, null, {
	get isActive() {
		return this === page.activation ? page.person_acts : illegal();
	},
	get hasBeenActive() {
		return this === page.activation ? page.person_acts || page.was_active : illegal();
	}
});
page.activation = $make(UserActivation.prototype, 'Plain');
const Screen = new_interface('Screen', EventTarget, null, {}),
	a_screen = (x) => (x === page.screen && x !== undefined ? x : illegal());
plain_getters(Screen, a_screen, {
	width: () => media_value('device-width'),
	height: () => media_value('device-height'),
	availWidth: () => media_value('device-width'),
	availHeight: () => media_value('device-height'),
	availLeft: () => 0,
	availTop: () => 0,
	colorDepth: () => 24,
	pixelDepth: () => 24
});
page.screen = new_target(Screen.prototype);
const VisualViewport = new_interface('VisualViewport', EventTarget, null, {}),
	a_viewport = (x) => (x === page.viewport && x !== undefined ? x : illegal());
plain_getters(VisualViewport, a_viewport, {
	offsetLeft: () => 0,
	offsetTop: () => 0,
	pageLeft: () => scroll_of('x'),
	pageTop: () => scroll_of('y'),
	width: () => media_value('width'),
	height: () => media_value('height'),
	scale: () => 1
});
add_handlers(VisualViewport.prototype, 'resize scroll scrollend');
page.viewport = new_target(VisualViewport.prototype);

/** Changes that come from outside of the page. */
function outside_change(what, value) {
	switch (what) {
		case 'online':
			if (page.online === value) return;
			page.online = value;
			fire(page.window, value ? 'online' : 'offline');
			break;
		case 'visibility':
			if (page.visibility === value) return;
			page.visibility = value;
			fire(page.document, 'visibilitychange', Event, true);
			break;
		case 'languages':
			page.languages = frozen(copy(value));
			fire(page.window, 'languagechange');
			break;
		case 'media': {
			const w = page.media?.width,
				h = page.media?.height;
			media_changed(value);
			if (page.media.width !== w || page.media.height !== h)
				at_next_frame(() => {
					fire(page.window, 'resize', UIEvent, false, false, { view: page.window });
					fire(page.viewport, 'resize');
				});
			ask_frame();
			break;
		}
		case 'storage': {
			const { area, key, value: now } = value,
				t = page.storage[area],
				old = key === null ? null : (stored(t, key) ?? null);
			if (key === null) $setLength(t.$about, 0);
			else if (now === null) storage_ops.delete_name(t, key);
			else store(t, key, now);
			fire(page.window, 'storage', StorageEvent, false, false, {
				key,
				oldValue: old,
				newValue: now,
				url: page.document.$url,
				storageArea: t
			});
			break;
		}
		case 'history':
			move_in_history(value);
			break;
		case 'layout':
			ask_frame();
			break;
	}
}

// The window itself is the object of the globals.

const Window = new_interface('Window', EventTarget, null, {});
constants(Window, { TEMPORARY: 0, PERSISTENT: 1 });
/** Elements are also found by their names. */
const names_target = $make(EventTarget.prototype, 'Plain');
$define(names_target, $$toStringTag, 'WindowProperties', 4);
const names_of_window = $proxy(names_target, {
	__proto__: null,
	get(t, key, self) {
		if (typeof key !== 'string') return $get(t, key, self);
		if (key in t) return $get(t, key, self);
		if (names_a_frame(key)) $refuse('frame');
		return named_in_window(key);
	},
	has(t, key) {
		return key in t || (typeof key === 'string' && (names_a_frame(key) || named_in_window(key) !== undefined));
	},
	getOwnPropertyDescriptor(t, key) {
		if (typeof key === 'string' && !(key in t)) {
			if (names_a_frame(key)) $refuse('frame');
			const value = named_in_window(key);
			if (value !== undefined) return { value, writable: true, enumerable: false, configurable: true };
		}
		return $getOwn(t, key);
	},
	set(t, key, value, self) {
		if (!$isObject(self)) return false;
		if (key in t) return $set(t, key, value, self);
		return $defineFrom(
			self,
			key,
			$getOwn(self, key) === undefined
				? { __proto__: null, value, writable: true, enumerable: true, configurable: true }
				: { __proto__: null, value }
		);
	},
	defineProperty() {
		return false;
	},
	deleteProperty() {
		return false;
	},
	preventExtensions() {
		return false;
	}
});
const by_window_name = set_of('embed form img object');
/** Such a name stands for the window in the frame. */
function names_a_frame(name) {
	const d = page.document;
	if (page.frame_numbers === 0 || d === undefined || !d.$html || name === '' || page.old?.empty_frames === true) return false;
	for (let n = following(d, d); n !== null; n = following(n, d))
		if ((is_html(n, 'iframe') || is_html(n, 'frame')) && get_attribute(n, 'name') === name) return true;
	return false;
}
function named_in_window(name) {
	const d = page.document;
	if (d === undefined || !d.$html || name === '') return undefined;
	const test = (e) =>
		get_attribute(e, 'id') === name || (e.$ns === HTML && by_window_name[e.$local] === true && get_attribute(e, 'name') === name);
	let first,
		more = false;
	for (let n = following(d, d); n !== null; n = following(n, d))
		if (n.$node === 1 && test(n)) {
			if (first !== undefined) {
				more = true;
				break;
			}
			first = n;
		}
	return more ? collection(d, test) : first;
}
$setProto(Window.prototype, names_of_window);
$keep(Window.prototype, KEEPS_PROTO);
$keep(EventTarget.prototype, KEEPS_PROTO);

// A document has the elements in it that carry a name as properties of its own, before anything else that it has.
const name_shown = (e, name) =>
	is_html(e) &&
	((by_document_name[e.$local] === true && get_attribute(e, 'name') === name) ||
		(get_attribute(e, 'id') === name && (e.$local === 'object' || (e.$local === 'img' && !!get_attribute(e, 'name')))));
const by_document_name = set_of('embed form iframe img object');
function show_name(d, name) {
	if (!name) return;
	let first,
		more = false;
	for (let n = following(d, d); n !== null; n = following(n, d))
		if (n.$node === 1 && name_shown(n, name)) {
			if (first !== undefined) {
				more = true;
				break;
			}
			first = n;
		}
	if (name === 'location') return;
	d.$shown ??= { __proto__: null };
	const own = d.$shown[name];
	if (first === undefined) {
		if (own !== undefined) {
			$delete(d, name);
			d.$shown[name] = undefined;
		}
		return;
	}
	// The list of those with a name stays the same object.
	const all = (d.$shown[name] = own ?? collection(d, (e) => name_shown(e, name)));
	// What is in a frame is refused, but only when it is asked for.
	if (!more && is_html(first, 'iframe'))
		$defineFrom(d, name, { __proto__: null, get: () => framed(first), set: undefined, enumerable: true, configurable: true });
	else
		$defineFrom(d, name, { __proto__: null, value: more ? all : first, writable: false, enumerable: true, configurable: true });
}
const show_names_of = (e, d) => {
	if (e.$attrs.length > 0) {
		show_name(d, get_attribute(e, 'id'));
		show_name(d, get_attribute(e, 'name'));
	}
};
const with_names = ['embed', 'form', 'iframe', 'img', 'object'];
for (const tag of with_names) {
	const at_insert = insert_steps[tag],
		at_remove = remove_steps[tag],
		at_attribute = attribute_steps[tag];
	insert_steps[tag] = (e, connected, parent) => {
		at_insert?.(e, connected, parent);
		if (connected && root_of(e).$node === 9) show_names_of(e, root_of(e));
	};
	remove_steps[tag] = (e, connected, parent, itself, after) => {
		at_remove?.(e, connected, parent, itself, after);
		if (connected && root_of(parent).$node === 9) show_names_of(e, root_of(parent));
	};
	attribute_steps[tag] = (e, local, old, value) => {
		at_attribute?.(e, local, old, value);
		if ((local === 'name' || local === 'id') && root_of(e).$node === 9) {
			const d = root_of(e);
			show_name(d, old);
			show_names_of(e, d);
		}
	};
}

const window_functions = {
	queueMicrotask(callback) {
		if (!$isCallable(callback)) type_failure("parameter 1 is not of type 'Function'.");
		$job(() => {
			callback();
		});
	},
	...frame_functions,
	requestIdleCallback(callback, options) {
		if (!$isCallable(callback))
			type_failure("Failed to execute 'requestIdleCallback' on 'Window': parameter 1 is not of type 'Function'.");
		const wait = ulong(dictionary(options).timeout ?? 0),
			id = (page.idle_count = $next(page.idle_count, 1)),
			item = { __proto__: null, id, f: callback, limit: wait > 0 ? ($seen(CLOCK), elapsed() + wait) : undefined };
		$push(page.idle, item);
		start_timer(try_idle, 1, [], false).idle = 'now';
		if (wait > 0)
			start_timer(
				() => {
					const at = place_of(page.idle, item);
					if (at >= 0) {
						take_out(page.idle, at);
						run_idle(item, true);
					}
				},
				wait,
				[],
				false
			).idle = 'late';
		return id;
	},
	cancelIdleCallback(handle) {
		const id = $whole(handle);
		for (let i = 0; i < page.idle.length; i++)
			if (page.idle[i].id === id) {
				page.idle[i].f = undefined;
				take_out(page.idle, i);
				return;
			}
	},
	getComputedStyle(elt, pseudoElt) {
		const e = element_of(elt);
		let pseudo;
		if (pseudoElt !== undefined && pseudoElt !== null && text(pseudoElt) !== '' && $charCode(text(pseudoElt), 0) === 58) {
			try {
				pseudo = pseudo_target(pseudoElt);
			} catch (x) {
				if (!$isObject(x) || x.$name === undefined) throw x;
				pseudo = '::none';
			}
		}
		return new_style(computed_style, { __proto__: null, e, pseudo });
	},
	createImageBitmap(image) {
		$refuse('canvas');
	},
	getSelection() {
		$seen(SELECTION);
		return page.selection;
	},
	matchMedia(query) {
		return match_media(text(query));
	},
	postMessage(message, options, transfer) {
		const at =
			$isObject(options) && (options[$$iterator] === undefined || options[$$iterator] === null)
				? (options.targetOrigin ?? '/')
				: typeof options === 'string'
					? options
					: '/';
		const moved = transfer !== undefined ? sequence(transfer) : $isObject(options) ? transfer_in(options) : [],
			to = text(at);
		if (to !== '*' && to !== '/' && parse_url(to) === null)
			dom_error('SyntaxError', `Invalid target origin '${to}' in a call to 'postMessage'.`);
		const m = message_values(message, moved),
			here = origin_text(page_url());
		if (to !== '*' && to !== '/' && origin_text(parse_url(to)) !== here) return;
		start_timer(
			() =>
				fire(page.window, 'message', MessageEvent, false, false, {
					data: m.data,
					ports: m.ports,
					origin: here,
					source: page.window
				}),
			0,
			[],
			false
		);
	},
	scroll(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(null, arguments, false));
	},
	scrollTo(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(null, arguments, false));
	},
	scrollBy(x = undefined, y = undefined) {
		return scroll_steps(() => scroll_element(null, arguments, true));
	},
	alert(message) {
		$refuse('dialogs of the browser');
	},
	confirm(message) {
		$refuse('dialogs of the browser');
	},
	prompt(message) {
		$refuse('dialogs of the browser');
	},
	print() {
		$refuse('dialogs of the browser');
	},
	open() {
		$refuse('frame');
	},
	close() {
		leaving();
	},
	stop() {},
	focus() {},
	blur() {},
	captureEvents() {},
	releaseEvents() {},
	moveTo(x, y) {},
	moveBy(x, y) {},
	resizeTo(x, y) {},
	resizeBy(x, y) {},
	fetch(input, init) {
		return $count(arguments) < 1
			? new_rejected(new TypeError("Failed to execute 'fetch' on 'Window': 1 argument required, but only 0 present."))
			: fetch_address(input, init);
	}
};
for (const name of ['requestIdleCallback', 'getComputedStyle', 'postMessage']) $define(window_functions[name], 'length', 1, 4);
for (const name of ['scroll', 'scrollTo', 'scrollBy', 'alert', 'confirm', 'prompt'])
	$define(window_functions[name], 'length', 0, 4);
for (const name in window_functions) if (name !== 'fetch' && window_functions[name].length > 0) $needs(window_functions[name]);
/** What browsers had for search engines once. It does nothing. */
const an_external = (x) => ($isObject(x) && x.$external === true ? x : illegal());
const External = new_interface('External', null, null, {
	AddSearchProvider() {
		an_external(this);
	},
	IsSearchProviderInstalled() {
		an_external(this);
	}
});
const BarProp = new_interface('BarProp', null, null, {
	get visible() {
		return this.$bar ?? illegal();
	}
});
/** Text as a name in CSS. */
function css_escaped(s) {
	let out = '';
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i),
			digit = c >= 48 && c <= 57;
		if (c === 0) out += '\ufffd';
		else if (c < 32 || c === 127 || (digit && (i === 0 || (i === 1 && $charCode(s, 0) === 45)))) out += `\\${hex_text(c)} `;
		else if (i === 0 && c === 45 && s.length === 1) out += '\\-';
		else out += is_name_char(c) ? $char(c) : `\\${$char(c)}`;
	}
	return out;
}
const CSSNamespace = $make($$ObjectPrototype, 'Plain');
$members(CSSNamespace, {
	supports(property, value = undefined) {
		if ($count(arguments) > 1) return supports_value(text(property), text(value));
		const s = strip(text(property));
		return supports_holds(s) || (!starts_with(s, '(') && supports_holds(`(${s})`));
	},
	escape(ident) {
		return css_escaped(text(ident));
	}
});
$define(CSSNamespace.supports, 'length', 1, 4);
$define(CSSNamespace, $$toStringTag, 'CSS', 4);
