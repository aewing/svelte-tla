// The search on the first page. All it shows was recorded: which state was found from which, by what step, and what the component,
// its page and the ghost variable were in it. graph/record.mjs has how.
import { path_to } from './steps.js';

const stage = document.querySelector('.stage'),
	one = (name) => stage.querySelector(`[data-${name}]`),
	data = JSON.parse(one('search').textContent),
	count = data.parent.length,
	dots = [...stage.querySelectorAll('.dots circle')],
	lines = [...stage.querySelectorAll('.lines path')],
	more = [...stage.querySelectorAll('.more path')],
	way = stage.querySelector('.way'),
	here = stage.querySelector('.here'),
	graph = stage.querySelector('.graph'),
	slider = stage.querySelector('input'),
	play = one('play'),
	/** Without this script the steps in the output are only text. */
	steps = [...stage.querySelectorAll('.step')].map((text) => {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'step';
		button.dataset.state = text.dataset.state;
		button.append(...text.childNodes);
		text.replaceWith(button);
		return button;
	}),
	calm = matchMedia('(prefers-reduced-motion: reduce)'),
	/** Where the page opens, and what then happens until the rule breaks. */
	[opened, ...bug] = data.way.slice(2),
	broken = bug.at(-1),
	/** After the search, the slider goes on through the steps of the bug. This is how much of it each one takes. */
	each = 14;

/** How many states are shown as found, how many steps of the bug are played back after that, or null before it, the state that is looked
 * at, and what runs now. */
let found = count,
	played = bug.length,
	at = broken,
	run = 0;
/** Whether somebody chose a state after the search. The slider and the label then say which one it is. */
let chosen = false;
/** Where the slider was put last. */
let slid = 0;
slider.max = count - 1 + each * (bug.length + 1);
const replays = () => played !== null && played < bug.length;

/** Puts the slider where the search or the bug is. */
function place() {
	const value = chosen ? at : found - 1 + (played === null ? 0 : each * (played + 1));
	slider.value = slid = value;
	slider.style.setProperty('--at', value / slider.max);
	slider.style.setProperty('--search', (count - 1) / slider.max);
}

function grow(n) {
	for (let i = Math.min(n, found); i < Math.max(n, found); i++) {
		dots[i].classList.toggle('off', i >= n);
		if (i) lines[i - 1].classList.toggle('off', i >= n);
	}
	for (const m of more) m.classList.toggle('off', +m.dataset.n >= n);
	found = n;
	one('seen').textContent = n;
	one('word').textContent = n === 1 ? 'state' : 'states';
	place();
	judge();
}
/** The search has its answer as soon as it finds a state that breaks the rule. After it, the steps to that state are played back. */
function judge() {
	const kind = chosen
		? 'chosen'
		: replays()
			? 'replays'
			: found > broken
				? 'violated'
				: graph.classList.contains('runs')
					? 'searching'
					: found === 1
						? 'ready'
						: 'paused';
	one('verdict').textContent = {
		chosen: `State ${at + 1}`,
		replays: `Replay, step ${played} of ${bug.length}`,
		violated: 'Violated',
		searching: 'Searching',
		ready: 'Ready',
		paused: 'Paused'
	}[kind];
	one('verdict').className = `verdict ${kind}`;
}
/** The value of the slider for somebody who cannot see the drawing. */
function name_slider() {
	const steps = path_to(data, at).flat().join(', ') || (at ? 'The page has just opened' : 'Nothing has happened yet');
	slider.setAttribute(
		'aria-valuetext',
		chosen
			? `State ${at + 1} of ${count}. ${steps}`
			: played === null
				? `${found} of ${count} states found. ${steps}`
				: replays()
					? `Replay of the bug, step ${played} of ${bug.length}. ${steps}`
					: `Violated, ${count} states. ${steps}`
	);
}
/** Shows this many steps of the bug, after the search. */
function replay(n) {
	chosen = false;
	played = n;
	if (found !== count) grow(count);
	place();
	look(n ? bug[n - 1] : opened);
	judge();
	name_slider();
}

