// Asking for something at an address: fetch and XMLHttpRequest, and the headers, requests and responses they work with.
//
// What an address gives is an input. `page.answers(url, request)` gives { status, type, text } or { status, type, bytes }.
// It gives null if nobody says what is there, and that is refused. Only `blob:` and `data:` need no one to say it.

page.answers = undefined;
function blob_at(u) {
	const address = url_text(u),
		cut = $indexOf(address, '#', 0),
		key = cut < 0 ? address : $sub(address, 0, cut);
	for (let i = 0; i < page.blobs.length; i++) if (page.blobs[i][0] === key) return page.blobs[i][1];
	return undefined;
}
/** A request keeps the blob of its address, also when the address is taken back. */
const with_blob = (u) => {
	if (u !== null && u.scheme === 'blob') u.blob = blob_at(u);
	return u;
};
function ask_address(u, method) {
	if (!may_connect(u)) return undefined;
	if (u.scheme === 'blob') {
		if (method !== 'GET') return undefined;
		const b = u.blob ?? blob_at(u);
		return b === undefined ? undefined : { __proto__: null, status: 200, type: b.$media, bytes: b.$bytes, text: undefined };
	}
	if (u.scheme === 'data') return read_data_address(u);
	if (u.scheme !== 'http' && u.scheme !== 'https') return undefined;
	return page.answers?.(u, method) ?? $refuse('network');
}
/** What a `data:` address holds, or undefined. */
function read_data_address(u) {
	const all = url_path(u) + (u.query === null ? '' : `?${u.query}`),
		cut = $indexOf(all, ',', 0);
	if (cut < 0) return undefined;
	let type = strip($sub(all, 0, cut)),
		bytes = decoded_bytes($sub(all, cut + 1, all.length));
	const parts = split(type, ';');
	if (parts.length > 1 && ascii_lower(strip(parts[parts.length - 1])) === 'base64') {
		$setLength(parts, parts.length - 1);
		type = joined(parts, ';');
		let s = '';
		for (let i = 0; i < bytes.length; i++) s += $char(bytes[i]);
		try {
			s = data_functions.atob(s);
		} catch {
			return undefined;
		}
		bytes = [];
		for (let i = 0; i < s.length; i++) $push(bytes, $charCode(s, i));
	}
	if ($sub(type, 0, 1) === ';') type = `text/plain${type}`;
	return {
		__proto__: null,
		status: 200,
		type: $indexOf(type, '/', 0) > 0 ? type : 'text/plain;charset=US-ASCII',
		bytes,
		text: undefined
	};
}
const decoded_bytes = (s) => {
	const out = [];
	for (let i = 0; i < s.length; i++) {
		const n = $charCode(s, i) === 37 ? hex_value($sub(s, i + 1, i + 3)) : -1;
		if (n >= 0) {
			$push(out, n);
			i += 2;
		} else
			each_byte($sub(s, i, i + 1), (b) => {
				$push(out, b);
			});
	}
	return out;
};
const hex_value = (s) => {
	if (s.length !== 2) return -1;
	let n = 0;
	for (let i = 0; i < 2; i++) {
		const c = $charCode(s, i) | 32,
			d = $charCode(s, i);
		if (d >= 48 && d <= 57) n = n * 16 + d - 48;
		else if (c >= 97 && c <= 102) n = n * 16 + c - 87;
		else return -1;
	}
	return n;
};

// Headers

const token_marks = "!#$%&'*+-.^_`|~";
function is_token(s) {
	if (s === '') return false;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (!(is_ascii_letter(c) || (c >= 48 && c <= 57) || $indexOf(token_marks, $sub(s, i, i + 1), 0) >= 0)) return false;
	}
	return true;
}
/** Text whose units are bytes. */
function byte_string(x) {
	const s = text(x);
	for (let i = 0; i < s.length; i++)
		if ($charCode(s, i) > 255)
			type_failure(
				`Cannot convert argument to a ByteString because the character at index ${i} has a value of ${$charCode(s, i)} which is greater than 255.`
			);
	return s;
}
const is_blank = (c) => c === 9 || c === 10 || c === 13 || c === 32;
function header_value(x) {
	const s = byte_string(x);
	let from = 0,
		to = s.length;
	while (from < to && is_blank($charCode(s, from))) from++;
	while (to > from && is_blank($charCode(s, to - 1))) to--;
	const v = $sub(s, from, to);
	for (let i = 0; i < v.length; i++) {
		const c = $charCode(v, i);
		if (c === 0 || c === 10 || c === 13) type_failure('Invalid value');
	}
	return v;
}
const header_name = (x) => {
	const s = byte_string(x);
	if (!is_token(s)) type_failure('Invalid name');
	return ascii_lower(s);
};
const own_headers = set_of(
	'accept-charset accept-encoding access-control-request-headers access-control-request-method access-control-request-private-network connection content-length cookie cookie2 date dnt expect host keep-alive origin referer set-cookie te trailer transfer-encoding upgrade via'
);
const method_headers = set_of('x-http-method x-http-method-override x-method-override');
/** Headers that belong to the browser. A page cannot send them. */
function browser_header(name, value) {
	if (own_headers[name] === true || starts_with(name, 'proxy-') || starts_with(name, 'sec-')) return true;
	if (method_headers[name] !== true) return false;
	const all = split(value, ',');
	for (let i = 0; i < all.length; i++) if (has(['connect', 'trace', 'track'], ascii_lower(strip(all[i])))) return true;
	return false;
}
const simple_types = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
const essence = (type) => ascii_lower(strip(split(type, ';')[0]));
const simple_header = (name, value) =>
	value.length <= 128 &&
	(name === 'accept' ||
		name === 'accept-language' ||
		name === 'content-language' ||
		(name === 'content-type' && has(simple_types, essence(value))));
