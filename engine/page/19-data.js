// Data: errors that nobody caught, blobs and files, texts as bytes, copies of values, the clock and random numbers.

/** What Chrome calls something that was thrown. An own `toString` of an error does not count. */
function thrown_text(e) {
	try {
		if (page.old !== undefined || typeof e === 'symbol') return $show(e);
		if (!$isObject(e) || !$ordinaryInstance(Error, e)) return text(e);
		const name = e.name === undefined ? 'Error' : text(e.name),
			message = e.message === undefined ? '' : text(e.message);
		return name === '' ? message : message === '' ? name : `${name}: ${message}`;
	} catch {
		return 'exception';
	}
}
/** An error that nobody caught is an event of the window. If that is not canceled, it is reported. */
/** `here` tells that nothing was thrown, and that the program is at the place to blame. */
function report_error(e, here = false) {
	if (page.window !== undefined && page.reporting !== true) {
		page.reporting = true;
		let quiet = false;
		const message = `Uncaught ${thrown_text(e)}`,
			at = $thrownAt(here);
		try {
			quiet = !fire(page.window, 'error', ErrorEvent, false, true, {
				message,
				filename: at[0] || page.document.$url,
				lineno: at[1],
				colno: at[2],
				error: e
			});
		} finally {
			page.reporting = false;
		}
		if (quiet) return;
	}
	on_error(e);
}
page.reporting = false;
/** Told about a promise that failed and that nobody asked about. */
function report_rejection(promise, reason, handled = false) {
	if (handled) {
		asked_late(promise, reason);
		return;
	}
	if (page.window === undefined) {
		on_rejection(promise, reason);
		return;
	}
	const tell = () => {
		if ($isHandled(promise)) return;
		const quiet = !fire(page.window, 'unhandledrejection', PromiseRejectionEvent, false, true, { promise, reason });
		if (!$isHandled(promise)) promise.$told = true;
		if (!quiet) on_rejection(promise, reason);
	};
	// Node, in which Svelte's own tests run, tells at once. A browser makes a task of it.
	if (page.old?.tells_at_once === true) tell();
	else start_timer(tell, 0, [], false);
}
function asked_late(promise, reason) {
	if (promise.$told !== true) return;
	promise.$told = false;
	start_timer(
		() => fire(page.window, 'rejectionhandled', PromiseRejectionEvent, false, false, { promise, reason }),
		0,
		[],
		false
	);
}

// Blobs

const is_blob = (x) => $isObject(x) && x.$bytes !== undefined,
	is_file = (x) => is_blob(x) && x.$file_name !== undefined;
const blob_of = (x) => (is_blob(x) ? x : illegal()),
	file_of = (x) => (is_file(x) ? x : illegal());
const media_type = (s) => {
	s = text(s);
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c < 32 || c > 126) return '';
	}
	return ascii_lower(s);
};
/** The bytes that a buffer or a view shows. */
function bytes_in(x) {
	const out = [];
	let b = x,
		from = 0,
		size;
	if (!is_buffer(x)) {
		b = $slot(x, 0);
		from = $slot(x, 2);
		size = $viewSize(x);
	} else size = $bufferSize(x);
	for (let i = 0; i < size; i++) $push(out, $readItem(b, from + i, 1));
	return out;
}
const is_bytes = (x) => $isObject(x) && (is_buffer(x) || is_typed(x) || $is(x, 'DataView'));
const buffer_from = (list) => {
	const b = $newBuffer($$ArrayBufferPrototype, list.length, undefined);
	for (let i = 0; i < list.length; i++) $writeItem(b, i, [1, list[i]]);
	return b;
};
const uint8_from = (list) => $setView($make($$Uint8ArrayPrototype, 'TypedArray'), 1, [buffer_from(list), 0, list.length]);
function blob_bytes(parts, options) {
	const out = [],
		all = parts === undefined ? [] : sequence(parts, (x) => (is_bytes(x) || is_blob(x) ? x : well_formed(x))),
		native =
			options.endings === undefined
				? false
				: one_of(text(options.endings), ['transparent', 'native'], 'EndingType', 'endings', 'BlobPropertyBag') === 'native';
	for (let i = 0; i < all.length; i++) {
		const x = all[i],
			from = typeof x === 'string' ? bytes_of(native ? normal_lines(x) : x) : is_blob(x) ? x.$bytes : bytes_in(x);
		for (let j = 0; j < from.length; j++) $push(out, from[j]);
	}
	return out;
}
const one_of = (s, list, what, member = undefined, of = undefined) =>
	has(list, s)
		? s
		: type_failure(
				`${member === undefined ? '' : `Failed to read the '${member}' property from '${of}': `}The provided value '${s}' is not a valid enum value of type ${what}.`
			);
function new_blob(proto, bytes, type) {
	const b = $make(proto, 'Plain');
	b.$bytes = bytes;
	b.$media = type;
	return b;
}
function new_file(name, type, bytes, modified = seen_time()) {
	const f = new_blob(File.prototype, bytes, type);
	f.$file_name = name;
	f.$modified = modified;
	return f;
}
/** The nearest whole number, or the even one of two. */
const to_even = (n) => {
	const whole = $trunc(n),
		down = whole > n ? whole - 1 : whole,
		rest = n - down;
	return rest > 0.5 || (rest === 0.5 && down % 2 !== 0) ? down + 1 : down;
};
const Blob = new_interface(
	'Blob',
	null,
	function (parts, options) {
		options = dictionary(options);
		const bytes = blob_bytes(parts, options);
		return new_blob(proto_for(this, Blob), bytes, media_type(options.type ?? ''));
	},
	{
		get size() {
			return blob_of(this).$bytes.length;
		},
		get type() {
			return blob_of(this).$media;
		},
		slice(start = 0, end, type = '') {
			const b = blob_of(this).$bytes,
				at = (x, usual) => {
					if (x === undefined) return usual;
					let n = $toNumber(x);
					n = n !== n ? 0 : to_even($max($min(n, 9007199254740991), -9007199254740991));
					return n < 0 ? $max(b.length + n, 0) : $min(n, b.length);
				},
				out = [];
			for (let i = at(start, 0), to = at(end, b.length); i < to; i++) $push(out, b[i]);
			return new_blob(Blob.prototype, out, media_type(type));
		},
		stream() {
			blob_of(this);
			$refuse('streams');
		},
		text() {
			const b = blob_of(this).$bytes;
			return later(() => decode_bytes('utf-8', b, false, false));
		},
		arrayBuffer() {
			const b = blob_of(this).$bytes;
			return later(() => buffer_from(b));
		},
		bytes() {
			const b = blob_of(this).$bytes;
			return later(() => uint8_from(b));
		}
	}
);
/** A promise that a task of its own keeps. */
const later = (f) => {
	const p = new_promise();
	start_timer(
		() => {
			try {
				p.resolve(f());
			} catch (e) {
				p.reject(e);
			}
			$checkpoint();
		},
		0,
		[],
		false
	);
	return p.promise;
};
const File = new_interface(
	'File',
	Blob,
	function (parts, name, options) {
		name = well_formed(name);
		options = dictionary(options);
		const bytes = blob_bytes(parts, options),
			f = new_file(
				name,
				media_type(options.type ?? ''),
				bytes,
				options.lastModified === undefined ? seen_time() : $trunc($toNumber(options.lastModified)) || 0
			);
		$setProto(f, proto_for(this, File));
		return f;
	},
	{
		get name() {
			return file_of(this).$file_name;
		},
		get lastModified() {
			return file_of(this).$modified;
		},
		get webkitRelativePath() {
			file_of(this);
			return '';
		}
	},
	2
);
const file_items = { __proto__: null, kind: 'FileList', length: (t) => t.$about.length, at: (t, i) => t.$about[i] };
const FileList = new_interface('FileList', null, null, {
	get length() {
		return list_for(this, 'FileList').$about.length;
	},
	item(index) {
		return item_of(list_for(this, 'FileList'), index);
	}
});
list_iteration(FileList);
const new_file_list = (files) => new_list(FileList, file_items, files),
	empty_files = (e) => {
		if (e.$files !== undefined) $setLength(e.$files.$about, 0);
	},
	is_file_list = (x) => $isObject(x) && x.$ops === file_items;
