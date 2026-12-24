// Runs the examples as somebody at a command line does: node gates/check/run.mjs [NAME...]
// Each has to end in the verdict below, after exactly these steps. Every violation is played again in Chrome, so CHROME has to
// name one. The search goes to the nearest states first, so the steps are the fewest that there are.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { replay } from '../../cli/replay.mjs';

const examples = join(import.meta.dirname, '../../examples');
const pay = 'click <button> pay',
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
		{ spec: 'small/Counter.spec.js', states: 400, verdict: 'incomplete', why: 'there are more than 400 states', steps: [] },
		{ spec: 'small/Temporal.spec.js', verdict: 'refused', why: 'refused: spec: temporal', steps: [] },
		{ spec: 'small/Fetches.spec.js', states: 400, verdict: 'refused', why: 'refused: network', steps: ['click <button> load'] }
	];
const codes = { violated: 1, refused: 2, incomplete: 3, fault: 4 };
const say = (s) =>
	s.do === 'click'
		? `click ${s.on}`
		: s.do === 'timer'
			? `timer ${s.wait}`
			: s.do === 'answer'
				? `${s.to} ${s.open ? `${s.open} ` : ''}${s.how} ${s.value}`
				: '';

if (!process.env.CHROME) throw new Error('CHROME does not name a browser');
const names = process.argv.slice(2);
let failed = 0;
const check = (name, problems) => {
	if (problems.length) failed++;
	console.log(`${problems.length ? 'WRONG' : 'right'}  ${name}${problems.map((p) => `\n       ${p}`).join('')}`);
};
for (const want of wanted) {
	if (names.length && !names.some((n) => want.spec.includes(n))) continue;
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
		{ encoding: 'utf8' }
	);
	let got;
	try {
		got = JSON.parse(stdout);
	} catch {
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
	check(`${want.spec}: ${got.verdict}, ${got.states} states`, problems);
}
process.exit(failed ? 1 : 0);
