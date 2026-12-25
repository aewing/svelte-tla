---
title: How it works
description: Svelte TLA runs your component on Svelte's own runtime, saves the whole memory, and goes back to try every other order.
---

<p class="lead">It runs your component, saves everything in memory, does one thing, checks your rules, goes back, and does the next thing instead. It stops when nothing leads to a new state.</p>

This method is called model checking. The best-known tool for it is TLC, which checks models written in TLA+. Here you do not write a model. The component itself is checked, compiled by the Svelte in your project and run on its own runtime.

## The search

1. The component is mounted, and all of the program's memory is saved. This is the first state.
2. One thing happens: a click, a key, an answer, a timer, a changed prop. This leads to another state, and your rules are checked in it.
3. The memory goes back to what it was, and the next thing happens instead.
4. If a state was seen before, there is nothing new to try from it.
5. When no state is left, every order was tried. The result is Verified.

<ol class="frames ink">
<li>{{ explorer.frames[0] | safe }}<strong>Start</strong><p>The page is open. The memory is saved.</p></li>
<li>{{ explorer.frames[1] | safe }}<strong>One step</strong><p>Click Pay, and the card is refused. This is a new state.</p></li>
<li>{{ explorer.frames[2] | safe }}<strong>Back, and another step</strong><p>From the start again: click Pay, and the card is charged.</p></li>
<li>{{ explorer.frames[3] | safe }}<strong>A known state</strong><p>Pay after a refusal leads to a state that is already there. Nothing new to try.</p></li>
<li><img src="/images/fixed.svg" width="1000" height="1000" loading="lazy" alt="All states of the fixed checkout, in rings around the start"><div><strong>Nothing new is left</strong><p>All {{ explorer.fixed }} states of the fixed checkout. None breaks a rule, so it is Verified.</p></div></li>
</ol>

The first four pictures show states and steps from the recorded check of the [checkout](/).

States close to the start come first. So the steps that you get for a broken invariant are the shortest ones.

## Why it ends

There is no end to the number of ways to click around. But most of them lead to the same few states. Open and close a dialog a hundred times, and it is in the same state as after the first time.

<figure class="around ink">{{ explorer.loop | safe }}<figcaption>In the checkout, a card can be refused again and again. After the first time, that is always the same state.</figcaption></figure>

So a check follows states and not sequences. The checkout on the [first page](/) has {{ explorer.fixed }} states once it is fixed, and every sequence of steps, however long, stays within them.

A component whose state never stops growing, such as a list that anybody can add to for ever, has no last state. The result is then Incomplete.

## What can happen

| Source   | Steps                                                                                      |
| -------- | ------------------------------------------------------------------------------------------ |
| Person   | Clicks, pressing and letting go, moving the mouse, keys, typing, Tab, choosing from a list |
| Server   | Each answer or error that you declare, in every order, at any time, or never               |
| Clock    | Timers, animation frames, the ends of transitions                                          |
| Parent   | Any change of a prop that you declare, also while the component calls it                   |
| Teardown | Unmounting at any point                                                                    |

Rules are checked after each task of the browser. That is when it may paint and a person may act. A condition that is false for a moment in the middle of your function is no violation.

## When two states are the same

Two states are the same if everything in memory is the same that the program can tell apart. All of it is compared.

Svelte keeps counters that only go up. Compared as they are, no two states would be equal. The engine sees how each number is used. If only its order matters, only the order is kept. The [design](repo:DESIGN.md#7-states) has the rules.

## Its own engine

To go back, the whole memory of a program has to be saved and restored, with closures and waiting promises. Browsers cannot do that. So Svelte TLA has its own [JavaScript engine and browser model](/engine/).

## How it is checked itself

- If Chrome is installed, a bug that is found is played back in it, unless it only happens in other browsers. If Chrome does not agree, it says so and reports a fault of its own.
- The engine runs the test suites of [JavaScript, the web platform and Svelte](/gates/).
- Rules on whole runs are compared with TLC.
- In tests, searches are repeated with parts of the search switched off on purpose, to see that this is noticed.
