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
own engine, on x86-64 and ARM. That job, and no other, says what works.

`node gates/selftest.mjs` checks the gates themselves. They must fail for an engine that is missing, stops early, says the
same thing to everything, answers twice, or refuses something it should run.

## test262 (items 4 and 5)

The engine is not told what is expected, and does not say whether a test passed. It gets a list of files to run and
reports what happened: where it stopped, with which error, and what was printed. [judge.mjs](test262/judge.mjs) describes
both, and decides. A random line is added to the end of every test that should finish, so an engine that stops early
without noticing is caught. Tests with a known answer are mixed in at random places.

Every test for a standard feature runs, in sloppy and strict mode where both apply. It has to pass, or be refused for the
reason listed for it. Anything else fails the gate, and so does no answer.

* Features that are in neither the standard nor V8 are left out, and the gate prints which. Those V8 already has are run,
  because pages in browsers can use them.
* The folder `staging` is left out, because the suite has not reviewed it. `intl402` has no gate yet, so item 5 cannot pass.
* `recorded.json` lists the runs in which text is run as code, which the engine has to refuse. V8 was watched running every
  test to find them. It also fixes the number of runs, so a half-finished download cannot pass for a shorter list.
* `v8-known.json` lists where V8 differs from test262. It applies only with `--engine v8`, which checks the gate against a
  real engine. It never excuses Svelte TLA's own.
* `node gates/test262/record.mjs` makes both files again.

## Svelte's own tests (item 10)

[tests.json](svelte/tests.json) lists every test of Svelte's that runs components or runtime code, by the name Svelte's
runner gives it, in three compiler settings. `svelte/record.mjs` makes it from that runner's own report, and the "Svelte
tests" workflow fails if the committed list is not exactly what the pinned Svelte gives. Test files that only look at
compiler output are named in `svelte/list.mjs`.

A test passes if it ends without an error after exactly as many checks as it makes in Svelte's own run. The list holds that
number for each test. An engine that leaves out a check without noticing gets the number wrong. No refusal is allowed.

The samples in `svelte/canaries/` run with the rest. All but one contain a mistake: wrong text, a wrong result after a
click, a failure that comes late, an error or warning that never comes. An engine has to fail them with the same
kind of error.

Pinned tools and suites are fetched by `node toolchain/get.mjs NAME...` into `.cache`, or into `SVELTE_TLA_CACHE`.
