---
title: Run the demo
description: How to run the experiment that finds three bugs in small Svelte components, what it prints, and what it leaves out.
---

The demo explores small Svelte components on Svelte's own runtime, inside Node. It is an experiment that backs the design and
not an early version of the product. You cannot point it at a component of your own: the steps and the rules are written for
these.

It needs Node 22 or later and takes one to two minutes.

```sh
git clone https://github.com/aewing/svelte-tla
cd svelte-tla/prototypes/runtime
npm ci && npm run demo
```

## What it prints

```output title="Output with Node 26.15.1 and Svelte 5.63.0"
{% include "demo.txt" %}
```

The [Prototypes workflow](repo:.github/workflows/prototypes.yml) runs these experiments again and fails if a number of states
or steps changes.

`npm run demo -- --film` also plays the three bugs in Chrome and saves pictures in `film/`. The recordings on this site were
made that way.

## The search box

```svelte title="SearchEffect.svelte"
{% source "prototypes/runtime/SearchEffect.svelte" %}
```

The search starts with "a". Click "b", and there are two requests open. If the answer for "b" arrives first and the answer for
"a" after it, the old answer overwrites the new one.

{% film "search-bug", "The page shows the results for a while the search is for b, after the answers arrived in the wrong order." %}

The same search with `await` in the template passes, with at most two requests open.

## The checkout

[Checkout.svelte](repo:prototypes/runtime/Checkout.svelte) passes as long as a failed reply means that nothing was charged. Once
the server may charge and its answer may be lost, the customer can be charged twice. A pass is only as good as the properties
and the declared inputs.

[CheckoutOrder.svelte](repo:prototypes/runtime/CheckoutOrder.svelte) sends an order number, which the server charges once. The
new rule compares the total on the page with what was charged, and it fails:

{% film "order-bug", "The steps: click pay, click plus, the server charges and answers. The page shows a total of 10 and says thanks, and 5 was charged." %}

[CheckoutFixed.svelte](repo:prototypes/runtime/CheckoutFixed.svelte) also keeps the order from changing once it was sent. Then
the search ends after 18 states and finds nothing wrong.

## What the demo leaves out

- It draws with Svelte's custom renderer and not on a browser's page. The three bugs were then replayed on Svelte's normal
  output in Chrome.
- It reads the memory from outside V8. That hides the code waiting on a pending promise, so the results on asynchronous
  components are strong evidence and not proof.
- All but the first run compare states by the few questions about write order that Svelte asks. Those questions, and the names
  of the fields in Svelte, were picked by hand. The product has to find them by running.
- A failed reply is a `false` result. No promise is rejected.
- The components have at most five controls. Nothing here shows how a real page would do.

The [design](repo:DESIGN.md#37-what-the-prototypes-do-not-show) has the full list. The
[README of the prototypes](repo:prototypes/README.md) explains how to run each experiment alone, and the other two: a state
explorer in Blood, and proofs checked by a separate program.
