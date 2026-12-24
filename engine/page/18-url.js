// Addresses.
//
// A parsed one is { scheme, username, password, host, port, path, query, fragment }. The host is a text as it is written, or
// null. The path is a list of parts, or a text if it is only that. The port, query and fragment can be null.

const usual_ports = { __proto__: null, ftp: 21, file: null, http: 80, https: 443, ws: 80, wss: 443 };
const is_special = (u) => usual_ports[u.scheme] !== undefined;

// Bytes of UTF-8

/** Calls `f` with each byte that a text has. */
function each_byte(s, f) {
	for (let i = 0; i < s.length; i++) {
		let c = $charCode(s, i);
		if (c >= 0xd800 && c < 0xe000) {
			const d = c < 0xdc00 && i + 1 < s.length ? $charCode(s, i + 1) : 0;
			if (d >= 0xdc00 && d < 0xe000) {
				c = 0x10000 + ((c - 0xd800) << 10) + d - 0xdc00;
				i++;
			} else c = 0xfffd;
		}
		if (c < 0x80) f(c);
		else if (c < 0x800) {
			f(0xc0 | (c >> 6));
			f(0x80 | (c & 63));
		} else if (c < 0x10000) {
			f(0xe0 | (c >> 12));
			f(0x80 | ((c >> 6) & 63));
			f(0x80 | (c & 63));
		} else {
			f(0xf0 | (c >> 18));
			f(0x80 | ((c >> 12) & 63));
			f(0x80 | ((c >> 6) & 63));
			f(0x80 | (c & 63));
		}
	}
}
const bytes_of = (s) => {
	const out = [];
	each_byte(s, (b) => {
		$push(out, b);
	});
	return out;
};
/** Reads UTF-8. `state` keeps what is left of a character if more bytes can come. Gives undefined if `fatal` and wrong. */
function read_utf8(bytes, from, to, fatal, state = { __proto__: null, need: 0, point: 0, low: 0x80, high: 0xbf }, more = false) {
	let out = '';
	const bad = () => {
		out += '\ufffd';
		return fatal;
	};
	for (let i = from; i < to; i++) {
		const b = bytes[i];
		if (state.need === 0) {
			if (b < 0x80) out += $char(b);
			else if (b >= 0xc2 && b <= 0xdf) {
				state.need = 1;
				state.point = b & 31;
			} else if (b >= 0xe0 && b <= 0xef) {
				state.need = 2;
				state.point = b & 15;
				if (b === 0xe0) state.low = 0xa0;
				if (b === 0xed) state.high = 0x9f;
			} else if (b >= 0xf0 && b <= 0xf4) {
				state.need = 3;
				state.point = b & 7;
				if (b === 0xf0) state.low = 0x90;
				if (b === 0xf4) state.high = 0x8f;
			} else if (bad()) return undefined;
		} else if (b < state.low || b > state.high) {
			state.need = 0;
			state.low = 0x80;
			state.high = 0xbf;
			if (bad()) return undefined;
			i--;
		} else {
			state.low = 0x80;
			state.high = 0xbf;
			state.point = (state.point << 6) | (b & 63);
			if (--state.need === 0) out += point_text(state.point);
		}
	}
	if (!more && state.need > 0) {
		state.need = 0;
		state.low = 0x80;
		state.high = 0xbf;
		if (bad()) return undefined;
	}
	return out;
}
const big_hex = '0123456789ABCDEF';
const byte_text = (b) => `%${$sub(big_hex, b >> 4, (b >> 4) + 1)}${$sub(big_hex, b & 15, (b & 15) + 1)}`;
/** Writes what is in `set`, and all that is not ASCII, with percent signs. */
function percent_encoded(s, set) {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c > 32 && c < 127 && $indexOf(set, $char(c), 0) < 0) continue;
		if (c === 32 && $indexOf(set, ' ', 0) < 0) continue;
		const wide = c >= 0xd800 && c < 0xdc00 && i + 1 < s.length ? 2 : 1;
		out += $sub(s, from, i);
		each_byte($sub(s, i, i + wide), (b) => {
			out += byte_text(b);
		});
		i += wide - 1;
		from = i + 1;
	}
	return from === 0 ? s : out + $sub(s, from, s.length);
}
const fragment_set = ' "<>`',
	query_set = ' "#<>',
	special_query_set = ' "#<>\'',
	path_set = ' "#<>?^`{}',
	user_set = ' "#<>?^`{}/:;=@[\\]|';
function percent_bytes(s) {
	const raw = bytes_of(s),
		out = [];
	for (let i = 0; i < raw.length; i++) {
		if (raw[i] === 37 && i + 2 < raw.length) {
			const a = hex_digit(raw[i + 1]),
				b = hex_digit(raw[i + 2]);
			if (a >= 0 && b >= 0) {
				$push(out, a * 16 + b);
				i += 2;
				continue;
			}
		}
		$push(out, raw[i]);
	}
	return out;
}
const percent_decoded = (s) => {
	const b = percent_bytes(s);
	return read_utf8(b, 0, b.length, false);
};

// Hosts

