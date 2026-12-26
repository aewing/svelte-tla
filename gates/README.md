# Gates

A gate decides whether an item of the [work plan](../DESIGN.md#13-work-plan) is done. There is one command for all of them:

```sh
node gates/run.mjs          # all 25
node gates/run.mjs 4        # one item
node gates/run.mjs 4 --part 0/2   # a share of it, so that several machines can split the work
```

It exits with 0 only if every gate asked for passes. An item passes only if nothing its row in `items.mjs` lists as missing
is still missing. A share is reported as a share and never as done.

[done.json](done.json) lists the items claimed done. The "Items claimed done" job runs their whole gates with Svelte TLA's
own engine from this repository, on x86-64 and ARM. That job, and no other, says what works.

`node gates/selftest.mjs` checks the gates themselves. They must fail for an engine that is missing, stops early, says the
same thing to everything, answers twice, or refuses something it should run.

## Pages that say the same as Chrome

[same/](same) has pages for what the engine once did in another way than Chrome while no test of a suite noticed.
`node gates/same/run.mjs` compares what they say with [what the pinned Chrome said](same/chrome.json), and with
`--engine chrome` it checks that record. Chrome plays animations in real time and can come late on a busy computer, so it gets
up to five tries at a page. The engine gets one.

## Going back

With `TWICE=1` the engine copies its memory before every task, does the task, goes back to the copy, and does the task
again. It gives up if the second time prints anything else. Whatever comes after starts from the second time. So a page or
a test of Svelte that gives the same answer in this mode has gone through hundreds of copies of the memory.

## Whole runs

`node gates/temporal/run.mjs` makes random small graphs of states and steps, and asks of each whether a run breaks a property of
whole runs. The engine, an automaton written apart from it, and for some of them TLC have to say the same. Each run that the
engine names is walked step by step.

## Random programs

`node gates/random/run.mjs --seed 1 --count 5000` writes random programs, runs them in the engine and in Node's V8, and
compares every line that they print. They mix what suites test one by one: getters, proxies, iterators and conversions
that run code in the middle of an operation, with asynchronous functions, generators and classes around them. A seed always
gives the same program. A program that never ends in V8 cannot be compared, and those that the engine refuses are listed.

It found faults that no test of test262 has, which the engine passed: `break label` out of a labelled `for (of)` started
the function again, the fields of a class were made after the default values of its constructor's parameters, and
properties, calls to proxies and the closing of iterators came in another order than in V8.

## test262 (items 4 and 5)

The engine does not say whether a test passed. It gets a list of files to run, in which every job looks alike, and
reports what happened: where it stopped, with which error, and what was printed. [judge.mjs](test262/judge.mjs) describes
both, and decides. A random line is added to the end of every test, so an engine that stops early without noticing is
caught, and so is one that runs on past an error. Tests with a known answer are mixed in at random places.

This guards against an engine that is wrong without knowing it. It is no guard against one built to cheat, which could
read what is expected from the test files.

Every test for a standard feature runs, in sloppy and strict mode where both apply. It has to pass, or be refused for the
reason listed for it. Anything else fails the gate, and so does no answer. All runs are in the time zone of Los Angeles,
because an engine that ignores zones would pass every date test in UTC.

* Features that are not in the standard yet are left out, unless V8 passes at least half of their tests. Pages can use
  those. The gate prints which are left out.
* The folder `staging` is left out, because the suite has not reviewed it. Tests of `Intl` (`intl402`)
  that V8 fails are not asked of the engine, because the engine hands calls that depend on a language to V8.
* `recorded.json` lists the runs in which text is run as code, which the engine has to refuse. V8 was watched running every
  test to find them. With `--engine v8` the gate finds them again and fails if the list is different, because a run listed
  there by mistake would be excused. The file also fixes the number of runs, so a half-finished download cannot pass for a
  shorter list.
* `v8-known.json` lists where V8 differs from test262. It applies only with `--engine v8`, which checks the gate against a
  real engine. It never excuses Svelte TLA's own.
* Tests of tail calls are turned around for Svelte TLA's own engine: they have to overflow the stack, as they do in every
  Chrome. An engine with tail calls would call a component correct that crashes there.
* `node gates/test262/record.mjs` makes both files again.

## Web platform tests (items 5, 7, 8 and 9)

[folders.mjs](page/folders.mjs) says which item runs which folder, and which folders nobody runs, with the reason. The "Page
tests" workflow runs them in Chrome, Firefox and Safari with the suite's own runner. `page/record.mjs` turns the three
reports into [tests.json](page/tests.json): for each test, how many subtests at least two browsers pass, a digest of their
names, and the names of the others. The engine has to pass all of the first kind, and nothing is asked about the others. A
test is left out, by name, if fewer than two browsers finish it, if no subtest passes in two, if it runs in a worker, if it
acts on the browser in a way that the gate cannot, or if it crashes Chrome,
because then what it uses can be seen only in part. A browser that times out or stops with an error has not finished, so another recording can
differ in a few tests. The customisable select is in the design and only Chrome ships it, so
there Chrome alone decides.

The engine gets a page, its address, and a folder of files. There is no server, but what the page loads or fetches from its
own origin is read from that folder, and so is no use of the network. Files that the suite's server would fill in with
nothing more than addresses are filled in beforehand. [judge.mjs](page/judge.mjs) describes the job and the answer. The suite's own
`testharness.js` runs in the page, and gives its results through a function that the engine provides. They carry a mark
that is new for every test. Pages with a known answer are mixed in. Most contain a mistake.

A test acts as a person through the suite's `test_driver`. The gate hands its commands to the engine, or to Chrome's own
input when it checks itself. It changes the suite's side of that in three ways:
* A click and typed keys go straight to the element. The suite measures the element first, which needs layout.
* `get_computed_label` has an answer. The suite's stub knows the command only as `get_computed_name`, so without this no
  browser could pass.
* Commands run one after another, each until the next frame is drawn. Shift, Control, Alt and Meta stay down until the end
  of the text, as in WebDriver.

A test may be refused only for something that it really uses and that section 5.3 of the design refuses. That is not
guessed from its text. The "Page gate" workflow runs every test in Chrome, watches which of these things the page uses,
and fails if the committed list says anything else. Where a pointer goes counts as layout, unless it goes to the middle
of an element that has nothing else there. So does the choice of a picture's file, once a page looks at the picture or
waits for it. A file that the whole suite has and the pinned part does not is an error, and
[references.mjs](page/references.mjs) finds those. Chrome gets up to five tries where it differs from the list, because
some pages depend on how busy a machine is, and the list stands if Chrome does what it says in one of them. 99 of 7,808
pages are listed as ones that Chrome passes only sometimes, and what Chrome answers to them is not checked. The engine
has to pass them, and gets one try. A subtest that fails before the refusal still counts as a failure. A page that is
refused checks nothing after that point, so the gate prints how many subtests were excused, and the item is not done
until the list of what the engine refuses is committed and reviewed too.

So a gate that passes does not say that the engine can do all of these pages. This is the most that it may refuse:

| Item | Pages | May be refused | Subtests in them | May go unchecked |
| --- | --- | --- | --- | --- |
| 5 | 50 | 5 (10%) | 10,690 | 1,489 (14%) |
| 7 | 2,564 | 1,542 (60%) | 199,912 | 124,890 (62%) |
| 8 | 4,686 | 2,919 (62%) | 82,133 | 62,247 (76%) |
| 9 | 508 | 271 (53%) | 7,012 | 4,989 (71%) |

Frames and leaving the page make up most of it, because the suite tests with them even where the subject is something
else. Every use of the engine for a proof has the same limit: a component that needs one of these gets no verdict.

The workflow also runs every test unwatched, through the same gate and with the same files as the engine. Where Chrome fails
there, [chrome-known.json](page/chrome-known.json) names the test and the cause. Some pages pass at one time and fail at another, with the same Chrome and the same list. They have a cause
of their own, and only for them are both allowed, until the version of Chrome changes. That list excuses only Chrome. Where the
engine fails a page that Chrome never passes, Chrome is asked again, and the engine has to fail the same subtests and no others.

## Svelte's own tests (item 10)

[tests.json](svelte/tests.json) lists every test of Svelte's that runs components or runtime code, by the name Svelte's
runner gives it, in three compiler settings. `svelte/record.mjs` makes it from that runner's own report, and the "Svelte
tests" workflow fails if the committed list is not exactly what the pinned Svelte gives. Test files that only look at
compiler output are named in `svelte/list.mjs`.

The engine needs the packages of [front/harness](../front/harness) for these tests: `(cd front/harness && npm ci)`, once.

A test passes if it ends without an error after exactly as many checks as it makes in Svelte's own run. No refusal is
allowed. A check is counted once it has succeeded, so an engine that loses the error of a failed check gets the number
wrong, and so does one that leaves out a check without noticing. What counts as one check is written in
[count.js](svelte/count.js). Helpers that only throw are not counted, and some tests make no check. There the gate knows
only that the test ended.

**Where the page is not a browser's.** Svelte's own runner uses jsdom for most of these tests, and some of them expect what jsdom
does and no browser. For those tests, and for nothing else, the engine's page does the same. Svelte's tests that need a real browser
get the page as it is, and so do the web platform tests and every component that the tool checks.
[92-jsdom.js](../engine/page/92-jsdom.js) holds every difference:

| Difference | Why |
|---|---|
| Every box is empty and in the corner, the window is 1024 by 768, nothing is fetched, and leaving the page does nothing | Without this the engine refuses, because layout and network are inputs that nobody declared |
| There is no `inert` property and no `matchMedia` | jsdom lacks them, and the expected markup of transitions lacks `inert=""` |
| `getComputedStyle` gives an empty text for most properties that nobody set. Style values are kept as written, and a URL in one without quotes | jsdom does not fill in the values that a browser has |
| A sound plays at once, a select is a plain one, a frame has nothing in it, and styles never move | jsdom has none of these |
| A promise that fails and that nobody asked about is told at once | It is Node that tells, and not a page |
| Exceptions of the page are errors of another realm, and one has jsdom's words | Some tests compare them |

With the first row kept and all others taken away, 19 of a sample of 1,390 runs fail, nearly all on `inert`. So this suite says little
about those things. The web platform tests have to.

`svelte/canaries/` holds planted samples for each of Svelte's harnesses, and test files without samples get a planted test.
Most contain a mistake: wrong text, attribute, element, order or log, a wrong result after a click, a failure that comes
late, an error or warning that never comes. An engine has to fail them with the same kind of error. Two pass in one
compiler setting only, so an engine that ignores the settings is caught.

**What an engine gets and does.** A job is `{ id, setting, root, file, name, canaries }`: the test `name` in the test file
`file` of the pinned Svelte in `root`, with the samples in `canaries` added as `svelte/instrument.mjs` adds them. The
engine provides what Svelte's harness needs: vitest's and chai's functions in the versions of Svelte's own lockfile, a page,
and the compiled output. It counts checks as `count.js` does. The answer is `{ id, end, checks, error, message }`, where
`end` is `done`, `threw` or `refused`. Two things that components cannot do, the harness can: ask for a garbage collection,
and run the scripts of a page that the server rendered. The clock is the run's own, so a test that measures time measures
that and not how fast the engine is.

## TLA+ models (items 16 and 17)

[models.json](tla/models.json) holds what TLC, the reference model checker, says about each model: whether it holds, or what
fails, after how many states, and how many different states there are. `tla/record.mjs` makes it, and the "TLA+ tests" workflow
asks TLC again and fails if any answer has changed. The gate itself needs neither TLC nor Java.

The models are the public TLA+ examples that TLC searches completely in under five minutes, TLC's own test models, and
random ones. Item 17 gets every model with a temporal property, and item 16 the rest. About half of item 17's models fail.
The recording also compares every example with the outcome that the examples' own list gives, and fails if they differ.

**TLC is not taken at its word where it is known to be wrong.**

* With SYMMETRY or VIEW it looks at fewer states, which is not sound for temporal properties. Models with such a property are
  recorded without either, or left out if that takes too long.
* It stops at the first failure and can name something inside a property. So when a model fails, each invariant and property,
  and deadlock, is checked alone. The name recorded is the configuration's. Of the failures with the fewest states, or of
  several temporal ones, any is accepted.
* It evaluates `@'` wrongly inside EXCEPT. For the eleven tests of that, the answers are those that a proof next to the tests
  gives. TLC's own is kept beside them as `tlc`.
* Where TLC gives up for a reason of its own, such as integers of 32 bits, there is no answer to compare with. Those models
  are listed under `left_out` with the reason. So are models that take too long, that ask about TLC itself, or whose outcome
  depends on what TLC picks at random.

Some models make no sense: they do not parse, their configuration does not fit, or they add a number to a string. TLC says
so, and an engine has to say which of these it is. With constraints, TLC's way of cutting off the search is a convention and
not part of TLA+. [judge.mjs](tla/judge.mjs) writes it down.

**Random models.** [random.mjs](tla/random.mjs) makes 900 systems for item 17: one variable with random steps, two processes
that compete for a place, and systems that should refine another. [values.mjs](tla/values.mjs) makes 560 models for item 16
that compute values, one kind of operator each: numbers, sets, functions, sequences, tuples, strings, records, CHOOSE, CASE,
recursion. Every second one has one wrong value and has to fail there. [small.mjs](tla/small.mjs) is a second evaluator for all
of these, which shares nothing with TLC. The self-tests check that it agrees with every recorded answer. Then they plant
mistakes in it, such as strong fairness taken for weak or a division that rounds the wrong way, and each mistake has to be
noticed by at least five models.

A model may be refused only if it uses an operator that `refusals` in [list.mjs](tla/list.mjs) names, such as one that reads
files or TLC's own registers. That a module with such operators is imported is not enough. An engine that can run such a model
has to agree with TLC. The gate prints how many were refused. The self-tests check that enough models of every verdict are
left that nobody may refuse.

**What an engine gets and does.** A job is `{ id, module, config, libraries }`, all paths. The answers are described at the top
of [judge.mjs](tla/judge.mjs). What is compared, besides the verdict and the name of what fails:

* The length of a counterexample, for failures after finitely many steps. It has to be the shortest.
* The number of different states, where the model holds or only a temporal property fails. If TLC stopped early, the states
  are counted in another run. The number is not compared for models with SYMMETRY or VIEW.
* The counterexample itself, for temporal properties of random models: it has to be a behaviour of the system, be fair, and
  break the property. For the other models the counterexample is not checked yet, and item 17 lists that as missing.

Pinned tools and suites are fetched by `node toolchain/get.mjs NAME...` into `.cache`, or into `SVELTE_TLA_CACHE`.
