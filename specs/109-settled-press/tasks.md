# 109 Presses on elements Vivaldi is still settling: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `docs/<name>` from `origin/main`. A `docs/` branch changes no version and no changelog
([CONTRIBUTING.md](../../CONTRIBUTING.md#branches-versions-and-releases)). One implementer, tasks in
order, one commit. No code is touched (FR-8).

- [x] **T1.** Add the bullet "Press only what Vivaldi has settled" to the Principles of
  `CONTRIBUTING.md`, as in [the design](design.md#the-bullet), marking the Library cause as inferred.
  Satisfies AC-1 to AC-4. Done when the four sentences and the two examples are there.
- [x] **T2.** Add the section "Pressed Vivaldi elements" to `specs/_template/design.md`. Satisfies
  AC-1. Done when the template carries it before Configuration.
- [x] **T3.** Review: read the bullet against FR-1 to FR-6, NFR-1 and NFR-2 (AC-1 to AC-4), check
  `git diff --stat` touches only `CONTRIBUTING.md` and `specs/` (AC-6), run
  `npx tsx --test tests/structure/SpecIndex.test.ts` (AC-5). Done when all pass. Done 2026-12-17 with an independent review, which asked for the measured and inferred marks (AC-4), plain words for "signature" and a shorter template section; the text was changed accordingly.
- [x] **T4.** Set the status of the spec, design and tasks to `Implemented` and the index row, when
  Tore has accepted the review. Done when the index and the headers agree.
