// Starts Chrome and talks to it.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Other processes of Chrome can write to its folder for a moment after it has ended. If that takes longer, the folder stays: it is
 * only a temporary one, and no reason to lose the result. */
function remove(profile) {
	try {
		rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
	} catch {}
}
/** A connection to Chrome's own debugging protocol. */
export async function connect(binary, flags = [], once_more = true) {
	const profile = mkdtempSync(join(tmpdir(), 'svelte-tla-chrome-'));
	const child = spawn(
		binary,
		[
			'--headless',
			'--remote-debugging-port=0',
			`--user-data-dir=${profile}`,
			'--no-first-run',
			'--disable-component-update',
			'--disable-sync',
			'--disable-default-apps',
			'--disable-background-networking',
			// Without a screen it takes itself for a computer that has no mouse.
			'--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
			...flags,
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
		child.on('error', (e) => fail(new Error(`Chrome did not start: ${e.message}`)));
		child.on('exit', () => fail(new Error(`Chrome did not start: ${text.slice(-300)}`)));
	}).catch((e) => {
		child.kill('SIGKILL');
		remove(profile);
		if (!once_more) throw e;
	});
	if (!socket) return connect(binary, flags, false);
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
		remove(profile);
	};
	return { send, listeners, ended, close };
}
