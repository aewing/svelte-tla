# Prototypes

Small experiments that back the numbers in `../DESIGN.md`, section 3. They are not the start of
the product. The workflow in `.github/workflows/prototypes.yml` runs them again and fails if a result changes. The speed
figures are the exception: they are not checked.

## runtime/

Explores real Svelte components on Svelte's real runtime. Needs Node 22 or later.

    npm ci
    npm run demo              # finds three bugs and prints the steps, in about a minute
    npm run demo -- --film    # also plays them in Chrome, and saves pictures in film/

The single experiments. Those with 132 states and more take minutes, so give them more time than the usual 55 seconds:

    export MORE=900000
    node counters.mjs
    node --no-warnings explore.mjs Checkout.svelte unguarded gap 400
    node --no-warnings explore.mjs Checkout.svelte guarded gap 400
    node --no-warnings explore.mjs Checkout.svelte guarded raw 400
    node --no-warnings explore.mjs Legacy.svelte guarded gap 400
    node --no-warnings explore.mjs ListPlain.svelte guarded gap 400
    node --no-warnings explore_search.mjs SearchEffect.svelte x gap 600
    MAX=2 node --no-warnings explore_search.mjs SearchAwait.svelte x gap 1500

`counters.mjs` tests the counter rule of section 7.2 by exhausting small state spaces.

For the explorers, the third argument says how counters are treated:

| Mode | Meaning |
|---|---|
| `raw` | As they are. Never finishes |
| `gap` | Order, and gaps up to 3. Weaker than section 7.2, because a stored `version - 1` counts as a counter of its own |
| `rank` | Order only. Not enough in general, because Svelte also subtracts constants |
| `facts` | Only the answers to the ordering questions the runtime asks between tasks, picked by hand |
| `none` | States merged as if write order did not matter. A measurement, not a sound method |

| Setting | Effect |
|---|---|
| `CHECK=1` | Also continue merged histories one step and compare them |
| `PARTS=3 PART=0` | Check only one third of the merges, to split the work |
| `CHECKMS=300000` | Time allowed for that check |
| `MORE=100000` | Extra exploring time beyond 55 seconds |
| `NOSAT=1` | Turn off the cap on the `{#each}` run counter |
| `CAP=2` | Another cap for `gap` |
| `LOST=1` | The server may also charge while its answer is lost, in `explore.mjs` |
| `MAX=2` | Most replies outstanding, in `explore_search.mjs` |

`diff.mjs` shows where two histories with the same screen differ in memory.

## engine/

The state explorer, reduction certifier and refinement loop. Needs Blood 0.0.19.

    blood test reduce_tests.blood
    blood test refine_tests.blood

A release build of `main.blood` takes signals, values, filler objects, ranked, planted bug and state
limit. The speed figures in section 3.4 are from:

    ./engine 5 3 200 1 0 100000

## proofs/

Inductive proofs with cvc5 1.5.0, checked with Ethos 0.3.0. `CPC` below is `proofs/eo/cpc` in the
cvc5 1.5.0 sources.

    ./check.sh path/to/ethos $CPC

This runs every proof in section 3.6 and checks each certificate against its problem, but for the one on floating point, which
cannot be checked in full anyway. It also shows that a
forged certificate is accepted on its own and rejected once the problem is given.
