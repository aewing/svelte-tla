// Content security policies: what a page forbids itself in a <meta> element.

page.policies = [];
/** Reads what one policy says: { text, rules }, with the words after the name of each rule. */
function read_policy(all) {
	const rules = { __proto__: null },
		parts = split(all, ';');
	for (let i = 0; i < parts.length; i++) {
		const w = words(parts[i]);
		if (w.length === 0) continue;
		const name = ascii_lower(w[0]),
			values = [];
		if (rules[name] !== undefined) continue;
		for (let k = 1; k < w.length; k++) $push(values, w[k]);
		rules[name] = values;
	}
	return { __proto__: null, text: all, rules };
}
// Those that say nothing in a <meta>, those that are kept to below, and the rest that browsers know. The rest is refused, and
// not left out in silence. Any other word means nothing to a browser.
const loose_rules = set_of('report-uri report-to frame-ancestors sandbox'),
	kept_rules = set_of('require-trusted-types-for trusted-types connect-src script-src'),
	other_rules = set_of(
		'base-uri block-all-mixed-content child-src default-src fenced-frame-src font-src form-action frame-src img-src manifest-src media-src navigate-to object-src plugin-types prefetch-src referrer reflected-xss require-sri-for script-src-attr script-src-elem style-src style-src-attr style-src-elem treat-as-public-address upgrade-insecure-requests webrtc worker-src'
	);
function add_policy(e) {
	if (
		ascii_lower(get_attribute(e, 'http-equiv') ?? '') !== 'content-security-policy' ||
		e.$document !== page.document ||
		e.$parent === null ||
		!is_html(e.$parent, 'head')
	)
		return;
	const list = split(get_attribute(e, 'content') ?? '', ',');
	for (let i = 0; i < list.length; i++) {
		const p = read_policy(strip(list[i]));
		for (const name in p.rules) if (other_rules[name] === true) $refuse(`Content-Security-Policy ${name}`);
		for (const name in p.rules)
			if (kept_rules[name] === true) {
				$push(page.policies, p);
				break;
			}
	}
}
after_insert_steps.meta = (e) => {
	add_policy(e);
	meta_changed(e);
	read_language(e);
};
remove_steps.meta = meta_changed;
attribute_steps.meta = (e) => {
	meta_changed(e);
	read_language(e);
};
/** The language that a <meta> gives to a page stays when the <meta> goes. */
function read_language(e) {
	if (ascii_lower(get_attribute(e, 'http-equiv') ?? '') !== 'content-language' || root_of(e) !== e.$document) return;
	const s = get_attribute(e, 'content') ?? '';
	e.$document.$said_lang = s;
}

