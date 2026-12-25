---
title: Gates
description: The tests that decide when a part of Svelte TLA is done, what they compare with, and how to run them.
---

<p class="lead">A gate is a set of tests that decides whether a part of the project is done.</p>

The [work plan](repo:DESIGN.md#13-work-plan) for version 1.0 has 25 parts, called items. The tests come from outside the project
wherever that is possible, because an AI wrote both the code and the gates.

## What they compare with

| Gate               | Items      | Compared with                                                |
| ------------------ | ---------- | ------------------------------------------------------------ |
| test262            | 4, 5       | The test suite of the JavaScript standard                    |
| Web platform tests | 5, 7, 8, 9 | What at least two of Chrome, Firefox and Safari pass         |
| Svelte's own tests | 10         | What Svelte's own test runner gives                          |
| TLA+ models        | 16, 17     | What TLC, the reference model checker, says about each model |

The other items have no gate yet. An item passes only if nothing that the design asks of its gate is missing.
[Status](/status/) shows what is.

The engine does not say whether a test passed. It reports what happened, and the gate decides. Tests with a known answer are
mixed in, most of them with a planted mistake, so an engine that calls everything a pass fails.

This guards against an engine that is wrong without knowing it. It is no guard against one built to cheat, which could read
what is expected from the test files.

## Refusals

A test of test262 or of the web platform may be refused, but only for a reason that is listed for it. For the web platform
tests the reasons come from watching Chrome run each page. For Svelte's own tests the goal is that none is refused.
Today 38 of 17,880 runs are, listed in [open.txt](repo:gates/svelte/open.txt), so this gate does not pass yet.

A gate that passes therefore does not say that the engine can do every page. The
[README of the gates](repo:gates/README.md#web-platform-tests-items-5-7-8-and-9) has the most that may be refused for each item.

## Running them

Node 26 runs these from the top folder of the repository, with nothing to install first:

```sh
node gates/run.mjs --claimed   # the items claimed done
node gates/run.mjs 2           # one item
```

As long as no item is done and item 2 has no gate, they print this:

```output
no item is claimed done yet

NOT DONE    2  Calibration set: no gate yet
0 of 1 gates pass
```

Items 4 to 10 need the engine and the test suites. `toolchain/get.mjs` fetches the pinned suites, for example with
`node toolchain/get.mjs test262`. The variable `SVELTE_TLA_ENGINE` says which engine to run. A share of a gate, such as
`--part 0/400`, is reported as a share and never as done.

```sh
SVELTE_TLA_ENGINE=$PWD/engine/engine node gates/run.mjs 4 --part 0/400
```

`node gates/selftest.mjs` tests the gates. They must fail for an engine that is missing, stops early, says the same thing to
everything, answers twice, or refuses something it should run.

<span id="two-checks-outside-the-plan"></span>

## Three checks outside the plan

[gates/check](repo:gates/check/run.mjs) runs `svelte-tla check` on more than 180 specs in `examples/`, with bugs and without. It compares the
result, the exact steps and what Chrome does with what is known of each. Most of the pages on this site show such examples.

[gates/same](repo:gates/same/run.mjs) holds pages for what the engine once did in another way than Chrome while no test of a
suite noticed. It compares what they print with what the pinned Chrome printed.

[gates/random](repo:gates/random/run.mjs) writes random programs, runs them in the engine and in Node's V8, and compares every line.
It found faults that no test of test262 has, and which the engine had passed.
