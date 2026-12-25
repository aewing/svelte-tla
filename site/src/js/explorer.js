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
	/** How many steps each state is from the start. */
	depth = data.parent.reduce((list, from, i) => (list.push(i ? list[from] + 1 : 0), list), []),
	/** One bar for each number of steps from the open page. The first one also has the states before it. */
	reach = [...new Set(depth.slice(opened))].map((d) => {
		const row = document.createElement('p');
		row.innerHTML = '<span></span><i><b></b></i><em></em>';
		const far = d - depth[opened];
		row.firstChild.textContent = far ? `${far} ${far === 1 ? 'step' : 'steps'}` : 'start';
		one('reach').append(row);
		return {
			all: depth.map((x, i) => (Math.max(x, depth[opened]) === d ? i : -1)).filter((i) => i >= 0),
			bar: row.querySelector('b'),
			n: row.lastChild
		};
	}),
	most = Math.max(...reach.map(({ all }) => all.length));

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
	slider.style.setProperty('--at', (n - 1) / (count - 1));
	for (const { all, bar, n: number } of reach) {
		const some = all.filter((i) => i < n).length;
		bar.style.scale = `${some / most} 1`;
		number.textContent = some;
	}
	judge();
}
/** The search has its answer as soon as it finds a state that breaks the rule. */
function judge() {
	const kind = found > broken ? 'violated' : graph.classList.contains('runs') ? 'searching' : 'paused';
	one('verdict').textContent = { violated: 'Violated', searching: 'Searching', paused: 'Paused' }[kind];
	one('verdict').className = `verdict ${kind}`;
}
/** The value of the slider for somebody who cannot see the drawing. */
function name_slider() {
	const steps = path_to(data, at).flat().join(', ');
	slider.setAttribute(
		'aria-valuetext',
		`${found} of ${count} states found. ${steps || (at ? 'The page has just opened' : 'Nothing has happened yet')}`
	);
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
	one('waits').textContent = mounted && data.open[state] ? ', a request is open' : '';
	one('status').textContent = status;
	one('quantity').textContent = quantity;
	one('charged').textContent = charged;
	one('ghost').className = `ghost n${charged}`;
	one('rule').textContent = charged > 1 ? 'breaks the rule charged <= 1' : 'the rule charged <= 1 holds';
	const said = path_to(data, state);
	one('path').replaceChildren(
		...(said.length ? said : [[state ? 'the page has just opened' : 'nothing has happened yet']]).map(([first, ...rest]) => {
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
	return said;
}
/** For somebody who chose a state and cannot see it. */
function tell(state) {
	const steps = path_to(data, state)
		.map((s) => s.join(', in the same task, '))
		.join('; ');
	one('said').textContent =
		`State ${state + 1}. ${steps || (state ? 'The page has just opened' : 'Nothing has happened yet')}. Charged ${['0 times', 'once', 'twice'][data.charged[state]]}.`;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
function label(text, kind) {
	one('play-label').textContent = text;
	play.dataset.kind = kind;
}
function stop() {
	run++;
	graph.classList.remove('runs');
	judge();
	name_slider();
	label(found === count ? 'Play again' : 'Play', found === count ? 'again' : 'play');
}
/** The button that the next step clicks. */
function tap() {
	const button = [...one('page').querySelectorAll('button')].at(-1);
	button?.classList.add('tap');
}
async function start(from, asked = true) {
	const mine = ++run;
	let last = 0;
	one('said').textContent = '';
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
			// The page and the variables of the newest state, as often as one can follow.
			if (now - last > 280 && part < 1) {
				last = now;
				let newest = found - 1;
				while (newest > opened && data.gone[newest]) newest--;
				look(Math.max(newest, opened));
			}
			if (part < 1) requestAnimationFrame(frame);
			else done();
		};
		requestAnimationFrame(frame);
	});
	if (mine !== run) return;
	stage.classList.add('told');
	look(opened);
	await wait(700);
	for (const state of bug) {
		if (mine !== run) return;
		tap();
		await wait(650);
		if (mine !== run) return;
		look(state);
		await wait(1300);
	}
	if (mine !== run) return;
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
	start(found === count ? 1 : found);
});
slider.addEventListener('input', () => {
	graph.classList.remove('runs');
	one('said').textContent = '';
	grow(+slider.value + 1);
	// Once the bug is found, it is what there is to see.
	look(Math.min(+slider.value, broken));
	stage.classList.toggle('told', found > broken);
	stop();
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
	look(i);
	tell(i);
});

// Where all of it is on the screen as the page opens, it plays once by itself. Otherwise the end is shown, and it waits to be played.
// It never starts for somebody who asked for less motion.
look(at);
grow(count);
stop();
stage.classList.add('told');
if (!calm.matches && !scrollY && one('play').getBoundingClientRect().bottom <= innerHeight) {
	stage.classList.add('at-once', 'ready');
	stage.classList.remove('told');
	look(opened);
	grow(1);
	label('Play', 'play');
	// So that nothing of the end fades out.
	stage.getBoundingClientRect();
	stage.classList.remove('at-once');
	start(1, false);
} else label('Play', 'play');
stage.classList.add('ready');
addEventListener('beforeprint', () => {
	stop();
	grow(count);
	look(broken);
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
