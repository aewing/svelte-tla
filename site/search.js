/** What the search box looks through: each section of each page, with its address and its text. */
const plain = (html) =>
	html
		.replace(/<svg.*?<\/svg>/gs, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#(x?)([\da-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();

/** Other words that people look for, and the section that answers them. */
const also = {
	'supported/#versions': 'macOS Windows WSL Docker arm64 platform requirements',
	'supported/#size': 'performance speed slow fast time limit state explosion',
	'supported/#the-clock': 'timeout setTimeout Date.now debounce',
	'supported/#how-far-to-trust-a-result': 'sound soundness false positive proof',
	'supported/#events': 'drag and drop double click right click context menu scroll touch swipe',
	'contributing/#who-wrote-this': 'author licence license MIT',
	'start/#1-install': 'npm download package setup',
	'start/#6-your-own-component': 'CI continuous integration GitHub Actions pipeline exit code',
	'specs/#temporal': 'fairness liveness eventually always',
	'supported/#refused': 'fetch network canvas layout',
	'verdicts/#options': 'cli flags command line',
	'specs/#props': 'mock fetch API server'
};

/** In the order of the menu, and with the group that a page is in there. */
export function index(results, nav) {
	const found = [],
		order = nav.flatMap((group) => group.pages.map((page) => ({ url: page.url, group: group.title }))),
		at = ({ url }) => order.findIndex((page) => page.url === url),
		pages = results.toSorted((a, b) => at(a) - at(b));
	for (const { url, content } of pages) {
		const title = /<h1[^>]*>(.*?)<\/h1>/s.exec(content ?? '')?.[1];
		// The first page is an overview of the others.
		if (!title || url === '/' || url === '/404.html') continue;
		const main = content
			.slice(content.indexOf('<h1'), content.indexOf('</main>'))
			.replace(/<nav.*?<\/nav>|<details class="contents".*?<\/details>|<figure class="code output.*?<\/figure>/gs, '');
		for (const section of main.split(/(?=<h2 )/)) {
			const id = /^<h2 id="([^"]+)"/.exec(section)?.[1],
				heading = /^<h[12][^>]*>(.*?)<\/h[12]>/s.exec(section);
			const to = url.slice(1) + (id ? `#${id}` : '');
			found.push({
				url: to,
				also: also[to] ?? '',
				group: order.find((page) => page.url === url)?.group ?? '',
				page: plain(title),
				title: id ? plain(heading[1]) : '',
				text: plain(section.slice(heading[0].length)).slice(0, 2400)
			});
		}
	}
	for (const to of Object.keys(also))
		if (!found.some(({ url }) => url === to)) throw new Error(`the search has words for ${to}, which is gone`);
	return found;
}
