// A page of its own for a test that makes one.
export class JSDOM {
	constructor(html) {
		const { page, run_script } = globalThis.__host;
		page('about:blank', html, 'text/html', false);
		this.window = { document: globalThis.document, console: globalThis.console, eval: run_script, close() {} };
	}
}
