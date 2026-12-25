// What all pages share. Without it, everything on them can still be read and used.
const root = document.documentElement,
	calm = matchMedia('(prefers-reduced-motion: reduce)');

/** A button on each block of commands or code that copies it. */
for (const block of document.querySelectorAll('.code:not(.output)')) {
	const button = document.createElement('button'),
		text = block.querySelector('figcaption span')?.textContent;
	button.type = 'button';
	button.className = 'copy';
	button.innerHTML =
		'<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path class="sheets" d="M7.5 7V4.5h8v8H13M4.5 7.5h8v8h-8Z"/><path class="tick" d="m4.5 10.5 3.5 3.5 7.5-8"/></svg><span>Copy</span>';
	button.setAttribute('aria-label', text ? `Copy ${text}` : 'Copy the commands');
	const say = button.lastChild;
	say.setAttribute('aria-live', 'polite');
	button.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(block.dataset.copy ?? block.querySelector('code').textContent);
			say.textContent = 'Copied';
			button.classList.add('done');
		} catch {
			say.textContent = 'Not copied';
		}
		setTimeout(() => {
			say.textContent = 'Copy';
			button.classList.remove('done');
		}, 2000);
	});
	block.append(button);
}

/** The menu and the list of sections close when somebody goes on. */
for (const menu of document.querySelectorAll('.menu, .contents')) {
	const close = () => (menu.open = false);
	menu.addEventListener('click', (e) => e.target.closest('a') && close());
	if (!menu.matches('.menu')) continue;
	addEventListener('click', (e) => menu.contains(e.target) || close());
	menu.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || !menu.open) return;
		close();
		menu.querySelector('summary').focus();
	});
	menu.addEventListener('focusout', (e) => e.relatedTarget && !menu.contains(e.relatedTarget) && close());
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
	for (const e of document.querySelectorAll('.head, .spec, .then, .bloom, .told, .compare, .bugs, .covers, .trust, .last'))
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
	/** What was loaded, the row that Enter opens, and whether Enter was pressed before there was one. */
	let sections,
		row = 0,
		waiting = false;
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
	const links = () => [...list.querySelectorAll('a')];
	/** The input keeps the focus, and one row is marked. */
	const choose = (n, move = true) => {
		const all = links();
		row = all.length ? (n + all.length) % all.length : 0;
		all.forEach((a, i) => a.setAttribute('aria-selected', i === row));
		if (all.length) input.setAttribute('aria-activedescendant', all[row].id);
		else input.removeAttribute('aria-activedescendant');
		if (move) all[row]?.scrollIntoView({ block: 'nearest' });
	};
	const open = () => {
		if (dialog.open) return;
		waiting = false;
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
		if (!list.children.length) status.textContent = 'Loading';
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
		const nothing = words.length && !found.length,
			shown = nothing ? all.filter((s) => !s.title && ['specs/', 'supported/'].includes(s.url)) : found;
		let group = '';
		list.replaceChildren(
			...shown.flatMap((s, i) => {
				const li = document.createElement('li'),
					a = document.createElement('a'),
					title = document.createElement('strong'),
					from = document.createElement('span'),
					page = document.createElement('small'),
					hit = words.length && !nothing ? s.text.toLowerCase().indexOf(words[0]) : 0,
					// From the beginning of a word a little before it.
					at = hit > 30 ? s.text.indexOf(' ', hit - 30) + 1 : 0;
				li.role = 'presentation';
				a.role = 'option';
				a.id = `found-${i}`;
				a.tabIndex = -1;
				a.href = base + s.url;
				title.append(marked(s.title || s.page, words));
				from.append(marked(`${at ? '… ' : ''}${s.text.slice(at, at + 110)}…`, words));
				if (s.title) page.textContent = s.page;
				a.append(title, page, from);
				li.append(a);
				if (words.length || s.group === group) return [li];
				group = s.group;
				const name = document.createElement('li');
				name.role = 'presentation';
				name.className = 'group';
				name.textContent = group;
				return [name, li];
			})
		);
		status.textContent = !words.length ? '' : nothing ? 'Nothing found. These two pages may help:' : `${found.length} found`;
		dialog.classList.toggle('nothing', !!nothing);
		choose(0, false);
		if (waiting && found.length) links()[0].click();
		waiting = false;
	}
	input.addEventListener('input', look);
	dialog.addEventListener('keydown', (e) => {
		const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
		if (by) {
			e.preventDefault();
			choose(row + by);
		} else if (e.key === 'Escape') {
			// Otherwise the first one only empties the input.
			e.preventDefault();
			dialog.close();
		} else if (e.key === 'Enter' && document.activeElement === input) {
			e.preventDefault();
			if (links().length) links()[row].click();
			else waiting = true;
		}
	});
	list.addEventListener('pointermove', (e) => {
		const at = links().indexOf(e.target.closest('a'));
		if (at >= 0 && at !== row) choose(at, false);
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
