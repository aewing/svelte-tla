# Site

The documentation site, <https://aewing.github.io/svelte-tla/>. Every change on `main` is published by
[`site.yml`](../.github/workflows/site.yml).

It is built with [Eleventy](https://www.11ty.dev), because that writes plain HTML from Markdown. The only JavaScript on a page is
the button that copies commands. Shiki colours the code during the build, and the fonts are copied from npm packages.

```sh
cd site
npm ci
npm run dev       # shows the site and follows changes
npm run build     # writes it to _site/
npm run check     # fails for links and anchors that go nowhere, and for anything loaded from elsewhere
npm test          # tests the check itself
npm run format
```

To build it for another folder than `/`, as GitHub Pages needs:

```sh
BASE=/svelte-tla/ npm run build
npm run check _site /svelte-tla/
```

## Writing

- A page is a Markdown file in `src/`, and `src/_data/nav.js` has their order.
- A link to `repo:DESIGN.md#7-states` goes to that file on GitHub. The check looks it up in the checkout.
- Every claim comes from a file in this repository or from a command that was run. Give the file for a number. Better, make
  the page read the file, as the status page does with `gates/items.mjs`.
- Mark code that does not run yet with `design` after its language.
- The components and specs on the pages are files in `../examples/guide`: `{% example "Search.svelte" %}` shows one.
- What `svelte-tla check` prints is in `outputs/`: `{% output "Search" %}` shows it. `node outputs.mjs` runs the checks again. Do that
  when an example or the output changes. It says at its top what it needs.
- Limits are on the page "What is supported". The other pages link to it.
