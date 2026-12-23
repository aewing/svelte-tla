// What Svelte's tests use of Playwright. The page is the engine's, as a browser has it, and in the same world as the test.
const { page: open_page, run_script, write_page, drive } = globalThis.__host;

/** Errors in the page come back under the name of what was called. */
const within = async (what, f) => {
	try { return await f(); } catch (e) { throw Object.assign(new Error(`${what}: ${e?.name ?? 'Error'}: ${e?.message ?? e}\n${e?.stack ?? ''}`), { name: what }); }
};
const visible_name = (e) => drive('get_computed_name', e);
class Locator {
	constructor(find) { this.find = find; }
	/** Waits until there is one, as Playwright does. */
	async one() {
		for (let i = 0; i < 500; i++) { const all = this.find(); if (all.length === 1) return all[0]; if (all.length > 1) throw new Error(`${all.length} elements fit`); await new Promise((done) => setTimeout(done, 10)); }
		throw new Error('no element fits');
	}
	locator(selector) { return new Locator(() => this.find().flatMap((e) => [...e.querySelectorAll(selector)])); }
	async click() { await drive('click', await this.one()); }
	async check() { const e = await this.one(); if (!e.checked) await drive('click', e); }
	async uncheck() { const e = await this.one(); if (e.checked) await drive('click', e); }
	async focus() { (await this.one()).focus(); }
	async fill(text) { await drive('fill', await this.one(), text); }
	async selectOption(value) { await drive('select', await this.one(), value); }
	async press(key) { (await this.one()).focus(); await drive('press', key); }
	async textContent() { return (await this.one()).textContent; }
	async innerText() { return (await this.one()).innerText; }
	async inputValue() { return (await this.one()).value; }
	async isChecked() { return (await this.one()).checked; }
	async getAttribute(name) { return (await this.one()).getAttribute(name); }
	async evaluate(f, about) { const e = await this.one(); return within('locator.evaluate', () => f(e, about)); }
	async count() { return this.find().length; }
}
class Page extends Locator {
	keyboard = { press: (key) => drive('press', key), type: (text) => drive('type', text) };
	constructor() { super(() => [document]); }
	/** The page writes to the test's console already. */
	on() {}
	async exposeFunction(name, f) { globalThis[name] = f; }
	evaluate(what, about) { return within('page.evaluate', () => (typeof what === 'string' ? run_script(what) : what(about))); }
	async setContent(html) { write_page(html); }
	getByRole(role, { name } = {}) { return new Locator(() => [...document.querySelectorAll('*')].filter((e) => drive('get_computed_role', e) === role && (name === undefined || visible_name(e).toLowerCase().includes(name.toLowerCase())))); }
	frameLocator(selector) { return new Locator(() => [...document.querySelectorAll(selector)].map((f) => f.contentDocument)); }
	async close() {}
}
export const chromium = { launch: async () => ({ newPage: async () => { open_page('about:blank', '', 'text/html', true); return new Page(); }, close: async () => {} }) };
