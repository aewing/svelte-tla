// Runs the jobs of judge.mjs in real Chrome, which gets the same files as Svelte TLA's own engine and no server beyond
// them. It shows that the gate can be passed. It says nothing about Svelte TLA.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { availableParallelism, tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { whole_suite } from './references.mjs';
import { has_headers, needs_server } from './template.mjs';

export const types = {
	'.html': 'text/html',
	'.htm': 'text/html',
	'.xhtml': 'application/xhtml+xml',
	'.xht': 'application/xhtml+xml',
	'.xml': 'application/xml',
	'.svg': 'image/svg+xml',
	'.js': 'text/javascript',
	'.mjs': 'text/javascript',
	'.json': 'application/json',
	'.css': 'text/css',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.gif': 'image/gif',
	'.txt': 'text/plain',
	'.woff': 'font/woff',
	'.ttf': 'font/ttf'
};

/** A certificate for this run only. Chrome is told not to check it. */
function certificate() {
	const dir = mkdtempSync(join(tmpdir(), 'svelte-tla-key-')),
		at = (f) => join(dir, f);
	try {
		execFileSync(
			'openssl',
			[
				'req',
				'-x509',
				'-newkey',
				'ec',
				'-pkeyopt',
				'ec_paramgen_curve:prime256v1',
				'-nodes',
				'-days',
				'2',
				'-subj',
				'/CN=web-platform.test',
				'-keyout',
				at('key'),
				'-out',
				at('cert')
			],
			{ stdio: 'ignore' }
		);
		return { key: readFileSync(at('key')), cert: readFileSync(at('cert')) };
	} finally {
		rmSync(dir, { recursive: true });
	}
}
let secret;