page.blobs = [];
page.blob_count = 0;
function blob_address(b) {
	const n = long_hex(++page.blob_count),
		origin = page.document === undefined ? 'null' : (page.document.$origin ?? 'null'),
		url = `blob:${origin}/00000000-0000-4000-8000-${n}`;
	$push(page.blobs, [url, b]);
	return url;
}
const long_hex = (n) => {
	let s = hex_text(n);
	while (s.length < 12) s = `0${s}`;
	return s;
};
const drop_blob_address = (url) => {
	for (let i = 0; i < page.blobs.length; i++)
		if (page.blobs[i][0] === url) {
			take_out(page.blobs, i);
			return;
		}
};

const reader_state = (x) => ($isObject(x) && x.$reading !== undefined ? x : illegal());
function start_reading(r, b, make) {
	reader_state(r);
	if (!is_blob(b)) type_failure("parameter 1 is not of type 'Blob'.");
	if (r.$reading === 1) dom_error('InvalidStateError', 'The object is already busy reading Blobs.');
	r.$reading = 1;
	r.$result = r.$error = null;
	const turn = (r.$turn = $next(r.$turn ?? 0, 1)),
		size = b.$bytes.length,
		step = (f) =>
			start_timer(
				() => {
					if (r.$turn === turn && r.$reading === 1) f();
				},
				0,
				[],
				false
			),
		send = (type) =>
			fire(r, type, ProgressEvent, false, false, {
				lengthComputable: type !== 'loadstart',
				loaded: type === 'loadstart' ? 0 : size,
				total: type === 'loadstart' ? 0 : size
			});
	step(() => {
		send('loadstart');
		step(() => {
			if (size > 0) send('progress');
			step(() => {
				r.$result = make(b.$bytes);
				r.$reading = 2;
				send('load');
				if (r.$reading !== 1) send('loadend');
			});
		});
	});
}
const FileReader = new_interface(
	'FileReader',
	EventTarget,
	function () {
		const r = new_target(proto_for(this, FileReader));
		r.$reading = 0;
		r.$result = r.$error = null;
		return r;
	},
	{
		get readyState() {
			return reader_state(this).$reading;
		},
		get result() {
			return reader_state(this).$result;
		},
		get error() {
			return reader_state(this).$error;
		},
		readAsArrayBuffer(b) {
			start_reading(this, b, buffer_from);
		},
		readAsText(b, label = undefined) {
			const enc = label === undefined ? undefined : encoding_name(text(label));
			start_reading(this, b, (x) => decode_marked(enc ?? charset_in(b.$media) ?? 'utf-8', x));
		},
		readAsDataURL(b) {
			start_reading(this, b, (x) => `data:${b.$media || 'application/octet-stream'};base64,${to_base64(x)}`);
		},
		readAsBinaryString(b) {
			start_reading(this, b, (x) => {
				let s = '';
				for (let i = 0; i < x.length; i++) s += $char(x[i]);
				return s;
			});
		},
		abort() {
			const r = reader_state(this);
			if (r.$reading !== 1) {
				r.$result = null;
				return;
			}
			r.$reading = 2;
			r.$result = null;
			r.$error = dom_exception('AbortError', 'An ongoing operation was aborted.');
			r.$turn = $next(r.$turn, 1);
			fire(r, 'abort', ProgressEvent);
			if (r.$reading !== 1) fire(r, 'loadend', ProgressEvent);
		}
	}
);
constants(FileReader, { EMPTY: 0, LOADING: 1, DONE: 2 });
add_handlers(FileReader.prototype, 'loadstart progress load abort error loadend');

// Texts as bytes

function to_base64(b) {
	let out = '';
	for (let i = 0; i < b.length; i += 3) {
		const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0),
			at = (k) => {
				const v = (n >> k) & 63;
				return v < 62 ? $sub(LETTERS, v, v + 1) : v === 62 ? '+' : '/';
			};
		out += at(18) + at(12) + (i + 1 < b.length ? at(6) : '=') + (i + 2 < b.length ? at(0) : '=');
	}
	return out;
}
const data_functions = {
	btoa(data) {
		const s = text(data),
			b = [];
		for (let i = 0; i < s.length; i++) {
			const c = $charCode(s, i);
			if (c > 255)
				dom_error(
					'InvalidCharacterError',
					"Failed to execute 'btoa' on 'Window': The string to be encoded contains characters outside of the Latin1 range."
				);
			$push(b, c);
		}
		return to_base64(b);
	},
	atob(data) {
		let s = '',
			given = text(data);
		for (let i = 0; i < given.length; i++) if (!is_space($charCode(given, i))) s += $sub(given, i, i + 1);
		const wrong = () =>
			dom_error(
				'InvalidCharacterError',
				"Failed to execute 'atob' on 'Window': The string to be decoded is not correctly encoded."
			);
		if (s.length % 4 === 0) {
			if (ends_with(s, '==')) s = $sub(s, 0, s.length - 2);
			else if (ends_with(s, '=')) s = $sub(s, 0, s.length - 1);
		}
		if (s.length % 4 === 1) wrong();
		let out = '',
			bits = 0,
			have = 0;
		for (let i = 0; i < s.length; i++) {
			const c = $sub(s, i, i + 1),
				v = c === '+' ? 62 : c === '/' ? 63 : $indexOf(LETTERS, c, 0);
			if (v < 0) wrong();
			bits = ((bits << 6) | v) & 0xffffff;
			have += 6;
			if (have >= 8) {
				have -= 8;
				out += $char((bits >> have) & 255);
			}
		}
		return out;
	},
	structuredClone(value, options = undefined) {
		const list = dictionary(options).transfer;
		return clone_value(value, list === undefined ? [] : sequence(list));
	}
};
$setFlags(data_functions.structuredClone, 'length', 4);

