// What all pages share. Without it, everything on them can still be read and used.
const root = document.documentElement;

/** A button on each block of commands or code that copies it. */
for (const block of document.querySelectorAll('.code:not(.output)')) {
	const button = document.createElement('button'),
		text = block.querySelector('figcaption span')?.textContent;
	button.type = 'button';
	button.className = 'copy';
	button.innerHTML =
		'<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path class="sheets" d="M7.5 7V4.5h8v8H13M4.5 7.5h8v8h-8Z"/><path class="tick" d="m4.5 10.5 3.5 3.5 7.5-8"/><path class="cross" d="m5 5 10 10M15 5 5 15"/></svg><span>Copy</span>';
	// Without a title, the first line says which one it is.
	const code = block.querySelector('code').textContent.trim();
	button.setAttribute('aria-label', `Copy ${text ?? code.split('\n')[0]}`);
	const say = button.lastChild,
		done = document.createElement('span');
	done.className = 'sr';
	done.role = 'status';
	button.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(block.dataset.copy ?? code);
			say.textContent = done.textContent = 'Copied';
			button.classList.add('done');
		} catch {
			say.textContent = done.textContent = 'Not copied';
			button.classList.add('failed');
		}
		setTimeout(() => {
			say.textContent = 'Copy';
			done.textContent = '';
			button.classList.remove('done', 'failed');
		}, 2000);
	});
	block.append(button, done);
}

/** On a small screen a long listing on the first page begins folded. */
for (const fold of document.querySelectorAll('.fold')) {
	const button = document.createElement('button'),
		all = `Show all ${fold.querySelectorAll('.line').length} lines`;
	button.type = 'button';
	button.className = 'unfold';
	button.textContent = all;
	button.ariaExpanded = false;
	button.addEventListener('click', () => {
		const open = fold.classList.toggle('open');
		button.ariaExpanded = open;
		button.textContent = open ? 'Show less' : all;
		if (!open) fold.scrollIntoView({ block: 'nearest' });
	});
	fold.querySelector('.code').append(button);
}

/** Code and tables can be reached with the keyboard, but only where they have to be scrolled. */
{
	const boxes = document.querySelectorAll('pre[tabindex], .table[tabindex]'),
		seen = new ResizeObserver((all) => {
			for (const { target } of all) {
				const scrolls = target.scrollWidth > target.clientWidth;
				target.toggleAttribute('tabindex', scrolls);
				if (scrolls) target.tabIndex = 0;
				if (target.localName !== 'pre') continue;
				target.toggleAttribute('role', scrolls);
				target.toggleAttribute('aria-label', scrolls);
				if (!scrolls) continue;
				target.role = 'group';
				target.ariaLabel = 'Code that can be scrolled';
			}
		});
	for (const box of boxes) seen.observe(box);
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
		// All of it changes at once, and no part of it slowly.
		root.classList.add('at-once');
		root.dataset.theme = is_dark() ? 'light' : 'dark';
		requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('at-once')));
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
		toc.forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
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
	/** Whether a word of the text begins with this. */
	const starts = (text, w) => new RegExp(`(^|[^\\p{L}])${word(w)}`, 'iu').test(text);
	const word = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	/** Where it is in a text, at the beginning of a word if there is such a place. */
	const place = (text, w) => {
		const at = text.search(new RegExp(`(?<![\\p{L}])${word(w)}`, 'iu'));
		return at < 0 ? text.toLowerCase().indexOf(w) : at;
	};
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
		// A heading counts most, then the title of a page, and then how often a text has the word, for its length.
		const rate = (s) => {
			let sum = 0;
			for (const w of words) {
				const has = (text, much) => (starts(text, w) ? much : w.length > 2 && text.toLowerCase().includes(w) ? much / 3 : 0),
					times = s.text.match(new RegExp(`(^|[^\\p{L}])${word(w)}`, 'giu'))?.length ?? 0,
					n =
						has(s.title, 12) +
						has(s.page, s.title ? 1 : 9) +
						has(s.also, 5) +
						(times ? 1 + Math.min(4, (times * 400) / (s.text.length + 200)) : has(s.text, 1));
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
					hit = words.length && !nothing ? Math.max(place(s.text, words[0]), 0) : 0,
					// From the beginning of a word a little before it.
					at = hit > 30 ? s.text.indexOf(' ', hit - 30) + 1 : 0,
					said = s.text.slice(at, at + 110),
					more = at + 110 < s.text.length;
				li.role = 'presentation';
				a.role = 'option';
				a.id = `found-${i}`;
				a.tabIndex = -1;
				a.href = base + s.url;
				title.append(marked(s.title || s.page, words));
				from.append(marked(`${at ? '… ' : ''}${more ? `${said.replace(/[\s.,:;]+$/, '')} …` : said}`, words));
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
		input.setAttribute('aria-expanded', !!shown.length);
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
	const find = document.querySelector('[data-find]');
	find.addEventListener('click', open);
	if (/Mac|iP/.test(navigator.platform)) find.querySelector('kbd').textContent = '⌘ K';
	addEventListener('keydown', (e) => {
		if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			open();
		}
	});
}
