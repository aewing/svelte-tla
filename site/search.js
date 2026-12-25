/** What the search box looks through: each section of each page, with its address and its text. */
const plain = (html) =>
	html
		.replace(/<svg.*?<\/svg>/gs, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();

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
			.replace(/<nav.*?<\/nav>|<details class="contents".*?<\/details>/gs, '');
		for (const section of main.split(/(?=<h2 )/)) {
			const id = /^<h2 id="([^"]+)"/.exec(section)?.[1],
				heading = /^<h[12][^>]*>(.*?)<\/h[12]>/s.exec(section);
			found.push({
				url: url.slice(1) + (id ? `#${id}` : ''),
				group: order.find((page) => page.url === url)?.group ?? '',
				page: plain(title),
				title: id ? plain(heading[1]) : '',
				text: plain(section.slice(heading[0].length)).slice(0, 1200)
			});
		}
	}
	return found;
}
