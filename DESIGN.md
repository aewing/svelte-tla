# Svelte TLA: V1 design and work plan

Svelte TLA proves things about Svelte components. You give it a component and the
properties that must always hold. It either proves them, shows you the exact clicks
and replies that break them, or says plainly why it cannot decide.

This is the design of V1. The [README](README.md) says what works today.

It does this by running **Svelte's real compiler output and real runtime** inside a
JavaScript engine written in Blood. That engine can save, compare and restore its
entire memory. So the tool can cover every state a component can reach under declared inputs
and limits, not a sample of them, and it never relies on a hand-written copy of how Svelte is supposed to work.

V1 is one release. Nothing ships until every gate in this document passes.

---

## 1. Rules the design must obey

1. **No hand-written Svelte semantics.** The compiler and runtime of the checked project
   are executed as they are. The few places that must know something about Svelte's
   internals are listed in section 12 and gated per Svelte version.
2. **No heuristics in a verdict.** Search order and invariant guessing may be clever.
   Whether something counts as proved may not. Every shortcut has a written soundness
   argument with conditions, and is not used where a condition is not established.
3. **Refuse, never guess.** An unsupported feature, an undeclared input or an exhausted
   budget gives an explicit non-pass with the reason and location.
4. **Exact state comparison.** Two states are the same only if their full normalised
   contents are the same. Hashes find candidates and never decide.
5. **Counterexamples are replayed** in real Svelte in a real browser before they are
   reported. A disagreement is a bug in this tool and is reported as one. The few that
   cannot be replayed are labelled (section 8.3).
6. **Completeness is measured against Svelte**: its language, its runtime and its own
   test suite.

## 2. What a result means

| Verdict | Meaning | Exit code |
|---|---|---|
| **Proved (all values)** | Holds for every value of each input marked `any`, and for the declared sets of all other inputs. Has a certificate (section 9.4) | 0 |
| **Verified** | Every state was visited that the declared inputs lead to, and nothing breaks a property in any | 0 |
| **Violated** | A sequence of steps breaks the property. Replayed in a real browser, or labelled as not replayable with the reason | 1 |
| **Refused** | Something needed is unsupported or undeclared. Names the source line | 2 |
| **Incomplete** | Time or memory ran out, no proof was found, or the page depends on something that no step does. Reports how far it got and what kept growing | 3 |
| **Tool fault** | Replay or an internal cross-check disagreed | 4 |

If nothing was checked and the component is not the reason, such as a wrong option, a missing file, or a program that cannot start, the exit
code is 5.

**What stands behind each.** "Verified" is explicit-state model checking: every state was
visited. It has no certificate. If the engine, the normaliser or a reduction is wrong, it can be wrong, and
replaying counterexamples does not reveal that, because a missed state has no counterexample. "Proved (all values)" has a
certificate, but the translation from JavaScript to formulas is still trusted. Section 12 lists all of it.

With several properties, the exit code is the first that applies in this order: Tool fault,
Violated, Refused, Incomplete, Verified, Proved.

**When properties are checked.** After each task and the microtasks that follow it, which is
when a browser may paint and a user may act. A condition that is briefly false in the middle
of a task is not a violation.

**Assumptions printed with every pass:** the Svelte version and build, the declared input
sets, the limits in section 6, the clock grid, libraries replaced by contracts, results taken
from the host, and that no counter passes 2⁵³. One root component is checked at a time. To
check two copies sharing module state, wrap them in a parent and check that.

**Builds.** Verdicts are for production output. The no-warnings checks run on development
output, because production removes the warnings.

"Proved" is relative to the parts listed in section 12. No verification tool avoids having
such a list. This one keeps it short and tests each entry.

## 3. Evidence so far

Prototypes were run to test the risky ideas before committing to them. Sources are in
[`prototypes/`](prototypes/). Versions: Svelte 5.63.0, Blood 0.0.19, cvc5 1.5.0,
Ethos 0.3.0, Node 26, Linux arm64.

### 3.1 Svelte's real runtime can be explored

Components were compiled by Svelte's own compiler, run on its real runtime, and driven through
every order of clicks and server replies. After each step the live heap was read, including
closures, and normalised.

| Component | Result | States | Steps |
|---|---|---|---|
| Checkout without a double-click guard | **Bug found**: click pay, click pay | 7 | 9 |
| Checkout with the guard | Closed, properties hold | 132 | 481 |
| Search box using `$effect` | **Bug found**: a slow old reply overwrites a newer one | 13 | 18 |
| Search box using `await` in the template | Closed, property holds, at most two replies outstanding | 708 | 1,728 |
| Legacy mode: stores, `$:`, `export let` | Closed | 67 | 134 |
| Keyed list with child components, context, effect cleanup | Closed | 69 | 257 |

The search box is the kind of bug this tool is for. Both versions look right in a quick test.
One is wrong under one particular reply order.

The guard on the checkout stops a double click, and the result above is only as good as what it assumes: that a reply
that fails means that nothing was charged. Let the server charge and its answer get lost, and the guarded checkout fails too:

| Checkout with the guard, compared by the facts in 3.5 | Result | States | Steps |
|---|---|---|---|
| A failed reply means that nothing was charged | Closed, properties hold | 18 | 69 |
| The server may charge although its reply is lost | **Bug found**: click pay, reply lost, click pay, reply ok. Charged twice | 23 | 71 |
| With an order number, which the server charges once, and a rule about the amount | **Bug found**: click pay, click "+", reply ok. The page shows 10, and 5 was charged | 16 | 25 |
| The order also cannot change once it was sent | Closed, properties hold | 18 | 66 |

Only the last two rows check that a finished page shows the amount that was charged. The first component breaks that rule as well. A pass is only as good as the properties and the
declared inputs, which is why both are printed with it. The legacy and list rows only test whether the
state space closes. No meaningful property was attached to them.

### 3.2 Why states never repeat without normalising, and the fix

Svelte's runtime contains counters that only ever go up. Compared literally, no two states are
ever equal, so exploration never ends. The guarded checkout reached 223 states and was still
growing when stopped at 55 seconds. Keeping only their order, and gaps up to 3, closed it at 132.

| Kind of ever-growing number | Example in Svelte | What matters | Status |
|---|---|---|---|
| Compared with each other | `write_version`, batch ids | Order, and small gaps, because code also adds and subtracts constants | Prototyped |
| Compared with constants | `runs` in `{#each}`, compared with 1 | The exact value up to that constant, then "more" | Prototyped |
| Turned into text | `$props.id()` | Which ones are the same, and clashes with hand-written text | Not prototyped |
| Clock readings | `performance.now()` in transitions | The distance from now | Not prototyped |

The second kind was discovered by the prototype. In a version of the keyed list run that ignored write
order, capping `runs` closed it at 22 states. Without the cap it was at 122 and still growing when
stopped at 55 seconds.

The core counter rule in section 7.2 was tested on every state of small spaces of up to 4,913 states. That is evidence and not a
proof. The argument for all sizes is part of item 6 and is not written yet. "None found" means that no two
states that behave differently were merged. Each rule was also taken away, to see that the test notices:

| Rule | With it: wrong merges | Without it |
|---|---|---|
| Gaps are kept up to one past the largest offset *difference* | None found | Two different states look the same |
| A stored offset stays attached to its counter | None found | Same failure |
| Only an offset beyond the largest or smallest counter becomes a counter | None found | Same failure |
| Zero counts as a counter once literals are compared | None found | Same failure |
| A limit learned late restarts the run | Bug found | A real bug is reported as absent |

Joining groups, generated text and clock readings were not tested.

### 3.3 Merged states behaved the same

When two histories led to the same normalised state, both were continued by every possible next
step and compared again.

| Component | Normalisation | Agreeing | Differing |
|---|---|---|---|
| Checkout | Order and gaps | 350 of 350 | 0 |
| Keyed list | Order and gaps | 189 of 189 | 0 |
| Legacy | Order and gaps | 68 of 68 | 0 |
| Two toggles | Order and gaps | 60 of 60 | 0 |
| Search box using `await` | Order only | 190 of 190 | 0 |
| Checkout | Write order ignored | 52 of 52 | 0 |
| Keyed list | Write order ignored | 59 of 59 | 0 |

"Write order ignored" here simply merges states and continues from the first one. That is a
measurement of how much there is to gain, not the sound method of section 7.3.

### 3.4 Blood can carry the load

A small state explorer was written in Blood, with whole-heap normalisation, exact comparison
and shared storage of repeated objects.

* 30,976 states and 464,640 steps, at 210 objects per state, took 9.0 s on one core of an
  Apple M1 Max.
* The cost is about 100 ns per heap object per step and grows linearly.
* Real Svelte states in section 3.1 had 680 to 1,030 objects. At that rate a full pass costs
  about 0.1 ms per step. This is an estimate from two measurements, not an end-to-end speed.
* Those states used only 425 distinct objects. Most objects in this test were identical
  filler, so real sharing will be lower.

### 3.5 Write order multiplies states