const SecurityPolicyViolationEvent = event_interface('SecurityPolicyViolationEvent', Event, {
	documentURI: [text, ''],
	referrer: [text, ''],
	blockedURI: [text, ''],
	violatedDirective: [text, ''],
	effectiveDirective: [text, ''],
	originalPolicy: [text, ''],
	sourceFile: [text, ''],
	sample: [text, ''],
	disposition: [text, 'enforce'],
	statusCode: [ushort, 0],
	lineNumber: [(x) => x >>> 0, 0],
	columnNumber: [(x) => x >>> 0, 0]
});
/** Tells the page that a rule was broken, in a task of its own. */
function report_policy(p, rule, blocked, sample = '', e = null) {
	const here = url_text(page_url()),
		at = $indexOf(here, '#', 0),
		address = at < 0 ? here : $sub(here, 0, at);
	start_timer(
		() =>
			fire(
				e !== null && is_connected(e) ? e : page.document,
				'securitypolicyviolation',
				SecurityPolicyViolationEvent,
				true,
				false,
				{
					__proto__: null,
					documentURI: address,
					blockedURI: blocked,
					violatedDirective: rule,
					effectiveDirective: rule,
					originalPolicy: p.text,
					sample,
					disposition: 'enforce',
					statusCode: 200,
					sourceFile: address
				},
				true
			),
		0,
		[],
		false
	);
}
/** Whether every policy lets the page ask `u`. Says so in the page if one does not. */
function may_connect(u) {
	let good = true;
	for (let i = 0; i < page.policies.length; i++) {
		const list = page.policies[i].rules['connect-src'];
		if (list === undefined) continue;
		if (list.length > 0 && !(list.length === 1 && ascii_lower(list[0]) === "'none'"))
			$refuse('Content-Security-Policy connect-src with addresses');
		good = false;
		report_policy(page.policies[i], 'connect-src', url_text(u));
	}
	return good;
}
/** What an address may be, as in 'https://*.example.com:443/folder/'. */
function source_matches(source, u) {
	const s = ascii_lower(source),
		here = page_url(),
		usual = (scheme) => (scheme === 'https' || scheme === 'wss' ? 443 : 80),
		scheme_fits = (a, b) =>
			a === b ||
			(a === 'http' && b === 'https') ||
			(a === 'ws' && (b === 'wss' || b === 'http' || b === 'https')) ||
			(a === 'wss' && b === 'https'),
		host = u.host === null ? '' : ascii_lower(url_part(u, 'hostname'));
	if (s === "'self'")
		return (
			host !== '' &&
			host === ascii_lower(url_part(here, 'hostname')) &&
			scheme_fits(here.scheme, u.scheme) &&
			((u.port ?? usual(u.scheme)) === (here.port ?? usual(here.scheme)) || (u.port === null && here.port === null))
		);
	if ($charCode(s, 0) === 39) return false;
	if (s === '*')
		return u.scheme === 'http' || u.scheme === 'https' || u.scheme === 'ws' || u.scheme === 'wss' || u.scheme === here.scheme;
	let rest = source,
		scheme = here.scheme;
	const at = $indexOf(s, '://', 0);
	if (at >= 0) {
		scheme = $sub(s, 0, at);
		rest = $sub(source, at + 3, source.length);
	} else if (ends_with(s, ':')) return scheme_fits($sub(s, 0, s.length - 1), u.scheme);
	if (host === '' || !scheme_fits(scheme, u.scheme)) return false;
	const slash = $indexOf(rest, '/', 0),
		place = ascii_lower(slash < 0 ? rest : $sub(rest, 0, slash)),
		path = slash < 0 ? '' : $sub(rest, slash, rest.length),
		colon = $indexOf(place, ':', 0),
		name = colon < 0 ? place : $sub(place, 0, colon),
		port = colon < 0 ? '' : $sub(place, colon + 1, place.length);
	if (name !== '*' && !(starts_with(name, '*.') ? ends_with(host, $sub(name, 1, name.length)) : name === host)) return false;
	const now = u.port ?? usual(u.scheme);
	if (port === '' ? now !== usual(u.scheme) : port !== '*' && +port !== now && !(+port === 80 && now === 443)) return false;
	if (path === '' || path === '/') return true;
	const asked = url_part(u, 'pathname');
	return ends_with(path, '/') ? starts_with(asked, path) : asked === path;
}
const script_sources = (p) => p.rules['script-src'];
/** What a list of sources says about code that is in the page itself. */
function inline_allowed(list, kind, source, nonce, by_parser) {
	const low = word_lowers(list);
	let strict = false;
	for (let i = 0; i < low.length; i++) {
		const hash = starts_with(low[i], "'sha256-") || starts_with(low[i], "'sha384-") || starts_with(low[i], "'sha512-"),
			is_nonce = starts_with(low[i], "'nonce-");
		if (hash || is_nonce || low[i] === "'strict-dynamic'") strict = true;
		if (is_nonce && kind === 'element' && nonce !== '' && $sub(list[i], 7, list[i].length - 1) === nonce) return true;
		if (
			hash &&
			(kind === 'element' || has(low, "'unsafe-hashes'")) &&
			keeps_integrity(bytes_of(source), $sub(list[i], 1, list[i].length - 1))
		)
			return true;
	}
	if (kind === 'element' && !by_parser && has(low, "'strict-dynamic'")) return true;
	return !strict && has(low, "'unsafe-inline'");
}
/** Whether code in the page itself may run: that of a script, of a handler in an attribute, or of an address. */
function may_run_inline(e, kind, source, nonce = '', by_parser = false) {
	let good = true;
	for (let i = 0; i < page.policies.length; i++) {
		const list = script_sources(page.policies[i]);
		if (list === undefined || inline_allowed(list, kind, source, nonce, by_parser)) continue;
		good = false;
		report_policy(
			page.policies[i],
			kind === 'attribute' ? 'script-src-attr' : 'script-src-elem',
			'inline',
			has(word_lowers(list), "'report-sample'") ? $sub(source, 0, 40) : '',
			e
		);
	}
	if (good && kind !== 'element') note_nonce('');
	return good;
}
const nonce_of = (e) => e.$nonce ?? get_attribute(e, 'nonce') ?? '';
/** Whether a script may come from an address. */
function may_load_script(e, u, integrity, by_parser) {
	let good = true;
	for (let i = 0; i < page.policies.length; i++) {
		const list = script_sources(page.policies[i]);
		if (list === undefined) continue;
		const low = word_lowers(list),
			nonce = nonce_of(e),
			dynamic = has(low, "'strict-dynamic'"),
			hashes = words(integrity);
		let fits = (nonce !== '' && has(list, `'nonce-${nonce}'`)) || (dynamic && !by_parser),
			known = hashes.length > 0;
		for (let k = 0; k < hashes.length; k++) if (!has(list, `'${hashes[k]}'`)) known = false;
		if (known) fits = true;
		if (!dynamic) for (let k = 0; k < list.length && !fits; k++) fits = source_matches(list[k], u);
		if (fits) continue;
		good = false;
		report_policy(
			page.policies[i],
			'script-src-elem',
			u.scheme === 'http' || u.scheme === 'https' ? url_text(u, false) : u.scheme
		);
	}
	return good;
}
/** Modules ask for others on their own. That is known to be allowed only if all of the page's own files are. */
function modules_allowed(nonce = '', by_parser = false) {
	for (let i = 0; i < page.policies.length; i++) {
		const list = script_sources(page.policies[i]);
		if (list === undefined) continue;
		let fits = nonce !== '' && has(list, `'nonce-${nonce}'`);
		if (has(word_lowers(list), "'strict-dynamic'")) {
			if (!fits && by_parser) return false;
			continue;
		}
		for (let k = 0; k < list.length; k++) {
			const s = ascii_lower(list[k]);
			if (s === "'self'" || s === '*' || s === `${page_url().scheme}:`) fits = true;
		}
		if (!fits) return false;
	}
	return true;
}
/** The nonce of every script that ran so far, or '' if they had different ones. Code that asks for a module hands on that of
 *  its script. */
