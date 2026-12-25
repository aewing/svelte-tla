---
title: Get started
description: Install Svelte TLA in a Svelte project, write a first spec, find a bug and fix it.
---

<p class="lead">Install the tool, write a spec for a small component, find a bug in it, and fix it.</p>

## 1. Install

You need Linux on x86-64 or ARM, Node 22.13 or later, and a project with Svelte 5.63.0. A project with SvelteKit 3 works too. In the folder of your project:

```sh together
git clone https://github.com/aewing/svelte-tla
npm ci --prefix svelte-tla/front
node svelte-tla/toolchain/pack.mjs .
npm install -D ./svelte-tla-0.1.0.tgz
```

The third line builds the tool, in about ten seconds, and makes a package of it. After that you can delete the folder `svelte-tla`.

<div class="note">

Install it from this file and not by its name: the package `svelte-tla` on npm belongs to somebody else.

</div>

If Chrome or Chromium is installed, a bug that is found is played back in it. If yours is in an unusual place, put its path into the variable `CHROME`. `npx svelte-tla --help` lists the options.

## 2. A component

This button saves something. It is disabled while it does, so that nobody saves twice. Put it in your project as it is:

{% example "SaveNote.svelte" %}

It has a bug. You may see it already.

## 3. A spec

A spec says two things: what the outside world may do, and what must always be true.

{% example "SaveNote.spec.ts" %}

- `settles` stands for the server. It makes a `save` that works or fails, at any time.
- `state` has the variables of the component, by their names.
- The rule says that there is never an error on the page while the button is still disabled.

Run it:

```sh
npx svelte-tla check src/SaveNote.spec.ts
```

## 4. Read the result

{% output "SaveNote" %}

<figure class="order"><ol><li>click Save</li><li>saving fails</li></ol><p>The button stays disabled.</p></figure>

Click Save, and saving fails. Now the page says “Could not save”, and the button is still disabled, because `saving` is only set back when saving works. That nothing enables it again later is shown by [a rule on whole runs](/specs/#temporal).

“In the same task” means that the answer came at once, before anything else could happen.

## 5. Fix it

Set `saving` back in both cases:

```ts title="src/SaveNote.svelte, the function"
async function submit() {
	saving = true;
	error = '';
	try {
		await save();
	} catch {
		error = 'Could not save';
	} finally {
		saving = false;
	}
}
```

Run the same command again. The [fixed component](repo:examples/guide/SaveNoteFixed.svelte) gives this:

{% output "SaveNoteFixed" %}

{% verdict "Verified" %} means that every state was visited that these steps lead to, and that the rule holds in all of them.

## 6. Your own component

Take a component that talks to a server, has a timer, or opens and closes something. It has to get its server functions as props. If it calls `fetch` itself or imports from `$app`, pass that in as a prop first: [what is supported](/supported/#components). Then:

1. Write a spec with only its props, such as `spec(Search, { props: { … } })`. That already finds [errors, old values on the page, and things left behind](/specs/#what-is-checked-without-a-rule).
2. Add one rule: the thing that must never happen.
3. If the result is Incomplete because there are too many states, [leave out what does not matter](/specs/#keep-the-search-small).

You can run checks in CI. The exit code is 0 for Verified, 1 if a rule breaks, and [others](/verdicts/) if there is no answer. A wrong option, a missing file or a wrong `CHROME` gives 5, so a typing mistake does not look like a bug.
