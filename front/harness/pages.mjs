// The files of one web platform test as a project: { page, url, root, replace }, as gates/page/judge.mjs describes them.
// There is no server beyond them.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { types } from '../../gates/page/chrome.mjs';
import { has_headers, needs_server } from '../../gates/page/template.mjs';

const scripts = new Set(
	'application/ecmascript application/javascript application/x-ecmascript application/x-javascript text/ecmascript text/javascript text/javascript1.0 text/javascript1.1 text/javascript1.2 text/javascript1.3 text/javascript1.4 text/javascript1.5 text/jscript text/livescript text/x-ecmascript text/x-javascript'.split(
		' '
	)
);
/** Whether a file of this type can be a module of a kind. */
const fits = (type, kind) =>
	kind === 'text' ||
	(kind === 'json'
		? /^(application|text)\/json$|^[^/]+\/[^/]+\+json$/.test(type)
		: kind === 'css'
			? type === 'text/css'
			: scripts.has(type));
/** The bytes in a text such as 'a%20b'. */
const unescaped = (s) =>
	Buffer.concat(s.split(/(%[0-9a-f]{2})/i).map((part, i) => (i % 2 ? Buffer.from(part.slice(1), 'hex') : Buffer.from(part))));

export class PageTests {
	constructor(job) {
		this.job = job;
		this.path = new URL(job.url).pathname;
	}
	/** What is at a path of the page's own site, or null. `server` says that it takes the suite's own server. */
	file(path, query = '') {
		const { page, root, replace } = this.job;
		let plain;
		try {
			plain = decodeURIComponent(path);
		} catch {
			return null;
		}
		const file = path === this.path ? page : (replace[plain] ?? join(root, normalize(plain))),
			type = types[extname(path === this.path ? file : plain)] ?? 'application/octet-stream';
		const server = (needs_server(file) && !replace[plain]) || has_headers(root, plain, type) || /(^|&)pipe=/.test(query ?? '');
		if (!existsSync(file) || !statSync(file).isFile()) return server ? { server } : null;
		const data = readFileSync(file),
			text = data.toString();
		return { server, type, file, text, bytes: Buffer.from(text).equals(data) ? undefined : [...data] };
	}
	async answer(what, [path, query]) {
		return { value: what === 'page' ? this.file(this.path) : this.file(path, query) };
	}
	/** The address of a module, by the name that the module at `from` gives it. */
	find(name, from) {
		if (/^\.{0,2}\//.test(name)) return URL.parse(name, from)?.href;
		return URL.parse(name)?.href;
	}
	/** The text of a module, or undefined if there is none that a page may run. */
	read(path, kind) {
		const url = new URL(path),
			no = (what) => {
				throw Object.assign(new Error(`refused: ${what}`), { refused: true });
			};
		if (url.protocol === 'data:') {
			const parts = /^data:([^,;]*)([^,]*),(.*)$/s.exec(url.href.replace(/#.*/s, ''));
			if (!parts || !fits(parts[1].trim().toLowerCase() || 'text/plain', kind)) return undefined;
			let bytes = unescaped(parts[3]);
			if (/; *base64 *$/i.test(parts[2])) {
				try {
					bytes = Buffer.from(atob(bytes.toString('latin1')), 'latin1');
				} catch {
					return undefined;
				}
			}
			return bytes.toString().replace(/^\ufeff/, '');
		}
		// The engine knows what the page itself made.
		if (url.protocol === 'blob:') return undefined;
		// Nothing else can be fetched.
		if (!/^https?:$/.test(url.protocol)) return undefined;
		if (url.origin !== new URL(this.job.url).origin) no('network');
		const f = this.file(url.pathname, url.search.slice(1));
		if (f?.server) no('network');
		return f && fits(f.type, kind) ? f.text.replace(/^\ufeff/, '') : undefined;
	}
}