const from36 = (s, a, b) => {
	let n = 0;
	for (let i = a; i < b; i++) {
		const c = $charCode(s, i);
		n = n * 36 + (c < 58 ? c - 48 : c - 87);
	}
	return n;
};
/** Goes through a table of spans: calls `f` with the start, the end and what follows until it gives something. */
function in_table(s, c) {
	let i = 0;
	while (i < s.length) {
		while (i < s.length && is_space($charCode(s, i))) i++;
		if (i >= s.length) return undefined;
		const a = i;
		while (i < s.length && ((x) => (x >= 48 && x <= 57) || (x >= 97 && x <= 122))($charCode(s, i))) i++;
		const first = from36(s, a, i);
		if (first > c) return undefined;
		let last = first;
		if ($charCode(s, i) === 45) {
			const b = ++i;
			while (i < s.length && ((x) => (x >= 48 && x <= 57) || (x >= 97 && x <= 122))($charCode(s, i))) i++;
			last = from36(s, b, i);
		}
		const rest = i;
		while (i < s.length && !is_space($charCode(s, i))) i++;
		if (c <= last) return [first, last, $sub(s, rest, i)];
	}
	return undefined;
}
const has_kind = (kind, c) => in_table(idna_kinds[kind], c) !== undefined;
/** What a character of a host turns into, or undefined if it cannot be there. */
function host_character(c) {
	if (c < 128) return ascii_lower($char(c));
	const found = in_table(idna_table, c),
		same = point_text(c);
	if (found === undefined) return same;
	const x16 = found,
		first = x16[0],
		how = x16[2],
		mark = $charCode(how, 0);
	if (mark === 33) return undefined;
	if (mark === 126) return (c - first) % 2 === 0 ? point_text(c + 1) : same;
	if (mark === 62 || mark === 60) {
		const n = from36(how, 1, how.length);
		return point_text(mark === 62 ? c + n : c - n);
	}
	let out = '';
	if (how.length > 1) {
		const all = split($sub(how, 1, how.length), '+');
		for (let i = 0; i < all.length; i++) out += point_text(from36(all[i], 0, all[i].length));
	}
	return out;
}
const points_of = (s) => {
	const out = [];
	for (let i = 0; i < s.length; i++) {
		const c = code_point(s, i);
		if (c > 0xffff) i++;
		$push(out, c);
	}
	return out;
};
function idna_mapped(s) {
	const all = points_of(s);
	let out = '';
	for (let i = 0; i < all.length; i++) {
		const x = host_character(all[i]);
		if (x === undefined) return undefined;
		out += x;
	}
	return $normalize(out, 'NFC');
}
const puny_bias = (d, n, first) => {
	d = $trunc(first ? d / 700 : d / 2);
	d += $trunc(d / n);
	let k = 0;
	while (d > 455) {
		d = $trunc(d / 35);
		k += 36;
	}
	return k + $trunc((36 * d) / (d + 38));
};
function punycode(all) {
	let out = '',
		n = 128,
		delta = 0,
		bias = 72,
		done = 0;
	for (let i = 0; i < all.length; i++)
		if (all[i] < 128) {
			out += $char(all[i]);
			done++;
		}
	const basic = done;
	if (basic > 0) out += '-';
	while (done < all.length) {
		let m = 0x7fffffff;
		for (let i = 0; i < all.length; i++) if (all[i] >= n && all[i] < m) m = all[i];
		delta += (m - n) * (done + 1);
		n = m;
		for (let i = 0; i < all.length; i++) {
			if (all[i] < n) delta++;
			if (all[i] !== n) continue;
			let q = delta;
			for (let k = 36; ; k += 36) {
				const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
				if (q < t) break;
				const d = t + ((q - t) % (36 - t));
				out += $char(d < 26 ? d + 97 : d + 22);
				q = $trunc((q - t) / (36 - t));
			}
			out += $char(q < 26 ? q + 97 : q + 22);
			bias = puny_bias(delta, done + 1, done === basic);
			delta = 0;
			done++;
		}
		delta++;
		n++;
	}
	return out;
}
function from_punycode(s) {
	const out = [];
	let cut = s.length - 1;
	while (cut >= 0 && $charCode(s, cut) !== 45) cut--;
	for (let i = 0; i < cut; i++) {
		if ($charCode(s, i) >= 128) return undefined;
		$push(out, $charCode(s, i));
	}
	let n = 128,
		i = 0,
		bias = 72;
	for (let at = cut > 0 ? cut + 1 : 0; at < s.length;) {
		const old = i;
		for (let w = 1, k = 36; ; k += 36) {
			if (at >= s.length) return undefined;
			const c = $charCode(s, at++),
				d = c >= 48 && c <= 57 ? c - 22 : (c | 32) >= 97 && (c | 32) <= 122 ? (c | 32) - 97 : -1;
			if (d < 0) return undefined;
			i += d * w;
			if (i > 0x7fffffff) return undefined;
			const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
			if (d < t) break;
			w *= 36 - t;
		}
		bias = puny_bias(i - old, out.length + 1, old === 0);
		n += $trunc(i / (out.length + 1));
		i %= out.length + 1;
		if (n > 0x10ffff || (n >= 0xd800 && n < 0xe000)) return undefined;
		put_in(out, i++, n);
	}
	return out;
}
/** Whether a part of a host that is not only ASCII is one: how its marks join, and which way it is written. */
function good_label(all, both_ways) {
	if (all.length === 0) return true;
	if (has_kind('m', all[0])) return false;
	for (let i = 0; i < all.length; i++) {
		if (all[i] !== 0x200c && all[i] !== 0x200d) continue;
		if (i > 0 && has_kind('v', all[i - 1])) continue;
		if (all[i] === 0x200d) return false;
		let a = i - 1,
			b = i + 1;
		while (a >= 0 && has_kind('t', all[a])) a--;
		while (b < all.length && has_kind('t', all[b])) b++;
		if (a < 0 || b >= all.length || !has_kind('j', all[a]) || !has_kind('k', all[b])) return false;
	}
	if (!both_ways) return true;
	const kind = (c) =>
			has_kind('r', c)
				? 'r'
				: has_kind('a', c)
					? 'a'
					: has_kind('e', c)
						? 'e'
						: has_kind('n', c)
							? 'n'
							: has_kind('o', c)
								? 'o'
								: 'l',
		first = kind(all[0]);
	if (first !== 'r' && first !== 'l') return false;
	let last = first,
		european = false,
		arabic = false;
	for (let i = 0; i < all.length; i++) {
		const k = kind(all[i]);
		if (first === 'r' ? k === 'l' : k === 'r' || k === 'a') return false;
		if (k === 'e') european = true;
		if (k === 'a') arabic = true;
		if (k !== 'n') last = k;
	}
	return first === 'r' ? last !== 'o' && !(european && arabic) : last === 'l' || last === 'e';
}
/** The name of a host in ASCII, or undefined if it is none. */
function host_to_ascii(s) {
	let plain = true;
	for (let i = 0; i < s.length; i++) if ($charCode(s, i) >= 128) plain = false;
	// Names in ASCII are not looked into, not even those that say they stand for others.
	if (plain) return ascii_lower(s);
	const all = idna_mapped(s);
	if (all === undefined) return undefined;
	const labels = split(all, '.'),
		read = [];
	let both_ways = false;
	for (let i = 0; i < labels.length; i++) {
		let p = points_of(labels[i]);
		if (starts_with(labels[i], 'xn--')) {
			p = from_punycode($sub(labels[i], 4, labels[i].length));
			if (p === undefined || p.length === 0) return undefined;
			let back = '',
				wide = false;
			for (let j = 0; j < p.length; j++) {
				back += point_text(p[j]);
				if (p[j] >= 128) wide = true;
			}
			if (!wide || idna_mapped(back) !== back) return undefined;
		}
		$push(read, p);
		for (let j = 0; j < p.length; j++) if (p[j] >= 128 && (has_kind('r', p[j]) || has_kind('a', p[j]))) both_ways = true;
	}
	let out = '';
	for (let i = 0; i < read.length; i++) {
		if (!good_label(read[i], both_ways)) return undefined;
		let wide = false;
		for (let j = 0; j < read[i].length; j++) if (read[i][j] >= 128) wide = true;
		out += `${i > 0 ? '.' : ''}${wide ? `xn--${punycode(read[i])}` : labels[i]}`;
	}
	return out;
}
const not_in_hosts = '\0\t\n\r #/:<>?@[\\]^|';
function read_host(s, special) {
	if ($charCode(s, 0) === 91) return ends_with(s, ']') ? read_ipv6($sub(s, 1, s.length - 1)) : undefined;
	if (!special) {
		for (let i = 0; i < s.length; i++) if ($indexOf(not_in_hosts, $sub(s, i, i + 1), 0) >= 0) return undefined;
		return percent_encoded(s, '');
	}
	const host = host_to_ascii(percent_decoded(s));
	if (host === undefined || host === '') return undefined;
	for (let i = 0; i < host.length; i++) {
		const c = $charCode(host, i);
		if (c <= 32 || c === 127 || c === 37 || $indexOf(not_in_hosts, $char(c), 0) >= 0) return undefined;
	}
	const parts = split(host, '.');
	let last = parts.length - 1;
	if (parts[last] === '' && last > 0) last--;
	return ipv4_number(parts[last]) !== undefined || (parts[last] !== '' && only_digits(parts[last]))
		? read_ipv4(parts, last + 1)
		: host;
}
const only_digits = (s) => {
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c < 48 || c > 57) return false;
	}
	return true;
};
/** A part of an address in decimal, octal or hexadecimal. */
function ipv4_number(s) {
	if (s === '') return undefined;
	let base = 10,
		i = 0,
		n = 0;
	if ($charCode(s, 0) === 48 && s.length > 1) {
		if (($charCode(s, 1) | 32) === 120) {
			base = 16;
			i = 2;
		} else {
			base = 8;
			i = 1;
		}
	}
	for (; i < s.length; i++) {
		const d = hex_digit($charCode(s, i));
		if (d < 0 || d >= base) return undefined;
		n = n * base + d;
	}
	return n;
}
function read_ipv4(parts, count) {
	if (count > 4) return undefined;
	let n = 0;
	for (let i = 0; i < count; i++) {
		const x = ipv4_number(parts[i]);
		if (x === undefined || (i < count - 1 ? x > 255 : x >= 256 ** (5 - count))) return undefined;
		n += i < count - 1 ? x * 256 ** (3 - i) : x;
	}
	return `${$trunc(n / 16777216)}.${$trunc(n / 65536) % 256}.${$trunc(n / 256) % 256}.${n % 256}`;
}
function read_ipv6(s) {
	const all = [0, 0, 0, 0, 0, 0, 0, 0],
		at = (i) => (i < s.length ? $charCode(s, i) : -1),
		digit = (c) => c >= 48 && c <= 57;
	let piece = 0,
		gap = -1,
		i = 0;
	if (at(0) === 58) {
		if (at(1) !== 58) return undefined;
		i = 2;
		gap = ++piece;
	}
	while (i < s.length) {
		if (piece === 8) return undefined;
		if (at(i) === 58) {
			if (gap >= 0) return undefined;
			i++;
			gap = ++piece;
			continue;
		}
		let value = 0,
			count = 0;
		while (count < 4 && i < s.length && hex_digit(at(i)) >= 0) {
			value = value * 16 + hex_digit(at(i));
			i++;
			count++;
		}
		if (at(i) === 46) {
			if (count === 0) return undefined;
			i -= count;
			if (piece > 6) return undefined;
			let seen = 0;
			while (i < s.length) {
				let v = -1;
				if (seen > 0) {
					if (at(i) === 46 && seen < 4) i++;
					else return undefined;
				}
				if (!digit(at(i))) return undefined;
				while (digit(at(i))) {
					const d = at(i) - 48;
					if (v < 0) v = d;
					else if (v === 0) return undefined;
					else v = v * 10 + d;
					if (v > 255) return undefined;
					i++;
				}
				all[piece] = all[piece] * 256 + v;
				seen++;
				if (seen === 2 || seen === 4) piece++;
			}
			if (seen !== 4) return undefined;
			break;
		} else if (at(i) === 58) {
			i++;
			if (i >= s.length) return undefined;
		} else if (i < s.length) return undefined;
		all[piece++] = value;
	}
	if (gap >= 0) {
		let swaps = piece - gap;
		piece = 7;
		while (piece !== 0 && swaps > 0) {
			const x = all[gap + swaps - 1];
			all[gap + swaps - 1] = all[piece];
			all[piece] = x;
			piece--;
			swaps--;
		}
	} else if (piece !== 8) return undefined;
	let best = -1,
		size = 1;
	for (let a = 0; a < 8; a++) {
		let b = a;
		while (b < 8 && all[b] === 0) b++;
		if (b - a > size) {
			best = a;
			size = b - a;
		}
		if (b > a) a = b;
	}
	let out = '[';
	for (let k = 0; k < 8; k++) {
		if (k === best) {
			out += k === 0 ? '::' : ':';
			k += size - 1;
			continue;
		}
		out += hex_text(all[k]);
		if (k < 7) out += ':';
	}
	return `${out}]`;
}

