// node graph/record.mjs
// Records the search of a checkout, state by state, for the drawings on the first page. A check only prints how many states there were.
// So this copies the engine, applies engine.patch, which makes it tell each step and each state, and builds the copy. The search is
// not changed: graph.test.mjs compares what is recorded with what the released engine printed in ../outputs.
// It needs `git`, and `npm ci` in front/ and examples/.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = import.meta.dirname,
	root = join(here, '../..'),
	at = mkdtempSync(join(tmpdir(), 'svelte-tla-graph-')),
	blood = execFileSync(process.execPath, [join(root, 'toolchain/get.mjs'), 'blood'], { encoding: 'utf8' }).trim(),
	/** As cli/svelte-tla.mjs starts it. */
	env = { ...process.env, TZ: 'America/Los_Angeles', LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' };

/** What a step is called, in the words of cli/svelte-tla.mjs, and then what happened in the same task. */
function told(step) {
	const key = (name) => name.replace(/ $/, 'Space'),
		say = {
			mount: () => 'the component is mounted',
			on: () => null,
			click: () => `click ${step.on}`,
			key: () =>
				step.at === undefined ? `press ${key(step.key)} in ${step.on}` : `go to ${step.on} with Tab and press ${key(step.key)}`,
			'let go': () => `let go of ${key(step.key)}`,
			repeat: () => `${key(step.key)} is still held down and comes again`,
			unmount: () => 'the parent takes the component away',
			timer: () =>
				(step.wait > 0 ? `${step.wait} ms pass and ` : '') +
				(step.frame ? 'the browser draws the page' : 'a timer of the browser runs'),
			answer: () => `${step.to} ${step.how === 'ok' ? 'answers' : 'fails'}: ${step.value}`
		};
	if (!say[step.do] || (step.wait > 0 && step.do !== 'timer') || step.of > 1)
		throw new Error(`no words for ${JSON.stringify(step)}`);
	return [say[step.do](), ...(step.log ?? []).filter((x) => x.do).map((x) => told(x)[0])];
}
/** The place of a value in a list, which gets it if it is new. */
function index(list, value) {
	const text = JSON.stringify(value),
		found = list.findIndex((x) => JSON.stringify(x) === text);
	return found < 0 ? list.push(value) - 1 : found;
}

function record(name, whole) {
	const job = {
			root: join(at, 'src'),
			spec: join(at, `src/${name}.spec.ts`),
			states: 20000,
			doubt: false,
			without: '',
			skip: []
		},
		lines = execFileSync(join(at, 'engine/engine'), ['check', JSON.stringify(job)], { encoding: 'utf8', maxBuffer: 1 << 28, env })
			.trim()
			.split('\n')
			.map((line) => JSON.parse(line)),
		verdict = lines.at(-1),
		// The search begins again when it learns which numbers matter. Only the last pass sees every state.
		steps = lines.filter((x) => x.run === verdict.runs),
		states = lines.filter((x) => x.has).map((x) => x.has),
		parent = [0],
		lists = { steps: [], pages: [] },
		by = [0];
	for (const { from, to, step } of steps)
		if (parent[to] === undefined) {
			parent[to] = from;
			if (whole) by[to] = index(lists.steps, told(step));
		}
	const charged = states.map((s) => s.ghost.charged.length ?? s.ghost.charged),
		out = {
			verdict: verdict.verdict,
			states: verdict.states,
			steps: verdict.edges,
			parent,
			charged,
			gone: states.map((s) => +s.gone)
		};
	if (whole) {
		Object.assign(out, {
			/** How many steps the last pass took. The verdict counts those of all passes. */
			last: steps.length,
			by,
			told: lists.steps,
			/** Whether a state is in the middle of a task, and how many calls wait for an answer. */
			part: lines.filter((x) => x.has).map((x) => +x.part),
			open: states.map((s) => s.open),
			page: states.map((s) => index(lists.pages, s.page.replace(/^<div>(<!---->)?|<\/div>$/g, ''))),
			pages: lists.pages,
			values: states.map((s) => (s.state.status ? [s.state.quantity, s.state.status] : null)),
			/** The steps to a state that was found before, with what they are. */
			more: [
				...new Map(
					steps
						.filter((s) => parent[s.to] !== s.from && s.from !== s.to)
						.map((s) => [`${s.from} ${s.to}`, [s.from, s.to, index(lists.steps, told(s.step))]])
						.reverse()
				).values()
			].reverse(),
			/** The steps after which nothing is different. */
			same: steps.filter((s) => s.from === s.to).map((s) => [s.from, index(lists.steps, told(s.step))])
		});
		// The steps that the verdict tells end in the first state in which the rule is broken.
		const way = [charged.findIndex((n) => n > 1)];
		while (way[0] !== 0) way.unshift(parent[way[0]]);
		out.way = way;
	}
	writeFileSync(join(here, `${name}.json`), `${JSON.stringify(out)}\n`);
	console.log(
		`${name}: ${verdict.verdict}, ${verdict.states} states, ${steps.length} steps in the last of ${verdict.runs} passes`
	);
}

try {
	// What git knows of the repository, as it is now. The parts of the tool import each other.
	const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0');
	for (const file of files) if (file && !file.startsWith('site/')) cpSync(join(root, file), join(at, file));
	for (const dir of ['front', 'examples']) symlinkSync(join(root, dir, 'node_modules'), join(at, dir, 'node_modules'));
	execFileSync('git', ['apply', join(here, 'engine.patch')], { cwd: at, stdio: 'inherit' });
	execFileSync(join(blood, 'blood'), ['build', '--release'], { cwd: join(at, 'engine'), stdio: ['ignore', 'ignore', 'inherit'] });
	mkdirSync(join(at, 'src'));
	for (const [dir, name] of Object.entries({ guide: 'Checkout', checkout: 'Fixed' }))
		for (const kind of ['svelte', 'spec.ts'])
			cpSync(join(root, 'examples', dir, `${name}.${kind}`), join(at, 'src', `${name}.${kind}`));
	symlinkSync(join(root, 'examples/node_modules'), join(at, 'node_modules'));
	writeFileSync(join(at, 'package.json'), '{ "type": "module" }');
	record('Checkout', true);
	record('Fixed', false);
} finally {
	rmSync(at, { recursive: true, force: true });
}
