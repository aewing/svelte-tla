---
title: Status
description: The parts of version 1.0 of Svelte TLA, and what is missing from each.
---

<p class="lead">You can <a href="/start/">install it and check components</a> today. {% if items | signed %}{{ items | signed }}{% else %}None{% endif %} of the {{ items.length }} parts of version 1.0 {% if items | signed == 1 %}is{% elif items | signed %}are{% else %}is{% endif %} signed off yet.</p>

A part is signed off when everything planned for it is there, its tests pass on x86-64 and ARM, and it was reviewed. That is a
higher bar than working. The table says what works today, and what the sign-off still needs. The last column comes from
[gates/items.mjs](repo:gates/items.mjs) and [gates/done.json](repo:gates/done.json).

<div class="table" role="region" aria-label="Parts of version 1.0" tabindex="0">
<table class="items">
<thead><tr><th>Part</th><th>Works today</th><th>Needed for sign-off</th></tr></thead>
<tbody>
{%- for item in items %}
<tr><td>{{ item.id }}. {{ item.title }}</td><td>{{ today[item.id] or "Not begun" }}</td><td>{% if item.done %}Signed off{% elif not item.gate %}<span class="a-gate">A gate</span>{% elif item.missing.length %}{{ item.missing | join("; ") | capitalize_first }}{% else %}A pass of its gate{% endif %}</td></tr>
{%- endfor %}
</tbody>
</table>
</div>

A [gate](/gates/) is a set of tests that decides whether a part is done. What each item has to meet is in the [work plan](repo:DESIGN.md#13-work-plan).

## Main risks

The engine is large, and it may keep differing from browsers in ways that no test shows. Components with many independent parts
may still have too many states. Proofs for
lists of any length and for decimal numbers are designed and not tried. [Section 14](repo:DESIGN.md#14-main-risks) lists what is known about each.
