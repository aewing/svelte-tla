// The globals that test262 needs of whoever runs it.
if ($testing()) {
	const host = {
		evalScript: $anonymous((code) => $evalScript(code)),
		createRealm: $anonymous(() => $newRealm().$262),
		detachArrayBuffer: $anonymous((buffer) => {
			if (!$is(buffer, 'ArrayBuffer')) $typeError('not an ArrayBuffer');
			return $detach(buffer);
		}),
		gc: $anonymous(() => { $refuse('gc'); }),
		IsHTMLDDA: $undetectable($anonymous(() => null)),
		global: $global()
	};
	$methods($global(), { print(text) { $print(text); } });
	$define($global(), '$262', host, 5);
}
