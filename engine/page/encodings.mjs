// node encodings.mjs > 19-encodings.js
// Makes the tables of the encodings that give one character for each byte, from the host's own decoder, and the labels that
// the Encoding Standard has for all encodings.
const labels = {
	'UTF-8': 'unicode-1-1-utf-8 unicode11utf8 unicode20utf8 utf-8 utf8 x-unicode20utf8',
	IBM866: '866 cp866 csibm866 ibm866',
	'ISO-8859-2': 'csisolatin2 iso-8859-2 iso-ir-101 iso8859-2 iso88592 iso_8859-2 iso_8859-2:1987 l2 latin2',
	'ISO-8859-3': 'csisolatin3 iso-8859-3 iso-ir-109 iso8859-3 iso88593 iso_8859-3 iso_8859-3:1988 l3 latin3',
	'ISO-8859-4': 'csisolatin4 iso-8859-4 iso-ir-110 iso8859-4 iso88594 iso_8859-4 iso_8859-4:1988 l4 latin4',
	'ISO-8859-5': 'csisolatincyrillic cyrillic iso-8859-5 iso-ir-144 iso8859-5 iso88595 iso_8859-5 iso_8859-5:1988',
	'ISO-8859-6':
		'arabic asmo-708 csiso88596e csiso88596i csisolatinarabic ecma-114 iso-8859-6 iso-8859-6-e iso-8859-6-i iso-ir-127 iso8859-6 iso88596 iso_8859-6 iso_8859-6:1987',
	'ISO-8859-7':
		'csisolatingreek ecma-118 elot_928 greek greek8 iso-8859-7 iso-ir-126 iso8859-7 iso88597 iso_8859-7 iso_8859-7:1987 sun_eu_greek',
	'ISO-8859-8':
		'csiso88598e csisolatinhebrew hebrew iso-8859-8 iso-8859-8-e iso-ir-138 iso8859-8 iso88598 iso_8859-8 iso_8859-8:1988 visual',
	'ISO-8859-8-I': 'csiso88598i iso-8859-8-i logical',
	'ISO-8859-10': 'csisolatin6 iso-8859-10 iso-ir-157 iso8859-10 iso885910 l6 latin6',
	'ISO-8859-13': 'iso-8859-13 iso8859-13 iso885913',
	'ISO-8859-14': 'iso-8859-14 iso8859-14 iso885914',
	'ISO-8859-15': 'csisolatin9 iso-8859-15 iso8859-15 iso885915 iso_8859-15 l9',
	'ISO-8859-16': 'iso-8859-16',
	'KOI8-R': 'cskoi8r koi koi8 koi8-r koi8_r',
	'KOI8-U': 'koi8-ru koi8-u',
	macintosh: 'csmacintosh mac macintosh x-mac-roman',
	'windows-874': 'dos-874 iso-8859-11 iso8859-11 iso885911 tis-620 windows-874',
	'windows-1250': 'cp1250 windows-1250 x-cp1250',
	'windows-1251': 'cp1251 windows-1251 x-cp1251',
	'windows-1252':
		'ansi_x3.4-1968 ascii cp1252 cp819 csisolatin1 ibm819 iso-8859-1 iso-ir-100 iso8859-1 iso88591 iso_8859-1 iso_8859-1:1987 l1 latin1 us-ascii windows-1252 x-cp1252',
	'windows-1253': 'cp1253 windows-1253 x-cp1253',
	'windows-1254':
		'cp1254 csisolatin5 iso-8859-9 iso-ir-148 iso8859-9 iso88599 iso_8859-9 iso_8859-9:1989 l5 latin5 windows-1254 x-cp1254',
	'windows-1255': 'cp1255 windows-1255 x-cp1255',
	'windows-1256': 'cp1256 windows-1256 x-cp1256',
	'windows-1257': 'cp1257 windows-1257 x-cp1257',
	'windows-1258': 'cp1258 windows-1258 x-cp1258',
	'x-mac-cyrillic': 'x-mac-cyrillic x-mac-ukrainian',
	GBK: 'chinese csgb2312 csiso58gb231280 gb2312 gb_2312 gb_2312-80 gbk iso-ir-58 x-gbk',
	gb18030: 'gb18030',
	Big5: 'big5 big5-hkscs cn-big5 csbig5 x-x-big5',
	'EUC-JP': 'cseucpkdfmtjapanese euc-jp x-euc-jp',
	'ISO-2022-JP': 'csiso2022jp iso-2022-jp',
	Shift_JIS: 'csshiftjis ms932 ms_kanji shift-jis shift_jis sjis windows-31j x-sjis',
	'EUC-KR': 'cseuckr csksc56011987 euc-kr iso-ir-149 korean ks_c_5601-1987 ks_c_5601-1989 ksc5601 ksc_5601 windows-949',
	'UTF-16BE': 'unicodefffe utf-16be',
	'UTF-16LE': 'csunicode iso-10646-ucs-2 ucs-2 unicode unicodefeff utf-16 utf-16le',
	'x-user-defined': 'x-user-defined'
};
const upper = Uint8Array.from({ length: 128 }, (_, i) => i + 128),
	whole = /^(utf|gb|big5|euc|iso-2022|shift)/;
