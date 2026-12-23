// Slots: whether it is disposed of, and the list of what to call. An entry is a function without arguments.

function DisposableStack() {
	if (new.target === undefined) $typeError("Constructor DisposableStack requires 'new'");
	return new_stack($protoFrom(new.target, 'DisposableStackPrototype'), 'Disposable Stack');
}
const new_stack = (proto, kind) => make_iterator(proto, kind, false, []);
$$DisposableStackPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(DisposableStack, 0, $$DisposableStackPrototype);
function AsyncDisposableStack() {
	if (new.target === undefined) $typeError("Constructor AsyncDisposableStack requires 'new'");
	return new_stack($protoFrom(new.target, 'AsyncDisposableStackPrototype'), 'Async Disposable Stack');
}
$$AsyncDisposableStackPrototype = $make($$ObjectPrototype, 'Plain');
$constructor(AsyncDisposableStack, 0, $$AsyncDisposableStackPrototype);

const check_stack = (x, kind) => {
	if (!$brand(x, kind)) $typeError(`${$show(x)} is not a ${kind}`);
};
const check_open = (x) => {
	if ($slot(x, 1)) $referenceError('Cannot add values to a disposed stack!');
};
const suppress = (error, suppressed) => {
	const e = make_error(SuppressedError, 'SuppressedErrorPrototype');
	$define(e, 'error', error, 5);
	$define(e, 'suppressed', suppressed, 5);
	return e;
};
const method_of = (x, key) => {
	const f = x[key];
	if (f === undefined || f === null) return undefined;
	if (!$isCallable(f)) $notFunction(f);
	return f;
};

const stack_methods = (kind, proto, async) => ({
	adopt(value, f) {
		check_stack(this, kind);
		check_open(this);
		check_function(f);
		$push($slot(this, 2), () => $call(f, undefined, value));
		return value;
	},
	defer(f) {
		check_stack(this, kind);
		check_open(this);
		check_function(f);
		$push($slot(this, 2), () => $call(f, undefined));
	},
	move() {
		check_stack(this, kind);
		check_open(this);
		const s = new_stack(proto(), kind);
		$setSlot(s, 2, $slot(this, 2));
		$setSlot(this, 2, []);
		$setSlot(this, 1, true);
		return s;
	},
	use(value) {
		check_stack(this, kind);
		check_open(this);
		if (value === undefined || value === null) {
			if (async) $push($slot(this, 2), () => undefined);
			return value;
		}
		if (!$isObject(value)) $typeError(`${$show(value)} is not an object`);
		let f = async ? method_of(value, $$asyncDispose) : undefined,
			plain = false;
		if (f === undefined) {
			f = method_of(value, $$dispose);
			plain = async;
		}
		if (f === undefined) $typeError(`${$show(value)} is not disposable`);
		$push(
			$slot(this, 2),
			plain
				? () => {
						$call(f, value);
					}
				: () => $call(f, value)
		);
		return value;
	},
	get disposed() {
		check_stack(this, kind);
		return $slot(this, 1);
	}
});
$methods(
	$$DisposableStackPrototype,
	stack_methods('Disposable Stack', () => $$DisposableStackPrototype, false)
);
$methods($$DisposableStackPrototype, {
	dispose() {
		check_stack(this, 'Disposable Stack');
		if ($slot(this, 1)) return;
		$setSlot(this, 1, true);
		const list = $slot(this, 2);
		let failed = false,
			error;
		$setSlot(this, 2, []);
		while (list.length > 0)
			try {
				$pop(list)();
			} catch (e) {
				error = failed ? suppress(e, error) : e;
				failed = true;
			}
		if (failed) throw error;
	}
});
$define($$DisposableStackPrototype, $$dispose, $$DisposableStackPrototype.dispose, 5);
$define($$DisposableStackPrototype, $$toStringTag, 'DisposableStack', 4);

$methods(
	$$AsyncDisposableStackPrototype,
	stack_methods('Async Disposable Stack', () => $$AsyncDisposableStackPrototype, true)
);
$methods($$AsyncDisposableStackPrototype, {
	disposeAsync() {
		const p = $make($$PromisePrototype, 'Promise');
		if (!$brand(this, 'Async Disposable Stack')) {
			try {
				check_stack(this, 'Async Disposable Stack');
			} catch (e) {
				$rejectPromise(p, e);
			}
			return p;
		}
		if ($slot(this, 1)) {
			$resolvePromise(p, undefined);
			return p;
		}
		$setSlot(this, 1, true);
		const list = $slot(this, 2);
		$setSlot(this, 2, []);
		(async () => {
			let failed = false,
				error;
			while (list.length > 0)
				try {
					await $pop(list)();
				} catch (e) {
					error = failed ? suppress(e, error) : e;
					failed = true;
				}
			if (failed) $rejectPromise(p, error);
			else $resolvePromise(p, undefined);
		})();
		return p;
	}
});
$define($$AsyncDisposableStackPrototype, $$asyncDispose, $$AsyncDisposableStackPrototype.disposeAsync, 5);
$define($$AsyncDisposableStackPrototype, $$toStringTag, 'AsyncDisposableStack', 4);
