import inspector from 'node:inspector';
import vm from 'node:vm';
import { types } from 'node:util';
import { createHash } from 'node:crypto';
import { bundle } from './bundle.mjs';

const [component, guarded, mode, cap] = [process.argv[2], process.argv[3] === 'guarded', process.argv[4], +process.argv[5]];
const code = await bundle(component);
const session = new inspector.Session();
session.connect();
const post = (m, p) => {
	let out;
	session.post(m, p, (e, r) => {
		if (e) throw new Error(m + ' ' + JSON.stringify(e));
		out = r;
	});
	return out;
};
globalThis.__sink = null;

const hidden = (o) => {
	globalThis.__fn = o;
	const { result } = post('Runtime.evaluate', { expression: 'globalThis.__fn', objectGroup: 'h' });
	const { internalProperties = [] } = post('Runtime.getProperties', { objectId: result.objectId, ownProperties: true });
	const out = {};
	for (const p of internalProperties) {
		if (!p.value?.objectId) {
			out[p.name] = p.value?.value;
			continue;
		}
		globalThis.__sink = null;
		post('Runtime.callFunctionOn', {
			objectId: p.value.objectId,
			functionDeclaration:
				p.name === '[[Entries]]'
					? 'function(){ globalThis.__sink = this.map((e) => [e.key ?? e.value, e.value]) }'
					: 'function(){ globalThis.__sink = this }'
		});
		out[p.name] = globalThis.__sink;
	}
	post('Runtime.releaseObjectGroup', { objectGroup: 'h' });
	return out;
};

/** The closure scopes of a function, innermost first, as real objects. */
const scopes_of = (fn) => {
	globalThis.__fn = fn;
	const { result } = post('Runtime.evaluate', { expression: 'globalThis.__fn', objectGroup: 'w' });
	const inner = post('Runtime.getProperties', { objectId: result.objectId, ownProperties: true });
	const s = inner.internalProperties?.find((p) => p.name === '[[Scopes]]');
	if (!s) return [];
	const out = [];
	for (const p of post('Runtime.getProperties', { objectId: s.value.objectId, ownProperties: true }).result) {
		if (!/^\d+$/.test(p.name) || /^(Global|Script)/.test(p.value.description)) continue;
		globalThis.__sink = null;
		post('Runtime.callFunctionOn', { objectId: p.value.objectId, functionDeclaration: 'function(){ globalThis.__sink = this }' });
		out.push(globalThis.__sink);
	}
	post('Runtime.releaseObjectGroup', { objectGroup: 'w' });
	return out;
};

// Which counter family a slot belongs to. Members of a family are only compared with each other.
const BRANCH = 32,
	ROOT = 64;
const family = (key, owner) => {
	if (key === 'wv') return typeof owner.f === 'number' && owner.f & (BRANCH | ROOT) ? 'traverse' : 'write';
	if (key === 'write_version' || key === 'teardown_version') return 'write';
	if (key === 'traversal_version') return 'traverse';
	if (key === 'mv' || key === 'mark_version' || key === 'read_stamp') return 'mark';
	if (key === 'rv' || key === 'read_start' || key === 'read_end') return 'read';
	if (key === 'update_version' || key === 'update_id') return 'update';
	if (key === 'uid' || key === 'last_processed' || (key === 'id' && 'linked' in owner)) return 'batch';
	if (key === 'derived_checks_version') return 'checks';
};

