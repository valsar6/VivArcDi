# 119 Clear icons in the address bar: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/address-bar-icons` from `origin/main`, after the design is approved (a feature: minor
bump). The checks are written red first. `npm run live` runs only with Tore's agreement, on the GitHub
live lab; never on Tore's Mac.

Order: **T1** and **T2** run in parallel from the same base commit, the commit that adds this design.
**T3** follows T2. **T5** starts after T1 has written its measurements and T2 has landed, and runs in
parallel with T3 and T4 from the same base commit. **T4** follows T3. **T6** runs alone after T4 and
T5 are merged, and **T7** can run beside it from that same commit because it touches only docs and
version. **T8** is last and runs alone.

- [x] **T1.** Measure on a real Vivaldi the rows of the T1 table in [design.md](design.md): the open
  panel's computed border, outline and shadow, the panel and navigation-row rects in left, right and
  compact placements, the open-panel group containing block and icon rects, the hidden bookmark and
  native Translate item with their popups, and the Translate page and dialog selectors. Record the
  values and the chosen declarations in the design and correct it where they differ. Done when the
  measurements are in `design.md`, including a probe of the hidden bookmark and native Translate item
  with their popups. No implementation task assumes a number before this is done. The existing
  `bookmark popup floats above the page` scenario is re-run in T6.
- [x] **T2.** `AddressIcons.ts` with `translate` and `info`, `PanelIcons.ts` pointing to
  `AddressIcons.translate`, `AddressEditInfoButton.ts` drawing `AddressIcons.info` without changing its
  label or action, and the new `AddressEditInfoButton.test.ts`. Satisfies AC-1 (FR-1). Done when
  `the site information button draws its icon` passes and the existing panel icon tests still pass.
- [x] **T3.** `TranslateAction.ts`, `'translate'` in `AddressAction.ts`, the change callback of
  `TranslatedTabs` in `panel/TranslatePageAction.ts`, and `TranslateAction.test.ts` plus a callback test
  in `TranslatePageAction.test.ts`. Satisfies AC-3 and AC-4 (FR-3, FR-4, NFR-2). Done when the tests
  pass, with the close before the native pointer sequence, a translated tab reading Show original and
  reverting, and a rejected revert logged and not thrown.
- [x] **T4.** `translate: Option.boolean(true)` in `AddressActionsOptions.ts`, `"translate": true` in
  `src/config.json`, `AddressState.ts` reporting the active tab, `AddressActionSet.setActiveTab` and the
  Translate action first in `current()`, `TranslatedTabs` started when Translate or the panel needs it,
  `NativePageButtons.changed`, the start order and guard of `AddressActions.ts`, and the updates to
  `fakes.ts`, `AddressActions.test.ts` and `NativePageButtons.test.ts`. Satisfies AC-2 and AC-10 (FR-2,
  FR-9, NFR-2, NFR-4). Done when the tests pass for a marked and an unmarked native item, the option off,
  first place, and a redraw when the mark changes.
- [x] **T5.** The stylesheet work of [design.md](design.md#rules): info icon reset in the open panel,
  open-panel row with Copy link and Translate visible and the other buttons taking no room, lit
  Translate, hidden bookmark in the tab-bar field, marked native Translate item taking no room, panel
  border and navigation clearance from T1, and the narrow rules. Update `tests/styles/AddressActions.test.ts`
  and replace the 082 test `address edit popup hides the pill buttons while open and restores them` with
  the 119 open-panel test. Satisfies the visual side of FR-1, FR-5 to FR-8 and NFR-1, NFR-3, NFR-4; AC-5,
  AC-7 and AC-9 are proved in T6. Done when the style tests pass and every T1 measurement is applied.
- [ ] **T6.** The `live` scenarios of AC-5 to AC-9: `the open address shows evenly spaced icons`,
  `copy link works while the address is open`, `the bookmark button leaves the sidebar address bar`,
  `the translate dialog is visible from the address bar` and
  `the open address keeps clear of the navigation row`, with the shared Translate page helper. Satisfies
  AC-5, AC-6, AC-7, AC-8 and AC-9 (FR-5 to FR-8, NFR-1, NFR-3 to NFR-5). Done when all five pass in the
  live lab on macOS and Debian, stable and snapshot, the bookmark popup scenario still passes, and the
  run results are recorded. Run on 288afa3c in the GitHub lab (Debian): runs 52389524291 (stable, Vivaldi
  8.3.4191.64) and 52390523723 (snapshot, Vivaldi 8.4.4255.6), 2 each; the five scenarios of 119 and
  `bookmark popup floats above the page` pass in all four runs, with no console error. The GitHub lab
  has no macOS runner and `npm run live` never runs on Tore's Mac: the macOS part is not run. Re-run
  after merging main on 1be90179, runs 52407396239 (stable, payload 0.121.0) and 52407843220 (snapshot,
  payload 0.121.0), 1 each: the five scenarios of AC-5 to AC-9 and the AC-11 scenario pass, with no
  console error.
- [x] **T7.** The docs and version task, owned by the lead: update `docs/architecture.md`'s
  `address-actions` row, remove the 119 row from `docs/not-yet.md`, update `specs/README.md` status,
  the manual pages if the lead finds a line to change, and bump `package.json` and
  `installer/vivarcdi/__init__.py` by the branch type at the time. Done when `make check` passes. It can
  run beside T6 from the same commit.
- [x] **T8.** The live scenario of AC-11,
  `the address bar icons stay clear in light and dark`, with the checks of the design: at rest and with
  the address open, in the light and dark themes, the visible icons share one 16 px drawing, equal
  steps and at least 3:1 contrast, and Translate lit as Show original differs from the rest color and
  stands out from its accent background at 3:1 or more. Satisfies AC-11 (NFR-3). Done when the
  scenario passes in the live lab on stable and snapshot, both themes included, and the run results
  are recorded. Last task, alone. Run on 0cd9b377 in the GitHub lab (Debian): runs 52406537175
  (stable, 8.3.4191.64) and 52406896858 (snapshot, 8.4.4255.6), 2 each: pass in all four, no console
  error. Re-run after merging main on 1be90179, runs 52407396239 (stable, 0.121.0) and 52407843220
  (snapshot, 0.121.0): pass. Measured contrast: light rest 5.99:1 and lit 3.40:1; dark rest 8.94:1 at
  rest and 8.33:1 with the address open, lit 5.14:1 and 4.35:1.

## Amendment of 2026-12-30: the lighthouse

Approved by Tore, 2026-12-30, in chat. Same branch and same version as the Marea amendment of
[082](../082-address-edit-popup/tasks.md): both redraw the open address, and one lab run covers both.

- [x] **T9. The drawing.** The test of AC-1 first, red on the circle; then `AddressIcons.ts` as the design says.
  Satisfies AC-1 (FR-1). Done when `the site information button draws its icon` passes and the other icons do not change.
- [ ] **T10. The live check.** The scenario of AC-11 reads the filled parts too. Done when it passes in the GitHub lab
  on stable and snapshot, and the screenshots of both themes have been looked at.
