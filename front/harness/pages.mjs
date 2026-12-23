// The files of one web platform test as a project: { page, url, root, replace }, as gates/page/judge.mjs describes them.
// There is no server beyond them.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { types } from '../../gates/page/chrome.mjs';
import { has_headers, needs_server } from '../../gates/page/template.mjs';

export class PageTests {
	constructor(job) { this.job = job; this.path = new URL(job.url).pathname; }
	/** What is at a path of the page's own site, or null. `server` says that it takes the suite's own server. */
	file(path, query = '') {
		const { page, root, replace } = this.job;
		let plain;
		try { plain = decodeURIComponent(path); } catch { return null; }
		const file = path === this.path ? page : replace[plain] ?? join(root, normalize(plain)), type = types[extname(path === this.path ? file : plain)] ?? 'application/octet-stream';
		const server = (needs_server(file) && !replace[plain]) || has_headers(root, plain, type) || /(^|&)pipe=/.test(query ?? '');
		if (!existsSync(file) || !statSync(file).isFile()) return server ? { server } : null;
		const data = readFileSync(file), text = data.toString();
		return { server, type, file, text, bytes: Buffer.from(text).equals(data) ? undefined : [...data] };
	}
	async answer(what, [path, query]) { return { value: what === 'page' ? this.file(this.path) : this.file(path, query) }; }
	find() { return undefined; }
	read(path) { return this.file(new URL(path, this.job.url).pathname)?.text; }
}
