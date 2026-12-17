# 109 Presses on elements Vivaldi is still settling

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | 2026-12-17 |
| Builds on | [080 Address popups escape the sidebar](../080-address-popups-escape-sidebar/spec.md) (FR-21, FR-22), [097 Single-column sidebar](../097-single-column-sidebar/spec.md) (AC-11), [046 Live verification](../046-live-verification/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

When VivArcDi presses a Vivaldi element while Vivaldi is still settling it (an animation, a list that
is mounting), a press sent at once can be silently ignored. Two cases are measured, and they differ:
one has an end signal in the DOM, the other has none that was found. This spec does not add a shared
gate class. It asks for a procedure that every later feature follows when it presses a Vivaldi element:
measure first whether an end signal exists, then read it or wait for a stable state, and never guess a
delay. Decided by Tore on 2026-12-17, as a reference for next developments.

## User stories

- **US-1.** As a developer of VivArcDi, I want a written rule for pressing a Vivaldi element, so that
  I do not send a press at a moment when Vivaldi ignores it.
- **US-2.** As Tore, I want the two known cases kept as reference examples, with what was measured and
  what was only inferred, so that the next design starts from facts.
- **US-3.** As Tore, I want a lab scenario that presses after a settling to wait for a stable state and
  to say what it saw when none comes, so that an ignored press is not read as a broken feature.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Native popup closed during its appear animation (issue [#622](https://github.com/valsar6/VivArcDi/issues/622)) | The payload's close press is lost: the popup stayed open in 15 of 15 probes during the appearing and was closed in 15 of 15 after it | [080](../080-address-popups-escape-sidebar/spec.md) FR-21, FR-22 |
| End signal of the popup | Vivaldi sets the class `button-popup-appear-done`; `AppearGate` holds one closing until it, or 750 ms after the window found the popup | `src/modules/addressactions/popups/AppearGate.ts`, PR [#626](https://github.com/valsar6/VivArcDi/pull/626), 0.109.16 |
| Library panel closed by a second press (issue [#629](https://github.com/valsar6/VivArcDi/issues/629)) | In full Windows runs the close press after the second choice of `PanelBookmarks` failed in 5 of 12 runs and never in isolation; the first press reached the page (5 synthetic events, not prevented) and the panel stayed open; a second press closed it | scenario `library opens a panel with the panel bar hidden`, [097](../097-single-column-sidebar/spec.md) AC-11 |
| End signal of the Library panel | None found. In 6 passing runs, per frame: no transition or animation event and no end class on `#panels`, `#panels-container` or `.panel` (width 0 to 400 px in one frame); `--activeButton: 1` on the bar button about 20 ms after the press; the height of `.VivaldiList` changed until about 126 ms (739, 625, 597, 589, 587, 586 px); the close press came at 163 to 200 ms. No failing timeline was captured | PR [#631](https://github.com/valsar6/VivArcDi/pull/631), 0.109.17 |
| Fix of the Library case | The scenario waits 400 ms of unchanged state (container, panel, list height, `--activeButton`); 5 of 5 full Windows runs passed. Four usable baseline runs on `main` also passed, so the fix is not proven by contrast. The cause (a press lost while the list is mounting) is inferred, not proven | `tests/live/scenarios/library-opens-a-panel-with-the-panel-bar-hidden.live.ts` (`waitSettled`, `SETTLE_MS`) |
| Payload press of the panel button | `PanelBar.show` presses at once, with no gate | `src/shared/panels/PanelBar.ts` (`show`, `#press`) |
| Where the rule is written | Nowhere: each spec decides alone | [CONTRIBUTING.md](../../CONTRIBUTING.md) Principles, [spec template](../_template/spec.md) |
| Stable-state helpers for scenarios | `waitForStable` (injected clock, quiet period) is shared in `tests/live/scenarios/waits.ts`; `waitSettled` of the Library scenario is a private wrapper that calls `waitForStable` with a quiet period and the frame readings (since #633) | same files |

### After

| Case | What happens |
|---|---|
| A design that presses a Vivaldi element | It records a per-frame measurement of the element after its trigger, and says whether an end signal exists (FR-1, FR-2) |
| An end signal exists | The payload reads it and holds the press until it, or until a stated limit (FR-3) |
| No end signal was found | The payload adds no delay by guess; a delay needs a measured failing timeline (FR-4) |
| A lab scenario that presses after a settling | It waits for an unchanged signature for a stated time, and reports the signature when it does not settle (FR-5) |
| The popups and the Library panel | Named in the rule as reference examples, each with what was measured and what was inferred (FR-6) |
| `PanelBar.show` | Not changed by this spec (FR-8, Q-4) |

The lesson of the two cases: there is not always an end-of-animation signal, so a shared gate class
keyed on a class name is not the general answer. The general answer is the procedure.

## Requirements

### Functional

- **FR-1.** WHEN a feature presses a Vivaldi element (a dispatched press sequence or a click on a native
  button) shortly after a change Vivaldi is still settling (an opening, a mounting, an animation), THE
  `design.md` of that feature SHALL say whether an end signal was measured and where the measurement
  is.
- **FR-2.** The measurement SHALL be a per-frame reading from the trigger until the readings stop
  changing, taken with `npm run live -- --probe <file>`: the classes of the element and of its
  ancestors, its box, the transition and animation events, and any custom property that changes. A
  reading taken in isolation and a reading taken in the full run SHALL be told apart in the design.
- **FR-3.** WHEN an end signal exists (a class, an event, a computed value that reaches a final state),
  THE payload SHALL read it and hold the press until it is seen or a stated limit has passed. The
  limit and the measured duration of the settling SHALL be written in the design. Whether the gate of
  080 is generalized into `src/shared/` is Q-1; modules do not import each other.
- **FR-4.** WHEN no end signal was found, THE payload SHALL NOT wait for a delay chosen without a
  measurement. A delay or a wait for a stable state in the payload needs a captured failing timeline
  that shows what the wait must outlast.
- **FR-5.** A lab scenario that presses an element after a settling SHALL wait until a signature of
  the observable state (boxes, classes, custom properties) has been unchanged for a stated time, and,
  when it does not settle within its limit, SHALL fail with the last signature in the message.
- **FR-6.** The rule SHALL name the popups ([080](../080-address-popups-escape-sidebar/spec.md) FR-21,
  FR-22) and the Library panel ([097](../097-single-column-sidebar/spec.md) AC-11, PR #631) as its
  reference examples, and SHALL state for each what was measured and what is inferred, as in the Today
  table.
- **FR-7.** The rule SHALL be written in the place decided in Q-2, in the form of a short procedure, not
  as a class.
- **FR-8.** This spec SHALL NOT change `PanelBar.show`, `AppearGate`, any scenario or any other code.
  Changes follow from the rule in the spec that needs them (Q-3, Q-4).

### Non-functional

- **NFR-1.** The text claims only what the measurements show: the cause of the Library failure stays
  marked as inferred, and the fix of the scenario as not proven by contrast, until a failing timeline
  is captured.
- **NFR-2.** The rule is short: a procedure of a few lines and a link to the two examples, not a
  chapter.
- **NFR-3.** Documents in English, relative links, no emojis; the spec index stays consistent with the
  headers (`tests/structure/SpecIndex.test.ts`).

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE rule SHALL require, for every feature that presses a Vivaldi element during a settling, a per-frame measurement of an end signal and a statement of the result in `design.md` (FR-1, FR-2). | manual |
| AC-2 | THE rule SHALL give both branches: with an end signal the payload holds the press until it or a stated limit; without one the payload adds no delay without a measured failing timeline (FR-3, FR-4). | manual |
| AC-3 | THE rule SHALL require a lab scenario that presses after a settling to wait for an unchanged signature and to report it when it does not settle (FR-5). | manual |
| AC-4 | THE rule SHALL name the popups and the Library panel as reference examples, each with what is measured and what is inferred (FR-6). | manual |
| AC-5 | THE spec index SHALL hold the row of this spec, and the index and the headers SHALL agree. | auto: `the spec folders and the index agree` |
| AC-6 | THE change that adds the rule SHALL touch only documents under `CONTRIBUTING.md`, `specs/` and, if Q-2 says so, the spec template (FR-8). | manual |

AC-1 to AC-4 and AC-6 are one documentation review, done once when the rule is written; no user-visible
behavior has a manual check. No live scenario is added: there is no scenario that can prove a rule of
design.

## Out of scope

- A shared gate class for every settling, and any change to `AppearGate` (Q-1).
- A gate in `PanelBar.show` without a captured failing timeline (Q-4).
- Capturing that failing timeline: it is a task of the spec that needs it.
- A lint or test that checks the text of the rule against the specs (Q-5).
- Waits in the product that are not presses (layout reads, positioning).
- Changing Vivaldi's animations.

## Open questions

- [x] **Q-1.** Does the gate of 080 move to `src/shared/` as a generic "hold a press until a predicate
  or a limit" class? **Recommendation:** no, not now. It is keyed on one class name and one popup, and
  the second case has no signal. Revisit when a third feature presses an element with a measured end
  signal; modules must not import each other, so the move would be to `src/shared/` and 080 would
  import it from there. Alternative: move it now with the predicate injected.
  **Answered (Tore, 2026-12-17):** No shared gate class now; revisit when a third feature presses an element with a measured end signal.
- [x] **Q-2.** Where does the rule live? **Recommendation:** a bullet in the Principles of
  [CONTRIBUTING.md](../../CONTRIBUTING.md) ("Press only what Vivaldi has settled") with the procedure of
  FR-1 to FR-5 in three or four lines, and one line in the design part of
  [the template](../_template/spec.md) asking for the result of the measurement. Alternatives: a section
  in [specs/README.md](../README.md), which holds the format of the specs; or only a line in the template.
  **Answered (Tore, 2026-12-17):** A Principles bullet in CONTRIBUTING.md and one line in `specs/_template/design.md`.
- [x] **Q-3.** Does a second scenario need a shared settle helper now? **Recommendation:** no. The Library
  scenario already builds on `waitForStable` (#633: quiet period 400 ms, frame readings in the error); only its
  signature reader (`settleSignature`) and the thin `waitSettled` are private to it (YAGNI). When a second
  scenario needs a signature reader, it moves into `tests/live/scenarios/` next to `waitForStable`; that move is
  decided in that scenario's spec.
  **Answered (Tore, 2026-12-17):** No shared settle helper now; it moves next to `waitForStable` when a second scenario needs it.
- [x] **Q-4.** Does `PanelBar.show` get a gate? **Recommendation:** not now. The failing timeline of
  [#629](https://github.com/valsar6/VivArcDi/issues/629) was not captured, the cause is inferred, and the
  failure was seen only in scenario presses after a second choice, not in the payload's own use. If a
  failing run is captured (the probe of FR-2, taken in a full Windows run), a spec amendment decides
  between a stable-state wait and no change.
  **Answered (Tore, 2026-12-17):** `PanelBar.show` gets no gate until a failing timeline is captured.
- [x] **Q-5.** Should a check enforce the rule (for example a test that `design.md` of a spec mentioning
  a press has a measurement section)? **Recommendation:** no; it would be brittle, and the review of the
  design is the gate. Revisit if the rule is missed twice.
  **Answered (Tore, 2026-12-17):** No check enforces the rule; the review of the design is the gate.
- [x] **Q-6.** The stable time of a scenario (FR-5): fixed at 400 ms as in 097, or chosen per
  scenario? **Recommendation:** per scenario, stated in its spec, with 400 ms as the starting point; the
  list in 097 settled by about 126 ms, so 400 ms is a margin, not a measurement of a need.
  **Answered (Tore, 2026-12-17):** Stable time per scenario, stated in its spec, starting at 400 ms.

## References

- [080 Address popups escape the sidebar](../080-address-popups-escape-sidebar/spec.md), amendment of 2026-12-16
- [097 Single-column sidebar](../097-single-column-sidebar/spec.md), AC-11
- [046 Live verification](../046-live-verification/spec.md), `--probe`
- Issues [#622](https://github.com/valsar6/VivArcDi/issues/622) and [#629](https://github.com/valsar6/VivArcDi/issues/629); pull requests [#626](https://github.com/valsar6/VivArcDi/pull/626) and [#631](https://github.com/valsar6/VivArcDi/pull/631)
- `src/modules/addressactions/popups/AppearGate.ts`, `src/shared/panels/PanelBar.ts`, `tests/live/scenarios/waits.ts`
