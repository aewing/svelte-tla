---
title: Other tools
description: How the aim of Svelte TLA compares with Playwright, fast-check and TLA+, and which of them to use today.
---

Until V1 exists, use the others. They work today.

## Playwright and Vitest

They run the orders of events that somebody thought of. Svelte TLA is meant to add all orders, within the declared inputs.
Playwright also covers what this project leaves out, such as visual layout, real networks and SvelteKit.

## fast-check

It tries random orders and shortens those that fail. Its scheduler, `fc.scheduler`, is made for finding wrong reply orders and
would find the bugs in [the demo](/demo/). When it finds nothing, an order may be left that it did not try. A search
of all states is for knowing that none is left.

## TLA+

With TLA+ you write a model and TLC or Apalache checks it. For a protocol between services that is the better tool. A model of
a component is a second copy that has to be kept right by hand, and it leaves out how Svelte schedules work, which is where
bugs like those in the demo are.

Svelte TLA does not translate components to TLA+. It borrows the way of writing properties: invariants, `leadsTo`, fairness and
refinement. The design also lets a component be checked against an existing `.tla` file. That is work item 16, which is not done.

## Browser explorers

Quickstrom and Bombadil check temporal properties of any web page by random exploration in a real browser. R4, EventRacer and
WebRacer look for races between events. R4 goes through the orders systematically, without storing states. Storing them is what
lets a search end where a component goes round in circles.

Little of the method here is new. [Section 15](repo:DESIGN.md#15-where-the-ideas-come-from) names the work it comes from.
