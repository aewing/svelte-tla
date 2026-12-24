# Svelte TLA

**A model checker for Svelte components, in development. It cannot check your components yet.**
The documentation is at <https://aewing.github.io/svelte-tla/>.

The aim: you give it a component and the properties that must always hold. It runs Svelte's real compiler output on Svelte's
real runtime, tries every order of clicks, replies and timers within the inputs you declare, and either proves the
properties, shows the exact steps that break one, or says why it cannot decide.

## The kind of bug it is for

This checkout ignores a second click while a payment is being sent. Most people would call that correct.

```svelte
async function pay() {
	if (status === 'sending') return;
	status = 'sending';
	const ok = await submit(total);
	status = ok ? 'done' : 'failed';
}
```

An experiment that goes through every order of events finds this after 23 states, and a real browser shows the same:

![The customer pays, the answer of the server is lost, the customer pays again, and is charged twice](prototypes/checkout-bug.gif)

With an order number, the server can charge each order only once. That leaves a second bug, which was there all along and which only a
rule about the amount finds: pay, click "+", the answer arrives, and the page thanks the customer for 10 when 5 was charged. When
the order also cannot change once it was sent, the search goes through all 18 states and finds nothing wrong.

![The customer clicks pay and then plus. The page shows a total of 10, and 5 was charged](prototypes/order-bug.gif)

In a search box, it finds this after 13 states:

![A search box shows the results for "a" while it is searching for "b"](prototypes/search-bug.gif)

Run it yourself. It takes about a minute, and Node 22 or later:

```sh
git clone https://github.com/aewing/svelte-tla && cd svelte-tla/prototypes/runtime
npm ci && npm run demo
```

The experiment runs Svelte's runtime inside Node and reads its memory from outside, on small components, with help that was
picked by hand. [DESIGN.md](DESIGN.md#37-what-the-prototypes-do-not-show) lists what it leaves out.

## What exists

| Part | State |
|---|---|
| [Design](DESIGN.md) of all of V1, 25 work items | Written |
| [Experiments](prototypes/) behind the design | Work, and run again on every pull request |
| [Gates](gates/): the tests that decide when an item is done | For the JavaScript engine, the browser model, Svelte's own suite and TLA+. The other items have none yet |
| [JavaScript engine](engine/) | Runs the 44,809 test262 runs of its core with no wrong result: 43,020 pass, and 1,789 use something it refuses by name. Built-ins: 52,194 runs, 39,371 pass, the rest refused |
| [Browser model](engine/page/) | Of 7,758 pages of the web platform tests, 3,866 pass, 3,881 are refused, 134 of them without being on the list of what may be, and **11 give a wrong result**. Until those are fixed or refused, a verdict could be wrong |
| Both, on Svelte's own test suite | Of 17,880 tests, in three settings of the compiler, 17,841 pass and 38 are refused, [by name](gates/svelte/open.txt). One fails, as it does in Svelte's own run |
| [Search](engine/explore.blood) and [command line](cli/) | `svelte-tla check` goes through every order of clicks and other moves of the mouse, keys, declared texts that are typed, answers at any time, timers, changed props and unmounting, also in the middle of a call. It checks invariants, rules for steps, and `always`, `eventually` and `leadsTo` over whole runs with declared fairness, that the page is never out of date, and that nothing is left behind. It plays what it finds in Chrome, loops too. Frames and changes of the window are missing, so no result is a proof yet |
| Refinement, proofs for all values | **Not started** |

No item is done: a gate counts only when it passes on both kinds of processor and somebody else has looked at it. There is no release, and nothing to install. V1 will be released as one complete piece.

The numbers are from x86-64. You can build the engine on Linux, which takes about half a minute, and run a share of its tests:

```sh
(cd front && npm ci)
(cd engine && $(node ../toolchain/get.mjs blood)/blood build --release)
SVELTE_TLA_ENGINE=$PWD/engine/engine node gates/run.mjs 4 --part 0/400
```

## Questions

**Is this formal verification?** The plan is explicit-state model checking, with properties in the style of TLA+: invariants,
`leadsTo`, fairness, refinement. For unbounded values it adds inductive proofs that a separate program checks. A proof will
hold for the declared inputs and limits, and will be as good as the parts that have to be trusted, which are
[listed](DESIGN.md#12-what-must-be-trusted). The biggest is the JavaScript engine.

**Why not write a TLA+ model?** For a protocol, do. A model of a component is a second copy that has to be kept right by hand, and
it leaves out how Svelte schedules work, which is where bugs like the ones above are.

**Why not Playwright, or fast-check?** Use them, they work today. The scheduler of fast-check is made for finding wrong reply
orders, and would find the bugs above. This is for knowing that no order is left. [More on related work](DESIGN.md#15-where-the-ideas-come-from).

**Why a JavaScript engine of its own?** To check every state, the whole memory of the program has to be saved, compared and
restored, with pending promises and closures. V8 cannot do that from outside. It is the largest cost and the largest
risk in the project.

**What is Blood?** The language that the engine is written in, by [Anomaly](https://github.com/anomalyco/blood). It is a
pre-alpha. What that means for trust is in the [design](DESIGN.md#12-what-must-be-trusted).

**How large a component will it handle?** Not known. Independent parts multiply states: three toggles have 1,048 states with the order of
writes kept, and 8 with the refinement in section 7.3 of the design, which has only been tried by hand on Svelte. Expect single components and small
trees of them, not whole pages.

**Who wrote this?** An AI, Claude, wrote nearly all of the code, tests and text, directed by the repository's owner. The reviews in the pull
requests are by other sessions of the same AI and not by people. That is why the project leans on tests that it did not write:
test262, the web platform tests, Svelte's own suite, and TLC. Nobody should take a "Proved" on trust, from this or from any tool this
young. Reviews by people who know model checking or JavaScript engines are very welcome, as issues.

## More

[BUILD.md](BUILD.md) says how the work proceeds. This project is not affiliated with Svelte. [MIT licence](LICENSE).
