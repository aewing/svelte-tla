---
title: About the project
description: Who wrote Svelte TLA, which reviews would help, and the rules that a change has to follow.
---

<p class="lead">For anyone who wants to work on Svelte TLA or look inside it. To use it, start with <a href="/start/">Get started</a>.</p>

- [Engine and browser model](/engine/): what runs your component
- [Gates](/gates/): a gate is a set of tests that decides when a part is done
- [Status](/status/): the plan for version 1.0

## Who wrote this

An AI wrote nearly all of the code, tests and text, this site included, directed by the repository's owner. The reviews in the pull
requests are by other sessions of the same AI and not by people. No person has reviewed the engine yet.

That is why the project leans on tests that it did not write: test262, the web platform tests, Svelte's own suite and TLC.

## Reviews that would help

Reviews by people who know model checking or JavaScript engines are very welcome, as
[issues](https://github.com/aewing/svelte-tla/issues). The question to ask of any part is how it could lead to a false “Verified”.
Good places to start:

- [Section 7.2](repo:DESIGN.md#72-ever-growing-numbers-without-a-list-of-names), the rule for counters. It was corrected after each of
  three reviews, and the last corrections have not been reviewed.
- [Section 7.4](repo:DESIGN.md#74-independent-steps), which says when a step may be left for later. It has not been tried in an experiment.
- A script or a page on which the engine prints something else than Chrome.
- A wrong engine that a gate lets pass.

## Making a change

[DESIGN.md](repo:DESIGN.md) is the specification and [BUILD.md](repo:BUILD.md) says how the work proceeds. In short:

- Each item, or each part of a large one that can be reviewed alone, gets a branch and a pull request.
- No verdict may rest on a guess. What is not supported is refused, with the reason.
- If the design is wrong, fix `DESIGN.md` in the same pull request and say why. Never weaken a gate or drop a case to get a pass.
- Nothing is described as working unless its gate has passed.
- Heavy tests run in GitHub Actions.

The site is in [site/](repo:site/README.md). A page is a Markdown file in `site/src`.
