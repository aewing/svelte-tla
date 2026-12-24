// Plays the steps that lead to a violation in a real Chrome: the same modules, real clicks, and the spec's own functions. None
// of it uses the engine, so a mistake there does not repeat itself here.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentCheck } from '../front/component.mjs';
import { connect } from './browser.mjs';

/**
 * What the page does for the spec there. engine/check/01-steps.js does the same in the engine. Each step comes with what the
 * surroundings chose in the middle of it: one number for each time that they could choose, and -1 where nobody could tell any
 * more. Timers of the page wait until a step runs them, as they may in any browser that is busy, and its clock stands still in
 * between.
 */
const in_page = `
	const errors = [], open = [], changing = [], roots = new WeakMap(), later = setTimeout;
	let ghost, on, rules, reads, never, chosen = [], given_mount, app, gone = false;
	const tell = (event, ...about) => on[event]?.(ghost, ...about);
	const guarded = (f) => { try { return f(); } catch (e) { errors.push(String(e)); } };
	const pick = () => chosen.shift() ?? 0;
	addEventListener('error', (e) => errors.push(String(e.error ?? e.message)));
	addEventListener('unhandledrejection', (e) => errors.push('not caught: ' + e.reason));

	let now = Date.now(), last = 0;
	const began = now, timers = [];
	Date.now = () => now;
	globalThis.Date = new Proxy(Date, {
		construct: (F, list, self) => Reflect.construct(F, list.length ? list : [now], self),
		apply: () => new Date(now).toString()
	});
	Performance.prototype.now = () => now - began;
	const wait = (every) => (f, ms = 0, ...list) => {
		ms = Math.max(Math.trunc(+ms) || 0, 0);
		timers.push({ id: ++last, at: now + ms, every: every && Math.max(ms, 1), f, list });
		return last;
	};
	const stop = (id) => { const i = timers.findIndex((t) => t.id === +id); if (i >= 0) timers.splice(i, 1); };
	Object.assign(globalThis, { setTimeout: wait(false), setInterval: wait(true), clearTimeout: stop, clearInterval: stop });
	const run_timer = () => {
		const t = timers.reduce((a, b) => (b.at < a.at ? b : a));
		now = Math.max(now, t.at);
		stop(t.id);
		if (t.every) timers.push({ ...t, at: now + t.every });
		if (typeof t.f === 'function') t.f(...t.list); else (0, eval)(String(t.f));
	};

	const attach = Element.prototype.attachShadow;
	Element.prototype.attachShadow = function (how) {
		const root = attach.call(this, how);
		roots.set(this, root);
		return root;
	};

	const changes = () => (never.has('changesProps') ? [] : changing.flatMap((p, open) => p.values.map((_, which) => ({ do: 'change', open, which })).filter((c) => c.which !== p.at)));
	const answers_of = (call) => Object.entries(call.answers).filter(([how]) => how !== 'throws').flatMap(([how, list]) => list.map((_, which) => ({ how, which })));
	const as_error = (value) => (Object(value) === value ? value : new Error(value));
	const give = (call, { how, which }) => {
		const value = call.answers[how][which];
		open.splice(open.indexOf(call), 1);
		tell(call.name + '.' + how, value, ...call.given);
		if (how === 'throws') return as_error(value);
		if (how === 'ok') call.resolve(value); else call.reject(as_error(value));
	};
	const change = ({ open, which }) => { const p = changing[open]; p.at = which; p.cell.set(p.values[which]); };
	const take_away = () => { gone = true; given_mount.unmount(app); };
	const may_answer = (call, k) => { if (k > 0) give(call, answers_of(call)[k - 1]); return k > 0; };
	const wait_a_turn = (call) => queueMicrotask(() => {
		const k = chosen.shift() ?? -1;
		if (k >= 0 && !may_answer(call, k)) wait_a_turn(call);
	});
	const settling = (name, answers) => {
		const f = function (...given) {
			let resolve, reject;
			const p = new Promise((yes, no) => { resolve = yes; reject = no; }), call = { name, given, answers, resolve, reject };
			open.push(call);
			tell(name + '.called', ...given);
			const acts = [];
			if (!never.has('actsWhileCalled')) {
				if (app !== undefined && !gone) acts.push(...changes(), ...(never.has('unmounts') ? [] : [{ do: 'unmount' }]));
				acts.push(...(answers.throws ?? []).map((_, which) => ({ do: 'throw', which })));
			}
			const act = acts[pick() - 1];
			if (act?.do === 'change') change(act);
			else if (act?.do === 'unmount') take_away();
			else if (act) throw give(call, { how: 'throws', which: act.which });
			if (!never.has('answersAtOnce') && !may_answer(call, pick())) wait_a_turn(call);
			return p;
		};
		return Object.defineProperty(f, 'name', { value: name });
	};
	const choosing = (name, values) => Object.defineProperty(function (...given) { tell(name + '.called', ...given); return values[pick()]; }, 'name', { value: name });

	globalThis.__svelte_tla_reads = (all) => { delete globalThis.__svelte_tla_reads; reads = all; };
	globalThis.__svelte_tla_begin = (spec, mount, unmount, cell) => { given_mount = { spec, mount, unmount, cell }; };
	globalThis.__do = (step) => {
		chosen = step.log ?? [];
		if (step.do === 'answer') give(open[step.open], step);
		if (step.do === 'change') guarded(() => change(step));
		if (step.do === 'unmount') guarded(take_away);
		// The browser does its own by itself.
		if (step.do === 'timer') { if (step.own) run_timer(); else now += step.wait; }
		if (step.do === 'mount') guarded(() => {
			const { spec: { component, parts }, mount, cell } = given_mount, props = {};
			ghost = parts.ghost ?? {}, on = parts.on ?? {}, rules = parts.invariants ?? {}, never = new Set(parts.never);
			const first = Object.fromEntries(step.with.map((w) => [w.prop, w.which]));
			for (const [name, v] of Object.entries(parts.props ?? {})) {
				if (v?.declares === 'settles') props[name] = settling(name, v.values);
				else if (v?.declares === 'returns') props[name] = choosing(name, v.values);
				else if (v?.declares === 'oneOf') props[name] = v.values[first[name]];
				else if (v?.declares === 'any') {
					const c = cell(v.values[first[name]]);
					changing.push({ cell: c, values: v.values, at: first[name] });
					Object.defineProperty(props, name, { get: c.get, enumerable: true, configurable: true });
				} else props[name] = v;
			}
			app = mount(component, { target: document.body.firstChild, props });
		});
	};
	globalThis.__ready = () => given_mount !== undefined;

	/** The innermost element at a place, in shadow trees too. */
	const at_place = (x, y) => {
		let e = document.elementFromPoint(x, y);
		for (let inner; e && roots.has(e) && (inner = roots.get(e).elementFromPoint(x, y)) && inner !== e; ) e = inner;
		return e;
	};
	const holds = (e, x) => { for (; x; x = x.parentNode ?? x.host) if (x === e) return true; return false; };
	/** A place on an element, as near to its middle as there is one that is not on something in it. */
	globalThis.__place = (path, beside) => {
		const found = [], look = (box, right) => {
			for (let i = 0; i <= 20; i++) for (let k = 0; k <= 20; k++) {
				const x = box.x + 1 + ((box.width - 2) * i) / 20, y = box.y + 1 + ((box.height - 2) * k) / 20, hit = at_place(x, y);
				if (hit && right(hit, x, y)) found.push({ x, y, far: Math.hypot(i - 10, k - 10) });
			}
			return found.sort((a, b) => a.far - b.far)[0] ?? null;
		};
		const all = { x: 0, y: 0, width: innerWidth, height: innerHeight };
		if (beside) return look(all, (hit, x, y) => {
			const r = hit.getBoundingClientRect();
			return hit.localName === 'dialog' && (x < r.x || y < r.y || x > r.right || y > r.bottom);
		});
		if (path === 'root') return look(all, (hit) => hit === document.documentElement);
		let e = document.body;
		for (const n of path.split(' ').filter(Boolean)) e = n === 's' ? roots.get(e) : e?.children[n];
		if (!e) return null;
		e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
		if (!r.width || !r.height) return null;
		return look(r, (hit) => hit === e) ?? (holds(e, at_place(x, y)) ? { x, y } : null);
	};
	globalThis.__rest = () => new Promise((done) => later(done));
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
		const rest = () => run('__rest()');
		let pictures = 0;
		const picture = async () => {
			if (!film) return;
			mkdirSync(film, { recursive: true });
			const { data } = await send('Page.captureScreenshot', { format: 'png' });
			writeFileSync(join(film, `${String(pictures++).padStart(2, '0')}.png`), Buffer.from(data, 'base64'));
		};
		await send('Page.enable');
		await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
		for (let i = 0; i < 100 && !(await run('__ready()').catch(() => false)); i++)
			await new Promise((done) => setTimeout(done, 50));
		let at = { x: 0, y: 0 },
			down = false;
		const mouse = (type, more) => send('Input.dispatchMouseEvent', { type, ...at, ...more });
		const go_to = async (path, beside) => {
			const to = await run(`__place(${JSON.stringify(path)}, ${beside})`);
			if (!to) return false;
			at = { x: to.x, y: to.y };
			await mouse('mouseMoved', down ? { button: 'left', buttons: 1 } : {});
			return true;
		};
		const press = () => ((down = true), mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 }));
		const release = () => ((down = false), mouse('mouseReleased', { button: 'left', clickCount: 1 }));
		for (const step of verdict.steps) {
			await run(`__do(${JSON.stringify(step)})`);
			const nobody = (on) => ({ same: false, seen: `nobody can click ${on}: it is not there, or something covers it` });
			if (step.at !== undefined && !(await go_to(step.at, step.beside === true))) return nobody(step.on);
			if (step.do === 'press' || step.do === 'click') await press();
			if (step.end !== undefined && !(await go_to(step.end, false))) return nobody(step.until);
			if (step.do === 'release' || step.do === 'click') await release();
			await rest();
			if (!down && step.do !== 'move') await picture();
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
