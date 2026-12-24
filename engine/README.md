# The engine

Runs JavaScript, and Svelte's own runtime on a page, in a way that lets the whole memory be saved, compared and gone back
to. That is what the explorer needs, which does not exist yet. The engine is being built. The gate for
the core of the language passes in full on x86-64, which is not yet enough to count as done.
[gates/done.json](../gates/done.json) lists what is.

It is part of what has to be trusted. Nothing proves that it does what V8 does. The evidence is that it passes the same
tests, and that it refuses what it does not have instead of guessing. That second part is a rule and not a proof: an
independent review found places where the engine did something else than Chrome and said nothing. Those are fixed, and
[gates/same](../gates/same) keeps pages that compare them with the pinned Chrome, line by line. Random programs, which
[gates/random](../gates/random) runs here and in V8, found more, such as a `break` that went to the wrong place. Those are
fixed too. There will be more of both kinds.

Known differences:

* The last digit of `Math.sin`, `exp`, `pow` and their like can be another one than in V8.
* The words of an exception can differ too. For about 330 mistakes in calls to a page's functions they are
  [compared](../gates/same/pages/errors.html) with Chrome's.
* Where V8 breaks the standard, the engine follows the standard. That is 534 tests of test262.
* `window[0] = 1` is not refused in strict code.
* `calc(10px / 3)` in a `style` attribute is given back as it was written and not worked out.

## From a file to an answer

1. [front/](../front) is a Node program. It parses files with acorn and sends each as a tree in bytes. It also answers what
   only the outside knows: time zones, and data about languages.
2. `tree.blood` lists the kinds of node, `scope.blood` finds the variable that each name means, and `compile.blood` makes
   bytecode, which `code.blood` lists.
3. `vm.blood` has the state of a running program and its calls, and `run.blood` carries out the bytecode.
4. [lib/](lib) is the part of JavaScript that is objects and functions, written in JavaScript. [page/](page) is the browser:
   the tree of a page, events, forms, styles, timers. It is JavaScript too and lives on the same heap, so a snapshot holds it.
5. `nat.blood` and `nat2.blood` are the functions that `lib/` and `page/` get from the engine, written there with a `$`.

## Where things are

| Files | What |
| --- | --- |
| `value`, `heap`, `shapes`, `gc`, `strings` | Values in 64 bits, objects, their layouts, and cleaning up |
| `props`, `conv`, `tables`, `typed` | Properties, conversions, maps and sets, buffers |
| `numbers`, `date`, `json`, `sort`, `text`, `unicode` | What single library functions need |
| `pattern`, `regexp` | Reading and running regular expressions |
| `async`, `module`, `tasks`, `realm`, `callsite`, `unit` | Generators and promises, modules, the queue of tasks, sets of globals, stack traces, whole files |
| `host`, `files` | The only way out, and only to `front/` |
| `test262`, `svelte`, `pages` | Answer the jobs of the [gates](../gates) |
| `data/`, `web/` | Tables made from Unicode and from browsers, and the programs that make them |

## What it does not do

It refuses, by name, what it has no answer for, and then there is no verdict. That is text run as code, layout, frames, the
network, media, canvas, workers and leaving the page, which [DESIGN.md](../DESIGN.md) lists in sections 5.2 and 5.3, and everything
else that Chrome has and it does not: [89-absent.js](page/89-absent.js), a file made by a program.

There is no compiler to machine code, so it is much slower than V8. A state is explored by running the program, and how
many there are matters more.

## Working on it

```sh
node toolchain/get.mjs blood                                    # once
(cd front && npm ci)                                            # once
(cd engine && $(node ../toolchain/get.mjs blood)/blood build --release)
engine/engine run FILE.js                                       # as in test262, print(...) shows a text
SVELTE_TLA_ENGINE=$PWD/engine/engine node gates/run.mjs 4 --part 0/400
```

`npm ci && npm run format` in [toolchain/format](../toolchain/format) formats these and all other JavaScript here, and CI checks it.

The files in `lib/` and `page/` have rules of their own, because a program can change every object that it can reach. Read
their READMEs first. In both, names are unique over all files.
