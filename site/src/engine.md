---
title: Engine and browser model
description: The JavaScript engine and the browser model of Svelte TLA, what they refuse, and where they are known to differ from Chrome and V8.
---

The engine runs JavaScript, and Svelte's own runtime on a page, in a way that lets the whole memory be saved, compared and gone
back to. It is being built. No gate of it has passed in full.

{% if "engine/README.md" | on_main %}The code is in [engine/](repo:engine/README.md).{% else %}It is in
[pull request 5](https://github.com/aewing/svelte-tla/pull/5) and not merged. `main` has only a stub. This page describes the
code in that pull request.{% endif %}

## Why not V8

To check every state, the memory of the program has to be saved, compared and restored, with pending promises and closures. V8
cannot do that from outside. The engine keeps generators, async functions, promise jobs and closures on a heap of its own.
[Section 4](repo:DESIGN.md#4-architecture) goes through the alternatives.

It has no compiler to machine code, so it is much slower than V8. It is the largest cost and the largest risk in the project.

## How it is made

The engine is written in [Blood](https://github.com/anomalyco/blood), a young language that is itself a pre-alpha. A Node program
parses the files with acorn, the parser that Svelte uses. The engine turns the tree into bytecode and runs it.

The browser model is the page that the program sees: the tree, the HTML parser, events, forms, focus, styles and timers. It is
written in JavaScript and runs in the engine, so everything a page can change is on the same heap and a snapshot holds it.
Microtasks run after a listener that the browser called and not after one that a script called, as in a browser.

## What it refuses

What it has no answer for is refused by name, and then there is no verdict:

- text run as code: `eval`, `new Function`, and scripts put together while the page runs
- shared memory, workers, `Temporal` and `ShadowRealm`
- frames, other windows and leaving the page
- drawing on a canvas
- layout, the network and the state of loaded media, where nothing is declared for them
- everything else that Chrome has and the model does not, from [a list](repo:engine/page/89-absent.js) that a program makes

Code that is in a bundle but never runs is not refused.

These refusals matter in practice. The web platform tests use frames and leave the page often, so a large part of them may
be refused. [The README of the gates](repo:gates/README.md#web-platform-tests-items-5-7-8-and-9) counts them.

## Known differences

From the [README of the engine](repo:engine/README.md):

- The last digit of `Math.sin`, `exp`, `pow` and their like can be another one than in V8.
- The words of an exception can differ.
- Where V8 breaks the standard, the engine follows the standard. That is 534 tests of test262.
- `window[0] = 1` is not refused in strict code.
- `calc(10px / 3)` in a `style` attribute is given back as it was written and not worked out.

There will be more. Refusing instead of guessing is a rule and not a proof: a review found places where the engine did something
else than Chrome and said nothing. Those are fixed, and [pages that compare the two](repo:gates/same/run.mjs) are kept as tests.
[Random programs](repo:gates/random/run.mjs), run in the engine and in V8, found more, such as a `break` that went to the wrong place.

## Building it

```sh
node toolchain/get.mjs blood
(cd front && npm ci)
(cd engine && $(node ../toolchain/get.mjs blood)/blood build --release)
engine/engine run FILE.js
```

{% if "engine/README.md" | on_main %}{% else %}These commands are for the branch of the pull request, not for `main`. {% endif %}The last one runs one JavaScript file,
in which `print(...)` shows a text. It does not check anything.
