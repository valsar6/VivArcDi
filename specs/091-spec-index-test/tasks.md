# 091 A test that keeps the spec index true: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. No version bump: nothing in `src/`, `dist/` or
`config.json` changes (NFR-3).

- [x] **T1. The check on made-up texts, red.** `tests/structure/SpecAudit.test.ts` with the nine tests
  of AC-2 to AC-10, named as in the spec, each feeding `SpecAudit.check` fake index text and fake
  folders; the empty classes `SpecHeader`, `SpecIndexRows`, `SpecFolder` and `SpecAudit` exist only as
  far as the imports need. Satisfies AC-2 to AC-10. Done when the nine tests run and fail for the
  right reason, not for a missing import.
- [x] **T2. The parser and the check.** `SpecHeader`, `SpecIndexRows`, `SpecFolder` and `SpecAudit` in
  `tests/structure/support/`, as in the design. Satisfies AC-2 to AC-10. Done when the nine tests of T1
  are green, and `npx eslint tests/structure` and `npx tsc --noEmit` are clean.
- [x] **T3. The real folders.** `SpecFolders` reads `specs/`, and `tests/structure/SpecIndex.test.ts`
  holds the test `the spec folders and the index agree`. Satisfies AC-1. Done when it passes on the
  current `main` with no problem listed (89 specs, measured on 2026-12-06), and a spec header changed
  by hand makes it fail with the folder name (check by hand, then restore).
- [ ] **T4. Documentation and status.** One sentence in the Status section of `specs/README.md`: the
  index is checked against the headers by `tests/structure/SpecIndex.test.ts`. Tick this file, set the
  spec and the design to `Implemented`, and update the index row. Done when `npm test` is green on the
  branch. There is no `manual` criterion, so no verification checklist.