// Top-level functions of the bundle close over the module scope only; remember that by source text.
const module_only = new Set();
let module_seen = null;
const scoped = (fn) => {
	const text = Function.prototype.toString.call(fn),
		named = /^(async )?function \w+\(/.test(text) && text.length > 60;
	if (named && module_only.has(text) && module_seen) return [];
	const s = scopes_of(fn);
	if (named && s.length === 1 && is_module(s[0])) module_only.add(text);
	if (s.some(is_module)) module_seen = true;
	return s;
};
const is_module = (s) => 'write_version' in s && 'traversal_version' in s;
const stats = { objects: 0, functions: 0 };

function snapshot(world) {
	const ids = new Map(),
		order = [],
		nodes = [],
		stamps = {};
	let module_scope = null;
	module_seen = null;
	const see = (v) => {
		if (v === null || (typeof v !== 'object' && typeof v !== 'function'))
			return typeof v === 'number' ? (Object.is(v, -0) ? 'n-0' : 'n' + v) : typeof v + ':' + String(v);
		if (!ids.has(v)) {
			ids.set(v, order.length);
			order.push(v);
		}
		return '#' + ids.get(v);
	};
	const slot = (k, v, owner) => {
		if (k === 'runs' && !process.env.NOSAT && typeof v === 'number') return 'n' + Math.min(v, 2);
		const fam = typeof v === 'number' && family(k, owner);
		if (fam) {
			(stamps[fam] ??= new Set()).add(v);
			return { fam, v };
		}
		return see(v);
	};
	see(world.app.target);
	see(world.app.instance);
	see(world.pending);
	see(world.ghost);
	const weak = [];
	const settle_weak = () => {
		for (const w of weak)
			for (const [k, v] of w.entries)
				if (ids.has(k) && !w.done.has(k)) {
					w.done.set(k, see(v));
				}
	};
	for (let i = 0; ; i++) {
		if (i >= order.length) {
			settle_weak();
			if (i >= order.length) break;
		}
		const o = order[i],
			node = [];
		if (world.builtins.has(o)) {
			nodes.push(['builtin', world.builtins.get(o)]);
			continue;
		}
		if (types.isProxy(o)) {
			const h = hidden(o);
			nodes.push(['proxy', see(h['[[Target]]']), see(h['[[Handler]]'])]);
			continue;
		}
		if (types.isWeakMap(o) || types.isWeakSet(o)) {
			const w = { node, entries: hidden(o)['[[Entries]]'] ?? [], done: new Map() };
			weak.push(w);
			node.push('weak');
			nodes.push(node);
			continue;
		}
		if (types.isPromise(o)) {
			const h = hidden(o);
			node.push('promise', h['[[PromiseState]]'], see(h['[[PromiseResult]]']));
		}
		if (o === module_scope) node.push('module');
		if (typeof o === 'function') {
			stats.functions++;
			node.push('fn', createHash('sha1').update(Function.prototype.toString.call(o)).digest('hex').slice(0, 12));
			if (!world.builtins.has(o))
				for (const s of scoped(o)) {
					if (is_module(s)) {
						if (!module_scope) {
							module_scope = s;
							ids.set(s, order.length);
							order.push(s);
						}
						continue;
					}
					for (const k of Object.keys(s)) node.push(k, slot(k, s[k], s));
				}
		}
		const kind = Object.prototype.toString.call(o);
		node.push(kind);
		if (o instanceof world.g.Map || o instanceof Map) for (const [k, v] of o) node.push(see(k), see(v));
		else if (o instanceof world.g.Set || o instanceof Set) for (const k of o) node.push(see(k));
		for (const k of Reflect.ownKeys(o)) {
			if (typeof o === 'function' && (k === 'prototype' || k === 'length' || k === 'name')) continue;
			const d = Reflect.getOwnPropertyDescriptor(o, k);
			if ('value' in d) {
				const v = d.value;
				if (k === 'dv' && Array.isArray(v))
					node.push(
						'dv',
						v.map((x) => ((stamps.write ??= new Set()).add(x), { fam: 'write', v: x }))
					);
				else node.push(String(k), slot(k, v, o));
			} else node.push(String(k), 'get', d.get ? see(d.get) : '-', d.set ? see(d.set) : '-');
		}
		// The only ordering questions the runtime asks between tasks: was a dependency written after this
		// reaction last ran, and is it still the version a derived recorded?
		if (mode === 'facts' && typeof o === 'object' && Array.isArray(o.deps) && typeof o.wv === 'number') {
			stats.facts = (stats.facts ?? 0) + o.deps.length;
			node.push(
				'later',
				o.deps.map((d) => d.wv > o.wv),
				'same',
				Array.isArray(o.dv) ? o.dv.map((v, i) => v === o.deps[i]?.wv) : null
			);
		}
		nodes.push(node);
	}
	stats.objects = Math.max(stats.objects, order.length);
	for (const w of weak) for (const e of [...w.done].map(([k, v]) => [ids.get(k), v]).sort((a, b) => a[0] - b[0])) w.node.push(e);
	const rank = {};
	const CAP = +(process.env.CAP ?? 3);
	for (const f in stamps) {
		// 'rank' keeps order only. 'gap' also keeps zero, and gaps between neighbours up to CAP.
		if (mode === 'gap') stamps[f].add(0);
		const live = [...stamps[f]].sort((a, b) => a - b);
		rank[f] = new Map();
		let at = 0;
		live.forEach((v, i) => {
			if (i) at += mode === 'gap' ? Math.min(CAP, v - live[i - 1]) : 1;
			rank[f].set(v, at);
		});
		if (mode === 'gap') {
			const zero = rank[f].get(0);
			for (const v of live) rank[f].set(v, rank[f].get(v) - zero);
		}
	}
	return JSON.stringify(nodes, (k, v) =>
		v && v.fam ? (mode === 'raw' ? v.fam + v.v : mode === 'none' || mode === 'facts' ? v.fam : v.fam + rank[v.fam].get(v.v)) : v
	);
}

const drain = () => new Promise((r) => setImmediate(r));
async function boot() {
	const ctx = vm.createContext({ setTimeout, queueMicrotask, AbortController });
	vm.runInContext('globalThis.console = { log(){}, warn(){}, error(){} }', ctx);
	vm.runInContext(code, ctx);
	const g = vm.runInContext('({Map,Set,Object,Function,Array,Promise,Error,Symbol,WeakMap})', ctx);
	const builtins = new Map();
	for (const n of Object.keys(g)) {
		builtins.set(g[n], n);
		if (g[n].prototype) builtins.set(g[n].prototype, n + '.prototype');
	}
	for (const [n, f] of Object.entries({ setTimeout, queueMicrotask, AbortController })) builtins.set(f, 'host.' + n);
	builtins.set(vm.runInContext('globalThis', ctx), 'globalThis');
	const world = { g, builtins, pending: null, ghost: { charged: 0 } };
	const host = vm.runInContext(
		'(() => { const pending = []; return { pending, submit(total, order) { return new Promise((settle) => { pending.push(order === undefined ? { total, settle } : { total, order, settle }); }); } }; })()',
		ctx
	);
	world.pending = host.pending;
	const props = vm.runInContext('(submit, guarded) => ({ submit, guarded, order: "order 1" })', ctx)(host.submit, guarded);
	world.app = ctx.__start(props);
	await drain();
	return world;
}
const buttons = (n, out = []) => {
	if (n.name === 'button') out.push(n);
	for (const c of n.children ?? []) buttons(c, out);
	return out;
};
const charged_before = (w, p) => p.order !== undefined && w.ghost.orders?.[p.order] !== undefined;
const actions = (w) => [
	...buttons(w.app.target).map((b) => 'click ' + b.attributes.name),
	...w.pending.flatMap((p, i) => [
		`reply ${i} ok`,
		...(charged_before(w, p) ? [] : [`reply ${i} fail`]),
		...(process.env.LOST ? [`reply ${i} lost`] : [])
	])
];
async function act(w, a) {
	const [verb, what, how] = a.split(' ');
	if (verb === 'click') {
		const b = buttons(w.app.target).find((x) => x.attributes.name === what);
		for (const h of b.listeners.click) h({});
	} else {
		const [p] = w.pending.splice(+what, 1);
		// With LOST=1 the server may also charge while its answer is lost, which the page sees as a failure. A server that gets an
		// order number charges each order once, and never declines one that it has charged.
		if (how !== 'fail' && !charged_before(w, p)) {
			w.ghost.charged = Math.min(2, w.ghost.charged + 1);
			if (p.order !== undefined) (w.ghost.orders ??= {})[p.order] = p.total;
		}
		p.settle(how === 'ok');
	}
	await drain();
}
const text = (n) => (n.type === 'text' ? n.data : (n.children ?? []).map(text).join(''));
const labels = (n) => (n.name === 'label' ? [text(n)] : (n.children ?? []).flatMap(labels));
const invariants = {
	'never charged twice': (w) => w.ghost.charged < 2,
	'one payment in flight': (w) => w.pending.length < 2,
	// Only for components that send an order number, because the amount is kept with it. Checkout.svelte breaks this rule too.
	'the total on the page is what was charged': (w) => {
		const [total, thanks] = labels(w.app.target);
		return thanks === undefined || !w.ghost.orders || +total === w.ghost.orders['order 1'];
	}
};

const limit = Date.now() + 55000;
const merged = [];
const seen = new Map(),
	queue = [[]];
let edges = 0,
	verdict = null;
const t0 = Date.now();
const visit = async (path) => {
	const w = await boot();
	for (const a of path) await act(w, a);
	const key = createHash('sha256').update(snapshot(w)).digest('hex');
	const broken = Object.keys(invariants).find((n) => !invariants[n](w));
	return { w, key, broken };
};
{
	const { key } = await visit([]);
	seen.set(key, []);
}
outer: while (queue.length) {
	const path = queue.shift();
	const { w } = await visit(path);
	for (const a of actions(w)) {
		const next = [...path, a];
		const r = await visit(next);
		edges++;
		if (r.broken) {
			verdict = `VIOLATED "${r.broken}": ${next.join(' → ')}`;
			break outer;
		}
		if (!seen.has(r.key)) {
			seen.set(r.key, next);
			queue.push(next);
		} else merged.push([next, r.key]);
		if (Date.now() > limit + (+process.env.MORE || 0)) {
			verdict = 'TIME LIMIT';
			break outer;
		}
		if (seen.size >= cap) {
			verdict = `NOT CLOSED after ${cap} states`;
			break outer;
		}
	}
}
let agree = 0,
	differ = 0,
	sample = '';
if (process.env.CHECK && !verdict) {
	const memo = new Map(),
		stop = Date.now() + (+process.env.CHECKMS || 55000);
	const next_keys = async (path) => {
		const { w } = await visit(path);
		const out = [];
		for (const a of actions(w)) out.push(a + (await visit([...path, a])).key);
		return out.join();
	};
	const part = +(process.env.PART ?? 0),
		parts = +(process.env.PARTS ?? 1);
	const mine = merged.filter((_, i) => i % parts === part);
	for (const [path, key] of mine) {
		if (Date.now() > stop) break;
		if (!memo.has(key)) memo.set(key, await next_keys(seen.get(key)));
		if ((await next_keys(path)) === memo.get(key)) agree++;
		else {
			differ++;
			sample ||= path.join(' → ') + ' vs ' + seen.get(key).join(' → ');
		}
	}
	console.log(
		`  merge check: ${agree} of ${mine.length} merged histories behave the same one step later, ${differ} differ ${sample}`
	);
}
console.log(
	`${component} ${guarded ? 'guarded' : 'unguarded'} counters=${mode}: ${verdict ?? 'CLOSED, all invariants hold'} | states ${seen.size} edges ${edges} objects/state ≤${stats.objects}${stats.facts ? ' facts read ' + stats.facts : ''} ${((Date.now() - t0) / 1000).toFixed(1)}s`
);
