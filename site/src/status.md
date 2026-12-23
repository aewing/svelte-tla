---
title: Status
description: The 25 work items of Svelte TLA, which have a gate, and what is missing.
---

{% set finished = items | selectattr("done") %}<p class="lead">{% if finished.length == 0 %}No item is done.{% else %}{{ finished.length }} of {{ items.length }} items are claimed done.{% endif %} There is no release, and nothing to install.</p>

V1 is released when all {{ items.length }} items pass their gates at the same commit. There are no partial releases.

This table is made from [gates/items.mjs](repo:gates/items.mjs) and [gates/done.json](repo:gates/done.json) when the site is
built. An item counts as done only when its gate passes on x86-64 and ARM and somebody who did not write it has reviewed it.
"Written" says that there is a gate, and not that the engine passes it. The [README](repo:README.md#what-exists) says how far the parts
are, and the [open pull requests](https://github.com/aewing/svelte-tla/pulls) have the work that is under way.

<div class="table" role="region" aria-label="Work items" tabindex="0">
<table class="items">
<thead><tr><th>Item</th><th>Gate</th><th>Missing from the gate</th></tr></thead>
<tbody>
{%- for item in items %}
<tr><td>{{ item.id }}. {{ item.title }}</td><td>{% if item.done %}Passes, item done{% elif item.gate %}Written{% else %}None{% endif %}</td><td>{{ item.missing | join("; ") | capitalize_first }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

What each item has to meet is in the [work plan](repo:DESIGN.md#13-work-plan).

## Main risks

The engine is large, and it may keep differing from browsers in ways that no test shows. Components with many independent parts
may still have too many states. Finding by itself which write orders matter has only been tried on a small model. Proofs for
lists of any length and for decimal numbers are designed and not tried. [Section 14](repo:DESIGN.md#14-main-risks) lists what is known about each.
