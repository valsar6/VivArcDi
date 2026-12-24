# 113 Verify the snapshot watch issues after triage: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/113-watch-verify` from `origin/main`, one worktree, small commits in the order below.
The spec changes no product code, so `npm run live` is not part of these tasks. T2 to T7 reuse
`TriageTypes.ts`, `ReportReader.ts` and `Fingerprint.ts` of spec 111 (its T1), so they start after
that task is merged; T1 here does not depend on it.

- [x] **T1.** Pinned Vivaldi version for the lab: add `AptIndex.exact(name, version)`, the optional
  `version` field of `LabInputs` with validation, pass it through `LabCommands`, `LabPlanner` and
  `LabSources.vivaldi(channel, version)` / `GitSources`, and add the `version` input and `LAB_VERSION`
  environment variable to `.github/workflows/live-lab.yml`. Tests in `tests/watch/AptIndex.test.ts`
  and `tests/lab/LabInputs.test.ts`, `LabPlanner.test.ts`, `LabWorkflow.test.ts` with the names
  `uses the pinned Vivaldi version for a lab run` and `uses the newest Vivaldi version when none is
  pinned` for AC-13, plus the existing lab tests updated for the new field. Satisfies AC-13. Done
  when `node --import tsx --test tests/watch/AptIndex.test.ts tests/lab/LabInputs.test.ts
  tests/lab/LabPlanner.test.ts tests/lab/LabWorkflow.test.ts` passes and `npx tsc --noEmit` and
  `npx eslint scripts/watch scripts/lab tests/watch tests/lab` are clean.

- [x] **T2.** Verification marker: `scripts/watch/VerificationMarker.ts`, next to the
  `ReportReader.ts` and `Fingerprint.ts` of 111, which stay unchanged. Tests in
  `tests/watch/VerificationMarker.test.ts` with the name `finds a verification comment by its
  fingerprint marker` for AC-11, and tests that each outcome is read back and that a triage marker is
  not taken for a verification marker. Satisfies AC-11. Done when the tests pass.

- [x] **T3.** Pure verification rules in `scripts/watch/Verification.ts` and
  `scripts/watch/VerificationText.ts`: skip reasons, the lab request, the verdict from
  `RunOutcome[]`, the stale re-read comparison and the two verdict comments with their markers.
  Tests in `tests/watch/Verification.test.ts` named `dispatches a lab run on the failing checks of a
  triaged issue` (AC-1), `skips an issue whose failing report has no triage` (AC-2), `skips an issue
  already verified for its failing checks` (AC-3), `verifies an issue again when its failing checks
  change` (AC-4), `skips an issue whose latest report does not fail the checks` (AC-5),
  `dispatches the verification on the report commit, channel and Vivaldi version` (AC-12),
  `closes the issue when every verification run passes` (AC-7), `keeps the issue open when a
  verification run fails or skips a check` (AC-8) and `does not close when a newer report changed
  the failing checks` (AC-10). Satisfies AC-1 to AC-5, AC-7, AC-8, AC-10, AC-12. Done when the tests
  pass and every comment carries the marker of FR-12.

- [x] **T4.** The `gh` gateways in `scripts/watch/GhVerification.ts` and the cache lock in
  `scripts/watch/LockDirectory.ts`: issue list, read, comment and close; failing run `head_sha`;
  dispatch `live-lab.yml` with the request; wait within the time limit; download and read the
  `lab-ref-*` outcomes. Tests in `tests/watch/GhVerification.test.ts` with a fake command and fake
  clock cover the arguments of the dispatch, the timeout, a failed workflow and a partial artifact
  set. Done when the tests pass and no command is run through a shell.

- [x] **T5.** `scripts/watch/Verifier.ts`: the orchestration of T3 over the gateways of T4, with the
  re-read before writing, the continued list of failed issues and the exit status. Tests in
  `tests/watch/Verifier.test.ts` named `refuses to verify a check that names no scenario` (AC-6),
  `leaves the issue untouched when a verification run does not finish` (AC-9),
  `considers only the issue given by number` and `takes at most the limit newest issues that need
  verification` (AC-14), `prints the plan and dispatches nothing in a dry run` (AC-15) and
  `continues after a failed issue and exits non-zero` (AC-16). Satisfies AC-6, AC-9, AC-14 to AC-16.
  Done when the tests pass and a skipped issue makes no gateway call beyond the reads.

- [x] **T6.** Wire `npm run watch -- verify [--issue n] [--limit n] [--dry-run]` in
  `scripts/watch/cli.ts` (leaving `deps`, `run` and the `triage` route of 111 as they are) and add
  the command to the tooling table of `CONTRIBUTING.md`. Done when `npm run watch -- verify
  --unknown-option` prints the usage and exits 2, `npm run watch -- verify --dry-run` on a checkout
  without `gh` reports the missing command without writing, `make check` passes and the structure
  tests pass.

- [x] **T9.** Amendment of 2026-12-24, version no longer offered: `AptVivaldiIndex`, the unavailable
  marker and comment, the check before the dispatch. Satisfies AC-18, AC-19.

- [x] **T10.** Boot and selector checks: `checks` and `only` in the lab request, `full`, and the
  verdict over selection and full catalog runs. Satisfies AC-20, AC-21.

- [x] **T11.** Retry of the close alone, with the reopened state of the issue. Satisfies AC-22.

- [x] **T12.** The commit in the verdict marker, verification of a new commit and staleness across
  commits. Satisfies AC-23, AC-24. Done when `node --import tsx --test "tests/watch/*.test.ts"`,
  `npm run typecheck` and `npm run lint` pass.

- [ ] **T7.** Write the manual verification checklist for Tore from AC-17: on the Debian machine,
  after a triage on an open watch issue, run `npm run watch -- verify --issue <n>`, check the
  pass comment and the closed issue, and on an issue whose check keeps failing check the reproduced
  comment and the open state. Uses no local Vivaldi.

- [ ] **T8.** Set the status of the spec, design and tasks to `Implemented` and the index row when
  T1 to T7 and T9 to T12 are merged. Done when the index and the headers agree and `make check` passes.
