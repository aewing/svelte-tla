// The files of one web platform test as a project: { page, url, root, replace }, as gates/page/judge.mjs describes them.
// There is no server beyond them.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';

export class PageTests {
	constructor(job) { this.job = job; }
	/** The text at a path of the page's own site, or null. */
	text(path) {
		const { page, url, root, replace } = this.job;
		let plain;
		try { plain = decodeURIComponent(path.split(/[?#]/)[0]); } catch { return null; }
		const file = plain === url.split(/[?#]/)[0] ? page : replace[plain] ?? join(root, normalize(plain));
		return existsSync(file) && statSync(file).isFile() ? readFileSync(file, 'utf8') : null;
	}
	async answer(what, [path]) { return { value: what === 'page' ? { text: this.text(this.job.url), file: this.job.page } : this.text(path) }; }
	find() { return undefined; }
	read(path) { return this.text(new URL(path, 'http://web-platform.test/').pathname) ?? undefined; }
}
