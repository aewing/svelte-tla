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
		'(() => { const pending = []; return { pending, submit(total) { return new Promise((settle) => { pending.push({ total, settle }); }); } }; })()',
		ctx
	);
	world.pending = host.pending;
	const props = vm.runInContext('(submit, guarded) => ({ submit, guarded })', ctx)(host.submit, guarded);
	world.app = ctx.__start(props);
	await drain();
	return world;
}
const buttons = (n, out = []) => {
	if (n.name === 'button') out.push(n);
	for (const c of n.children ?? []) buttons(c, out);
	return out;
};
const actions = (w) => [
	...buttons(w.app.target).map((b) => 'click ' + b.attributes.name),
	...w.pending.flatMap((p, i) => [`reply ${i} ok`, `reply ${i} fail`])
];
async function act(w, a) {
	const [verb, what, how] = a.split(' ');
	if (verb === 'click') {
		const b = buttons(w.app.target).find((x) => x.attributes.name === what);
		for (const h of b.listeners.click) h({});
	} else {
		const [p] = w.pending.splice(+what, 1);
		if (how === 'ok') w.ghost.charged = Math.min(2, w.ghost.charged + 1);
		p.settle(how === 'ok');
	}
	await drain();
}
const invariants = { 'never charged twice': (w) => w.ghost.charged < 2, 'one payment in flight': (w) => w.pending.length < 2 };

const text = (n) => (n.type === 'text' ? n.data : '<' + (n.name ?? '') + '>' + (n.children ?? []).map(text).join(''));
// Same screen, different heap: report where the two heaps first diverge, and how each object is reached.
const paths = process.argv.slice(6).map((p) => (p ? p.split(',') : []));
const got = [];
for (const p of paths) {
	const w = await boot();
	for (const a of p) await act(w, a);
	const s = JSON.parse(snapshot(w));
	got.push({ s, view: text(w.app.target) });
}
const reach = (s) => {
	const from = s.map(() => null);
	from[0] = '';
	s.forEach((n, i) =>
		n.forEach((x, j) => {
			const m = /^#(\d+)$/.exec(x);
			if (m && from[+m[1]] === null) from[+m[1]] = [i, String(n[j - 1])];
		})
	);
	return (i) => {
		const p = [];
		let g = 40;
		while (i && from[i] && g--) {
			p.unshift(from[i][1].slice(0, 24));
			i = from[i][0];
		}
		return p.slice(-9).join('.');
	};
};
const [a, b] = got;
console.log('same screen', a.view === b.view, 'objects', a.s.length, b.s.length);
const ra = reach(a.s),
	rb = reach(b.s);
let shown = 0;
for (let i = 0; i < Math.min(a.s.length, b.s.length) && shown < 6; i++)
	if (JSON.stringify(a.s[i]) !== JSON.stringify(b.s[i])) {
		shown++;
		const x = a.s[i],
			y = b.s[i];
		const j = x.findIndex((v, k) => JSON.stringify(v) !== JSON.stringify(y[k]));
		console.log(
			`#${i} at ${ra(i)}\n   len ${x.length}/${y.length} differs after key ${JSON.stringify(x[j - 1])}: ${JSON.stringify(x[j])} vs ${JSON.stringify(y[j])}\n   A ${JSON.stringify(x).slice(0, 230)}\n   B ${JSON.stringify(y).slice(0, 230)}`
		);
	}
