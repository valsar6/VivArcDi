# 092 Deterministic live checks for popups, strip and compact bar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Approved | Tore, 2026-12-06 (in chat) |

Branch `docs/092-live-determinism` carries the documents; the code goes on a `chore/` branch from the
merged spec, with a patch version change owned by the lead (it touches the lab and the tests, not the
payload). Strictly test first: in every task the named tests are written and seen red before the code
that makes them pass. Test and scenario names are identical to the checks of the spec.

Order and parallel work:

- **T1, T2 and T3 run in order, one implementer, in one worktree.** They change distinct functions of
  `tests/live/scenarios/addressPopups.ts` (`closePopup`, `hiddenReason`, `inCompact`) and its import
  block, so they are not parallel.
- **T4 and T5 run in parallel with that chain**, each in its own worktree from the same base commit
  (`origin/main` with the merged spec): T4 owns new files under `tests/live/scenarios/` and one test,
  T5 owns `scripts/live/Report.ts`, `ExtensionPinner.ts`, `cli.ts` and their tests.
- **T6 and T7 run after T1 to T4, in parallel**, each in its own worktree from the commit that has
  them: T6 edits three existing scenarios, T7 adds two new ones.
- **T8 is the lead's**: documents, version, and the lab run.
- `tests/live/LiveChecks.test.ts` (`every live check has a scenario`) is red from the approval of the
  spec until T7 adds the two scenarios, so T1 to T6 run targeted tests only
  (`node --import tsx --test tests/live/<File>.test.ts`); `make check` is green at T7.

- [x] **T1. Close outcome.** Add `tests/live/scenarios/closeOutcome.ts` (`closeBy`, `describeClose`,
  `expectClosed`); make `closePopup` and `closeWindow` return a `CloseOutcome`, `closeWindow` with the
  synthetic press then the real click of the driver on the strip. Tests in
  `tests/live/PopupClose.test.ts`: `closePopup reports the gesture that closed the popup`,
  `closeWindow reports a popup that stays open`, `a popup that would not close is named in the error`.
  Satisfies AC-1, AC-2, AC-3. Done when the three pass and no existing caller needs a change.
- [x] **T2. Hidden reason.** Add `tests/live/scenarios/popupVisibility.ts` (`PopupFacts`,
  `popupFactsSource`, `classifyHidden`) and make `hiddenReason` use it. Tests in
  `tests/live/PopupVisibility.test.ts`: `hiddenReason tells outside the window from a clip`,
  `hiddenReason names the element that covers the popup`. Satisfies AC-4, AC-5. Done when both pass.
- [x] **T3. Compact entry.** Add `tests/live/scenarios/keepToolbars.ts` (`keepingToolbars`,
  `waitForGroup`) and use them in `inCompact`, with a `settle` after the group is found. Tests in
  `tests/live/CompactEntry.test.ts`: `inCompact restores the wave and the toolbar lists`,
  `inCompact names a missing address action group`. Satisfies AC-6, AC-7. Done when both pass.
- [x] **T4. Strip reading.** Add `tests/live/scenarios/stripReading.ts` (`stripReading`,
  `stripDiffers`) and `tests/live/StripReading.test.ts`:
  `a strip reading is compared with its reference and both numbers are reported`. Satisfies AC-8
  (the function). Done when it passes. Reads `rectOf` from `addressPopups.ts` and `TOLERANCE` from
  `column.ts`, which exist.
- [x] **T5. Note in the report.** `Report.addNote`, `notes` in `report.json` and the lines under the
  table; the fourth parameter of `ExtensionPinner`; `cli.ts` builds the `Report` first and passes the
  callback. Test in `tests/live/LabNotes.test.ts`:
  `a lab without setOnToolbar adds a note to the report`. Satisfies AC-11. Done when it passes and the
  existing `ExtensionPinner` and `Report` tests still pass unchanged.
