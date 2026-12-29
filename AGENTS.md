# Agent instructions

Before changing code, read:

1. [CONTRIBUTING.md](CONTRIBUTING.md): the spec-driven workflow, the design principles and the style
   rules. They apply to every change.
2. [specs/README.md](specs/README.md): the index of specifications and the format of acceptance
   criteria.
3. The `spec.md`, `design.md` and `tasks.md` of the feature you work on.

Rules that are easy to miss:

- Implement only what an `Approved` spec describes. If the request is not covered, write or update
  the spec and stop for approval.
- Work in your own worktree and claim a spec number with its Draft pull request: see
  [Working in parallel](CONTRIBUTING.md#working-in-parallel).
- Keep test names identical to the `auto:` checks of the acceptance criteria, and scenario names
  identical to the `live:` checks.
- Run the live lab on GitHub: `gh workflow run live-lab.yml -f ref=<branch> -f only=<spec or scenario>`.
  Read the report in its artifacts, because the workflow succeeds even when a scenario fails. Run
  `npm run live` on a person's machine only when they agree. Use `npm run live -- --probe <file>`
  instead of asking for a probe pasted into DevTools.
- Do not hand over a manual checklist. Turn a `manual` criterion into a `live:` or `auto:` check
  with something measurable (size, color, contrast, overlap); keep `manual` only when nothing can
  be measured, and write why in the spec.
- While working, run lint, typecheck and the tests of the sections you touch. The pull request
  runs the full suite: wait for it to end, and fix what is red before you call the work done.