let nonce_of_all;
const note_nonce = (nonce) => {
	nonce_of_all = nonce_of_all === undefined || nonce_of_all === nonce ? nonce : '';
};
before_import = () => {
	if (!modules_allowed(nonce_of_all)) $refuse('Content-Security-Policy script-src for modules');
};
/** Text runs as code unless a policy forbids it. One that asks for trusted values says so first. `part` is a part of the
 *  text that was a trusted value. */
before_code = (s, sink, trusted, part = undefined) => {
	const asked = trust_asked();
	let first = null,
		bad = false,
		quiet = false;
	for (let i = 0; i < page.policies.length; i++) {
		const list = script_sources(page.policies[i]);
		if (list === undefined) continue;
		const low = word_lowers(list);
		if (!has(low, "'unsafe-eval'") && !(asked.length > 0 && has(low, "'trusted-types-eval'"))) first ??= page.policies[i];
	}
	if (asked.length > 0 && !trusted && (first === null || part === undefined)) {
		const usual = page.trust.usual;
		let made;
		try {
			made = usual === null ? undefined : policy_value(usual.$policy, 'TrustedScript', s, ['TrustedScript', sink], false);
		} catch (error) {
			quiet = true;
		}
		bad = quiet || made !== s;
		if (bad && !quiet && (made === undefined || made === null)) {
			const at = sink === 'Function' ? $indexOf(s, ' anonymous(', 0) + 10 : 0;
			for (let i = 0; i < asked.length; i++)
				report_policy(asked[i], 'require-trusted-types-for', 'trusted-types-sink', `${sink}|${$sub(s, at, at + 40)}`);
		}
	}
	if (first === null) {
		if (bad)
			throw new EvalError("Evaluating a string as JavaScript violates this document's Trusted Type assignment requirements.");
		return;
	}
	const said = `script-src ${joined(script_sources(first), ' ')}`;
	if (!bad) report_code(asked, part ?? s);
	throw new EvalError(
		`Evaluating a string as JavaScript violates the following Content Security Policy directive because 'unsafe-eval' is not an allowed source of script: ${said}".\n`
	);
};
/** Tells of each policy that forbids text as code. Gives whether there was one. */
function report_code(asked, s) {
	let some = false;
	for (let i = 0; i < page.policies.length; i++) {
		const list = script_sources(page.policies[i]);
		if (list === undefined) continue;
		const low = word_lowers(list);
		if (has(low, "'unsafe-eval'") || (asked.length > 0 && has(low, "'trusted-types-eval'"))) continue;
		some = true;
		report_policy(page.policies[i], 'script-src', 'eval', has(low, "'report-sample'") ? $sub(s, 0, 40) : '');
	}
	return some;
}
before_timer = (f, name) => !report_code(trust_asked(), script_value(f, `Window ${name}`));
/** Whether the code in an address may run. */
function may_run_address(s) {
	if (!may_run_inline(null, 'address', s)) return false;
	const at = $indexOf(s, ':', 0) + 1;
	page.trust.told = false;
	try {
		const code = percent_decoded($sub(s, at, s.length)),
			made = trusted_value('TrustedScript', code, 'Location href');
		// What a default policy makes of it has to be an address again.
		if (made === code || parse_url(`javascript:${made}`) !== null) return true;
		report_sink(code);
	} catch (error) {
		// Chrome says nothing if that policy throws. The other browsers do.
		$seen(BROWSER);
		if (!page.trust.told && page.tells_failed) report_sink(percent_decoded($sub(s, at, s.length)));
	}
	return false;
}
page.tells_failed = true;
const report_sink = (code) => {
	const asked = trust_asked();
	for (let i = 0; i < asked.length; i++)
		report_policy(asked[i], 'require-trusted-types-for', 'trusted-types-sink', `Location href|${$sub(code, 0, 40)}`);
};
/** The policies that ask for trusted values. */
function trust_asked() {
	const out = [];
	for (let i = 0; i < page.policies.length; i++) {
		const list = page.policies[i].rules['require-trusted-types-for'];
		if (list !== undefined && has(word_lowers(list), "'script'")) $push(out, page.policies[i]);
	}
	return out;
}
const word_lowers = (list) => {
	const out = [];
	for (let i = 0; i < list.length; i++) $push(out, ascii_lower(list[i]));
	return out;
};
/** Whether a policy of trusted types may have this name. */
function may_name(name) {
	let good = true;
	for (let i = 0; i < page.policies.length; i++) {
		const list = page.policies[i].rules['trusted-types'];
		if (
			list === undefined ||
			((has(list, name) || has(list, '*')) && (!has(page.trust.made, name) || has(word_lowers(list), "'allow-duplicates'")))
		)
			continue;
		good = false;
		report_policy(page.policies[i], 'trusted-types', 'trusted-types-policy', $sub(name, 0, 40));
	}
	return good;
}

