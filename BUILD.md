# Building V1

How work on V1 proceeds. [DESIGN.md](DESIGN.md) is the specification. Section 13 is the work plan: 25 items,
each with a "Done when" gate. Section 1 holds the rules every part must obey.

## Where to start

1. Read [NEXT.md](NEXT.md), which says what is open and what to take first, then `DESIGN.md` in full, `prototypes/README.md` and the
   workflows.
2. Look at the open pull requests and branches. Continue from the newest one in the stack. Do not redo work that is
   already there.
3. Take the next item in section 13 whose gate does not pass yet. Go on to the one after it without waiting.

V1 is done when every item meets its gate at the same commit. It has no cut-down versions and no heuristic verdicts. What is released
before that says what does not work yet. SvelteKit is out of scope.

## How to work

- One branch and one pull request per item, or per reviewable part of a large item. Stack each on the one before.
  Do not force-push. Merge into `main` only with the owner's leave, and only when all checks pass and the change has
  been reviewed by somebody who did not write it.
- An item is done when its gate passes in GitHub Actions, and a reviewer who did not write the code has looked for ways
  it could give a false "Proved". Record the review in the pull request.
- A pull request is not where to find out whether something works. Push a commit only after `node gates/ready.mjs` has passed for it
  and the review of it is closed, with its findings fixed or listed. `node gates/ready.mjs --hook` installs a hook that refuses to push
  what has not passed. GitHub Actions only confirms that on other machines, such as ARM.
- What cannot run here at all, such as a Mac, is tried on a branch `try/...`. Nothing on one is merged, no pull request is made of it,
  and it is deleted after that.
- Pin actions by commit.
- If the design is wrong or impossible somewhere, fix `DESIGN.md` in the same pull request and explain why there. Never
  weaken a gate, drop a case or guess in order to get a pass.
- Keep the table "What exists" in `README.md` true in every pull request that changes it.
- When stopping, report which items meet their gates with links to the passing runs, which do not and what fails, and the
  exact next step. Nothing is described as working unless its gate has passed.

## Blood

The language is a young pre-alpha, pinned at 0.0.19. Do not write it from memory. The language guide ships inside the
toolchain under `share/skill/`: `SKILL.md`, `std.sig`, `pkg.sig`, and `references/language.md`, `errors.md` and `traps.md`.

## What to treat with care

- The JavaScript engine is the largest piece and the biggest unknown. Get Svelte's real runtime
  executing in it as early as item 4 allows.
- Section 7.2 (counters) was corrected after each of three reviews. Its last corrections, and the measurements in section
  3.5, have not been reviewed. Test each rule, with a failing variant for each condition.
- The prototypes are evidence, not the start of the product. Keep them working, but do not build on their code.

## Limits

- Releases are `v0.x`: a tag such as `v0.1.0` on `main` makes one, with one package for all systems (`.github/workflows/release.yml`).
  There is no `v1.0.0` before every item of section 13 meets its gate, and no change to the repository's visibility or settings.
- The repository is public. No secrets. Files contain no person's names, no quotes and no dated decision notes: state the
  rule itself. Commit with a no-reply address.
