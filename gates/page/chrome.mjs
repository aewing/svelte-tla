// Runs the jobs of judge.mjs in real Chrome, which gets the same files as Svelte TLA's own engine and no server beyond
// them. It shows that the gate can be passed. It says nothing about Svelte TLA.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { availableParallelism, tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const types = { '.html': 'text/html', '.htm': 'text/html', '.xhtml': 'application/xhtml+xml', '.xht': 'application/xhtml+xml', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.txt': 'text/plain', '.woff': 'font/woff', '.ttf': 'font/ttf' };

/** Serves files as they are. Each job has its own host name, so that jobs share no storage. */
function serve(jobs) {
	const by_id = new Map(jobs.map((j) => [`t${j.id}.localhost`, j]));
	const server = createServer((request, response) => {
		const job = by_id.get(request.headers.host?.split(':')[0]), path = request.url.split('?')[0], decoded = decodeURIComponent(path);
		const file = !job ? null : path === job.url.split(/[?#]/)[0] ? job.page : job.replace[path] ?? join(job.root, normalize(decoded));
		if (request.method !== 'GET' || !file || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end();
		response.writeHead(200, { 'content-type': types[extname(path === job.url.split(/[?#]/)[0] ? file : path)] ?? 'application/octet-stream' }).end(readFileSync(file));
	});
	return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

/** A connection to Chrome's own debugging protocol. */
async function connect(binary) {
	const profile = mkdtempSync(join(tmpdir(), 'svelte-tla-chrome-'));
	const child = spawn(binary, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-background-networking', '--window-size=800,600', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
	const url = await new Promise((done, fail) => {
		let text = '';
		child.stderr.on('data', (d) => { text += d; const m = /DevTools listening on (ws:\S+)/.exec(text); if (m) done(m[1]); });
		child.on('exit', () => fail(new Error(`Chrome did not start: ${text.slice(-300)}`)));
	});
	const socket = new WebSocket(url), waiting = new Map(), listeners = new Map();
	await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('cannot talk to Chrome')); });
	let next = 0;
	socket.onmessage = ({ data }) => {
		const m = JSON.parse(data);
		if (m.id === undefined) return listeners.get(m.sessionId)?.(m.method, m.params);
		const w = waiting.get(m.id);
		waiting.delete(m.id);
		if (m.error) w.fail(new Error(m.error.message)); else w.done(m.result);
	};
	const send = (method, params = {}, sessionId) => new Promise((done, fail) => { waiting.set(++next, { done, fail }); socket.send(JSON.stringify({ id: next, method, params, sessionId })); });
	const close = async () => { child.removeAllListeners('exit'); const gone = new Promise((done) => child.on('exit', done)); child.kill(); await gone; rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); };
	return { send, listeners, close };
}

/** Runs in the page. Finds out where elements are and passes commands on. */
const in_page = `{
	const waiting = new Map(), middle = (element, dx = 0, dy = 0) => { const r = element.getClientRects()[0] ?? element.getBoundingClientRect(); return [(Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2 + dx, (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2 + dy]; };
	let next = 0;
	const host = (command, data) => new Promise((done, fail) => { waiting.set(++next, { done, fail }); drive_host(JSON.stringify({ id: next, command, data })); });
	globalThis.__driven = (id, value, error) => { const w = waiting.get(id); waiting.delete(id); if (error) w.fail(new Error(error)); else w.done(value); };
	globalThis.drive = async (command, ...args) => {
		if (command === 'click') { args[0].scrollIntoView({ block: 'nearest', inline: 'nearest' }); return host('click', args[1] ? [args[1].x, args[1].y] : middle(args[0])); }
		if (command === 'send_keys') { if (document.activeElement !== args[0]) args[0].focus(); return host('keys', args[1]); }
		if (command === 'action_sequence') return host('actions', args[0].map((s) => ({ ...s, actions: s.actions.map((a) => a.origin instanceof Element ? (([x, y]) => ({ ...a, x, y, origin: 'viewport' }))(middle(a.origin, a.x, a.y)) : a) })));
		if (/^get_computed_(role|name)$/.test(command)) { globalThis.__asked = args[0]; return host(command.slice(13)); }
		throw new Error('no such command here: ' + command);
	};
}`;
const special = { '\uE003': 'Backspace 8', '\uE004': 'Tab 9', '\uE006': 'Enter 13', '\uE007': 'Enter 13', '\uE008': 'Shift 16', '\uE009': 'Control 17', '\uE00A': 'Alt 18', '\uE00C': 'Escape 27', '\uE00D': '  32', '\uE00E': 'PageUp 33', '\uE00F': 'PageDown 34', '\uE010': 'End 35', '\uE011': 'Home 36', '\uE012': 'ArrowLeft 37', '\uE013': 'ArrowUp 38', '\uE014': 'ArrowRight 39', '\uE015': 'ArrowDown 40', '\uE017': 'Delete 46', '\uE03D': 'Meta 91', '\uE050': 'Shift 16' };
const held = { Alt: 1, Control: 2, Meta: 4, Shift: 8 }, buttons = [['left', 1], ['middle', 4], ['right', 2]];

/** One page's mouse and keyboard, on top of Chrome's debugging protocol. */
function input(send) {
	let modifiers = 0, down = 0, x = 0, y = 0, clicks = { time: 0, count: 0 };
	const mouse = (type, more) => send('Input.dispatchMouseEvent', { type, x, y, modifiers, buttons: down, pointerType: 'mouse', ...more });
	const move = (to_x, to_y) => { x = to_x; y = to_y; return mouse('mouseMoved', { button: 'none' }); };
	const press = (n) => {
		const again = Date.now() - clicks.time < 400 && clicks.x === x && clicks.y === y && clicks.n === n;
		clicks = { time: Date.now(), x, y, n, count: again ? clicks.count + 1 : 1 };
		down |= buttons[n][1];
		return mouse('mousePressed', { button: buttons[n][0], clickCount: clicks.count });
	};
	const release = (n) => { down &= ~buttons[n][1]; return mouse('mouseReleased', { button: buttons[n][0], clickCount: clicks.count }); };
	const key = (type, char) => {
		const cut = special[char]?.lastIndexOf(' '), name = special[char]?.slice(0, cut) ?? char, code = special[char] ? +special[char].slice(cut + 1) : char.toUpperCase().charCodeAt(0);
		if (type === 'keyDown') modifiers |= held[name] ?? 0; else modifiers &= ~(held[name] ?? 0);
		const text = type === 'keyDown' && !(modifiers & 7) ? (name === 'Enter' ? '\r' : name.length === 1 ? name : undefined) : undefined;
		return send('Input.dispatchKeyEvent', { type: type === 'keyDown' && !text ? 'rawKeyDown' : type, key: name, code: /^[a-z]$/i.test(name) ? `Key${name.toUpperCase()}` : /^\d$/.test(name) ? `Digit${name}` : name === ' ' ? 'Space' : name.length > 1 ? name : '', windowsVirtualKeyCode: code, modifiers, text });
	};
	return {
		async click([to_x, to_y]) { await move(to_x, to_y); await press(0); await release(0); },
		async keys(text) { for (const char of text) { await key('keyDown', char); await key('keyUp', char); } },
		async actions(sources) {
			for (let tick = 0; sources.some((s) => tick < s.actions.length); tick++) {
				let wait = 0;
				for (const { type, parameters, actions } of sources) {
					const a = actions[tick];
					if (!a) continue;
					wait = Math.max(wait, a.duration ?? 0);
					if (parameters?.pointerType && parameters.pointerType !== 'mouse') throw new Error('only a mouse here');
					if (a.type === 'pointerMove') await (a.origin === 'pointer' ? move(x + a.x, y + a.y) : move(a.x, a.y));
					if (a.type === 'pointerDown') await press(a.button ?? 0);
					if (a.type === 'pointerUp') await release(a.button ?? 0);
					if (a.type === 'keyDown' || a.type === 'keyUp') await key(a.type, a.value);
					if (type === 'wheel' && a.type === 'scroll') { x = a.x; y = a.y; await mouse('mouseWheel', { deltaX: a.deltaX, deltaY: a.deltaY }); }
				}
				if (wait) await new Promise((done) => setTimeout(done, wait));
			}
		}
	};
}

async function run_one({ send, listeners }, port, job) {
	const { browserContextId } = await send('Target.createBrowserContext'), printed = [];
	try {
		const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
		const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
		const here = (method, params) => send(method, params, sessionId), hands = input(here);
		const drive = async ({ id, command, data }) => {
			let value, error;
			try {
				if (command === 'role' || command === 'name') {
					const { result } = await here('Runtime.evaluate', { expression: '__asked' }), { nodes } = await here('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
					value = nodes[0]?.[command]?.value ?? '';
				} else await hands[command](data);
			} catch (e) { error = e.message; }
			await here('Runtime.evaluate', { expression: `__driven(${id}, ${JSON.stringify(value)}, ${JSON.stringify(error)})` });
		};
		const finished = new Promise((done) => {
			// Chrome never says that nothing is left to happen, so the results end the test. A little more time shows
			// whether they come twice.
			listeners.set(sessionId, (method, params) => {
				if (method === 'Runtime.bindingCalled' && params.name === 'print') { printed.push(params.payload); setTimeout(() => done('done'), 50); }
				if (method === 'Runtime.bindingCalled' && params.name === 'drive_host') drive(JSON.parse(params.payload)).catch(() => {});
				if (method === 'Inspector.targetCrashed') done('crash');
				if (method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }, sessionId).catch(() => {});
			});
		});
		await send('Page.enable', {}, sessionId);
		await send('Runtime.enable', {}, sessionId);
		await send('Runtime.addBinding', { name: 'print' }, sessionId);
		await send('Runtime.addBinding', { name: 'drive_host' }, sessionId);
		await send('Page.addScriptToEvaluateOnNewDocument', { source: in_page }, sessionId);
		await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
		await send('Page.navigate', { url: `http://t${job.id}.localhost:${port}${job.url}` }, sessionId);
		let limit;
		const end = await Promise.race([finished, new Promise((done) => { limit = setTimeout(() => done('hang'), +(process.env.PAGE_LIMIT ?? 70000)); })]);
		clearTimeout(limit);
		listeners.delete(sessionId);
		return end === 'done' ? { id: job.id, end, printed } : { id: job.id, end: 'runtime', error: end, message: 'no results', printed };
	} finally { await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}); }
}

export async function chrome(jobs, binary = process.env.CHROME) {
	if (!binary) throw new Error('CHROME has to name the Chrome to use');
	const server = await serve(jobs), browser = await connect(binary), queue = [...jobs], answers = [];
	try {
		await Promise.all(Array.from({ length: +(process.env.WORKERS ?? availableParallelism()) }, async () => {
			for (let job; (job = queue.shift()); ) answers.push(await run_one(browser, server.address().port, job));
		}));
	} finally { await browser.close(); server.close(); server.closeAllConnections(); }
	return answers;
}
