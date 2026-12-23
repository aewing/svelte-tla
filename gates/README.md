# Gates

A gate decides whether an item of the [work plan](../DESIGN.md#13-work-plan) is done. There is one command for all of them:

```sh
node gates/run.mjs          # all 25
node gates/run.mjs 4        # one item
node gates/run.mjs 4 --part 0/2   # a share of it, so that several machines can split the work
```

It exits with 0 only if every gate asked for passes. An item with no gate written yet counts as not done.

`node gates/selftest.mjs` checks the gates themselves. They must fail for an engine that is missing, stops halfway, gives
the same answer to everything, or refuses something it should run.

## test262 (items 4 and 5)

Every test for a standard feature is run, in sloppy and strict mode where both apply. A test passes, or it is refused by
exactly the name listed for it. Anything else fails the gate, including no answer. Tests for features that are not in the
standard yet are left out, and the gate prints which. The number of runs is fixed in
[refusals.json](test262/refusals.json), so a half-finished download cannot pass for a shorter list.

* `refusals.json` also lists the tests that run a string as code. It is measured, not guessed: V8 passes them, and stops
  passing them when told not to run strings.
* `v8-known.json` lists where V8 itself differs from test262. It applies only with `--engine v8`, which shows that a real
  engine passes the gate. It never excuses Svelte TLA's own engine. A listed test that starts to pass is reported too.

Pinned tools and suites are fetched by `node toolchain/get.mjs NAME...` into `.cache`, or into `SVELTE_TLA_CACHE`.
