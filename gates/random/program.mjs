// Writes random programs. The same number always gives the same program. They end, they print what happens in them, and
// they are made of what suites test one by one and components use together: code of the program that runs in the middle of
// an operation, such as getters, proxies, iterators and conversions, with asynchronous functions and generators around it.

/** Numbers from a seed (mulberry32). */
function numbers(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** What every program starts with. `say` never runs code of the program, apart from the traps of proxies. */
export const prelude = `'use strict';
let fuel = 4000, lines = 0;
const tick = () => { if (--fuel < 0) throw new RangeError('fuel'); };
const say = (...x) => { tick(); if (lines++ < 400) print(x.map((v) => show(v, 2)).join(' ')); };
const proxies = new WeakSet();
// The words of an error can be other ones. Which error it is, and when, cannot.
Error.prototype.toString = function () { return this.name; };
const show = (v, deep) => {
	if (typeof v === 'string') return JSON.stringify(v);
	if (typeof v === 'bigint') return v + 'n';
	if (typeof v === 'symbol') return v.toString();
	if (typeof v === 'function') return proxies.has(v) ? 'proxy()' : 'function';
	if (v === null || typeof v !== 'object') return Object.is(v, -0) ? '-0' : String(v);
	if (proxies.has(v)) return 'proxy';
	if (v instanceof Error) return 'error ' + Object.getPrototypeOf(v)?.constructor?.name;
	if (v instanceof Promise) return 'promise';
	if (deep === 0) return Array.isArray(v) ? '[..]' : '{..}';
	if (v instanceof Map) return 'map(' + [...Map.prototype.entries.call(v)].map(([a, b]) => show(a, deep - 1) + '=>' + show(b, deep - 1)).join() + ')';
	if (v instanceof Set) return 'set(' + [...Set.prototype.values.call(v)].map((a) => show(a, deep - 1)).join() + ')';
	const parts = [];
	for (const key of Reflect.ownKeys(v)) {
		const d = Reflect.getOwnPropertyDescriptor(v, key), name = typeof key === 'symbol' ? key.toString() : key;
		if (Array.isArray(v) && key === 'length') { parts.push('length ' + d.value); continue; }
		parts.push(name + (d.enumerable ? '' : '-') + ':' + ('value' in d ? show(d.value, deep - 1) : (d.get ? 'get' : '') + (d.set ? 'set' : '')));
	}
	return (Array.isArray(v) ? '[' : '{') + parts.join() + (Array.isArray(v) ? ']' : '}');
};
const watched = (target, n) => {
	const p = new Proxy(target, Object.fromEntries(['get', 'set', 'has', 'deleteProperty', 'ownKeys', 'getOwnPropertyDescriptor', 'defineProperty', 'getPrototypeOf', 'apply', 'construct'].map((trap) => [trap, (...a) => {
		tick();
		if (lines++ < 400) print('trap ' + n + ' ' + trap + ' ' + (typeof a[1] === 'symbol' ? a[1].toString() : typeof a[1] === 'string' ? a[1] : ''));
		return Reflect[trap](...a);
	}])));
	proxies.add(p);
	return p;
};
`;

const names = ['a', 'b', 'c', 'x', 'length', 'then', '0', '1'];

export function program(seed) {
	const random = numbers(seed),
		pick = (list) => list[Math.floor(random() * list.length)],
		chance = (p) => random() < p,
		up_to = (n) => Math.floor(random() * n);
	let fresh = 0,
		left = 0;
	const name = (kind) => `${kind}${fresh++}`;
	/** `s` has the variables in reach, and what may be written here: await, yield, loops to leave, a class around. */
	const inner = (s, more = {}) => ({ ...s, vars: [...s.vars], ...more });
	const a_var = (s) => {
		return s.vars.length ? pick(s.vars).name : 'say';
	};
	const settable = (s) => {
		const all = s.vars.filter((v) => !v.fixed);
		return all.length ? pick(all).name : null;
	};
	const add = (s, n, fixed = false) => {
		s.vars.push({ name: n, fixed });
		return n;
	};
	const list = (n, f) => Array.from({ length: n }, f).join(', ');
	const literal = () =>
		pick([
			'0',
			'1',
			'2',
			'3',
			'-1',
			'1.5',
			'-0',
			'NaN',
			'10',
			"'a'",
			"'b'",
			"''",
			"'xyz'",
			"'1'",
			'true',
			'false',
			'null',
			'undefined',
			'5n',
			'[]',
			'({})',
			'Symbol.iterator',
			'7'
		]);
	const key = (s) =>
		chance(0.75) ? `.${pick(['a', 'b', 'c', 'x', 'length', 'then'])}` : `[${chance(0.6) ? `'${pick(names)}'` : e(s, 1)}]`;

	/** V8 converts the key twice in `o[k] += 1`, against the standard. */
	const plain_key = () => `.${pick(['a', 'b', 'c', 'x', 'length', 'then'])}`;

	function pattern(s, deep = 2, params = false) {
		const other = () => (chance(0.3) ? ` = ${e(s, 1)}` : ''),
			one = () => (deep > 0 && chance(0.25) ? pattern(s, deep - 1, params) : add(s, name('w')));
		if (chance(0.5))
			return `[${list(1 + up_to(3), () => (chance(0.12) ? '' : `${one()}${other()}`))}${chance(0.3) ? `, ...${add(s, name('w'))}` : ''}]`;
		return `{ ${list(1 + up_to(3), () => (chance(0.2) ? `[${chance(0.5) ? `'${pick(names)}'` : `(say('key'), '${pick(names)}')`}]: ${one()}${other()}` : `${pick(names)}: ${one()}${other()}`))}${chance(0.25) ? `, ...${add(s, name('w'))}` : ''} }`;
	}
	const parameters = (s) =>
		list(up_to(4), () =>
			chance(0.25)
				? pattern(s, 1, true) + (chance(0.5) ? ' = {}' : '')
				: add(s, name('p')) + (chance(0.25) ? ` = ${e(s, 1)}` : '')
		);

	function body(s, size = 1 + up_to(4)) {
		const own = inner(s, { deep: s.deep + 1 });
		if (own.deep > 5) return '';
		let out = '';
		for (let i = 0; i < size && left > 0; i++) out += statement(own);
		return out;
	}
	/** The kinds of function: '', 'async', '*' and 'async *'. */
	function rest_of_function(s, kind, more = {}) {
		// Neither await nor yield may stand in parameters.
		const own = inner(s, { wait: false, step: false, loops: [], inside: true, ...more }),
			p = parameters(own),
			here = inner(own, { wait: kind.includes('async'), step: kind.includes('*') });
		return `(${p}) { tick(); ${body(here)}${chance(0.8) ? `return ${e(here, 2)};` : ''} }`;
	}
	function a_function(s) {
		const kind = pick(['', '', 'async', '*', 'async *']);
		if (!kind.includes('*') && chance(0.5)) {
			const own = inner(s, { wait: false, step: false, loops: [], inside: true }),
				p = parameters(own);
			own.wait = kind === 'async';
			return `(${kind} (${p}) => ${chance(0.4) ? `(tick(), ${e(own, 2)})` : `{ tick(); ${body(own)}return ${e(own, 2)}; }`})`;
		}
		return `(${kind.replace('*', '')} function${kind.includes('*') ? '*' : ''} ${rest_of_function(s, kind, { target: true, home: false })})`;
	}
	function an_object(s) {
		const part = () => {
			const k = chance(0.8) ? pick(names) : `[(say('name'), ${chance(0.7) ? `'${pick(names)}'` : e(s, 1)})]`,
				method = inner(s, { home: true });
			switch (up_to(9)) {
				case 0:
					return `get ${k}() { say('get'); ${body(inner(method, { wait: false, step: false, loops: [], inside: true }), up_to(3))}return ${e(inner(method, { wait: false, step: false, loops: [] }), 1)}; }`;
				case 1: {
					const own = inner(method, { wait: false, step: false, loops: [], inside: true });
					return `set ${k}(${add(own, name('p'))}) { say('set'); ${body(own, up_to(3))}}`;
				}
				case 2: {
					const kind = pick(['', 'async ', '*', 'async *']);
					return `${kind}${k}${rest_of_function(method, kind)}`;
				}
				case 3:
					return `...${e(s, 1)}`;
				case 4:
					return `[Symbol.iterator]: ${a_function(s)}`;
				case 5:
					return `[Symbol.toPrimitive](h) { say('primitive', h); return ${literal()}; }`;
				case 6:
					return `valueOf() { say('valueOf'); return ${e(inner(method, { wait: false, step: false, loops: [] }), 1)}; }`;
				default:
					return `${k}: ${e(s, 2)}`;
			}
		};
		return `({ ${list(1 + up_to(4), part)} })`;
	}
	function a_class(s) {
		const parent = chance(0.45)
			? `(class { constructor(...r) { say('parent', r.length, new.target === undefined); this.b = r[0]; } get x() { say('x of parent'); return this.b; } static c = 1; m(...r) { say('m of parent', r.length); return this; } })`
			: null;
		const quiet = { wait: false, step: false, loops: [], inside: true, own: true, home: true },
			m = inner(s, quiet),
			parts = [];
		parts.push(`#p = ${e(m, 1)};`);
		if (chance(0.7)) {
			const own = inner(m);
			const p = parameters(own);
			parts.push(
				`constructor(${p}) { ${parent ? `${chance(0.3) ? "say('before'); " : ''}super(${list(up_to(3), () => literal())}); ` : ''}tick(); ${body(own, up_to(4))}}`
			);
		}
		for (let i = up_to(5); i > 0; i--)
			switch (up_to(6)) {
				case 0:
					parts.push(`${chance(0.3) ? 'static ' : ''}${pick(['a', 'b', 'c'])} = ${e(inner(m, { own: false }), 2)};`);
					break;
				case 1:
					parts.push(`get ${pick(['a', 'c', 'then'])}() { say('get'); return ${e(m, 1)}; }`);
					break;
				case 2:
					parts.push(`static { say('static'); ${body(inner(m, { own: false, inside: false }), 1 + up_to(2))}}`);
					break;
				default: {
					const kind = pick(['', '', 'async ', '*', 'async *']);
					parts.push(
						`${kind}${pick(['m', 'n', '[Symbol.iterator]'])}${rest_of_function(inner(s, { own: true, home: true }), kind, { own: true, home: true })}`
					);
				}
			}
		return `(class ${parent ? `extends ${parent} ` : ''}{ ${parts.join(' ')} })`;
	}
	function callback(s) {
		const own = inner(s, { wait: false, step: false, loops: [] }),
			p = [add(own, name('p')), add(own, name('p'))].slice(0, 1 + up_to(2)).join(', ');
		return `((${p}) => (say('called'), ${e(own, 2)}))`;
	}
	function e(s, deep) {
		if (--left < 0 || deep <= 0) return chance(0.6) && s.vars.length ? a_var(s) : literal();
		const x = (n = deep - 1) => e(s, n);
		switch (up_to(34)) {
			case 0:
			case 1:
				return `((${x()}) ${pick(['+', '+', '-', '*', '===', '==', '<', '>=', '!==', '&', '|', '%', '**', '>>>'])} (${x()}))`;
			case 2:
				return `(${x()} ${pick(['&&', '||', '??'])} ${x()})`;
			case 3:
				return `(${x()} ? ${x()} : ${x()})`;
			case 4:
			case 5:
				return `${a_var(s)}${pick(['', '?'])}${key(s)}`.replace(/\?\[/, '?.[').replace(/\?\.(?!\[)/, '?.');
			case 6: {
				const v = settable(s);
				return v ? `(${v} ${pick(['=', '=', '+=', '??=', '||=', '&&='])} ${x()})` : x();
			}
			case 7:
			case 8: {
				const how = pick(['=', '=', '+=', '??=', '&&=']);
				return `(${a_var(s)}${how === '=' ? key(s) : plain_key()} ${how} ${x()})`;
			}
			case 9:
				return `(${a_var(s)}${plain_key()}${pick(['++', '--'])})`;
			case 10:
			case 11:
				return `${a_var(s)}(${list(up_to(4), () => (chance(0.2) ? `...${x()}` : x()))})`;
			case 12:
				return `${a_var(s)}${key(s)}(${list(up_to(3), () => x())})`;
			case 13:
				return `new ${a_var(s)}(${list(up_to(3), () => x())})`;
			case 14:
				return `[${list(up_to(5), () => (chance(0.2) ? `...${x()}` : chance(0.08) ? '' : x()))}]`;
			case 15:
			case 16:
				return an_object(s);
			case 17:
			case 18:
				return a_function(s);
			case 19:
				return a_class(s);
			case 20:
				return `\`${pick(['', 't'])}\${${x()}}${pick(['', 'u'])}\${${x()}}\``;
			case 21:
				return `(${pick(['typeof', '!', '-', '+', '~', 'void'])} ${x()})`;
			case 22:
				return `(${chance(0.5) ? `'${pick(names)}' in ${x()}` : `${x()} instanceof ${a_var(s)}`})`;
			case 23:
				return `(delete ${a_var(s)}${key(s)})`;
			case 24:
			case 25:
				return s.wait ? `(await ${x()})` : `Promise.${pick(['resolve', 'all', 'race', 'allSettled', 'any', 'reject'])}(${x()})`;
			case 26:
				return s.step ? `(yield${chance(0.3) ? '*' : ''} ${x()})` : `watched(${x()}, ${fresh++})`;
			case 27:
				return `watched(${pick([() => x(), () => an_object(s), () => a_function(s), () => '[1, 2, 3]'])()}, ${fresh++})`;
			case 28:
				return `(${x()})${pick(['', '?'])}.${pick(['map', 'filter', 'forEach', 'some', 'every', 'find', 'flatMap', 'reduce', 'findLast'])}(${callback(s)})`;
			case 29:
				return `${pick(['Object.keys', 'Object.entries', 'Object.assign', 'Reflect.ownKeys', 'Array.from', 'Object.freeze', 'JSON.stringify', 'String', 'Number', 'Object.fromEntries', 'Array.isArray', 'Object.getPrototypeOf', 'structured'])}(${x()}${chance(0.3) ? `, ${x()}` : ''})`.replace(
					'structured',
					'Object.values'
				);
			case 30:
				return `new ${pick(['Map', 'Set', 'Array', 'Promise', 'WeakMap'])}(${pick([() => x(), () => `[[1, ${x()}], [${x()}, 2]]`, () => `(f, g) => { say('executor'); ${pick(['f', 'g'])}(${e(inner(s, { wait: false, step: false }), 1)}); }`])()})`;
			case 31:
				return s.own && chance(0.7)
					? `(this.#p${chance(0.4) ? ` = ${x()}` : ''})`
					: s.home
						? pick(['this', 'super.x', `(super.a = ${x()})`])
						: s.target
							? pick(['this', 'new.target', 'arguments.length', 'arguments[0]'])
							: x();
			case 32:
				return `(${x()}).${pick(['then', 'catch', 'finally'])}(${callback(s)})`;
			default:
				return `(say(${list(1 + up_to(2), () => x())}), ${x()})`;
		}
	}
	function block(s, more) {
		return `{ tick(); ${body(inner(s, more), 1 + up_to(3))}}`;
	}
	function statement(s) {
		if (--left < 0) return `say(${s.vars.length ? a_var(s) : 0}); `;
		const loop = (f) => {
			const label = name('l'),
				own = inner(s, { loops: [...s.loops, label] });
			return `${label}: ${f(own)} `;
		};
		switch (up_to(24)) {
			case 0:
			case 1:
			case 2: {
				const value = e(s, 3),
					n = name('w'),
					fixed = chance(0.3);
				add(s, n, fixed);
				return `${fixed ? 'const' : 'let'} ${n} = ${value}; `;
			}
			case 3: {
				const value = e(s, 2);
				return `let ${pattern(s)} = ${value}; `;
			}
			case 4:
			case 5:
			case 6:
				return `say(${list(1 + up_to(2), () => e(s, 2))}); `;
			case 7:
				return `if (${e(s, 2)}) ${block(s)}${chance(0.5) ? ` else ${block(s)}` : ''} `;
			case 8:
				return loop((o) => {
					const i = add(o, name('i'), true);
					return `for (let ${i} = 0; ${i} < ${1 + up_to(4)}; ${i}++) ${block(o)}`;
				});
			case 9:
			case 10:
				return loop((o) => {
					const value = e(s, 2),
						v = chance(0.3) ? pattern(o, 1) : add(o, name('w'));
					return `for (${pick(['let', 'const'])} ${v} of ${value}) ${block(o)}`.replace('for (const', 'for (let');
				});
			case 11:
				return loop((o) => {
					const value = e(s, 2);
					return `for (let ${add(o, name('w'))} in ${value}) ${block(o)}`;
				});
			case 12:
				if (!s.wait) return `${e(s, 3)}; `.replace(/^([{[(`]|function|class|async|let)/, ';$1');
				return loop((o) => {
					const value = e(s, 2);
					return `for await (let ${add(o, name('w'))} of ${value}) ${block(o)}`;
				});
			case 13:
			case 14:
			case 15: {
				const own = inner(s),
					caught = add(own, name('e'));
				return `try ${block(s)}${chance(0.75) ? ` catch (${caught}) { say('caught', ${caught}); ${body(own, up_to(3))}}${chance(0.4) ? ` finally ${block(s)}` : ''}` : ` finally ${block(s)}`} `;
			}
			case 16:
				return `throw ${chance(0.5) ? 'new Error(1)' : e(s, 1)}; `;
			case 17:
				return s.inside ? `return ${e(s, 2)}; ` : `say('here'); `;
			case 18:
				return s.loops.length ? `if (${e(s, 1)}) ${pick(['break', 'continue'])} ${pick(s.loops)}; ` : `say('there'); `;
			case 19:
				return `switch (${e(s, 1)}) { ${Array.from({ length: 1 + up_to(3) }, () => `case ${e(s, 1)}: { ${body(s, 1 + up_to(2))}} ${chance(0.5) ? 'break; ' : ''}`).join('')}${chance(0.4) ? `default: ${block(s)} ` : ''}} `;
			case 20: {
				const n = name('f'),
					kind = pick(['', 'async ', '*', 'async *']),
					own = inner(s);
				add(own, n, true);
				const text = `${kind.replace('*', '')}function${kind.includes('*') ? '*' : ''} ${n}${rest_of_function(own, kind, { target: true, home: false })} `;
				add(s, n, true);
				return text;
			}
			case 21: {
				const v = s.vars.length ? a_var(s) : null;
				return v ? `[${v}${key(s)}, ${settable(s) ?? `${v}.b`}] = ${e(s, 2)}; `.replace(/^\[/, ';[') : '';
			}
			case 22: {
				const own = inner(s);
				return `queueMicrotask_(() => { say('later'); ${body(inner(own, { wait: false, step: false, loops: [], inside: true }), 1 + up_to(2))}}); `.replace(
					'queueMicrotask_(',
					'Promise.resolve().then('
				);
			}
			default:
				return `;(${e(s, 3)}); `;
		}
	}
	const s = { vars: [], wait: true, step: false, loops: [], inside: true, home: false, own: false, target: false, deep: 0 };
	let text = '';
	const starts = [
		() => an_object(s),
		() => a_function(s),
		() => a_class(s),
		() => `watched(${an_object(s)}, ${fresh++})`,
		() => '[3, 1, 2]',
		() => `watched([4, 5], ${fresh++})`
	];
	for (let i = 2 + up_to(3); i > 0; i--) {
		left = 25;
		const value = pick(starts)(),
			n = name('w');
		text += `let ${n} = ${value};\n`;
		add(s, n);
	}
	const count = 3 + up_to(5);
	const parts = [];
	// Each part gets its own function, so that one that throws does not end the rest.
	for (let i = 0; i < count; i++) {
		left = 45;
		parts.push(
			`await (async () => {\n\t${body(inner(s), 1 + up_to(4))}\n})().then((v) => say('part ${i}', v), (x) => say('part ${i} threw', x));`
		);
	}
	return `${prelude}(async () => {\n${text}${parts.join('\n')}\nsay('end', ${s.vars.map((v) => v.name).join(', ')});\n})().catch((x) => say('all threw', x));\n`;
}