Independent writes in a different order give the same screen but different counters. Two toggles have
4 different screens, and three have 8. Counting order alone gives 13 and 79 states. Keeping gaps as
well, which correctness needs, gives 59 and 1,048. The excess widens so fast that the refinement in
section 7.3 is essential, not an optimisation. Without it, only small components would finish.

The refinement relies on the runtime asking few ordering questions. Between tasks, Svelte asks only whether a
dependency was written after the reaction that uses it last ran, and whether a derived still has the version it
recorded. Keeping just those answers gives:

| Component | Order and gaps | Only the answers asked for | Merged histories agreeing |
|---|---|---|---|
| Three toggles | 1,048 | 8 | 17 of 17 |
| Five toggles | not run | 32, one per screen | not checked |
| Checkout with the guard | 132 | 18 | 52 of 52 |
| Keyed list | 69 | 22 | 59 of 59 |
| Legacy mode | 67 | 8 | 9 of 9 |
| Search box using `await`, two replies outstanding | 708 | 27 | 41 of 41 |
| The same, three replies outstanding | not run | 71 | not checked |

Both planted bugs are still found. For the search box, ignoring order altogether gives 23 states, so the answers do
separate states there. These questions were found by reading Svelte's source. The product must find them by
running (section 7.3), so this shows how much there is to gain, not that the method is finished.

A refinement loop was prototyped in Blood on a small model of signals. It first forgets the
order and tries both answers whenever the order is asked for. A failure is replayed exactly. If
it was a false alarm, a second pass records the order of every dependency pair.

* A correct model raised one false alarm, and was proved on the second pass.
* A model with a real stale read was still caught, with a two-step trace.
* A separate certifier reduced 53,095 states to 216 and rejected a reduction that forgot a
  signal's value. It needs the unreduced states first, so it checks reductions and does not
  replace them.

### 3.6 Proofs for all values can be checked independently

This tests the solver and the checker, not Svelte. The formulas were written by hand and the claims are easy. Numbers in
the first five rows are exact whole numbers, without JavaScript's rounding.

| Claim | Solver | Separate checker |
|---|---|---|
| Quantity starts within 1 and any maximum of at least 1 | Proved | **Correct** |
| Adding one keeps it there | Proved | **Correct** |
| Removing one keeps it there | Proved | **Correct** |
| The same claim for *any* maximum | Counterexample: a maximum of 0 | not applicable |
| Paying keeps at most one payment in flight (strings and whole numbers) | Proved | **Correct** |
| The same step with the guard removed | Counterexample | not applicable |
| Adding one keeps a quantity in 1 to 3, any JavaScript number | Counterexample: 2.5 becomes 3.5 | not applicable |
| Adding one keeps a *whole* quantity in 1 to 3, floating-point arithmetic | Proved | **Incomplete**: 13 steps it cannot check |

Two design decisions follow.

* **The checker must be given the original problem.** On its own, it accepted a forged two-line
  certificate that simply assumed something false. Given the problem, it rejected the forgery
  and still accepted the real proof.
* **The solver's floating-point proofs cannot be fully checked today**, so section 9.3 does not
  rely on them.

### 3.7 What the prototypes do not show

* They used Svelte's custom renderer, not a browser DOM. Three bugs were then replayed on Svelte's normal output in Chrome.
* The components are small, with at most five controls each. Nothing here shows how a real page would do.
* Every component was compiled with Svelte's experimental `async` option on.
* The rows marked "Only the answers asked for" and "facts" rest on ordering questions, and on names of Svelte's fields, that
  were picked by hand.
* States were told apart by SHA-256 of their contents. The product compares contents (rule 4).
* Svelte's private fields were rewritten to ordinary fields so they could be read from outside.
* The heap was read from outside V8. That hides the code waiting on a pending promise, and
  timers, object prototypes and values stored on the global object were skipped. The
  asynchronous results are therefore strong evidence, not proof. An engine that owns its heap
  has no such blind spot.
* Failed replies were modelled as a `false` result. No promise was rejected.
* Counters, and the cap of 3 on gaps, were chosen by hand. The product must find both by use (section
  7.2).
* The runtime prototype cannot tell that a stored `version - 1` belongs to `version`, so it treats it as a
  counter of its own. That is weaker than the rule in section 7.2, and in general not enough.
* The refinement loop itself has not run on Svelte's real heap. Section 3.5 measured the result it should
  reach, using questions picked by hand.
* The merged-state check looks one step ahead.
* The formulas in 3.6 were written by hand, not generated from Svelte.
* **None of them ran on the JavaScript engine in Blood, which is the largest piece of work and came later.**

## 4. Architecture

```
 project files + spec
        │
        ▼
 ┌─────────────────────────────┐
 │ Front end (JavaScript)      │  project's own Svelte compiler and config
 │ compile, resolve, parse     │  → program image: syntax trees + source maps
 └──────────────┬──────────────┘
                ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ Blood                                                       │
 │                                                             │
 │  JavaScript engine ── browser model ── environment          │
 │         │                                                   │
 │  snapshots and normalised states                            │
 │         │                                                   │
 │  explorer ── refinement loop ── temporal checker            │
 │         │                                                   │
 │  symbolic executor ── proof obligations ── certificate check│
 └──────────────┬──────────────────────────────────────────────┘
                ▼
 ┌─────────────────────────────┐
 │ Replay in real browsers     │  real Svelte, same steps, same result
 └──────────────┬──────────────┘
                ▼
        report, trace viewer
```

**Why an engine of our own.** The alternatives were examined and rejected:

| Alternative | Why not |
|---|---|
| Model Svelte's scheduling by hand | The client runtime is tens of thousands of lines and its scheduling changes between releases. A model would lag and be subtly wrong |
| Translate components to TLA+ | Same problem, and it discards the runtime, which is where many of the bugs are |
| Drive V8 from outside | Cannot save or restore a heap, cannot see pending promise work, and costs a full replay per step |
| Embed an existing C engine | Its heap layout, collector and hidden state would all need to be normalised from outside, and it leaves the trusted core outside Blood |
| Extend `tla-ts` | No Svelte support, and it treats a whole async function as one step, which hides the reply-order bugs this tool exists to find |

## 5. JavaScript engine and browser model

### 5.1 Front end

* Uses the project's installed Svelte compiler, `svelte.config`, `vite.config` as Vite itself reads it, preprocessors and module
  resolution, for both client and server output, honouring every compiler option that changes
  output: `runes`, `accessors`, `immutable`, `css: 'injected'`, `fragments`, `hmr`,
  `namespace`, `customElement`, `compatibility` and the experimental flags.
* Strips TypeScript, resolves the module graph, and parses with acorn, the parser Svelte
  itself uses. Blood receives syntax trees and source maps.
* Records which component variable each compiled variable came from, so specs and traces use
  the names in the source.

### 5.2 Engine

* **All state is data.** Generators, async functions, promise jobs and closures live in the
  engine's heap. Snapshots are taken only between tasks, when the call stack is empty.
* **Whole language**: classes with private fields, proxies, generators, async iteration,
  destructuring, tagged templates, weak collections, regular expressions, typed arrays, BigInt,
  dates, and modules with top-level await.
* **Collection**: entries with unreachable weak keys are dropped during normalisation. Code
  that observes collection (`WeakRef.deref`, `FinalizationRegistry`) has every permitted
  outcome explored. Svelte's own tests ask for a collection. There it happens at once, which is one of
  the permitted outcomes.
* **Nondeterministic built-ins.** The current time is searched (7.2). `Math.random` and
  `crypto.getRandomValues` give the same row of numbers every time, in the search and in the replay. That is one of very many,
  so a component that uses them is Incomplete. `crypto.randomUUID` gives a text of which no part is in use anywhere. The replay gives the same. All that is
  assumed of it is that it never gives the same twice, and that what is in it makes no difference.
* **Arithmetic does not depend on the processor.** A multiply and an add are never merged into one
  rounding. V8 does that on ARM, and gives a different date there than on x86-64. Gates run on both.
* **Loosely specified maths** (`Math.sin` and similar) uses one pinned algorithm, and any
  verdict that depended on it lists that as an assumption. So is which pairs `sort` compares, which shows if the
  comparison contradicts itself or has effects. The engine asks for the same pairs as the pinned Chrome.
* **Locale functions** (`Intl`, `toLocaleString`) are pure, so each distinct call is answered
  by the host's implementation, recorded, and listed as an assumption. The default language is a setting of
  the run, like the time zone.
* **Server-side host parts** used by Svelte: `AsyncLocalStorage` and `crypto.subtle` digests.
* **Refused when executed**: `eval`, `new Function`, shared memory and workers, `Temporal`,
  `ShadowRealm`, and the old static properties of `RegExp` such as `RegExp.$1`, which browsers have
  and the standard does not. Their mere presence in a bundle is not an error.
* **The time zone is a setting of the run.** It is never taken from the machine, and every report
  names it.
