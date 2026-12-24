// What all pages share. Without it, everything on them can still be read and used.
const root = document.documentElement,
	calm = matchMedia('(prefers-reduced-motion: reduce)');

/** A button on each block of commands or code that copies it. */
for (const block of document.querySelectorAll('.code:not(.output)')) {
	const button = document.createElement('button'),
		text = block.querySelector('figcaption span')?.textContent;
	button.type = 'button';
	button.className = 'copy';
	button.innerHTML = '<span>Copy</span>';
	button.setAttribute('aria-label', text ? `Copy ${text}` : 'Copy the commands');
	const say = button.firstChild;
	say.setAttribute('aria-live', 'polite');
	button.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(block.querySelector('code').textContent);
			say.textContent = 'Copied';
		} catch {
			say.textContent = 'Not copied';
		}
		setTimeout(() => (say.textContent = 'Copy'), 2000);
	});
	block.append(button);
}

/** Light or dark, as the system has it until somebody chooses. */
{
	const button = document.querySelector('[data-theme-button]'),
		dark = matchMedia('(prefers-color-scheme: dark)'),
		is_dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches),
		show = () => button.setAttribute('aria-pressed', is_dark());
	button.addEventListener('click', () => {
		root.dataset.theme = is_dark() ? 'light' : 'dark';
		try {
			localStorage.setItem('theme', root.dataset.theme);
		} catch {
			// It then holds for this page only.
		}
		show();
	});
	dark.addEventListener('change', show);
	show();
}

/** Marks the section that is being read. */
const toc = [...document.querySelectorAll('.toc a')];
if (toc.length) {
	const headings = toc.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
	let waits = false;
	const mark = () => {
		waits = false;
		let at = headings.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.25);
		if (scrollY + innerHeight > document.body.scrollHeight - 4) at = headings.length - 1;
		toc.forEach((a, i) => (i === Math.max(at, 0) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
	};
	addEventListener(
		'scroll',
		() => {
			if (!waits) requestAnimationFrame(mark);
			waits = true;
		},
		{ passive: true }
	);
	mark();
}

/** What scrolls into view for the first time comes up a little. What is there at once stays where it is. */
if (!calm.matches && 'IntersectionObserver' in window) {
	const seen = new IntersectionObserver(
		(list) => {
			for (const { isIntersecting, target } of list)
				if (isIntersecting) {
					target.classList.add('in');
					seen.unobserve(target);
				}
		},
		{ rootMargin: '0px 0px -8% 0px' }
	);
	for (const e of document.querySelectorAll('.head, .spec, .then, .bloom, .compare, .bugs, .covers, .last'))
		if (e.getBoundingClientRect().top > innerHeight) {
			e.classList.add('rise');
			seen.observe(e);
		}
}

/** The search box. What it looks through is only loaded when somebody opens it. */
{
	const dialog = document.querySelector('.search'),
		input = dialog.querySelector('input'),
		list = dialog.querySelector('ul'),
		status = dialog.querySelector('[role=status]'),
		base = root.dataset.root;
	let sections;
	const load = async () => {
		sections ??= fetch(`${base}search.json`).then((r) => {
			if (!r.ok) throw new Error(r.status);
			return r.json();
		});
		try {
			return await sections;
		} catch {
			sections = undefined;
			return undefined;
		}
	};
	const open = () => {
		if (dialog.open) return;
		dialog.showModal();
		input.select();
		look();
	};
	const word = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	/** Text in which the words that were looked for are marked. */
	const marked = (text, words) => {
		const out = document.createDocumentFragment();
		if (!words.length) return (out.append(text), out);
		text.split(new RegExp(`(${words.map(word).join('|')})`, 'i')).forEach((part, i) => {
			if (i % 2) {
				const m = document.createElement('mark');
				m.textContent = part;
				out.append(m);
			} else out.append(part);
		});
		return out;
	};
	async function look() {
		const all = await load(),
			words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
		if (!all) return (status.textContent = 'The search could not be loaded.');
		const rate = (s) => {
			let sum = 0;
			for (const w of words) {
				const title = s.title.toLowerCase(),
					page = s.page.toLowerCase(),
					n =
						(title.includes(w) ? 8 : 0) + (page.includes(w) ? (s.title ? 1 : 6) : 0) + (s.text.toLowerCase().includes(w) ? 1 : 0);
				if (!n) return 0;
				sum += n;
			}
			return sum;
		};
		const found = words.length
			? all
					.map((s) => [rate(s), s])
					.filter(([n]) => n)
					.sort((a, b) => b[0] - a[0])
					.map(([, s]) => s)
					.slice(0, 8)
			: all.filter((s) => !s.title);
		list.replaceChildren(
			...found.map((s) => {
				const li = document.createElement('li'),
					a = document.createElement('a'),
					title = document.createElement('strong'),
					from = document.createElement('span'),
					page = document.createElement('small'),
					hit = words.length ? s.text.toLowerCase().indexOf(words[0]) : 0,
					// From the beginning of a word a little before it.
					at = hit > 30 ? s.text.indexOf(' ', hit - 30) + 1 : 0;
				a.href = base + s.url;
				title.append(marked(s.title || s.page, words));
				from.append(marked(`${at ? '… ' : ''}${s.text.slice(at, at + 110)}…`, words));
				if (s.title) page.textContent = s.page;
				a.append(title, page, from);
				li.append(a);
				return li;
			})
		);
		status.textContent = words.length ? (found.length ? `${found.length} found` : 'Nothing found') : '';
	}
	input.addEventListener('input', look);
	const links = () => [...list.querySelectorAll('a')];
	dialog.addEventListener('keydown', (e) => {
		const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
		if (by) {
			e.preventDefault();
			const all = [input, ...links()];
			all[(all.indexOf(document.activeElement) + by + all.length) % all.length].focus();
		} else if (e.key === 'Enter' && document.activeElement === input) {
			e.preventDefault();
			links()[0]?.click();
		}
	});
	dialog.addEventListener('click', (e) => {
		if (e.target === dialog || e.target.closest('a')) dialog.close();
	});
	document.querySelector('[data-find]').addEventListener('click', open);
	addEventListener('keydown', (e) => {
		const writes = e.target.closest?.('input:not([type=range]), textarea, select, [contenteditable]');
		if ((e.key === '/' && !writes && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
			e.preventDefault();
			open();
		}
	});
}
