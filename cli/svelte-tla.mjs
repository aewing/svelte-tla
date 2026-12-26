#!/usr/bin/env node
// svelte-tla check FILE [--states N] [--film FOLDER] [--json]
// Searches every order of events for one that breaks what a spec declares. DESIGN.md section 2 has the verdicts and exit codes.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ComponentCheck } from '../front/component.mjs';
import { is_newer, tested } from '../front/versions.mjs';
import { replay } from './replay.mjs';
import { screens_for, told_screen, whole_screen } from './screens.mjs';

const front = join(import.meta.dirname, '../front/');
const usage = `usage: svelte-tla check FILE.spec.ts [--states N] [--film FOLDER] [--json]

  --states N      stop after N states, 20000 if this is left out
  --film FOLDER   save a picture of the page in Chrome after each step of a bug
  --json          print the result as JSON

The variable CHROME says where Chrome is, if it is not found.
https://aewing.github.io/svelte-tla/`;
const is_file = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() === true;
function is_program(path) {
	try {
		accessSync(path, constants.X_OK);
		return is_file(path);
	} catch {
		return false;
	}
}
const codes = { verified: 0, violated: 1, refused: 2, incomplete: 3, fault: 4, not_run: 5 };
/** Nothing was checked, and the reason is not in the component. */
function not_run(why) {
	console.error(why);
	process.exit(codes.not_run);
}
function options() {
	try {
		return parseArgs({
			allowPositionals: true,
			options: {
				states: { type: 'string', default: '20000' },
				film: { type: 'string' },
				json: { type: 'boolean', default: false },
				help: { type: 'boolean', short: 'h', default: false }
			}
		});
	} catch (e) {
		return not_run(`${e.message.split('. ')[0]}\n\n${usage}`);
	}
}
const { values, positionals } = options();
if (values.help) {
	console.log(usage);
	process.exit();
}
if (positionals.length !== 2 || positionals[0] !== 'check' || !(/^\d+$/.test(values.states) && +values.states > 0))
	not_run(usage);
if (!is_file(positionals[1])) not_run(`there is no file ${positionals[1]}`);
if (!/\.[cm]?[jt]s$/.test(positionals[1]))
	not_run(`${positionals[1]} is no spec. A spec is a file such as Checkout.spec.ts, which imports the component.`);
/** Where the program is that the variable CHROME names. */
function named_chrome(name) {
	const places = name.includes('/') ? [''] : (process.env.PATH ?? '').split(delimiter),
		found = places.map((p) => join(p, name)).find(is_program);
	return found ?? not_run(`the variable CHROME says ${name}, and there is no such program`);
}

const spec = resolve(positionals[1]),
	root = dirname(spec),
	/** The package has an engine for each kind of computer. One that was built in a checkout has no name of its own. */
	engines = join(import.meta.dirname, '../engine'),
	kind = `${process.platform}-${process.arch}`,
	binary = process.env.SVELTE_TLA_ENGINE ?? [join(engines, 'engine'), join(engines, `engine-${kind}`)].find(is_file);
