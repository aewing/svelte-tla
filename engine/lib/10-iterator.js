function Iterator() {
	if (new.target === undefined || new.target === Iterator) $typeError('Abstract class Iterator not directly constructable');
	return $make($protoFrom(new.target, 'IteratorPrototype'), 'Plain');
}
$constructor(Iterator, 0, $$IteratorPrototype);

/** Two properties that act as if they were plain ones, for programs that assign to them on an object below. */
function weird_property(key, value) {
	const read = $anonymous(() => value),
		write = {
			set(x) {
				if (!$isObject(this)) $typeError('Iterator.prototype setter called on non-object');
				if (this === $$IteratorPrototype) $typeError('Cannot assign to this property on Iterator.prototype');
				if ($getOwn(this, key) === undefined) $define(this, key, x, 7);
				else this[key] = x;
			}
		}.set;
	const name = typeof key === 'symbol' ? `[${$description(key)}]` : key;
	$name(read, `get ${name}`);
	$name(write, `set ${name}`);
	$delete($$IteratorPrototype, key);
	$accessor($$IteratorPrototype, key, read, write);
}

// Each helper is a generator of the library's own. Slots: that generator, whether it was started, and what to close.

function make_helper(steps, close_all) {
	return make_iterator($$IteratorHelperPrototype, 'Iterator Helper', steps, false, close_all);
}
$$IteratorHelperPrototype = $make($$IteratorPrototype, 'Plain');
const check_helper = (x, what) => {
	if (!$brand(x, 'Iterator Helper'))
		$typeError(`Method Iterator Helper.prototype.${what} called on incompatible receiver ${$show(x)}`);
};
$methods($$IteratorHelperPrototype, {
	next() {
		check_helper(this, 'next');
		$setSlot(this, 2, true);
		return $resume($slot(this, 1), undefined, 0);
	},
	return() {
		check_helper(this, 'return');
		const steps = $slot(this, 1);
		if (!$slot(this, 2)) {
			// It has not begun, so it cannot clean up by itself.
			$setSlot(this, 2, true);
			$resume(steps, undefined, 2);
			$slot(this, 3)();
			return { value: undefined, done: true };
		}
		return $resume(steps, undefined, 2);
	}
});
$define($$IteratorHelperPrototype, $$toStringTag, 'Iterator Helper', 4);

/** Runs something that may throw. If it does, `it` is closed. */
const guarded = (it, f) => {
	try {
		return f();
	} catch (e) {
		close_quietly(it);
		throw e;
	}
};
const check_iterable = (x, what) => {
	if (!$isObject(x)) $typeError(`Iterator.prototype.${what} called on non-object`);
};
/** Checks a callback that has to be a function. The iterator is closed if it is not. */
const check_callback = (it, f) => {
	if (!$isCallable(f)) guarded(it, () => $notFunction(f));
};

/** An iterator for something that may be an iterator itself. */
function flatten_iterator(x, strings) {
	if (!$isObject(x) && !(strings && typeof x === 'string'))
		$typeError(`Iterator.${strings ? 'from' : 'prototype.flatMap'} called on non-object`);
	const f = x[$$iterator];
	if (f !== undefined && f !== null && !$isCallable(f)) $notFunction(f);
	const it = f === undefined || f === null ? x : $call(f, x);
	if (!$isObject(it)) $typeError(`${$show(it)} is not an object`);
	return { __proto__: null, it, next: it.next };
}

