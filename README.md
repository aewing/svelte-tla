# Svelte TLA

A formal verification tool for Svelte, built on the Blood language.

You give it a component and the properties that must always hold. It will prove them, show the exact
clicks and replies that break them, or say plainly why it cannot decide. It does this by running Svelte's
real compiler output and real runtime in an engine that can save and compare its whole memory, so it can
cover every state a component can reach.

**Status: design.** There is no tool to install yet. V1 will be released as one complete piece.

* [DESIGN.md](DESIGN.md) is the full design and work plan, including what has been tested and what has not.
* [prototypes/](prototypes/) holds the experiments behind it. They run on every push.
* [gates/](gates/) decides when each part of the plan is done. [BUILD.md](BUILD.md) says how the work proceeds.

This project is not affiliated with Svelte.

## Licence

[MIT](LICENSE)
