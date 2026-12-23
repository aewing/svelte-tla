// npm run demo            finds three bugs, and shows what it takes to be rid of them. About a minute.
// npm run demo -- --film  also plays each bug in a real browser and saves pictures in film/. Needs Chrome.
import { spawnSync } from 'node:child_process';

const film = process.argv.includes('--film');
const explore = (script, args, env = {}) => {
	const { stdout, stderr } = spawnSync(process.execPath, ['--no-warnings', script, ...args], {
		encoding: 'utf8',
		env: { ...process.env, CHECK: '', LOST: '', NOSAT: '', CAP: '3', MAX: '3', MORE: '900000', ...env }
	});
	const line = stdout.trim().split('\n').at(-1),
		found = /VIOLATED "(.*)": (.*) \| states (\d+)/.exec(line),
		closed = /CLOSED.* \| states (\d+) edges (\d+)/.exec(line);
	if (!found && !closed) throw new Error(`unexpected: ${line}\n${stderr}`);
	return found ? { rule: found[1], steps: found[2].split(' → '), states: found[3] } : { states: closed[1], edges: closed[2] };
};
const say = (s) =>
	({
		'click pay': 'click "pay"',
		'click a': 'click "a"',
		'click b': 'click "b"',
		'click more': 'click "+"',
		'click less': 'click "-"'
	})[s] ??
	s
		.replace(/^reply (\d+) lost$/, 'the server charges, but its answer to request $1 is lost')
		.replace(/^reply (\d+) ok$/, 'the server charges, and answers request $1')
		.replace(/^reply (\d+) fail$/, 'the server declines request $1')
		.replace(/^reply (\d+)$/, 'the answer to request $1 arrives');
// A request is named by its place among those still open. People count from the first one sent.
function name_requests(steps, sends) {
	const open = [];
	let sent = 0,
		last = 'click a';
	const send = () => {
		open.push(++sent);
	};
	if (sends.at_start) send();
	return steps.map((s) => {
		const m = /^reply (\d+)(.*)$/.exec(s);
		if (m) return `reply ${open.splice(+m[1], 1)[0]}${m[2]}`;
		if (sends.clicks.includes(s) && (sends.at_start ? s !== last : open.length === 0)) send();
		last = s.startsWith('click') ? s : last;
		return s;
	});
}
const show = (title, r, sends, rules) => {
	console.log(`\n${title}`);
	if (!r.rule) return console.log(`  True in all of its ${r.states} states (${r.edges} steps): ${rules}.`);
	console.log(`  BUG after ${r.states} states: it is not true that "${r.rule}".`);
	name_requests(r.steps, sends).forEach((s, i) => console.log(`    ${i + 1}. ${say(s)}`));
};

const search = explore('explore_search.mjs', ['SearchEffect.svelte', 'x', 'gap', '600'], { MAX: '3' });
show('Search box that asks the server in an $effect (SearchEffect.svelte)', search, {
	at_start: true,
	clicks: ['click a', 'click b']
});
show(
	'The same with await in the template (SearchAwait.svelte), two requests open at most',
	explore('explore_search.mjs', ['SearchAwait.svelte', 'x', 'facts', '1500'], { MAX: '2' }),
	undefined,
	'when nothing is loading, the result matches the query'
);
const two = 'never charged twice, one payment in flight',
	pay = { at_start: false, clicks: ['click pay'] };
show(
	'Checkout that ignores a second click while it is sending (Checkout.svelte)',
	explore('explore.mjs', ['Checkout.svelte', 'guarded', 'facts', '900']),
	pay,
	`${two}. The amount is not checked yet`
);
const lost = explore('explore.mjs', ['Checkout.svelte', 'guarded', 'facts', '900'], { LOST: '1' });
show('The same checkout, when the answer of the server can be lost', lost, pay);
const order = explore('explore.mjs', ['CheckoutOrder.svelte', 'x', 'facts', '900'], { LOST: '1' });
show('With an order number, which the server charges once, and with a check of the amount (CheckoutOrder.svelte)', order, pay);
show(
	'And the order cannot change once it was sent (CheckoutFixed.svelte)',
	explore('explore.mjs', ['CheckoutFixed.svelte', 'x', 'facts', '900'], { LOST: '1' }),
	pay,
	`${two}, the total on the page is what was charged`
);
console.log(
	'\nThese are experiments on a stand-in for the browser page, not the product. See README.md for what they leave out.'
);

if (film) {
	const { play } = await import('./replay.mjs');
	await play(
		'search',
		'SearchEffect.svelte',
		search.steps,
		name_requests(search.steps, { at_start: true, clicks: ['click a', 'click b'] }).map(say)
	);
	await play('checkout', 'Checkout.svelte', lost.steps, name_requests(lost.steps, pay).map(say));
	await play('order', 'CheckoutOrder.svelte', order.steps, name_requests(order.steps, pay).map(say));
}
