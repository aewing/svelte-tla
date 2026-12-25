---
title: What is supported
description: Which versions, components and steps Svelte TLA supports, what it does not try, and how far to trust a result.
---

<p class="lead">All limits are on this page. If a component needs something that is not here, the result is Refused or Incomplete, and says why.</p>

## Versions

| What      | Supported                                                                       |
| --------- | ------------------------------------------------------------------------------- |
| Svelte    | Exactly 5.63.0. Other versions are refused, because the tests ran with this one |
| SvelteKit | Components in a project with SvelteKit 3. SvelteKit 2 also works, tried by hand |
| System    | Linux on x86-64. ARM is not tested                                              |
| Node      | 22.13 or later                                                                  |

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
- `Verified` holds for the values that you list. If a prop is `any(1, 2, 3)`, nothing is said about 4.

A check of the fixed checkout from the first page, with 2,812 states, takes about 20 seconds on a Linux machine with four cores. A check that goes on to the limit of 20,000 states takes two to three minutes there. A small component with a bug usually takes a few seconds.

[Keep the search small](/specs/#keep-the-search-small) says what helps.

## Steps that are not tried

No check does these, and each result lists them:

- touch and pens, pasting, scrolling, undo
- dragging a slider (its keys are tried)
- resizing the window, going to another tab
- messages from other pages, and storage that they change

If your component listens for touch, paste, scroll, resize, visibility, message or storage events, the result is Incomplete and names the event.

Typing is tried for the texts that you list in [`types`](/specs/#types-and-presses). Without that, a component with a text field is Incomplete. A press in a text field that is let go elsewhere is not tried either, so a text field that listens for the mouse is Incomplete too.

## The clock

If a component reads the time, there is no end to how much can pass between two steps. A check tries just more than each limit in your code, and an hour. That finds limits that are too short, but not every one, so without a bug the result is Incomplete.

`never: ['waits']` leaves this out. Time then only passes for timers and frames, and the result can be Verified.

## Refused

- `fetch` and other access to the network. Pass the function as a prop.
- Layout: sizes and positions of elements, the size of the window.
- Components that are compiled as custom elements.
- Style sheets for Tailwind that a component imports itself.
- `eval`, workers, frames, other windows, leaving the page, drawing on a canvas.

[Engine and browser model](/engine/) has the whole list.

## How far to trust a result

{% verdict "Violated" %} is played back in Chrome, so you can see it for yourself.

{% verdict "Verified" %} depends on Svelte TLA doing the same as a browser. Its JavaScript engine and browser model are new. They are tested with the public test suites of JavaScript, of the web platform and of Svelte.

| Tests                             | Result                                                               |
| --------------------------------- | -------------------------------------------------------------------- |
| test262, the core of the language | 43,020 of 44,809 runs pass, 1,789 are refused, none is wrong         |
| Web platform tests                | 3,866 of 7,758 pages pass, 3,881 are refused, 11 give a wrong result |
| Svelte's own tests                | 17,841 of 17,880 runs pass, 38 are refused, 1 fails as in Svelte     |

A wrong result there means that a verdict could be wrong. An AI wrote nearly all of the code, and [no person has reviewed it yet](/contributing/#who-wrote-this). The [README](repo:README.md#how-far-to-trust-it) has the numbers for each part. If a component is called Verified and is wrong, please [report it](https://github.com/aewing/svelte-tla/issues).

A result is for the production build of one component, as in Chrome. Where other browsers are known to differ, both ways are tried.
