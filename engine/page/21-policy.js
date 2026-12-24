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
// Those that say nothing in a <meta>, and those that are kept to below. All others are refused, and not left out in silence.
const loose_rules = set_of('report-uri report-to frame-ancestors sandbox'),
	kept_rules = set_of('require-trusted-types-for trusted-types connect-src');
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
		for (const name in p.rules)
			if (loose_rules[name] !== true && kept_rules[name] !== true) $refuse(`Content-Security-Policy ${name}`);
		for (const name in p.rules)
			if (loose_rules[name] !== true) {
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
function report_policy(p, rule, blocked, sample = '') {
	const here = url_text(page_url()),
		at = $indexOf(here, '#', 0),
		address = at < 0 ? here : $sub(here, 0, at);
	start_timer(
		() =>
			fire(
				page.document,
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
