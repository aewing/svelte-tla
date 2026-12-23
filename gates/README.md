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
* The folder `staging` is left out, because the suite has not reviewed it. `intl402` has no gate yet, so item 5 cannot pass.
* `recorded.json` lists the runs in which text is run as code, which the engine has to refuse. V8 was watched running every
  test to find them. With `--engine v8` the gate finds them again and fails if the list is different, because a run listed
  there by mistake would be excused. The file also fixes the number of runs, so a half-finished download cannot pass for a
  shorter list.
* `v8-known.json` lists where V8 differs from test262. It applies only with `--engine v8`, which checks the gate against a
  real engine. It never excuses Svelte TLA's own.
* `node gates/test262/record.mjs` makes both files again.

## Svelte's own tests (item 10)

[tests.json](svelte/tests.json) lists every test of Svelte's that runs components or runtime code, by the name Svelte's
runner gives it, in three compiler settings. `svelte/record.mjs` makes it from that runner's own report, and the "Svelte
tests" workflow fails if the committed list is not exactly what the pinned Svelte gives. Test files that only look at
compiler output are named in `svelte/list.mjs`.

A test passes if it ends without an error after exactly as many checks as it makes in Svelte's own run. No refusal is
allowed. A check is counted once it has succeeded, so an engine that loses the error of a failed check gets the number
wrong, and so does one that leaves out a check without noticing. What counts as one check is written in
[count.js](svelte/count.js). Helpers that only throw are not counted, and some tests make no check. There the gate knows
only that the test ended.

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

Pinned tools and suites are fetched by `node toolchain/get.mjs NAME...` into `.cache`, or into `SVELTE_TLA_CACHE`.