// Reading

const drive_letter = (s) =>
	s.length === 2 && is_ascii_letter($charCode(s, 0)) && ($charCode(s, 1) === 58 || $charCode(s, 1) === 124);
const starts_with_drive = (s, i) =>
	i + 1 < s.length && drive_letter($sub(s, i, i + 2)) && (i + 2 === s.length || $indexOf('/\\?#', $sub(s, i + 2, i + 3), 0) >= 0);
const single_dot = (s) => {
		const l = ascii_lower(s);
		return l === '.' || l === '%2e';
	},
	double_dot = (s) => {
		const l = ascii_lower(s);
		return l === '..' || l === '.%2e' || l === '%2e.' || l === '%2e%2e';
	};
function shorten(u) {
	if (
		u.scheme === 'file' &&
		u.path.length === 1 &&
		u.path[0].length === 2 &&
		drive_letter(u.path[0]) &&
		$charCode(u.path[0], 1) === 58
	)
		return;
	if (u.path.length > 0) $pop(u.path);
}
const without_line_ends = (s) => {
	let out = '',
		from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = $charCode(s, i);
		if (c === 9 || c === 10 || c === 13) {
			out += $sub(s, from, i);
			from = i + 1;
		}
	}
	return from === 0 ? s : out + $sub(s, from, s.length);
};
/** Reads an address, or gives null. */
function parse_url(s, base = null, encoding = undefined) {
	let a = 0,
		b = s.length;
	while (a < b && $charCode(s, a) <= 32) a++;
	while (b > a && $charCode(s, b - 1) <= 32) b--;
	return run_url(
		without_line_ends($sub(s, a, b)),
		base ?? null,
		{ __proto__: null, scheme: '', username: '', password: '', host: null, port: null, path: [], query: null, fragment: null },
		undefined,
		encoding
	);
}
/** The steps of the standard. With `only`, it starts there and changes a part of `u`. Gives null if it is wrong. */
function run_url(s, base, u, only, encoding = undefined) {
	const n = s.length,
		code = (i) => (i < n ? $charCode(s, i) : -1),
		slash = (c) => c === 47 || (c === 92 && is_special(u)),
		ends = (c) => c < 0 || c === 47 || c === 63 || c === 35 || (c === 92 && is_special(u));
	let state = only ?? 'scheme start',
		i = 0,
		buffer = '';
	for (; ; i++) {
		const c = code(i);
		switch (state) {
			case 'scheme start':
				if (is_ascii_letter(c)) {
					buffer = ascii_lower($char(c));
					state = 'scheme';
				} else if (only === undefined) {
					state = 'no scheme';
					i--;
				} else return null;
				break;
			case 'scheme':
				if (is_ascii_letter(c) || (c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) buffer += ascii_lower($char(c));
				else if (c === 58) {
					if (only !== undefined) {
						if ((usual_ports[u.scheme] !== undefined) !== (usual_ports[buffer] !== undefined)) return u;
						if ((u.username !== '' || u.password !== '' || u.port !== null) && buffer === 'file') return u;
						if (u.scheme === 'file' && (u.host === '' || u.host === null)) return u;
						u.scheme = buffer;
						if (u.port === usual_ports[buffer]) u.port = null;
						return u;
					}
					u.scheme = buffer;
					buffer = '';
					if (u.scheme === 'file') state = 'file';
					else if (is_special(u) && base !== null && base.scheme === u.scheme) state = 'special relative or authority';
					else if (is_special(u)) state = 'special authority slashes';
					else if (code(i + 1) === 47) {
						state = 'path or authority';
						i++;
					} else {
						u.path = '';
						state = 'opaque path';
					}
				} else if (only === undefined) {
					buffer = '';
					state = 'no scheme';
					i = -1;
				} else return null;
				break;
			case 'no scheme':
				if (base === null || (typeof base.path === 'string' && c !== 35)) return null;
				if (typeof base.path === 'string') {
					u.scheme = base.scheme;
					u.path = base.path;
					u.query = base.query;
					u.fragment = '';
					state = 'fragment';
				} else {
					state = base.scheme === 'file' ? 'file' : 'relative';
					i--;
				}
				break;
			case 'special relative or authority':
				if (c === 47 && code(i + 1) === 47) {
					state = 'special authority ignore slashes';
					i++;
				} else {
					state = 'relative';
					i--;
				}
				break;
			case 'path or authority':
				if (c === 47) state = 'authority';
				else {
					state = 'path';
					i--;
				}
				break;
			case 'relative':
				u.scheme = base.scheme;
				if (c === 47) state = 'relative slash';
				else if (is_special(u) && c === 92) state = 'relative slash';
				else {
					u.username = base.username;
					u.password = base.password;
					u.host = base.host;
					u.port = base.port;
					u.path = copy(base.path);
					u.query = base.query;
					if (c === 63) {
						u.query = '';
						state = 'query';
					} else if (c === 35) {
						u.fragment = '';
						state = 'fragment';
					} else if (c >= 0) {
						u.query = null;
						shorten(u);
						state = 'path';
						i--;
					}
				}
				break;
			case 'relative slash':
				if (is_special(u) && (c === 47 || c === 92)) state = 'special authority ignore slashes';
				else if (c === 47) state = 'authority';
				else {
					u.username = base.username;
					u.password = base.password;
					u.host = base.host;
					u.port = base.port;
					state = 'path';
					i--;
				}
				break;
			case 'special authority slashes':
				if (c === 47 && code(i + 1) === 47) {
					state = 'special authority ignore slashes';
					i++;
				} else {
					state = 'special authority ignore slashes';
					i--;
				}
				break;
			case 'special authority ignore slashes':
				if (c !== 47 && c !== 92) {
					state = 'authority';
					i--;
				}
				break;
			case 'authority': {
				let stop = i,
					at = -1;
				while (!ends(code(stop))) {
					if (code(stop) === 64) at = stop;
					stop++;
				}
				if (at >= 0) {
					if (at + 1 === stop) return null;
					const who = $sub(s, i, at),
						colon = $indexOf(who, ':', 0);
					u.username = percent_encoded(colon < 0 ? who : $sub(who, 0, colon), user_set);
					if (colon >= 0) u.password = percent_encoded($sub(who, colon + 1, who.length), user_set);
					i = at + 1;
				}
				state = 'host';
				i--;
				break;
			}
			case 'host': {
				if (only !== undefined && u.scheme === 'file') {
					state = 'file host';
					i--;
					break;
				}
				let stop = i,
					inside = false;
				for (;;) {
					const d = code(stop);
					if (d === 58 && !inside) break;
					if (ends(d)) break;
					if (d === 91) inside = true;
					if (d === 93) inside = false;
					stop++;
				}
				const word = $sub(s, i, stop);
				if (code(stop) === 58 && !inside) {
					if (word === '') return null;
					if (only === 'hostname') return null;
					const h = read_host(word, is_special(u));
					if (h === undefined) return null;
					u.host = h;
					i = stop;
					state = 'port';
					buffer = '';
					break;
				}
				if (is_special(u) && word === '') return null;
				if (only !== undefined && word === '' && (u.username !== '' || u.password !== '' || u.port !== null)) return null;
				const h = word === '' ? '' : read_host(word, is_special(u));
				if (h === undefined) return null;
				u.host = h;
				if (only !== undefined) return u;
				state = 'path start';
				i = stop - 1;
				break;
			}
			case 'hostname':
				state = 'host';
				i--;
				break;
			case 'port': {
				let stop = i;
				while (code(stop) >= 48 && code(stop) <= 57) stop++;
				if (!ends(code(stop)) && only === undefined) return null;
				const word = $sub(s, i, stop);
				if (word !== '') {
					const p = $toNumber(word);
					if (p > 65535) return only === 'host' ? u : null;
					u.port = p === usual_ports[u.scheme] ? null : p;
				} else if (only === 'port' && !ends(code(stop))) return null;
				if (only !== undefined) return u;
				state = 'path start';
				i = stop - 1;
				break;
			}
			case 'file':
				u.scheme = 'file';
				u.host = '';
				if (c === 47 || c === 92) state = 'file slash';
				else if (base !== null && base.scheme === 'file') {
					u.host = base.host;
					u.path = copy(base.path);
					u.query = base.query;
					if (c === 63) {
						u.query = '';
						state = 'query';
					} else if (c === 35) {
						u.fragment = '';
						state = 'fragment';
					} else if (c >= 0) {
						u.query = null;
						if (!starts_with_drive(s, i)) shorten(u);
						else u.path = [];
						state = 'path';
						i--;
					}
				} else {
					state = 'path';
					i--;
				}
				break;
			case 'file slash':
				if (c === 47 || c === 92) state = 'file host';
				else {
					if (base !== null && base.scheme === 'file') {
						u.host = base.host;
						if (
							!starts_with_drive(s, i) &&
							base.path.length > 0 &&
							drive_letter(base.path[0]) &&
							$charCode(base.path[0], 1) === 58
						)
							$push(u.path, base.path[0]);
					}
					state = 'path';
					i--;
				}
				break;
			case 'file host': {
				let stop = i;
				while ($indexOf('/\\?#', code(stop) < 0 ? '#' : $char(code(stop)), 0) < 0) stop++;
				const word = $sub(s, i, stop);
				i = stop - 1;
				if (only === undefined && drive_letter(word)) {
					state = 'path';
					i = stop - 3;
					break;
				}
				let h = word === '' ? '' : read_host(word, true);
				if (h === undefined) return null;
				if (h === 'localhost') h = '';
				u.host = h;
				if (only !== undefined) return u;
				state = 'path start';
				break;
			}
			case 'path start':
				if (is_special(u)) {
					state = 'path';
					if (!slash(c)) i--;
				} else if (only === undefined && c === 63) {
					u.query = '';
					state = 'query';
				} else if (only === undefined && c === 35) {
					u.fragment = '';
					state = 'fragment';
				} else if (c >= 0) {
					state = 'path';
					if (c !== 47) i--;
				} else if (only !== undefined && u.host === null) $push(u.path, '');
				break;
			case 'path': {
				let stop = i;
				for (;;) {
					const d = code(stop);
					if (d < 0 || d === 47 || (d === 92 && is_special(u)) || (only === undefined && (d === 63 || d === 35))) break;
					stop++;
				}
				let word = percent_encoded($sub(s, i, stop), path_set);
				const d = code(stop);
				if (double_dot(word)) {
					shorten(u);
					if (!slash(d)) $push(u.path, '');
				} else if (single_dot(word)) {
					if (!slash(d)) $push(u.path, '');
				} else {
					if (u.scheme === 'file' && u.path.length === 0 && drive_letter(word)) word = `${$sub(word, 0, 1)}:`;
					$push(u.path, word);
				}
				i = stop;
				if (d === 63) {
					u.query = '';
					state = 'query';
				} else if (d === 35) {
					u.fragment = '';
					state = 'fragment';
				} else if (d < 0) return u;
				break;
			}
			case 'opaque path': {
				let stop = i;
				while (code(stop) >= 0 && code(stop) !== 63 && code(stop) !== 35) stop++;
				let word = $sub(s, i, stop);
				if (code(stop) >= 0 && ends_with(word, ' ')) word = `${$sub(word, 0, word.length - 1)}%20`;
				u.path = percent_encoded(word, '');
				i = stop;
				if (code(stop) === 63) {
					u.query = '';
					state = 'query';
				} else if (code(stop) === 35) {
					u.fragment = '';
					state = 'fragment';
				}
				break;
			}
			case 'query': {
				let stop = i;
				while (code(stop) >= 0 && (only !== undefined || code(stop) !== 35)) stop++;
				u.query +=
					is_special(u) && encoding !== undefined
						? percent_encoded_in(encoding, $sub(s, i, stop), special_query_set)
						: percent_encoded($sub(s, i, stop), is_special(u) ? special_query_set : query_set);
				i = stop;
				if (code(stop) === 35) {
					u.fragment = '';
					state = 'fragment';
				}
				break;
			}
			case 'fragment':
				u.fragment += percent_encoded($sub(s, i, n), fragment_set);
				return u;
		}
		if (i >= n) return u;
	}
}

// Writing

const host_text = (h) => h ?? '';
const full_host = (u) => (u.host === null ? '' : u.port === null ? u.host : `${u.host}:${u.port}`);
const url_path = (u) => {
	if (typeof u.path === 'string') return u.path;
	let out = '';
	for (let i = 0; i < u.path.length; i++) out += `/${u.path[i]}`;
	return out;
};
function url_text(u, fragment = true) {
	let out = `${u.scheme}:`;
	if (u.host !== null) {
		out += '//';
		if (u.username !== '' || u.password !== '') out += `${u.username}${u.password === '' ? '' : `:${u.password}`}@`;
		out += full_host(u);
	} else if (typeof u.path !== 'string' && u.path.length > 1 && u.path[0] === '') out += '/.';
	out += url_path(u);
	if (u.query !== null) out += `?${u.query}`;
	if (fragment && u.fragment !== null) out += `#${u.fragment}`;
	return out;
}
function origin_text(u) {
	if (u.scheme === 'blob' && typeof u.path === 'string') {
		const inner = parse_url(u.path);
		return inner !== null && (inner.scheme === 'http' || inner.scheme === 'https') ? origin_text(inner) : 'null';
	}
	return u.scheme === 'http' || u.scheme === 'https' || u.scheme === 'ws' || u.scheme === 'wss' || u.scheme === 'ftp'
		? `${u.scheme}://${full_host(u)}`
		: 'null';
}
function url_part(u, part) {
	switch (part) {
		case 'protocol':
			return `${u.scheme}:`;
		case 'username':
			return u.username;
		case 'password':
			return u.password;
		case 'host':
			return full_host(u);
		case 'hostname':
			return host_text(u.host);
		case 'port':
			return u.port === null ? '' : `${u.port}`;
		case 'pathname':
			return url_path(u);
		case 'search':
			return u.query === null || u.query === '' ? '' : `?${u.query}`;
		case 'hash':
			return u.fragment === null || u.fragment === '' ? '' : `#${u.fragment}`;
	}
}
const restore = (u, old) => {
	for (const k in old) u[k] = old[k];
};
/** Changes one part. What makes no sense changes nothing. */
function write_part(u, part, x) {
	const cannot = u.host === null || u.host === '' || u.scheme === 'file',
		plain = typeof u.path === 'string',
		old = { __proto__: null };
	for (const k in u) old[k] = u[k];
	const run = (state, s) => {
		if (run_url(without_line_ends(s), null, u, state) === null) restore(u, old);
	};
	switch (part) {
		case 'protocol':
			run('scheme start', `${x}:`);
			break;
		case 'username':
			if (!cannot) u.username = percent_encoded(x, user_set);
			break;
		case 'password':
			if (!cannot) u.password = percent_encoded(x, user_set);
			break;
		case 'host':
			if (!plain) run('host', x);
			break;
		case 'hostname':
			if (!plain) run('hostname', x);
			break;
		case 'port':
			if (cannot) return;
			if (x === '') u.port = null;
			else run('port', x);
			break;
		case 'pathname':
			if (plain) return;
			u.path = [];
			run('path start', x);
			break;
		case 'search': {
			const q = $charCode(x, 0) === 63 ? $sub(x, 1, x.length) : x;
			if (x === '') {
				u.query = null;
				return;
			}
			u.query = '';
			run('query', q);
			break;
		}
		case 'hash': {
			const f = $charCode(x, 0) === 35 ? $sub(x, 1, x.length) : x;
			if (x === '') {
				u.fragment = null;
				return;
			}
			u.fragment = '';
			run('fragment', f);
			break;
		}
	}
}

const url_of = (x) => ($isObject(x) && x.$parsed_url !== undefined ? x : illegal());
const read_or_fail = (s, base) => {
	let b = null;
	if (base !== undefined) {
		b = parse_url(well_formed(base));
		if (b === null) type_failure("Failed to construct 'URL': Invalid base URL");
	}
	const u = parse_url(well_formed(s), b);
	return u ?? type_failure("Failed to construct 'URL': Invalid URL");
};
const new_url = (proto, u) => {
	const x = $make(proto, 'Plain');
	x.$parsed_url = u;
	x.$params = new_params(URLSearchParams.prototype, read_form(u.query ?? ''));
	x.$params.$about = x;
	return x;
};
const URL = new_interface(
	'URL',
	null,
	function (url, base) {
		url = well_formed(url);
		return new_url(proto_for(this, URL), read_or_fail(url, base));
	},
	{
		get href() {
			return url_text(url_of(this).$parsed_url);
		},
		set href(x) {
			const t = url_of(this),
				u = parse_url(well_formed(x));
			if (u === null) type_failure("Failed to set the 'href' property on 'URL': Invalid URL");
			t.$parsed_url = u;
			t.$params.$pairs = read_form(u.query ?? '');
		},
		get origin() {
			return origin_text(url_of(this).$parsed_url);
		},
		get searchParams() {
			return url_of(this).$params;
		},
		toString() {
			return url_text(url_of(this).$parsed_url);
		},
		toJSON() {
			return url_text(url_of(this).$parsed_url);
		}
	},
	1
);
for (const part of url_parts)
	add_accessor(
		URL.prototype,
		part,
		function () {
			return url_part(url_of(this).$parsed_url, part);
		},
		function (x) {
			const t = url_of(this);
			write_part(t.$parsed_url, part, well_formed(x));
			if (part === 'search') t.$params.$pairs = read_form(t.$parsed_url.query ?? '');
		}
	);
$members(URL, {
	parse(url, base = undefined) {
		url = well_formed(url);
		let b = null;
		if (base !== undefined) {
			b = parse_url(well_formed(base));
			if (b === null) return null;
		}
		const u = parse_url(url, b);
		return u === null ? null : new_url(URL.prototype, u);
	},
	canParse(url, base = undefined) {
		url = well_formed(url);
		let b = null;
		if (base !== undefined) {
			b = parse_url(well_formed(base));
			if (b === null) return false;
		}
		return parse_url(url, b) !== null;
	},
	createObjectURL(x) {
		if (!is_blob(x)) type_failure("Failed to execute 'createObjectURL' on 'URL': Overload resolution failed.");
		return blob_address(x);
	},
	revokeObjectURL(url) {
		drop_blob_address(text(url));
	}
});
for (const name of ['parse', 'canParse']) $define(URL[name], 'length', 1, 4);

// Forms as text

function read_form(s) {
	const out = [],
		parts = split(s, '&'),
		plain = (x) => percent_decoded(joined(split(x, '+'), ' '));
	for (let i = 0; i < parts.length; i++) {
		if (parts[i] === '') continue;
		const at = $indexOf(parts[i], '=', 0);
		$push(out, at < 0 ? [plain(parts[i]), ''] : [plain($sub(parts[i], 0, at)), plain($sub(parts[i], at + 1, parts[i].length))]);
	}
	return out;
}
function form_encoded(s) {
	let out = '';
	each_byte(s, (b) => {
		out +=
			b === 32
				? '+'
				: is_ascii_letter(b) || (b >= 48 && b <= 57) || b === 42 || b === 45 || b === 46 || b === 95
					? $char(b)
					: byte_text(b);
	});
	return out;
}
const write_form = (pairs) => {
	let out = '';
	for (let i = 0; i < pairs.length; i++) out += `${i > 0 ? '&' : ''}${form_encoded(pairs[i][0])}=${form_encoded(pairs[i][1])}`;
	return out;
};
const new_params = (proto, pairs) => {
	const p = $make(proto, 'Plain');
	p.$pairs = pairs;
	p.$about = null;
	return p;
};
const params_of = (x) => ($isObject(x) && x.$pairs !== undefined && x.$about !== undefined ? x : illegal());
/** What the parameters are now is also the query of the address that they belong to. */
const params_changed = (p) => {
	if (p.$about === null) return;
	const s = write_form(p.$pairs);
	p.$about.$parsed_url.query = s === '' ? null : s;
};
const URLSearchParams = new_interface(
	'URLSearchParams',
	null,
	function (init = '') {
		const proto = proto_for(this, URLSearchParams),
			pairs = [];
		if (!$isObject(init)) {
			const s = well_formed(init);
			return new_params(proto, read_form($charCode(s, 0) === 63 ? $sub(s, 1, s.length) : s));
		}
		const f = init[$$iterator];
		if (f !== undefined && f !== null) {
			const list = sequence(init, (x) => sequence(x, well_formed));
			for (let i = 0; i < list.length; i++) {
				if (list[i].length !== 2)
					type_failure(
						"Failed to construct 'URLSearchParams': Failed to construct 'URLSearchParams': Sequence initializer must only contain pair elements"
					);
				$push(pairs, list[i]);
			}
			return new_params(proto, pairs);
		}
		const names = $ownKeys(init),
			at = { __proto__: null };
		for (let i = 0; i < names.length; i++) {
			const d = $getOwn(init, names[i]);
			if (d === undefined || !d.enumerable) continue;
			const name = well_formed(names[i]),
				value = well_formed(init[names[i]]);
			if (at[name] !== undefined) pairs[at[name]][1] = value;
			else {
				at[name] = pairs.length;
				$push(pairs, [name, value]);
			}
		}
		return new_params(proto, pairs);
	},
	{
		get size() {
			return params_of(this).$pairs.length;
		},
		append(name, value) {
			const p = params_of(this);
			$push(p.$pairs, [well_formed(name), well_formed(value)]);
			params_changed(p);
		},
		delete(name, value = undefined) {
			const p = params_of(this),
				left = [];
			name = well_formed(name);
			if (value !== undefined) value = well_formed(value);
			for (let i = 0; i < p.$pairs.length; i++)
				if (p.$pairs[i][0] !== name || (value !== undefined && p.$pairs[i][1] !== value)) $push(left, p.$pairs[i]);
			p.$pairs = left;
			params_changed(p);
		},
		get(name) {
			const p = params_of(this);
			name = well_formed(name);
			for (let i = 0; i < p.$pairs.length; i++) if (p.$pairs[i][0] === name) return p.$pairs[i][1];
			return null;
		},
		getAll(name) {
			const p = params_of(this),
				out = [];
			name = well_formed(name);
			for (let i = 0; i < p.$pairs.length; i++) if (p.$pairs[i][0] === name) $push(out, p.$pairs[i][1]);
			return out;
		},
		has(name, value = undefined) {
			const p = params_of(this);
			name = well_formed(name);
			if (value !== undefined) value = well_formed(value);
			for (let i = 0; i < p.$pairs.length; i++)
				if (p.$pairs[i][0] === name && (value === undefined || p.$pairs[i][1] === value)) return true;
			return false;
		},
		set(name, value) {
			const p = params_of(this),
				out = [];
			name = well_formed(name);
			value = well_formed(value);
			let found = false;
			for (let i = 0; i < p.$pairs.length; i++) {
				if (p.$pairs[i][0] !== name) $push(out, p.$pairs[i]);
				else if (!found) {
					found = true;
					$push(out, [name, value]);
				}
			}
			if (!found) $push(out, [name, value]);
			p.$pairs = out;
			params_changed(p);
		},
		sort() {
			const p = params_of(this),
				out = [];
			for (let i = 0; i < p.$pairs.length; i++) {
				let at = out.length;
				while (at > 0 && p.$pairs[i][0] < out[at - 1][0]) at--;
				put_in(out, at, p.$pairs[i]);
			}
			p.$pairs = out;
			params_changed(p);
		},
		toString() {
			return write_form(params_of(this).$pairs);
		}
	}
);
pair_iteration(URLSearchParams, 'URLSearchParams', (x) => params_of(x).$pairs);

// Origins

/** What is told apart as one origin: { scheme, host, port }, or an empty object that is only the same as itself. */
const new_origin = (proto, u) => {
	const o = $make(proto, 'Plain');
	if (u !== null && u.scheme === 'blob' && typeof u.path === 'string') u = parse_url(u.path);
	const file = u !== null && u.scheme === 'file';
	o.$known_origin =
		file || (u !== null && origin_text(u) !== 'null')
			? { __proto__: null, opaque: false, scheme: u.scheme, host: file ? '' : u.host, port: file ? null : u.port }
			: { __proto__: null, opaque: true };
	return o;
};
const an_origin = (x) => ($isObject(x) && x.$known_origin !== undefined ? x : illegal());
const other_origin = (x) =>
	$isObject(x) && x.$known_origin !== undefined ? x : type_failure("parameter 1 is not of type 'Origin'.");
/** The last two names of a host. No name that is kept for tests is shared by more than that. */
const only_for_tests = set_of('test example invalid localhost');
function is_same_site(a, b) {
	if (a.host === b.host) return true;
	const x = split(a.host, '.'),
		y = split(b.host, '.');
	if (x[x.length - 1] !== y[y.length - 1] || x[x.length - 2] !== y[y.length - 2]) return false;
	if (x.length < 2 || y.length < 2 || only_digits(x[x.length - 1]) || $charCode(a.host, 0) === 91) return false;
	// Which names people can buy a name under is in a list that is not here.
	return only_for_tests[x[x.length - 1]] === true ? true : $refuse('public suffixes');
}
const Origin = new_interface(
	'Origin',
	null,
	function () {
		return new_origin(proto_for(this, Origin), null);
	},
	{
		get opaque() {
			return an_origin(this).$known_origin.opaque;
		},
		isSameOrigin(other) {
			const x = an_origin(this).$known_origin,
				y = other_origin(other).$known_origin;
			if (x.opaque || y.opaque) return x === y;
			return x.scheme === y.scheme && x.host === y.host && x.port === y.port;
		},
		isSameSite(other) {
			const x = an_origin(this).$known_origin,
				y = other_origin(other).$known_origin;
			if (x.opaque || y.opaque) return x === y;
			return x.scheme === y.scheme && is_same_site(x, y);
		}
	}
);
$members(Origin, {
	from(value) {
		const none = () => type_failure('An origin cannot be extracted from the given parameter.');
		if (typeof value === 'string') {
			const u = parse_url($wellFormed(value));
			if (u === null) type_failure('The string provided cannot be parsed as a serialized URL.');
			return new_origin(Origin.prototype, u);
		}
		if (!$isObject(value)) none();
		if (value.$known_origin !== undefined) {
			const o = new_origin(Origin.prototype, null);
			o.$known_origin = value.$known_origin;
			return o;
		}
		if (value === page.window) return new_origin(Origin.prototype, parse_url(page.document.$url));
		const u =
			value.$parsed_url !== undefined
				? value.$parsed_url
				: is_html(value, 'a') || is_html(value, 'area') || (value.$node === 1 && value.$ns === SVG && value.$local === 'a')
					? link_url(value)
					: null;
		return u === null ? none() : new_origin(Origin.prototype, u);
	}
});
