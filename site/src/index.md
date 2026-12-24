---
title: Formal verification for Svelte
description: Svelte TLA tries every order of clicks, keys, replies and timers on a Svelte component. It says Verified, or shows the steps that break your rule.
---

<p class="lead">Write down what must always be true of a component. Svelte TLA tries every order of clicks, keys, replies, timers and prop changes. You get <strong>Verified</strong>, or the exact steps that break your rule.</p>

It runs your component as it is, on Svelte's own compiler and runtime. Every bug that it finds is played back in Chrome.

[Get started](/start/)

## A bug it finds

This checkout ignores a second click while a payment is being sent. It looks right.

```ts title="Checkout.svelte, the script"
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

```ts title="Checkout.spec.ts"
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

```output title="npx svelte-tla check src/Checkout.spec.ts"
✗ Violated  src/Checkout.spec.ts

  ✗ neverChargedTwice

  1. click <button> pay
     in the same task, submit fails: answer lost
  2. click <button> pay
     in the same task, submit answers: true

Chrome/159.0.8154.112 does the same, step by step.
153 states, 532 steps.
```

The first payment went through and only its answer was lost. The page offers "pay" again, and the customer pays twice.

{% film "checkout-bug", "The steps: click pay, the server charges but its answer is lost, click pay, the server charges and answers. The page says thanks. The customer has been charged 2 times." %}

## The same checkout, fixed

Give the order a number, stop it from changing once it was sent, and check again:

```output title="npx svelte-tla check src/Fixed.spec.ts"
✓ Verified  src/Fixed.spec.ts

  ✓ neverChargedTwice
  ✓ thanksForWhatWasCharged
  ✓ no error is thrown
  ✓ the page always shows the current values

Every order of steps was tried: 1,610 states, 4,270 steps.

Tried:     clicks, mouse moves, keys, typing, answers, timers, frames, changed props, unmounting
Not tried: touch, pasting, scrolling, undo, dragging a slider, resizing, going to another tab, messages and changed storage from other pages
Given:     rules about variables hold until the component is unmounted
```

Both components and specs are in [examples/checkout](repo:examples/checkout).

## What it is for

Checkouts, forms, searches, dialogs: single components and small trees of them, where the order of events decides whether they are right.
