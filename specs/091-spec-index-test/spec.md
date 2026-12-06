# 091 A test that keeps the spec index true

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-06 (in chat) |
| Implemented | 2026-12-06 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The index in `specs/README.md` and the header of each `spec.md` both state a spec's status, and nothing
checks that they agree. At the audit of 2026-12-05 the index was wrong for 052 (a dropped spec, with a
broken link), 072 and 086, and the agreement was restored by hand in
[#433](https://github.com/valsar6/VivArcDi/pull/433). A test in the normal run compares the two and
checks the folder structure the workflow promises, so that the next drift fails a pull request instead of
waiting for the next audit. Nothing changes for the user of Vivaldi.

## User stories

- **US-1.** As the person who approves specs, I want the index to show the status the spec header
  shows, so that I can trust the index without opening each spec.
- **US-2.** As an agent starting work, I want a spec marked `Approved` or `Implemented` to have its
  design and tasks, so that I do not implement from a spec that was never designed.
- **US-3.** As a contributor opening a pull request, I want a mismatch to fail the check I already run,
  with a message naming the spec, so that I fix it before review.

## Expected behavior

`npm test` (and so `make check` and the `tests` job of the CI) reads `specs/README.md` and the folders
under `specs/`, and fails with one line per problem, naming the spec folder, what the header says and
what the index says.

What it compares, on the state of `main` today (measured on 2026-12-06: 89 specs, no mismatch):

- Every folder `specs/NNN-name/` that holds a `spec.md` has exactly one row in the index, and every row
  links to a folder that exists.
- The `Status` and the `Phase` of the row equal the `Status` and the `Phase` of the header.
- The status is one of `Draft`, `Approved`, `Implemented`, `Superseded`.
- No two folders share the number `NNN` (two Draft pull requests that claimed the same number and were
  not renumbered, see [Working in parallel](../../CONTRIBUTING.md#working-in-parallel)).
- A spec that is `Approved` or `Implemented` has an approval date in its header (not `–`), a
  `design.md` and a `tasks.md`.

What it deliberately does not compare: the title of the row (the index shortens long titles), the
ticks of `tasks.md` against the status (a spec is `Approved` while it is being built, and an
`Implemented` spec may keep a manual task open until Tore reports it), and the text of the criteria.

A `Draft` spec that already has a `design.md` and a `tasks.md` (023 today) is allowed: it is not a
mismatch, only a spec that was written ahead.

## Requirements

### Functional

- **FR-1.** The test SHALL fail when a spec folder has no row in the index, or a row links to a folder
  without a `spec.md`.
- **FR-2.** The test SHALL fail when the status or the phase of a row differs from the header of its
  spec, and the message SHALL name the folder and both values.
- **FR-3.** The test SHALL fail when a status is not one of the four allowed values.
- **FR-4.** The test SHALL fail when two spec folders share a number.
- **FR-5.** The test SHALL fail when a spec that is `Approved` or `Implemented` has no approval date, no
  `design.md` or no `tasks.md`.
- **FR-6.** The parsing SHALL live in a small class with its own tests on fake spec text, so that the
  checks above are proved by failing inputs and not only by the real folder passing.

### Non-functional

- **NFR-1.** The test reads files only. It SHALL not call the network, `git` or `gh`, and it SHALL run
  in the same `node --test` command as the other tests.
- **NFR-2.** It SHALL read the header table the way the specs write it today (`| Status | X |`), and a
  header it cannot parse SHALL fail with the folder name, not be skipped.
- **NFR-3.** It SHALL not run Vivaldi, the installer or the lab, and it adds nothing to `src/`,
  `dist/` or `config.json`: no payload change, no version bump.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE real `specs/` folder SHALL pass every check of FR-1 to FR-5 | auto: `the spec folders and the index agree` |
| AC-2 | IF a spec folder has no row in the index, THEN THE parser SHALL report it by name | auto: `a spec missing from the index is reported` |
| AC-3 | IF a row links to a folder that has no spec, THEN THE parser SHALL report it by name | auto: `an index row without a spec is reported` |
| AC-4 | IF the status of a row differs from the header, THEN THE parser SHALL report the folder with both values | auto: `a status that differs from the index is reported` |
| AC-5 | IF the phase of a row differs from the header, THEN THE parser SHALL report the folder with both values | auto: `a phase that differs from the index is reported` |
| AC-6 | IF a status is not `Draft`, `Approved`, `Implemented` or `Superseded`, THEN THE parser SHALL report it | auto: `an unknown status is reported` |
| AC-7 | IF two folders share a number, THEN THE parser SHALL report both | auto: `two specs with the same number are reported` |
| AC-8 | IF an `Approved` or `Implemented` spec has no approval date, design or tasks, THEN THE parser SHALL report what is missing | auto: `an approved spec without date, design or tasks is reported` |
| AC-9 | THE parser SHALL accept a `Draft` spec that has a design and tasks | auto: `a draft spec with design and tasks is accepted` |
| AC-10 | IF a header has no `Status` row, THEN THE parser SHALL report the folder instead of skipping it | auto: `a header without a status is reported` |

## Out of scope

- Comparing the ticks of `tasks.md` with the status. At the audit several `Approved` specs had no task
  ticked, but the right answer for each was different (code on `main`, never implemented, waiting for
  a manual check); a rule would be wrong for some of them.
- Checking that every `auto:` name of a criterion exists as a test name. That is a larger tool (the
  tests are in TypeScript and Python) and its own spec.
- Comparing the title of the index row with the title of the spec.
- Rewriting the index or the headers: the test only reports.
- A pull request check that runs outside `npm test`.

## Open questions

- [x] **Q-1. Which checks go in.** Recommendation: the five checks of FR-1 to FR-5, because each holds on
  `main` today and each prevents a drift seen in the audit (052, 072, 086, a duplicate number). Option:
  only FR-1 and FR-2. A check that is wrong today would block every pull request, so each one was
  measured on 2026-12-06.
  Answered (Tore, 2026-12-06): all five checks, as recommended.
- [x] **Q-2. Where the test lives.** Recommendation: `tests/structure/SpecIndex.test.ts`, next to the
  other structure tests, with the parser in `tests/structure/support/` (it is test support, not
  payload). Option: a script in `scripts/` that the test calls, if another tool will want the same
  parser.
  Answered (Tore, 2026-12-06): the test in `tests/structure/` with its parser, as recommended.
- [x] **Q-3. `Superseded` and `Draft` with design.** Recommendation: allow both as in FR-3 and the
  paragraph on 023; they exist in the workflow, even if no spec is `Superseded` today.
  Answered (Tore, 2026-12-06): accepted.
- [x] **Q-4. The `Draft` pull requests that claim a number.** A spec in a Draft pull request is on its
  own branch, so the test sees it only after the merge; two branches that claim the same number still
  collide at merge, where FR-4 fails the second. Recommendation: accept this, it is the point of FR-4.

  Answered (Tore, 2026-12-06): accepted, FR-4 fails the second branch at merge.
## References

- [specs/README.md](../README.md): the index, the statuses and the format of the criteria.
- [CONTRIBUTING.md](../../CONTRIBUTING.md#working-in-parallel): the claim of a spec number.
- [#433](https://github.com/valsar6/VivArcDi/pull/433): the audit that restored the index by hand.
- [034 Module boundaries](../034-module-boundaries/spec.md): the other structure tests this one sits with.