* **Gate**: test262, using a committed list of tests. A test may be refused only under the name listed
  for it. Whatever is not run is listed with its reason: features that are not standard yet and that
  V8 lacks, and drafts the suite has not reviewed. The engine reports what happened and the gate
  decides, so an engine that is wrong without knowing it does not pass.

### 5.3 Browser model

Covers what Svelte's runtime and component code can observe. The model is library code in JavaScript that runs
in the engine, like the parts of the standard library that are written in JavaScript. So its state lives in the engine's heap
and is saved and compared like everything else. Native code in Blood does what JavaScript cannot.

* Nodes, namespaces (HTML, SVG, MathML), fragments, templates, shadow roots, and the full HTML
  parsing algorithm for `innerHTML`, `{@html}`, templates and hydration.
* Attribute and property reflection, class lists, inline styles, selector matching.
* Event dispatch: capture, bubble, composed paths, cancellation, passive and once listeners,
  and default actions such as submit, checkbox toggle and label activation.
* **Microtask timing**: after a listener called by the browser returns with an empty call
  stack, microtasks run before the next listener. For events fired by script, such as
  `el.click()` and `dispatchEvent`, they do not.
* Form controls: value and dirty flags, radio groups, selects including the customisable
  select, files, selection range, validity, reset.
* Focus, scrolling, fullscreen, pointer lock, visibility, `details` and `dialog`, media and
  image elements, custom elements, mutation observers.
* **Scripts in a page.** The text of `<script>` elements in a component's markup, and in what the server
  rendered, is known before the client starts. The front end parses it then, and it runs when a browser
  would run it. A script whose text is put together while the client runs is refused as `eval`.
* Timers, animation frames, CSS transitions and animations, Web Animations, `AbortController`, Trusted Types.
* **Where browsers differ**, the page does what the pinned Chrome does, unless two of the three browsers agree on a test
  of the web platform and Chrome does not. So a verdict is about Chrome of that version, and says so. Where Chrome and the
  others differ in what a handler of the page gets to see, the model can do both, and the explorer tries both (section 6).
* Roles and accessible names, which page queries in specs rely on.
* **Layout is an input.** Sizes, scroll limits, computed styles and
  intersection or resize notifications come from declared sets. The tool does not do layout.
* **Screens.** The size of the window, the pixel ratio and what media queries ask for are tried. The engine notes each question that
  the page asks, and the command searches once for each screen that the questions can tell apart: one width for each way in which all
  comparisons with widths can come out, light and dark, and so on. A question that a new screen brings up adds more screens, until there
  are none. A media query in a style sheet counts only once somebody needs a property that the rules in it set, so what only changes
  the looks costs nothing. A page that takes the width as a number gets 1280 and 390 pixels too, and the result says which sizes were
  tried. With more than 24 screens only one thing is unusual at a time, and the result says that. After 60 the search stops and is Incomplete. A mouse is always there: `hover`
  and `pointer: fine` hold.
  Where only the width of a line matters, a window of no declared size is taken to be 800 pixels wide or wider.
* **What only looks different.** Colours, `opacity` and the like move without a state of their own while no script reads such a
  computed style, asks for animations or listens for their events. So a pulse adds nothing. What says where something is and how large,
  such as `transform` or `height`, is left out too, until Chrome finds no place for a click of a violation. Then the search
  starts again with every frame of it. If Chrome shows no place for a click while something moves, the result is not Verified any
  more, because it can be there a moment later.
* **The cascade** knows layers, importance, nesting, media queries and `@supports`. `@scope` and `@container` are refused.
* **Refused when used**: documents inside frames and other windows, leaving the page, drawing on a canvas,
  and workers. Where nothing is declared for them, layout, the network and the state of loaded media are
  refused too, and not guessed.
* **Gate**: a committed list of web-platform-tests, plus identical behaviour to real browsers on every
  replayed trace. The suite's own runner runs them in Chrome, Firefox and Safari. A subtest that at least two
  of them pass has to pass here. The rest is listed by name. A test declares no inputs, so it may be refused, but
  only for something that Chrome was seen using while it ran that test.

## 6. The environment

An interaction bug is almost always about something outside the component happening at a bad
moment. Every such thing is an explicit step the explorer may take.

| Source | Steps explored |
|---|---|
| User events | Any event with a listener on its path, on any connected element that can receive it, between any two tasks |
| User changes with no listener | Typing, checking, selecting, toggling `details`, moving focus, selecting text and scrolling. Left out only while nothing reads the affected property. The first read switches it on and restarts the run, as in 7.2. Where the mouse is, what is selected and what has the focus are therefore no part of a state while nobody looks, and a click is one step while nobody listens for its halves. A read by the browser itself counts: `:checked` and `:focus` selectors, form submission and reset, cloning, and choosing which element receives a key press |
| Mouse | It goes to any element that can be under it. While somebody hears of moves, it also moves a little on the element where it is, by so little that no drag begins and no text is selected |
| Page load | The page is loaded at any time after the component is there: `readystatechange`, `load`, `pageshow`, and the `load` of style sheets. While nobody listens for these or reads `document.readyState`, that is no step of its own. The task in which Svelte lets go of the last event is never one, because nothing can tell when it runs |
| Gestures | One click is pointer down, mouse down, focus moving, mouse up, click, in browser order. Other tasks may run between them |
| Parent | Any declared prop change, at any time |
| Parent, during a call | When the component calls a function prop, the parent may change any of the props, answer calls that are open, unmount the component, and throw, all before returning |
| Parent, in one task | The same between any two microtasks of a task in which it was called or did something, and several of these together |
| Host promises | Each declared value or error, in every order, or never. Settled already when returned, between any two microtasks of the current task, in a later task, or during a later call to the parent |
| Clock | Between tasks it moves to the next deadline or frame, by any declared amount, or to just before, at and just after any limit the program has compared a duration with (7.2). Within a task it stands still, unless the program reads it 1,000 times without a pause. That program is waiting, so from then on each reading is 0.1 ms later |
| Timers | Every order consistent with their deadlines |
| Animation frames | At the declared frame intervals |
| Screen | If somebody hears of it, the window gets any other of the sizes that are tried, or the system goes from light to dark, asks for less motion and so on, one thing at a time. Width and height can change together, as when somebody turns a phone. The page can already read the new size, and hears of it in the next frame. A click or a timer can come in between. `resize` comes before the `change` of media queries |
| Browser | Declared visibility, online, storage and history changes |
| Differences between browsers | Whether an element that has the focus is told by `blur` and `focusout` when it is taken out. Chrome tells it while it is still in the page, so a handler can run in the middle of an update. Firefox and Safari do not. Whether an entry of `DataTransfer.items` is the same object each time it is read. In Chrome it is a new one. Whether a page is told of a violation if its default policy of trusted types throws for the code in a `javascript:` address. Chrome does not tell it. Whether an animation that is over stays so if `updatePlaybackRate` makes it slower. In Chrome it goes back to before it began |
| Teardown | Unmounting at any point, with the transitions that the parent can ask for or without them |

Microtasks are not a choice: they run in the order the standards specify.

**In the middle of a task.** Where the surroundings can do several things while the program runs, each of them is followed. The memory
between two microtasks is then a state like any other, except that nothing that is declared has to hold there. At one
moment the parent can change props, answer calls and unmount, in any order, and then throw. It does so also while the script of the
component runs, and it can still change props after the component is gone. It changes each prop at most once in a
task, and the report says so. Where Svelte forbids any change, as in a call that a template makes, the parent changes nothing.

**After unmounting.** The variables of a component that was taken away mean nothing any more. An invariant that reads one of them is
judged until then. One that reads only `ghost` is judged for ever, and so is one that also asks for `gone`, which says whether the
component was taken away. The report names each invariant that would be broken if its variables still counted.

**What only the layout knows.** The search takes every element that is shown for one that can be clicked, also next to the only thing
in it. If Chrome has no place for a click of a violation, because something covers the element or it is out of reach, the search is
done again without that click, but only where the page is exactly as it was then: its elements and attributes, what is in fields, what
is open, the rules of its sheets, what moves, and where the mouse and the focus are if anything looks at that. The same goes for a button
that is covered as soon as the mouse is pressed on it. The report names it as an assumption.
Without Chrome nothing is left out. An element is taken for one without any room only if it is empty, no rule gives it a size or
puts anything into it, and nothing around it stretches what is in it.

**What is under a mouse that does not move.** Something else is under the mouse when what was there leaves the page, goes to another place
in it, or cannot be under it any more: it has no box, `content-visibility` or a closed `<details>` keeps it from being drawn, it is not
visible, has `pointer-events: none` or is inert, also behind a modal dialog. In the search that is any element. When Chrome notices was
recorded for each kind of change:

* After a press or a release that took it out, put it elsewhere or left nothing of it to see, Chrome looks at the next frame. That frame
  always comes, without a promise about timers, because a page with a mouse on it is shown.
* After a timer, a key or a move it may look, and it may not. The search tries both, and again after each later
  task, whatever that did, because there are too many ways to change a layout to list them.
