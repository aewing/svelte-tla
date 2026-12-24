// Runs the examples as somebody at a command line does: node gates/check/run.mjs [NAME...]
// Each has to end in the verdict below, after exactly these steps. Every violation is played again in Chrome, so CHROME has to
// name one. The search goes to the nearest states first, so the steps are the fewest that there are.
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { replay } from '../../cli/replay.mjs';

const examples = join(import.meta.dirname, '../../examples');
const pay = 'click <button> pay',
	closed = 'every state was seen, but not every kind of step is explored yet',
	wanted = [
		{
			spec: 'checkout/Checkout.spec.ts',
			why: 'neverChargedTwice',
			steps: [`${pay} > submit error answer lost`, `${pay} > submit ok true`]
		},
		{ spec: 'small/Search.spec.js', why: 'showsWhatWasAsked', steps: ['click <button> b > find 1 ok found', 'find ok found'] },
		{
			spec: 'small/Throws.spec.js',
			why: "TypeError: Cannot set properties of null (setting 'name')",
			steps: ['click <button> sign out', 'click <button> rename']
		},
		{
			spec: 'small/Late.spec.js',
			why: 'goneOnlyAfterSaving',
			steps: ['timer 0', 'click <button> send', 'timer 0', 'timer 2000']
		},
		{ spec: 'small/Counter.spec.js', verdict: 'incomplete', why: closed, steps: [] },
		{ spec: 'small/Temporal.spec.js', verdict: 'refused', why: 'refused: spec: temporal', steps: [] },
		{ spec: 'small/Fetches.spec.js', states: 400, verdict: 'refused', why: 'refused: network', steps: ['click <button> load'] },
		// What the surroundings can do (DESIGN 6). A spec can say that they never do it, and then the same mistake must be missed.
		{
			spec: 'around/Unmounted.spec.js',
			why: "not caught: TypeError: Cannot read properties of null (reading 'dataset')",
			steps: ['timer 0', 'click <button> more > unmount > load ok a', 'timer 0', 'timer 0'],
			never: ['unmounts']
		},
		{
			spec: 'around/Changed.spec.js',
			why: 'rightName',
			steps: ['click <button> who is it > user is bob > find ok Ann'],
			never: ['changesProps']
		},
		{
			spec: 'around/InTheCall.spec.js',
			why: "TypeError: Cannot set properties of null (setting 'scrollTop')",
			steps: ['click <button> done > unmount'],
			never: ['actsWhileCalled']
		},
		{
			spec: 'around/Thrown.spec.js',
			why: 'busyOnlyWhileOpen',
			steps: ['click <button> save > throw no room'],
			never: ['actsWhileCalled']
		},
		{ spec: 'around/AtOnce.spec.js', why: 'oneOfBoth', steps: ['click <button> send > send ok sent'], never: ['answersAtOnce'] },
		{
			spec: 'around/Blurred.spec.js',
			why: 'insideWhatIsThere',
			steps: ['press <button> remove', 'release'],
			never: ['otherBrowsers'],
			elsewhere: true
		},
		// Clicks that Svelte does not deliver by itself.
		{ spec: 'mouse/OnWindow.spec.js', why: 'neverClicked', steps: ['click <p> text'], never: ['clicks'] },
		{ spec: 'mouse/Before.spec.js', why: 'neverClicked', steps: ['click <p> text'], never: ['clicks'] },
		// What a mouse can do besides whole clicks.
		{ spec: 'mouse/Active.spec.js', why: 'neverFound', steps: ['press <div> a', 'next ok now'], never: ['clicks'] },
		{ spec: 'mouse/Capture.spec.js', why: 'neverFound', steps: ['move <div> a', 'press', 'next ok now'], never: ['clicks'] },
		{
			spec: 'mouse/Dropped.spec.js',
			why: 'neverFound',
			steps: ['press <button> a', 'move <button> b', 'release'],
			never: ['clicks']
		},
		{ spec: 'mouse/Leave.spec.js', why: 'neverFound', steps: ['move <button> a', 'move <div> ab'], never: ['clicks'] },
		{ spec: 'mouse/Shadow.spec.js', why: 'neverFound', steps: ['press <button> b', 'release'], never: ['clicks'] },
		{
			spec: 'mouse/Swap.spec.js',
			why: 'neverFound',
			steps: ['press <button> a', 'next ok now', 'move <button> b', 'release'],
			never: ['clicks']
		},
		{
			spec: 'mouse/Modal.spec.js',
			why: 'neverFound',
			steps: ['press <main> ax', 'next ok now', 'move beside the dialog', 'release'],
			never: ['clicks']
		},
		// What a person leaves behind is no part of a state until somebody looks (DESIGN 6). With WITHOUT=seen the engine does not
		// notice that somebody does, and then it must miss what is wrong.
		{ spec: 'left/Focused.spec.js', why: 'neverFocused', steps: ['press <button> a', 'next ok now'], missed: ['seen'] },
		{ spec: 'left/Selected.spec.js', why: 'neverSelected', steps: ['press <p> text', 'next ok now'], missed: ['seen'] },
		{ spec: 'left/Hovered.spec.js', why: 'neverHovered', steps: ['move <button> a', 'next ok now'], missed: ['seen'] },
		{
			spec: 'left/Held.spec.js',
			why: 'neverHeld',
			steps: ['mount > next ok now', 'press <div> a', 'next ok now'],
			missed: ['seen']
		},
		// Numbers that only grow (DESIGN 7.2). Every step is done a second time with gaps that are said not to matter made larger,
		// and has to lead to the same state. That has to notice each rule that is left out.
		{ spec: 'counts/Gap.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['gaps'] },
		{ spec: 'counts/Offset.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['offsets', 'groups', 'restarts'] },
		{ spec: 'counts/Literal.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['zero'] },
		{ spec: 'counts/Shown.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['exact'] },
		{ spec: 'counts/Late.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: ['gaps'] },
		{ spec: 'counts/Middle.spec.js', verdict: 'incomplete', why: closed, steps: [], noticed: [] },
		{ spec: 'counts/Zero.spec.js', why: 'neverFound', steps: ['mount > next ok up'] }
	];
const codes = { violated: 1, refused: 2, incomplete: 3, fault: 4 };
const say = (s) =>
	({
		mount: () => 'mount',
		unmount: () => 'unmount',
		change: () => `${s.prop} is ${s.value}`,
		answer: () => `${s.to} ${s.open ? `${s.open} ` : ''}${s.how} ${s.value}`,
		return: () => `${s.to} gives ${s.value}`,
		throw: () => `throw ${s.value}`,
		timer: () => `timer ${s.wait}`
	})[s.do]?.() ?? [s.do, s.on].filter(Boolean).join(' ');
const say_all = (s) => [s, ...(s.chosen ?? [])].map(say).join(' > ');

if (!process.env.CHROME) throw new Error('CHROME does not name a browser');
const names = process.argv.slice(2);
let failed = 0;
const check = (name, problems) => {
	if (problems.length) failed++;
	console.log(`${problems.length ? 'WRONG' : 'right'}  ${name}${problems.map((p) => `\n       ${p}`).join('')}`);
};
function run(want, more, spec = join(examples, want.spec)) {
	const { stdout, stderr, status } = spawnSync(
		process.execPath,
		[join(import.meta.dirname, '../../cli/svelte-tla.mjs'), 'check', spec, '--json', '--states', want.states ?? 20000],
		{ encoding: 'utf8', env: { ...process.env, WITHOUT: '', ...more } }
	);
	try {
		return { got: JSON.parse(stdout), status, stderr };
	} catch {
		return { status, stderr: stderr || stdout };
	}
}
/** The same search, where the spec says that something never happens. */
function run_without(want, never) {
	const file = join(examples, want.spec),
		other = file.replace('.spec.', `.${never}.spec.`),
		text = readFileSync(file, 'utf8'),
		changed = text.replace(/(export default spec\(\w+, \{)/, `$1 never: ['${never}'],`);
	if (text === changed || text.includes('never: [')) throw new Error(`${want.spec} says already what never happens`);
	writeFileSync(other, changed);
	try {
		return run(want, {}, other).got;
	} finally {
		rmSync(other);
	}
}
for (const want of wanted) {
	want.verdict ??= 'violated';
	if (names.length && !names.some((n) => want.spec.includes(n))) continue;
	const doubt = want.noticed !== undefined,
		{ got, status, stderr } = run(want, { DOUBT: doubt ? '1' : '' });
	if (!got) {
		check(want.spec, [stderr]);
		continue;
	}
	const steps = got.steps.filter((s) => s.do !== 'mount' || s.chosen).map(say_all),
		problems = [];
	const compare = (what, a, b) => {
		if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${what}: ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
	};
	compare('verdict', got.verdict, want.verdict);
	compare('exit code', status, codes[want.verdict]);
	compare('reason', got.why, [want.why]);
	compare('steps', steps, want.steps);
	if (want.elsewhere) compare('in Chrome', got.replay, undefined);
	else if (want.verdict === 'violated') {
		compare('in Chrome', got.replay?.same, true);
		// Chrome only counts as a witness if it says no when a step is missing. Timers that
		// are due run by themselves there.
		const last = got.steps.findLastIndex((s) => s.do !== 'timer' || s.wait > 0),
			spec = join(examples, want.spec),
			less =
				last > 0 &&
				(await replay({ root: dirname(spec), spec }, { ...got, steps: got.steps.slice(0, last) }, process.env.CHROME));
		if (last > 0) compare('in Chrome without the last step', less.same, false);
	}
	for (const never of want.never ?? []) {
		const other = run_without(want, never);
		compare(`if never ${never}`, other?.why, [closed]);
		compare(`what never ${never} assumes`, other?.assumed.length > got.assumed.length, true);
	}
	for (const rule of want.missed ?? []) compare(`without ${rule}`, run(want, { WITHOUT: rule }).got?.why, [closed]);
	for (const rule of want.noticed ?? [])
		compare(`without ${rule}`, / leads to two states$/.test(run(want, { DOUBT: '1', WITHOUT: rule }).got?.why[0]), true);
	check(`${want.spec}: ${got.verdict}, ${got.states} states`, problems);
}
process.exit(failed ? 1 : 0);