const headers_of = (x) => ($isObject(x) && x.$fields !== undefined ? x : illegal());
const new_headers = (fields, guard) => {
	const h = $make(Headers.prototype, 'Plain');
	h.$fields = fields;
	h.$guard = guard;
	return h;
};
const field = (fields, name) => {
	let out = null;
	for (let i = 0; i < fields.length; i++)
		if (fields[i][0] === name) out = out === null ? fields[i][1] : `${out}, ${fields[i][1]}`;
	return out;
};
/** Whether the headers may be changed like this. Some changes are passed over in silence. */
function may_change(h, name, value) {
	if (h.$guard === 'immutable') type_failure('Headers are immutable');
	if (h.$guard === 'request' || h.$guard === 'no-cors')
		return !browser_header(name, value) && (h.$guard === 'request' || simple_header(name, value));
	return h.$guard !== 'response' || (name !== 'set-cookie' && name !== 'set-cookie2');
}
function add_header(h, name, value) {
	value = header_value(value);
	name = header_name(name);
	if (may_change(h, name, value)) $push(h.$fields, [name, value]);
}
function fill_headers(h, init) {
	if (!$isObject(init))
		type_failure("The provided value is not of type '(record<ByteString, ByteString> or sequence<sequence<ByteString>>)'.");
	const f = init[$$iterator];
	if (f !== undefined && f !== null) {
		const list = sequence(init, (x) => sequence(x, byte_string));
		for (let i = 0; i < list.length; i++) {
			if (list[i].length !== 2) type_failure('Invalid value');
			add_header(h, list[i][0], list[i][1]);
		}
		return;
	}
	const names = $ownKeys(init),
		found = [];
	for (let i = 0; i < names.length; i++) {
		const d = $getOwn(init, names[i]);
		if (d !== undefined && d.enumerable) {
			const name = byte_string(names[i]);
			$push(found, [name, byte_string(init[names[i]])]);
		}
	}
	for (let i = 0; i < found.length; i++) add_header(h, found[i][0], found[i][1]);
}
/** In the order of their names, each name once, apart from cookies. */
function sorted_headers(h) {
	const out = [],
		all = headers_of(h).$fields;
	for (let i = 0; i < all.length; i++) {
		const name = all[i][0],
			value = all[i][1];
		let at = 0;
		while (at < out.length && out[at][0] <= name) at++;
		if (name !== 'set-cookie' && at > 0 && out[at - 1][0] === name) out[at - 1][1] = `${out[at - 1][1]}, ${value}`;
		else put_in(out, at, [name, value]);
	}
	return out;
}
const Headers = new_interface(
	'Headers',
	null,
	function (init = undefined) {
		const h = new_headers([], 'none');
		$setProto(h, proto_for(this, Headers));
		if (init !== undefined) fill_headers(h, init);
		return h;
	},
	{
		append(name, value) {
			add_header(headers_of(this), name, value);
		},
		delete(name) {
			const h = headers_of(this);
			name = header_name(name);
			if (!may_change(h, name, '')) return;
			const left = [];
			for (let i = 0; i < h.$fields.length; i++) if (h.$fields[i][0] !== name) $push(left, h.$fields[i]);
			h.$fields = left;
		},
		get(name) {
			return field(headers_of(this).$fields, header_name(name));
		},
		getSetCookie() {
			const all = headers_of(this).$fields,
				out = [];
			for (let i = 0; i < all.length; i++) if (all[i][0] === 'set-cookie') $push(out, all[i][1]);
			return out;
		},
		has(name) {
			return field(headers_of(this).$fields, header_name(name)) !== null;
		},
		set(name, value) {
			const h = headers_of(this),
				out = [];
			value = header_value(value);
			name = header_name(name);
			if (!may_change(h, name, value)) return;
			let found = false;
			for (let i = 0; i < h.$fields.length; i++) {
				if (h.$fields[i][0] !== name) $push(out, h.$fields[i]);
				else if (!found) {
					found = true;
					$push(out, [name, value]);
				}
			}
			if (!found) $push(out, [name, value]);
			h.$fields = out;
		}
	}
);
pair_iteration(Headers, 'Headers', sorted_headers);

