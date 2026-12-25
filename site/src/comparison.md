---
title: Comparison with tests
description: When to use Svelte TLA, and when Vitest, Playwright, fast-check or TLA+.
---

<p class="lead">A test tries one order of events. A check tries all of them, for one component. Keep your tests, and use checks where the order matters.</p>

| <span class="sr">What</span> | Tests                                | Svelte TLA                                          |
| ---------------------------- | ------------------------------------ | --------------------------------------------------- |
| You write                    | Steps, and what to expect after them | What must always hold                               |
| It tries                     | Those steps                          | Every order of clicks, keys, replies, timers, props |
| When it passes               | Those steps work                     | No order of the listed steps breaks a rule          |
| When it fails                | You look for the cause               | You get the steps that led there, played in Chrome  |
| Good for                     | Whole pages, layout, real servers    | Single components and small groups of them          |

## Vitest and Playwright

They run what you thought of. Use them to see that a page works from end to end, that it looks right, and that it works with your real server. Svelte TLA does none of that.

Use a check for a component where timing decides: a checkout, a form that saves, a search box, a dialog, an upload.

## fast-check

It tries random inputs and random orders, and then shortens what fails. It can find many of the same bugs, and it works for any JavaScript. When it finds nothing, there may be an order that it did not try. When Svelte TLA says Verified, there is none among the listed steps.

Take a checkout that charges twice only if one certain answer is lost and the customer pays again. If one try in a thousand does that, a run with a hundred tries mostly passes. A check always gets there, and stops at the shortest way.

## TLA+

In TLA+ you write a model of a system, and TLC checks it in the same way. Use it for a protocol between several services. For a component, a model is a second copy that you have to keep right by hand, and it leaves out when Svelte updates the page.

Svelte TLA checks the component itself. The ways to write rules come from TLA+: invariants, `leadsTo` and fairness.

## Browser explorers

Quickstrom and Bombadil click around at random on any web page and check rules while they do. R4, EventRacer and WebRacer look for races between events. The [design](repo:DESIGN.md#15-where-the-ideas-come-from) names the work that this tool builds on.