if (!binary) not_run(`svelte-tla runs on Linux and on Macs with Apple silicon. There is no engine for ${kind} here.`);
/** The same time zone and language everywhere, so that a search gives the same result on every machine. */
const place = { TZ: 'America/Los_Angeles', LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' };
function search(skip, screen, places) {
	const job = {
		root,
		spec,
		states: +values.states,
		doubt: process.env.DOUBT === '1',
		without: process.env.WITHOUT ?? '',
		skip,
		screen: whole_screen(screen, screens.choices, places)
	};
	const { stdout, stderr, status, signal, error } = spawnSync(binary, ['check', JSON.stringify(job)], {
		encoding: 'utf8',
		maxBuffer: 1 << 28,
		// front/host.mjs stops the engine if this process is gone before it.
		env: { ...process.env, ...place, SVELTE_TLA_CLI: process.pid }
	});
	if (error?.code === 'ENOENT' || error?.code === 'EACCES') {
		not_run(`the engine cannot start: ${error.message}`);
	}
	if (signal === 'SIGILL')
		not_run('this processor is too old for svelte-tla. It takes x86-64 with AVX2, or 64-bit ARM of version 8.2 or later');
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
			else for (const key of ['log', 'ids']) if (s[key]) all.at(-1)[key] = [...(all.at(-1)[key] ?? []), ...s[key]];
		for (const s of all) {
			// That the browser finds nothing new under the mouse is nothing to tell.
			const chosen = (s.log ?? []).filter((x) => x.do && !(x.do === 'finds' && x.on === ''));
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

/** What the program asked for that the tool refuses, and in which line of the user, if that is known. */
function told_place([name = '', ...calls] = []) {
	if (name === '' || name.startsWith('$')) return '';
	const bare = name.replace(/^(get|set) /, ''),
		does = name.startsWith('get ') ? 'is read' : name.startsWith('set ') ? 'is set' : 'is called',
		all = calls
			.map((x) => /^(.*):(\d+):(\d+)$/.exec(x))
			.map(([, path, line, column]) => ({ path, line: +line, column: +column })),
		package_of = ({ path }) => /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1],
		own = all.find((x) => package_of(x) === undefined && x.path.startsWith('/') && !x.path.startsWith(front)),
		by = all.length > 0 && package_of(all[0]);
	let place = '';
	if (own) {
		let at = { path: own.path };
		try {
			at = new ComponentCheck({ root, spec }).written_at(own.path, own.line, own.column);
		} catch {
			// The file is told without a line.
		}
		place = `${relative(process.cwd(), at.path)}${at.line === undefined ? '' : `:${at.line}`}`;
	}
	// A name that says nothing, as of what stands for an object with styles.
	if (/^(\w+\.)?(get|has|set|ownKeys)$/.test(bare)) return place && `this is asked for in ${place}`;
	return `${bare} ${does}${by ? ` by ${by}` : ''}${place && (by ? `, called from ${place}` : ` in ${place}`)}`;
}

/** Where Chrome usually is. */
const installed = [
	'/usr/bin/google-chrome',
	'/usr/bin/google-chrome-stable',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
/** Which browser to ask. */
const chrome = process.env.CHROME ? named_chrome(process.env.CHROME) : installed.find(is_program);
/** Whether two answers of the browser are about what is under the mouse at the same time. */
const same_place = (a, b) => JSON.parse(a).name === 'finds' && JSON.parse(a).page === JSON.parse(b).page;
let as_chrome, no_chrome;
/** Searches on one screen, and lets Chrome repeat what is found. */
async function check_on(screen) {
	/** What Chrome found no place for, which only the layout knows. The search is done again without that. */
	const skip = [],
		never_hit = [],
		/**
		 * Where Chrome had something else under the mouse than the search says. It may be another in a larger window, or with the mouse
		 * at another place, so this only helps to find what Chrome does show. Nothing is verified after it.
		 */
		unseen = [];
	let verdict,
		// Whether to follow where style sheets move things. That costs states, so only if it matters what is where.
		places = false;
	for (;;) {
		verdict = search(skip, screen, places);
		verdict.asks = verdict.screen;
		// What it asked about says what more there is to say of this screen.
		verdict.screen = { ...screens_for(verdict.asks).all[0], ...screen };
		// The first step mounts the component, in one of the browsers that differ.
		as_chrome = verdict.steps[0]?.browser !== 'another';
		if (verdict.verdict !== 'violated' || !chrome || !as_chrome) break;
		try {
			verdict.replay = await replay({ root, spec }, verdict, chrome, values.film);
		} catch (e) {
			if (!e.message?.startsWith('Chrome did not start')) throw e;
			no_chrome = e.message.trim().split('\n')[0];
			break;
		}
		if (verdict.replay.same) break;
		if (verdict.asks.includes('places') && !places) {
			places = true;
			skip.length = never_hit.length = unseen.length = 0;
			continue;
		}
		if (verdict.replay.left !== undefined) unseen.push(verdict);
		if (verdict.replay.left !== undefined && (!verdict.replay.skip || skip.some((x) => same_place(x, verdict.replay.skip)))) {
			break;
		}
		if (verdict.replay.skip === undefined || skip.includes(verdict.replay.skip)) {
			// The system draws the lists of a Mac, and Chrome does not hand the keys on to them.
			if (
				process.platform === 'darwin' &&
				verdict.steps.some((s) => s.do === 'choose' || (s.key && s.on?.startsWith('<select>')))
			) {
				verdict.not_played = 'on a Mac, a program cannot choose from the list of a <select>';
				delete verdict.replay;
				break;
			}
			// Animations take real time there, which a busy computer can disturb. That Chrome does the same can only be true.
			for (let i = 0; i < 2 && !verdict.replay.same; i++) {
				const again = await replay({ root, spec }, verdict, chrome, values.film);
				if (again.same) verdict.replay = again;
			}
			if (!verdict.replay.same) verdict.verdict = 'fault';
			break;
		}
		// What moves can be somewhere else a moment later, between two steps.
		if (verdict.replay.left === undefined && JSON.parse(verdict.replay.skip).page.includes('\nmoves ')) unseen.push(verdict);
		skip.push(verdict.replay.skip);
		if (verdict.replay.left === undefined) never_hit.push(verdict.replay.on);
	}
	if (unseen.length && (verdict.verdict === 'verified' || unseen.at(-1) === verdict)) {
		const [{ steps, again, stops, hangs, why }] = unseen;
		Object.assign(verdict, { verdict: 'refused', steps, again, stops, hangs, replay: undefined });
		verdict.why = [`refused: layout: this breaks ${why.join(', ')}, but Chrome had something else under the mouse`];
	}
	if (never_hit.length)
		verdict.assumed.push(
			`nobody clicks where Chrome shows no place for it, or loses it as the mouse is pressed, while the page is as it was then: ${[...new Set(never_hit)].join('; ')}`
		);
	return verdict;
}

/** The first is what decides if screens differ. */
const worst = ['fault', 'violated', 'refused', 'incomplete', 'verified'],
	done = new Map(),
	asks = new Set();
/** Questions that depend on the answers could go on for ever. */
const MOST_SCREENS = 60;
let screens = screens_for([]);
for (let screen; done.size < MOST_SCREENS && !['fault', 'violated'].includes([...done.values()].at(-1)?.verdict);) {
	// Where the screen can change, more than was known then can become of it.
	screen = screens.all.find((s) => {
		const before = done.get(whole_screen(s));
		return !before || (before.asks.includes('changes') && before.others !== JSON.stringify(screens.choices));
	});
	if (!screen) break;
	const others = JSON.stringify(screens.choices),
		found = await check_on(screen);
	done.delete(whole_screen(screen));
	done.set(whole_screen(screen), { ...found, others });
	for (const x of found.asks) asks.add(x);
	screens = screens_for(asks);
}
const all = [...done.values()],
	verdict = { ...all.toSorted((a, b) => worst.indexOf(a.verdict) - worst.indexOf(b.verdict))[0] };
for (const key of ['states', 'edges', 'words', 'runs']) verdict[key] = all.reduce((sum, v) => sum + v[key], 0);
for (const key of ['assumed', 'unheard']) verdict[key] = [...new Set(all.flatMap((v) => v[key]))];
verdict.assumed.push(...screens.given);
verdict.screens = all.length;
if (all.length === MOST_SCREENS && verdict.verdict === 'verified')
	Object.assign(verdict, { verdict: 'incomplete', why: [`there are more than ${MOST_SCREENS} screens`] });

verdict.asked = verdict.verdict === 'refused' ? told_place(verdict.asked) : '';
/** Which Svelte the project has, if this version of the tool was never tried with it. */
const untried = (() => {
	try {
		const { VERSION } = createRequire(spec)('svelte/compiler');
		return is_newer(VERSION)
			? `Svelte ${VERSION} is newer than all that this svelte-tla was tested with, up to ${tested.last}`
			: '';
	} catch {
		return '';
	}
})();
if (untried) verdict.assumed.push(`${untried}. Nothing in it is taken to matter here`);
if (values.json) console.log(JSON.stringify(verdict, null, '\t'));
else {
	const words = {
			verified: '✓ Verified',
			violated: '✗ Violated',
			refused: 'Refused',
			incomplete: 'Incomplete',
			fault: 'Tool fault'
		},
		passed = verdict.verdict === 'verified',
		count = (n) => n.toLocaleString('en'),
		file = relative(process.cwd(), spec);
	console.log(`${words[verdict.verdict]}  ${file}\n`);
	if (!passed && told_screen(verdict.screen)) console.log(`  Screen: ${told_screen(verdict.screen)}\n`);
	if (passed)
		for (const rule of [
			...verdict.rules,
			'no error is thrown',
			'the page always shows the current values',
			...(verdict.assumed.includes('the component is never unmounted') ? [] : ['nothing is left behind after unmounting'])
		])
			console.log(`  ✓ ${rule}`);
	else for (const why of verdict.why) console.log(`  ${verdict.verdict === 'violated' ? '✗ ' : ''}${why}`);
	if (verdict.asked) console.log(`  ${verdict.asked}`);
	console.log('');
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
			screen: () => `the screen changes: ${told_screen(s.set)}`,
			finds: () => `the browser sees that ${s.on.trim()} is under the mouse now`,
			timer: () =>
				(s.wait > 0 ? `${s.wait} ms pass and ` : '') +
				(s.own ? 'a timer runs' : s.frame ? 'the browser draws the page' : 'a timer of the browser runs'),
			wait: () => `${s.wait >= 3600000 ? 'an hour passes' : `${s.wait} ms pass`}`,
			click: () => (s.end === undefined ? `click ${place(s)}` : `press ${s.on}, and let go on ${s.until}`),
			press: () => (s.on ? `press the mouse button on ${place(s)}` : 'press the mouse button'),
			move: () => (s.within ? `the mouse moves a little on ${place(s)}` : `the mouse goes to ${place(s)}`),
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
			.map((s) =>
				[
					(s.later ? `${s.later} ms pass, and then ` : '') + say(s),
					...(s.chosen ?? []).map(
						(c) =>
							`     ${c.do === 'finds' && ['press', 'release', 'click'].includes(s.do) ? 'before that' : 'in the same task'}, ${say(c)}`
					)
				].join('\n')
			);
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
	else if (verdict.not_played) console.log(`Not replayed: ${verdict.not_played}.`);
	else if (no_chrome) console.log(`Not replayed: ${no_chrome} (${chrome})`);
	else if (verdict.verdict === 'violated')
		console.log('Not replayed: no Chrome was found. The variable CHROME can say where it is.');
	console.log(
		passed
			? `Every order of steps was tried${verdict.screens > 1 ? ` on ${verdict.screens} screens` : ''}: ${count(verdict.states)} states, ${count(verdict.edges)} steps.`
			: `${count(verdict.states)} states, ${count(verdict.edges)} steps.`
	);
	if (verdict.unheard.length) console.log(`The page depends on more than was tried: ${verdict.unheard.join(', ')}.`);
	if (verdict.verdict === 'violated' || verdict.states === 0) {
		if (untried) console.log(`${untried}.`);
		process.exit(codes[verdict.verdict]);
	}
	const left_out = {
			'nobody clicks': ['clicks', 'mouse moves'],
			'nobody presses a key': ['keys', 'typing'],
			'no prop ever changes': ['changed props'],
			'the component is never unmounted': ['unmounting']
		},
		tried = ['clicks', 'mouse moves', 'keys', 'typing', 'answers', 'timers', 'frames', 'changed props', 'unmounting'].filter(
			(x) => !verdict.assumed.some((a) => left_out[a]?.includes(x))
		);
	const changes = asks.has('changes') && !verdict.assumed.some((a) => a.startsWith('the screen stays'));
	if (changes) tried.push('the screen changing');
	console.log(`\nTried:     ${tried.join(', ')}`);
	console.log(
		`Not tried: the page moving under a mouse that stays still, touch, pasting, scrolling, undo, dragging a slider, ${changes ? '' : 'resizing, '}going to another tab, messages and changed storage from other pages`
	);
	// Each rule that reads variables says the same about a component that is gone.
	const gone = / says nothing of what happens after the component is gone/,
		given = verdict.assumed.filter((x) => !gone.test(x));
	if (given.length < verdict.assumed.length) given.push('rules about variables hold until the component is unmounted');
	given.forEach((x, i) => console.log(`${i ? '          ' : 'Given:    '} ${x}`));
}
process.exit(codes[verdict.verdict]);