// Bodies. Text is kept as text until somebody asks for its bytes.

function read_body(x) {
	if (is_blob(x)) return { __proto__: null, text: undefined, bytes: x.$bytes, type: x.$media === '' ? null : x.$media };
	if (is_bytes(x)) return { __proto__: null, text: undefined, bytes: bytes_in(x), type: null };
	if (is_form_data(x)) $refuse('forms in bodies');
	if ($isObject(x) && x.$pairs !== undefined && x.$about !== undefined)
		return {
			__proto__: null,
			text: write_form(x.$pairs),
			bytes: undefined,
			type: 'application/x-www-form-urlencoded;charset=UTF-8'
		};
	return { __proto__: null, text: well_formed(x), bytes: undefined, type: 'text/plain;charset=UTF-8' };
}
const body_bytes = (b) => (b === null ? [] : (b.bytes ?? bytes_of(b.text)));
const body_text = (b) =>
	b === null
		? ''
		: b.text !== undefined
			? $charCode(b.text, 0) === 0xfeff
				? $sub(b.text, 1, b.text.length)
				: b.text
			: decode_bytes('utf-8', b.bytes, false, false);
const holder_of = (x) => ($isObject(x) && x.$body !== undefined ? x : illegal());
/** Uses up the body of a request or a response, and gives a promise of what `make` makes of it. */
function use_body(x, make) {
	let h;
	try {
		h = holder_of(x);
		if (h.$used) type_failure('body stream already read');
	} catch (e) {
		return new_rejected(e);
	}
	if (h.$body !== null) h.$used = true;
	return later(() => make(h.$body, h));
}
const body_members = () => ({
	get body() {
		return holder_of(this).$body === null ? null : $refuse('streams');
	},
	get bodyUsed() {
		return holder_of(this).$used;
	},
	arrayBuffer() {
		return use_body(this, (b) => buffer_from(body_bytes(b)));
	},
	blob() {
		return use_body(this, (b, h) =>
			new_blob(Blob.prototype, body_bytes(b), media_type(field(h.$headers.$fields, 'content-type') ?? ''))
		);
	},
	bytes() {
		return use_body(this, (b) => uint8_from(body_bytes(b)));
	},
	formData() {
		return use_body(this, (b, h) => {
			const type = essence(field(h.$headers.$fields, 'content-type') ?? '');
			if (type === 'multipart/form-data') $refuse('forms in bodies');
			return type === 'application/x-www-form-urlencoded'
				? new_form_data(read_form(b === null ? '' : (b.text ?? decode_bytes('utf-8', b.bytes, false, true))))
				: type_failure('Failed to fetch');
		});
	},
	json() {
		return use_body(this, (b) => $parseJson(body_text(b), false));
	},
	text() {
		return use_body(this, body_text);
	}
});

// Requests

