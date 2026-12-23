// Opens one page of the web platform tests. Only the gate's own runs have this.

if ($setting('harness')) {
	const harness = $global().__host, ask = harness.ask;
	const open_test = (job) => {
		const { url } = $parseJson(job, false).value ?? $parseJson(job, false);
		const got = ask('page'), kind = ends_with(got.file, '.xhtml') || ends_with(got.file, '.xht') ? 'application/xhtml+xml' : ends_with(got.file, '.svg') ? 'image/svg+xml' : ends_with(got.file, '.xml') ? 'application/xml' : 'text/html';
		const w = install_page(url, kind), own = origin_text(parse_url(url));
		// Everything but the files of the page's own site takes a server.
		page.answers = (u, method) => {
			const f = method === 'GET' && origin_text(u) === own ? ask('file', url_path(u), u.query) : null;
			return f === null || f.server ? null : { __proto__: null, status: 200, type: f.type, bytes: f.bytes, text: f.bytes === undefined ? f.text : undefined };
		};
		page.load = (address) => {
			const u = parse_url(address);
			if (u.scheme === 'data' || u.scheme === 'blob') { const a = ask_address(u, 'GET'); return a === undefined ? null : body_text(a); }
			if (origin_text(u) !== own) $refuse('network');
			const f = ask('file', url_path(u), u.query);
			return f === null ? null : f.server ? $refuse('network') : f.text;
		};
		if (got.server) $refuse('network');
		delete w.__host;
		$define(w, 'gate_print', { gate_print(line = undefined) { $print(line); } }.gate_print, 7);
		$define(w, 'gate_drive', { gate_drive(command, ...rest) { return drive(command, rest); } }.gate_drive, 7);
		load_page(got.text, kind);
	};
	$define(harness, 'open', open_test, 7);
}
