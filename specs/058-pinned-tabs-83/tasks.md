# 058 Pinned tabs on Vivaldi 8.3: tasks

| | |
|---|---|
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `test/058-vivaldi-83`, or `fix/058-vivaldi-83` with a patch bump if a task changes `src/`
(see the design). Each task writes its test first with the verbatim `auto:` name, makes it pass and
runs `make check`. T1, T2 and T3 own separate files and can run in parallel from the same base
commit.

## Order

```
T1 ──┐
T2 ──┼──> T4 (lead: live run, spec, branch and version) ──> T5 (Tore: manual)
T3 ──┘

Amendment of 2026-12-05 (FR-6, AC-8), T6 to T8 approved by Tore on 2026-12-05;
second part (http pages, T9), option A approved by Tore on 2026-12-05:
T9 ──┐ (replaces T6)
T7 ──┴──> T8 (lead: five lab runs, with Tore's agreement) ──> T5 (Tore: manual, last)
```

T9 and T7 own separate files and run in parallel from the same base commit. T8 runs alone.

## Files each task owns

| Task | Owns |
|---|---|
| T1 | `tests/loader/SelectorCatalog.test.ts`, `tests/loader/fakes.ts` |
| T2 | `tests/modules/pinned/PinnedTabs.test.ts`, `tests/modules/pinned/fakes.ts`, `tests/modules/pinned/Marking.test.ts`, and `src/modules/pinned/` only if a test fails |
| T3 | `tests/live/scenarios/the-separator-and-the-minus-work-on-the-pinned-group.live.ts` |
| T4 | `specs/058-pinned-tabs-83/spec.md`, `specs/058-pinned-tabs-83/tasks.md`, `specs/README.md`, and the version files if T2 changed `src/` |
| T6, T9 | `tests/live/scenarios/the-separator-and-the-minus-work-on-the-pinned-group.live.ts` |
| T7 | `tests/live/LiveChecks.test.ts` |
| T8 | `specs/058-pinned-tabs-83/tasks.md` |
| T5 | Nothing in the repository; the checklist comes from AC-6 |

## Tasks

- [x] **T1. The 8.1 catalog serves 8.3** (AC-3). Add `DiskLoader` to `tests/loader/fakes.ts`,
  reading payload files from `src/` with `node:fs/promises`. Add
  `defines on Vivaldi 8.3 every selector of the 8.1 catalog` to
  `tests/loader/SelectorCatalog.test.ts`: load the catalog for `8.3.4191.47`, assert no key of
  `src/selectors/8.1.json` is missing, and assert `standsInFor('8.3.4191.47')` while the index lists
  no `8.3`. Done when `make check` is green.
- [x] **T2. The pinned rows in both layouts** (AC-4, AC-7). In `tests/modules/pinned/fakes.ts` let
  `MinusDocument` put a row inside a `group` node. Add
  `unloads a pinned tab from its minus in a group beside the tab strip` to `PinnedTabs.test.ts` with
  the assertions of `unloads a pinned tab from its minus`, and
  `marks the separator after the last pinned row inside the tab strip` to `Marking.test.ts` with the
  `favorites/fakes.ts` catalog, two pinned rows, one normal tab and no group. If a test fails, fix
  `src/modules/pinned/` and report it, so T4 picks the `fix/` branch. Done when `make check` is
  green.
- [x] **T3. The live scenario** (AC-5). Add the scenario of the design with `name`
  `the separator and the minus work on the pinned group` and `spec` `058`: read `maxTiles` from
  `src/config.json`, pin `maxTiles + 1` tabs, browse the last one away, assert the separator on the
  last row of `pinnedGroup`, click its minus, wait for `discarded`, activate it and wait for its
  pinned page, and remove every tab in `finally`. Do not run `npm run live`. Done when `make check`
  is green.
- [x] **T4. Live run, spec and version** (lead; after T1 to T3). With Tore's agreement, run
  `npm run live` on the lab Vivaldi 8.3; record the scenario result and that the selector check
  reports no failed selector. Change AC-5 of the spec to
  `live: the separator and the minus work on the pinned group`, tick T1 to T4, and name the branch
  and version as the design says. Done when `make check` is green and the live run passes.
- [x] **T6. Scenario rewrite** (AC-5, FR-6, first version). Done on PR #411 with `about:blank`
  pages; it failed in the lab 5 of 5 on 2026-12-05 (no crash): `pinnedUrl` is saved only for http
  pages, so the reopen check cannot pass. Superseded by T9.
- [x] **T9. Scenario with http pages** (AC-5, FR-6; replaces the scenario logic of T6; option A, Tore,
  2026-12-05). Rewrite the run of the scenario as the design section "The scenario setup after the
  amendment of 2026-12-05" says: own `node:http` server, `maxTiles + 1` http tabs pinned once
  `complete`, wait for `pinnedUrl`, type `${base}/away.html`, wait for the URL change, click the minus,
  find the new discarded tab, activate it, wait for its `pinnedUrl`. Every wait bounded with its own
  message (including `the pinned pages were never saved`); no `chrome.tabs.update` with `url`; close the
  server and the tabs in `finally`. Keep name and `spec`. Do not run `npm run live`. Done when
  `make check` is green.
- [x] **T7. The scenario keeps its name and spec** (AC-8). Add
  `the pinned group scenario keeps the name and spec of 058` to `tests/live/LiveChecks.test.ts`.
  Done when `make check` is green.
- [x] **T8. Five lab runs** (lead; after T9 and T7). With Tore's agreement, run
  `npm run live -- --only 058` five times on the lab Vivaldi 8.3.4191.52. Expect 5 of 5 passes and no
  crash report; record the counts here. If one run fails, classify it (product, scenario, lab) and
  report before changing the scenario again.
  Result, 2026-12-05, commit 762a5573: 5 of 5 passes, no crash report, the harness exited cleanly
  every run (8 to 11 s each).
- [ ] **T5. Tore's manual check** (last). On Vivaldi 8.3, macOS and Debian, with the Favorites grid
  on and then off: pin a tab, browse away and unload it from its minus; confirm the row keeps its
  favicon, the separator sits below the last pinned row, and the dimmed row looks as a pinned row of
  059. Record the result in the checklist built from AC-6, then set the spec to `Implemented`.