const encoder_of = (x) => ($isObject(x) && x.$encoder === true ? x : illegal()),
	decoder_of = (x) => ($isObject(x) && x.$encoding !== undefined ? x : illegal());
const TextEncoder = new_interface(
	'TextEncoder',
	null,
	function () {
		const e = $make(proto_for(this, TextEncoder), 'Plain');
		e.$encoder = true;
		return e;
	},
	{
		get encoding() {
			encoder_of(this);
			return 'utf-8';
		},
		encode(input = '') {
			encoder_of(this);
			return uint8_from(bytes_of(text(input)));
		},
		encodeInto(source, destination) {
			encoder_of(this);
			source = text(source);
			if (!$isObject(destination) || !is_typed(destination) || $kindOf(destination) !== 1)
				type_failure("parameter 2 is not of type 'Uint8Array'.");
			const size = $viewSize(destination);
			let read = 0,
				written = 0;
			while (read < source.length) {
				const wide = code_point(source, read) > 0xffff ? 2 : 1,
					b = bytes_of($sub(source, read, read + wide));
				if (written + b.length > size) break;
				for (let i = 0; i < b.length; i++) $writeItem($slot(destination, 0), $slot(destination, 2) + written++, [1, b[i]]);
				read += wide;
			}
			return { read, written };
		}
	}
);
/** Reads bytes whole. Gives undefined if they are wrong and `fatal`. */
function decode_bytes(enc, b, fatal, keep_mark) {
	let from = 0;
	if (enc === 'utf-8') {
		if (!keep_mark && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) from = 3;
		return read_utf8(b, from, b.length, fatal);
	}
	let out = '';
	const table = byte_tables[enc];
	if (table !== undefined) {
		for (let i = 0; i < b.length; i++) {
			const c = b[i] < 128 ? b[i] : $charCode(table, b[i] - 128);
			if (c === 0xfffd && fatal) return undefined;
			out += $char(c);
		}
		return out;
	}
	known_encoding(enc);
	const at = (i) => (enc === 'utf-16le' ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
	for (let i = 0; i + 1 < b.length; i += 2) {
		const c = at(i);
		if (i === 0 && c === 0xfeff && !keep_mark) continue;
		out += $char(c);
	}
	const good = $wellFormed(out);
	if (fatal && (good !== out || b.length % 2 === 1)) return undefined;
	return b.length % 2 === 1 ? `${good}\ufffd` : good;
}
const TextDecoder = new_interface(
	'TextDecoder',
	null,
	function (label = 'utf-8', options) {
		const name = encoding_name(text(label));
		options = dictionary(options);
		if (name === undefined)
			$rangeError(`Failed to construct 'TextDecoder': The encoding label provided ('${label}') is invalid.`);
		const d = $make(proto_for(this, TextDecoder), 'Plain');
		d.$encoding = known_encoding(name);
		d.$fatal = !!options.fatal;
		d.$keeps_mark = !!options.ignoreBOM;
		d.$held = [];
		d.$begun = false;
		return d;
	},
	{
		get encoding() {
			return decoder_of(this).$encoding;
		},
		get fatal() {
			return decoder_of(this).$fatal;
		},
		get ignoreBOM() {
			return decoder_of(this).$keeps_mark;
		},
		decode(input = undefined, options = undefined) {
			const d = decoder_of(this),
				more = !!dictionary(options).stream;
			if (input !== undefined && !is_bytes(input)) type_failure("parameter 1 is not of type 'ArrayBuffer'.");
			let b = d.$held;
			if (input !== undefined) {
				const add = bytes_in(input);
				for (let i = 0; i < add.length; i++) $push(b, add[i]);
			}
			d.$held = [];
			if (more) {
				// The bytes of a character that is not whole yet wait for the next call.
				let cut = b.length;
				if (d.$encoding === 'utf-8') {
					let i = b.length - 1,
						n = 0;
					while (i >= 0 && n < 3 && (b[i] & 0xc0) === 0x80) {
						i--;
						n++;
					}
					if (i >= 0) {
						const c = b[i],
							need = c >= 0xf0 && c < 0xf5 ? 3 : c >= 0xe0 && c < 0xf0 ? 2 : c >= 0xc2 && c < 0xe0 ? 1 : 0;
						if (
							need > n &&
							(n === 0 ||
								!(
									(c === 0xe0 && b[i + 1] < 0xa0) ||
									(c === 0xed && b[i + 1] > 0x9f) ||
									(c === 0xf0 && b[i + 1] < 0x90) ||
									(c === 0xf4 && b[i + 1] > 0x8f)
								))
						)
							cut = i;
					}
				} else if (starts_with(d.$encoding, 'utf-16')) {
					cut -= cut % 2;
					if (cut >= 2) {
						const hi = d.$encoding === 'utf-16le' ? b[cut - 1] : b[cut - 2];
						if (hi >= 0xd8 && hi < 0xdc) cut -= 2;
					}
				}
				const now = [];
				for (let i = 0; i < b.length; i++) $push(i < cut ? now : d.$held, b[i]);
				b = now;
			}
			const out = decode_bytes(d.$encoding, b, d.$fatal, d.$keeps_mark || d.$begun);
			d.$begun = more && (d.$begun || b.length > 0);
			if (out === undefined) {
				d.$held = [];
				d.$begun = false;
				type_failure("Failed to execute 'decode' on 'TextDecoder': The encoded data was not valid.");
			}
			return out;
		}
	}
);

// Copies of values

const cannot_copy = (x) =>
	dom_error(
		'DataCloneError',
		`${typeof x === 'symbol' ? $symbolText(x) : is_node(x) ? `${x[$$toStringTag]} object` : $show(x)} could not be cloned.`
	);
const error_makers = { __proto__: null, Error, EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError };
function clone_value(value, moved) {
	const from = [],
		to = [];
	for (let i = 0; i < moved.length; i++) {
		const x = moved[i];
		if (!$isObject(x))
			type_failure(
				"Failed to read the 'transfer' property from 'StructuredSerializeOptions': Failed to convert value to 'object'."
			);
		if (!is_buffer(x) && !is_port(x)) dom_error('DataCloneError', 'Value at index 0 does not have a transferable type.');
		for (let j = 0; j < i; j++)
			if (moved[j] === x)
				dom_error(
					'DataCloneError',
					is_port(x)
						? `Message port at index ${i} is a duplicate of an earlier port.`
						: `ArrayBuffer at index ${i} is a duplicate of an earlier ArrayBuffer.`
				);
	}
	const visit = (x) => {
		if (typeof x === 'symbol') cannot_copy(x);
		if (!$isObject(x)) return x;
		const seen = place_of(from, x);
		if (seen >= 0) return to[seen];
		const made = (y) => {
			$push(from, x);
			$push(to, y);
			return y;
		};
		if ($isCallable(x) || ($is(x, 'Proxy') && x.$ops === undefined)) cannot_copy(x);
		if (has(moved, x)) return made(is_port(x) ? new_port() : buffer_from($bufferSize(x) < 0 ? [] : bytes_in(x)));
		if (is_boxed(x)) return made(box_copy(x));
		if ($is(x, 'Date')) return made(new Date($slot(x, 0)));
		if ($is(x, 'RegExp')) return made(make_regexp($regexpSource(x), own_flags(x)));
		if (is_buffer(x)) {
			if ($bufferSize(x) < 0) dom_error('DataCloneError', 'An ArrayBuffer is detached and could not be cloned.');
			return made(copy_buffer(x));
		}
		if (is_typed(x) || $is(x, 'DataView')) {
			const size = $viewSize(x);
			if (size < 0) cannot_copy(x);
			const b = visit($slot(x, 0));
			return made(
				is_typed(x)
					? $setView($make(typed_constructors[$kindOf(x)].prototype, 'TypedArray'), $kindOf(x), [b, $slot(x, 2), $slot(x, 3)])
					: new DataView(b, $slot(x, 2), $slot(x, 3))
			);
		}
		if ($is(x, 'Map')) {
			const m = made($make($$MapPrototype, 'Map')),
				all = [];
			for (let at = $entryAfter(x, -1); at >= 0; at = $entryAfter(x, $entryNumber(x, at)))
				$push(all, [$entryKey(x, at), $entryValue(x, at)]);
			for (let i = 0; i < all.length; i++) $tableSet(m, visit(all[i][0]), visit(all[i][1]));
			return m;
		}
		if ($is(x, 'Set')) {
			const m = made($make($$SetPrototype, 'Set')),
				all = [];
			for (let at = $entryAfter(x, -1); at >= 0; at = $entryAfter(x, $entryNumber(x, at))) $push(all, $entryKey(x, at));
			for (let i = 0; i < all.length; i++) $tableSet(m, visit(all[i]), undefined);
			return m;
		}
		if (x.$name !== undefined && x.$message !== undefined) return made(dom_exception(x.$name, x.$message));
		if ($is(x, 'Error')) {
			const name = x.name,
				F = error_makers[name === undefined ? 'Error' : text(name)] ?? Error,
				d = $getOwn(x, 'message'),
				message = d === undefined || !$hasOwn(d, 'value') ? undefined : text(d.value),
				e = made(new F(message));
			const stack = $getOwn(x, 'stack');
			if (stack !== undefined && typeof stack.value === 'string') $define(e, 'stack', stack.value, 5);
			if ($hasOwn(x, 'cause')) $define(e, 'cause', visit(x.cause), 5);
			return e;
		}
		if (is_blob(x)) {
			const b = is_file(x)
				? new_file(x.$file_name, x.$media, x.$bytes, x.$modified)
				: new_blob(Blob.prototype, x.$bytes, x.$media);
			return made(b);
		}
		if (is_file_list(x)) {
			const files = [];
			const l = made(new_file_list(files));
			for (let i = 0; i < x.$about.length; i++) $push(files, visit(x.$about[i]));
			return l;
		}
		if (x.$rect !== undefined)
			return made(
				new_rect(
					$getProto(x) === DOMRectReadOnly.prototype ? DOMRectReadOnly.prototype : DOMRect.prototype,
					x.$rect.x,
					x.$rect.y,
					x.$rect.width,
					x.$rect.height
				)
			);
		if ($isArray(x)) {
			const a = made([]);
			$setLength(a, x.length);
			copy_members(x, a);
			return a;
		}
		if (!$is(x, 'Plain')) cannot_copy(x);
		if (is_platform(x)) cannot_copy(x);
		return copy_members(x, made({}));
	};
	const copy_members = (x, o) => {
		const names = $ownNames(x);
		for (let i = 0; i < names.length; i++) {
			const d = $getOwn(x, names[i]);
			if (d !== undefined && d.enumerable) $define(o, names[i], visit(x[names[i]]), 7);
		}
		return o;
	};
	const out = visit(value);
	// The getters of a value can take away what was to be moved with it.
	for (let i = 0; i < moved.length; i++) {
		const x = moved[i];
		if (is_port(x) ? x.$moved === true : $bufferSize(x) < 0)
			dom_error(
				'DataCloneError',
				is_port(x) ? `Port at index ${i} is already neutered.` : `ArrayBuffer at index ${i} is already detached.`
			);
	}
	for (let i = 0; i < moved.length; i++) {
		const to = visit(moved[i]);
		if (is_port(to)) move_port(moved[i], to);
		else $detach(moved[i]);
	}
	return out;
}
const is_boxed = (x) => $is(x, 'Boolean') || $is(x, 'Number') || $is(x, 'String') || $is(x, 'BigInt');
const box_copy = (x) => {
	const v = $slot(x, 0);
	return $box(
		v,
		typeof v === 'boolean'
			? $$BooleanPrototype
			: typeof v === 'number'
				? $$NumberPrototype
				: typeof v === 'string'
					? $$StringPrototype
					: $$BigIntPrototype
	);
};
function copy_buffer(x) {
	const n = $bufferSize(x),
		out = $newBuffer($$ArrayBufferPrototype, n, $slot(x, 1));
	$copyBytes(out, 0, [x, 0, n]);
	return out;
}
/** Whether an object belongs to an interface. Those that can be copied are dealt with before. */
const is_platform = (x) => {
	for (let p = $getProto(x); p !== null; p = $getProto(p)) {
		const c = $getOwn(p, 'constructor')?.value;
		if ($isObject(c) && $isCallable(c) && c.$interface !== undefined && (is_target(x) || has_hidden(x))) return true;
	}
	return false;
};
const has_hidden = (x) =>
	x.$ops !== undefined ||
	x.$pairs !== undefined ||
	x.$parsed_url !== undefined ||
	x.$entries !== undefined ||
	x.$rule !== undefined ||
	x.$off !== undefined ||
	x.$type !== undefined ||
	x.$encoder !== undefined ||
	x.$signal !== undefined;

// Channels

const is_port = (x) => $isObject(x) && x.$port !== undefined;
const port_of = (x) => (is_port(x) ? x : illegal());
function new_port() {
	const p = new_target(MessagePort.prototype);
	p.$port = null;
	p.$open = false;
	p.$waiting = [];
	p.$closed = false;
	return p;
}
/** Another object takes the place of a port that was sent away. */
function move_port(p, q) {
	p.$moved = true;
	q.$port = p.$port;
	q.$waiting = p.$waiting;
	if (p.$port !== null) p.$port.$port = q;
	p.$port = null;
	p.$waiting = [];
	p.$closed = true;
}
function deliver(p) {
	if (!p.$open) return;
	const all = p.$waiting;
	p.$waiting = [];
	for (let i = 0; i < all.length; i++) {
		const m = all[i];
		start_timer(() => fire(p, 'message', MessageEvent, false, false, m), 0, [], false);
	}
}
const transfer_in = (x) => {
	if (x === undefined || x === null) return [];
	if (!$isObject(x)) type_failure('The provided value cannot be converted to a sequence.');
	const f = x[$$iterator];
	if (f !== undefined && f !== null) return sequence(x);
	return x.transfer === undefined ? [] : sequence(x.transfer);
};
const message_values = (value, moved) => {
	const data = clone_value([value, moved], moved),
		ports = [];
	for (let i = 0; i < data[1].length; i++) if (is_port(data[1][i])) $push(ports, data[1][i]);
	return { data: data[0], ports };
};
const MessagePort = new_interface('MessagePort', EventTarget, null, {
	postMessage(message, options = undefined) {
		const p = port_of(this),
			moved = transfer_in(options);
		if (has(moved, p)) dom_error('DataCloneError', 'Port at index 0 contains the source port.');
		const m = message_values(message, moved),
			to = p.$port;
		if (to === null) return;
		$push(to.$waiting, m);
		deliver(to);
	},
	start() {
		const p = port_of(this);
		p.$open = true;
		deliver(p);
	},
	close() {
		const p = port_of(this);
		p.$closed = true;
		if (p.$port !== null) {
			p.$port.$port = null;
			p.$port = null;
		}
	}
});
add_handlers(MessagePort.prototype, 'message messageerror close');
{
	const d = $getOwn(MessagePort.prototype, 'onmessage');
	add_accessor(MessagePort.prototype, 'onmessage', d.get, function (f) {
		$call(d.set, this, f);
		const p = port_of(this);
		p.$open = true;
		deliver(p);
	});
}
const MessageChannel = new_interface(
	'MessageChannel',
	null,
	function () {
		const c = $make(proto_for(this, MessageChannel), 'Plain'),
			a = new_port(),
			b = new_port();
		a.$port = b;
		b.$port = a;
		c.$channel = [a, b];
		return c;
	},
	{
		get port1() {
			return $isObject(this) && this.$channel !== undefined ? this.$channel[0] : illegal();
		},
		get port2() {
			return $isObject(this) && this.$channel !== undefined ? this.$channel[1] : illegal();
		}
	}
);

/** Channels with a name reach all others with the same name. What pages in other windows say is an input. */
const named_channels = [];
const channel_of = (x) => ($isObject(x) && x.$channel_name !== undefined ? x : illegal());
const BroadcastChannel = new_interface(
	'BroadcastChannel',
	EventTarget,
	function (name) {
		if ($count(arguments) === 0) type_failure("Failed to construct 'BroadcastChannel': 1 argument required, but only 0 present.");
		const c = new_target(proto_for(this, BroadcastChannel));
		c.$channel_name = text(name);
		c.$closed = false;
		$push(named_channels, c);
		return c;
	},
	{
		get name() {
			return channel_of(this).$channel_name;
		},
		postMessage(message) {
			const from = channel_of(this);
			if (from.$closed)
				dom_error('InvalidStateError', "Failed to execute 'postMessage' on 'BroadcastChannel': Channel is closed");
			const sent = clone_value(message),
				origin = page.window.origin;
			for (let i = 0; i < named_channels.length; i++) {
				const to = named_channels[i];
				if (to !== from && to.$channel_name === from.$channel_name)
					start_timer(
						() => {
							if (!to.$closed) fire(to, 'message', MessageEvent, false, false, { data: clone_value(sent), origin });
						},
						0,
						[],
						false
					);
			}
		},
		close() {
			const c = channel_of(this);
			c.$closed = true;
			const at = place_of(named_channels, c);
			if (at >= 0) take_out(named_channels, at);
		}
	}
);
add_handlers(BroadcastChannel.prototype, 'message messageerror');

// The clock

const elapsed = () => $now() - started;
const entry_of = (x) => ($isObject(x) && x.$entry !== undefined ? x.$entry : illegal());
const PerformanceEntry = new_interface('PerformanceEntry', null, null, {
	get name() {
		return entry_of(this).name;
	},
	get entryType() {
		return entry_of(this).type;
	},
	get startTime() {
		return entry_of(this).start;
	},
	get duration() {
		return entry_of(this).duration;
	},
	toJSON() {
		const e = entry_of(this),
			o = { name: e.name, entryType: e.type, startTime: e.start, duration: e.duration };
		if (e.detail !== undefined) o.detail = e.detail;
		return o;
	}
});
const new_entry = (F, name, type, start, duration, detail) => {
	const e = $make(F.prototype, 'Plain');
	e.$entry = { __proto__: null, name, type, start, duration, detail };
	return e;
};
const PerformanceMark = new_interface(
	'PerformanceMark',
	PerformanceEntry,
	function (name, options) {
		return mark_from(text(name), dictionary(options));
	},
	{
		get detail() {
			return entry_of(this).detail;
		}
	},
	1
);
const PerformanceMeasure = new_interface('PerformanceMeasure', PerformanceEntry, null, {
	get detail() {
		return entry_of(this).detail;
	}
});
const PerformanceResourceTiming = new_interface('PerformanceResourceTiming', PerformanceEntry, null, {
	get initiatorType() {
		return entry_of(this).kind;
	}
});
/** The page got a file for an element of this name, or for this function. */
function note_file(u, kind) {
	if (u.scheme !== 'http' && u.scheme !== 'https') return;
	const x = new_entry(PerformanceResourceTiming, url_text(u), 'resource', elapsed(), 0);
	x.$entry.kind = kind;
	add_entry(x);
}
function mark_from(name, options) {
	$seen(CLOCK);
	const start = options.startTime === undefined ? elapsed() : double(options.startTime);
	if (start < 0) type_failure(`'${name}' cannot have a negative start time.`);
	if (timing_names[name] === true)
		dom_error('SyntaxError', `'${name}' is part of the PerformanceTiming interface, and cannot be used as a mark name.`);
	return new_entry(
		PerformanceMark,
		name,
		'mark',
		start,
		0,
		options.detail === undefined || options.detail === null ? null : clone_value(options.detail, [])
	);
}
const timing_names = set_of(
	'navigationStart unloadEventStart unloadEventEnd redirectStart redirectEnd fetchStart domainLookupStart domainLookupEnd connectStart connectEnd secureConnectionStart requestStart responseStart responseEnd domLoading domInteractive domContentLoadedEventStart domContentLoadedEventEnd domComplete loadEventStart loadEventEnd'
);
page.entries = [];
page.observers_of_time = [];
function add_entry(e) {
	let at = page.entries.length;
	while (at > 0 && page.entries[at - 1].$entry.start > e.$entry.start) at--;
	put_in(page.entries, at, e);
	for (let i = 0; i < page.observers_of_time.length; i++) {
		const o = page.observers_of_time[i];
		if (!has(o.$types, e.$entry.type)) continue;
		$push(o.$found, e);
		if (o.$found.length === 1) start_timer(() => tell_observer(o), 0, [], false);
	}
	return e;
}
const tell_observer = (o) => {
	const all = o.$found;
	o.$found = [];
	if (all.length > 0) call_back(o.$callback, o, [entry_list(all), o]);
};
const entries_with = (list, name, type) => {
	const out = [];
	for (let i = 0; i < list.length; i++) {
		const e = list[i].$entry;
		if ((name === undefined || e.name === name) && (type === undefined || e.type === type)) $push(out, list[i]);
	}
	return out;
};
const time_of_mark = (x) => {
	if (typeof x === 'number') {
		if (x < 0) type_failure(`'${x}' cannot be negative.`);
		return double(x);
	}
	const s = text(x);
	for (let i = page.entries.length - 1; i >= 0; i--)
		if (page.entries[i].$entry.type === 'mark' && page.entries[i].$entry.name === s) return page.entries[i].$entry.start;
	return dom_error('SyntaxError', `The mark '${s}' does not exist.`);
};
const a_performance = (x) => (x === page.performance ? x : illegal());
const Performance = new_interface('Performance', EventTarget, null, {
	now() {
		a_performance(this);
		$seen(CLOCK);
		$outside(true);
		return elapsed();
	},
	get timeOrigin() {
		a_performance(this);
		return started;
	},
	mark(name, options = undefined) {
		a_performance(this);
		return add_entry(mark_from(text(name), dictionary(options)));
	},
	measure(name, from = undefined, to = undefined) {
		$seen(CLOCK);
		a_performance(this);
		name = text(name);
		let start,
			end,
			detail = null;
		if ($isObject(from)) {
			const o = from;
			if (to !== undefined)
				type_failure('If a non-empty PerformanceMeasureOptions object was passed, endMark must not be passed.');
			if (o.start === undefined && o.end === undefined && (o.duration !== undefined || o.detail !== undefined))
				type_failure(
					"If a non-empty PerformanceMeasureOptions object was passed, at least one of its 'start' or 'end' properties must be present."
				);
			if (o.start !== undefined && o.end !== undefined && o.duration !== undefined)
				type_failure(
					"If a non-empty PerformanceMeasureOptions object was passed, it must not have all of its 'start', 'duration', and 'end' properties defined"
				);
			end =
				o.end !== undefined
					? time_of_mark(o.end)
					: o.start !== undefined && o.duration !== undefined
						? time_of_mark(o.start) + double(o.duration)
						: elapsed();
			start =
				o.start !== undefined
					? time_of_mark(o.start)
					: o.end !== undefined && o.duration !== undefined
						? time_of_mark(o.end) - double(o.duration)
						: 0;
			if (o.detail !== undefined && o.detail !== null) detail = clone_value(o.detail, []);
		} else {
			end = to === undefined ? elapsed() : time_of_mark(to);
			start = from === undefined ? 0 : time_of_mark(from);
		}
		return add_entry(new_entry(PerformanceMeasure, name, 'measure', start, end - start, detail));
	},
	clearMarks(name = undefined) {
		a_performance(this);
		clear_entries('mark', name);
	},
	clearMeasures(name = undefined) {
		a_performance(this);
		clear_entries('measure', name);
	},
	clearResourceTimings() {
		a_performance(this);
		clear_entries('resource');
	},
	setResourceTimingBufferSize(maxSize) {
		a_performance(this);
	},
	getEntries() {
		a_performance(this);
		if (page.old === undefined) $refuse('performance.getEntries');
		return copy(page.entries);
	},
	getEntriesByType(type) {
		a_performance(this);
		const name = text(type);
		if (name === 'navigation' || name === 'visibility-state') $refuse(`performance entries of type ${name}`);
		return entries_with(page.entries, undefined, name);
	},
	getEntriesByName(name, type = undefined) {
		a_performance(this);
		return entries_with(page.entries, text(name), type === undefined ? undefined : text(type));
	},
	toJSON() {
		a_performance(this);
		return { timeOrigin: started };
	}
});
$setFlags(Performance.prototype.clearMarks, 'length', 4);
const clear_entries = (type, name) => {
	if (name !== undefined) name = text(name);
	const left = [];
	for (let i = 0; i < page.entries.length; i++) {
		const e = page.entries[i].$entry;
		if (e.type !== type || (name !== undefined && e.name !== name)) $push(left, page.entries[i]);
	}
	page.entries = left;
};
page.performance = new_target(Performance.prototype);
const entry_list = (all) => {
	const l = $make(PerformanceObserverEntryList.prototype, 'Plain');
	l.$found = all;
	return l;
};
const PerformanceObserverEntryList = new_interface('PerformanceObserverEntryList', null, null, {
	getEntries() {
		return copy(this.$found ?? illegal());
	},
	getEntriesByType(type) {
		return entries_with(this.$found ?? illegal(), undefined, text(type));
	},
	getEntriesByName(name, type = undefined) {
		return entries_with(this.$found ?? illegal(), text(name), type === undefined ? undefined : text(type));
	}
});
const PerformanceObserver = new_interface(
	'PerformanceObserver',
	null,
	function (callback) {
		if (!$isCallable(callback)) type_failure("parameter 1 is not of type 'Function'.");
		const o = $make(proto_for(this, PerformanceObserver), 'Plain');
		o.$callback = callback;
		o.$types = [];
		o.$found = [];
		return o;
	},
	{
		observe(options = undefined) {
			if (!$isObject(this) || this.$types === undefined) illegal();
			options = dictionary(options);
			if (options.entryTypes === undefined && options.type === undefined)
				type_failure("An observe() call must not include neither 'entryTypes' nor 'type' arguments.");
			const known = ['mark', 'measure', 'resource'],
				types = [];
			if (options.entryTypes !== undefined) {
				const all = sequence(options.entryTypes, text);
				for (let i = 0; i < all.length; i++) if (has(known, all[i])) $push(types, all[i]);
			} else {
				const t = text(options.type);
				if (has(known, t)) $push(types, t);
				for (let i = 0; i < this.$types.length; i++) $push(types, this.$types[i]);
			}
			if (types.length === 0) return;
			this.$types = types;
			if (!has(page.observers_of_time, this)) $push(page.observers_of_time, this);
			if (options.buffered && options.type !== undefined) {
				const old = entries_with(page.entries, undefined, text(options.type));
				for (let i = 0; i < old.length; i++) $push(this.$found, old[i]);
				if (old.length > 0) start_timer(() => tell_observer(this), 0, [], false);
			}
		},
		disconnect() {
			const at = place_of(page.observers_of_time, this);
			if (at >= 0) take_out(page.observers_of_time, at);
			this.$found = [];
			this.$types = [];
		},
		takeRecords() {
			const all = this.$found ?? illegal();
			this.$found = [];
			return all;
		}
	},
	1
);
$setFlags(PerformanceObserver.prototype.observe, 'length', 4);
$accessor(PerformanceObserver, 'supportedEntryTypes', () => ['mark', 'measure', 'resource'], undefined);

// Random numbers, which are an input, and digests

const a_crypto = (x) => (x === page.crypto ? x : illegal());
/** What the program makes of a random number can be anything, and a search tries only one. */
before_random = () => depends_on('what Math.random gives: only some numbers were tried');
page.gave_ids = false;
page.given_ids = [];
const random_byte = () => $trunc($random() * 256);
const Crypto = new_interface('Crypto', null, null, {
	get subtle() {
		a_crypto(this);
		return page.subtle;
	},
	getRandomValues(array) {
		a_crypto(this);
		if (!$isObject(array) || !(is_typed(array) || $is(array, 'DataView')))
			type_failure("parameter 1 is not of type 'ArrayBufferView'.");
		if ($is(array, 'DataView') || ($kindOf(array) > 6 && $kindOf(array) < 10))
			dom_error('TypeMismatchError', 'The provided ArrayBufferView is not an integer array type');
		const n = $viewSize(array);
		if (n > 65536)
			dom_error(
				'QuotaExceededError',
				`The ArrayBufferView's byte length (${n}) exceeds the number of bytes of entropy available via this API (65536)`
			);
		depends_on('what crypto.getRandomValues gives: only some numbers were tried');
		for (let i = 0; i < n; i++) $writeItem($slot(array, 0), $slot(array, 2) + i, [1, random_byte()]);
		return array;
	},
	randomUUID() {
		a_crypto(this);
		page.gave_ids = true;
		const id = $unusedUuid();
		// The replay gives the same.
		$push(page.given_ids, id);
		return id;
	}
});
page.crypto = $make(Crypto.prototype, 'Plain');
const SubtleCrypto = new_interface('SubtleCrypto', null, null, {
	digest(algorithm, data) {
		if (this !== page.subtle) return new_rejected(new TypeError('Illegal invocation'));
		const name = ascii_upper(text($isObject(algorithm) ? algorithm.name : algorithm));
		if (!is_bytes(data)) return new_rejected(new TypeError("parameter 2 is not of type 'ArrayBuffer'."));
		if (name !== 'SHA-256' && name !== 'SHA-1' && name !== 'SHA-384' && name !== 'SHA-512')
			return new_rejected(dom_exception('NotSupportedError', 'Unrecognized name.'));
		const b = bytes_in(data);
		return later(() => buffer_from(digest_of(name, b)));
	}
});
for (const name of [
	'encrypt',
	'decrypt',
	'sign',
	'verify',
	'generateKey',
	'deriveKey',
	'deriveBits',
	'importKey',
	'exportKey',
	'wrapKey',
	'unwrapKey'
]) {
	const f = {
		[name]() {
			$refuse('cryptography');
		}
	};
	$define(SubtleCrypto.prototype, name, f[name], 7);
}
page.subtle = $make(SubtleCrypto.prototype, 'Plain');
const sha_words = [
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
	0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
	0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
	0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
	0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
	0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];
const sha_wide_high = [
		0xca273ece, 0xd186b8c7, 0xeada7dd6, 0xf57d4f7f, 0x06f067aa, 0x0a637dc5, 0x113f9804, 0x1b710b35, 0x28db77f5, 0x32caab7b,
		0x3c9ebe0a, 0x431d67c4, 0x4cc5d4be, 0x597f299c, 0x5fcb6fab, 0x6c44198c
	],
	sha_wide_low = [
		0xd728ae22, 0x23ef65cd, 0xec4d3b2f, 0x8189dbbc, 0xf348b538, 0xb605d019, 0xaf194f9b, 0xda6d8118, 0xa3030242, 0x45706fbe,
		0x4ee4b28c, 0xd5ffb4e2, 0xf27b896f, 0x3b1696b1, 0x25c71235, 0xcf692694, 0x9ef14ad2, 0x384f25e3, 0x8b8cd5b5, 0x77ac9c65,
		0x592b0275, 0x6ea6e483, 0xbd41fbd4, 0x831153b5, 0xee66dfab, 0x2db43210, 0x98fb213f, 0xbeef0ee4, 0x3da88fc2, 0x930aa725,
		0xe003826f, 0x0a0e6e70, 0x46d22ffc, 0x5c26c926, 0x5ac42aed, 0x9d95b3df, 0x8baf63de, 0x3c77b2a8, 0x47edaee6, 0x1482353b,
		0x4cf10364, 0xbc423001, 0xd0f89791, 0x0654be30, 0xd6ef5218, 0x5565a910, 0x5771202a, 0x32bbd1b8, 0xb8d2d0c8, 0x5141ab53,
		0xdf8eeb99, 0xe19b48a8, 0xc5c95a63, 0xe3418acb, 0x7763e373, 0xd6b2b8a3, 0x5defb2fc, 0x43172f60, 0xa1f0ab72, 0x1a6439ec,
		0x23631e28, 0xde82bde9, 0xb2c67915, 0xe372532b, 0xea26619c, 0x21c0c207, 0xcde0eb1e, 0xee6ed178, 0x72176fba, 0xa2c898a6,
		0xbef90dae, 0x131c471b, 0x23047d84, 0x40c72493, 0x15c9bebc, 0x9c100d4c, 0xcb3e42b6, 0xfc657e2a, 0x3ad6faec, 0x4a475817
	];
const sha_start = {
	__proto__: null,
	'SHA-512': [
		0x6a09e667, 0xf3bcc908, 0xbb67ae85, 0x84caa73b, 0x3c6ef372, 0xfe94f82b, 0xa54ff53a, 0x5f1d36f1, 0x510e527f, 0xade682d1,
		0x9b05688c, 0x2b3e6c1f, 0x1f83d9ab, 0xfb41bd6b, 0x5be0cd19, 0x137e2179
	],
	'SHA-384': [
		0xcbbb9d5d, 0xc1059ed8, 0x629a292a, 0x367cd507, 0x9159015a, 0x3070dd17, 0x152fecd8, 0xf70e5939, 0x67332667, 0xffc00b31,
		0x8eb44a87, 0x68581511, 0xdb0c2e0d, 0x64f98fa7, 0x47b5481d, 0xbefa4fa4
	]
};
const digest_of = (name, b) => (name === 'SHA-256' ? sha256(b) : name === 'SHA-1' ? sha1(b) : sha_wide(name, b));
/** The bytes with what a digest has behind them: a mark, zeros, and the number of bits. */
function digest_input(given, block, tail) {
	const b = copy(given),
		size = given.length * 8,
		high = $trunc(size / 4294967296);
	$push(b, 0x80);
	while (b.length % block !== block - tail) $push(b, 0);
	for (let i = 8; i < tail; i++) $push(b, 0);
	for (let i = 24; i >= 0; i -= 8) $push(b, (high >>> i) & 255);
	for (let i = 24; i >= 0; i -= 8) $push(b, (size >>> i) & 255);
	return b;
}
const word_at = (b, j) => (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3];
const words_out = (h, count) => {
	const out = [];
	for (let i = 0; i < count; i++) for (let j = 24; j >= 0; j -= 8) $push(out, (h[i] >>> j) & 255);
	return out;
};
function sha1(given) {
	const b = digest_input(given, 64, 8),
		h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0],
		turn = (x, n) => (x << n) | (x >>> (32 - n));
	for (let at = 0; at < b.length; at += 64) {
		const w = [];
		for (let i = 0; i < 80; i++) $push(w, i < 16 ? word_at(b, at + i * 4) : turn(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1));
		let a = h[0],
			c = h[1],
			d = h[2],
			e = h[3],
			f = h[4];
		for (let i = 0; i < 80; i++) {
			const g = i < 20 ? (c & d) | (~c & e) : i < 40 || i >= 60 ? c ^ d ^ e : (c & d) | (c & e) | (d & e),
				k = i < 20 ? 0x5a827999 : i < 40 ? 0x6ed9eba1 : i < 60 ? 0x8f1bbcdc : 0xca62c1d6,
				t = (turn(a, 5) + g + f + k + w[i]) | 0;
			f = e;
			e = d;
			d = turn(c, 30);
			c = a;
			a = t;
		}
		const next = [a, c, d, e, f];
		for (let i = 0; i < 5; i++) h[i] = (h[i] + next[i]) | 0;
	}
	return words_out(h, 5);
}
/** SHA-512 and SHA-384. Numbers of 64 bits are pairs of 32, the high half first. */
function sha_wide(name, given) {
	const b = digest_input(given, 128, 16),
		h = copy(sha_start[name]);
	// The high and the low half of x turned to the right by n, and of x moved to the right by 7 or 6.
	const turn = (x, y, n) => (n < 32 ? (x >>> n) | (y << (32 - n)) : n === 32 ? y : (y >>> (n - 32)) | (x << (64 - n))),
		mix = (x, y, p, q, r) => turn(x, y, p) ^ turn(x, y, q) ^ (r > 0 ? turn(x, y, r) : 0),
		sum = (list) => {
			let low = 0,
				high = 0;
			for (let i = 0; i < list.length; i += 2) {
				low += list[i + 1] >>> 0;
				high += list[i] >>> 0;
			}
			return [(high + $trunc(low / 4294967296)) | 0, low | 0];
		};
	for (let at = 0; at < b.length; at += 128) {
		const w = [],
			v = copy(h);
		for (let i = 0; i < 80; i++) {
			if (i < 16) {
				$push(w, word_at(b, at + i * 8));
				$push(w, word_at(b, at + i * 8 + 4));
				continue;
			}
			const x = w[i * 2 - 30],
				xl = w[i * 2 - 29],
				y = w[i * 2 - 4],
				yl = w[i * 2 - 3],
				s = sum([
					w[i * 2 - 32],
					w[i * 2 - 31],
					mix(x, xl, 1, 8, 0) ^ (x >>> 7),
					mix(xl, x, 1, 8, 7),
					w[i * 2 - 14],
					w[i * 2 - 13],
					mix(y, yl, 19, 61, 0) ^ (y >>> 6),
					mix(yl, y, 19, 61, 6)
				]);
			$push(w, s[0]);
			$push(w, s[1]);
		}
		for (let i = 0; i < 80; i++) {
			const t = sum([
					v[14],
					v[15],
					mix(v[8], v[9], 14, 18, 41),
					mix(v[9], v[8], 14, 18, 41),
					(v[8] & v[10]) ^ (~v[8] & v[12]),
					(v[9] & v[11]) ^ (~v[9] & v[13]),
					i < 64 ? sha_words[i] : sha_wide_high[i - 64],
					sha_wide_low[i],
					w[i * 2],
					w[i * 2 + 1]
				]),
				u = sum([
					t[0],
					t[1],
					mix(v[0], v[1], 28, 34, 39),
					mix(v[1], v[0], 28, 34, 39),
					(v[0] & v[2]) ^ (v[0] & v[4]) ^ (v[2] & v[4]),
					(v[1] & v[3]) ^ (v[1] & v[5]) ^ (v[3] & v[5])
				]),
				e = sum([v[6], v[7], t[0], t[1]]);
			for (let j = 15; j > 1; j--) v[j] = v[j - 2];
			v[0] = u[0];
			v[1] = u[1];
			v[8] = e[0];
			v[9] = e[1];
		}
		for (let i = 0; i < 16; i += 2) {
			const s = sum([h[i], h[i + 1], v[i], v[i + 1]]);
			h[i] = s[0];
			h[i + 1] = s[1];
		}
	}
	return words_out(h, name === 'SHA-384' ? 12 : 16);
}
/** Whether bytes are what the attribute `integrity` says. Only the strongest kind of digest in it counts. */
function keeps_integrity(b, integrity) {
	const all = words(integrity);
	let best = '',
		wanted = [];
	for (let i = 0; i < all.length; i++) {
		const at = $indexOf(all[i], '-', 0),
			kind = ascii_lower($sub(all[i], 0, $max(at, 0)));
		if (kind !== 'sha256' && kind !== 'sha384' && kind !== 'sha512') continue;
		const value = split($sub(all[i], at + 1, all[i].length), '?')[0];
		if (kind > best) {
			best = kind;
			wanted = [];
		}
		if (kind === best) $push(wanted, joined(split(joined(split(value, '-'), '+'), '_'), '/'));
	}
	return best === '' || has(wanted, to_base64(digest_of(`SHA-${$sub(best, 3, 6)}`, b)));
}
/** Reads bytes whole, in the encoding that their first bytes tell, or else in `enc`. */
const decode_marked = (enc, b) =>
	decode_bytes(
		b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf
			? 'utf-8'
			: b[0] === 0xff && b[1] === 0xfe
				? 'utf-16le'
				: b[0] === 0xfe && b[1] === 0xff
					? 'utf-16be'
					: enc,
		b,
		false,
		false
	);