// Sockets, which are refused unless the page's own policy forbids them first.

const CloseEvent = event_interface('CloseEvent', Event, { wasClean: [(x) => !!x, false], code: [ushort, 0], reason: [text, ''] });
const WebSocket = new_interface(
	'WebSocket',
	EventTarget,
	function (url, protocols = undefined) {
		const u = parse_url(well_formed(url), parse_url(base_url(page.document)));
		if (u !== null) {
			if (u.scheme === 'http') u.scheme = 'ws';
			else if (u.scheme === 'https') u.scheme = 'wss';
		}
		if (u === null || (u.scheme !== 'ws' && u.scheme !== 'wss') || u.fragment !== null)
			dom_error('SyntaxError', `Failed to construct 'WebSocket': The URL '${url}' is invalid.`);
		if (may_connect(u)) $refuse('network');
		const w = new_target(proto_for(this, WebSocket));
		w.$socket = { __proto__: null, url: url_text(u), state: 0 };
		start_timer(
			() => {
				w.$socket.state = 3;
				fire(w, 'error');
				fire(w, 'close', CloseEvent, false, false, { __proto__: null, wasClean: false, code: 1006, reason: '' });
			},
			0,
			[],
			false
		);
		return w;
	},
	{
		get url() {
			return a_socket(this).url;
		},
		get readyState() {
			return a_socket(this).state;
		},
		get bufferedAmount() {
			a_socket(this);
			return 0;
		},
		get extensions() {
			a_socket(this);
			return '';
		},
		get protocol() {
			a_socket(this);
			return '';
		},
		get binaryType() {
			return a_socket(this).kind ?? 'blob';
		},
		set binaryType(x) {
			const s = a_socket(this);
			x = text(x);
			if (x === 'blob' || x === 'arraybuffer') s.kind = x;
		},
		close(code = undefined, reason = undefined) {
			a_socket(this);
		},
		send(data) {
			if (a_socket(this).state === 0)
				dom_error('InvalidStateError', "Failed to execute 'send' on 'WebSocket': Still in CONNECTING state.");
		}
	}
);
const a_socket = (x) => ($isObject(x) && x.$socket !== undefined ? x.$socket : illegal());
constants(WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
add_handlers(WebSocket.prototype, 'open error close message');
