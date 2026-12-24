---
title: Results and trust
description: What each result of Svelte TLA means, and what a result depends on.
---

## Results

| Result     | Meaning                                                                                                                                  | Exit code |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Verified   | Every state was visited that the inputs in the spec can lead to, and nothing breaks a rule in any                                        | 0         |
| Violated   | These steps break a rule. They are played back in Chrome                                                                                 | 1         |
| Refused    | The component uses something that the engine does not have. It names it                                                                  | 2         |
| Incomplete | There are more states than allowed, or the component depends on something that no step does, such as pasting, or on how much time passes | 3         |
| Tool fault | Chrome did not do the same, so this is a mistake in Svelte TLA. Please report it                                                         | 4         |

A result is for one component, in Svelte's production output, with the inputs that the spec declares. A condition that is false for a
moment in the middle of a task is not a violation.

Where browsers differ, both ways are tried for the differences that are [known](repo:DESIGN.md#6-the-environment). The rest is as in one pinned version of Chrome.

## What a result depends on

| Part                                 | How it is tested                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| JavaScript engine and its library    | test262, Svelte's own suite, playing violations in Chrome                                                          |
| Browser model                        | The web platform tests, pages that are compared with Chrome, playing violations in Chrome                          |
| Comparison of states, and the search | A mode that does every step a second time from a copy, and parts that are switched off to see that this is noticed |
| Properties of whole runs             | Comparison with TLC                                                                                                |
| acorn                                | It is the parser that Svelte uses too                                                                              |
| Node                                 | It is only asked for what depends on languages and time zones                                                      |
| Blood compiler                       | Pinned by checksum, and bounds checks stay on                                                                      |
| The spec                             | It says what the parent and the server can do. The report lists what it leaves out                                 |

The engine is large and new. If a component is called Verified and is not, the first two rows are the most likely reason.

Blood, the language that the engine is written in, is a pre-alpha. Its documentation says that its ownership checker still
accepts some unsafe programs, so a memory error could in principle produce a wrong result.

Svelte's compiler and runtime are not trusted, because they are what is being checked. The list in
[section 12](repo:DESIGN.md#12-what-must-be-trusted) has the details, and the four places that depend on a version of Svelte.