const spell = (s) => [...s].map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).join('');
let out = `// Made by encodings.mjs.

/** The names of the encodings, and the labels for each. */
const encoding_words = {\n\t__proto__: null`;
for (const [name, all] of Object.entries(labels)) out += `,\n\t'${name}': '${all}'`;
out += `\n};\n/** What the bytes from 128 on stand for, in the encodings that give one character for each byte. U+FFFD stands for nothing. */\nconst byte_tables = {\n\t__proto__: null`;
for (const name of Object.keys(labels)) {
	const low = name.toLowerCase();
	if (whole.test(low)) continue;
	const s =
		low === 'x-user-defined'
			? String.fromCharCode(...Array.from({ length: 128 }, (_, i) => 0xf780 + i))
			: new TextDecoder(low).decode(upper);
	if (s.length !== 128) throw new Error(name);
	out += `,\n\t'${low}': '${spell(s)}'`;
}
process.stdout.write(`${out}\n};
const encoding_labels = { __proto__: null }, encoding_titles = { __proto__: null };
for (const name in encoding_words) { encoding_titles[ascii_lower(name)] = name; for (const label of split(encoding_words[name], ' ')) encoding_labels[label] = ascii_lower(name); }
const encoding_name = (label) => encoding_labels[ascii_lower(strip(label))];
/** The encodings that take tables of their own are not here. */
const known_encoding = (name) => (name === 'utf-8' || name === 'utf-16le' || name === 'utf-16be' || byte_tables[name] !== undefined ? name : $refuse(\`the encoding \${name}\`));
/** The query of an address in the encoding of its document. What the encoding lacks is written as a number. */
function percent_encoded_in(enc, s, set) {
	const table = byte_tables[enc];
	if (table === undefined) return percent_encoded(s, set);
	let out = '';
	for (let i = 0; i < s.length;) {
		const c = code_point(s, i), wide = c > 0xffff ? 2 : 1;
		if (c < 128) out += percent_encoded($sub(s, i, i + 1), set);
		else {
			const at = wide === 1 && c !== 0xfffd ? $indexOf(table, $sub(s, i, i + 1), 0) : -1;
			out += at >= 0 ? \`%\${ascii_upper(hex_text(at + 128))}\` : \`%26%23\${c}%3B\`;
		}
		i += wide;
	}
	return out;
}
const title_of_encoding = (d) => encoding_titles[d.$encoding ?? 'utf-8'];
/** The encoding that the start of a page says it has, or undefined. */
function declared_encoding(s) {
	const n = $min(s.length, 1024), white = (c) => c === 9 || c === 10 || c === 12 || c === 13 || c === 32;
	for (let i = 0; i < n; i++) {
		if ($charCode(s, i) !== 60) continue;
		if ($sub(s, i, i + 4) === '<!--') { const end = $indexOf(s, '-->', i + 2); if (end < 0) return undefined; i = end + 2; continue; }
		const meta = ascii_lower($sub(s, i, i + 5)) === '<meta' && (white($charCode(s, i + 5)) || $charCode(s, i + 5) === 47);
		if (!meta && !is_ascii_letter($charCode(s, i + 1)) && $charCode(s, i + 1) !== 47) { if ($charCode(s, i + 1) === 33 || $charCode(s, i + 1) === 63) { i = $indexOf(s, '>', i); if (i < 0) return undefined; } continue; }
		i += 1;
		while (i < n && !white($charCode(s, i)) && $charCode(s, i) !== 62) i++;
		const found = { __proto__: null };
		for (;;) {
			while (i < n && (white($charCode(s, i)) || $charCode(s, i) === 47)) i++;
			if (i >= n || $charCode(s, i) === 62) break;
			let name = '', value = '';
			do { name += $sub(s, i, i + 1); i++; } while (i < n && $charCode(s, i) !== 61 && $charCode(s, i) !== 47 && $charCode(s, i) !== 62 && !white($charCode(s, i)));
			while (i < n && white($charCode(s, i))) i++;
			if ($charCode(s, i) === 61) {
				i++;
				while (i < n && white($charCode(s, i))) i++;
				const q = $charCode(s, i);
				if (q === 34 || q === 39) { const end = $indexOf(s, $char(q), i + 1); if (end < 0) return undefined; value = $sub(s, i + 1, end); i = end + 1; } else while (i < n && !white($charCode(s, i)) && $charCode(s, i) !== 62) { value += $sub(s, i, i + 1); i++; }
			}
			found[ascii_lower(name)] ??= value;
		}
		if (!meta) continue;
		const about = ascii_lower(found['http-equiv'] ?? '') === 'content-type' ? found.content ?? '' : '', at = $indexOf(ascii_lower(about), 'charset=', 0);
		const name = encoding_name(found.charset ?? (at < 0 ? '' : joined(split(joined(split(split($sub(about, at + 8, about.length), ';')[0], '"'), ''), "'"), '')));
		if (name !== undefined) return starts_with(name, 'utf-16') ? 'utf-8' : name === 'x-user-defined' ? 'windows-1252' : name;
	}
	return undefined;
}
`);
