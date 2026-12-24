---
title: Results and trust
description: What each result of Svelte TLA means, and what a result depends on.
---

## Results

| Result     | Meaning                                                                                                  | Exit code |
| ---------- | -------------------------------------------------------------------------------------------------------- | --------- |
| Verified   | Every state was visited that the inputs in the spec can lead to, and nothing breaks a rule in any        | 0         |
| Violated   | These steps break a rule. They are played back in Chrome                                                 | 1         |
| Refused    | The component uses something that the engine does not have. It names it                                  | 2         |
| Incomplete | There are more states than allowed, or the page listens for something that no step does, such as pasting | 3         |
| Tool fault | Chrome did not do the same, so this is a mistake in Svelte TLA. Please report it                         | 4         |

A result is for one component, in Svelte's production output, with the inputs that the spec declares. A condition that is false for a
moment in the middle of a task is not a violation.

Where browsers differ, both ways are tried for the differences that are [known](repo:DESIGN.md#6-the-environment). The rest is as in one pinned version of Chrome.

## What a result depends on

| Part                                                      | How it is tested                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| JavaScript engine and its library                         | test262, Svelte's own suite, replay in real browsers                                        |
| Browser model                                             | The web platform tests, replay in real browsers                                             |
| Comparison of states, and the explorer                    | A written argument, a mode that recomputes everything, checks of merged states              |
| Reductions                                                | Written conditions, and verdicts compared with every reduction off                          |
| Symbolic execution, merging of shapes, summaries of lists | Agreement with the explorer on finite inputs                                                |
| Translation to formulas and to bits                       | The same, and exhaustive tests on small number widths                                       |
| Ethos, the bit-level checker, the certificate reader      | Small, separate from the solver, tested with forged certificates                            |
| acorn and source maps                                     | The parser that Svelte uses too                                                             |
| Node                                                      | Answers on locales and time zones are recorded and printed as assumptions                   |
| Blood compiler                                            | Pinned by checksum, bounds checks on, release gates run twice with different memory layouts |
| Environment                                               | Printed with every result                                                                   |

The engine is large and new. If a component is called Verified and is not, the first two rows are the most likely reason.

Blood, the language that the engine is written in, is a pre-alpha. Its documentation says that its ownership checker still
accepts some unsafe programs, so a memory error could in principle produce a wrong result.

Svelte's compiler and runtime are not trusted, because they are what is being checked. Neither is cvc5. The list in
[section 12](repo:DESIGN.md#12-what-must-be-trusted) has the details, and the four places that depend on a version of Svelte.