const usual_methods = set_of('DELETE GET HEAD OPTIONS POST PUT PATCH');
function method_name(x) {
	const s = byte_string(x),
		upper = ascii_upper(s);
	if (!is_token(s)) type_failure(`'${s}' is not a valid HTTP method.`);
	if (upper === 'CONNECT' || upper === 'TRACE' || upper === 'TRACK') type_failure(`'${s}' HTTP method is unsupported.`);
	return usual_methods[upper] === true && upper !== 'PATCH' ? upper : s;
}
const request_words = {
	__proto__: null,
	mode: ['same-origin', 'no-cors', 'cors', 'navigate'],
	credentials: ['omit', 'same-origin', 'include'],
	cache: ['default', 'no-store', 'reload', 'no-cache', 'force-cache', 'only-if-cached'],
	redirect: ['follow', 'error', 'manual'],
	referrerPolicy: [
		'',
		'no-referrer',
		'no-referrer-when-downgrade',
		'same-origin',
		'origin',
		'strict-origin',
		'origin-when-cross-origin',
		'strict-origin-when-cross-origin',
		'unsafe-url'
	]
};
const request_of = (x) => ($isObject(x) && x.$request !== undefined ? x : illegal());
function new_request(proto, input, init) {
	const from = $isObject(input) && input.$request !== undefined ? input : null,
		r = $make(proto, 'Plain');
	init = dictionary(init);
	const old = from === null ? null : from.$request,
		q = {
			__proto__: null,
			url: undefined,
			method: old?.method ?? 'GET',
			mode: old?.mode ?? 'cors',
			credentials: old?.credentials ?? 'same-origin',
			cache: old?.cache ?? 'default',
			redirect: old?.redirect ?? 'follow',
			referrerPolicy: old?.referrerPolicy ?? '',
			referrer: old?.referrer ?? 'about:client',
			integrity: old?.integrity ?? '',
			keepalive: old?.keepalive ?? false
		};
	if (from !== null) q.url = old.url;
	else {
		const s = well_formed(input),
			u = with_blob(parse_url(s, page.document === undefined ? null : parse_url(base_url(page.document))));
		if (u === null) type_failure(`Failed to parse URL from ${s}`);
		if (u.username !== '' || u.password !== '')
			type_failure(`Request cannot be constructed from a URL that includes credentials: ${s}`);
		q.url = u;
	}
	for (const key in request_words)
		if (init[key] !== undefined) q[key] = one_of(text(init[key]), request_words[key], `Request${upper_first(key)}`);
	if (init.mode !== undefined && q.mode === 'navigate')
		type_failure("Cannot construct a Request with a RequestInit whose mode member is set as 'navigate'.");
	if (q.cache === 'only-if-cached' && q.mode !== 'same-origin')
		type_failure("'only-if-cached' can be set only with 'same-origin' mode");
	if (init.integrity !== undefined) q.integrity = text(init.integrity);
	if (init.keepalive !== undefined) q.keepalive = !!init.keepalive;
	if (init.referrer !== undefined) {
		const s = well_formed(init.referrer),
			u = s === '' ? null : parse_url(s, page.document === undefined ? null : parse_url(base_url(page.document)));
		if (s !== '' && u === null) type_failure(`Referrer '${s}' is not a valid URL.`);
		q.referrer =
			s === ''
				? ''
				: url_text(u) === 'about:client' || (page.document !== undefined && page.document.$origin !== origin_text(u))
					? 'about:client'
					: url_text(u);
	}
	if (init.method !== undefined) q.method = method_name(init.method);
	if (q.mode === 'no-cors' && q.method !== 'GET' && q.method !== 'HEAD' && q.method !== 'POST')
		type_failure(`'${q.method}' is unsupported in no-cors mode.`);
	const followed = init.signal !== undefined ? init.signal : from === null ? null : from.$signal;
	r.$signal = signal_from(followed === null ? [] : [signal_of(followed)]);
	r.$request = q;
	r.$headers = new_headers([], q.mode === 'no-cors' ? 'no-cors' : 'request');
	if (init.headers !== undefined) fill_headers(r.$headers, init.headers);
	else if (from !== null) r.$headers.$fields = copy(from.$headers.$fields);
	const body = init.body === undefined || init.body === null ? null : read_body(init.body),
		kept = body === null && init.body === undefined && from !== null ? from.$body : null;
	if ((body !== null || kept !== null) && (q.method === 'GET' || q.method === 'HEAD'))
		type_failure('Request with GET/HEAD method cannot have body.');
	if (body !== null && body.type !== null && field(r.$headers.$fields, 'content-type') === null)
		add_header(r.$headers, 'Content-Type', body.type);
	if (kept !== null) {
		if (from.$used) type_failure('Cannot construct a Request with a Request object that has already been used.');
		from.$used = true;
	}
	r.$body = body ?? kept;
	r.$used = false;
	return r;
}
const Request = new_interface(
	'Request',
	null,
	function (input, init = undefined) {
		return new_request(proto_for(this, Request), input, init);
	},
	{
		get method() {
			return request_of(this).$request.method;
		},
		get url() {
			return url_text(request_of(this).$request.url);
		},
		get headers() {
			return request_of(this).$headers;
		},
		get destination() {
			request_of(this);
			return '';
		},
		get referrer() {
			return request_of(this).$request.referrer;
		},
		get referrerPolicy() {
			return request_of(this).$request.referrerPolicy;
		},
		get mode() {
			return request_of(this).$request.mode;
		},
		get credentials() {
			return request_of(this).$request.credentials;
		},
		get cache() {
			return request_of(this).$request.cache;
		},
		get redirect() {
			return request_of(this).$request.redirect;
		},
		get integrity() {
			return request_of(this).$request.integrity;
		},
		get keepalive() {
			return request_of(this).$request.keepalive;
		},
		get signal() {
			return request_of(this).$signal;
		},
		get duplex() {
			request_of(this);
			return 'half';
		},
		get isHistoryNavigation() {
			request_of(this);
			return false;
		},
		get targetAddressSpace() {
			request_of(this);
			return 'unknown';
		},
		clone() {
			const r = request_of(this);
			if (r.$used) type_failure('Request body is already used');
			const c = new_request(Request.prototype, url_text(r.$request.url), { signal: r.$signal });
			c.$request = r.$request;
			c.$headers = new_headers(copy(r.$headers.$fields), r.$headers.$guard);
			c.$body = r.$body;
			return c;
		}
	},
	1
);
$members(Request.prototype, body_members());

