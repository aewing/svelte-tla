// Plays the steps that lead to a violation in a real Chrome: the same modules, real clicks, and the spec's own functions. None
// of it uses the engine, so a mistake there does not repeat itself here.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentCheck } from '../front/component.mjs';
import { connect } from './browser.mjs';

/** What the page does for the spec there. engine/check/01-steps.js does the same in the engine. */
const in_page = `
	const errors = [], open = [];
	let ghost, on, rules, reads;
	const tell = (event, ...about) => on[event]?.(ghost, ...about);
	addEventListener('error', (e) => errors.push(String(e.error ?? e.message)));
	addEventListener('unhandledrejection', (e) => errors.push('not caught: ' + e.reason));
	globalThis.__svelte_tla_reads = (all) => { delete globalThis.__svelte_tla_reads; reads = all; };
	globalThis.__svelte_tla_begin = ({ component, parts }, mount) => {
		ghost = parts.ghost ?? {}, on = parts.on ?? {}, rules = parts.invariants ?? {};
		const props = Object.fromEntries(Object.entries(parts.props ?? {}).map(([name, v]) => [name, v?.settles ? (...given) => new Promise((resolve, reject) => {
			open.push({ name, given, answers: v.settles, resolve, reject });
			tell(name + '.called', ...given);
		}) : v]));
		mount(component, { target: document.body.firstChild, props });
		globalThis.__began = true;
	};
	globalThis.__answer = ({ open: at, how, which }) => {
		const [call] = open.splice(at, 1), value = call.answers[how][which];
		tell(call.name + '.' + how, value, ...call.given);
		if (how === 'ok') call.resolve(value); else call.reject(Object(value) === value ? value : new Error(value));
	};
	globalThis.__place = (path) => {
		let e = document.body;
		for (const n of path.split(' ').filter(Boolean)) e = e?.children[n];
		if (!e) return null;
		e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y);
		return r.width && r.height && (e === hit || e.contains(hit)) ? { x, y } : null;
	};
	globalThis.__judge = () => {
		const state = Object.defineProperties({}, Object.fromEntries(Object.entries(reads ?? {}).map(([name, get]) => [name, { get, enumerable: true }])));
		return { errors, broken: Object.keys(rules).filter((name) => !rules[name]({ ghost, state })) };
	};
`;

/** Every module at an address of its own, with the imports in it changed to such addresses. */
function serve(project) {
	const address = (path) => `/module/${encodeURIComponent(path)}`;
	const server = createServer(({ url }, response) => {
		const answer = (status, type, text) => response.writeHead(status, { 'content-type': `${type}; charset=utf-8` }).end(text);
		try {
			if (url === '/')
				return answer(
					200,
					'text/html',
					`<!DOCTYPE html><html><head><script>${in_page}</script><script type="module" src="${address(project.entry)}"></script></head><body><div></div></body></html>`
				);
			const text = url.startsWith('/module/') ? project.with_addresses(decodeURIComponent(url.slice(8)), address) : undefined;
			return text === undefined ? answer(404, 'text/plain', '') : answer(200, 'text/javascript', text);
		} catch (e) {
			answer(500, 'text/plain', e.message);
		}
	});
	return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

/** Gives { same, seen, version }: whether the browser ends in the same violation. `film` is a folder for a picture of each step. */
export async function replay({ root, spec }, verdict, binary, film) {
	const server = await serve(new ComponentCheck({ root, spec })),
		browser = await connect(binary, ['--window-size=640,400']);
	try {
		const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }),
			{ sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true }),
			send = (method, params) => browser.send(method, params, sessionId);
		const run = async (expression) => {
			const { result, exceptionDetails: wrong } = await send('Runtime.evaluate', {
				expression,
				awaitPromise: true,
				returnByValue: true
			});
			if (wrong) throw new Error(wrong.exception?.description ?? wrong.text);
			return result.value;
		};
		const rest = (ms = 0) => run(`new Promise((done) => setTimeout(done, ${ms}))`);
		let pictures = 0;
		const picture = async () => {
			if (!film) return;
			mkdirSync(film, { recursive: true });
			const { data } = await send('Page.captureScreenshot', { format: 'png' });
			writeFileSync(join(film, `${String(pictures++).padStart(2, '0')}.png`), Buffer.from(data, 'base64'));
		};
		await send('Page.enable');
		await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
		for (let i = 0; i < 100 && !(await run('globalThis.__began === true').catch(() => false)); i++)
			await new Promise((done) => setTimeout(done, 50));
		await picture();
		let at = { x: 0, y: 0 };
		const mouse = (type, more) => send('Input.dispatchMouseEvent', { type, ...at, ...more });
		for (const step of verdict.steps) {
			if (step.do === 'timer') await rest(step.wait + 1);
			if (step.do === 'answer') await run(`__answer(${JSON.stringify(step)})`);
			if (step.do === 'click') {
				at = await run(`__place(${JSON.stringify(step.at)})`);
				if (!at) return { same: false, seen: `nobody can click ${step.on}: it is not there, or something covers it` };
				await mouse('mouseMoved');
				if (step.whole) {
					await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 });
					await mouse('mouseReleased', { button: 'left', clickCount: 1 });
				}
			}
			if (step.do === 'press') await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 });
			if (step.do === 'release') await mouse('mouseReleased', { button: 'left', clickCount: 1 });
			await rest();
			if ((step.do !== 'click' || step.whole) && step.do !== 'press') await picture();
		}
		const { errors, broken } = await run('__judge()'),
			{ product } = await browser.send('Browser.getVersion');
		const seen = [...broken, ...errors];
		return {
			same: verdict.why.every((w) => seen.includes(w)),
			seen: seen.join(', ') || 'nothing wrong',
			version: product.replace(/^Headless/, '')
		};
	} finally {
		await browser.close();
		server.close();
		server.closeAllConnections();
	}
}
