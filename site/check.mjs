// node check.mjs [FOLDER] [BASE]: fails if a built page has a link that goes nowhere, or loads something from elsewhere.
// Links to files of this repository on GitHub are looked up in this checkout. Other addresses outside the site are not asked.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { slug } from './slug.js';

const main = 'https://github.com/aewing/svelte-tla/blob/main/';
const published = 'https://aewing.github.io/svelte-tla/';
const unescape = (s) =>
	s
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');

/** The anchors that GitHub gives a Markdown file. */
function anchors(text) {
	const found = new Set(),
		used = new Map();
	for (const [, heading] of text.replace(/^```.*?^```/gms, '').matchAll(/^#{1,6} +(.+?)(?: +#+)?$/gm)) {
		const id = slug(heading.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')),
			n = used.get(id) ?? 0;
		used.set(id, n + 1);
		found.add(n ? `${id}-${n}` : id);
	}
	return found;
}

export function check(folder, base, repository) {
	const problems = [],
		pages = new Map(),
		linked = new Set(['index.html', '404.html']);
	const files = readdirSync(folder, { recursive: true }).filter((f) => statSync(join(folder, f)).isFile());
	for (const file of files.filter((f) => f.endsWith('.html'))) {
		const html = readFileSync(join(folder, file), 'utf8'),
			ids = [...html.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
		for (const id of new Set(ids))
			if (ids.filter((other) => other === id).length > 1) problems.push(`${file}: two elements have the id ${id}`);
		pages.set(file, { html, ids: new Set(ids) });
	}
	if (!pages.size) problems.push(`${folder}: no pages`);

	/** The file that an address on the site stands for, or nothing. */
	const file_at = (path) => {
		const file = path.endsWith('/') || path === '' ? `${path}index.html` : path;
		return files.includes(file) ? file : undefined;
	};
	const look_up = (from, url, loads) => {
		if (url.startsWith(main)) {
			const [path, anchor] = url.slice(main.length).split('#'),
				file = join(repository, decodeURI(path));
			if (!existsSync(file)) return problems.push(`${from}: ${path} is not in the repository`);
			if (anchor && !anchors(readFileSync(file, 'utf8')).has(anchor)) problems.push(`${from}: ${path} has no heading #${anchor}`);
			return;
		}
		const site = new URL(base, 'https://site.invalid'),
			to = new URL(url, new URL(from.replace(/index\.html$/, ''), site));
		if (to.origin !== site.origin) {
			if (loads) problems.push(`${from}: loads ${url} from elsewhere`);
			else if (to.protocol !== 'https:') problems.push(`${from}: ${url} is not https`);
			return;
		}
		if (!to.pathname.startsWith(site.pathname)) return problems.push(`${from}: ${url} is outside ${base}`);
		const file = file_at(decodeURI(to.pathname.slice(site.pathname.length)));
		if (!file) return problems.push(`${from}: ${url} is not there`);
		if (file !== from && from !== 'search.json') linked.add(file);
		const anchor = decodeURIComponent(to.hash.slice(1));
		if (anchor && !pages.get(file)?.ids.has(anchor)) problems.push(`${from}: ${url} has no such anchor`);
	};

	for (const [file, { html }] of pages) {
		// Pictures for other sites have a whole address, which is right for the published site only.
		for (const [, url] of html.matchAll(/<meta property="og:image" content="([^"]*)"/g))
			if (!url.startsWith(published) || !files.includes(url.slice(published.length)))
				problems.push(`${file}: ${url} is not there`);
		for (const [tag, name] of html.matchAll(/<([a-z]\w*)\b[^>]*>/g)) {
			// This is only the address by which other sites know the page. A browser does not load it.
			if (tag.startsWith('<link rel="canonical"')) continue;
			for (const [, attribute, value] of tag.matchAll(/\s(href|src|srcset|poster|data|action)="([^"]*)"/g))
				look_up(file, unescape(value), name !== 'a' || attribute !== 'href');
		}
	}
	for (const file of files.filter((f) => f.endsWith('.css'))) {
		for (const [, , url] of readFileSync(join(folder, file), 'utf8').matchAll(/(?:url\(|@import\s+)(['"]?)([^'")]+)\1/g))
			if (!url.startsWith('data:')) look_up(file, url, true);
	}
	// Where the search box leads.
	if (files.includes('search.json'))
		for (const { url } of JSON.parse(readFileSync(join(folder, 'search.json'), 'utf8')))
			look_up('search.json', base + url, false);
	for (const file of pages.keys()) if (!linked.has(file)) problems.push(`${file}: no page links to it`);
	return { problems, pages: pages.size };
}

if (import.meta.main) {
	const folder = resolve(process.argv[2] ?? '_site'),
		base = process.argv[3] ?? '/';
	const { problems, pages } = check(folder, base, join(import.meta.dirname, '..'));
	for (const problem of problems) console.log(problem);
	console.log(`${relative(process.cwd(), folder)}: ${pages} pages under ${base}, ${problems.length} problems`);
	process.exitCode = problems.length ? 1 : 0;
}
