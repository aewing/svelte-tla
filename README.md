# Svelte TLA

**Formal verification for Svelte.** Write down what must always be true of a component. `svelte-tla check` tries every order of
clicks, keys, replies, timers and prop changes, on Svelte's own compiler and runtime. You get `Verified`, or the exact steps
that break your rule, played back in Chrome.

Documentation: <https://aewing.github.io/svelte-tla/>

## A bug it finds

This checkout ignores a second click while a payment is being sent. It looks right.

```ts
async function pay() {
	if (status === 'sending') return;
	status = 'sending';
	try {
		status = (await submit(total)) ? 'done' : 'failed';
	} catch {
		status = 'failed';
	}
}
```

The rule: a customer is never charged twice.

```ts
import { settles, spec } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
	// What the server may do. It can also charge the card
	// and then lose the connection before it answers.
	props: {
		submit: settles({
			ok: [true, false],
			error: ['offline', 'answer lost']
		})
	},

	// Count what was really charged.
	ghost: { charged: 0 },
	on: {
		'submit.ok': (ghost, accepted) => {
			if (accepted) ghost.charged += 1;
		},
		'submit.error': (ghost, reason) => {
			if (reason === 'answer lost') ghost.charged += 1;
		}
	},

	// What must always be true.
	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged <= 1
	}
});
```

```
$ npx svelte-tla check src/Checkout.spec.ts
✗ Violated  src/Checkout.spec.ts

  ✗ neverChargedTwice

  1. click <button> Pay 5
     in the same task, submit fails: answer lost
  2. click <button> Pay 5
     in the same task, submit answers: true

Chrome/159.0.8154.112 does the same, step by step.
106 states, 259 steps.
```

The first payment went through and only its answer was lost. The page offers "Pay" again, and the customer pays twice.

![The states of the checkout as dots, and the way to the one in which the customer is charged twice](site/src/images/share.png)

On the [first page of the documentation](https://aewing.github.io/svelte-tla/) you can run this search and try the checkout yourself.

Give the order a number, stop it from changing once it was sent, and check again:

```
$ npx svelte-tla check src/Fixed.spec.ts
✓ Verified  src/Fixed.spec.ts

  ✓ neverChargedTwice
  ✓ thanksForWhatWasCharged
  ✓ no error is thrown
  ✓ the page always shows the current values
  ✓ nothing is left behind after unmounting

Every order of steps was tried: 1,183 states, 3,421 steps.

Tried:     clicks, mouse moves, keys, typing, answers, timers, frames, changed props, unmounting
Not tried: the page moving under a mouse that stays still, touch, pasting, scrolling, undo, dragging a slider, resizing, going to another tab, messages and changed storage from other pages
Given:     submit answers true or false, or fails with offline or answer lost
           rules about variables hold until the component is unmounted
```

The buggy checkout is in [examples/guide](examples/guide), and the fixed one in [examples/checkout](examples/checkout).

## Install

In your project:

```sh
npm install -D https://github.com/aewing/svelte-tla/releases/latest/download/svelte-tla.tgz
```

It runs on Linux (x86-64 and ARM) and on Macs with Apple silicon, with Node 22.13 or later and Svelte 5.56 or later. The tests were
run with Svelte 5.56.0 to 5.63.0. A newer one is taken as well, and then the result says that it was not tested. The package is not on npm:
`svelte-tla` there is somebody else's. To build it from source: `npm ci --prefix front && node toolchain/pack.mjs .`, with Clang 16 or later.

SvelteKit 3 is tested. SvelteKit 2 also works, tried by hand.
With Chrome or Chromium installed, a bug that it finds is played back there. A bug that only happens where Firefox and Safari differ from
Chrome is not, and on a Mac neither is one that needs a choice from a `<select>`. The result says so. `CHROME` can name another place for it.

## What it checks

* **Your rules:** in every state (`invariants`), for every step (`steps`), and over whole runs (`temporal`: `always`, `eventually`,
  `leadsTo`, with fairness).
* **Without being asked:** no error is thrown, the page always shows the current values, and nothing is left behind after unmounting.

The exit code is 0 for Verified, 1 for Violated, 2 for Refused, 3 for Incomplete and 4 for a fault of the tool, so it can run in CI. It is 5
if nothing was checked, for example because the file is not there.

## Limits

* **Size.** Independent parts multiply states. Use it for single components and small trees of them, such as checkouts, forms, searches and
  dialogs. By default it stops after 20,000 states and says so. On a Linux machine with four cores the fixed
  checkout takes about 20 seconds, and going on to 20,000 states two to three minutes.
* **Steps that it does not make:** touch, pasting, scrolling, undo, dragging a slider, resizing the window if the component does not listen for it, and messages from other
  pages. If your page listens for one of them, the result is `Incomplete` and names it.
* **The clock.** If a component reads the time, some lengths of time are tried: just more than each limit in your code, and an hour. That
  finds bugs, but without one the result is `Incomplete`. `never: ['waits']` leaves time out.
* **Not there yet:** SvelteKit's `$app` modules other than `$app/environment`, and proofs for unlimited numbers of values.

## How far to trust it

It runs your component in a [JavaScript engine](engine/) and [browser model](engine/page/) made for this, because saving and restoring all
of a program's memory is what makes it possible to try every order. They are tested with tests that others wrote:

| Part | Result |
|---|---|
| [JavaScript engine](engine/) | Runs the 44,809 test262 runs of its core with no wrong result: 43,020 pass, and 1,789 use something it refuses by name. Built-ins: 52,194 runs, 39,371 pass, the rest refused |
| [Browser model](engine/page/) | Of 7,758 pages of the web platform tests, 3,868 pass and 3,887 are refused, 145 of them without being on the list of what may be. 3 give exactly what Chrome gives, which is not what the test wants. None is wrong in another way |
| Both, on Svelte's own test suite | Of 17,880 tests, in three settings of the compiler, 17,841 pass and 38 are refused, [by name](gates/svelte/open.txt). One fails, as it does in Svelte's own run |
| Whole runs | Judged the same as by TLC, the checker of TLA+ |

What a verdict depends on is [listed in the design](DESIGN.md#12-what-must-be-trusted).

## Questions

**Is this formal verification?** Yes: explicit-state model checking, as TLC does it for TLA+, but of the component itself and not of a
model of it. `Verified` says that every state was visited that the inputs in the spec can lead to.

**Why not write a TLA+ model?** For a protocol, do. A model of a component is a second copy that has to be kept right by hand, and
it leaves out how Svelte schedules work, which is where bugs like the ones above are.

**Why not Playwright, or fast-check?** Playwright runs the orders that you thought of. fast-check tries random ones. This tries all of
them. [More on related work](DESIGN.md#15-where-the-ideas-come-from).

**Why a JavaScript engine of its own?** To check every state, the whole memory of the program has to be saved, compared and
restored, with pending promises and closures. V8 cannot do that from outside. 

**What is Blood?** The language that the engine is written in, by [Anomaly](https://github.com/anomalyco/blood). It is a
pre-alpha. What that means for trust is in the [design](DESIGN.md#12-what-must-be-trusted).

**Who wrote this?** An AI, Claude, wrote nearly all of the code, tests and text, directed by the repository's owner. The reviews in the pull
requests are by other sessions of the same AI and not by people. That is why the project leans on tests that it did not write:
test262, the web platform tests, Svelte's own suite, and TLC. Reviews by people who know model checking or JavaScript engines are very welcome.

## More

[BUILD.md](BUILD.md) says how the work proceeds. This project is not affiliated with Svelte. [MIT licence](LICENSE).
