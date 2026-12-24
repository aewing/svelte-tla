const is_promise = (p) => $is(p, 'Promise');

/** The two functions that settle a promise. Only the first call of either does something. */
function resolvers(promise) {
	let done = false;
	return {
		__proto__: null,
		resolve: $anonymous((value) => {
			if (done) return;
			done = true;
			$resolvePromise(promise, value);
		}),
		reject: $anonymous((error) => {
			if (done) return;
			done = true;
			$rejectPromise(promise, error);
		})
	};
}

$$ThenJob = (promise, thenable, then) => {
	const { resolve, reject } = resolvers(promise);
	try {
		$call(then, thenable, resolve, reject);
	} catch (e) {
		reject(e);
	}
};
/** Is told of each `import.meta`. A page adds to it. */
$$MetaMade = (meta, url) => {};
/** The address of the module that the file at `from` calls `name`, or '', or why there is none. */
$$FindModule = (name, from, why) => '';
/** The text of a module that the page itself made, or undefined. */
$$TextOfModule = (address, kind) => undefined;
/** Makes the style sheet that a module of type css gives. Only a page has them. */
$$SheetOf = (s, url) => $refuse('modules of type css');
/** Another module is asked for by code. A page puts its own rules here. */
let before_import = () => {};
$$ImportLater = (promise, module) => {
	before_import();
	start_timer(() => $finishImport(promise, module), 0, [], false);
};
$$ImportDone = (done, promise, module) => {
	$then(
		done,
		() => $resolvePromise(promise, $namespace(module)),
		(e) => $rejectPromise(promise, e)
	);
};

function Promise(executor) {
	if (new.target === undefined) $typeError("Promise constructor cannot be invoked without 'new'");
	if (!$isCallable(executor)) $typeError(`Promise resolver ${$show(executor)} is not a function`);
	const promise = $make($protoFrom(new.target, 'PromisePrototype'), 'Promise'),
		{ resolve, reject } = resolvers(promise);
	try {
		executor(resolve, reject);
	} catch (e) {
		reject(e);
	}
	return promise;
}
$$Promise = Promise;
$$PromisePrototype = $make($$ObjectPrototype, 'Plain');
$constructor(Promise, 1, $$PromisePrototype);

/** A promise that some constructor made, with the functions that settle it. */
function capability(C) {
	if (!$isConstructor(C)) $typeError(`${$show(C)} is not a constructor`);
	const c = { __proto__: null, promise: undefined, resolve: undefined, reject: undefined };
	c.promise = new C(
		$anonymous((resolve, reject) => {
			if (c.resolve !== undefined || c.reject !== undefined)
				$typeError('Promise executor has already been invoked with non-undefined arguments');
			c.resolve = resolve;
			c.reject = reject;
		})
	);
	if (!$isCallable(c.resolve) || !$isCallable(c.reject)) $typeError('Promise resolve or reject function is not callable');
	return c;
}

function promise_resolve(C, x) {
	if (is_promise(x) && x.constructor === C) return x;
	const c = capability(C);
	$call(c.resolve, undefined, x);
	return c.promise;
}

function species(o, usual) {
	const C = o.constructor;
	if (C === undefined) return usual;
	if (!$isObject(C)) $typeError('The .constructor property is not an object');
	const S = C[$$species];
	if (S === undefined || S === null) return usual;
	if (!$isConstructor(S)) $typeError('object.constructor[Symbol.species] is not a constructor');
	return S;
}

$methods($$PromisePrototype, {
	then(kept, broken) {
		if (!is_promise(this)) $typeError(`Method Promise.prototype.then called on incompatible receiver ${$show(this)}`);
		const C = species(this, Promise);
		if (!$isCallable(kept)) kept = undefined;
		if (!$isCallable(broken)) broken = undefined;
		if (C === Promise) {
			const p = $make($$PromisePrototype, 'Promise');
			$then(this, kept, broken, p);
			return p;
		}
		const c = capability(C);
		$then(this, kept, broken, c.promise, c.resolve, c.reject);
		return c.promise;
	},
	catch(broken) {
		return $toObject(this) && this.then(undefined, broken);
	},
	finally(callback) {
		if (!$isObject(this)) $typeError('Promise.prototype.finally called on non-object');
		const C = species(this, Promise);
		if (!$isCallable(callback)) return this.then(callback, callback);
		return this.then(
			$anonymous((value) => promise_resolve(C, callback()).then($anonymous(() => value))),
			$anonymous((error) =>
				promise_resolve(C, callback()).then(
					$anonymous(() => {
						throw error;
					})
				)
			)
		);
	}
});
$define($$PromisePrototype, $$toStringTag, 'Promise', 4);

/** What all, allSettled, any and race have in common. `each` gets the promise of an item and its number. `end` is called
 *  once there are no more items. */
function combine(C, items, each, end) {
	const c = capability(C);
	try {
		const resolve = C.resolve;
		if (!$isCallable(resolve)) $typeError('Promise resolve or reject function is not callable');
		let i = 0;
		for (const x of items) {
			// V8 has no room for more.
			if (i === 2097150 && end !== undefined) $rangeError('Too many elements passed to Promise.all');
			each($call(resolve, C, x), i++, c);
		}
		end?.(c);
	} catch (e) {
		$call(c.reject, undefined, e);
	}
	return c.promise;
}