- [x] **T6. The three scenarios.** Amend `bookmark-popup-floats-above-the-page.live.ts`,
  `popup-window-keeps-the-sidebar-still.live.ts` and `nothing-is-left-over-after-a-popup-closes.live.ts`:
  `settle`, a `stripReading` reference per placement, `stripDiffers` in the problems,
  `expectClosed` after the `finally`. Names and `spec` stay as they are. Satisfies AC-8 (in the
  scenarios), AC-3 (in use), FR-2, FR-5. Done when `npx tsc --noEmit` and the lint pass and a lab run
  of `--only 080,081` (with Tore's agreement) shows them green or failing with the new messages.
  Lab evidence: two full runs, on `7a28033d` and on `2281091f`; the scenarios of 080 and 081 are not all
  green (failures remain in compact with `siteControls` off and in the strip of -80px that depends on the
  order), and they fail with the new messages. Both causes go to a new product spec (Q-1).
- [x] **T7. Two new scenarios.** Add
  `the-strip-returns-to-its-size-after-each-popup-closes.live.ts` and
  `the-compact-bar-shows-the-address-actions-on-every-entry.live.ts`, each `spec: '092'`, three
  repetitions, the "product defect" wording of the design. Satisfies AC-9, AC-10, FR-6. Done when
  `every live check has a scenario` passes and `make check` is green.
  Lab evidence: AC-9 and AC-10 pass 3 of 3 on both runs. `npm test`, lint, typecheck and build are green
  (the Python tests were not run).
- [ ] **T8. Lead: documents, version and the lab run.** Version in `package.json` and
  `installer/vivarcdi/__init__.py` per the branch type (the `chore/` branch of the amendment below keeps the
  version); `specs/README.md` and the status of the spec
  to `Implemented` after the merge; one full `npm run live` with Tore's agreement, with
  `vivarcdi-lab-runner` classifying any failure of AC-9 or AC-10 (a product failure there goes to a new
  spec, Q-1). No `manual` criterion exists, so there is no Italian checklist.

## Amendment of 2026-12-06: a reference that settles

Approved by Tore, 2026-12-06 (in chat, "vai con la correzione A"). T1 to T7 are done and are not reopened.
The code goes on a `chore/092-strip-reference-settle` branch from the merged amendment. It changes the
lab and its tests only, no payload and no bug of the product, and the policy of
[CONTRIBUTING](../../CONTRIBUTING.md#branches-versions-and-releases) gives "anything else" (tooling) no
version change; `fix/` would force a patch version for a change that ships nothing to users. This
documents branch (`docs/`) bumps nothing either. Test first, as above; targeted tests only
(`node --import tsx --test tests/live/StripReading.test.ts`).

- [x] **T9. Settle the reference.** In `tests/live/scenarios/stripReading.ts` add `SETTLE_INTERVAL_MS`,
  `SETTLE_LIMIT_MS`, `StripSample`, `SettleSteps` and `settledStripReading`; add `Driver.note` and the
  fourth constructor parameter; pass the callback in `LiveRun`. Tests in `tests/live/StripReading.test.ts`
  (the AC-8 test stays unchanged): `a strip reference waits until two readings agree`,
  `a strip reference that does not settle adds a note to the report`. Satisfies AC-13, AC-14, FR-8. Done
  when both pass, the AC-8 test, `Driver.test.ts`, `LiveRun.test.ts` and `LabNotes.test.ts` still pass
  unchanged, and `npx tsc --noEmit` and the lint pass. Runs alone, one implementer, one worktree.
  Evidence: both new tests failed first (the export did not exist) and pass; `StripReading`, `Driver`,
  `LiveRun` and `LabNotes` tests 34 of 34, all `tests/live` unit tests 96 of 96; `npx tsc --noEmit` and the
  lint are clean.
- [x] **T10. Use it in the four scenarios.** Replace the reference of `stripReading(driver)` with
  `settledStripReading(driver)` in `bookmark-popup-floats-above-the-page.live.ts`,
  `popup-window-keeps-the-sidebar-still.live.ts`, `nothing-is-left-over-after-a-popup-closes.live.ts` and
  `the-strip-returns-to-its-size-after-each-popup-closes.live.ts`; scenario names and `spec` stay.
  Satisfies AC-8 and AC-9 against the settled reference. Runs after T9 (it needs the function), in the
  same worktree or from its commit. Done when `npx tsc --noEmit`, the lint and `LiveChecks.test.ts` pass.
  Evidence: the four scenarios take `settledStripReading(driver)`; `LiveChecks.test.ts` is in the 96 of 96
  `tests/live` unit tests, `npx tsc --noEmit` and the lint are clean. Not run in the lab (T11).
- [x] **T11. Lead: documents and the lab run.** (Re-run after T12.) The status of the spec stays as the index shows it after the
  merge. No version change (see above). One lab run of the order of issue #424 (`a workspace listed
  elsewhere appears with no popup left open`, `address edit popup is placed for the right, compact and
  bottom bars`, `bookmark popup floats above the page`, then the other two strip checks) with Tore's
  agreement, classified by `vivarcdi-lab-runner`: green, or red with a note that the reference did not
  settle. If it is still red, option C of the spec is proposed, not implemented. No `manual` criterion
  exists, so there is no Italian checklist. Lab on `5a22be59`, 2026-12-07,
  Vivaldi 8.3.4191.52: the five checks of the order and the workspace one pass, 6 of 6.
- [x] **T12. Raise the strip reference settle to a 3 s minimum.** Needs the amendment of 2026-12-07
  Approved. In `tests/live/scenarios/stripReading.ts` add `SETTLE_MINIMUM_MS = 3000`, wait it before the first
  sample, and count `SETTLE_LIMIT_MS` over all the waits, as in the design section "Amendment: a minimum wait
  before the reference". Update `tests/live/StripReading.test.ts`, test first, names identical to the `auto:`
  checks: `a strip reference waits until two readings agree`,
  `a strip reference that does not settle adds a note to the report`. Satisfies AC-13, AC-14, FR-8. Done when
  both fail on the old loop and pass on the new one, the AC-8 test, `Driver.test.ts`, `LiveRun.test.ts`
  and `LabNotes.test.ts` pass unchanged, and `npx tsc --noEmit` and the lint pass; targeted tests only. Runs
  alone, one implementer, on a `chore/` branch from the merged amendment: no version change. T11 is
  re-run after it; if the lab is still red, option C is proposed, not implemented.
