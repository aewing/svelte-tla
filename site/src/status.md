---
title: Status
description: The parts of version 1.0 of Svelte TLA, and what is missing from each.
---

<p class="lead">You can <a href="/start/">install it and check components</a> today. This page follows the plan for version 1.0, which has {{ items.length }} parts.</p>

This table is made from [gates/items.mjs](repo:gates/items.mjs) and [gates/done.json](repo:gates/done.json) when the site is
built. A part is signed off when everything planned for it is there, its tests pass on x86-64 and ARM, and it was reviewed.

<div class="table" role="region" aria-label="Work items" tabindex="0">
<table class="items">
<thead><tr><th>Item</th><th>Gate</th><th>Missing from the gate</th></tr></thead>
<tbody>
{%- for item in items %}
<tr><td>{{ item.id }}. {{ item.title }}</td><td>{% if item.done %}Signed off{% elif item.gate %}Written{% else %}None{% endif %}</td><td>{{ item.missing | join("; ") | capitalize_first }}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

What each item has to meet is in the [work plan](repo:DESIGN.md#13-work-plan).

## Main risks

The engine is large, and it may keep differing from browsers in ways that no test shows. Components with many independent parts
may still have too many states. Proofs for
lists of any length and for decimal numbers are designed and not tried. [Section 14](repo:DESIGN.md#14-main-risks) lists what is known about each.
