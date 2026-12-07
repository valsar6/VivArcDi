# 092 Deterministic live checks for popups, strip and compact bar

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-06 (in chat) |
| Source | GitHub issue [#424](https://github.com/valsar6/VivArcDi/issues/424) |
| Amended | Tore, 2026-12-06 (in chat, "vai con la correzione A", after the analysis of issue #424): the reference of the strip checks waits for Vivaldi's delayed layout (FR-8, AC-13, AC-14, Q-8). AC-8 and the existing names stay as they are. |
| Amended | Tore, 2026-12-07 (in chat, "ok, continua", after the lab run of `3bc7dc62`): the reference waits a minimum of 3 s from the toolbar write before it looks for stability (FR-8, AC-13, Q-8). The 1 s window of 2026-12-06 is superseded. |
| Related | [046 Live verification](../046-live-verification/spec.md); [047 Snapshot watch](../047-snapshot-watch/spec.md); [081 PopupWindow](../081-popup-window/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The nightly watch of [047](../047-snapshot-watch/spec.md) keeps failing on Vivaldi stable 8.3.4191.52 with the
same group of live checks (issue #424, three runs): popups that look empty or 0x0, a popup that stays open
after a click on the page, the address actions missing in the compact bar, and a sidebar that moves. Two
local lab runs of the full order on the same commit (`9e2f6d2a`, VivArcDi 0.81.4) did not reproduce the CI
symptom but showed a different, related set of failures. This spec makes those checks deterministic and
makes their errors name the cause, and it adds checks that decide whether a product defect hides behind the
compact and strip failures. It changes the lab harness and the scenarios only; it changes no product code.

## User stories

- **US-1.** As Tore, I want a red watch to mean a product problem, so that I do not open the issue to find a
  scenario that left Vivaldi in a bad state.
- **US-2.** As Tore, I want each failure to say why (clipped or outside the window, closed or refused to
  close, missing group or not rebuilt), so that the first look at the report is enough.
- **US-3.** As the maintainer, I want to know whether the lost 80 px of the strip and the missing address
  actions in the compact bar are VivArcDi defects or leftovers of the scenarios.

## Expected behavior

### Measured (two local lab runs, 2026-12-06)

Vivaldi 8.3.4191.52, VivArcDi 0.81.4, selectors 8.1, on macOS. The values below are measured; the causes are
not, unless a row says so.

| Observation | Where |
|---|---|
| The CI symptom (popup 0x0, "shows nothing") did not reproduce: left and right popups are visible and fixed; 081 and 088 pass every time | local runs |
| Left bar: the strip loses 80 px (bottom 882 to 802, `--vivarcdi-strip-overflow` 695 to 775 px) in `bookmark popup floats above the page`, `popup window keeps the sidebar still` and `nothing is left over after a popup closes`. It fails every time in the full order and passes when the scenario runs alone. The starting layout differs between runs (882 against 832) | `StripOverflow.ts:7`, `column-scroll.scss:13` |
| Compact bar: the button `[data-vivarcdi-address-action="siteControls"]` is missing and the site popup is `position: absolute` without `data-vivarcdi-floating`. It is intermittent: in a measuring scenario the first entry into compact works and the later ones time out on `[data-vivarcdi-address-actions]` | `addressPopups.ts:494-514` |
| `popup still open after a click on the page`: the lab's closing click goes through and Vivaldi does not close the popup (extension popup or site popup, alternating between runs). Not tried with a real click | `popupWindows.ts:175-179` |
| `site settings window is visible with a narrow bar` passed in run 1 and failed in run 2 | local runs |
| This Vivaldi has no `setOnToolbar`: `ExtensionPinner` skips the pin and the popups still open, so the pin is not the cause | `ExtensionPinner.ts:32,111` |

### Today

| Case | What happens | Where |
|---|---|---|
| Closing a popup | `closePopup` presses Escape and `closeWindow` sends one synthetic press on the strip; both end in `.catch(() => undefined)`. A popup that stays open is found by the next step, with a message about that step | `addressPopups.ts:440-443`, `popupWindows.ts:175-179` |
| Why a popup is hidden | `hiddenReason` reports "shows nothing, so a clip hides it" when `elementFromPoint` finds nothing. That is also true when the centre is outside the window (a negative or too large coordinate), where the cause is the position, not a clip | `addressPopups.ts:286-306` |
| Entering compact | `inCompact` writes the wave and the toolbar lists and sets the width and the hover preference. Its `finally` restores the two preferences but not the wave or the lists, so each later entry starts from the lists the previous one left. It waits for the group once, before the check | `addressPopups.ts:494-514` |
| Strip measures | `bookmark popup floats above the page` and `popup window keeps the sidebar still` compare the sidebar rectangles with ones taken just before the popup opens, with no wait for the layout to settle; `nothing is left over after a popup closes` takes no strip reference; no scenario reads `--vivarcdi-strip-overflow` | the three scenarios above |
| No `setOnToolbar` | The lab logs one line, `Vivaldi has no setOnToolbar: the extensions are not pinned`, in the console only | `ExtensionPinner.ts:111` |

### After

**A close that says why.** `closePopup` and `closeWindow` still never throw, but they tell the caller what
happened: closed by Escape, closed by the synthetic press, closed by a real click of the driver on the strip
(always tried by `closeWindow` when the press leaves the popup open), or still open after all of them, with the popup kind and
its position. The scenarios that follow with a check on a popup that stayed open report "the popup would not
close" and the close attempts, not a later step's timeout. A failed close is logged in the report, not
swallowed.

**A hidden reason that names the cause.** `hiddenReason` tells apart five cases: the popup is not in the
DOM, it has no size, it is hidden by an ancestor, its centre is outside the window (the coordinates and the
window size in the message), and its centre is covered by another element (that element named). "A clip
hides it" is said only for the last case.

**Scenarios that leave Vivaldi as they found it.** `inCompact` restores the wave and the toolbar lists it
changed, in the `finally`, as `CompactBar.run` already does. Before it measures, it waits for the group
`[data-vivarcdi-address-actions]` and for the layout to settle; when the group never comes, the error says
that the group is missing after the lists were written, with the lists read back.

**A reference taken at the start.** The strip checks of the three scenarios compare the strip, and
`--vivarcdi-strip-overflow`, with the values measured at the start of the same scenario, after the layout
settles, not with absolute values. A change from that reference is reported with both numbers.

**Two checks that isolate the product.** One scenario opens and closes the bookmark popup, the site popup
and the extension popup in the left bar several times and checks that the strip and the overflow return to
their starting values after each close. A second scenario enters the compact bar several times in a row
and checks that the group and the site-controls button are present on every entry. A failure of either, with
the cleanups of the first two paragraphs in place, is a product defect: it is reported as such and gets its
own spec. A pass closes the question as a leftover of the old scenarios.

**The lab reports what it cannot do.** When the lab Vivaldi has no `setOnToolbar`, the report (not only the
console) carries one note, "extensions are not pinned: popups open from the page", and the run does not
fail for it.

### Amendment of 2026-12-06: Vivaldi changes the strip late

Measured on Vivaldi 8.3.4191.52 in the order `a workspace listed elsewhere appears with no popup left open`,
`address edit popup is placed for the right, compact and bottom bars`, `bookmark popup floats above the
page` (analyzer report of issue [#424](https://github.com/valsar6/VivArcDi/issues/424)). The inline style
of Vivaldi's own frame of the strip (`#tabs-container .resize:has(> .tab-strip)`, catalog name
`tabStripFrame`) goes from `max-height: 625px` to `545px` about 3 s after the layout seemed still, with no
popup and no click; `--vivarcdi-strip-overflow` follows (695 to 775, `StripOverflow.#measure`) and the strip
bottom goes 882 to 802. The module only reacts. The reference of AC-8 is read before that change, so
`bookmark popup floats above the page`, `popup window keeps the sidebar still` and `nothing is left over
after a popup closes` compare a stale reference with the later value. It is not proven that 545 is the
right value, nor that the late change is harmless in the product; the final comparison therefore stays
against the settled reference, and a product defect, if any, belongs to a new spec (Q-1).

Measured on 2026-12-07 (lab, Vivaldi 8.3.4191.52, `3bc7dc62`, 3 runs, no popup open): Vivaldi changes the
inline max-height of the frame in one step, with no transition (625 to 658 to 545 px within 19 ms; strip
bottom 882 to 802, `--vivarcdi-strip-overflow` 695 to 775). The step came about 0.15 s, 0.09 s and 1.9 s
after the toolbar write (`ADDRESS_IN_TAB_BAR`) in the three runs. The 1 s stability window is therefore
not enough alone: in the late run the reference was taken at 882 and 695 and then moved. The detail is in
the [design](design.md#amendment-a-minimum-wait-before-the-reference).

| Case | Today | After |
|---|---|---|
| Reference of the strip | One `stripReading` after `settle(driver)` (about 350 ms), `tests/live/scenarios/stripReading.ts` | `settledStripReading`: no reading before 3 s after the toolbar write, then two readings 1 s apart must give the same frame max-height, strip bottom and overflow, up to 5 s in all |
| Reference that never settles | Not detected | The last reading is the reference and the report carries a note under the table |

## Requirements

### Functional

- **FR-1.** `closePopup` and `closeWindow` return the outcome (closed by which gesture, or still open) and
  never throw.
- **FR-2.** A scenario that expects a closed popup fails with the outcome and the position of the popup that
  stayed open.
- **FR-3.** `hiddenReason` distinguishes a popup outside the window from a popup covered by another element.
- **FR-4.** `inCompact` restores the wave and the toolbar lists, and waits for the address action group
  before the check.
- **FR-5.** The strip checks of the three scenarios use a reference measured at the start of the scenario.
- **FR-6.** One scenario repeats open and close of the popups in the left bar; one repeats the entry into
  compact.
- **FR-7.** A lab Vivaldi without `setOnToolbar` is a note in the report, not a failure.
- **FR-8.** The reference reading of the strip is taken no sooner than 3 s after the toolbar write; then it
  waits until the frame max-height, the strip bottom and `--vivarcdi-strip-overflow` are the same in two
  readings 1 s apart, up to 5 s after the write; the final comparison of the scenarios stays against that
  reference. (Superseded wording of 2026-12-06: no minimum wait, stability only.)

### Non-functional

- **NFR-1.** No product code, selector or `config.json` entry changes; only `scripts/live/`, `tests/live/`
  and specs.
- **NFR-2.** The run of the full order stays under the time limit of [047](../047-snapshot-watch/spec.md);
  the new scenarios add a bounded number of repetitions (three, Q-3).
- **NFR-3.** A scenario that fails leaves the profile as it was: the next scenario starts from the same
  layout.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a popup is closed by Escape, THE lab SHALL report it as closed by Escape | auto: `closePopup reports the gesture that closed the popup` |
| AC-2 | IF a popup stays open after the synthetic press, THEN `closeWindow` SHALL click the tab strip with the driver as the second gesture, and IF it stays open after both, THE lab SHALL return "still open" with the popup kind, its rectangle and the gestures tried, and SHALL NOT throw | auto: `closeWindow reports a popup that stays open` |
| AC-3 | IF a scenario expects a closed popup and it is open, THEN THE error SHALL say the popup would not close and list the close attempts | auto: `a popup that would not close is named in the error` |
| AC-4 | WHEN the centre of a popup lies outside the window, THE `hiddenReason` SHALL say it is outside, with the centre and the window size, and not that a clip hides it | auto: `hiddenReason tells outside the window from a clip` |
| AC-5 | WHEN another element covers the centre of the popup, THE `hiddenReason` SHALL name that element | auto: `hiddenReason names the element that covers the popup` |
| AC-6 | WHEN `inCompact` ends, THE lab SHALL have the wave and the toolbar lists it found, WHETHER OR NOT the check failed | auto: `inCompact restores the wave and the toolbar lists` |
| AC-7 | IF the address action group is missing after the lists were written, THEN THE error SHALL say so and include the lists read back | auto: `inCompact names a missing address action group` |
| AC-8 | WHEN the strip checks of the three scenarios run, THE strip and `--vivarcdi-strip-overflow` SHALL be compared with a reading taken at the start of the same scenario run, after the layout settles, and a difference SHALL be reported with both numbers | auto: `a strip reading is compared with its reference and both numbers are reported` |
| AC-9 | WHEN the extension, site and bookmark popups are opened and closed in turn in the left bar, THE strip and the overflow SHALL return to their starting values after every close | live: `the strip returns to its size after each popup closes` |
| AC-10 | WHEN the compact bar is entered three times in a row, THE bar SHALL show the address action group and the site-controls button on every entry | live: `the compact bar shows the address actions on every entry` |
| AC-11 | WHEN the Vivaldi of the lab has no `setOnToolbar`, THE report SHALL carry one note that the extensions are not pinned and the run SHALL NOT fail for it | auto: `a lab without setOnToolbar adds a note to the report` |
| AC-13 | WHEN a scenario takes a reference reading of the strip, THE lab SHALL NOT read it before 3 s have passed since the toolbar write, and SHALL then wait until two readings about 1 s apart give the same strip frame max-height, strip bottom and `--vivarcdi-strip-overflow`, up to 5 s since the write, and SHALL take the second as the reference | auto: `a strip reference waits until two readings agree` |
| AC-14 | IF the readings do not agree within the 5 s limit, THEN THE lab SHALL take the last one as the reference and SHALL add a note under the report table that the reference did not settle, and the run SHALL NOT fail for it | auto: `a strip reference that does not settle adds a note to the report` |

AC-8 is proved by a unit test of the reading and its message, and it is applied in the three scenarios that exist
(`bookmark popup floats above the page` and `nothing is left over after a popup closes` of
[080](../080-address-popups-escape-sidebar/spec.md), `popup window keeps the sidebar still` of
[081](../081-popup-window/spec.md)); their `live:` names stay with those specs, because the catalog test
maps one name to one spec. AC-9 and AC-10 are new scenarios in `tests/live/scenarios/`. No criterion is
`manual`: everything is read from the DOM, the preferences and the report.

The text of AC-13 of 2026-12-06 (stability only, no minimum wait) is superseded by the one above; its check name stays.
AC-13 and AC-14 amend AC-8, which stays as written (the comparison and its message); they define what "after
the layout settles" means. They are proved with injected readings and a fake clock, and applied in the four
places that take a reference: the three scenarios of AC-8 and `the strip returns to its size after each
popup closes` (AC-9). No scenario changes its name or its spec. They are numbered after AC-11 because the
number AC-12 stays deleted.

AC-12 of the draft (the three scenarios give the same result after the full order as alone) was removed on
2026-12-06 (Q-4): each scenario compares with its own reference, so its result no longer depends on the
order, and AC-8 already says so. No other criterion was renumbered.

## Out of scope

- A product fix for a defect that AC-9 or AC-10 may find: it is a separate spec.
- The failures of the issue that do not belong to this group: the workspace that does not appear, the
  address edit popup, the settings page shortcut, split view with a new tab, the bar of the settings button
  (085/AC-22 was amended on 2026-12-06).
- Option C, kept as the second option and not specified: reset the workspaces and the wave in
  `driver.reset()` after the workspace scenario, only if A (FR-8, with the 3 s minimum) still leaves the
  lab red in the order of issue #424.
- The time limit stop of the fourth run of the issue.

## Decisions

Q-1 to Q-6 and Q-8 answered by Tore on 2026-12-06 (in chat). Q-7 was realized as spec 093 for the compact bar.

- **Q-1.** A product defect found by AC-9 or AC-10 goes in a new spec and does not block this one; this spec
  ends when the failure is reported as a product failure.
- **Q-2.** `closeWindow` always tries a real click of the driver on the tab strip as its second gesture when
  the synthetic press leaves the popup open; it is part of AC-2.
- **Q-3.** Three repetitions for AC-9 and for AC-10, no more (cost of the lab).
- **Q-4.** AC-12 is removed as redundant with AC-8 (see the note under the criteria).
- **Q-5.** A missing `setOnToolbar` is a note under the table of the report, not a row.
- **Q-6.** AC-2 stays as it is: the real click of the driver on the strip remains the second gesture. The lab
  probe showed the synthetic press on the strip always enough and the real click on the page not closing the
  popup; the second gesture is the last resort before "still open" and is revisited only if a lab run shows it
  never fires or never helps.
- **Q-7.** A new product spec for the compact bar with `siteControls` off: spec 093. The strip of -80px that
  depends on the order is not isolated and has no spec yet (see Q-1).
- **Q-8.** The reference waits for Vivaldi's delayed layout (correction A, FR-8, AC-13, AC-14): "vai con la
  correzione A". The final comparison stays against the settled reference, because the late change is not
  proven harmless. Option C (reset of workspaces and wave in `driver.reset()`) is the second option, to
  take only if A is not enough.
  Amended 2026-12-07 ("ok, continua"): the lab run of `3bc7dc62` showed the 1 s window too short, because
  the change came up to 1.9 s after the toolbar write; the reference now waits a minimum of 3 s from the
  write, then 1 s of stability, cap 5 s. Option C stays second, to take only if the lab run after this
  amendment is still red.

## Evidenza del run lab

Two full `npm run live` runs, on 2026-12-06, with the lab copy of Vivaldi.

- Run 1 and run 2 on `7a28033d`: 18 scenarios pass and 9 fail in each run.
- On `2281091f`: 9 and 10 fail out of 28.
- AC-9 and AC-10 pass 3 of 3 repetitions.
- The new diagnostic messages (close outcome, hidden reason, missing address action group, strip reading
  with both numbers) appear in the failures.
- AC-2: in the probe, the real click of the driver on the page does not close the popup (open 3 of 3); the
  click on the strip does (3 of 3), but the synthetic press on the strip was always enough. AC-2 is left
  unchanged (Q-6).
- The failures that remain belong to the scenarios of 080 and 081: compact with `siteControls` off, and the
  strip of -80px that depends on the order. They are product defects for a new spec (Q-1).

## References

- [Issue #424](https://github.com/valsar6/VivArcDi/issues/424), runs 47531638175, 47543847545, 47567688948
- [046 Live verification](../046-live-verification/spec.md), [047 Snapshot watch](../047-snapshot-watch/spec.md)
- [081 PopupWindow](../081-popup-window/spec.md), [085 Settings button](../085-settings-button/spec.md)