* Of `visibility`, `pointer-events` and `inert` Chrome only takes notice when something else changes the layout. The search tries both here
  too.
* Nobody knows how far away the next frame is, so the look can also come before a timer that waits for less. The same goes for what
  the program asked for with `requestAnimationFrame`.
* A press or a release always looks first.

Where only other parts of the page move, so that one of them comes under the mouse, or it goes away from there, only the layout knows. That
is not tried, and every report says so.

The replay looks for a place of the mouse from which Chrome does the same as the search. If there is none, the search goes on with what Chrome
showed, but only to find a violation that Chrome does repeat. Without one the verdict is Refused, with the steps. It is never Verified: a
larger window, another place of the mouse or a style that the replay did not see can give another element.

**How much time passes.** Once the program looks at the clock, time also passes between two other steps when no timer waits for it: just more than
each limit that the program compared two numbers with, or an hour, at most twice in a run. That finds a limit that is too short.
It is not every length of time, so such a search ends in Violated or Incomplete. With `never: ['waits']` it can end in Verified, and the report says so.

**When a click is one step.** What comes between its halves can matter although nobody listens for them: if what the press was on
is hidden, moved or covered by then, the click hits something else. So the halves are steps of their own as soon as the program looks
at one of them, and also as soon as what several clicks could hit is down to one of its parts, or to another part than before. Whether a click
does anything at all is read from the listeners on its path, and from the handlers that Svelte keeps on the elements for those that
it delegates. That is another thing that is specific to a version of Svelte (section 12).

**The keyboard.** What is typed is declared: `types` lists texts, and a person can type so that a field holds the beginning of one of
them, or take away what is there. Without `types` the report says that typing is not explored. Where somebody listens for keys, Tab, Enter, the
space bar, Escape and the arrows are pressed, and what the spec lists in `presses`, such as `Control+k`. Elsewhere only the keys that
do something by themselves. Letting go of a key is a step of its own once somebody listens for that or reads `repeat`, and until
then a key that is held down comes again. While nobody looks at the focus,
going to an element with Tab and pressing a key there is one step. That ends as soon as something can have the focus that Tab does not
lead to.

**What time it is.** The clock is no part of a state until the program reads it. Until then two states are the same if all that waits
is equally far away. After that they are not, until clock readings are normalised (7.2), so a search of a component that shows
the time does not end by itself.

**Input values.** Booleans, enumerations and unions of literals are taken from TypeScript
types. For anything unbounded, such as free text, the spec declares either a finite set or
`any`, which sends the property to the unbounded prover. If the program reads an input nobody
declared, the result is Refused, with the line that read it.

**Limits.** A component that sends a request per keystroke can have any number outstanding, so
its states never run out. `atMost` declares how many requests, rows or timers may exist at
once. A step that would cross the limit ends that run, after the state before it has been checked.
Longer runs are not covered, and the report says so. Without a limit the result is
Incomplete and names what kept growing.

**Declaring props.** `any(a, b)` is one of these at first, and the parent may change it to any other of them at any time. `oneOf(a, b)` is
one of these, and stays that. `returns(a, b)` is a function that gives one of these at once. `settles({ ok, error, throws })` is a function
that gives a promise, which is kept or broken with one of these at any time, or never. It throws only what is declared in `throws`.
Anything else is given to the component as it is.

**Narrowing.** A spec may switch off any row above, for instance a parent that never unmounts the component. The default is everything
on, and every row switched off is printed as an assumption. `never` lists them: `changesProps`, `unmounts`, `actsWhileCalled`,
`actsTwice`, `answersAtOnce`, `clicks`, `keys`, `hurries`, `interrupts`, `waits`, `screenChanges` and `otherBrowsers`. `screenChanges` leaves out that the screen changes while the page is open. Different screens are still tried. `waits` leaves out that time passes when nothing waits for it, and that somebody acts between two timers and not right after a step. `hurries` leaves out that a person does more before the frame that shows what the last
thing did. Any number of clicks can come before a frame if the page is busy, and each may start a transition, so without it such a
component has no last state. `interrupts` leaves out that a person does anything while a transition or an animation runs.
Svelte keeps how far one was when the next began, so there are as many states as pairs of moments at which two can be interrupted. `actsTwice` leaves out that the parent does several things in one task or anything between
two microtasks, which is what makes most searches large. A component that calls a function each time that it gets an answer needs `answersAtOnce`:
an answer that is always there at once keeps such a component in one task forever.

**Libraries.** Third-party JavaScript simply runs. Code that cannot run, such as a map drawn on
a canvas, can be replaced by a declared contract, which is printed as an assumption.

## 7. States

### 7.1 Normalisation

1. Start at the roots: document, global object, modules, pending jobs, timers, environment.
2. Number objects in the order they are discovered. Unreachable objects vanish.
3. Include everything hidden: closures, prototypes, promise state and waiting code, proxy
   targets and handlers, weak entries, property and insertion order, listener order. A variable of a scope is only
   part of it if the code of some function that is still there reads it, itself or through a function that it can make.
   What the page keeps for itself, such as every range that has to follow the document, it holds weakly.
4. Normalise ever-growing numbers (7.2).
5. Store each distinct object once. The state itself is stored as a tree of references, so
   states that differ in a few objects share almost all of the tree.

Only objects touched by a step, and those whose numbering changed, are redone. A debugging mode
redoes everything and requires the same answer.

### 7.2 Ever-growing numbers, without a list of names

The engine recognises these by use. An incremented slot becomes a **counter**. Every value taken
from it is kept as that counter plus a whole offset. Once a counter is compared with a literal, zero
joins its group as a counter that always exists. Numbers that do not count are kept exactly, so for a comparison they are
literals, wherever they come from. So `x - 1`, `x === 3` and `if (x)` are all the same
operation: comparing counters plus offsets.

**What is kept.** Counters that are still in use, or that a stored offset refers to, in order. The gap
between neighbours is kept exactly up to a cap, and as "at least the cap" beyond it. The cap is one
more than the largest difference between two offsets that have been compared, not counting comparisons where the counters differ
in the same direction as their offsets. If a counter is ahead of another one, it stays ahead when 1 is added to it, however far
ahead it was.

So the counters of a state fall into clusters: inside of one, all differences are known. A value that stays between the first and the
last of its cluster, or that has no cluster in use on its side, is a counter of its own from then on. A value that leaves its cluster towards another
one is stored as the last of its own plus an offset, because how far the other one is can no longer be told.

| Operation | Effect |
|---|---|
| Copy, or add or subtract a whole literal | Same counter, new offset. This includes `x++` |
| Store a value that does not leave its cluster towards another one | That value becomes a counter itself |
| Compare, subtract using only the sign, test for truth, compare with a whole literal, stored or not | Allowed. May raise the cap or join groups |
| Smallest or largest of several values | One of them. Counts as comparing them all |
| Test the type | Allowed |
| Join with fixed text, as in `c5` or `c5-label` | Generated text (below) |
| Use as a `Map` or `Set` key | Allowed. Counts as comparing with every number in it |
| **Anything else**: a literal that is not whole, an offset that keeps growing, comparing with a computed or input number, printing, other arithmetic, an object key or array index | The group becomes exact |

Object keys are excluded because JavaScript lists number-like keys in numeric order. Fractions are excluded
because they do not add exactly: `x + 0.1 + 0.2 === x + 0.3` is true for 4 and false for 8.

**What it cannot do.** Two counters that go up independently, where it matters how far one is ahead, have no end: each difference is
another state. Their offsets grow until the group is exact, and the search does not end by itself.

**Groups.** Each place in the program that counts starts as its own group, and what is learned is learned for the whole group.
Two groups that are compared become one from then on. Inside of a group each variable that starts to count there has its own
series of numbers, and how far one series is from another is not kept. So two `SvelteMap`s count separately, although the same
line of code increments both. As soon as numbers of two series are compared, that group has one series only, and the run starts
again. Series are numbered in the order in which they are found, so it does not matter which of two began first.

**Generated text**, such as `$props.id()`, is kept as text, counter, text. Comparing it with ordinary
text of the same form, such as a hand-written id `c3`, is a comparison with the literal 3. This includes
element ids, `for` attributes and selectors, so clashes are found. Reading its length or characters
makes the group exact. So does comparing two generated texts whose fixed parts differ, unless those parts
alone show they can never be equal: `row${a}` and `row1${b}` can both give `row12`.

**Learning restarts the run.** When a run discovers that two groups join, that zero joins a group, that the cap
must rise, or that a group must be exact, states merged earlier may have been merged wrongly. The run is marked and
starts again with the new fact. **Only a run that learned nothing may report a proof.** A violation
found on the way is still valid, because it is replayed.

Facts are recorded by source position. Groups only join, caps only rise, and a group whose cap rises
repeatedly becomes exact, so restarts end.

A quantity shown on screen is therefore exact automatically, and Svelte's internal counters are
normalised automatically, whatever they are called.

**How it is tested.** The gate does every step of its examples a second time with every gap that is said not to matter stretched
by a random amount. The state that comes out has to be the same. Then it leaves out one rule at a time, and this test has to notice each.

