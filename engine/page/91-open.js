// Opens one page of the web platform tests. Only the gate's own runs have this.

if ($setting('harness')) {
	const harness = $global().__host,
		ask = harness.ask;
	const open_test = (job) => {
		const { url } = $parseJson(job, false).value ?? $parseJson(job, false);
		const got = ask('page'),
			kind =
				ends_with(got.file, '.xhtml') || ends_with(got.file, '.xht')
					? 'application/xhtml+xml'
					: ends_with(got.file, '.svg')
						? 'image/svg+xml'
						: ends_with(got.file, '.xml')
							? 'application/xml'
							: 'text/html';
		const w = install_page(url, kind),
			own = origin_text(parse_url(url));
		// An address can ask the suite's server to send a file slowly, or in another way.
		const needs_server = (f, u) => f.server || $indexOf(`&${u.query ?? ''}`, '&pipe=', 0) >= 0;
		// Everything but the files of the page's own site takes a server.
		page.answers = (u, method) => {
			const f = method === 'GET' && origin_text(u) === own ? ask('file', url_path(u), u.query) : null;
			return f === null || needs_server(f, u)
				? null
				: { __proto__: null, status: 200, type: f.type, bytes: f.bytes, text: f.bytes === undefined ? f.text : undefined };
		};
		page.missing = (u) => origin_text(u) === own && ask('file', url_path(u), u.query) === null;
		page.load = (address, encoding = undefined) => {
			const u = parse_url(address);
			if (u.scheme === 'data' || u.scheme === 'blob') {
				const a = ask_address(u, 'GET');
				return a === undefined ? null : body_text(a);
			}
			if (origin_text(u) !== own) $refuse('network');
			const f = ask('file', url_path(u), u.query);
			return f === null
				? null
				: f.server
					? $refuse('network')
					: f.bytes === undefined || encoding === undefined
						? f.text
						: decode_bytes(encoding, f.bytes, false, false);
		};
		if (got.server) $refuse('network');
		delete w.__host;
		$define(
			w,
			'gate_print',
			{
				gate_print(line = undefined) {
					$print(line);
					// Some pages never come to rest. With the results there, a little more time shows whether they come twice.
					if ($indexOf(text(line), '{"harness":', 0) >= 0) start_timer(() => $setLength(timers, 0), 50, [], false);
				}
			}.gate_print,
			7
		);
		$define(
			w,
			'gate_drive',
			{
				gate_drive(command, ...rest) {
					return drive(command, rest);
				}
			}.gate_drive,
			7
		);
		// Where the model can do as Chrome does and as the others do, this makes it do as Chrome.
		$define(
			w,
			'gate_like_chrome',
			{
				gate_like_chrome() {
					page.tells_leaving = page.new_items = true;
					page.tells_failed = false;
				}
			}.gate_like_chrome,
			7
		);
		// Without a declaration, Chrome takes pages from the network to be in windows-1252.
		const b = got.bytes ?? [],
			mark = marked_encoding(b) ?? ($charCode(got.text, 0) === 0xfeff ? 'utf-8' : undefined);
		const encoding = mark ?? (kind === 'text/html' ? (declared_encoding(got.text) ?? 'windows-1252') : 'utf-8');
		page.document.$encoding = known_encoding(encoding);
		load_page(encoding === 'utf-8' ? got.text : decode_bytes(encoding, got.bytes ?? bytes_of(got.text), false, false), kind);
	};
	$define(harness, 'open', open_test, 7);
}
