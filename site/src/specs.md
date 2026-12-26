---
title: Writing specs
description: "A guide to the spec language of Svelte TLA: props, invariants, ghost variables, steps, temporal rules, typing, and how to keep a search small."
---

<p class="lead">A spec is a TypeScript or JavaScript file next to your component. It says what the outside world may do, and what must always be true.</p>

```ts title="src/Name.spec.ts"
import { spec } from 'svelte-tla';
import Name from './Name.svelte';

export default spec(Name, {
	props: {},      // what the parent gives
	invariants: {}  // what must be true in every state
});
```

All parts are optional. Start with `props` and one invariant, and add others when you need them:

| Part                                                                                         | What it says                                     |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [`props`](#props)                                                                            | What the parent and the server may do            |
| [`invariants`](#invariants)                                                                  | What is true in every state                      |
| [`ghost`](#ghost-and-on), [`on`](#ghost-and-on)                                              | Things to remember that are not in the component |
| [`steps`](#steps)                                                                            | What is true from one state to the next          |
| [`temporal`](#temporal), [`fairness`](#temporal)                                             | What has to happen at some time                  |
| [`types`](#types-and-presses), [`presses`](#types-and-presses)                               | What is typed, and which keys are pressed        |
| [`never`](#keep-the-search-small), [`atMost`](#keep-the-search-small)                        | What to leave out                                |
| [`leaves`](#what-is-checked-without-a-rule), [`mayBeStale`](#what-is-checked-without-a-rule) | Exceptions to what is always checked             |

## `props`

A value is given to the component as it is. These four stand for something that can vary:

| In `props`                             | What the component gets                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `5`                                    | This value                                                                      |
| `oneOf(1, 2, 3)`                       | One of these. It stays that                                                     |
| `any(1, 2, 3)`                         | One of these. The parent may change it to another at any time                   |
| `returns(true, false)`                 | A function that returns one of these                                            |
| `settles({ ok: ['a'], error: ['b'] })` | An async function. It answers or fails with one of these, at any time, or never |

Each choice is tried. In `settles`, `throws: ['no room']` adds a function that throws at once instead of giving a promise.

Here the parent can lower `max`, for example because somebody else bought the last ones:

{% example "Quantity.svelte" %}

{% example "Quantity.spec.ts" %}

{% output "Quantity" %}

The button is right to stop at `max`. But nothing lowers `quantity` when `max` goes down.

## `invariants`

An invariant is a rule that is true in every state. It is a function, and its name is what the result prints. It gets:

- `state`: the variables of the component, by name. Props and `$derived` values too.
- `ghost`: the variables of the [spec](#ghost-and-on).
- `gone`: whether the component was unmounted.

```ts
invariants: {
	totalIsRight: ({ state }) => state.total === state.quantity * 5,
	noEmptyName: ({ state }) => state.saved === false || state.name !== ''
}
```

<div class="note">

A good invariant says what must never happen, and not how the component prevents it. “Never charged twice” still means something after you rewrite the component.

</div>

A rule that reads `state` holds until the component is unmounted. If it should say something about the time after that, let it ask for `gone`.

## `ghost` and `on`

Some rules need to know something that the component does not keep, such as what the server has done. Put it into `ghost`, and say in `on` what changes it:

| Event           | When                       | The function gets                                |
| --------------- | -------------------------- | ------------------------------------------------ |
| `'find.called'` | The component calls `find` | `ghost`, and what `find` was called with         |
| `'find.ok'`     | It is answered             | `ghost`, the answer, and what it was called with |
| `'find.error'`  | It fails                   | `ghost`, the error, and what it was called with  |
| `'find.throws'` | It throws at once          | `ghost`, the error, and what it was called with  |

This search box asks for results after each letter. The spec counts the requests that have no answer yet. When there is none, the page must show the results for what is in the box:

{% example "Search.svelte" %}

{% example "Search.spec.ts" %}

{% output "Search" %}

The answer for “ab” arrives first. Then the one for “a” arrives and replaces it, so the box says “ab” and the page shows the results for “a”. [Bugs it finds](/examples/#old-search-results) has the fix.

## `steps`

A rule in `steps` compares the state before a step with the state after it. Use it for what must not go back:

{% example "Status.svelte" %}

{% example "Status.spec.ts" %}

{% output "Status" %}

It was sent, and after a second click the page says that it failed.

## `temporal`

Invariants say that nothing bad happens. A temporal rule says that something good does happen at some time:

| Rule                    | It holds if                                     |
| ----------------------- | ----------------------------------------------- |
| `eventually(p)`         | `p` is true at some time                        |
| `leadsTo(p, q)`         | Whenever `p` is true, `q` is true then or later |
| `eventually(always(p))` | From some time on, `p` stays true               |
| `always(eventually(p))` | `p` becomes true again and again                |
| `always(p)`             | `p` is true in every state, as in `invariants`  |

This is the save button from [Get started](/start/), with the rule that saving always comes to an end:

{% example "SaveEnds.spec.ts" %}

{% output "SaveEnds" %}

`fairness` is needed because a server may never answer, and then nothing ends. `weak('save')` says that each call of `save` is answered at some time. `weak('timers')` says the same of timers.

## `types` and `presses`

`types` lists what somebody types into text fields. One letter is typed at a time, and letters can be deleted, with anything else in between:

```ts
types: ['ab', '10']
```

Tab, Enter, Space, Escape and the arrow keys are tried without asking where they can matter. `presses` adds others:

```ts
presses: ['Control+k', 'Delete']
```

## What is checked without a rule

Every check looks for these three, also with an empty spec.

**No error is thrown**, and no promise is rejected without a handler.

**The page shows the current values.** This one breaks it, because a plain `Set` does not tell Svelte that it changed:

{% example "Tags.svelte" %}

{% output "Tags" %}

`SvelteSet` from `svelte/reactivity` fixes it.

**Nothing is left behind after unmounting.** This one never removes its listener:

{% example "Menu.svelte" %}

{% output "Menu" %}

It looks for listeners outside the component, timers that repeat, observers, and elements that were added to the page.

If something is meant to be that way, say so. The result then lists it:

```ts
leaves: ['a listener for keydown on the window'],
mayBeStale: ['<p>']
```

## Keep the search small

Each independent thing that can happen multiplies the number of states. If a check takes too long or ends in Incomplete, leave out what does not matter for your rule. The result lists what you left out.

`atMost` limits how many calls may be open at once. A component that asks after each letter needs this, or there is always one more:

```ts
atMost: { find: 2 }
```

`never` leaves out kinds of steps:

| In `never`          | What does not happen                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| `'clicks'`          | Clicks and moves of the mouse                                           |
| `'keys'`            | Keys and typing                                                         |
| `'unmounts'`        | Unmounting                                                              |
| `'changesProps'`    | Changes of props                                                        |
| `'answersAtOnce'`   | Answers in the same task as the call                                    |
| `'actsTwice'`       | The parent doing several things in one task                             |
| `'actsWhileCalled'` | The parent doing something else while the component calls it            |
| `'hurries'`         | A person doing two things before the next frame                         |
| `'interrupts'`      | A person doing something while a transition runs                        |
| `'waits'`           | Time passing when no timer waits, or somebody acting between two timers |
| `'screenChanges'`   | The window or the colour scheme changing while the page is open         |
| `'otherBrowsers'`   | What other browsers are known to do in another way than Chrome          |

Start with `'actsTwice'`, and with `'keys'` if your rule is not about the keyboard. For the fixed button from [Get started](/start/#5-fix-it) this makes a large difference:

| In `never`              | States |
| ----------------------- | ------ |
| Nothing                 | 758    |
| `'keys'`                | 436    |
| `'actsTwice'`           | 172    |
| `'actsTwice'`, `'keys'` | 106    |

Small values help too. Three items in a list usually show the same bugs as thirty, and `any(1, 2)` is often enough.

## What rules can read

Rules get a copy of the state, so they cannot change the component. They can read values, objects, lists, `Map` and `Set`. An element or a function cannot be compared in `steps` and is refused there.

Reading a variable that the component does not have is refused too. All types are in [svelte-tla.d.ts](repo:cli/svelte-tla.d.ts), so your editor completes the names of the parts.
