---
title: Understanding results
description: What Verified, Violated, Refused, Incomplete and Tool fault mean, and how to read what a check prints.
---

<p class="lead">A check ends in one of five results. Only Verified means that your rules hold.</p>

| Result                     | What it means                                                               | Exit code |
| -------------------------- | --------------------------------------------------------------------------- | --------- |
| {% verdict "Verified" %}   | Every state that the listed steps lead to was visited, and no rule breaks   | 0         |
| {% verdict "Violated" %}   | These steps break a rule                                                    | 1         |
| {% verdict "Refused" %}    | The component or the spec uses something that is not supported. It is named | 2         |
| {% verdict "Incomplete" %} | Nothing is wrong in what was tried, but not everything was tried            | 3         |
| {% verdict "Tool fault" %} | Chrome did something else, so this is a bug in Svelte TLA. Please report it | 4         |

If the command itself is wrong, nothing is checked, and the exit code is 5. That is so for an unknown option, a file that is not there or is no spec, `--states 0`, or a `CHROME` that does not name a program.

## Verified

{% output "Fixed" %}

- **The rules** come first, yours and those that are always checked.
- **States** are the different situations that the component can be in. **Steps** are the ways from one to the next.
- **Tried** lists the kinds of steps. The result holds for every order of these.
- **Not tried** lists what no check does. If your component listens for scrolling or pasting, for example, the result is Incomplete.
- **Given** lists what each function can answer, and what else was assumed, for example what you left out with [`never`](/specs/#keep-the-search-small).

<div class="note">

The result is as good as the spec. If the spec does not say that a request can fail, a failing request was not tried.

</div>

## Violated

{% output "Quantity" %}

The steps are numbered in the order in which they happen. For an invariant, there is no shorter way to break it with the steps listed under Tried.

- **in the same task** means that this happened right away, for example an answer that was already there when it was asked for.
- **call 2 of 2 that are open** says which request is answered, if several are waiting. Call 1 is the oldest.
- **a timer of the browser runs** is work that Svelte or the browser planned, not a timer of yours.
- **a timer runs** is a timer that code in the page has set. That is your component, or Svelte itself.
- **And then this again and again** or **And then nothing more happens** come with rules on [whole runs](/specs/#temporal).

If Chrome is installed, the bug is played back in it. The line on Chrome says that the same steps were played there and broke the rule too. Without Chrome, or if Chrome does not start, the result is still Violated, and it says “Not replayed” and why. It says so too for a bug that only happens where Firefox and Safari differ from Chrome.

To see it, add `--film`. It saves a picture of each step in Chrome:

```sh
npx svelte-tla check src/Quantity.spec.ts --film pictures
```

This is the double charge from the [first page](/). The pictures were taken in Chrome with `--film`. The checkout is the same, with a style sheet added:

{% include "recording.njk" %}

## Refused

{% output "Price" %}

This component calls `fetch` itself, and the result names the line. A check has no network, so it cannot know what comes back. Pass the function in as a prop, and say with [`settles`](/specs/#props) what it can answer. [What is supported](/supported/) lists the other reasons.

A name in a rule that the component does not have is refused too, so a typing mistake does not make a rule pass.

## Incomplete

{% output "Counter" %}

This counter goes up for ever, so it always has one more state. A check stops at 20,000 states. `--states` sets another limit, 500 here. **Tried** is then only what was tried so far, and not in every order.

There are two reasons for this result:

- **Too many states.** Give the component a limit, or [make the search smaller](/specs/#keep-the-search-small).
- **The component depends on something that is not tried**, such as pasting or how much time passes. The line “The page depends on more than was tried” names it.

## Options

| Option          | What it does                                     |
| --------------- | ------------------------------------------------ |
| `--states N`    | Stops after N states. The default is 20,000      |
| `--film FOLDER` | Saves a picture of each step of a bug in Chrome  |
| `--json`        | Prints the whole result as JSON, for other tools |
| `--help`        | Prints how to use it                             |

One command checks one spec.
