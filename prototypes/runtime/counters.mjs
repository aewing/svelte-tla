// Which facts about ever-growing counters must a normal form keep, so that two states with the same
// normal form can never be told apart? Each question is settled by exhausting a small world.
//
// A value is a counter plus an offset. A state is three slots, each holding [counter, offset].
// Adding a whole literal only changes the offset. When a state is stored, a value held as the largest
// counter plus something, or the smallest minus something, becomes a counter itself.
// If literals are compared, zero is a counter that is always present, and a literal is zero plus an
// offset. The normal form keeps, between neighbouring live counters, the gap exactly up to `cap`, and
// "cap or more" beyond.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Turns offsets beyond either end into counters. `loose` also converts offsets that point inwards. */
const settle = (slots, { zero = true, loose = false }) => {
	const all = [...(zero ? [0] : []), ...slots.map(([c]) => c)],
		hi = Math.max(...all),
		lo = Math.min(...all);
	return slots.map(([c, o]) => ((c === hi && (o > 0 || loose)) || (c === lo && (o < 0 || loose)) ? [c + o, 0] : [c, o]));
};

/** Normal form. `flat` forgets that a stored offset belongs to a counter, as a naive scheme would. */
const normal = (slots, { cap, zero = true, flat = false }) => {
	const s = flat ? slots.map(([c, o]) => [c + o, 0]) : slots;
	const live = [...new Set([...(zero ? [0] : []), ...s.map(([c]) => c)])].sort((a, b) => a - b);
	const at = new Map([[live[0], 0]]);
	for (let i = 1; i < live.length; i++) at.set(live[i], at.get(live[i - 1]) + Math.min(cap, live[i] - live[i - 1]));
	const origin = zero ? at.get(0) : 0;
	return JSON.stringify(s.map(([c, o]) => [at.get(c) - origin, o]));
};

/**
 * Checks every pair of states with equal normal forms: all comparisons, and all operations.
 * counters: range of counter values; offsets: offsets a slot may hold; literals: compared constants;
 * extra: offsets added on the fly to either side of a comparison.
 */
function check({ counters, offsets, literals = [], extra = [0], cap, zero, flat, loose, steps = [-1, 1] }) {
	const first = new Map();
	const nf = (s) => normal(s, { cap, zero, flat });
	const value = ([c, o]) => c + o;
	const with_ = (s, i, v) =>
		settle(
			s.map((x, j) => (i === j ? v : x)),
			{ zero, loose }
		);
	const next = (s, i) => {
		const out = [];
		for (const j of [0, 1, 2]) {
			out.push(with_(s, i, s[j])); // copy
			for (const d of steps) out.push(with_(s, i, [s[j][0], s[j][1] + d])); // store a value plus a literal
			out.push(with_(s, i, value(s[i]) >= value(s[j]) ? s[i] : s[j])); // Math.max
		}
		if (zero !== false) out.push(with_(s, i, [0, 0])); // store a literal
		return out;
	};
	const slot = counters.flatMap((c) => offsets.map((o) => [c, o]));
	let states = 0;
	for (const a of slot)
		for (const b of slot)
			for (const c of slot) {
				const s = settle([a, b, c], { zero, loose }),
					key = nf(s);
				states++;
				const t = first.get(key);
				if (!t) {
					first.set(key, s);
					continue;
				}
				for (const i of [0, 1, 2]) {
					for (const j of [0, 1, 2])
						for (const x of extra)
							for (const y of extra) {
								const p = Math.sign(value(s[i]) + x - value(s[j]) - y),
									q = Math.sign(value(t[i]) + x - value(t[j]) - y);
								if (p !== q)
									return `tells ${JSON.stringify(t)} from ${JSON.stringify(s)} by comparing slot ${i}+${x} with slot ${j}+${y}`;
							}
					for (const k of literals)
						for (const x of extra)
							if (Math.sign(value(s[i]) + x - k) !== Math.sign(value(t[i]) + x - k))
								return `tells ${JSON.stringify(t)} from ${JSON.stringify(s)} by comparing slot ${i}+${x} with ${k}`;
					const u = next(s, i),
						v = next(t, i);
					for (let n = 0; n < u.length; n++)
						if (nf(u[n]) !== nf(v[n]))
							return `tells ${JSON.stringify(t)} from ${JSON.stringify(s)} by operation ${n} on slot ${i}`;
				}
			}
	return `sound (${states} states, ${first.size} normal forms)`;
}

