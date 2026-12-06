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
- [ ] **T8. Lead: documents, version and the lab run.** Patch version in `package.json` and
  `installer/vivarcdi/__init__.py` per the branch type; `specs/README.md` and the status of the spec
  to `Implemented` after the merge; one full `npm run live` with Tore's agreement, with
  `vivarcdi-lab-runner` classifying any failure of AC-9 or AC-10 (a product failure there goes to a new
  spec, Q-1). No `manual` criterion exists, so there is no Italian checklist.
