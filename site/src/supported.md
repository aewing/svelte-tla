---
title: What is supported
description: Which versions, components and steps Svelte TLA supports, what it does not try, and how far to trust a result.
---

<p class="lead">Versions, components, sizes, and what a check does not try. If a component needs something that is not supported, the result is Refused or Incomplete, and names it.</p>

## Versions

| What      | Supported                                                                                 |
| --------- | ----------------------------------------------------------------------------------------- |
| Svelte    | 5.56.0 or later. Tested with 5.56.0 to 5.63.0. A result with a newer one says so          |
| SvelteKit | Components in a project with SvelteKit 3. SvelteKit 2 also works, tried by hand           |
| System    | Linux on x86-64 and ARM, and macOS 15 or later on Apple silicon. Windows is not supported |
| Node      | 22.13 or later                                                                            |

## Components

- **Svelte:** runes, components without runes, stores, snippets, context, bindings, transitions, `<svelte:window>` and the other special elements.
- **Your setup:** TypeScript, `svelte.config.js`, `vite.config.js`, preprocessors, aliases such as `$lib`, imported styles, JSON and pictures, `import.meta.env`.
- **Packages from npm** that run in a browser. They run as they are.
- **SvelteKit:** `$app/environment` works. The other `$app` modules and `$env` are refused. Pass what you need from them as props.

A plugin of Vite that is not known does nothing during a check. The result names it.

## Size

A check visits every state, and independent parts multiply: two parts with 100 states each have 10,000 together. So check single components and small groups of them, not whole pages.

- By default a check stops after 20,000 states, and the result is Incomplete.
- A component whose state never stops growing always ends that way. A counter without a maximum is one, and a list that can always get another item is another.
- Verified holds for the values that you list. If a prop is `any(1, 2, 3)`, nothing is said about 4.

A check of the fixed checkout from the first page, with 1,183 states, takes about 8 seconds on a Linux machine with four cores. A check that goes on to the limit of 20,000 states takes two to three minutes there. A small component with a bug usually takes a few seconds.

[Keep the search small](/specs/#keep-the-search-small) says what helps.

## Steps that are not tried

No check does these, and each result lists them:

- other parts of the page moving under a mouse that stays still, so that something else is under it
- touch and pens, pasting, scrolling, undo
- dragging a slider (its keys are tried)
- resizing the window, unless your component [listens for it](#screens)
- going to another tab
- messages from other pages, and storage that they change

## Events

A check brings about these events, and Svelte's own `introstart`, `introend`, `outrostart` and `outroend`:

{% events "tried", "Events" %}

If your component listens for any other event, the result is {% verdict "Incomplete" %}, and it names the event. A bug that is found is still reported. These are the ones that you may miss first:

{% events "missing", "Not tried" %}

The result is Incomplete too if a component

- asks which mouse button or which other key was held, or counts clicks
- reads how far something is scrolled, whether the page is visible or the window has the focus, whether there is a network, or the hash of the address
- has a field for a file or a colour

Typing is tried for the texts that you list in [`types`](/specs/#types-and-presses). Without that, a component with a text field is Incomplete. A press in a text field that is let go elsewhere is not tried either, so a text field that listens for the mouse is Incomplete too.

## Screens

If a component asks for the size of the window, for a media query, or for dark mode or reduced motion, the check runs once for each answer that makes a difference. For `min-width: 768px` that is one screen of 767 pixels and one of 1280. Media queries in style sheets count too, if they change what can be clicked.

If the component listens for changes, as Svelte's `MediaQuery` does, the screen also changes in the middle of a check. `never: ['screenChanges']` leaves that out.

If your code takes the width as a number, such as `innerWidth`, the check tries 1280 and 390 pixels, and the result says so. There is always a mouse, so `hover: none` is never true.

## The clock

If two timers run at once, the check also tries each step at the moments in between that change which timer ends first. If their lengths have little in common, such as 4000 and 150 ms, those are too many moments. Some are tried then, and a check that finds nothing is Incomplete and says so. `never: ['waits']` leaves the moments in between out.

Timers run when they are due or a little later, as in Chrome. A long chain of timers falls behind more and more in a browser. The check does not add that up, and says so under Given when two timers overlap.

If a component reads the time, there is no end to how much can pass between two steps. A check tries just more than each limit in your code, and an hour. That finds limits that are too short, but not every one, so without a bug the result is Incomplete.

`never: ['waits']` leaves this out. Time then only passes for timers and frames, and the result can be Verified.

## Random numbers

A check tries one row of numbers for `Math.random()` and `crypto.getRandomValues()`, so without a bug the result is {% verdict "Incomplete" %}. To try the numbers that matter, pass the function as a prop and list what it can give, as in `random: returns(0, 0.5, 0.99)`.

`crypto.randomUUID()` is different every time, and that is all that is assumed of it. A component that uses it for the keys of a list can be Verified.

## Refused

- `fetch` and other access to the network. Pass the function as a prop.
- Layout: sizes and positions of elements.
- `@scope` and `@container` in style sheets.
- A rule that breaks only if a certain element is under the mouse after another one went away, and Chrome shows a different one there. The result has the steps, so you can see if it can happen on your page.
- Components that are compiled as custom elements.
- Style sheets for Tailwind that a component imports itself.
- `eval`, workers, frames, other windows, leaving the page, drawing on a canvas.

A result names what was refused, and the line that asks for it if that is known. [Engine and browser model](/engine/#what-it-refuses) says more about the rare ones.

## How far to trust a result

{% verdict "Violated" %} is played back in Chrome, so you can see it for yourself. The exception is a bug that only happens where Firefox and Safari differ from Chrome, and on a Mac one that needs a choice from a `<select>`. The result then says “Not replayed”.

{% verdict "Verified" %} depends on Svelte TLA doing the same as a browser. Its JavaScript engine and browser model are new. They are tested with the public test suites of JavaScript, of the web platform and of Svelte.

| Tests                             | Result                                                            |
| --------------------------------- | ----------------------------------------------------------------- |
| test262, the core of the language | 43,020 of 44,809 runs pass, 1,789 are refused, none is wrong      |
| Web platform tests                | 3,868 of 7,758 pages pass, 3,887 are refused, 3 fail as in Chrome |
| Svelte's own tests                | 17,841 of 17,880 runs pass, 38 are refused, 1 fails as in Svelte  |

Of the refused pages of the web platform tests, 145 are not on the list of what may be refused.

These tests do not cover everything, so a verdict can still be wrong. An AI wrote nearly all of the code, and [no person has reviewed it yet](/contributing/#who-wrote-this). The [README](repo:README.md#how-far-to-trust-it) has the numbers for each part. If a component is called Verified and is wrong, please [report it](https://github.com/aewing/svelte-tla/issues).

A result is for the production build of one component, as in Chrome. Where other browsers are known to differ, both ways are tried.
