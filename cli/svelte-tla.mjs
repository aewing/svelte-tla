#!/usr/bin/env node
// svelte-tla check FILE [--states N] [--film FOLDER] [--json]
// Searches every order of events for one that breaks what a spec declares. DESIGN.md section 2 has the verdicts and exit codes.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { replay } from './replay.mjs';

const usage = 'usage: svelte-tla check FILE.spec.ts [--states N] [--film FOLDER] [--json]';
const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { states: { type: 'string', default: '20000' }, film: { type: 'string' }, json: { type: 'boolean', default: false } }
});
const codes = { violated: 1, refused: 2, incomplete: 3, fault: 4 };
if (positionals.length !== 2 || positionals[0] !== 'check' || !/^\d+$/.test(values.states) || !existsSync(positionals[1])) {
	console.error(positionals[1] && !existsSync(positionals[1]) ? `there is no file ${positionals[1]}` : usage);
	process.exit(codes.fault);
}

const spec = resolve(positionals[1]),
	root = dirname(spec),
	binary = process.env.SVELTE_TLA_ENGINE ?? join(import.meta.dirname, '../engine/engine');
/** The same time zone and language everywhere, so that a search gives the same result on every machine. */
const place = { TZ: 'America/Los_Angeles', LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' };
function search(skip) {
	const job = { root, spec, states: +values.states, doubt: process.env.DOUBT === '1', without: process.env.WITHOUT ?? '', skip };
	const { stdout, stderr, status, signal } = spawnSync(binary, ['check', JSON.stringify(job)], {
		encoding: 'utf8',
		maxBuffer: 1 << 28,
		env: { ...process.env, ...place }
	});
	let verdict;
	try {
		verdict = JSON.parse(stdout);
	} catch {
		console.error(`the engine stopped with ${status ?? signal}: ${(stdout + stderr).trim().split('\n').at(-1)}`);
		process.exit(codes.fault);
	}
	// With each step comes what decided then where something is on the page. That is only for the replay.
	const read = (s, i) => Object.defineProperty(JSON.parse(s), 'page', { value: verdict.pages[i] }),
		steps = verdict.steps.map((s, i) => read(s, i)),
		again = verdict.again.map((s, i) => read(s, verdict.steps.length + i));
	delete verdict.pages;
	delete verdict.ways;
	// What comes again and again begins with a whole step.
	if (again.some((s) => s.do !== 'on'))
		while (again[0].do === 'on') {
			steps.push(again[0]);
			again.push(again.shift());
		}
	// A search can stop in the middle of a task and go on from there. For whoever reads it, that is one step.
	const whole = (list) => {
		const all = [];
		for (const s of list)
			if (s.do !== 'on' || all.length === 0) all.push(s);
			else if (s.log) all.at(-1).log = [...(all.at(-1).log ?? []), ...s.log];
		for (const s of all) {
			const chosen = (s.log ?? []).filter((x) => x.do);
			if (chosen.length) s.chosen = chosen;
		}
		return all;
	};
	verdict.steps = whole(steps);
	// What never comes to the end of a task has no whole step to come again.
	verdict.hangs = again.length > 0 && again.every((s) => s.do === 'on');
	verdict.again = verdict.hangs ? [] : whole(again);
	return verdict;
}

/** Which browser to ask. */
const chrome = process.env.CHROME,
	/** What it found no place for, which only the layout knows. The search is done again without that. */
	skip = [],
	never_hit = [];
let verdict, as_chrome;
for (;;) {
	verdict = search(skip);
	// The first step mounts the component, in one of the browsers that differ.
	as_chrome = verdict.steps[0]?.browser !== 'another';
	if (verdict.verdict !== 'violated' || !chrome || !as_chrome) break;
	verdict.replay = await replay({ root, spec }, verdict, chrome, values.film);
	if (verdict.replay.same) break;
	if (verdict.replay.skip === undefined || skip.includes(verdict.replay.skip)) {
		verdict.verdict = 'fault';
		break;
	}
	skip.push(verdict.replay.skip);
	never_hit.push(verdict.replay.on);
}
if (skip.length)
	verdict.assumed.push(
		`nobody clicks where Chrome shows no place for it, or loses it as the mouse is pressed, while the page is as it was then: ${[...new Set(never_hit)].join('; ')}`
	);
if (values.json) console.log(JSON.stringify(verdict, null, '\t'));
else {
	const words = { violated: 'Violated', refused: 'Refused', incomplete: 'Incomplete', fault: 'Tool fault' };
	console.log(`${words[verdict.verdict]}: ${verdict.why.join(', ')}  (${relative(process.cwd(), spec)})\n`);
	const place = (s) => (s.aside ? `${s.on}, next to what is in it` : s.on);
	const key = (name) => name.replace(/ $/, 'Space');
	const answer = (s) =>
		`${s.to} ${s.of > 1 ? `(call ${s.open + 1} of ${s.of} that are open) ` : ''}${s.how === 'ok' ? 'answers' : 'fails'}: ${s.value}`;
	const say = (s) =>
		({
			mount: () => `the component is mounted${s.with.map((w) => `, ${w.prop} is ${w.value}`).join('')}`,
			answer: () => answer(s),
			return: () => `${s.to} gives ${s.value}`,
			throw: () => `it throws: ${s.value}`,
			change: () => `the parent changes ${s.prop} to ${s.value}`,
			unmount: () => `the parent takes the component away${s.outro ? ', with its transitions' : ''}`,
			timer: () => `${s.wait} ms pass and a timer ${s.own ? '' : 'of the browser '}runs`,
			click: () => (s.end === undefined ? `click ${place(s)}` : `press ${s.on}, and let go on ${s.until}`),
			press: () => (s.on ? `press the mouse button on ${place(s)}` : 'press the mouse button'),
			move: () => `the mouse goes to ${place(s)}`,
			release: () => (s.on ? `let go of the mouse button on ${place(s)}` : 'let go of the mouse button'),
			key: () => (s.at === undefined ? `press ${key(s.key)} in ${s.on}` : `go to ${s.on} with Tab and press ${key(s.key)}`),
			'let go': () => `let go of ${key(s.key)}`,
			repeat: () => `${key(s.key)} is still held down and comes again`,
			tab: () => `go to ${s.on} with Tab`,
			choose: () => `choose ${s.value} in ${s.on}${s.at === undefined ? '' : ', which Tab leads to'}`
		})[s.do]();
	const told = (steps) =>
		steps
			.filter((s) => s.do !== 'mount' || s.with.length || s.chosen)
			.map((s) => [say(s), ...(s.chosen ?? []).map((c) => `     in the same task, ${say(c)}`)].join('\n'));
	const lines = told(verdict.steps),
		again = told(verdict.again);
	lines.forEach((line, i) => console.log(`  ${i + 1}. ${line}`));
	if (again.length) console.log('  And then this again and again:');
	again.forEach((line, i) => console.log(`  ${lines.length + i + 1}. ${line}`));
	if (verdict.hangs) console.log('  And then this task never ends, so nothing else can happen on the page.');
	if (verdict.stops) console.log('  And then nothing more happens.');
	if (lines.length) console.log('');
	if (verdict.replay)
		console.log(
			verdict.replay.same
				? `${verdict.replay.version} does the same, step by step${verdict.replay.late ? ', if its frames come late, as on a page that is busy' : ''}.`
				: `The browser disagrees, so this is a mistake in Svelte TLA. It found: ${verdict.replay.seen}.`
		);
	else if (verdict.verdict === 'violated' && !as_chrome)
		console.log('Not replayed: this happens where a browser does as Firefox and Safari do, and not as Chrome does.');
	else if (verdict.verdict === 'violated') console.log('Not replayed: CHROME does not name a browser.');
	console.log(`${verdict.states} states, ${verdict.edges} steps.`);
	console.log(
		'Not explored yet: fingers and pens, pasting and what a browser fills in, places on a slider, scrolling, several keys at once, undo, other buttons and several clicks, a parent that listens to events of the page, animation frames, changes of the window, messages from other pages, and the clock beyond timers.'
	);
	if (verdict.assumed.length) console.log(`Assumed: ${verdict.assumed.join('; ')}.`);
	if (verdict.unheard.length)
		console.log(`The page also listens for ${verdict.unheard.join(', ')}, and no step is made for that.`);
}
process.exit(codes[verdict.verdict]);