**Clock readings.** Allowed operations are subtracting two readings, adding a duration, and comparing
readings. States are equal if they differ only by when they happened. Three rules keep this correct:

* *Exact arithmetic.* `(1000.1 + 300) - 1000.1` is less than 300 in JavaScript. Clock readings are
  therefore multiples of 1/8 ms, where these operations are exact. Adding a duration off that grid, such
  as 33.3 ms, makes the group exact, and the report names the line.
* *Limits.* When a duration is compared with a value, as in `now - start > 5000`, that limit is recorded and
  the clock is also moved to it. Finding a new limit restarts the run.
* *Old readings.* A finished spring keeps its last reading forever. A reading older than any that has been
  used is stored as "old". If an old one is used after all, the age limit rises and the run restarts.

Until any of that is needed, there is a simpler rule. While no part of the program has asked for the time, the clock is turned back
to the first frame after each step. Timers and animations move with it, so what is due when stays the same. If the program asks after
all, the run starts again and the clock goes on. How long ago an animation ended is forgotten too, until its end is moved.

* *Moments between timers.* While timers run that were started at different times, it matters when each was started: a click half a
  second later can turn round which of them ends first. The engine keeps how long each timer takes, how long after it the timers come
  that it starts itself, and which of them come again and again. Any two deadlines, now or later, differ by what is left of those that
  wait and by whole lengths. So if all lengths are multiples of a long enough unit, each step is tried once between each two such
  points, and those are all moments that can be told apart. While all timers take equally long and
  start no others, they end in the order in which they began, and no moment matters. If there would be more than 24, only the moments are tried at which the
  order of two known deadlines changes, and the result is Incomplete and says so. `never: ['waits']` leaves these moments out.
* *Timers that are due at nearly the same time.* Browsers do not run timers to the millisecond. Chrome is up to 8 ms late with those
  that take 32 ms or more, and not with shorter ones. So of two that are due within 8 ms the search runs either first, unless it is
  certain which one comes first: the one that was started earlier and does not take longer, as the standard has it, or of two long
  ones the one that is due earlier. The rounds of an interval are due at whole lengths from its start. So if a timeout of 3 s starts
  right after an interval of 1 s, the third round always comes first. Timers of 0 to 3 ms that start one another take 4 ms each
  after the fifth.
* *What is already due.* A person can do something while a task waits that is due at once. A browser runs it before long, so more than
  three things in a row are not tried, and the report says so. Without that, each click could leave another task and nothing would end.
* *Late timers.* A page that is busy runs a timer even later. In Chrome each timer is also late by some tenths of a millisecond, so
  a long chain of them falls behind: after 100 steps of 10 ms by 20 ms or more. With two timers that overlap, the report prints as an
  assumption that neither happens. So it does that a frame comes every 16 ms, if somebody waits for one meanwhile. What is certain is
  that a chain is never early: against a timer that is due then, began before it and was not started by another one, it loses.

The grid and the declared clock movements are printed as assumptions. The grid is not what browsers do: Chrome gives readings in
steps of 0.1 ms, or finer. A proof that involves the clock speaks of a clock on the grid.

### 7.3 Refining away write order

* Start by forgetting the order between writes. When the program asks for it, explore both
  answers. This can only add behaviours, so if nothing goes wrong, nothing can go wrong.
* Any violation, error or refusal reached this way is replayed with exact counters. If it is
  real, it is reported.
* If not, find the first question in the replay whose exact answer differs from the assumed
  one. Track the order of that pair of writes, and start again.
* A pair is identified by where the two values written were declared, for example two `$state` lines in a
  component, not by the line in Svelte that steps the counter, which is the same for all of them. There are
  finitely many such pairs, and tracking one tracks it for every copy. When every pair is tracked this is the exact method, so the worst case is the unreduced search. That may
  itself end as Incomplete.
* Trying both answers can also make a loop inside one step run forever. A step over its budget is
  replayed exactly before anything is reported.

**Temporal properties need more.** Trying both answers can make a step look possible, or look
as if it changes something, when it never does, and fairness would then discard real failures.
So for temporal properties the loop continues until no order question is left open anywhere.
Each step then has exactly one outcome, the reduced graph matches the exact one step for step,
and fairness means the same in both.

### 7.4 Independent steps

In a given state, the explorer may follow some of the possible steps and leave the others for later. It
may do so only when **all** of these are established for the steps it follows:

1. At least one step is followed, if any is possible.
2. Along every run that starts with the other steps, nothing can interfere with the followed steps before
   one of them happens. This includes steps that only become possible later. Interference is judged from
   every object read and written.
3. The followed steps change nothing that any property, step property or ghost variable can read.
   Otherwise a state that breaks a property could be skipped.
4. No step is left for later around a loop forever. This applies to every property, not only temporal
   ones.
5. Counters are left out of the comparison only while their order is untracked (7.3). Once an ordering
   fact is tracked, steps that affect it interfere.

**Establishing condition 2.** What a later step will touch is not known in advance in JavaScript. So nothing is
predicted. Each stored state keeps a summary of what was read and written on every run explored after it. When that
shows a step that interferes with the followed ones, the explorer returns to the state and follows its other steps as well.
Three things are part of this, and without any of them it is wrong:

* *Whether a step is possible counts as read.* A step that makes another one possible or impossible interferes with it.
  Otherwise a step that is removed before it ever runs would never be seen.
* *Summaries travel back.* When a run reaches a state that is already stored, that state's summary is added to all states
  before it, and again whenever it grows, around loops too, until nothing changes. Only then may a pass be reported.
* *Runs that were cut.* After a limit, a refusal or an exhausted budget, later reads and writes are unknown. Every state from
  which such an end can be reached follows all of its steps.

This is dynamic partial-order reduction with stored states (section 15). It has not been prototyped. Svelte keeps its batches in variables that all components share, so how often two steps turn out to
be independent is unknown.

Where a condition is not established, every possible step is followed. For temporal properties using
fairness, this reduction is off.

### 7.5 Interchangeable values

`symmetric` declares a set of values that differ only in identity, such as user ids. The engine enforces it:
they may be stored, copied, used as `Map` or `Set` keys, and compared for equality **with other values of the
same set**. Any other use removes the declaration, restarts the run and is reported. That includes comparing
one with a literal, as in `user === 'admin'`, and using one as an object key. The rule covers specs too. It is
off for temporal properties and for specs that use `choose`.

## 8. Explorer and temporal logic

### 8.1 Search

* Breadth-first. Invariant violations are the shortest among the steps explored. Loops in
  temporal violations are made short, not guaranteed shortest. The reported trace is the same
  for any number of threads.
* Parallel across cores, spills to disk, resumable after a stop, within a memory limit the user
  sets.

### 8.2 Properties

* Safety: properties of a state, and of a step (before and after).
* Liveness: `eventually`, `leadsTo`, and `always` and `eventually` in each other, with
  fairness. More than two in each other are refused by name. Any mix of the two comes down to one of
  `always(p)`, `eventually(p)`, `always(eventually(p))` and `eventually(always(p))`. A failure is a path and a loop, and the replay goes around the
  loop and has to see the property broken in each round.
* `weak('submit')` says of **each call by itself** that it does not stay open for ever, and `weak('timers')` says of each timer that it
  runs at some time unless it is stopped. Otherwise one could starve while others go on. Normalising renumbers them, so every step
  records which old one became which new one, and fairness follows each of them around the loop. For a call or a timer strong
  fairness means the same: it can always go on for as long as it waits. So there is only `weak`. A timer that is set again
  and again before it runs breaks nothing here, because each of them is stopped.
* A task that never ends keeps everything else from happening. No fairness helps against that, and the browser confirms it when the
  page answers nothing any more. If it is a loop in which nothing repeats that the search could notice, it is refused after 30 million
  steps or 100,000 microtasks.
* A run may stop in any state unless fairness forbids it. A component stuck with nothing left to do is
  therefore a failure of `leadsTo`, although there is no loop.
* Fairness ignores `atMost` limits when asking whether a step is possible, so a limit never creates a
  violation.
* Nothing is fair by itself. The report prints what is declared as fair as an assumption. A timer needs `weak('timers')`, because
  a browser may hold timers back for as long as a page is not shown.
* A rule for steps is judged from the end of one task to the end of the next, and only if something changed that such a rule reads.
  Both sides are copies. What has the same in it is the same object in both, so `===` compares contents. What cannot be
  copied, such as an element or a function, is refused if a rule reads it. Mounting is not judged, and the report says so.
* Each rule and condition gets the state for itself. One that sorts a list that it reads changes nothing for the next.
* A condition about the variables of a component that was taken away counts as met, unless it asks for `gone`. An invariant
  says nothing then (section 6).
* Conditions and rules are judged between tasks, never in the middle of one.
* Where a search ends at a limit, the runs within what was seen are still judged. All of them can happen.
* Refinement: a component implements a simpler specification under a mapping.

