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
	steps = [...stage.querySelectorAll('.step')],
	calm = matchMedia('(prefers-reduced-motion: reduce)'),
	/** Where the page opens, and what then happens until the rule breaks. */
	[opened, ...bug] = data.way.slice(2);

/** How many states are shown as found, the state that is looked at, and what runs now. */
let found = count,
	at = data.way.at(-1),
	run = 0;

function grow(n) {
	for (let i = Math.min(n, found); i < Math.max(n, found); i++) {
		dots[i].classList.toggle('off', i >= n);
		if (i) lines[i - 1].classList.toggle('off', i >= n);
	}
	for (const m of more) m.classList.toggle('off', +m.dataset.n >= n);
	found = n;
	one('seen').textContent = n;
	one('word').textContent = n === 1 ? 'state' : 'states';
	slider.value = n - 1;
	const over = n === count;
	stage.classList.toggle('over', over);
	one('verdict').textContent = over ? 'Violated' : 'Searching';
	one('verdict').className = `verdict ${over ? 'violated' : 'searching'}`;
	slider.setAttribute('aria-valuetext', `${n} of ${count} states found`);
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
	one('status').textContent = data.open[state] && !data.gone[state] ? `${status}…` : status;
	one('quantity').textContent = quantity;
	one('charged').textContent = charged;
	one('ghost').className = `ghost n${charged}`;
	one('rule').textContent = charged > 1 ? 'breaks the rule charged <= 1' : 'the rule charged <= 1 holds';
	const said = path_to(data, state);
	one('path').replaceChildren(
		...(said.length ? said : [['the page has just opened']]).map(([first, ...rest]) => {
			const li = document.createElement('li');
			li.textContent = first;
			for (const text of rest) {
				const sub = document.createElement('span');
				sub.textContent = text;
				li.append(sub);
			}
			return li;
		})
	);
	one('path').classList.toggle('plain', !said.length);
	for (const step of steps) step.setAttribute('aria-pressed', +step.dataset.state === state);
	return said;
}
/** For somebody who chose a state and cannot see it. */
function tell(state) {
	const steps = path_to(data, state)
		.map((s) => s.join(', '))
		.join('; ');
	one('said').textContent = `State ${state + 1}. ${steps || 'The page has just opened'}. Charged ${data.charged[state]} times.`;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
function label(text, kind) {
	one('play-label').textContent = text;
	play.dataset.kind = kind;
}
function stop() {
	run++;
	graph.classList.remove('runs');
	label(found === count ? 'Play again' : 'Play', found === count ? 'again' : 'play');
}
/** The button that the next step clicks. */
function tap() {
	const button = [...one('page').querySelectorAll('button')].at(-1);
	button?.classList.add('tap');
}
async function start(from) {
	const mine = ++run;
	label('Pause', 'pause');
	graph.classList.add('runs');
	stage.classList.remove('told');
	look(opened);
	grow(from);
	// The first states come slowly, so that one can see how it begins.
	const time = 5200,
		begun = performance.now() - time * ((from - 1) / (count - 1)) ** (1 / 1.7);
	await new Promise((done) => {
		const frame = (now) => {
			if (mine !== run) return done();
			const part = Math.min(1, Math.max(0, (now - begun) / time));
			grow(1 + Math.round((count - 1) * part ** 1.7));
			if (part < 1) requestAnimationFrame(frame);
			else done();
		};
		requestAnimationFrame(frame);
	});
	if (mine !== run) return;
	stage.classList.add('told');
	await wait(700);
	for (const state of bug) {
		if (mine !== run) return;
		tap();
		await wait(650);
		if (mine !== run) return;
		look(state);
		await wait(1300);
	}
	if (mine === run) stop();
}

play.addEventListener('click', () => {
	if (play.dataset.kind === 'pause') return stop();
	start(found === count ? 1 : found);
});
slider.addEventListener('input', () => {
	stop();
	grow(+slider.value + 1);
	look(+slider.value);
	stop();
	stage.classList.toggle('told', found === count);
	slider.setAttribute(
		'aria-valuetext',
		`${found} of ${count} states found. ${path_to(data, at).flat().join(', ') || 'Not begun'}`
	);
});
for (const step of steps)
	step.addEventListener('click', () => {
		stop();
		look(+step.dataset.state);
		tell(at);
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
	graph.classList.toggle('near', i >= 0);
	tip.hidden = i < 0 || e.pointerType === 'touch';
	if (tip.hidden) return;
	tip.textContent = path_to(data, i).at(-1)?.join(', ') ?? (i ? 'the page opens' : 'before the page opens');
	const { left, top, width } = graph.parentElement.getBoundingClientRect(),
		x = e.clientX - left;
	tip.style.translate = `${Math.min(x + 14, width - tip.offsetWidth - 8)}px ${e.clientY - top + 18}px`;
});
graph.addEventListener('pointerleave', () => (tip.hidden = true));
graph.addEventListener('click', (e) => {
	const i = near(e);
	if (i < 0) return;
	stop();
	look(i);
	tell(i);
});

// It plays once by itself, when it is in view, and never for somebody who asked for less motion.
look(at);
stop();
stage.classList.add('told');
if (!calm.matches && 'IntersectionObserver' in window) {
	grow(1);
	look(opened);
	stage.classList.remove('told');
	label('Play', 'play');
	const seen = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			seen.disconnect();
			if (found === 1) start(1);
		},
		{ threshold: 0.15 }
	);
	seen.observe(stage);
}
stage.classList.add('ready');

// The checkout that can be tried brings the runtime of Svelte with it, so it is loaded when somebody comes near.
const lab = document.querySelector('[data-lab]'),
	close = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			close.disconnect();
			import(new URL('./try.js', import.meta.url).href);
		},
		{ rootMargin: '600px' }
	);
close.observe(lab);
