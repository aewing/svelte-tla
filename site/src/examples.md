---
title: Bugs it finds
description: "Small components with bugs that Svelte TLA finds: an old search result, lost input, work after unmounting and others, with their specs and results."
---

<p class="lead">Each of these components looks right and works when you try it once. The files are in <a href="https://github.com/aewing/svelte-tla/tree/main/examples/guide">examples/guide</a>, and what is printed here is what the tool printed.</p>

| Bug                                                              | What happens                                           | How it is found                 |
| ---------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------- |
| [Double submit](/#a-checkout-that-charges-twice)                 | An answer is lost, and the customer pays twice         | An invariant with a ghost       |
| [Old search results](#old-search-results)                        | The page shows results for what was typed before       | An invariant with a ghost       |
| [Lost input](#lost-input)                                        | A click next to a dialog throws a text away            | An invariant                    |
| [Work after unmounting](#work-after-unmounting)                  | An answer comes when the component is gone, and throws | No rule needed                  |
| [A stuck button](/start/#4-read-the-result)                      | After an error, the button stays disabled              | An invariant or a temporal rule |
| [A limit that goes down](/specs/#props)                          | The quantity is larger than what is left               | An invariant                    |
| [A status that goes back](/specs/#steps)                         | It was sent, and then the page says that it failed     | A rule in `steps`               |
| [Old values on the page](/specs/#what-is-checked-without-a-rule) | A `Set` changes, and the page does not                 | No rule needed                  |
| [A listener left behind](/specs/#what-is-checked-without-a-rule) | The menu is gone, and still listens for keys           | No rule needed                  |

## Old search results

<figure class="order"><ol><li>type a, then b</li><li>“ab” is answered</li><li>“a” is answered</li></ol><p>The page shows the results for “a”.</p></figure>

This box asks for results after each letter:

{% example "Search.svelte" %}

The rule: when no request is open, the page shows the results for what is in the box.

{% example "Search.spec.ts" %}

{% output "Search" %}

The answer for “ab” arrives first. Then the one for “a” arrives and replaces it. The box says “ab”, and the page says “Results for a”.

The fix: an answer is only used if the text is still the same. The marked lines are new:

{% changed "guide/SearchFixed.svelte", "guide/Search.svelte", "src/SearchFixed.svelte" %}

{% output "SearchFixed" %}

No rule breaks in 3,000 states. The result is still {% verdict "Incomplete" %}, because there are more states than that, and because somebody could press the mouse in the text field and let go elsewhere, which is not tried. So this is not a proof that the box is right. It says that the rule held in every state that was tried.

## Lost input

<figure class="order"><ol><li>write in a dialog</li><li>click next to it</li></ol><p>The dialog closes, and the text is gone.</p></figure>

Somebody writes in a dialog, and a click next to it closes it:

{% example "Feedback.svelte" %}

{% example "Feedback.spec.ts" %}

{% output "Feedback" %}

Step 3 is a click on the backdrop. It holds the dialog, so the output names it by the text inside, “Send”, and says that the click was next to that.

The dialog should stay open while there is a text in it, or ask first.

## Work after unmounting

<figure class="order"><ol><li>click Load comments</li><li>the component is unmounted</li><li>the comments arrive</li></ol><p>The code throws.</p></figure>

The comments are loaded, and then the list scrolls to its top:

{% example "Comments.svelte" %}

No rule is needed. The spec only says what `load` can answer:

{% example "Comments.spec.ts" %}

{% output "Comments" %}

The parent takes the component away while the comments are on their way. Then `list` is `null`. Steps 1, 3 and 4 are not timers of this component. They are work that Svelte or the browser planned. With `if (list) list.scrollTop = 0` the result is {% verdict "Verified" %}, with 200 states.
