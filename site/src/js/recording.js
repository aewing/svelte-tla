// The recording on the page about results: three pictures from Chrome, one after each step.
for (const box of document.querySelectorAll('[data-recording]')) {
	const shots = [...box.querySelectorAll('img')],
		steps = [...box.querySelectorAll('[data-shot]')],
		play = box.querySelector('[data-play]'),
		label = play.querySelector('[data-label]'),
		press = box.querySelector('.press'),
		said = document.createElement('p');
	said.className = 'sr';
	said.role = 'status';
	box.append(said);
	let run = 0;
	const show = (n) => {
		shots.forEach((shot, i) => {
			shot.classList.toggle('on', i === n);
			shot.ariaHidden = i !== n;
		});
		steps.forEach((step, i) => step.setAttribute('aria-pressed', i === n));
		said.textContent = [...steps[n].children].map((part) => part.textContent.trim()).join('. ');
	};
	const name = (text, kind) => {
		label.textContent = text;
		play.dataset.kind = kind;
	};
	const stop = () => {
		run++;
		press.classList.remove('now');
		name('Play', 'play');
	};
	const wait = (ms) => new Promise((done) => setTimeout(done, ms));
	play.addEventListener('click', async () => {
		if (play.dataset.kind === 'pause') return stop();
		const mine = ++run;
		name('Stop', 'pause');
		show(0);
		for (let n = 1; n < shots.length; n++) {
			await wait(900);
			if (mine !== run) return;
			press.classList.add('now');
			await wait(600);
			if (mine !== run) return;
			press.classList.remove('now');
			show(n);
		}
		await wait(300);
		if (mine === run) name('Play again', 'again');
	});
	for (const step of steps) {
		step.disabled = false;
		step.addEventListener('click', () => {
			stop();
			show(+step.dataset.shot);
		});
	}
	name('Play', 'play');
	play.hidden = false;
	box.classList.add('ready');
}
