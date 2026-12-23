# The library

The parts of JavaScript that are objects and functions, written in JavaScript. All files together are one module, in the
order of their names. Nothing in it is visible to a program but what it defines as a global.

* `$name(...)` is a function of the engine (`engine/nat*.blood`). It never calls back into a program, except to convert a
  value or to do an operation on an object that the language defines, such as reading a property. `$call(f, this, ...)`, `$apply(f,
  this, list)`, `$construct(f, new_target, list)` and `$resume(generator, value, how)` are calls like any other.
* `$$Name` is a slot of the running set of globals. The engine reads those that `Intr` in `engine/vm.blood` lists.
* A function here is in strict mode and shows as native code. A method cannot be a constructor. In a constructor `this` is
  undefined. It reads new.target and makes the object itself.

A program can change every object that it can reach, and this must not change what the library does where the language says
otherwise. So the library uses no method of any object. It uses `for (of)`, spread, destructuring of arrays and
`instanceof` only where the language runs the same steps, and it keeps lists in arrays that it only reads by index and
adds to with `$push`.
