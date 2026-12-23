// The committed list of web platform tests: which there are, what is asked of each, and which refusals are allowed.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pins } from '../../toolchain/get.mjs';
import { item_of } from './folders.mjs';

/** What the browser model refuses (section 5.3 of the design), and how a test that needs it is recognised. A test may be
 *  refused only under a name found here. If it is not refused, it has to pass like any other. */
export const refusals = {
	network: /\.py\b|\.sub\.|\.h2\.|\{\{|\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|get-host-info/,
	worker: /\bWorker\(|SharedWorker|serviceWorker|\.worker\.js|Worklet/,
	frame: /<(iframe|frame|frameset|object|embed)\b|['"](iframe|frame|object|embed)['"]|contentWindow|contentDocument|window\.open\(|\bopen\(/i,
	navigation: /\blocation\b|history\.(back|forward|go)\(|\.submit\(\)|requestSubmit|http-equiv=["']?refresh/i,
	layout: /getBoundingClientRect|getClientRects|getComputedStyle|elements?FromPoint|caret(Range|Position)FromPoint|\b(offset|client|scroll)(Width|Height|Top|Left|Parent)\b|scroll(To|By|IntoView)?\(|innerText|outerText|checkVisibility|IntersectionObserver|ResizeObserver|matchMedia/,
	canvas: /<canvas|['"]canvas['"]|getContext\(|OffscreenCanvas|createImageBitmap/i,
	eval: /\beval\(|\bFunction\(|set(Timeout|Interval)\(\s*['"`]|setAttribute(NS)?\([^)]*['"]on\w+['"]|javascript:|createElement(NS)?\([^)]*['"]script['"]|innerHTML[^\n]*\bon\w+=/,
	driver: /\btest_driver(_internal)?\s*\.\s*(?!js\b|click\b|send_keys\b|Actions\b|bless\b|action_sequence\b|get_computed_(role|name|label)\b)\w/,
	media: /<(video|audio)\b|['"](video|audio)['"]|\bAudio\(/i
};

const own_scripts = (text) => [...text.matchAll(/<script[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)|^\/\/ META: script=(\S+)|\bimport\s[^'"\n]*['"]([^'"]+)['"]/gm)].map((m) => m[1] ?? m[2] ?? m[3]);

/** The refusals that a test may answer with, from its own text and the scripts it brings along. */
/** A page with a .headers file beside it needs a server that sends them. */
const needs_headers = (suite, file) => existsSync(join(suite, `${file}.headers`));

export function allowed(suite, file) {
	const seen = new Set(), texts = [];
	const read = (path) => {
		if (seen.has(path)) return;
		seen.add(path);
		texts.push(path);
		// The shared harness has code for everything. Only its name says whether it is used.
		if (/^(resources|common)\//.test(path) || !existsSync(join(suite, path))) return;
		const text = readFileSync(join(suite, path), 'utf8');
		texts.push(text);
		for (const s of own_scripts(text)) if (!/^\w+:|^\/\//.test(s)) read(s.startsWith('/') ? s.slice(1).split(/[?#]/)[0] : join(dirname(path), s.split(/[?#]/)[0]));
	};
	read(file);
	const all = texts.join('\n');
	return Object.keys(refusals).filter((name) => refusals[name].test(all) || (name === 'network' && needs_headers(suite, file)));
}

/** The file a test's address is served from. Tests written as a bare script get their page from the runner. */
export function file_of(suite, url) {
	const path = url.slice(1).split(/[?#]/)[0];
	if (existsSync(join(suite, path))) return path;
	const script = path.replace(/\.(any|window|worker)(\.[\w-]+)*\.html$/, '.$1.js');
	if (script !== path && existsSync(join(suite, script))) return script;
	throw new Error(`no file for ${url}`);
}

/** The page of a test written as a bare script, as the suite's own server makes it. */
export function page_for(script, text) {
	const meta = (key) => [...text.matchAll(new RegExp(`^// META: ${key}=(.*)$`, 'gm'))].map((m) => m[1].trim());
	const html = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
	return `<!doctype html>
<meta charset=utf-8>
${meta('title').map((t) => `<title>${html(t)}</title>\n`).join('')}${meta('timeout').includes('long') ? '<meta name="timeout" content="long">\n' : ''}<script>
self.GLOBAL = { isWindow: () => true, isWorker: () => false, isShadowRealm: () => false };
</script>
<script src="/resources/testharness.js"></script>
<script src="/resources/testharnessreport.js"></script>
${meta('script').map((s) => `<script src="${html(s)}"></script>\n`).join('')}<div id=log></div>
<script src="/${script}"></script>
`;
}

/** Names as the suite's runner writes them: half a character pair is spelled out. */
export const spell = (name) => name.replace(/\p{Surrogate}/gu, (c) => `U+${c.charCodeAt(0).toString(16)}`);
export const digest = (names) => createHash('sha256').update(JSON.stringify([...names].sort())).digest('hex').slice(0, 16);

/** The tests of one item, as { url, refuse, asked, names, not }. `asked` counts the subtests that have to pass and `names`
 *  is a digest of their names. `not` holds the names of the others, which at least two of the three browsers do not pass. */
export function list(item, recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'tests.json'), 'utf8'))) {
	if (recorded.commit !== pins.suites.wpt.commit) throw new Error('gates/page/tests.json was made from another version of the suite');
	return Object.entries(recorded.tests).filter(([url]) => item_of(url.slice(1)) === item).map(([url, t]) => ({ url, refuse: t.refuse ?? [], asked: t.asked, names: t.names, not: t.not ?? [] }));
}
