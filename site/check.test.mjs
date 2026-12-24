// A check is only worth something if it fails for a site that is broken.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { check } from './check.mjs';

const good = {
	'site/index.html': '<link rel="stylesheet" href="/base/style.css"><h2 id="a">A</h2><a href="/base/other/#b">b</a>',
	'site/other/index.html':
		'<h2 id="b">B</h2><a href="#b">here</a><a href="https://github.com/aewing/svelte-tla/blob/main/DESIGN.md#7-states">d</a>',
	'site/style.css': "@font-face { src: url('font.woff2') }",
	'site/font.woff2': '',
	'DESIGN.md': '# Design\n\n## 7. States\n'
};
function problems(change = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'site-check-'));
	try {
		for (const [file, text] of Object.entries({ ...good, ...change })) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), text);
		}
		return check(join(dir, 'site'), '/base/', dir).problems;
	} finally {
		rmSync(dir, { recursive: true });
	}
}
const index = (html) => ({ 'site/index.html': good['site/index.html'] + html });

test('a good site has no problems', () => assert.deepEqual(problems(), []));
for (const [what, change, expected] of [
	['a page that is not there', index('<a href="/base/none/">x</a>'), /not there/],
	['an anchor that is not there', index('<a href="/base/other/#none">x</a>'), /no such anchor/],
	['an anchor on the same page', index('<a href="#none">x</a>'), /no such anchor/],
	['a link without the base path', index('<a href="/other/">x</a>'), /outside \/base\//],
	['a picture that is not there', index('<img src="/base/none.png">'), /not there/],
	['a script from elsewhere', index('<script src="https://example.com/x.js"></script>'), /from elsewhere/],
	['a font from elsewhere', { 'site/style.css': "@font-face { src: url('https://example.com/f.woff2') }" }, /from elsewhere/],
	['a link that is not encrypted', index('<a href="http://example.com/">x</a>'), /not https/],
	[
		'a file that the repository does not have',
		index('<a href="https://github.com/aewing/svelte-tla/blob/main/NONE.md">x</a>'),
		/not in the repository/
	],
	['a heading that a file does not have', { 'DESIGN.md': '# Design\n' }, /no heading/],
	['the same id twice', index('<p id="a"></p>'), /two elements/],
	['a place that only the search box leads to', { 'site/search.json': '[{ "url": "other/#none" }]' }, /no such anchor/],
	[
		'a picture for other sites that is not there',
		index('<meta property="og:image" content="https://aewing.github.io/svelte-tla/images/none.png">'),
		/not there/
	],
	['a page that nothing links to', { 'site/alone/index.html': '' }, /no page links to it/]
])
	test(`it finds ${what}`, () => {
		const found = problems(change);
		assert.equal(found.length, 1, found.join('\n'));
		assert.match(found[0], expected);
	});
