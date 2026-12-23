// The files of one web platform test as a project: { page, url, root, replace }, as gates/page/judge.mjs describes them.
// There is no server beyond them.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { types } from '../../gates/page/chrome.mjs';
import { has_headers, needs_server } from '../../gates/page/template.mjs';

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
			const [, type, base64, data] = /^data:([^,;]*)[^,]*?(;base64)?,(.*)$/s.exec(path) ?? [];
			if (
				type !== (kind === 'json' ? 'application/json' : 'text/javascript') &&
				!(kind === 'module' && type === 'application/javascript')
			)
				return undefined;
			return base64 ? Buffer.from(decodeURIComponent(data), 'base64').toString() : decodeURIComponent(data);
		}
		if (url.protocol === 'blob:') no('modules from blobs');
		if (url.origin !== new URL(this.job.url).origin) no('network');
		const f = this.file(url.pathname, url.search.slice(1));
		if (f?.server) no('network');
		return f?.type === (kind === 'json' ? 'application/json' : 'text/javascript') ? f.text.replace(/^\ufeff/, '') : undefined;
	}
}