function* map_steps(it, next, f) {
	for (let i = 0; ; i++) {
		const x = step(it, next);
		if (x === DONE) return;
		const y = guarded(it, () => f(x, i));
		let on = false;
		try {
			yield y;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}
function* filter_steps(it, next, f) {
	for (let i = 0; ; i++) {
		const x = step(it, next);
		if (x === DONE) return;
		if (!guarded(it, () => f(x, i))) continue;
		let on = false;
		try {
			yield x;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}
function* take_steps(it, next, left) {
	for (;;) {
		if (left === 0) {
			close(it);
			return;
		}
		if (left !== Infinity) left--;
		const x = step(it, next);
		if (x === DONE) return;
		let on = false;
		try {
			yield x;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}
function* drop_steps(it, next, left) {
	for (; left > 0; left--) {
		// The values that are left out are not read.
		const r = $call(next, it);
		if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
		if (r.done) return;
	}
	for (;;) {
		const x = step(it, next);
		if (x === DONE) return;
		let on = false;
		try {
			yield x;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}
function* flat_steps(it, next, f) {
	for (let i = 0; ; i++) {
		const x = step(it, next);
		if (x === DONE) return;
		const inner = guarded(it, () => flatten_iterator(f(x, i), false));
		for (;;) {
			const y = guarded(it, () => step(inner.it, inner.next));
			if (y === DONE) break;
			let on = false;
			try {
				yield y;
				on = true;
			} finally {
				if (!on) {
					guarded(it, () => close(inner.it));
					close(it);
				}
			}
		}
	}
}
function* chunk_steps(it, next, size) {
	let part = [];
	for (;;) {
		const x = step(it, next);
		if (x === DONE) {
			if (part.length > 0) yield part;
			return;
		}
		$push(part, x);
		if (part.length < size) continue;
		const full = part;
		part = [];
		let on = false;
		try {
			yield full;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}
function* window_steps(it, next, size, partial) {
	let part = [];
	for (;;) {
		const x = step(it, next);
		if (x === DONE) {
			if (partial && part.length > 0 && part.length < size) yield part;
			return;
		}
		if (part.length === size) {
			const rest = [];
			for (let i = 1; i < size; i++) $push(rest, part[i]);
			part = rest;
		}
		$push(part, x);
		if (part.length < size) continue;
		const full = [];
		for (let i = 0; i < size; i++) $push(full, part[i]);
		let on = false;
		try {
			yield full;
			on = true;
		} finally {
			if (!on) close(it);
		}
	}
}

/** The limit of take and drop. */
const limit_of = (it, x) =>
	guarded(it, () => {
		const n = $toNumber(x);
		if (n !== n) $rangeError(`${$show(x)} must be positive`);
		const i = $toInteger(n);
		if (i < 0) $rangeError(`${$show(x)} must be positive`);
		if (i > max_length && i !== Infinity) $rangeError(`${$show(x)} is too large`);
		return i;
	});
const size_of = (it, x) =>
	guarded(it, () => {
		if (!is_whole(x)) $typeError(`${$show(x)} is not a whole number`);
		if (x < 1 || x > 4294967295) $rangeError(`${x} must be between 1 and 4294967295`);
		return x;
	});

$methods(
	$$IteratorPrototype,
	{
		map(f) {
			check_iterable(this, 'map');
			check_callback(this, f);
			return make_helper(map_steps(this, this.next, f), () => close(this));
		},
		filter(f) {
			check_iterable(this, 'filter');
			check_callback(this, f);
			return make_helper(filter_steps(this, this.next, f), () => close(this));
		},
		take(limit) {
			check_iterable(this, 'take');
			const n = limit_of(this, limit);
			return make_helper(take_steps(this, this.next, n), () => close(this));
		},
		drop(limit) {
			check_iterable(this, 'drop');
			const n = limit_of(this, limit);
			return make_helper(drop_steps(this, this.next, n), () => close(this));
		},
		flatMap(f) {
			check_iterable(this, 'flatMap');
			check_callback(this, f);
			return make_helper(flat_steps(this, this.next, f), () => close(this));
		},
		chunks(size) {
			check_iterable(this, 'chunks');
			const n = size_of(this, size);
			return make_helper(chunk_steps(this, this.next, n), () => close(this));
		},
		windows(size, undersized) {
			check_iterable(this, 'windows');
			const n = size_of(this, size);
			if (undersized === undefined) undersized = 'only-full';
			if (undersized !== 'only-full' && undersized !== 'allow-partial')
				guarded(this, () => $typeError(`${$show(undersized)} is not 'only-full' or 'allow-partial'`));
			return make_helper(window_steps(this, this.next, n, undersized === 'allow-partial'), () => close(this));
		},
		reduce(f, first) {
			check_iterable(this, 'reduce');
			check_callback(this, f);
			const next = this.next;
			let sum = first,
				i = 0;
			if ($count(arguments) < 2) {
				sum = step(this, next);
				if (sum === DONE) $typeError('Reduce of a done iterator with no initial value');
				i = 1;
			}
			for (; ; i++) {
				const x = step(this, next);
				if (x === DONE) return sum;
				sum = guarded(this, () => f(sum, x, i));
			}
		},
		toArray() {
			check_iterable(this, 'toArray');
			const next = this.next,
				out = [];
			for (let x = step(this, next); x !== DONE; x = step(this, next)) $push(out, x);
			return out;
		},
		forEach(f) {
			check_iterable(this, 'forEach');
			check_callback(this, f);
			const next = this.next;
			for (let x = step(this, next), i = 0; x !== DONE; x = step(this, next), i++) {
				const y = x,
					k = i;
				guarded(this, () => f(y, k));
			}
		},
		some(f) {
			check_iterable(this, 'some');
			check_callback(this, f);
			const next = this.next;
			for (let x = step(this, next), i = 0; x !== DONE; x = step(this, next), i++) {
				const y = x,
					k = i;
				if (guarded(this, () => f(y, k))) {
					close(this);
					return true;
				}
			}
			return false;
		},
		every(f) {
			check_iterable(this, 'every');
			check_callback(this, f);
			const next = this.next;
			for (let x = step(this, next), i = 0; x !== DONE; x = step(this, next), i++) {
				const y = x,
					k = i;
				if (!guarded(this, () => f(y, k))) {
					close(this);
					return false;
				}
			}
			return true;
		},
		find(f) {
			check_iterable(this, 'find');
			check_callback(this, f);
			const next = this.next;
			for (let x = step(this, next), i = 0; x !== DONE; x = step(this, next), i++) {
				const y = x,
					k = i;
				if (guarded(this, () => f(y, k))) {
					close(this);
					return y;
				}
			}
		},
		includes(value, skipped) {
			check_iterable(this, 'includes');
			let left = 0;
			if (skipped !== undefined)
				left = guarded(this, () => {
					if (skipped !== Infinity && skipped !== -Infinity && !is_whole(skipped))
						$typeError('skippedElements argument must be undefined or an integer');
					if (skipped < 0 || (skipped > max_length && skipped !== Infinity)) $rangeError(`${skipped} must be positive`);
					return skipped;
				});
			const next = this.next;
			for (let x = step(this, next); x !== DONE; x = step(this, next)) {
				if (left > 0) {
					left--;
					continue;
				}
				if ($sameValueZero(x, value)) {
					close(this);
					return true;
				}
			}
			return false;
		},
		join(between) {
			check_iterable(this, 'join');
			between = between === undefined ? ',' : guarded(this, () => `${between}`);
			const next = this.next;
			let out = '',
				first = true;
			for (let x = step(this, next); x !== DONE; x = step(this, next)) {
				if (!first) out += between;
				first = false;
				const y = x;
				if (y !== undefined && y !== null) out += guarded(this, () => `${y}`);
			}
			return out;
		},
		[$$dispose]() {
			const f = this.return;
			if (f !== undefined && f !== null) $call(f, this);
		}
	},
	{ reduce: 1, includes: 1, join: 1, windows: 1 }
);
weird_property($$toStringTag, 'Iterator');
weird_property('constructor', Iterator);
$methods($$AsyncIteratorPrototype, {
	[$$asyncDispose]() {
		const p = $make($$PromisePrototype, 'Promise');
		try {
			const f = this.return;
			if (f === undefined || f === null) $resolvePromise(p, undefined);
			else $then(promise_resolve(Promise, $call(f, this)), () => undefined, undefined, p);
		} catch (e) {
			$rejectPromise(p, e);
		}
		return p;
	}
});

// Iterators around others

$$WrapForValidIteratorPrototype = $make($$IteratorPrototype, 'Plain');
$methods($$WrapForValidIteratorPrototype, {
	next() {
		if (!$brand(this, 'Wrapped Iterator')) $typeError(`next method called on incompatible receiver ${$show(this)}`);
		return $call($slot(this, 2), $slot(this, 1));
	},
	return() {
		if (!$brand(this, 'Wrapped Iterator')) $typeError(`return method called on incompatible receiver ${$show(this)}`);
		const it = $slot(this, 1),
			f = it.return;
		return f === undefined || f === null ? { value: undefined, done: true } : $call(f, it);
	}
});

function* concat_steps(parts) {
	for (let i = 0; i < parts.length; i++) {
		const it = $call(parts[i].f, parts[i].x);
		if (!$isObject(it)) $typeError(`${$show(it)} is not an object`);
		const next = it.next;
		for (let x = step(it, next); x !== DONE; x = step(it, next)) {
			let on = false;
			try {
				yield x;
				on = true;
			} finally {
				if (!on) close(it);
			}
		}
	}
}

/** Closes all iterators that are open, the last first. The first error counts. */
function close_all(list, failed, error) {
	for (let i = list.length - 1; i >= 0; i--) {
		if (list[i] === undefined) continue;
		if (failed) close_quietly(list[i].it);
		else
			try {
				close(list[i].it);
			} catch (e) {
				failed = true;
				error = e;
			}
	}
	if (failed) throw error;
}

function* zip_steps(iters, mode, padding, finish) {
	const open = [],
		n = iters.length;
	for (let i = 0; i < n; i++) $push(open, iters[i]);
	if (n === 0) return;
	for (;;) {
		const out = [];
		for (let i = 0; i < n; i++) {
			let x;
			if (open[i] === undefined) x = padding[i];
			else {
				try {
					x = step(open[i].it, open[i].next);
				} catch (e) {
					open[i] = undefined;
					close_all(open, true, e);
				}
				if (x === DONE) {
					open[i] = undefined;
					if (mode === 'shortest') {
						close_all(open, false);
						return;
					}
					if (mode === 'strict') {
						if (i !== 0)
							try {
								$typeError('Iterators have different lengths');
							} catch (e) {
								close_all(open, true, e);
							}
						for (let k = 1; k < n; k++) {
							let r;
							try {
								r = $call(open[k].next, open[k].it);
								if (!$isObject(r)) $typeError(`Iterator result ${$show(r)} is not an object`);
								r = !!r.done;
							} catch (e) {
								open[k] = undefined;
								close_all(open, true, e);
							}
							if (r) open[k] = undefined;
							else
								try {
									$typeError('Iterators have different lengths');
								} catch (e) {
									close_all(open, true, e);
								}
						}
						return;
					}
					let left = false;
					for (let k = 0; k < n; k++) if (open[k] !== undefined) left = true;
					if (!left) return;
					x = padding[i];
				}
			}
			$push(out, x);
		}
		let on = false;
		try {
			yield finish(out);
			on = true;
		} finally {
			if (!on) close_all(open, false);
		}
	}
}

function zip_options(options) {
	if (options !== undefined && !$isObject(options)) $typeError(`${$show(options)} is not an object`);
	let mode = options === undefined ? undefined : options.mode,
		padding;
	if (mode === undefined) mode = 'shortest';
	if (mode !== 'shortest' && mode !== 'longest' && mode !== 'strict') $typeError(`${$show(mode)} is not a mode`);
	if (mode === 'longest') {
		padding = options.padding;
		if (padding !== undefined && !$isObject(padding)) $typeError(`${$show(padding)} is not an object`);
	}
	return { __proto__: null, mode, padding };
}

$methods(
	Iterator,
	{
		from(x) {
			const { it, next } = flatten_iterator(x, true);
			return $ordinaryInstance(Iterator, it) ? it : make_iterator($$WrapForValidIteratorPrototype, 'Wrapped Iterator', it, next);
		},
		concat(...items) {
			const parts = [];
			for (let i = 0; i < items.length; i++) {
				const x = items[i];
				if (!$isObject(x)) $typeError(`${$show(x)} is not an object`);
				const f = x[$$iterator];
				if (!$isCallable(f)) $typeError(`${$show(x)} is not iterable`);
				$push(parts, { __proto__: null, x, f });
			}
			return make_helper(concat_steps(parts), () => {});
		},
		zip(iterables, options) {
			if (!$isObject(iterables)) $typeError(`${$show(iterables)} is not an object`);
			const { mode, padding: given } = zip_options(options),
				iters = [],
				padding = [];
			const f = iterables[$$iterator];
			if (!$isCallable(f)) $typeError(`${$show(iterables)} is not iterable`);
			const input = $call(f, iterables);
			if (!$isObject(input)) $typeError(`${$show(input)} is not an object`);
			const next = input.next;
			for (;;) {
				let x;
				try {
					x = step(input, next);
				} catch (e) {
					close_all(iters, true, e);
				}
				if (x === DONE) break;
				try {
					$push(iters, flatten_iterator(x, false));
				} catch (e) {
					const all = [{ __proto__: null, it: input }];
					for (let i = 0; i < iters.length; i++) $push(all, iters[i]);
					close_all(all, true, e);
				}
			}
			if (mode === 'longest') {
				if (given === undefined) for (let i = 0; i < iters.length; i++) $push(padding, undefined);
				else {
					let it,
						step_on,
						using = true;
					try {
						const g = given[$$iterator];
						if (!$isCallable(g)) $typeError(`${$show(given)} is not iterable`);
						it = $call(g, given);
						if (!$isObject(it)) $typeError(`${$show(it)} is not an object`);
						step_on = it.next;
						for (let i = 0; i < iters.length; i++) {
							let x;
							if (using) {
								x = step(it, step_on);
								if (x === DONE) {
									using = false;
									x = undefined;
								}
							}
							$push(padding, x);
						}
						if (using) close(it);
					} catch (e) {
						close_all(iters, true, e);
					}
				}
			}
			return make_helper(
				zip_steps(iters, mode, padding, (list) => list),
				() => close_all(iters, false)
			);
		},
		zipKeyed(iterables, options) {
			if (!$isObject(iterables)) $typeError(`${$show(iterables)} is not an object`);
			const { mode, padding: given } = zip_options(options),
				iters = [],
				padding = [],
				keys = [],
				all = $ownKeys(iterables);
			for (let i = 0; i < all.length; i++) {
				try {
					if (!$enumerable(iterables, all[i])) continue;
					const x = iterables[all[i]];
					if (x === undefined) continue;
					$push(keys, all[i]);
					$push(iters, flatten_iterator(x, false));
				} catch (e) {
					close_all(iters, true, e);
				}
			}
			if (mode === 'longest')
				for (let i = 0; i < iters.length; i++) {
					try {
						$push(padding, given === undefined ? undefined : given[keys[i]]);
					} catch (e) {
						close_all(iters, true, e);
					}
				}
			return make_helper(
				zip_steps(iters, mode, padding, (list) => {
					const o = $make(null, 'Plain');
					for (let i = 0; i < keys.length; i++) $define(o, keys[i], list[i], 7);
					return o;
				}),
				() => close_all(iters, false)
			);
		}
	},
	{ concat: 0, zip: 1, zipKeyed: 1 }
);