**Checks on the spec itself.** A property that can never fail proves nothing. The report flags
properties whose condition was never met, steps that were never possible, fairness that excludes
everything, and handlers or branches never reached. `--mutate` breaks the component in small
ways and lists changes that no property noticed.

### 8.3 Replay

The harness runs real Svelte in a real browser, uses the browser's own trusted input rather than events
fired from script, and controls the clock, timers, frames, layout readings, random values and promise
results, so it can reproduce any order. If the browser does not agree at first, it is asked again with its frames as late as the
steps say. The events that come with a frame, and `close` of a dialog, are then kept back for no longer than a frame takes and sent again from script, and the
report says so. It cannot control garbage collection. It goes around a loop three times and
checks that the property is broken in each round. A violation that depends on collection is reported as Violated, *not replayable*, with
that reason.

## 9. Proofs for all values

Visiting every state cannot cover "any text" or "any number". This part can.

### 9.1 Method

1. Run the **same bytecode** with symbols in place of unbounded values, splitting on each
   branch. A state is then a heap *shape* plus a formula over its symbols.
2. Two states with the same shape are merged by proving that one formula covers the other.
3. For each shape, find a condition. Candidates come from the spec, from the component's own
   branches, and from solver-guided search.
4. Prove that the start satisfies its shape's condition, and that **every step from every shape
   lands in a listed shape whose condition holds**. A bad candidate fails here and is discarded.
5. Prove that each condition implies the property.
6. For temporal properties, the shapes and steps form a finite graph that covers every real run.
   If no fair loop in it breaks the property, the property is proved. This requires that every
   fair step can happen, and changes something, for all values of a shape or for none, and the same
   for every condition the property mentions. Shapes are split until
   that holds.
7. If any of this fails, the result is **Incomplete**, and shows the specific step that could
   not be ruled out, so a helping invariant can be added.

This is undecidable in general. No tool can promise an answer for every property. When any step of the method fails,
the answer is Incomplete and never Proved. What could still make a proof wrong is in section 12.

### 9.2 Lists of any length

Some rows are tracked exactly. All others are summarised as "any rows that satisfy the row
contract". A proof carries over to the real list only with these obligations, all proved
mechanically:

* Every action of a summarised row keeps the contract: its own state, shared context, callbacks
  to the parent, removal, reordering and key uniqueness.
* The tracked rows stand for any choice of rows, so nothing distinguishes them but their data.
* The property relates no more rows than are tracked. "No two rows share a name" needs two. "At
  most two are selected" needs three. A property relating more is Refused with the number needed.
* Totals over all rows need an invariant in the spec saying how each action changes the total.

Svelte's own list-update loop also has to be covered for any length. Its loop invariant is
supplied with the tool, and is **proved against the real Svelte code** by this same prover, once
per Svelte version. If the proof fails for a version, unbounded lists are Refused for it.

That proof assumes that nothing changes the list, its keys or its rows' order while an update is under way.
Every component must meet this, so it is a further obligation: creating, updating and removing a row must
not write to the list. A component that does so is Refused for unbounded lists.

### 9.3 Numbers and strings

* **Whole numbers.** Where both operands are whole and the *exact* mathematical result is
  within ±(2⁵³ − 1), JavaScript arithmetic is exact. That condition is proved at each operation,
  after which integer reasoning applies. Negative zero is tracked where code can see it.
* **Other numbers.** Translated to individual bits by the tool and solved as a pure logic
  problem. That kind of proof has a simple format which a small Blood checker verifies in full.
* **Strings.** Modelled as sequences of 16-bit units, as JavaScript defines them, not as Unicode
  characters.

### 9.4 What the certificate covers

A certificate is the list of shapes and conditions, plus one checked proof for each obligation.

* **Solver.** cvc5 searches for proofs and is not trusted. Ethos checks each one against the
  problem file the tool wrote, not only against itself (section 3.6). A proof with any step the
  checker cannot verify is not a proof.
* **Nothing left out.** A separate small program re-reads the certificate. It works out the possible steps
  from each shape itself, not from the certificate's own list. It confirms that each has an obligation,
  that its branches cover all cases (itself a checked proof), and that every resulting shape is listed.
* **Temporal results.** The same program redoes the search for a fair loop that breaks the property.
* **Not covered.** The translation from JavaScript to formulas, and the rules of sections 7.2 and 7.3 used to
  build shapes, are trusted and appear in section 12. The translation is tested by evaluating each formula on concrete states and comparing with real
  execution.

## 10. Writing specs

```svelte
<!-- Checkout.svelte -->
<script lang="ts">
  let { submit }: { submit: (total: number) => Promise<boolean> } = $props();
  let qty = $state(1);
  let status = $state<'idle' | 'sending' | 'done' | 'failed'>('idle');
  let total = $derived(qty * 5);

  async function pay() {
    if (status === 'sending') return;
    status = 'sending';
    try { status = (await submit(total)) ? 'done' : 'failed'; }
    catch { status = 'failed'; }
  }
</script>
<button onclick={() => { if (qty < 3) qty += 1; }}>+</button>
{#if status !== 'done'}<button onclick={pay}>pay</button>{:else}<p>thanks</p>{/if}
```

```ts
// Checkout.spec.ts
import { spec, settles, leadsTo, weak } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
  // The server may also charge and then its answer is lost. The page cannot tell that from being offline.
  props: { submit: settles({ ok: [true, false], error: ['offline', 'answer lost'] }) },

  // Extra variables that exist only in the proof.
  ghost: { charged: 0 },
  on: {
    'submit.ok': (g, accepted) => { if (accepted) g.charged += 1; },
    'submit.error': (g, why) => { if (why === 'answer lost') g.charged += 1; }
  },

  invariants: {
    neverChargedTwice: ({ ghost }) => ghost.charged <= 1,
    totalMatches: ({ state }) => state.total === state.qty * 5
  },

  steps: {
    doneIsFinal: (before, after) =>
      before.state.status !== 'done' || after.state.status === 'done'
  },

  temporal: {
    alwaysAnswers: leadsTo(
      ({ state }) => state.status === 'sending',
      ({ state }) => state.status !== 'sending'
    )
  },
  fairness: [weak('submit')]
});
```

This component breaks `neverChargedTwice`: pay, answer lost, pay, accepted (section 3.1). The page cannot repair that alone. It takes an order
number that the server charges once, an order that cannot change once it was sent, and a property that compares the amounts. What the
server does is then an assumption, and the report prints it.

* `state` reads component variables by source name. `view` queries the page by role, label and
  text. Both are typed from the component.
* Specs run in the same engine on a **throwaway copy** of the state, because reading a derived
  value can recompute it. Observing a component therefore cannot change it. Reads made by specs
  count as uses under section 7.2.

| TLA+ | Svelte TLA |
|---|---|
| `[]P`, `<>P`, `P ~> Q` | `always`, `eventually`, `leadsTo` |
| `x'`, `[A]_v`, `UNCHANGED` | `steps: (before, after)`, `unchanged` |
| `WF`, `SF`, `ENABLED` | `weak`, which is the same as strong for what waits (8.2), `enabled` |
| `\A`, `\E`, `CHOOSE` | `forAll`, `exists`, `choose` over declared sets |
| Refinement, `INSTANCE` | `refines(module, mapping)` |
| Constants, symmetry sets | `any`, `oneOf`, `symmetric` |

**Existing TLA+ modules.** `refines` also accepts a `.tla` file, so a component can be checked
against a protocol already specified in TLA+. V1 supports the finite language that TLC evaluates
and the standard modules. Unsupported constructs are refused by name.

### Checked for every component, with no spec

* No uncaught error or unhandled rejection.
* No Svelte runtime error or warning, including endless update loops.
* No duplicate keys in a keyed list.
* Server output and hydration agree, and hydrating ends in the same page and component state as
  mounting.
* When unmounting has ended, nothing goes on that was not there before mounting: listeners on the window, the document, other
  elements of the page and media queries, repeating timers, observers, and elements outside of the component. This is judged in
  every later state too, so a listener that is added when a late reply comes counts. If something is meant to stay, the spec says
  so with `leaves: ['a listener for resize on the window']`, and the report prints that as an assumption. A single timer may still
  run. What it does then is explored, and an error in it is found, as is one after a late reply. Not covered yet: timers and frames
  that always start the next one, subscriptions in other modules, attributes and styles that stay on elements outside, and what
  is left in the head or as text in the body.
