# What is next

Where the work stands, and what to take first. Whoever finishes something here takes it out.

`main` is released: the site is built from it, and `node gates/ready.mjs` passes on it.

## Known to be wrong

1. **A row of timers against an interval.** The end of a row of timers and a tick of an interval that are due together are tried in both
   orders. Chrome was only seen to run the interval first, so this can say `Violated` for something that hardly happens. To see it, start
   both in `onMount`: `setTimeout(() => setTimeout(done, 100), 100)`, and an interval of 100 ms that counts to two.
2. **What is worked out from an id.** The replay gives Chrome the ids of `crypto.randomUUID()`, but keys that are cut out of one,
   as with `parseInt(id, 16)`, can end as a tool fault.

## Has no end, or takes too long

* `Date.now()` as the key of a row. Two clicks in one millisecond give the same key, which is a real bug. With `never: ['hurries']` that
  is left out, but the search was not seen to end.
* A `<dialog>` with `<form method="dialog">`, with the keyboard.
* `transition:` with `visibility`, together with a timer.
* Ids that are text with a number that goes up, such as `` `t${++id}` ``. Numbers that go up are handled, in text they are not.
* Long menus with the keyboard, and animation loops.

A hint in the report about what grows would help more than any one of these.

## Is Incomplete, and need not be

* Listeners for `keydown` that read more than the key. Most components of a design system have one.
* Text fields: a press that is let go elsewhere.
* Touch, pasting and scrolling.
* What needs the layout: `getBoundingClientRect`, `IntersectionObserver`, `@container`, and the 24 tests in `gates/svelte/open.txt`
  that say `layout`.

## Is Refused

* `eval` as a probe, as Zod does it, and `$app/*` other than `$app/environment`.
* `import.meta.glob`, and Vite plugins other than Svelte's.

## Later

* Svelte before 5.56, which works differently inside. Windows. A name on npm.
* Blood Browser instead of Chrome for the playback, for whoever has no Chrome. It gave the same answer in 237 of the 270 examples. It cannot
  list the listeners of an element, and does not look again at what is under a mouse that stays still.
* A Mac runs `gates/check` and `gates/install.mjs`. The other gates only run on Linux.
* Rules for all values of a prop, not only for those in the spec.

## Good to know

* `gates/ready.mjs` takes about 40 minutes. For one example: `node gates/check/run.mjs time/Steps`.
* `STATES=1` writes each state down and reads it back. It found what no example did: a map that lost a key.
* To compare two engines on many components, keep the verdicts of the old one and look only at what changed.
