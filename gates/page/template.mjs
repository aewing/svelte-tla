// The addresses of pages, and files that the suite's own server fills in before it sends them. Where that needs no more
// than the page's address, it is done here, so that such a page does not need the server.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ports = { http: ['8000', '8001'], https: ['8443', '8444'] },
	names = { '': '', www: 'www.', www1: 'www1.', www2: 'www2.', nonexistent: 'nonexistent.' };
const hosts = { '': 'web-platform.test', alt: 'not-web-platform.test' };

/** Where the suite serves a page. A name with .https. in it asks for a secure address. */
export const address = (url) =>
	`${/\.(https|serviceworker)\./.test(url.split(/[?#]/)[0]) ? `https://${hosts['']}:${ports.https[0]}` : `http://${hosts['']}:${ports.http[0]}`}${url}`;

const html = (s) =>
	s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
/** The text with its gaps filled, or null if that takes the real server. */
export function fill(text, page) {
	const at = new URL(page),
		location = {
			scheme: at.protocol.slice(0, -1),
			server: at.origin,
			host: at.host,
			hostname: at.hostname,
			port: at.port,
			path: at.pathname + at.search,
			pathname: at.pathname,
			query: at.search
		};
	let known = true;
	const unknown = () => {
			known = false;
			return '';
		},
		own = (o, k) => (Object.hasOwn(o, k) ? o[k] : unknown());
	const filled = text.replace(/\{\{([^{}]*)\}\}/g, (_, inside) => {
		const [, name, ...keys] = /^\s*(\w+)(?:\[([^\]]*)\])?(?:\[([^\]]*)\])?\s*$/.exec(inside) ?? [];
		if (name === 'host') return hosts[''];
		if (name === 'domains') return own(names, keys[0]) + hosts[''];
		if (name === 'hosts') return own(names, keys[1]) + own(hosts, keys[0]);
		if (name === 'ports') return own(own(ports, keys[0]), keys[1]);
		if (name === 'location') return html(own(location, keys[0]));
		if (name === 'GET' && at.searchParams.has(keys[0])) return html(at.searchParams.get(keys[0]));
		return unknown();
	});
	return known ? filled : null;
}

/** Files that only the suite's own server can give: programs, whole answers, and templates that were not filled in. */
export const needs_server = (path) => /\.(py|asis)$|\.sub\.[^/]*$/.test(path);
/** Whether the suite's server sends the file at this path with headers that can change what the page does. */
export function has_headers(root, path, type) {
	const script = path.replace(/\.(any|window|worker)(\.[\w-]+)*\.html$/, '.$1.js');
	return [
		`${path}.headers`,
		`${path}.sub.headers`,
		`${script}.headers`,
		`${script}.sub.headers`,
		join(path, '../__dir__.headers')
	].some(
		(p) =>
			existsSync(join(root, p)) &&
			readFileSync(join(root, p), 'utf8')
				.split('\n')
				.some((line) => {
					const [, name, value] = /^([^:]+):\s*(.*?)\s*$/.exec(line) ?? [];
					// These only say how long to keep a file, or let other origins have it.
					return (
						name &&
						!/^(cache-control|access-control-[\w-]+|cross-origin-resource-policy|timing-allow-origin)$/i.test(name) &&
						!(/^content-type$/i.test(name) && value.toLowerCase().replace(/;\s*charset="?utf-8"?$/, '') === type)
					);
				})
	);
}

/** The templates that a page names, and those they name in turn, filled in. The result maps addresses to texts. */
export function templates(suite, url, text, found = {}) {
	for (const [name] of text.matchAll(/[\w./-]+\.sub\.\w+/g)) {
		const path = new URL(name, address(url)).pathname,
			file = join(suite, path);
		if (Object.hasOwn(found, path) || !existsSync(file)) continue;
		const filled = fill(readFileSync(file, 'utf8'), address(path));
		if (filled === null) continue;
		found[path] = filled;
		templates(suite, path, filled, found);
	}
	return found;
}
