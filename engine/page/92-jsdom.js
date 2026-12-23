// Svelte's own tests run in jsdom 25 and not in a browser. Where jsdom differs from browsers, a few of them were written to
// what it does. For those tests, and for nothing else, the page here differs in the same way. Every difference is named
// below. Svelte's tests that need a real browser get the page as it is.
if ($setting('harness')) {
	const missing = ['inert', 'webkitdirectory'], own_window = ['matchMedia'];
	const usual = set_of('visibility pointer-events background-color border-top-color border-right-color border-bottom-color border-left-color outline-color caret-color display');
	const dashed = (s) => { let out = ''; for (let i = 0; i < s.length; i++) { const c = $charCode(s, i); out += c >= 65 && c <= 90 ? `-${$char(c + 32)}` : $char(c); } return key_of_float[out] ?? out; }, key_of_float = { __proto__: null, 'css-float': 'float' };
	const like_jsdom = (w) => {
		// Nothing is ever laid out: every box is empty and at the corner.
		const empty = () => 0;
		page.layout = $proxy({ __proto__: null }, { get: (t, what) => (what === 'box' ? () => ({ __proto__: null, x: 0, y: 0, width: 0, height: 0 }) : what === 'computed' ? undefined : what === 'offsetParent' ? () => null : empty) });
		page.media = { __proto__: null, width: 1024, height: 768, 'device-width': 0, 'device-height': 0, resolution: 1, type: 'screen' };
		// Style sheets and scripts are never fetched, and leaving the page does nothing.
		page.never_loads = true;
		page.leave = () => {};
		page.old = { __proto__: null, bare_urls: true, sound_at_once: true, plain_select: true, no_child: "Node can't be inserted in a #text parent." };
		// Its exceptions are errors of another realm than the tests'.
		const error = $make($$ObjectPrototype, 'Plain');
		for (const key of ['name', 'message', 'toString']) $define(error, key, $$ErrorPrototype[key], 5);
		$setProto(DOMException.prototype, error);
		for (const name of missing) for (const F of [HTMLElement, HTMLInputElement]) delete F.prototype[name];
		for (const name of own_window) delete w[name];
		// A style that nobody gave is empty for most properties, and elements outside of the page have one too.
		const given = (e, name) => { for (let x = e; x !== null; x = name === 'color' || inherited_names[name] === true ? parent_element(x) : null) { const v = cascaded(x, name, undefined) ?? browser_style(x, name); if (v !== undefined) return true; } return false; };
		const usual_style = w.getComputedStyle;
		$define(w, 'getComputedStyle', { getComputedStyle(e, pseudo = undefined) {
			const style = $apply(usual_style, w, [e, pseudo]);
			return $proxy(style, { get(t, key) {
				const name = typeof key !== 'string' ? undefined : $indexOf(key, '-', 0) >= 0 ? key : dashed(key);
				if (name === undefined || !known_property(name)) { const v = style[key]; return $isCallable(v) ? (...args) => $apply(v, style, args) : v; }
				if (usual[name] !== true && !given(e, name)) return '';
				return is_connected(e) ? style[key] : computed(e, name);
			} });
		} }.getComputedStyle, 7);
	};
	const host = $global().__host;
	$define(host, 'page', { page(url, html = undefined, type = 'text/html', browser = true) {
		const w = install_page(url, type);
		if (!browser) like_jsdom(w);
		if (html !== undefined) load_page(html, type);
		return w;
	} }.page, 7);
	$define(host, 'drive', { drive(command, ...rest) { return drive(command, rest); } }.drive, 7);
	/** A browser's page gets another document, as with document.write(). */
	$define(host, 'write_page', { write_page(html) { page.document.open(); page.document.write(html); page.document.close(); } }.write_page, 7);
}
