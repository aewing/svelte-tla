// Timers and the console, and what becomes of errors that nobody catches.

/** What waits for the clock, the next one first: { id, at, f, args, every, context }. Of two for the same time, the older goes first. */
const timers = [];
/** What only ever counts up, by `$next`, is watched in a search: states are the same if such numbers are in the same order. */
let timer_count = 0;
/** Told of errors that nobody caught, and of promises that were not kept and that nobody asked about. */
let on_error = (error) => {};
/** What is done with such an error. A page asks its window first. */
let report_uncaught = (error) => on_error(error);
let on_rejection = (promise, reason) => {};

/** How many timers in a row started one another, of those that wait for less than 4 ms. After five they wait that long. */
let nesting = 0;
/** Whether what runs came with the clock. That can be late, so nobody knows when exactly a timer from there starts. */
let by_clock = false;
/** The first one of the timers that led to what runs, if it came with the clock. */
let root_timer;
/**
 * Which others of its time a timer comes after. The rounds of an interval are due at whole lengths from its start, so if a timer
 * starts together with one of them, that order stays the same for each round to come.
 */
function starts_after(at, repeats) {
	let after;
	for (let i = 0; i < timers.length; i++) {
		const t = timers[i];
		if (t.start === undefined || t.at <= at) continue;
		if (t.every > 0 ? (t.at - at) % t.every === 0 : repeats && t.at - t.wait === at) $push((after ??= []), t.start);
	}
	return after;
}
function comes_after(b, a) {
	if (b.after === undefined || a.start === undefined) return false;
	for (let i = 0; i < b.after.length; i++) if (b.after[i] === a.start) return true;
	return false;
}
function insert_timer(timer) {
	let i = timers.length;
	before_wait(timer);
	$push(timers, timer);
	while (i > 0 && (timers[i - 1].at > timer.at || (timers[i - 1].at === timer.at && comes_after(timers[i - 1], timer)))) {
		timers[i] = timers[i - 1];
		i--;
	}
	timers[i] = timer;
}
/** A search puts something here that hears of each timer. */
let before_wait = () => {};
/** Whether text may run later. A page puts its own rules here. */
let before_timer = (f, name) => {
	$toStr(f);
	return true;
};
/** `own` timers are those of the program. It cannot stop the others, whatever number it gives. */
function start_timer(f, delay, args, repeats, own = false) {
	// Text is run as code.
	if (!$isCallable(f)) {
		if (!before_timer(f, repeats ? 'setInterval' : 'setTimeout')) return 0;
		$refuse('eval');
	}
	let wait = $max($toNumber(delay) | 0, 0);
	const level = own && wait < 4 ? $min(nesting + 1, 6) : undefined,
		// Whoever starts one that the program knows nothing of only wants to stop that one.
		id = own ? (timer_count = $next(timer_count, 1)) : { __proto__: null };
	const every = repeats ? $max(wait, 1) : 0;
	if (level === 6) wait = 4;
	const after = own ? starts_after($now(), repeats) : undefined;
	insert_timer({
		__proto__: null,
		id,
		at: $now() + wait,
		f,
		args,
		every,
		context: $context(),
		wait,
		level,
		start: own ? { __proto__: null } : undefined,
		after,
		exact: own && !by_clock,
		root: own && by_clock ? root_timer : undefined
	});
	return id;
}
function stop_timer(id) {
	let to = 0;
	for (let i = 0; i < timers.length; i++) if (timers[i].id !== id) timers[to++] = timers[i];
	$setLength(timers, to);
}
/** Pages set this to look whether somebody waits for what nobody declared. */
let before_time_passes;
/** Pages set this to look at what the last task left, before the clock moves or everything rests. */
let before_rest;
/** Whether a task ran that `before_rest` has not looked after. */
let task_ran = true;
/** Does what is next, and moves the clock to its time. Gives false if nothing waits. */
$$NextTask = () => {
	if (timers.length === 0 || timers[0].at > $now()) before_rest?.();
	if (timers.length === 0) return false;
	const timer = $shift(timers);
	if (timer.at > $now()) {
		before_time_passes?.();
		$setNow(timer.at);
	}
	nesting = timer.level ?? 0;
	by_clock = true;
	root_timer = typeof timer.id !== 'number' ? undefined : (timer.root ?? timer.id);
	if (timer.every) {
		const level = timer.level === undefined ? undefined : $min(nesting + 1, 6),
			wait = level === 6 ? $max(timer.every, 4) : timer.every;
		insert_timer({
			__proto__: null,
			id: timer.id,
			at: $now() + wait,
			f: timer.f,
			args: timer.args,
			every: timer.every,
			context: timer.context,
			wait,
			level,
			start: timer.start,
			after: timer.after,
			exact: timer.exact,
			root: timer.root
		});
	}
	$setContext(timer.context);
	task_ran = true;
	try {
		$apply(timer.f, $global(), timer.args);
	} catch (e) {
		report_uncaught(e);
	}
	$setContext(undefined);
	return true;
};
$$Uncaught = (error) => report_uncaught(error);
/** `handled` tells that somebody asks after all about a promise that this was told about before. */
$$Unhandled = (promise, reason, handled = false) => {
	if (!handled) on_rejection(promise, reason);
};

// What runs first runs a little after the start.
const started = $now() - 1,
	console = { __proto__: { __proto__: $$ObjectPrototype } };
for (const name of ['debug', 'error', 'info', 'log', 'warn', 'dir', 'dirxml', 'table', 'trace', 'group', 'groupCollapsed']) {
	// As in Node, a group's heading is written by whatever `log` is by then.
	const method =
		name === 'group' || name === 'groupCollapsed'
			? (...list) => {
					if ($setting('harness')) $apply(console.log, console, list);
					else $note(name, list);
				}
			: (...list) => {
					$note(name, list);
				};
	$name(method, name);
	$define(console, name, method, 7);
}
$methods(console, {
	groupEnd() {},
	clear() {},
	count(label) {},
	countReset(label) {},
	assert(condition, ...list) {
		if (!condition) $note('assert', list);
	},
	time(label) {},
	timeLog(label) {},
	timeEnd(label) {}
});

const task_functions = {
	setTimeout(handler, timeout = undefined, ...args) {
		return start_timer(handler, timeout, args, false, true);
	},
	setInterval(handler, timeout = undefined, ...args) {
		return start_timer(handler, timeout, args, true, true);
	},
	clearTimeout(id = undefined) {
		const n = $whole(id);
		if (n > 0) stop_timer(n);
	},
	clearInterval(id = undefined) {
		const n = $whole(id);
		if (n > 0) stop_timer(n);
	},
	queueMicrotask(callback) {
		check_function(callback);
		$job(() => {
			callback();
		});
	},
	reportError(e) {
		report_uncaught(e);
	}
};
