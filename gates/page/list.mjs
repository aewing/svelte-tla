// The committed list of web platform tests: which there are, what is asked of each, and which refusals are allowed.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pins } from '../../toolchain/get.mjs';
import { item_of } from './folders.mjs';

/** What the browser model refuses in these pages (section 5.3 of the design). A test may be refused only under a name that
 *  Chrome was seen using while it ran the test: watch.js and chrome.mjs say what counts. If it is not refused, it has to
 *  pass like any other. */
export const refusals = ['canvas', 'eval', 'frame', 'layout', 'media', 'navigation', 'network', 'worker'];

/** The cause in chrome-known.json of pages that Chrome passed at one time and failed at another, with the same list. */
export const unsteady = 'passes here only sometimes';
/** The cause in it of pages that Chrome does not pass at all. */
export const fails_in_chrome = "Chrome fails this in the suite's own runner too";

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
${meta('title')
	.map((t) => `<title>${html(t)}</title>\n`)
	.join('')}${meta('timeout').includes('long') ? '<meta name="timeout" content="long">\n' : ''}<script>
self.GLOBAL = { isWindow: () => true, isWorker: () => false, isShadowRealm: () => false };
</script>
<script src="/resources/testharness.js"></script>
<script src="/resources/testharnessreport.js"></script>
${meta('script')
	.map((s) => `<script src="${html(s)}"></script>\n`)
	.join('')}<div id=log></div>
<script src="/${script}"></script>
`;
}

/**
 * Names as the suite's runner writes them: half a character pair is spelled out. Some names hold the text of a function,
 * which browsers lay out in different ways.
 */
export const spell = (name) =>
	name
		.replace(/\{\s*\[native code\]\s*\}/g, '{ [native code] }')
		.replace(/\p{Surrogate}/gu, (c) => `U+${c.charCodeAt(0).toString(16)}`);
export const digest = (names) =>
	createHash('sha256')
		.update(JSON.stringify([...names].sort()))
		.digest('hex')
		.slice(0, 16);

/** The tests of one item, as { url, refuse, asked, names, not }. `asked` counts the subtests that have to pass and `names`
 *  is a digest of their names. `not` holds the names of the others, which at least two of the three browsers do not pass. */
export function list(item, recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'tests.json'), 'utf8'))) {
	if (recorded.commit !== pins.suites.wpt.commit)
		throw new Error('gates/page/tests.json was made from another version of the suite');
	for (const [url, t] of Object.entries(recorded.tests))
		for (const name of t.refuse ?? [])
			if (!refusals.includes(name)) throw new Error(`${url} may be refused as ${name}, which the design does not name`);
	return Object.entries(recorded.tests)
		.filter(([url]) => item_of(url.slice(1)) === item)
		.map(([url, t]) => ({ url, refuse: t.refuse ?? [], asked: t.asked, names: t.names, not: t.not ?? [] }));
}
