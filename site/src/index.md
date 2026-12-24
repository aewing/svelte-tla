---
layout: home.njk
title: Formal verification for Svelte
description: Svelte TLA tries every order of clicks, keys, replies and timers on a Svelte component. It says Verified, or shows the exact steps that break your rule.
---

<section class="hero">
<div>

# Formal verification for Svelte

<p class="lead">Svelte TLA tries every order of clicks, keys, server replies, timers and prop changes on your component. If one of them breaks a rule that you wrote, you get the exact steps. If none does, it says Verified.</p>

<p class="buttons"><a class="button" href="/start/">Get started</a><a class="button second" href="https://github.com/aewing/svelte-tla">GitHub</a></p>

<p class="facts">For Svelte 5.63.0 and SvelteKit 2 and 3. Runs on Linux.</p>

</div>
<figure class="drawing">
{% orders %}
<figcaption>A few of the orders that are tried for the checkout below. The red one charges the customer twice.</figcaption>
</figure>
</section>

<section>

## A checkout that charges twice

<p class="intro">This checkout ignores a second click while a payment is being sent. It passes a double-click test. It can still charge a customer twice.</p>

<div class="pair">
<div>

{% example "Checkout.svelte" %}

<p class="under"><strong>The component.</strong> Nothing in it has to change to be checked.</p>

</div>
<div>

{% example "Checkout.spec.ts" %}

<p class="under"><strong>The spec.</strong> You say what the server may do, and what must always be true.</p>

</div>
</div>

<div class="pair">
<div>

{% output "Checkout" %}

</div>
<div class="told">

### What happened

1. The customer clicks Pay. The server charges the card, but the connection drops before its answer arrives.
2. The page shows Pay again. The customer clicks it, and the server charges the card a second time.

If Chrome is installed, every bug is played back in it, so you know that it is real.

</div>
</div>

<div class="replay">
<div class="told">

### The recording

This is the same bug in Chrome, step by step, in a checkout that also has a “-” button.

To fix it, give each order a number that the server charges only once, and lock the amount once it was sent. The [fixed checkout](repo:examples/checkout/Fixed.svelte) is Verified: 1,610 states, and no way to charge twice.

</div>

{% film "checkout-bug", "The end of the recording. The page says thanks. The steps were: click pay, the server charges but its answer is lost, click pay, the server charges and answers. The customer has been charged 2 times." %}

</div>
</section>

<section>

## Why use it

<p class="intro">A test tries the one order of events that you wrote down. Svelte TLA tries every order.</p>

<div class="compare">
<figure>
{% paths false %}
<figcaption><strong>A test</strong> One order. The bug is in another one.</figcaption>
</figure>
<figure>
{% paths true %}
<figcaption><strong>Svelte TLA</strong> Every order. The bug is found.</figcaption>
</figure>
</div>

Bugs like these are easy to write and hard to think of in a test:

<dl class="bugs">
<div><dt>Double submits</dt><dd>The answer to a payment is lost, the customer clicks again, and pays twice. <a href="https://github.com/aewing/svelte-tla/blob/main/examples/checkout/Checkout.svelte">Example</a></dd></div>
<div><dt>Old search results</dt><dd>The answer for “a” arrives after the one for “ab” and replaces it. <a href="/specs/#ghost-and-on">Example</a></dd></div>
<div><dt>State that gets stuck</dt><dd>Saving fails, and the button stays disabled until the page is reloaded. <a href="/start/#4-read-the-result">Example</a></dd></div>
<div><dt>Lost input</dt><dd>A click next to a dialog closes it, and what was typed is gone. <a href="https://github.com/aewing/svelte-tla/blob/main/examples/mouse/Backdrop.svelte">Example</a></dd></div>
<div><dt>Old values on the page</dt><dd>A <code>Set</code> changes, Svelte is not told, and the page still says “0 chosen”. <a href="/specs/#what-is-checked-without-a-rule">Example</a></dd></div>
<div><dt>Work after unmounting</dt><dd>A reply arrives when the component is gone, and the code throws. <a href="https://github.com/aewing/svelte-tla/blob/main/examples/around/Unmounted.svelte">Example</a></dd></div>
</dl>

</section>

<section>

## How it works

<ol class="steps">
<li>
<h3>Write what must always hold</h3>
<p>A spec is a small TypeScript file next to your component. A rule is a function that returns true or false.</p>
<pre><code>withinStock: ({ state }) =&gt;
  state.quantity &lt;= state.max</code></pre>
</li>
<li>
<h3>Run one command</h3>
<p>It compiles your component with your own Svelte and your own config, and searches every state that it can get into.</p>
<pre><code>npx svelte-tla check \
  src/Quantity.spec.ts</code></pre>
</li>
<li>
<h3>Read the result</h3>
<p>Verified, or the steps that break a rule. If there are too many states to visit, it says Incomplete.</p>
<pre><code>1. max is 3
2. click &lt;button&gt; +
3. the parent changes max to 1</code></pre>
</li>
</ol>

<p><a href="/how-it-works/">More on how it works</a></p>

</section>

<section class="pair lists">
<div>

## What it tries

- **Clicks and the mouse.** Also a press on one element that is let go on another.
- **Keys and typing.** Tab, Enter, Escape, the arrows, and the texts that you list.
- **Replies.** Each answer or error that you declare, in every order, early, late or never.
- **Timers and frames.** With clicks and replies before, between and after them.
- **Prop changes.** The parent can change a prop at any moment.
- **Unmounting.** At any moment, also while a request is open.

</div>
<div>

## What it checks without a rule

- **Errors.** Nothing throws, and no promise is rejected without a handler.
- **The page is up to date.** What it shows is what your variables say now.
- **Nothing is left behind.** After unmounting, no listener, interval or observer goes on.

An empty spec is enough for these three: `spec(Menu, {})`.

[See them find bugs](/specs/#what-is-checked-without-a-rule)

</div>
</section>

<section class="last">
<div>

## Try it

<p class="intro">In a project with Svelte 5.63.0, on Linux. These commands build the tool from source and install it in your project.</p>

<p class="buttons"><a class="button" href="/start/">Write your first spec</a></p>

</div>
<div>

```sh
git clone https://github.com/aewing/svelte-tla
npm ci --prefix svelte-tla/front
node svelte-tla/toolchain/pack.mjs .
npm install -D ./svelte-tla-0.1.0.tgz
```

</div>
</section>
