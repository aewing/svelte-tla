---
title: Get started
description: Install Svelte TLA in a Svelte project, write a spec, and check a component.
---

## Install

It runs on Linux, x86-64 and ARM, with Svelte 5.63.0. In your project:

```sh
git clone https://github.com/aewing/svelte-tla
npm ci --prefix svelte-tla/front
node svelte-tla/toolchain/pack.mjs .
npm install -D ./svelte-tla-0.1.0.tgz
```

This builds the engine from source, which takes about ten seconds. It is not on npm: the package `svelte-tla` there is somebody else's.

With Chrome or Chromium installed, every bug that it finds is played back there. The variable `CHROME` can name another place for it.

## Write a spec

A spec is a file next to your component. It says what the parent may do, and what must be true.

```ts title="src/Checkout.spec.ts"
import { settles, spec } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
	// The server may also charge, and then its answer is lost.
	props: {
		submit: settles({ ok: [true, false], error: ['offline', 'answer lost'] })
	},

	// What the server has really done.
	ghost: { charged: 0 },
	on: {
		'submit.ok': (ghost, accepted) => {
			if (accepted) ghost.charged += 1;
		},
		'submit.error': (ghost, why) => {
			if (why === 'answer lost') ghost.charged += 1;
		}
	},

	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged <= 1
	}
});
```

## Check it

```sh
npx svelte-tla check src/Checkout.spec.ts
```

The [exit code](/verdicts/) is 0 for Verified and 1 for Violated, so it can run in CI.

- `--states N` stops after N states. It is 20,000 if you say nothing.
- `--film FOLDER` saves a picture of each step in Chrome.
- `--json` prints everything as JSON.

## Say what props can be

| In `props`                             | What the component gets                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `5`                                    | This value                                                                                       |
| `any(1, 2, 3)`                         | One of these, and the parent may change it to another at any time                                |
| `oneOf(1, 2, 3)`                       | One of these, and it stays that                                                                  |
| `returns('a', 'b')`                    | A function that gives one of these                                                               |
| `settles({ ok: ['a'], error: ['b'] })` | A function that gives a promise, which is kept or broken with one of these at any time, or never |

## Say what must be true

| In the spec  | Holds                                               |
| ------------ | --------------------------------------------------- |
| `invariants` | In every state                                      |
| `steps`      | From each state to the next: `(before, after) => …` |
| `temporal`   | For whole runs: `always`, `eventually`, `leadsTo`   |

Rules get `state`, the variables of the component by name, and `ghost`, variables that exist only in the spec. Without a rule, it checks
that no error is thrown, that the page always shows the current values, and that nothing is left behind after unmounting.

## If a component reads the clock

Then time also passes by itself: just more than each limit that your code compares with, and an hour. That finds a limit that is too short.
There are many other lengths of time, so without a bug the result is Incomplete. With `never: ['waits']` time only passes for timers and
frames, and the result can be Verified.

## If there are too many states

Each independent part multiplies the number of states. Leave out what does not matter with `never`, such as
`never: ['keys', 'unmounts']`. The report lists what you left out.