/** Shows a state: how the search got there, and what the page and the variables are in it. */
function look(state) {
	at = state;
	const path = [];
	for (let i = state; i; i = data.parent[i]) path.unshift(i);
	way.replaceChildren(
		...path.map((i) => {
			const line = lines[i - 1].cloneNode();
			line.setAttribute('class', `w n${data.charged[i]}`);
			return line;
		})
	);
	dots.forEach((dot, i) => dot.classList.toggle('on', i === state || path.includes(i)));
	here.setAttribute('cx', dots[state].getAttribute('cx'));
	here.setAttribute('cy', dots[state].getAttribute('cy'));
	here.setAttribute('class', `here n${data.charged[state]}`);

	const page = one('page'),
		none = one('none'),
		mounted = state && !data.gone[state];
	page.hidden = !mounted;
	none.hidden = !!mounted;
	if (mounted) page.innerHTML = data.pages[data.page[state]];
	else none.textContent = state ? 'The component was taken away.' : 'The component is not mounted yet.';
	const [quantity, status] = data.values[state] ?? ['–', '–'],
		charged = data.charged[state];
	/** The search can stop in the middle of a task. The page has then not changed yet. */
	const middle = data.part[state] && !data.gone[state];
	one('waits').textContent = mounted && data.open[state] ? ', a request is open' : '';
	one('status').textContent = status;
	one('quantity').textContent = quantity;
	one('charged').textContent = charged;
	one('ghost').className = `ghost n${charged}`;
	one('rule').textContent =
		charged > 1 ? 'breaks the rule' : replays() ? 'holds so far' : found > broken ? 'holds here' : 'the rule holds';
	const said = path_to(data, state);
	one('path').replaceChildren(
		...(said.length
			? said
			: [[!state ? 'nothing has happened yet' : middle ? 'the page is opening' : 'the page has just opened']]
		).map(([first, ...rest]) => {
			const li = document.createElement('li');
			li.textContent = first;
			for (const text of rest) {
				const sub = document.createElement('span');
				sub.textContent = `in the same task, ${text}`;
				li.append(sub);
			}
			return li;
		})
	);
	one('path').classList.toggle('plain', !said.length);
	for (const step of steps) step.setAttribute('aria-pressed', +step.dataset.state === state);
	one('mid').hidden = !middle;
	one('which').textContent = `Steps to state ${state + 1}`;
	// What the check printed is there once the search is over. It has the steps of the bug in it.
	const over = found === count && played !== null,
		result = over && (bug.includes(state) || (replays() && state === opened));
	one('printed').classList.toggle('away', !result);
	one('way').classList.toggle('away', result);
	one('back').hidden = !over;
	return said;
}
/** For somebody who chose a state and cannot see it. */
function tell(state) {
	const steps = path_to(data, state)
		.map((s) => s.join(', in the same task, '))
		.join('; ');
	one('said').textContent =
		`State ${state + 1}. ${steps || (state ? 'The page has just opened' : 'Nothing has happened yet')}. ${one('mid').hidden ? '' : 'The code after this has not run yet. '}Charged ${['0 times', 'once', 'twice'][data.charged[state]]}.`;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
function label(text, kind) {
	one('play-label').textContent = text;
	play.dataset.kind = kind;
}
function stop() {
	run++;
	seen.disconnect();
	graph.classList.remove('runs');
	judge();
	name_slider();
	if (played === bug.length) label('Play again', 'again');
	else label('Play', 'play');
}
/** The button that the next step clicks. */
function tap() {
	const button = [...one('page').querySelectorAll('button')].at(-1);
	button?.classList.add('tap');
}
/** Starts it when it is seen. A window can be lower than the drawing. */
const seen = new IntersectionObserver(
	([{ intersectionRect: part, boundingClientRect: whole }]) => {
		if (part.height >= 0.6 * Math.min(whole.height, innerHeight)) start(1, false);
	},
	{ threshold: Array.from({ length: 21 }, (_, i) => i / 20) }
);
const alive = (mine) => mine === run;
/** Grows the search from this many states, and then plays the bug. */
async function start(from, asked = true) {
	const mine = ++run;
	let last = 0;
	seen.disconnect();
	chosen = false;
	one('said').textContent = '';
	label('Pause', 'pause');
	graph.classList.add('runs');
	stage.classList.remove('told');
	played = null;
	grow(from);
	look(from - 1);
	// The first states come slowly, so that one can see how it begins.
	const time = 5200,
		begun = performance.now() - time * ((from - 1) / (count - 1)) ** (1 / 1.7);
	await new Promise((done) => {
		const frame = (now) => {
			if (!alive(mine)) return done();
			const part = Math.min(1, Math.max(0, (now - begun) / time));
			grow(1 + Math.round((count - 1) * part ** 1.7));
			// The page and the variables of the newest state, as often as one can follow.
			if (now - last > 400 && part < 1) {
				last = now;
				let newest = found - 1;
				while (newest > opened && (data.gone[newest] || data.part[newest])) newest--;
				look(newest);
				// Somebody who has the slider would hear each change of its name.
				if (document.activeElement !== slider) name_slider();
			}
			if (part < 1) requestAnimationFrame(frame);
			else done();
		};
		requestAnimationFrame(frame);
	});
	if (alive(mine)) await play_bug(0, mine, asked);
}
/** Plays the steps of the bug, from after this many of them. */
async function play_bug(from, mine = ++run, asked = true) {
	label('Pause', 'pause');
	graph.classList.remove('runs');
	stage.classList.add('told');
	replay(from);
	await wait(900);
	for (let n = from + 1; n <= bug.length; n++) {
		if (!alive(mine)) return;
		tap();
		await wait(650);
		if (!alive(mine)) return;
		replay(n);
		if (n < bug.length) await wait(1300);
	}
	if (!alive(mine)) return;
	stop();
	if (asked) {
		tell(broken);
		one('said').textContent = `Violated, ${count} states. ${one('said').textContent}`;
	}
}

play.addEventListener('click', () => {
	if (play.dataset.kind === 'pause') return stop();
	// On a small screen the drawing, the page and the button are then all to be seen.
	if (stage.getBoundingClientRect().height > innerHeight || one('ghost').getBoundingClientRect().bottom > innerHeight)
		stage.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
	if (played === null) start(found);
	else if (replays()) play_bug(played);
	else start(1);
});
slider.addEventListener('input', () => {
	const value = +slider.value,
		before = slid,
		beyond = (value - count + 1) / each;
	graph.classList.remove('runs');
	one('said').textContent = '';
	// An arrow key moves it by one, and has to get to the next step of the bug.
	const n = value === before + 1 ? Math.ceil(beyond) : value === before - 1 ? Math.floor(beyond) : Math.round(beyond);
	if (n > 0) replay(n - 1);
	else {
		chosen = false;
		played = null;
		grow(Math.min(value, count - 1) + 1);
		look(found - 1);
	}
	stage.classList.toggle('told', found > broken);
	stop();
});
for (const step of steps)
	step.addEventListener('click', () => {
		replay(bug.indexOf(+step.dataset.state) + 1);
		stop();
		tell(at);
	});
one('back').addEventListener('click', () => {
	replay(bug.length);
	stop();
	tell(broken);
	steps.at(-1).focus({ preventScroll: true });
});

/** The state closest to the mouse or the finger, if one is close. */
function near(e) {
	const { left, top, width } = graph.getBoundingClientRect(),
		scale = graph.viewBox.baseVal.width / width,
		x = (e.clientX - left) * scale + graph.viewBox.baseVal.x,
		y = (e.clientY - top) * scale + graph.viewBox.baseVal.y;
	let best = -1,
		least = (e.pointerType === 'touch' ? 22 : 14) * Math.max(1, scale);
	places.forEach(([a, b], i) => {
		const far = Math.hypot(a - x, b - y);
		if (i < found && far < least) [best, least] = [i, far];
	});
	return best;
}
const places = dots.map((dot) => [+dot.getAttribute('cx'), +dot.getAttribute('cy')]);
const tip = one('tip');
graph.addEventListener('pointermove', (e) => {
	const i = near(e);
	graph.classList.toggle('close', i >= 0);
	tip.hidden = i < 0 || e.pointerType === 'touch';
	if (tip.hidden) return;
	tip.textContent = path_to(data, i).at(-1)?.join(', ') ?? (i ? 'the page opens' : 'before the page opens');
	const { left, top, width, height } = graph.parentElement.getBoundingClientRect(),
		x = e.clientX - left;
	// In the lower half it is above the mouse, so that it stays inside.
	const y = e.clientY - top,
		below = y < height / 2;
	tip.style.translate = `${Math.min(x + 14, width - tip.offsetWidth - 8)}px ${below ? y + 18 : y - tip.offsetHeight - 10}px`;
});
graph.addEventListener('pointerleave', () => (tip.hidden = true));
graph.addEventListener('click', (e) => {
	const i = near(e);
	if (i < 0) return;
	stop();
	if (played !== null && bug.includes(i)) replay(bug.indexOf(i) + 1);
	else {
		look(i);
		chosen = played !== null;
		place();
	}
	stop();
	tell(i);
});

// It plays once by itself, as soon as most of the drawing is in the window. For somebody who asked for less motion, the end is shown, and
// it waits to be played.
replay(bug.length);
stop();
stage.classList.add('told');
if (!calm.matches) {
	stage.classList.add('at-once', 'ready');
	stage.classList.remove('told');
	played = null;
	grow(1);
	look(0);
	judge();
	name_slider();
	// So that nothing of the end fades out.
	stage.getBoundingClientRect();
	stage.classList.remove('at-once');
	seen.observe(graph);
}
label('Play', 'play');
stage.classList.add('ready');
addEventListener('beforeprint', () => {
	replay(bug.length);
	stage.classList.add('told');
	stop();
});

// The checkout that can be tried brings the runtime of Svelte with it, so it is loaded when somebody comes near.
const lab = document.querySelector('[data-lab]'),
	note = lab.querySelector('[data-note]'),
	close = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			close.disconnect();
			import(new URL('./try.js', import.meta.url).href).catch(() => {
				note.textContent = 'The checkout could not be loaded. Reload the page to try again.';
			});
		},
		{ rootMargin: '600px' }
	);
note.textContent = 'The checkout is loading.';
close.observe(lab);
