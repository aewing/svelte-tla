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
const { stdout, stderr, status, signal } = spawnSync(
	binary,
	[
		'check',
		JSON.stringify({ root, spec, states: +values.states, doubt: process.env.DOUBT === '1', without: process.env.WITHOUT ?? '' })
	],
	{
		encoding: 'utf8',
		maxBuffer: 1 << 28,
		env: { ...process.env, ...place }
	}
);
let verdict;
try {
	verdict = JSON.parse(stdout);
} catch {
	console.error(`the engine stopped with ${status ?? signal}: ${(stdout + stderr).trim().split('\n').at(-1)}`);
	process.exit(codes.fault);
}
// A search can stop in the middle of a task and go on from there. For whoever reads it, that is one step.
verdict.steps = verdict.steps
	.map((s) => JSON.parse(s))
	.reduce((all, s) => {
		if (s.do !== 'on') return [...all, s];
		const last = all.at(-1);
		for (const key of ['chosen', 'log']) if (s[key]) last[key] = [...(last[key] ?? []), ...s[key]];
		return all;
	}, []);
/** The first step mounts the component, in one of the browsers that differ. */
const as_chrome = verdict.steps[0]?.browser !== 'another';

/** Which browser to ask. */
const chrome = process.env.CHROME;
if (verdict.verdict === 'violated' && chrome && as_chrome) {
	verdict.replay = await replay({ root, spec }, verdict, chrome, values.film);
	if (!verdict.replay.same) verdict.verdict = 'fault';
}
if (values.json) console.log(JSON.stringify(verdict, null, '\t'));
else {
	const words = { violated: 'Violated', refused: 'Refused', incomplete: 'Incomplete', fault: 'Tool fault' };
	console.log(`${words[verdict.verdict]}: ${verdict.why.join(', ')}  (${relative(process.cwd(), spec)})\n`);
	const answer = (s) =>
		`${s.to} ${s.of > 1 ? `(call ${s.open + 1} of ${s.of} that are open) ` : ''}${s.how === 'ok' ? 'answers' : 'fails'}: ${s.value}`;
	const say = (s) =>
		({
			mount: () => `the component is mounted${s.with.map((w) => `, ${w.prop} is ${w.value}`).join('')}`,
			answer: () => answer(s),
			return: () => `${s.to} gives ${s.value}`,
			throw: () => `it throws: ${s.value}`,
			change: () => `the parent changes ${s.prop} to ${s.value}`,
			unmount: () => 'the parent unmounts the component',
			timer: () => `${s.wait} ms pass and a timer ${s.own ? '' : 'of the browser '}runs`,
			click: () => (s.end === undefined ? `click ${s.on}` : `press ${s.on}, and let go on ${s.until}`),
			press: () => (s.on ? `press the mouse button on ${s.on}` : 'press the mouse button'),
			move: () => `the mouse goes to ${s.on}`,
			release: () => 'let go of the mouse button'
		})[s.do]();
	const lines = verdict.steps
		.filter((s) => s.do !== 'mount' || s.with.length || s.chosen)
		.map((s) => [say(s), ...(s.chosen ?? []).map((c) => `     in the same task, ${say(c)}`)].join('\n'));
	lines.forEach((line, i) => console.log(`  ${i + 1}. ${line}`));
	if (lines.length) console.log('');
	if (verdict.replay)
		console.log(
			verdict.replay.same
				? `${verdict.replay.version} does the same, step by step.`
				: `The browser disagrees, so this is a mistake in Svelte TLA. It found: ${verdict.replay.seen}.`
		);
	else if (verdict.verdict === 'violated' && !as_chrome)
		console.log('Not replayed: this happens where a browser does as Firefox and Safari do, and not as Chrome does.');
	else if (verdict.verdict === 'violated') console.log('Not replayed: CHROME does not name a browser.');
	console.log(`${verdict.states} states, ${verdict.edges} steps.`);
	console.log(
		'Not explored yet: typing and keys, other buttons and several clicks, animation frames, changes of the window, and the clock beyond timers.'
	);
	if (verdict.assumed.length) console.log(`Assumed, because the spec says so: ${verdict.assumed.join('; ')}.`);
	if (verdict.unheard.length)
		console.log(`The page also listens for ${verdict.unheard.join(', ')}, and no step brings that about.`);
}
process.exit(codes[verdict.verdict]);
