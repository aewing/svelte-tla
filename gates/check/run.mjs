// Runs the examples as somebody at a command line does: node gates/check/run.mjs [NAME...]
// Each has to end in the verdict below, after exactly these steps. Every violation is played again in Chrome, so CHROME has to
// name one. The search goes to the nearest states first, so the steps are the fewest that there are.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { replay } from '../../cli/replay.mjs';

const examples = join(import.meta.dirname, '../../examples');
const pay = 'click <button> pay',
	closed = 'every state was seen, but not every kind of step is explored yet',
	wanted = [
		{
			spec: 'checkout/Checkout.spec.ts',
			verdict: 'violated',
			why: 'neverChargedTwice',
			steps: [pay, 'submit error answer lost', pay, 'submit ok true']
		},
		{
			spec: 'small/Search.spec.js',
			verdict: 'violated',
			why: 'showsWhatWasAsked',
			steps: ['click <button> b', 'find 1 ok found', 'find ok found']
		},
		{
			spec: 'small/Throws.spec.js',
			verdict: 'violated',
			why: "TypeError: Cannot set properties of null (setting 'name')",
			steps: ['click <button> sign out', 'click <button> rename']
		},
		{
			spec: 'small/Late.spec.js',
			verdict: 'violated',
			why: 'goneOnlyAfterSaving',
			steps: ['timer 0', 'click <button> send', 'timer 0', 'timer 2000']
		},
		{ spec: 'small/Counter.spec.js', verdict: 'incomplete', why: closed, steps: [] },
		{ spec: 'small/Temporal.spec.js', verdict: 'refused', why: 'refused: spec: temporal', steps: [] },
		{ spec: 'small/Fetches.spec.js', states: 400, verdict: 'refused', why: 'refused: network', steps: ['click <button> load'] },
		// What a person leaves behind is no part of a state until somebody looks (DESIGN 6). With WITHOUT=seen the engine does not
		// notice that somebody does, and then it must miss what is wrong.
		{
			spec: 'left/Focused.spec.js',
			verdict: 'violated',
			why: 'neverFocused',
			steps: ['click <button> a', 'press', 'next ok now'],
			missed: ['seen']
		},
		{
			spec: 'left/Selected.spec.js',
			verdict: 'violated',
			why: 'neverSelected',
			steps: ['click <body> text', 'press', 'next ok now'],
			missed: ['seen']
		},
		{
			spec: 'left/Hovered.spec.js',
			verdict: 'violated',
			why: 'neverHovered',
			steps: ['click <button> a', 'next ok now'],
			missed: ['seen']
		},
		{
			spec: 'left/Held.spec.js',
			verdict: 'violated',
			why: 'neverHeld',
			steps: ['next ok now', 'click <body> a', 'press', 'next ok now'],
			missed: ['seen']
		},
		// Numbers that only grow (DESIGN 7.2). Every step is done a second time with gaps that are said not to matter made larger,
		// and has to lead to the same state. That has to notice each rule that is left out.
		{ spec: 'counts/Gap.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['gaps', 'offsets'] },
		{ spec: 'counts/Offset.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['groups', 'restarts'] },
		{ spec: 'counts/Literal.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['zero'] },
		{ spec: 'counts/Shown.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['exact'] },
		{ spec: 'counts/Late.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['gaps'] },
		{ spec: 'counts/Middle.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: [] }
	];
const codes = { violated: 1, refused: 2, incomplete: 3, fault: 4 };
const say = (s) =>
	s.do === 'click'
		? `click ${s.on}`
		: s.do === 'timer'
			? `timer ${s.wait}`
			: s.do === 'answer'
				? `${s.to} ${s.open ? `${s.open} ` : ''}${s.how} ${s.value}`
				: s.do === 'press'
					? 'press'
					: '';

if (!process.env.CHROME) throw new Error('CHROME does not name a browser');
const names = process.argv.slice(2);
let failed = 0;
const check = (name, problems) => {
	if (problems.length) failed++;
	console.log(`${problems.length ? 'WRONG' : 'right'}  ${name}${problems.map((p) => `\n       ${p}`).join('')}`);
};
function run(want, more) {
	const { stdout, stderr, status } = spawnSync(
		process.execPath,
		[
			join(import.meta.dirname, '../../cli/svelte-tla.mjs'),
			'check',
			join(examples, want.spec),
			'--json',
			'--states',
			want.states ?? 20000
		],
		{ encoding: 'utf8', env: { ...process.env, WITHOUT: '', ...more } }
	);
	try {
		return { got: JSON.parse(stdout), status, stderr };
	} catch {
		return { status, stderr: stderr || stdout };
	}
}
for (const want of wanted) {
	if (names.length && !names.some((n) => want.spec.includes(n))) continue;
	const doubt = want.noticed !== undefined,
		{ got, status, stderr } = run(want, { DOUBT: doubt ? '1' : '' });
	if (!got) {
		check(want.spec, [stderr]);
		continue;
	}
	const steps = got.steps.map(say).filter(Boolean),
		problems = [];
	const compare = (what, a, b) => {
		if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${what}: ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
	};
	compare('verdict', got.verdict, want.verdict);
	compare('exit code', status, codes[want.verdict]);
	compare('reason', got.why, [want.why]);
	compare('steps', steps, want.steps);
	if (want.verdict === 'violated') {
		compare('in Chrome', got.replay?.same, true);
		// Chrome only counts as a witness if it says no when a step is missing.
		const spec = join(examples, want.spec),
			less = await replay({ root: dirname(spec), spec }, { ...got, steps: got.steps.slice(0, -1) }, process.env.CHROME);
		compare('in Chrome without the last step', less.same, false);
	}
	for (const rule of want.missed ?? []) compare(`without ${rule}`, run(want, { WITHOUT: rule }).got?.why, [closed]);
	for (const rule of want.noticed ?? [])
		compare(`without ${rule}`, / leads to two states$/.test(run(want, { DOUBT: '1', WITHOUT: rule }).got?.why[0]), true);
	check(`${want.spec}: ${got.verdict}, ${got.states} states`, problems);
}
process.exit(failed ? 1 : 0);