* **The page is not out of date.** In each state everything that the markup reads is read once more, on a copy, and compared with what
  it was when Svelte read it last: conditions, lists, keys, components, snippets, promises, attributes, bindings and texts. Each `$derived`
  is computed again before that, unless the program assigned it, and only counts if the markup comes to something else. Another object
  with the same in it counts as the same. This finds a `Map`, a class or a plain variable that the page shows and Svelte does not
  watch. Nothing is said about a value that is another one each time it is read, or that depends on the time, on chance or on a
  declared function, about what is read in `untrack`, about a field between what somebody typed and the next time that Svelte reads
  it, and about what is on its way out with a transition. Private fields of a class and what is behind a getter are only compared where the markup reads them. If something that the markup
  calls changes what the page was made of, nothing is said about the whole page in that state, and the report prints that as an
  assumption. Objects that a list or a `{#key}` makes anew are compared with all that is in them, also with what the page does not
  show. What is more than 100 objects deep is not compared, nor
  what a list's new objects have in private fields. If a
  getter in a text asks for the time, nothing is said about the texts and fields that Svelte writes together with it. A function that remembers its last call can give another answer the second time, and
  then it is reported. If a part is meant to stay as it was, the spec says
  so with `mayBeStale: ['<p>']`, or `['$derived']`, and the report prints that as an assumption. The replay asks the same in the browser
  with the same code. So it confirms the state, but it is no second opinion on the rule.
* **No late reply wins.** For `await` in templates and deriveds, an older request never replaces
  the result of a newer one. In an `$effect` only the author knows which is newer, so there it is a
  one-line property, `latestWins(...)`.

The last two need to know how Svelte marks a derived as current, how its effects write the page and how it numbers its batches. They are
version-specific code (section 12).

## 11. Feature coverage

Because the real compiler and runtime run, most features need nothing special. What they need is
the right engine, browser and environment support, listed here.

| Area | Features | What V1 must supply |
|---|---|---|
| Runes | `$state` (raw, snapshot, eager, deep), `$derived` (by, deep), `$effect` (pre, root, tracking, pending), `$props` (id), `$bindable`, `$inspect` (with, trace), `$host` | Proxies, counters, microtasks |
| Blocks | `if`, `each` (keyed, indexed, else), `key`, `await`, `snippet`, `createRawSnippet` | DOM moves, promise steps |
| Tags | `@render`, `@html`, `@attach`, `@const`, `@debug`, declaration tags, expression tags | HTML parser, element lifecycle |
| Async | `await` in script, deriveds and templates, forks, `settled`, `tick`, `getAbortSignal`, boundaries with pending and failed | Every reply order, batch overlap, cancellation |
| Markup | Attributes, spread, object and array `class`, `<title>`, SVG and MathML | Attribute reflection, namespaces |
| Bindings | Value, checked, indeterminate, group, files, select, contenteditable, `open`, `focused`, media, image size, dimensions, `this`, function and component bindings | Form, media, focus and layout inputs |
| Events | Attributes, capture, passive, delegation, `on:` with modifiers, component events, `svelte/events` | Full dispatch rules |
| Directives | `use:`, `transition:`, `in:`, `out:`, `animate:`, `style:`, `class:`, `let:` | Web Animations, clock |
| Attachments | `@attach`, `createAttachmentKey`, `fromAction` | Runs as is |
| Motion | Transitions, easing, `Tween`, `Spring`, `prefersReducedMotion`, `flip`, `crossfade`, `onAnimationFrame` | Frames, layout inputs |
| Special elements | `svelte:window`, `document` (active, fullscreen and pointer-lock elements, visibility), `body`, `head`, `element`, `options`, `boundary`, `component`, `self`, `fragment` | Global targets, error routing |
| Styling | Scoped styles, `:global`, custom properties, nested and injected styles | Class output. Visual results are out of scope |
| Runtime API | `mount`, `unmount`, `hydrate` and their options (`intro`, `transformError`), `flushSync`, `untrack`, context, lifecycle, `createSubscriber`, `hydratable` | Runs as is |
| Stores | Writable, readable, derived, `$store` access, rune interop | Runs as is |
| Reactive classes | Set, Map, Date, URL, URLSearchParams, MediaQuery, `reactivity/window` | URL, date, browser inputs |
| Server | `render`, head and body, async rendering, `csp`, `idPrefix` | Server output in the same engine |
| Custom elements | Shadow and light, props, slots, form association | Custom element registry |
| Custom renderers | `createRenderer` | Runs as is |
| Legacy mode | `let` reactivity, `$:`, `export let`, `$$props`, `$$restProps`, `$$slots`, slots, `beforeUpdate`, `afterUpdate`, class component API, `svelte/legacy` (`run`, `handlers`, `createBubbler`, event modifiers) | Runs as is |
| Tooling | Preprocessors, TypeScript, `.svelte.js` and `.svelte.ts`, every option in 5.1, development and production output | Front end |

**Gate.** Svelte's own tests. At version 5.63.0 its suite has 4,233 sample folders. The 3,346 below have to
give the result they give in Svelte's own run, apart from those that Svelte skips itself:

| Suite | Samples |
|---|---|
| Runtime, runes mode | 1,530 |
| Runtime, legacy mode | 1,212 |
| Scoped styles. 74 mount what they compile, the others compare the CSS | 191 |
| Server rendering | 140 |
| Hydration | 87 |
| Custom renderers | 56, plus 24 on a DOM |
| Runtime in a browser | 50, plus 36 for custom elements |
| Runtime, XHTML | 13 |
| Runtime, production build | 7 |

The direct tests of signals, batches, stores, motion, reactive classes, proxies, attributes, error
handling and server rendering must pass too. The other 887 folders test the compiler, which runs
unmodified.

Most samples run several times: mounted, hydrated and rendered on the server. The parts of the suite that
depend on them also run in two other compiler settings: runes mode with asynchronous Svelte off, and the
runtime, hydration and custom renderer tests with fragments built as trees. The exact list, 17,867 test runs and 73 that Svelte skips,
is a committed file. It is taken from a run of Svelte's own test runner and not from counting folders, and is made again for each supported Svelte version.
Samples with planted mistakes run among them, so an engine that calls everything a pass fails the gate.

**Outside V1, because it is not Svelte:** SvelteKit routing and server behaviour, visual layout and
pixels, real networks and databases. SvelteKit modules can be imported and given contracts like any
other library.

## 12. What must be trusted

| Part | How it is kept honest |
|---|---|
| JavaScript engine, with its library in Blood and JavaScript | test262, Svelte's suite, replay in real browsers |
| Browser model | web-platform-tests, replay in real browsers |
| Normalisation and explorer | A written soundness argument for section 7, full recomputation mode, merged-state checks as in 3.3, models of the parallel explorer checked with Blood's own `verify` package |
| Reductions | Conditions in 7.3 to 7.5, and verdicts compared with every reduction off |
| Symbolic executor, shape merging, list summaries | Agreement with the explorer on finite inputs, formulas evaluated against real execution |
| Translation to formulas and to bits | Same, plus exhaustive tests on small number widths |
| Ethos, the bit-level checker, the certificate reader | Small, separate from the solver, tested with tampered and forged certificates |
| acorn and source maps | Same parser Svelte uses |
| Node, which runs the front end, removes the types from TypeScript, and answers questions on locales and time zones | To be pinned. Answers are recorded and printed as assumptions |
| Blood compiler | See below |
| Environment | Printed with every result |

Tests are not proofs. The engine is large and new, so the first two rows are where a wrong "Proved" is most likely to come from.

Not trusted: Svelte's compiler and runtime, which are the things being checked, and cvc5.

**Version-specific code.** Five things know about Svelte's internals: reading component variables by
name, whether a click does anything (section 6), the stale-value check, the late-reply check, and the list-update invariant. Each has a gate
that fails on an unsupported Svelte version. A project with a version that the gates did not run with is Refused, not guessed.

**`--certify`** repeats the visited steps in real Svelte in a browser and compares what is visible
after each. It is slow, and meant for results that matter.

**Blood is young.** It is a pre-alpha with no compatibility promise, and its documentation says its
ownership checker still accepts some unsafe programs. A memory error in the checker could in
principle produce a wrong proof. So:

* The compiler version is pinned by checksum and upgraded only when all gates pass.
* Bounds checks stay on in release builds.
* `--certify` and all release gates run twice with different memory layouts, and must agree on
  verdict, state count and a digest of the visited states.
* The certificate checkers are small enough to review by hand.

## 13. Work plan

Everything below is V1. The order is construction order, by dependency and risk. It is not a list of
releases, and no step produces something to ship.

Test lists are committed files. Each excluded test has a reason, and a gate fails if a test is
neither run nor excluded.

### Foundations

**1. Repository and gates.** Pinned toolchains, one command per gate, memory-capped test runs, imported
suites pinned by commit.
*Done when* every gate below exists, and fails when its feature is stubbed out.

**2. Calibration set.** The components used by later gates: those in 3.1, one per row of section 11,
one per row of section 6, and planted bugs with corrected twins. Also **every** fix in Svelte's
changelog, over a committed version range, that names a wrong result, stale value, crash or leak and
has a regression test. Each is pinned to the last version that had the bug.
*Done when* each entry records its expected verdict. Bugs are confirmed in a real browser, and the same steps
run cleanly there on the corrected twin.

**3. Front end.** Section 5.1.
*Done when* all 3,346 executable samples produce an image, for client and server where both apply.

**4. Engine core.** Bytecode, heap, objects, functions, classes, iteration, generators, async, modules,
proxies, errors.
*Done when* the committed test262 language list passes.

