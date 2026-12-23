// Opens one page of the web platform tests. Only the gate's own runs have this.

if ($setting('harness')) {
	const harness = $global().__host, ask = harness.ask;
	const open_test = (job) => {
		const { url } = $parseJson(job, false).value ?? $parseJson(job, false), site = 'http://web-platform.test:8000';
		const got = ask('page'), kind = ends_with(got.file, '.xhtml') || ends_with(got.file, '.xht') ? 'application/xhtml+xml' : ends_with(got.file, '.svg') ? 'image/svg+xml' : ends_with(got.file, '.xml') ? 'application/xml' : 'text/html';
		const w = install_page(site + url, kind);
		page.load = (address) => { const u = parse_url(address); return u.scheme === 'data' ? $refuse('network') : u.scheme === 'blob' ? $refuse('network') : ask('text', url_path(u)); };
		delete w.__host;
		$define(w, 'print', { print(line = undefined) { $print(line); } }.print, 7);
		$define(w, 'drive', { drive(command, ...rest) { return drive(command, rest); } }.drive, 7);
		load_page(got.text, kind);
	};
	$define(harness, 'open', open_test, 7);
}
