// The pages in Chrome, with the mouse and the keyboard. CHROME names the program.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { connect } from '../cli/browser.mjs';

const chrome = process.env.CHROME,
	skip = !chrome && !process.env.CI && 'CHROME is not set',
	types = {
		'.html': 'text/html',
		'.css': 'text/css',
		'.js': 'text/javascript',
		'.json': 'application/json',
		'.svg': 'image/svg+xml',
		'.png': 'image/png'
	};
let site, server, browser;

before(async () => {
	if (skip) return;
	assert.ok(chrome, 'CHROME has to name Chrome');
	site = mkdtempSync(join(tmpdir(), 'svelte-tla-site-'));
	const { status, stderr } = spawnSync(process.execPath, ['node_modules/@11ty/eleventy/cmd.cjs', `--output=${site}`, '--quiet'], {
		cwd: import.meta.dirname,
		encoding: 'utf8',
		env: { ...process.env, OUT: site, BASE: '/' }
	});
	assert.equal(status, 0, stderr);
	server = createServer((request, response) => {
		const { pathname } = new URL(request.url, 'http://site'),
			file = join(site, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
		if (!existsSync(file)) return response.writeHead(404).end();
		response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
	});
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	browser = await connect(chrome);
});
after(async () => {
	await browser?.close();
	server?.close();
	if (site) rmSync(site, { recursive: true, force: true });
});

/** Opens a page in a window of this size. */
async function open(path, width, height, motion = 'no-preference') {
	const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }),
		{ sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true }),
		send = (method, params) => browser.send(method, params, sessionId),
		/** What an expression is in the page. */
		get = async (expression) => {
			const { result, exceptionDetails } = await send('Runtime.evaluate', {
				expression,
				returnByValue: true,
				awaitPromise: true
			});
			assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
			return result.value;
		},
		until = async (expression) => {
			const end = Date.now() + 20000;
			while (!(await get(expression))) {
				assert.ok(Date.now() < end, `not in 20 seconds: ${expression}`);
				await new Promise((done) => setTimeout(done, 50));
			}
		};
	await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
	await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
	await send('Page.enable');
	await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}${path}` });
	await until(`location.pathname === '${path}' && document.readyState === 'complete'`);
	return { send, get, until, close: () => browser.send('Target.closeTarget', { targetId }) };
}
const verdict = `document.querySelector('[data-verdict]').textContent`,
	pause = (ms) => new Promise((done) => setTimeout(done, ms));

test('the explorer starts once it is seen', { skip }, async () => {
	for (const [width, height] of [
		[1280, 720],
		[1366, 768],
		[390, 844]
	]) {
		const page = await open('/', width, height);
		await page.until(`${verdict} === 'Searching'`);
		await page.close();
	}
	const low = await open('/', 390, 480);
	await pause(500);
	assert.equal(await low.get(verdict), 'Ready');
	await low.get(`document.querySelector('.stage').scrollIntoView({ behavior: 'instant' })`);
	await low.until(`${verdict} === 'Searching'`);
	await low.close();
});
test('the explorer waits for somebody who asked for less motion', { skip }, async () => {
	const page = await open('/', 1280, 900, 'reduce');
	await pause(500);
	assert.equal(await page.get(verdict), 'Violated');
	assert.equal(await page.get(`document.querySelector('[data-play]').dataset.kind`), 'play');
	await page.close();
});
test('the replay of the bug can be paused and goes on from there', { skip }, async () => {
	const page = await open('/', 1280, 900),
		press = `document.querySelector('[data-play]').click()`;
	await page.until(`${verdict} === 'Replay, step 1 of 2'`);
	await page.get(press);
	// Without the pause the next step would come in this time.
	await pause(2500);
	assert.equal(await page.get(verdict), 'Replay, step 1 of 2');
	assert.equal(await page.get(`document.querySelector('[data-play-label]').textContent`), 'Play');
	await page.get(press);
	assert.equal(await page.get(verdict), 'Replay, step 1 of 2');
	await page.until(`${verdict} === 'Violated'`);
	await page.close();
});
test('nothing moves when the mouse gets to a dot', { skip }, async () => {
	const boxes = `JSON.stringify(['.stage', '.graph', '[data-play]'].map((name) => {
		const { x, y, width, height } = document.querySelector(name).getBoundingClientRect();
		return [x, y, width, height];
	}))`;
	for (const width of [390, 768, 1280]) {
		const page = await open('/', width, 900, 'reduce'),
			before = await page.get(boxes),
			[x, y] = await page.get(`(() => {
				const { x, y, width, height } = document.querySelectorAll('.dots circle')[3].getBoundingClientRect();
				return [x + width / 2, y + height / 2];
			})()`);
		await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
		await page.until(`!document.querySelector('[data-tip]').hidden`);
		assert.equal(await page.get(boxes), before, `${width} wide`);
		await page.close();
	}
});
test('the keyboard gets to every state', { skip }, async () => {
	const page = await open('/', 1280, 900, 'reduce'),
		press = async (key) => {
			const params = { key, code: key, windowsVirtualKeyCode: { Home: 36, ArrowRight: 39 }[key] };
			await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...params });
			await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
		},
		seen = [];
	await page.get(`document.querySelector('.stage input').focus()`);
	await press('Home');
	const count = await page.get(`document.querySelectorAll('.dots circle').length`);
	for (let i = 0; i < count; i++) {
		seen.push(await page.get(`document.querySelector('[data-which]').textContent`));
		await press('ArrowRight');
	}
	assert.deepEqual(
		seen,
		seen.map((_, i) => `Steps to state ${i + 1}`)
	);
	await page.close();
});
test('the table of the status page can be read on a phone', { skip }, async () => {
	const page = await open('/status/', 390, 844);
	assert.equal(await page.get(`document.documentElement.scrollWidth`), 390);
	const cells =
		await page.get(`[...document.querySelectorAll('tbody td')].filter((cell) => cell.textContent.trim()).map((cell) => {
		const text = cell.firstElementChild ?? cell, { left, right, width } = text.getBoundingClientRect();
		return { said: cell.textContent.trim(), left, right, width, size: parseFloat(getComputedStyle(text).fontSize), name: cell.cellIndex && getComputedStyle(cell, '::before').content };
	})`);
	assert.ok(cells.length > 50);
	for (const { said, left, right, width, size, name } of cells) {
		assert.ok(left >= 0 && right <= 390, `“${said}” is cut off`);
		assert.ok(width >= 180, `“${said}” is only ${width} wide`);
		assert.ok(size >= 14, `“${said}” is too small`);
		// Each one stands next to the name of its column.
		if (name !== 0) assert.match(name, /Works today|Needed for sign-off/);
	}
	await page.close();
});
test('a listing that is folded on a phone opens, and all of its code can be reached', { skip }, async () => {
	const page = await open('/', 390, 844, 'reduce'),
		folds = await page.get(`[...document.querySelectorAll('.fold')].map((fold) => {
			const pre = fold.querySelector('pre'), hidden = pre.scrollHeight - pre.clientHeight;
			fold.querySelector('.unfold').click();
			return { hidden, left: pre.scrollHeight - pre.clientHeight, wide: pre.scrollWidth > pre.clientWidth, scrolls: getComputedStyle(pre).overflowX };
		})`);
	assert.equal(folds.length, 4);
	for (const { hidden, left, wide, scrolls } of folds) {
		assert.ok(hidden > 0);
		assert.equal(left, 0);
		if (wide) assert.equal(scrolls, 'auto');
	}
	await page.close();
});