function sha256(given) {
	const b = digest_input(given, 64, 8),
		h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19],
		turn = (x, n) => (x >>> n) | (x << (32 - n));
	for (let at = 0; at < b.length; at += 64) {
		const w = [];
		for (let i = 0; i < 64; i++) {
			if (i < 16) {
				const j = at + i * 4;
				$push(w, (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3]);
			} else {
				const x = w[i - 15],
					y = w[i - 2];
				$push(w, (w[i - 16] + (turn(x, 7) ^ turn(x, 18) ^ (x >>> 3)) + w[i - 7] + (turn(y, 17) ^ turn(y, 19) ^ (y >>> 10))) | 0);
			}
		}
		let a = h[0],
			c = h[1],
			d = h[2],
			e = h[3],
			f = h[4],
			g = h[5],
			k = h[6],
			l = h[7];
		for (let i = 0; i < 64; i++) {
			const t = (l + (turn(f, 6) ^ turn(f, 11) ^ turn(f, 25)) + ((f & g) ^ (~f & k)) + sha_words[i] + w[i]) | 0,
				u = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
			l = k;
			k = g;
			g = f;
			f = (e + t) | 0;
			e = d;
			d = c;
			c = a;
			a = (t + u) | 0;
		}
		const next = [a, c, d, e, f, g, k, l];
		for (let i = 0; i < 8; i++) h[i] = (h[i] + next[i]) | 0;
	}
	return words_out(h, 8);
}
