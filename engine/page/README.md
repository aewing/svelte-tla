# Pages

What a page finds in a browser, written in JavaScript like the [library](../lib/README.md), under the same rules, and
compiled with it. Programs that are run without a page do not get this part.

Everything that a page can change is in objects of the engine's heap. So a snapshot holds the whole page, and two pages are
compared as any two heaps are. For the same reason there are no caches here: they would make equal pages look different.

* An interface is made by `new_interface`. Its members are enumerable, and a method checks how many arguments it gets.
* What an object of an interface knows is in hidden properties, such as `node.$parent`. No program can see or change them.
  The first tells what kind of object it is, and every member checks it.
* `page` holds what belongs to no object, such as the document that is shown.
* Steps that only some elements need when something happens to them are in tables by element: `insert_steps`,
  `remove_steps`, `attribute_steps` and so on.
* `call_back` runs a function of the program. If the browser itself called it, waiting microtasks run right after it.