// Responses

const response_of = (x) => ($isObject(x) && x.$response !== undefined ? x : illegal());
const bodiless = [101, 103, 204, 205, 304];
function new_response(proto, body, fields, guard, status, message, kind, url) {
	const r = $make(proto, 'Plain');
	r.$response = { __proto__: null, status, message, kind, url };
	r.$headers = new_headers(fields, guard);
	r.$body = body;
	r.$used = false;
	return r;
}
function make_response(proto, body, init) {
	init = dictionary(init);
	const status = init.status === undefined ? 200 : ushort(init.status),
		message = init.statusText === undefined ? '' : byte_string(init.statusText);
	if (status < 200 || status > 599)
		$rangeError(`Failed to construct 'Response': The status provided (${status}) is outside the range [200, 599].`);
	for (let i = 0; i < message.length; i++) {
		const c = $charCode(message, i);
		if (c !== 9 && (c < 32 || c === 127)) type_failure('Invalid statusText');
	}
	const r = new_response(proto, null, [], 'response', status, message, 'default', null);
	if (init.headers !== undefined) fill_headers(r.$headers, init.headers);
	if (body !== null) {
		if (has(bodiless, status)) type_failure('Response with null body status cannot have body');
		r.$body = body;
		if (body.type !== null && field(r.$headers.$fields, 'content-type') === null)
			add_header(r.$headers, 'Content-Type', body.type);
	}
	return r;
}
const Response = new_interface(
	'Response',
	null,
	function (body = null, init = undefined) {
		return make_response(proto_for(this, Response), body === null ? null : read_body(body), init);
	},
	{
		get type() {
			return response_of(this).$response.kind;
		},
		get url() {
			const u = response_of(this).$response.url;
			return u === null ? '' : split(url_text(u), '#')[0];
		},
		get redirected() {
			response_of(this);
			return false;
		},
		get status() {
			return response_of(this).$response.status;
		},
		get ok() {
			const s = response_of(this).$response.status;
			return s >= 200 && s < 300;
		},
		get statusText() {
			return response_of(this).$response.message;
		},
		get headers() {
			return response_of(this).$headers;
		},
		clone() {
			const r = response_of(this),
				q = r.$response;
			if (r.$used) type_failure('Response body is already used');
			return new_response(
				Response.prototype,
				r.$body,
				copy(r.$headers.$fields),
				r.$headers.$guard,
				q.status,
				q.message,
				q.kind,
				q.url
			);
		}
	}
);
$members(Response.prototype, body_members());
$members(Response, {
	error() {
		return new_response(Response.prototype, null, [], 'immutable', 0, '', 'error', null);
	},
	redirect(url, status = 302) {
		const u = parse_url(well_formed(url), page.document === undefined ? null : parse_url(base_url(page.document))),
			n = ushort(status);
		if (u === null) type_failure(`Failed to parse URL from ${url}`);
		if (!has([301, 302, 303, 307, 308], n)) $rangeError('Invalid status code');
		return new_response(Response.prototype, null, [['location', url_text(u)]], 'immutable', n, '', 'default', null);
	},
	json(data, init = undefined) {
		const s = $call(json_stringify, undefined, data);
		if (s === undefined) type_failure('The data is not JSON serializable');
		return make_response(Response.prototype, { __proto__: null, text: s, bytes: undefined, type: 'application/json' }, init);
	}
});