**5. Built-ins.** Collections, strings, regular expressions, numbers, dates, JSON, typed arrays, BigInt,
promises, URL, host-answered locale calls, server-side host parts.
*Done when* the committed test262 built-in list passes, and the URL platform tests.

**6. Snapshots and normalised states.** Sections 7.1, 7.2 and 7.5, with the written soundness argument.
*Done when* saving and restoring at every task boundary changes no test262 result, incremental and full
recomputation agree throughout, and small models of each rule in 7.2 pass exhaustively, with each
condition shown necessary by a failing variant. This includes joining groups, generated text and clocks, which
the prototype did not test.

### Browser and Svelte

**7. DOM tree and HTML parsing.** *Done when* the committed parsing, node and selector tests pass.

**8. Events, forms, focus, media, observers, accessible names.** *Done when* the committed tests pass.

**9. Time.** Timers, frames, animations, virtual clock. *Done when* the committed tests pass.

**10. Svelte conformance.** Client, legacy, server, hydration, custom elements, custom renderers.
*Done when* the samples and direct tests in section 11 pass, in every setting listed there, with item 6's agreement check on.

### Checking

**11. Spec language.** Types, state and page access, ghost variables, step properties, declared input sets.
*Done when* every calibration spec, evaluated along the recorded browser run of its component, gives the
recorded value after each task.

**12. Explorer.** Parallel, disk-backed, resumable, deterministic. *Done when* thread count never changes a
verdict or a trace on a committed set of finite models, less memory changes a verdict only to Incomplete, and its
own model passes in Blood's `verify`.

**13. Environment.** Section 6. *Done when* every component in 3.1 closes with **no counter names listed anywhere**,
as do a transition and a spring, and for each row of the table in section 6 the calibration bug that needs that
step is found with the row on and missed with it off.

**14. Built-in properties and spec checks.** Section 10, vacuity reports, mutation. *Done when* each built-in
property catches its planted bug and passes the corrected twin.

**15. Refinement and independence.** Sections 7.3 and 7.4, with their written soundness arguments. *Done when*
verdicts match the unreduced search on every calibration entry without temporal properties that is small enough
to run unreduced, and dropping any single condition of 7.4 makes a test fail.

**16. TLA+ modules.** Parser, evaluator, standard modules, mapping. *Done when* it agrees with TLC on a committed
list drawn from the public TLA+ examples. Where TLC is known to be wrong, there and in item 17, the list holds the
right answer or leaves the model out, with the reason.

**17. Temporal logic.** Liveness, fairness, refinement. *Done when* it agrees with TLC on a committed set of finite
models, half of them failing, matches the unreduced search on the calibration entries with temporal properties,
and gives the recorded verdict on tests for each rule in 7.3 and 8.2: order
questions left open, renumbered requests, runs that stop, and limits.

### Proof for all values

**18. Symbolic execution.** Same bytecode, shapes, merging, translation to formulas. *Done when*, on finite
inputs, it gives the same verdicts as the explorer on every calibration entry.

**19. Bit-level solver.** Translation of decimal arithmetic, a logic solver, and its proof checker.
*Done when* it matches the engine exhaustively at small widths and on the committed edge cases at full
width, and every proof is checked.

**20. Invariants and lists.** Sections 9.1 and 9.2, with their written soundness argument. *Done when* every
calibration entry marked unbounded gets its recorded verdict, every row of section 11 that takes numbers or text
has at least one property recorded as Proved (all values), the list-update proof passes for each supported Svelte
version, and no planted bug is ever proved.

**21. Certificates.** Section 9.4. *Done when* every "all values" verdict has a complete checked certificate.
Certificates with a changed proof line, a forged assumption, a missing step, a missing branch, a missing shape
and a hidden loop are all rejected.

### Product

**22. Replay and certify.** Chromium, Firefox and WebKit. *Done when* every counterexample in the calibration
set replays in all three, or is recorded as a browser difference or as not replayable under 8.3.

**23. Command line, reports, trace viewer.** Check, watch, explain, replay, certify. JSON and CI output. A
step-by-step viewer showing page, state, pending work and source line. A Vitest adapter.
*Done when* every verdict type has an end-to-end test on a real project layout.

**24. Fault planting.** Deliberate faults in the engine, normaliser, reductions, translation and proof
generator, at least one per rule in sections 7 and 9. *Done when* every planted fault is caught by a gate.

**25. Documentation, packaging, performance.** Guides, every refusal explained, builds for each platform Blood
supports. *Done when* the targets below are met.

### Performance targets

On one performance core of an Apple M1 Max, unless stated.

| Measure | Target |
|---|---|
| Steps per second at 1,000 live objects | 5,000 |
| Checkout component, full proof | Under 1 second after compile |
| Memory kept per additional state, averaged over the calibration set | Under 1 KB |
| Scaling from 1 to 8 cores | At least 5 times |

These are targets, not measurements. 5,000 steps per second leaves 0.2 ms per step. A full normalising pass
alone is estimated at 0.1 ms (3.4), so the target depends on redoing only what changed. The memory target
depends on the shared tree in 7.1.

### V1 is finished when

1. All 25 items meet their "done when" at the same commit.
2. No gate has an unexplained exclusion.
3. Every planted fault in item 24 is caught.
4. No calibration entry with a known bug is reported as Proved, and none reports Tool fault.

## 14. Main risks

| Risk | What is known | Response |
|---|---|---|
| The engine is large | test262 has nearly 24,000 language tests alone. The engine is being built (item 4) | Early in the plan, with a precise external gate |
| Components with many independent parts still explode | With write order kept, 8 screens become 1,048 states. Keeping only the ordering facts Svelte asks for brings that back to 8, but finding those facts automatically has only been tried on a small model | Refinement, independence, checking parts against contracts. Otherwise Incomplete, never a false pass |
| The richer environment in section 6 multiplies steps | Gestures and calls back into the parent were not in the prototypes | Independence, and narrowing that is printed as an assumption |
| Some history in the runtime does not normalise | One unexpected case, `runs`, was found by prototype and handled | Item 13 gate, plus a report that names what keeps growing |
| Restarts make runs slow | Not measured | Facts learned for a Svelte version are cached as a starting point. They only ever make a run more exact |
| Automatic invariants are not found | Expected for some properties | Show the failing step, accept helping invariants |
| Unbounded lists and decimal numbers | Designed, not prototyped | Declared-input results still available, and labelled as such |
| Browser model differs from browsers | It does. The gates of items 7 to 10 measure how | Platform tests, and replay on every counterexample |
| Blood changes or miscompiles | Pre-alpha, no compatibility promise | Pinning, double runs, small checkers |
| Svelte changes | Scheduling changes between releases | Runtime behaviour needs no rewrite. The five version-specific parts in section 12 may |

## 15. Where the ideas come from

Little of the method is new. What may be new is storing and comparing the whole state of a UI framework's own runtime.

| Idea here | Known as |
|---|---|
| States and steps, invariants, `leadsTo`, fairness, refinement | TLA+ and its checker TLC. The tool checks components with properties in the style of TLA+. It does not translate components to TLA+ |
| Numbering objects in the order they are found (7.1) | Heap canonicalisation, as in Java PathFinder and in work by Iosif on heap symmetry |
| Forgetting write order and bringing it back when a false alarm needs it (7.3) | Counterexample-guided abstraction refinement (Clarke, Grumberg, Jha, Lu, Veith) |
| Independent steps (7.4) | Stubborn sets (Valmari), ample sets (Peled), persistent sets (Godefroid), dynamic partial-order reduction (Flanagan, Godefroid) and its form with stored states (Yang, Chen, Gopalakrishnan, Kirby) |
| Interchangeable values (7.5) | Scalarsets (Ip, Dill) |
| Symbolic runs and inductive conditions (9) | Symbolic execution and predicate abstraction |

**Other tools, and when to use them instead.**

| Tool | What it does | What this adds |
|---|---|---|
| Playwright, Vitest and other tests | Run the orders of events that somebody thought of | All orders, within the declared inputs |
| fast-check and other property-based testing | Random orders, shrunk when they fail. Its scheduler (`fc.scheduler`) is made for reply orders, and would find the bugs in 3.1. Works today, on anything | A result when nothing is found. Until V1 exists, use this |
| Quickstrom, Bombadil | Check temporal properties of any web page in a real browser by random exploration | A result when nothing is found, and reading component state. Those work on any page and framework, today |
| R4, EventRacer, WebRacer | Find races between events in web pages. R4 goes through the orders systematically, without storing states | Stored states, so that a search can end where a component goes round in circles |
| TLA+ with TLC or Apalache, Quint, Alloy | Check a model that you write | No model to keep in step with the code. For a protocol between services, a model is the better tool |
| λJS, KJS, JSCert, JSExplain, JSkel, ESMeta | Precise semantics of JavaScript, some of them derived from the standard | They are far better founded than an engine that is only tested. They have no DOM, and are not made to visit millions of states |