let failed = 0;
const expect = (name, want, options) => {
	const got = check(options),
		ok = got.startsWith('sound') === want;
	if (!ok) failed++;
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}\n       ${got}`);
};
const base = { counters: range(-4, 7), offsets: [0], zero: false, steps: [] };
// Largest difference between two offsets that can meet, plus one, is the cap.
expect('direct comparisons need order only', true, { ...base, cap: 1 });
expect('an offset on one side needs gaps up to 2', true, { ...base, extra: [0, 1], cap: 2 });
expect('  and a cap of 1 is not enough', false, { ...base, extra: [0, 1], cap: 1 });
expect('offsets on both sides need one past their difference', true, { ...base, extra: [-1, 0, 1], cap: 3 });
expect('  and one past the larger offset is not enough', false, { ...base, extra: [-1, 0, 1], cap: 2 });
const stored = { counters: range(-5, 7), offsets: [-1, 0, 1], cap: 3 };
expect('counting up, counting down and stored offsets are safe', true, { ...stored, zero: false });
expect('  also when zero takes part', true, stored);
expect('  and not when a stored offset becomes a counter of its own', false, { ...stored, flat: true });
expect('  and not when the largest minus something becomes a counter', false, { ...stored, loose: true });
const literal = { counters: range(-7, 9), offsets: [0], steps: [] };
expect('literals up to 3 need gaps up to 4', true, { ...literal, literals: [0, 1, 3], cap: 4 });
expect('  and forgetting zero is not enough', false, { ...literal, literals: [0, 1, 3], cap: 4, zero: false });
expect('  and a cap of 3 is not enough', false, { ...literal, literals: [0, 1, 3], cap: 3 });
expect('a literal compared after subtracting 2 needs gaps up to 6', true, { ...literal, literals: [3], extra: [0, -2], cap: 6 });
expect('  and one past the literal is not enough', false, { ...literal, literals: [3], extra: [0, -2], cap: 4 });

// Literals that are not whole do not add exactly, so the same steps can end differently.
const drift = (x) => x + 0.1 + 0.2 === x + 0.3;
const apart = drift(4) !== drift(8);
if (!apart) failed++;
console.log(`${apart ? 'ok  ' : 'FAIL'} adding fractions tells 4 from 8, however large the cap`);

// A fact learned late: only after arming does the program ask whether n is 5.
const late = (restart) => {
	for (let cap = 1, runs = 1; ; runs++) {
		let learned = cap,
			bug = false;
		const seen = new Set(['0,false']),
			queue = [[0, false]];
		for (const [n, armed] of queue) {
			if (armed) {
				learned = Math.max(learned, 6);
				bug ||= n === 5;
			}
			for (const t of [
				[Math.min(cap, n + 1), armed],
				[n, true]
			])
				if (!seen.has(String(t))) {
					seen.add(String(t));
					queue.push(t);
				}
		}
		if (learned === cap || !restart) return { bug, runs };
		cap = learned;
	}
};
const kept = late(false),
	again = late(true);
const ok = !kept.bug && again.bug && again.runs === 2;
if (!ok) failed++;
console.log(`${ok ? 'ok  ' : 'FAIL'} a constant learned late hides a real bug unless the run restarts`);
console.log(failed ? `${failed} FAILED` : 'all as expected');
process.exitCode = failed ? 1 : 0;
