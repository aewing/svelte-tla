# Site

The documentation site, <https://aewing.github.io/svelte-tla/>. Every change on `main` is published by
[`site.yml`](../.github/workflows/site.yml).

It is built with [Eleventy](https://www.11ty.dev), because that writes plain HTML from Markdown. Shiki colours the code during the
build, and the fonts are copied from npm packages. All of it can be read without JavaScript. The scripts in `src/js` add the rest:

- `site.js`, on every page: buttons that copy code, light and dark, the search box, and the mark in “On this page”.
- `explorer.js`, on the first page: the search of the checkout, state by state, and then the steps of the bug.
- `recording.js`, on the page “Understanding results”: plays the pictures of the bug in Chrome.
- `try.js`, on the first page, loaded when somebody scrolls near it: `examples/guide/Checkout.svelte` itself, compiled with the Svelte
  that is pinned in `package.json`. Keep that at the version that Svelte TLA supports.

```sh
cd site
npm ci
npm run dev       # shows the site and follows changes
npm run build     # writes it to _site/
npm run check     # fails for links and anchors that go nowhere, and for anything loaded from elsewhere
npm test          # tests the check itself, that the drawings are what a check printed, the numbers from the README, and the pages in Chrome
npm run format
```

The tests in `browser.test.mjs` need the path of Chrome in `CHROME`. Without it they are skipped, except in CI. `explorer.js` starts as
soon as most of the drawing is in the window.

To build it for another folder than `/`, as GitHub Pages needs:

```sh
BASE=/svelte-tla/ npm run build
npm run check _site /svelte-tla/
```

## The drawings

Each dot on the first page is a state that the engine visited. A check only prints how many there were, so `node graph/record.mjs`
builds a copy of the engine with `graph/engine.patch`, which makes it tell each step and state, and writes `graph/Checkout.json` and
`graph/Fixed.json`. `graph/draw.js` draws them during the build, and a test compares them with what the check printed in `outputs/`.
Run it again when the test says that they differ. The dots under “Why use it” are only counted: 3,345 is what the check of
`examples/guide/CheckoutWithoutRule.spec.ts` prints. The number of steps that a check prints is that of all passes of the search. The
lines show the last pass, which is the one that visits every state.

The pictures of the bug in Chrome are made by `node recording/record.mjs`, with `--film` on the same checkout and the style sheet
`recording/shop.css`. It fails if the steps are not those in `outputs/Checkout.txt`.

`node card.mjs` makes the picture for shared links, `src/images/share.png`, from the same drawing.

## Writing

- A page is a Markdown file in `src/`, and `src/_data/nav.js` has their order.
- A link to `repo:DESIGN.md#7-states` goes to that file on GitHub. The check looks it up in the checkout.
- Every claim comes from a file in this repository or from a command that was run. Give the file for a number. Better, make
  the page read the file, as the status page does with `gates/items.mjs`.
- Mark code that does not run yet with `design` after its language.
- The components and specs on the pages are files in `../examples/guide`: `{% example "Search.svelte" %}` shows one.
- `<div class="note">` with empty lines around its text makes a note, and `{% verdict "Verified" %}` the name of a result.
- `{% changed "guide/SearchFixed.svelte", "guide/Search.svelte", "src/SearchFixed.svelte" %}` shows a file with the lines marked that are not in the other one.
- Commands in a block marked `sh together` are copied as one line, joined with `&&`.
- `<div class="fold">` around a listing on the first page folds it on small screens. Without JavaScript it is open.
- What `svelte-tla check` prints is in `outputs/`: `{% output "Search" %}` shows it. `node outputs.mjs` runs the checks again. Do that
  when an example or the output changes. It says at its top what it needs.
- `src/_data/events.js` has the events that a check brings about. A test compares it with the engine.
- Limits are on the page "What is supported". The other pages link to it.
