---
title: A model checker for Svelte components
description: Svelte TLA is a model checker for Svelte components, in development. It cannot check a component yet.
---

<p class="lead">Svelte TLA is in development. It cannot check your components yet. There is no release and nothing to install.</p>

The aim: you give it a component and the properties that must always hold. It runs Svelte's real compiler output on Svelte's
real runtime, tries every order of clicks, replies and timers within the inputs you declare, and either proves the
properties, shows the exact steps that break one, or says why it cannot decide.

What runs today is [a demo](/demo/). It does this for a few small components, with help that was picked by hand.

## The kind of bug it is for

This checkout ignores a second click while a payment is being sent. Most people would call that correct.

```svelte title="Checkout.svelte, shortened"
<script>
	async function pay() {
		if (status === 'sending') return;
		status = 'sending';
		const ok = await submit(total);
		status = ok ? 'done' : 'failed';
	}
</script>
```

The customer pays. The server charges, but its answer is lost, so the page allows another try. The customer pays again and
is charged twice. The demo goes through every order of events and finds this after 23 states. Chrome does the same:

{% film "checkout-bug", "The steps: click pay, the server charges but its answer is lost, click pay, the server charges and answers. The page says thanks. The customer has been charged 2 times." %}

With an order number, the server can charge each order only once. A second bug is left, which only a rule about the amount
finds: pay, click "+", the answer arrives, and the page thanks the customer for 10 when 5 was charged. [The demo](/demo/)
finds that one too, and a wrong result in a search box.

## What exists

The [design](repo:DESIGN.md) is written, and the experiments behind it can be run. A
[JavaScript engine and browser model](/engine/) are being built. For them, for Svelte's own test suite and for TLA+ there are
[gates](/gates/), the tests that decide when a part is done. The spec language, the explorer, temporal logic, proofs for all
values and the command line are not started. [Status](/status/) lists all 25 work items.

V1 will be released as one complete piece. SvelteKit is out of scope.

## How large a component it will handle

Not known. Independent parts multiply states. Expect single components and small trees of them, not whole pages.
[Why states multiply](/how-it-works/#write-order).
