// The globals that test262 needs of whoever runs it.
function AbstractModuleSource() {
	$typeError('Abstract class AbstractModuleSource not directly constructable');
}
$$AbstractModuleSourcePrototype = $make($$ObjectPrototype, 'Plain');
$constructor(AbstractModuleSource, 0, $$AbstractModuleSourcePrototype);
if ($testing()) {
	$methods($$AbstractModuleSourcePrototype, {
		get [Symbol.toStringTag]() {
			return undefined;
		}
	});
	const host = {
		evalScript: $anonymous((code) => $evalScript(code)),
		createRealm: $anonymous(() => $newRealm().$262),
		detachArrayBuffer: $anonymous((buffer) => {
			if (!$is(buffer, 'ArrayBuffer')) $typeError('not an ArrayBuffer');
			return $detach(buffer);
		}),
		gc: $anonymous(() => {
			$refuse('gc');
		}),
		IsHTMLDDA: $undetectable($anonymous(() => null)),
		get agent() {
			$refuse('shared-memory');
		},
		global: $global(),
		AbstractModuleSource
	};
	$methods($global(), {
		print(text) {
			$print(text);
		}
	});
	$define($global(), '$262', host, 5);
}