/** Collects one value per item, and settles the whole once the last is there. */
function collector(finish) {
	const values = [];
	let left = 1;
	return {
		__proto__: null,
		add(i, wrap = (x) => x, called = { __proto__: null, done: false }) {
			return $anonymous((x) => {
				if (called.done) return;
				called.done = true;
				values[i] = wrap(x);
				if (--left === 0) return finish(values);
			});
		},
		expect(i) {
			left++;
			$define(values, i, undefined, 7);
		},
		end() {
			if (--left === 0) finish(values);
		}
	};
}

$methods(
	Promise,
	{
		all(items) {
			let all;
			return combine(
				this,
				items,
				(p, i, c) => {
					all ??= collector((values) => $call(c.resolve, undefined, values));
					all.expect(i);
					p.then(all.add(i), c.reject);
				},
				(c) => {
					(all ??= collector((values) => $call(c.resolve, undefined, values))).end();
				}
			);
		},
		allSettled(items) {
			let all;
			return combine(
				this,
				items,
				(p, i, c) => {
					all ??= collector((values) => $call(c.resolve, undefined, values));
					all.expect(i);
					const called = { __proto__: null, done: false };
					p.then(
						all.add(i, (value) => ({ status: 'fulfilled', value }), called),
						all.add(i, (reason) => ({ status: 'rejected', reason }), called)
					);
				},
				(c) => {
					(all ??= collector((values) => $call(c.resolve, undefined, values))).end();
				}
			);
		},
		any(items) {
			let all;
			const fail = (c) => (errors) => {
				const e = make_error(AggregateError, 'AggregateErrorPrototype', 'All promises were rejected');
				$define(e, 'errors', errors, 5);
				$call(c.reject, undefined, e);
			};
			return combine(
				this,
				items,
				(p, i, c) => {
					all ??= collector(fail(c));
					all.expect(i);
					p.then(c.resolve, all.add(i));
				},
				(c) => {
					(all ??= collector(fail(c))).end();
				}
			);
		},
		race(items) {
			return combine(this, items, (p, i, c) => {
				p.then(c.resolve, c.reject);
			});
		},
		reject(error) {
			if (!$isObject(this)) $typeError('PromiseResolve called on non-object');
			const c = capability(this);
			$call(c.reject, undefined, error);
			return c.promise;
		},
		resolve(value) {
			if (!$isObject(this)) $typeError('PromiseResolve called on non-object');
			return promise_resolve(this, value);
		},
		try(callback, ...args) {
			if (!$isObject(this)) $typeError('Promise.try called on non-object');
			let value;
			try {
				value = $apply(callback, undefined, args);
			} catch (e) {
				const c = capability(this);
				$call(c.reject, undefined, e);
				return c.promise;
			}
			return promise_resolve(this, value);
		},
		withResolvers() {
			const { promise, resolve, reject } = capability(this);
			return { promise, resolve, reject };
		},
		get [$$species]() {
			return this;
		}
	},
	{ try: 1 }
);

// An asynchronous iterator around a plain one. Slots: the iterator and its next method.

const from_sync = $make($$AsyncIteratorPrototype, 'Plain');
$$AsyncFromSync = (it, next) => make_iterator(from_sync, 'Async-from-Sync Iterator', it, next);

/** Settles `p` with the result of a plain iterator, once its value is there. If that fails, `it` is closed. As in V8, it is
 *  closed too if it did not even give a result. */
function continue_sync(result, p, it) {
	try {
		let done, value, inner;
		try {
			done = !!result.done;
			value = result.value;
		} catch (e) {
			if (it !== undefined) close_quietly(it);
			throw e;
		}
		try {
			inner = promise_resolve(Promise, value);
		} catch (e) {
			if (!done && it !== undefined) close_quietly(it);
			throw e;
		}
		$then(
			inner,
			(v) => ({ value: v, done }),
			done || it === undefined
				? undefined
				: (e) => {
						close_quietly(it);
						throw e;
					},
			p
		);
	} catch (e) {
		$rejectPromise(p, e);
	}
	return p;
}
$methods(from_sync, {
	next(value) {
		const p = $make($$PromisePrototype, 'Promise'),
			it = $slot(this, 1);
		let r;
		try {
			r = $count(arguments) ? $call($slot(this, 2), it, value) : $call($slot(this, 2), it);
			if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
		} catch (e) {
			close_quietly(it);
			$rejectPromise(p, e);
			return p;
		}
		return continue_sync(r, p, it);
	},
	return(value) {
		const p = $make($$PromisePrototype, 'Promise'),
			it = $slot(this, 1);
		let r;
		try {
			const f = it.return;
			if (f === undefined || f === null) {
				$resolvePromise(p, { value, done: true });
				return p;
			}
			r = $count(arguments) ? $call(f, it, value) : $call(f, it);
			if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
		} catch (e) {
			$rejectPromise(p, e);
			return p;
		}
		return continue_sync(r, p);
	},
	throw(error) {
		const p = $make($$PromisePrototype, 'Promise'),
			it = $slot(this, 1);
		let r;
		try {
			const f = it.throw;
			if (f === undefined || f === null) {
				const close = it.return;
				if (close !== undefined && close !== null) {
					const closed = $call(close, it);
					if (!$isObject(closed)) $typeError(`Iterator result ${$show(closed)} is not an object`);
				}
				$typeError("The iterator does not provide a 'throw' method.");
			}
			try {
				r = $count(arguments) ? $call(f, it, error) : $call(f, it);
				if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
			} catch (e) {
				close_quietly(it);
				throw e;
			}
		} catch (e) {
			$rejectPromise(p, e);
			return p;
		}
		return continue_sync(r, p, it);
	}
});
