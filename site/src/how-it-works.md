---
title: How it works
description: "Svelte TLA runs Svelte's own runtime, saves and compares its whole memory, and goes through every order of events."
---

Your component is compiled by the Svelte in your project and runs on its own runtime. Nothing in Svelte is replaced by a model of it.

1. The component is mounted, and all of the program's memory is saved. That is the first state.
2. From a state, one thing happens: a click, a key, an answer, a timer, a changed prop. That leads to another state, and your rules are checked in it.
3. The memory goes back to what it was, and the next thing happens instead.
4. When everything that can happen in every state leads to a state that was seen before, there is nothing left. The result is Verified.
5. If a rule breaks, the steps that led there are the shortest ones, and Chrome plays them.

Browsers cannot save and restore a program's memory with its closures and pending promises. So it runs in
[an engine made for this](/engine/).

## What can happen

| Source   | Steps                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------------------------- |
| Person   | Clicks, pressing and letting go, moves of the mouse, keys, typing, Tab. Only where something can notice it |
| Requests | Each declared answer or error, in every order, at any time, or never                                       |
| Clock    | Timers, animation frames and the ends of transitions                                                       |
| Parent   | Any declared change of a prop, also in the middle of a call                                                |
| Teardown | Unmounting at any point                                                                                    |

Microtasks are not a choice: they run in the order that the standards specify. Rules are checked after each task and the microtasks
that follow it, which is when a browser may paint and a person may act.

`atMost` limits how many calls of a prop may be open at once, for a component that sends one for every key.
[Section 6](repo:DESIGN.md#6-the-environment) of the design lists every step.

## When two states are the same

Only if everything in memory is the same that the program can tell apart. Hashes find candidates and never decide.

Svelte has counters that only go up, such as `write_version`. Compared as they are, no two states would be equal and no search would
end. The engine sees from how a number is used whether only its order matters, and then keeps only that. If the program
later asks for more, the search starts again and keeps more. The same goes for where the mouse is, what is selected, what has the focus
and what time it is. [Section 7](repo:DESIGN.md#7-states) has the rules.

## How it is checked itself

- Every violation is played in Chrome. If Chrome does not do the same, the result is a tool fault and not a violation.
- The search is repeated in tests with every state recomputed, and with parts of it switched off, to see that this is noticed.
- Properties of whole runs are compared with TLC, the checker of TLA+.
- The engine runs [the test suites of JavaScript, the web platform and Svelte](/gates/).

## What comes next

- Touch, pasting, scrolling and changes of the window as steps.
- Fewer states where independent parts of a component multiply them, and a faster engine.
- Proofs for every value of a prop, not only the declared ones. Formulas written by hand have been proved and checked
  ([section 3.6](repo:DESIGN.md#36-proofs-for-all-values-can-be-checked-independently)).