const json_stringify = JSON.stringify;
const no_answer = () => new TypeError('Failed to fetch');
function fetch_address(input, init) {
	let r;
	try {
		r = new_request(Request.prototype, input, init);
	} catch (e) {
		return new_rejected(e);
	}
	const signal = r.$signal,
		p = new_promise();
	if (signal.$aborted) return new_rejected(signal.$reason);
	let over = false;
	on_abort(signal, () => {
		if (!over) {
			over = true;
			p.reject(signal.$reason);
		}
	});
	const answer = ask_address(r.$request.url, r.$request.method);
	if (answer !== undefined) note_file(r.$request.url, 'fetch');
	start_timer(
		() => {
			if (over) return;
			over = true;
			if (answer === undefined) {
				p.reject(no_answer());
				$checkpoint();
				return;
			}
			p.resolve(
				new_response(
					Response.prototype,
					{ __proto__: null, text: answer.text, bytes: answer.bytes, type: answer.type },
					[['content-type', answer.type]],
					'immutable',
					answer.status,
					answer.status === 200 ? 'OK' : '',
					'basic',
					r.$request.url
				)
			);
			$checkpoint();
		},
		0,
		[],
		false
	);
	return p.promise;
}

// XMLHttpRequest

const XMLHttpRequestEventTarget = new_interface('XMLHttpRequestEventTarget', EventTarget, null, {});
add_handlers(XMLHttpRequestEventTarget.prototype, 'loadstart progress abort error load timeout loadend');
const XMLHttpRequestUpload = new_interface('XMLHttpRequestUpload', XMLHttpRequestEventTarget, null, {});
const xhr_of = (x) => ($isObject(x) && x.$ask !== undefined ? x : illegal());
const response_types = ['', 'arraybuffer', 'blob', 'document', 'json', 'text'];
const xhr_state = (x, n) => {
	x.$ask.state = n;
	fire(x, 'readystatechange');
};
const xhr_type = (q) => q.forced ?? q.answer?.type ?? 'text/xml';
/** The encoding that a media type names. */
function charset_in(type) {
	const parts = split(type, ';');
	for (let i = 1; i < parts.length; i++) {
		const p = strip(parts[i]);
		if (starts_with(ascii_lower(p), 'charset=')) {
			let v = $sub(p, 8, p.length);
			if ($charCode(v, 0) === 34) v = $sub(v, 1, v.length - (ends_with(v, '"') ? 1 : 0));
			return encoding_name(v);
		}
	}
	return undefined;
}
const xhr_body = (q) => ({ __proto__: null, text: q.answer.text, bytes: q.answer.bytes });
const xhr_text = (q) => {
	const b = xhr_body(q),
		enc = charset_in(xhr_type(q));
	return enc === undefined || enc === 'utf-8' ? body_text(b) : decode_bytes(enc, body_bytes(b), false, false);
};
function xhr_document(q) {
	const type = essence(xhr_type(q));
	if (type === 'text/html') {
		if (q.type === '') return null;
		const b = body_bytes(xhr_body(q)),
			mark = marked_encoding(b),
			// The bytes as characters, one for each.
			plain = decode_bytes('windows-1252', b, false, false),
			encoding = known_encoding(mark ?? charset_in(xhr_type(q)) ?? declared_encoding(plain) ?? 'utf-8'),
			d = parse_document(decode_bytes(encoding, b, false, false), false);
		d.$encoding = encoding;
		d.$url = url_text(q.url);
		return d;
	}
	if (type !== 'text/xml' && type !== 'application/xml' && !ends_with(type, '+xml')) return null;
	const d = parse_xml_document(xhr_text(q), type);
	if (tags_in(d, 'parsererror').length > 0) return null;
	d.$url = url_text(q.url);
	return d;
}
const tags_in = (d, name) => {
	const out = [];
	for (let n = d; n !== null; n = following(n, d)) if (n.$node === 1 && n.$local === name) $push(out, n);
	return out;
};
const XMLHttpRequest = new_interface(
	'XMLHttpRequest',
	XMLHttpRequestEventTarget,
	function () {
		const x = new_target(proto_for(this, XMLHttpRequest));
		x.$ask = {
			__proto__: null,
			state: 0,
			method: '',
			url: null,
			wait: true,
			fields: [],
			type: '',
			forced: undefined,
			answer: undefined,
			sent: false,
			turn: 0,
			limit: 0,
			credentials: false,
			made: undefined,
			upload: new_target(XMLHttpRequestUpload.prototype)
		};
		return x;
	},
	{
		get readyState() {
			return xhr_of(this).$ask.state;
		},
		open(method, url, wait = true, user = null, password = null) {
			const q = xhr_of(this).$ask,
				s = byte_string(method),
				upper = ascii_upper(s);
			if (!is_token(s))
				dom_error('SyntaxError', `Failed to execute 'open' on 'XMLHttpRequest': '${s}' is not a valid HTTP method.`);
			if (upper === 'CONNECT' || upper === 'TRACE' || upper === 'TRACK')
				dom_error('SecurityError', `Failed to execute 'open' on 'XMLHttpRequest': '${s}' HTTP method is unsupported.`);
			const u = with_blob(parse_url(well_formed(url), parse_url(base_url(page.document))));
			if (u === null) dom_error('SyntaxError', "Failed to execute 'open' on 'XMLHttpRequest': Invalid URL");
			wait = $count(arguments) < 3 || !!wait;
			if (!wait && (q.limit !== 0 || q.type !== ''))
				dom_error(
					'InvalidAccessError',
					"Failed to execute 'open' on 'XMLHttpRequest': Synchronous requests from a document must not set a response type."
				);
			q.turn = $next(q.turn, 1);
			q.method = usual_methods[upper] === true && upper !== 'PATCH' ? upper : s;
			q.url = u;
			q.wait = wait;
			q.fields = [];
			q.answer = undefined;
			q.made = undefined;
			q.sent = false;
			if (q.state !== 1) xhr_state(this, 1);
		},
		setRequestHeader(name, value) {
			const q = xhr_of(this).$ask;
			if (q.state !== 1 || q.sent)
				dom_error(
					'InvalidStateError',
					"Failed to execute 'setRequestHeader' on 'XMLHttpRequest': The object's state must be OPENED."
				);
			const s = byte_string(name);
			let v;
			try {
				v = header_value(value);
			} catch {
				v = undefined;
			}
			if (!is_token(s) || v === undefined)
				dom_error(
					'SyntaxError',
					`Failed to execute 'setRequestHeader' on 'XMLHttpRequest': '${v === undefined ? value : s}' is not a valid HTTP header field ${v === undefined ? 'value' : 'name'}.`
				);
			if (!browser_header(ascii_lower(s), v)) $push(q.fields, [ascii_lower(s), v]);
		},
		get timeout() {
			return xhr_of(this).$ask.limit;
		},
		set timeout(x) {
			const q = xhr_of(this).$ask;
			if (!q.wait)
				dom_error(
					'InvalidAccessError',
					"Failed to set the 'timeout' property on 'XMLHttpRequest': Timeouts cannot be set for synchronous requests made from a document."
				);
			q.limit = ulong(x);
		},
		get withCredentials() {
			return xhr_of(this).$ask.credentials;
		},
		set withCredentials(x) {
			const q = xhr_of(this).$ask;
			if (q.state > 1 || q.sent)
				invalid_state(
					"Failed to set the 'withCredentials' property on 'XMLHttpRequest': The value may only be set if the object's state is UNSENT or OPENED."
				);
			q.credentials = !!x;
		},
		get upload() {
			return xhr_of(this).$ask.upload;
		},
		send(body = null) {
			const q = xhr_of(this).$ask,
				turn = q.turn;
			if (q.state !== 1 || q.sent)
				invalid_state("Failed to execute 'send' on 'XMLHttpRequest': The object's state must be OPENED.");
			if (body !== null && q.method !== 'GET' && q.method !== 'HEAD') $refuse('network');
			const answer = ask_address(q.url, q.method);
			if (answer !== undefined) note_file(q.url, 'xmlhttprequest');
			if (!q.wait) {
				q.sent = false;
				if (answer === undefined) {
					q.state = 4;
					dom_error('NetworkError', `Failed to execute 'send' on 'XMLHttpRequest': Failed to load '${url_text(q.url)}'.`);
				}
				q.answer = answer;
				xhr_state(this, 4);
				const size = body_size(q);
				if (q.turn === turn) xhr_event(this, 'load', size);
				if (q.turn === turn) xhr_event(this, 'loadend', size);
				return;
			}
			q.sent = true;
			xhr_event(this, 'loadstart', 0);
			if (q.turn !== turn || !q.sent) return;
			const step = (f) => {
				start_timer(
					() => {
						if (q.turn === turn && q.sent) f();
					},
					0,
					[],
					false
				);
			};
			step(() => {
				if (answer === undefined) {
					q.sent = false;
					xhr_state(this, 4);
					if (q.turn === turn) xhr_event(this, 'error', 0);
					if (q.turn === turn) xhr_event(this, 'loadend', 0);
					return;
				}
				q.answer = answer;
				xhr_state(this, 2);
				if (q.turn !== turn || !q.sent) return;
				step(() => {
					const size = body_size(q);
					if (size > 0) {
						xhr_state(this, 3);
						if (q.turn === turn && q.sent) xhr_event(this, 'progress', size);
					}
					if (q.turn !== turn || !q.sent) return;
					q.sent = false;
					xhr_state(this, 4);
					if (q.turn === turn) xhr_event(this, 'load', size);
					if (q.turn === turn) xhr_event(this, 'loadend', size);
				});
			});
		},
		abort() {
			const q = xhr_of(this).$ask,
				turn = (q.turn = $next(q.turn, 1));
			if ((q.state === 1 && q.sent) || q.state === 2 || q.state === 3) {
				q.sent = false;
				q.answer = undefined;
				xhr_state(this, 4);
				if (q.turn === turn) xhr_event(this, 'abort', 0);
				if (q.turn === turn) xhr_event(this, 'loadend', 0);
			}
			if (q.state === 4 && q.turn === turn) {
				q.state = 0;
				q.answer = undefined;
			}
		},
		get responseURL() {
			const q = xhr_of(this).$ask;
			return q.answer === undefined ? '' : split(url_text(q.url), '#')[0];
		},
		get status() {
			return xhr_of(this).$ask.answer?.status ?? 0;
		},
		get statusText() {
			return xhr_of(this).$ask.answer?.status === 200 ? 'OK' : '';
		},
		getResponseHeader(name) {
			const q = xhr_of(this).$ask,
				s = ascii_lower(byte_string(name));
			return q.answer !== undefined && s === 'content-type' ? q.answer.type : null;
		},
		getAllResponseHeaders() {
			const q = xhr_of(this).$ask;
			return q.answer === undefined ? '' : `content-type: ${q.answer.type}\r\n`;
		},
		overrideMimeType(mime) {
			const q = xhr_of(this).$ask;
			if (q.state > 2)
				invalid_state(
					"Failed to execute 'overrideMimeType' on 'XMLHttpRequest': MimeType cannot be overridden when the state is LOADING or DONE."
				);
			const s = text(mime);
			q.forced = $indexOf(s, '/', 0) > 0 ? s : 'application/octet-stream';
		},
		get responseType() {
			return xhr_of(this).$ask.type;
		},
		set responseType(x) {
			const q = xhr_of(this).$ask,
				s = text(x);
			if (!has(response_types, s)) return;
			if (q.state > 2)
				invalid_state(
					"Failed to set the 'responseType' property on 'XMLHttpRequest': The response type cannot be set if the object's state is LOADING or DONE."
				);
			if (!q.wait && q.state === 1)
				dom_error(
					'InvalidAccessError',
					"Failed to set the 'responseType' property on 'XMLHttpRequest': The response type cannot be changed for synchronous requests made from a document."
				);
			q.type = s;
		},
		get response() {
			const q = xhr_of(this).$ask;
			if (q.type === '' || q.type === 'text') return q.answer === undefined || q.state < 3 ? '' : xhr_text(q);
			if (q.state !== 4 || q.answer === undefined) return null;
			if (q.made === undefined) {
				const b = xhr_body(q);
				if (q.type === 'json') {
					try {
						q.made = $parseJson(body_text(b), false);
					} catch {
						q.made = null;
					}
				} else
					q.made =
						q.type === 'arraybuffer'
							? buffer_from(body_bytes(b))
							: q.type === 'blob'
								? new_blob(Blob.prototype, body_bytes(b), media_type(xhr_type(q)))
								: xhr_document(q);
			}
			return q.made;
		},
		get responseText() {
			const q = xhr_of(this).$ask;
			if (q.type !== '' && q.type !== 'text')
				invalid_state(
					`Failed to read the 'responseText' property from 'XMLHttpRequest': The value is only accessible if the object's 'responseType' is '' or 'text' (was '${q.type}').`
				);
			return q.answer === undefined || q.state < 3 ? '' : xhr_text(q);
		},
		get responseXML() {
			const q = xhr_of(this).$ask;
			if (q.type !== '' && q.type !== 'document')
				invalid_state(
					`Failed to read the 'responseXML' property from 'XMLHttpRequest': The value is only accessible if the object's 'responseType' is '' or 'document' (was '${q.type}').`
				);
			if (q.state !== 4 || q.answer === undefined) return null;
			if (q.made === undefined) q.made = xhr_document(q);
			return q.made;
		}
	}
);
$setFlags(XMLHttpRequest.prototype.open, 'length', 4);
constants(XMLHttpRequest, { UNSENT: 0, OPENED: 1, HEADERS_RECEIVED: 2, LOADING: 3, DONE: 4 });
add_handlers(XMLHttpRequest.prototype, 'readystatechange');
const body_size = (q) => (q.answer.bytes ?? bytes_of(q.answer.text)).length;
const xhr_event = (x, type, size) =>
	fire(x, type, ProgressEvent, false, false, { lengthComputable: size > 0, loaded: size, total: size });
