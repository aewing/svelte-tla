---
title: How it works
description: "The design: running Svelte's own runtime, saving and comparing its whole memory, and going through every order of events."
design: This page describes the design. The explorer does not exist yet. Some of the methods have been tried in experiments, and others not at all.
---

The compiler and runtime of the checked project are executed as they are, in a JavaScript engine that can save, compare and
restore its whole memory. There is no hand-written model of how Svelte is supposed to work.

From a saved state, the explorer takes one possible step, looks at the memory it leads to, goes back, and takes the next. When
every step from every state leads to a state already seen, all of them have been covered.

## State

A state is the whole memory of the program between two tasks: the page, variables, closures, the code that waits on a promise,
timers, and what the environment has outstanding. Two states are the same only if their full contents are the same. Hashes
find candidates and never decide.

Before comparing, objects are numbered in the order they are reached from the roots, and unreachable ones vanish. Svelte's
runtime also has counters that only ever go up, such as `write_version`. Compared literally, no two states would ever be equal
and the search would not end. The engine is meant to recognise such counters by how they are used and to keep only what the program can
tell apart: their order, and gaps between them up to a limit. A run that finds it kept too little starts again.
[Section 7](repo:DESIGN.md#7-states) has the rules.

## Scheduling

Everything outside the component that can happen at a bad moment is a step that the explorer may take:

| Source   | Steps                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Person   | Events on any element that has a listener, typing, focus, scrolling                                    |
| Requests | Each declared answer or error, in every order, or never                                                |
| Clock    | Timers, animation frames, and the moments just before and after a limit that the program compares with |
| Parent   | Any declared change of a prop, and what it may do during a call                                        |
| Browser  | Declared changes of size, visibility, connection, storage and history                                  |
| Teardown | Unmounting at any point                                                                                |

Microtasks are not a choice. They run in the order that the standards specify. Properties are checked after each task and the
microtasks that follow it, which is when a browser may paint and a person may act.

A component that sends a request for every key press has no end of states. `atMost` will limit how many requests, rows or timers
may exist at once, and the report will say so. [Section 6](repo:DESIGN.md#6-the-environment) lists every step and limit.

## Write order

Independent writes in a different order give the same screen but different counters. In the experiments, three toggles have 8
screens and 1,048 states ([section 3.5](repo:DESIGN.md#35-write-order-multiplies-states)). Without a remedy only small
components would finish.

The remedy is refinement. The search starts by forgetting the order between writes. When the program asks for it, both answers
are explored. That can only add behaviour, so a search that finds no failure this way has missed none. A failure is replayed with exact
counters. If it is real, it is reported. If not, the order of the pair of writes that caused the false alarm is tracked, and the
search starts again.

With only the ordering questions that Svelte asks, the three toggles come down to 8 states. For that experiment the questions
were picked by hand. The loop that finds them has run on a small model of signals, and not on Svelte.

## Layout as an input

The tool will not do layout. Sizes, scroll limits, computed styles and media queries come from sets that the spec declares. If
the component reads one that nobody declared, the result is Refused, with the line that read it.

The same holds for every other input. Booleans and unions of literals are taken from the TypeScript types. For free text and
other endless inputs, the spec gives either a finite set or `any`.

## Proofs for all values

Visiting every state cannot cover any text or any number. For inputs marked `any`, the same bytecode will run with symbols in
place of values. The tool will look for a condition for each shape of the memory and prove that every step keeps it. cvc5
searches for the proofs and is not trusted: a separate program checks each one. No tool can find an answer for every
property, and where this one does not, the result is Incomplete.

So far, formulas written by hand have been proved and checked this way
([section 3.6](repo:DESIGN.md#36-proofs-for-all-values-can-be-checked-independently)). None were generated from Svelte.

## What a spec is meant to look like

This is part of the example in [section 10](repo:DESIGN.md#10-writing-specs). There is no `svelte-tla` package, and the names may change.

```ts design title="Checkout.spec.ts"
import { spec, settles, leadsTo, weak } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
  // The server may also charge and then its answer is lost.
  props: {
    submit: settles({ ok: [true, false], error: ['offline', 'answer lost'] })
  },

  // Extra variables that exist only in the proof.
  ghost: { charged: 0 },
  on: {
    'submit.ok': (g, accepted) => { if (accepted) g.charged += 1; },
    'submit.error': (g, why) => { if (why === 'answer lost') g.charged += 1; }
  },

  invariants: {
    neverChargedTwice: ({ ghost }) => ghost.charged <= 1
  },

  temporal: {
    alwaysAnswers: leadsTo(
      ({ state }) => state.status === 'sending',
      ({ state }) => state.status !== 'sending'
    )
  },
  fairness: [weak('submit')]
});
```

Some checks will need no spec, among them uncaught errors, duplicate keys in a keyed list, a page from the server that differs
from the one in the browser, and listeners or timers left after unmounting.