/** One job's files as the web: a proxy that answers for the page's own origin and knows no other. */
async function serve(job) {
	const at = new URL(job.url),
		sockets = new Set();
	const answer = (scheme) => (request, response) => {
		let url, path, file;
		try {
			url = new URL(request.url, `${scheme}://${request.headers.host}`);
			path = decodeURIComponent(url.pathname);
		} catch {
			return response.writeHead(400).end();
		}
		if (url.origin === at.origin && request.method === 'GET')
			file =
				url.pathname === at.pathname
					? job.page
					: (job.replace[path] ?? (needs_server(path) ? null : join(job.root, normalize(path))));
		if (!file || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end();
		response
			.writeHead(200, { 'content-type': types[extname(file === job.page ? file : path)] ?? 'application/octet-stream' })
			.end(readFileSync(file));
	};
	const plain = createServer(answer('http')),
		secure = createSecureServer((secret ??= certificate()), answer('https'));
	plain.on('connect', (request, socket) => {
		sockets.add(socket.on('error', () => {}).on('close', () => sockets.delete(socket)));
		if (request.url !== at.host || at.protocol !== 'https:') return socket.end('HTTP/1.1 502 No such host\r\n\r\n');
		socket.write('HTTP/1.1 200 OK\r\n\r\n');
		secure.emit('connection', socket);
	});
	secure.on('tlsClientError', () => {});
	await new Promise((done) => plain.listen(0, '127.0.0.1', done));
	return {
		proxy: `http://127.0.0.1:${plain.address().port}`,
		close() {
			plain.close();
			plain.closeAllConnections();
			for (const s of sockets) s.destroy();
		}
	};
}

/** A connection to Chrome's own debugging protocol. */
async function connect(binary, once_more = true) {
	const profile = mkdtempSync(join(tmpdir(), 'svelte-tla-chrome-'));
	// The suite asks for a page of 800 by 600 at least. The bars of the window, which nobody sees, take 143 of its height.
	const child = spawn(
		binary,
		[
			'--headless',
			'--remote-debugging-port=0',
			`--user-data-dir=${profile}`,
			'--no-first-run',
			'--ignore-certificate-errors',
			'--disable-popup-blocking',
			'--autoplay-policy=no-user-gesture-required',
			'--use-fake-device-for-media-stream',
			'--use-fake-ui-for-media-stream',
			'--disable-component-update',
			'--disable-sync',
			'--disable-default-apps',
			'--disable-background-networking',
			'--window-size=800,743',
			...(process.env.CI ? ['--no-sandbox'] : []),
			'about:blank'
		],
		{ stdio: ['ignore', 'ignore', 'pipe'] }
	);
	const socket = await new Promise((done, fail) => {
		let text = '';
		child.stderr.on('data', (d) => {
			text += d;
			const m = /DevTools listening on (ws:\S+)/.exec(text);
			if (!m) return;
			const s = new WebSocket(m[1]);
			s.onopen = () => done(s);
			s.onerror = () => fail(new Error('cannot talk to Chrome'));
		});
		child.on('exit', () => fail(new Error(`Chrome did not start: ${text.slice(-300)}`)));
	}).catch((e) => {
		child.kill('SIGKILL');
		rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
		if (!once_more) throw e;
	});
	if (!socket) return connect(binary, false);
	const waiting = new Map(),
		listeners = new Map();
	let next = 0;
	socket.onmessage = ({ data }) => {
		const m = JSON.parse(data);
		if (m.id === undefined) return listeners.get(m.sessionId)?.(m.method, m.params);
		const w = waiting.get(m.id);
		if (!waiting.delete(m.id)) return;
		if (m.error) w.fail(new Error(m.error.message));
		else w.done(m.result);
	};
	// If Chrome ends, nothing it was asked will be answered.
	const ended = new Promise((done) => {
		const lost = () => {
			for (const w of waiting.values()) w.fail(new Error('Chrome is gone'));
			waiting.clear();
			done();
		};
		child.on('exit', lost);
		socket.onclose = lost;
	});
	const send = (method, params = {}, sessionId) =>
		new Promise((done, fail) => {
			if (socket.readyState !== WebSocket.OPEN) return fail(new Error('Chrome is gone'));
			waiting.set(++next, { done, fail });
			socket.send(JSON.stringify({ id: next, method, params, sessionId }));
		});
	const close = async () => {
		if (child.exitCode === null && child.signalCode === null) {
			const gone = new Promise((done) => child.on('exit', done));
			child.kill('SIGKILL');
			await gone;
		}
		rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
	};
	return { send, listeners, ended, close };
}

/** Runs in the page. Finds out where elements are and passes commands on. */
const in_page = `{
	const waiting = new Map(), middle = (element, dx = 0, dy = 0) => { const r = element.getClientRects()[0] ?? element.getBoundingClientRect(); return [Math.floor((Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2) + dx, Math.floor((Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2) + dy]; };
	let next = 0;
	// Where an element is counts when the pointer goes there, as in WebDriver. What came before may have moved it.
	const targets = [];
	globalThis.__middle = (n, dx, dy) => { const at = middle(targets[n], dx, dy); if (dx || dy || !alone_at(targets[n], ...at)) globalThis.used?.('layout'); return at; };
	// The middle of an element is over that element, or over the only thing in it. Everything else takes a layout.
	const alone_at = (e, x, y) => { const hit = e.getRootNode().elementFromPoint?.(x, y); while (e !== hit && e.children.length === 1) e = e.children[0]; return e === hit; };
	const by_place = (sources) => { for (const { actions } of sources) for (const a of actions) if ((a.type === 'pointerMove' || a.type === 'scroll') && !(a.origin instanceof Element)) globalThis.used?.('layout'); };
	const to_the_end = (e) => { if (e.isContentEditable) getSelection().selectAllChildren(e), getSelection().collapseToEnd(); else if (typeof e.selectionStart === 'number') e.setSelectionRange(e.value.length, e.value.length); };
	const no = (why) => { globalThis.used?.('driver'); throw new Error(why); };
	const host = (command, data) => new Promise((done, fail) => { waiting.set(++next, { done, fail }); drive_host(JSON.stringify({ id: next, command, data })); });
	globalThis.__driven = (id, value, error) => { const w = waiting.get(id); waiting.delete(id); if (error) w.fail(new Error(error)); else w.done(value); };
	// Focus leaves what became inert, and a dragged selection grows, when a frame is drawn. A page nobody sees draws none.
	const raf = requestAnimationFrame, timer = setTimeout, frame = globalThis.__frame = () => new Promise((done) => { raf(() => timer(done, 0)); timer(done, 100); });
	globalThis.gate_drive = async (command, ...args) => { const value = await act(command, ...args); if (!/^get_/.test(command)) await frame(); return value; };
	const act = async (command, ...args) => {
		if (command === 'click') { args[0].scrollIntoView({ block: 'nearest', inline: 'nearest' }); const at = __middle(targets.push(args[0]) - 1, 0, 0); return host('click', at); }
		if (command === 'send_keys') { if (document.activeElement !== args[0]) { args[0].focus(); to_the_end(args[0]); } return host('keys', args[1]); }
		if (command === 'action_sequence') by_place(args[0]);
		if (command === 'action_sequence') return host('actions', args[0].map((s) => ({ ...s, actions: s.actions.map((a) => a.origin instanceof Element ? { ...a, origin: targets.push(a.origin) - 1 } : a) })));
		if (/^get_computed_(role|name)$/.test(command)) { globalThis.__asked = args[0]; return host(command.slice(13)); }
		return no('no such command here: ' + command);
	};
}`;
const special = {
	'\uE003': 'Backspace 8',
	'\uE004': 'Tab 9',
	'\uE006': 'Enter 13',
	'\uE007': 'Enter 13',
	'\uE008': 'Shift 16',
	'\uE009': 'Control 17',
	'\uE00A': 'Alt 18',
	'\uE00C': 'Escape 27',
	'\uE00D': '  32',
	'\uE00E': 'PageUp 33',
	'\uE00F': 'PageDown 34',
	'\uE010': 'End 35',
	'\uE011': 'Home 36',
	'\uE012': 'ArrowLeft 37',
	'\uE013': 'ArrowUp 38',
	'\uE014': 'ArrowRight 39',
	'\uE015': 'ArrowDown 40',
	'\uE017': 'Delete 46',
	'\uE03D': 'Meta 91',
	'\uE050': 'Shift 16'
};
const held = { Alt: 1, Control: 2, Meta: 4, Shift: 8 },
	buttons = [
		['left', 1],
		['middle', 4],
		['right', 2],
		['back', 8],
		['forward', 16]
	];

/** The other characters of a keyboard as it is sold in the United States: the key, and the number Chrome has for it. */
const keys_of = {},
	letters = 'abcdefghijklmnopqrstuvwxyz',
	with_shift_held = Object.fromEntries([...letters].map((c) => [c, c.toUpperCase()]));
for (const [name, code, plain, with_shift] of [
	...[...')!@#$%^&*('].map((c, i) => [`Digit${i}`, 48 + i, `${i}`, c]),
	['Semicolon', 186, ';', ':'],
	['Equal', 187, '=', '+'],
	['Comma', 188, ',', '<'],
	['Minus', 189, '-', '_'],
	['Period', 190, '.', '>'],
	['Slash', 191, '/', '?'],
	['Backquote', 192, '`', '~'],
	['BracketLeft', 219, '[', '{'],
	['Backslash', 220, '\\', '|'],
	['BracketRight', 221, ']', '}'],
	['Quote', 222, "'", '"']
])
	((keys_of[plain] = keys_of[with_shift] = [name, code]), (with_shift_held[plain] = with_shift));
const shifted = new Set(Object.values(with_shift_held));

/** One page's mouse, fingers, pen and keyboard, on top of Chrome's debugging protocol. */
function input(send, frame, place) {
	let modifiers = 0,
		down = 0,
		x = 0,
		y = 0,
		clicks = { time: 0, count: 0 },
		pointer = 'mouse';
	const mouse = (type, more) =>
		send('Input.dispatchMouseEvent', { type, x, y, modifiers, buttons: down, pointerType: pointer, ...more });
	const fingers = new Map(),
		touch = (type) =>
			send('Input.dispatchTouchEvent', {
				type,
				modifiers,
				touchPoints: [...fingers.values()].filter((f) => f.down).map(({ id, x, y }) => ({ id, x, y }))
			});
	// Chrome hands a drag over as soon as one starts, and then it goes on here.
	let dragged = null,
		over = false;
	const drag = (type) => send('Input.dispatchDragEvent', { type, x, y, data: dragged, modifiers });
	const move = async (to_x, to_y) => {
		x = to_x;
		y = to_y;
		if (!dragged) {
			await mouse('mouseMoved', { button: down ? buttons.find((b) => down & b[1])[0] : 'none' });
			return down && frame();
		}
		if (!over) {
			over = true;
			await drag('dragEnter');
		}
		return drag('dragOver');
	};
	/** Whether the pointer has put a caret or a selection into text. Where exactly depends on how the text is laid out. */
	const look = () => send('Runtime.evaluate', { expression: '__pointed() /* __driven */' }).catch(() => {});
	const press = async (n) => {
		const again = Date.now() - clicks.time < 400 && clicks.x === x && clicks.y === y && clicks.n === n;
		clicks = { time: Date.now(), x, y, n, count: again ? clicks.count + 1 : 1 };
		down |= buttons[n][1];
		await mouse('mousePressed', { button: buttons[n][0], clickCount: clicks.count });
		await look();
	};
	const release = async (n) => {
		if (dragged) {
			if (!over) await drag('dragEnter');
			await drag('dragOver');
			await drag('drop');
			dragged = null;
			over = false;
		}
		down &= ~buttons[n][1];
		await mouse('mouseReleased', { button: buttons[n][0], clickCount: clicks.count });
		await look();
	};
	const key = async (type, char) => {
		if (modifiers & held.Shift) char = with_shift_held[char] ?? char;
		const cut = special[char]?.lastIndexOf(' '),
			name = special[char]?.slice(0, cut) ?? char,
			code = special[char] ? +special[char].slice(cut + 1) : (keys_of[char]?.[1] ?? char.toUpperCase().charCodeAt(0));
		if (type === 'keyDown') modifiers |= held[name] ?? 0;
		else modifiers &= ~(held[name] ?? 0);
		const text =
			type === 'keyDown' && !(modifiers & 7) ? (name === 'Enter' ? '\r' : name.length === 1 ? name : undefined) : undefined;
		await send('Input.dispatchKeyEvent', {
			type: type === 'keyDown' && !text ? 'rawKeyDown' : type,
			key: name,
			code: /^[a-z]$/i.test(name)
				? `Key${name.toUpperCase()}`
				: (keys_of[char]?.[0] ?? (name === ' ' ? 'Space' : name.length > 1 ? name : '')),
			windowsVirtualKeyCode: code,
			modifiers,
			text,
			unmodifiedText: name.length === 1 ? name : text
		});
		// This is what Chrome looks at to find an access key.
		if (type === 'keyDown' && modifiers & held.Alt && name.length === 1)
			await send('Input.dispatchKeyEvent', {
				type: 'char',
				key: name,
				windowsVirtualKeyCode: code,
				modifiers,
				text: name,
				unmodifiedText: name
			});
	};
	return {
		dragging(data) {
			dragged = data;
		},
		// Two of these are never a double click.
		async click([to_x, to_y]) {
			await move(to_x, to_y);
			clicks.time = 0;
			await press(0);
			await release(0);
			clicks.time = 0;
		},
		async keys(text) {
			// Keys like Shift stay down until the end, or until the character that lets go of them.
			const kept = new Set(),
				let_go = async () => {
					for (const char of [...kept].reverse()) await key('keyUp', char);
					kept.clear();
				};
			for (const char of text) {
				if (char === '\uE000') await let_go();
				else if (!held[special[char]?.split(' ')[0]]) {
					const shift = shifted.has(char) && !(modifiers & held.Shift);
					if (shift) await key('keyDown', '\uE008');
					await key('keyDown', char);
					await key('keyUp', char);
					if (shift) await key('keyUp', '\uE008');
				} else if (kept.delete(char)) await key('keyUp', char);
				else {
					kept.add(char);
					await key('keyDown', char);
				}
			}
			await let_go();
		},
		async actions(sources) {
			// Clicks from another list of actions do not count towards a double click.
			clicks.time = 0;
			for (let tick = 0; sources.some((s) => tick < s.actions.length); tick++) {
				let wait = 0;
				for (const [n, { type, parameters, actions }] of sources.entries()) {
					const a = actions[tick];
					if (!a) continue;
					wait = Math.max(wait, a.duration ?? 0);
					if (parameters?.pointerType === 'touch') {
						const f = fingers.get(n) ?? fingers.set(n, { id: n, x: 0, y: 0, down: false }).get(n);
						if (a.type === 'pointerMove') {
							[f.x, f.y] =
								a.origin === 'pointer' ? [f.x + a.x, f.y + a.y] : typeof a.origin === 'number' ? await place(a) : [a.x, a.y];
							if (f.down) await touch('touchMove');
						}
						if (a.type === 'pointerDown') {
							f.down = true;
							await touch('touchStart');
						}
						if (a.type === 'pointerUp') {
							f.down = false;
							await touch('touchEnd');
						}
						continue;
					}
					if (type === 'pointer') pointer = parameters?.pointerType ?? 'mouse';
					if (a.type === 'pointerMove')
						await move(
							...(a.origin === 'pointer' ? [x + a.x, y + a.y] : typeof a.origin === 'number' ? await place(a) : [a.x, a.y])
						);
					if (a.type === 'pointerDown') await press(a.button ?? 0);
					if (a.type === 'pointerUp') await release(a.button ?? 0);
					if (a.type === 'keyDown' || a.type === 'keyUp') await key(a.type, a.value);
					if (type === 'wheel' && a.type === 'scroll') {
						[x, y] = typeof a.origin === 'number' ? await place(a) : [a.x, a.y];
						await mouse('mouseWheel', { deltaX: a.deltaX, deltaY: a.deltaY });
					}
				}
				if (wait) await new Promise((done) => setTimeout(done, wait));
			}
		}
	};
}

const watch = readFileSync(join(import.meta.dirname, 'watch.js'), 'utf8');
/** Notes what a page uses of the things the browser model refuses. */
function watcher(here, job) {
	const used = new Set(),
		own = new Set(),
		pending = [],
		{ origin, href } = new URL(job.url);
	const html = readFileSync(job.page, 'utf8'),
		plain = html
			.replaceAll('&quot;', '"')
			.replaceAll('&lt;', '<')
			.replaceAll('&gt;', '>')
			.replaceAll('&#39;', "'")
			.replaceAll('&amp;', '&'),
		harness = /\/resources\/(testharness|testharnessreport|testdriver[\w-]*)\.js/;
	/** Text that is known before the page runs: the scripts and listeners in the page's own markup. */
	const known = (source) => {
		const s = source.trim(),
			before = /<script[^>]*>\s*(<!\[CDATA\[|<!--)?\s*$|\son\w+\s*=\s*["']?\s*$/i;
		for (const text of [html, plain])
			for (let at = text.indexOf(s); at >= 0 && s; at = text.indexOf(s, at + 1))
				if (before.test(text.slice(Math.max(0, at - 500), at))) return true;
		return !s;
	};
	let main;
	const see = {
		'Runtime.bindingCalled': (p) => {
			if (p.name === 'used') used.add(p.payload);
		},
		'Page.frameAttached': () => used.add('frame'),
		'Page.frameNavigated': ({ frame }) => {
			if (!frame.parentId && frame.url.startsWith('http')) {
				if (main) used.add('navigation');
				main = frame.id;
			}
		},
		'Page.frameRequestedNavigation': ({ frameId, disposition }) => {
			if (frameId === main) used.add(disposition === 'currentTab' ? 'navigation' : 'frame');
		},
		'Page.windowOpen': () => used.add('frame'),
		'Page.navigatedWithinDocument': () => {},
		'Network.requestWillBeSent': ({ request, type }) => {
			if (
				/WebSocket|EventSource|Ping|SignedExchange/.test(type) ||
				request.method !== 'GET' ||
				(/^http/.test(request.url) && !request.url.startsWith(origin + '/'))
			)
				used.add('network');
			if (type === 'Media') used.add('media');
		},
		// What the suite has and is not here has to come from the suite's own server. So does what has headers of its own. A
		// file that the suite does not have either is just not there.
		'Network.responseReceived': ({ response }) => {
			if (!response.url.startsWith(origin + '/') || /favicon/.test(response.url)) return;
			const path = decodeURIComponent(new URL(response.url).pathname);
			if (
				(response.status >= 400 && (needs_server(path) || whole_suite(job.root).has(path.slice(1)))) ||
				has_headers(job.root, new URL(response.url).pathname, response.mimeType) ||
				/[?&]pipe=/.test(response.url)
			)
				used.add('network');
		},
		'Debugger.scriptParsed': ({ scriptId, url, executionContextId, length }) => {
			if (!length || harness.test(url) || url.startsWith('pptr:') || own.has(scriptId)) return;
			if (url && url !== href) {
				if (url.startsWith('javascript:')) used.add('eval');
				return;
			}
			pending.push(
				here('Debugger.getScriptSource', { scriptId })
					.then(({ scriptSource }) => {
						if (!scriptSource.includes('__driven') && !known(scriptSource)) used.add('eval');
					})
					.catch(() => {})
			);
		}
	};
	see['Debugger.scriptFailedToParse'] = see['Debugger.scriptParsed'];
	return {
		see: (method, params) => see[method]?.(params),
		async start() {
			for (const domain of ['Network', 'Debugger']) await here(`${domain}.enable`);
			await here('Debugger.setSkipAllPauses', { skip: true });
			await here('Runtime.addBinding', { name: 'used' });
			await here('Page.addScriptToEvaluateOnNewDocument', { source: `/* __driven */ ${watch}` });
			if (needs_server(job.page)) used.add('network');
		},
		async end() {
			await Promise.race([
				here('Runtime.evaluate', { expression: '__pictures() /* __driven */' }).catch(() => {}),
				new Promise((done) => setTimeout(done, 1000))
			]);
			await Promise.all(pending);
			return [...used].sort();
		}
	};
}

async function run_one({ send, listeners }, job, { watching }) {
	const web = await serve(job),
		printed = [];
	let browserContextId;
	try {
		({ browserContextId } = await send('Target.createBrowserContext', {
			proxyServer: web.proxy,
			proxyBypassList: '<-loopback>'
		}));
		const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
		const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
		const here = (method, params) => send(method, params, sessionId),
			hands = input(
				here,
				() => here('Runtime.evaluate', { expression: '__frame() /* __driven */', awaitPromise: true }),
				async (a) =>
					(
						await here('Runtime.evaluate', {
							expression: `__middle(${a.origin}, ${a.x}, ${a.y}) /* __driven */`,
							returnByValue: true
						})
					).result.value
			),
			eyes = watching && watcher(here, job);
		let turn = Promise.resolve();
		const drive = async ({ id, command, data }) => {
			let value, error;
			try {
				if (command === 'role' || command === 'name') {
					const { result } = await here('Runtime.evaluate', { expression: '__asked /* __driven */' }),
						{ nodes } = await here('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
					value = nodes[0]?.[command]?.value ?? '';
				} else await (turn = turn.catch(() => {}).then(() => hands[command](data)));
			} catch (e) {
				error = e.message;
			}
			await here('Runtime.evaluate', { expression: `__driven(${id}, ${JSON.stringify(value)}, ${JSON.stringify(error)})` });
		};
		const finished = new Promise((done) => {
			// Chrome never says that nothing is left to happen, so the results end the test. A little more time shows
			// whether they come twice.
			listeners.set(sessionId, (method, params) => {
				if (eyes) eyes.see(method, params);
				if (method === 'Runtime.bindingCalled' && params.name === 'gate_print') {
					printed.push(params.payload);
					if (params.payload.includes('{"harness":')) setTimeout(() => done('done'), 50);
				}
				if (method === 'Runtime.bindingCalled' && params.name === 'drive_host') drive(JSON.parse(params.payload)).catch(() => {});
				if (method === 'Input.dragIntercepted') hands.dragging(params.data);
				if (method === 'Inspector.targetCrashed') done('crash');
				if (method === 'Page.javascriptDialogOpening')
					send('Page.handleJavaScriptDialog', { accept: true }, sessionId).catch(() => {});
			});
		});
		await send('Page.enable', {}, sessionId);
		await send('Runtime.enable', {}, sessionId);
		await send('Runtime.addBinding', { name: 'gate_print' }, sessionId);
		await send('Runtime.addBinding', { name: 'drive_host' }, sessionId);
		await send('Page.addScriptToEvaluateOnNewDocument', { source: in_page }, sessionId);
		if (eyes) await eyes.start();
		await here('Input.setInterceptDrags', { enabled: true });
		await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
		await send('Page.navigate', { url: job.url }, sessionId);
		let limit;
		const end = await Promise.race([
			finished,
			new Promise((done) => {
				limit = setTimeout(() => done('hang'), limit_of(job));
			})
		]);
		clearTimeout(limit);
		const used = eyes && { used: await eyes.end() };
		listeners.delete(sessionId);
		return end === 'done'
			? { id: job.id, end, printed, ...used }
			: { id: job.id, end: 'runtime', error: end, message: 'no results', printed, ...used };
	} finally {
		send('Target.disposeBrowserContext', { browserContextId })
			.catch(() => {})
			.then(web.close);
	}
}

/** How long a page may take: somewhat more than the suite gives it. */
const limit_of = (job) =>
	+(process.env.PAGE_LIMIT ?? (/<meta[^>]*\btimeout\b[^>]*\blong\b/i.test(readFileSync(job.page, 'utf8')) ? 65000 : 15000));
export async function chrome(jobs, options = {}, binary = process.env.CHROME) {
	if (!binary) throw new Error('CHROME has to name the Chrome to use');
	const queue = [...jobs],
		again = [],
		answers = [],
		workers = +(process.env.WORKERS ?? availableParallelism());
	let current = await connect(binary),
		browser = Promise.resolve(current);
	// Chrome does not always answer about a page that is gone, and it can crash as a whole. Then it is started again, and the
	// pages that were open are asked once more, each of them alone.
	const work = async (jobs, last) => {
		for (let job; (job = jobs.shift());) {
			const here = await browser;
			let limit;
			const late = new Promise((done) => {
				limit = setTimeout(done, limit_of(job) + 5000, 'Chrome stopped answering');
			});
			const answer = await Promise.race([run_one(here, job, options), late, here.ended.then(() => 'Chrome ended')]).catch((e) =>
				String(e.message ?? e)
			);
			clearTimeout(limit);
			if (typeof answer === 'string') {
				if (current === here) {
					current = null;
					browser = here
						.close()
						.then(() => connect(binary))
						.then((b) => (current = b));
				}
				await browser;
				if (!last) again.push(job);
				else answers.push({ id: job.id, end: 'runtime', error: 'hang', message: answer, printed: [] });
			} else answers.push(answer);
			if (process.env.VERBOSE) console.error(answers.length, job.url, typeof answer === 'string' ? answer : (answer.error ?? ''));
		}
	};
	try {
		await Promise.all(Array.from({ length: workers }, () => work(queue, false)));
		await work(again, true);
	} finally {
		await (await browser).close();
	}
	return answers;
}
