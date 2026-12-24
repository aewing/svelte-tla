---
title: Verdicts and trust
description: What each result is meant to say, and the parts that have to be right for a result to be right.
design: This page describes the design. Nothing gives these verdicts yet.
---

## The verdicts

| Verdict                  | Meaning                                                                                                            | Exit code |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ | --------- |
| Proved (all values)      | Holds for every value of each input marked `any`, and for the declared sets of all other inputs. Has a certificate | 0         |
| Proved (declared inputs) | Every reachable state is covered for the declared input sets                                                       | 0         |
| Violated                 | A sequence of steps breaks the property. Replayed in a real browser, or labelled as not replayable with the reason | 1         |
| Refused                  | Something needed is unsupported or undeclared. Names the source line                                               | 2         |
| Incomplete               | Time or memory ran out, or no proof was found. Reports how far it got and what kept growing                        | 3         |
| Tool fault               | Replay or an internal cross-check disagreed                                                                        | 4         |

Verdicts are for one component, in Svelte's production output. Every pass will print what it assumes: the version of Svelte,
the declared inputs, the limits, the clock, and any library replaced by a contract.

Where browsers differ, the browser model follows one pinned version of Chrome in nearly every case, and a verdict speaks of that version.

## What stands behind "Proved"

"Proved (declared inputs)" has no certificate. It says that every state was visited. If the engine, the comparison of states
or a reduction is wrong, it can be wrong. Replaying counterexamples does not show that, because a missed state has no
counterexample.

"Proved (all values)" has a certificate that a separate program checks. The translation from JavaScript to formulas is still
trusted.

A condition that is false for a moment in the middle of a task is not a violation. A property that can never fail proves
nothing, so the report will name properties whose condition was never met.

## What must be trusted

| Part                                                      | How it will be kept honest                                                                  |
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

Tests are not proofs. The engine is large and new, so a wrong "Proved" is most likely to come from the first two rows.

Blood, the language that the engine is written in, is a pre-alpha. Its documentation says that its ownership checker still
accepts some unsafe programs, so a memory error could in principle produce a wrong proof.

Svelte's compiler and runtime are not trusted, because they are what is being checked. Neither is cvc5. The list in
[section 12](repo:DESIGN.md#12-what-must-be-trusted) has the details, and the four places that depend on a version of Svelte.
