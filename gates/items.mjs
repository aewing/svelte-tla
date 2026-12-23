// The 25 items of section 13 of the design, and the gate that decides when each is done.
// An item without a gate never passes. Writing the missing ones is part of item 1.
import { canaries, judge, list } from './test262/list.mjs';
import { engines } from './engines.mjs';
import { suite } from '../toolchain/get.mjs';

const test262 = (...folders) => async ({ engine, part, parts, known }) => {
	const dir = suite('test262');
	const { runs: all, left_out } = list(dir, folders), runs = all.filter((_, i) => i % parts === part);
	const results = await engines[engine](dir, [...canaries, ...runs]);
	const { bad, count } = judge(runs, results);
	const listed = new Set(known), seen = new Set(bad.map(([id]) => id)), ids = new Set(runs.map((r) => r.id));
	const problems = bad.filter(([id]) => !listed.has(id));
	for (const id of listed) if (ids.has(id) && !seen.has(id)) problems.push([id, 'listed as a known difference, but it passes']);
	const names = [...left_out].sort().map(([f, n]) => `${f} (${n})`).join(', ');
	return { problems, summary: `${runs.length} runs, ${count.pass} passed, ${count.refused} refused as allowed, ${bad.length} not`, note: `left out, not in the standard yet: ${names}` };
};

export const items = [
	{ id: 1, title: 'Repository and gates' },
	{ id: 2, title: 'Calibration set' },
	{ id: 3, title: 'Front end' },
	{ id: 4, title: 'Engine core', gate: test262('language') },
	{ id: 5, title: 'Built-ins', gate: test262('built-ins', 'annexB') },
	{ id: 6, title: 'Snapshots and normalised states' },
	{ id: 7, title: 'DOM tree and HTML parsing' },
	{ id: 8, title: 'Events, forms, focus, media, observers, accessible names' },
	{ id: 9, title: 'Time' },
	{ id: 10, title: 'Svelte conformance' },
	{ id: 11, title: 'Spec language' },
	{ id: 12, title: 'Explorer' },
	{ id: 13, title: 'Environment' },
	{ id: 14, title: 'Built-in properties and spec checks' },
	{ id: 15, title: 'Refinement and independence' },
	{ id: 16, title: 'TLA+ modules' },
	{ id: 17, title: 'Temporal logic' },
	{ id: 18, title: 'Symbolic execution' },
	{ id: 19, title: 'Bit-level solver' },
	{ id: 20, title: 'Invariants and lists' },
	{ id: 21, title: 'Certificates' },
	{ id: 22, title: 'Replay and certify' },
	{ id: 23, title: 'Command line, reports, trace viewer' },
	{ id: 24, title: 'Fault planting' },
	{ id: 25, title: 'Documentation, packaging, performance' }
];
