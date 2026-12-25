// The checkout of the guide, running, with the visitor as its server. The component is the file that is shown next to it.
import { mount, unmount } from 'svelte';
import Checkout from '../../../examples/guide/Checkout.svelte';

const lab = document.querySelector('[data-lab]'),
	one = (name) => lab.querySelector(`[data-${name}]`),
	live = one('live'),
	replies = [...lab.querySelectorAll('[data-reply]')],
	code = [...document.querySelectorAll('[data-source] .line')],
	reset = one('reset'),
	why = one('why'),
	help = lab.querySelector('details');
/** A line of the component, by what is in it. */
const line = (text) => {
	const i = code.findIndex((l) => l.textContent.includes(text));
	if (i < 0) throw new Error(`the component has no line with ${text}`);
	return i;
};
const lines = {
	more: line('quantity++'),
	ignores: line("status === 'sending') return"),
	sends: line("status = 'sending'"),
	asks: line('await submit'),
	answered: line("? 'done'"),
	failed: line("\t\t\tstatus = 'failed'")
};

let app,
	call = null,
	charged = [],
	clicks = 0;

function light(...list) {
	code.forEach((l, i) => l.classList.toggle('lit', list.includes(i)));
}
function show(text, bad = false) {
	one('note').textContent = text;
	one('note').classList.toggle('bad', bad);
	for (const button of replies) button.disabled = !call;
	one('calls').textContent = call ? `submit(${call.total}) is waiting` : 'No request is open';
	lab.classList.toggle('asked', !!call);
	one('sum').textContent = charged.length ? charged.join(' + ') : 'nothing';
	one('bill').className = `bill n${Math.min(charged.length, 2)}`;
}
/** A button that is disabled or gone takes the focus with it. It then goes to what comes next. */
function keep_focus(button) {
	// Svelte updates the page after this task.
	setTimeout(() => {
		if ([button, document.body, null].includes(document.activeElement) && (button.disabled || !button.isConnected))
			(live.querySelector('button:last-of-type') ?? reset).focus({ preventScroll: true });
	});
}
function begin() {
	if (app) unmount(app);
	live.replaceChildren();
	call = null;
	charged = [];
	clicks = 0;
	app = mount(Checkout, {
		target: live,
		props: { submit: (total) => new Promise((answer, fail) => (call = { total, answer, fail })) }
	});
	reset.hidden = why.hidden = true;
	help.hidden = help.open = false;
	light();
	show('Click Pay in the checkout to begin.');
}

// The component handles the click first, because its own listener is further in.
lab.querySelector('.shop').addEventListener('click', (e) => {
	const button = e.target.closest('button');
	if (!button) return;
	const before = lab.classList.contains('asked');
	clicks++;
	keep_focus(button);
	if (button.textContent.trim() === '+') {
		light(lines.more);
		return show(before ? 'One more, while the payment is on its way.' : 'One more. The price goes up.');
	}
	if (before) {
		light(lines.ignores);
		return show('Ignored, because a payment is being sent. This is what a double-click test sees.');
	}
	light(lines.sends, lines.asks);
	reset.hidden = false;
	show(`submit(${call.total}) was called. Now decide what the server does.`);
});
const does = {
	true: ({ total, answer }) => (charged.push(total), answer(true), 'The card was charged, and the page says thanks.'),
	false: ({ answer }) => (
		answer(false),
		charged.length
			? 'The card was refused this time. But the first payment went through, and the page still offers Pay.'
			: 'The card was refused. The customer can try again, and that is right.'
	),
	offline: ({ fail }) => (
		fail(new Error('offline')),
		charged.length
			? 'Nothing more was charged. But the first payment went through, and the page still offers Pay.'
			: 'Nothing was charged. The customer can try again, and that is right.'
	),
	'answer lost': ({ total, fail }) => (
		charged.push(total),
		fail(new Error('answer lost')),
		'The card was charged, but the page cannot know. It offers Pay again.'
	)
};
for (const button of replies)
	button.addEventListener('click', () => {
		const text = does[button.dataset.reply](call);
		call = null;
		light(button.dataset.reply === 'true' || button.dataset.reply === 'false' ? lines.answered : lines.failed);
		const twice = charged.length > 1;
		show(
			twice
				? `The customer has paid ${charged.length} times. You found the bug${charged.length === 2 && clicks === 2 ? ' in two clicks, the same two that the check found' : ''}.`
				: text,
			twice
		);
		why.hidden = !twice;
		help.hidden = twice;
		keep_focus(button);
	});
reset.addEventListener('click', () => {
	begin();
	live.querySelector('button:last-of-type').focus({ preventScroll: true });
});
begin();
lab.classList.add('ready');
