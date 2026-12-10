# 101 Fewer style recalculations in the sidebar

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-10 (in chat, with the proposed answers to Q-1 to Q-3). Amended after T8 and approved by Tore, 2026-12-10 (in chat): NFR-1 and AC-7 follow the measured gain, see Q-4 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

With VivArcDi, Vivaldi restyles twice as many elements while tabs are opened, hovered and closed
and the window is resized: 108,583 against 53,186 in 30 cycles, vertical tab bar, Vivaldi
8.3.4191.55 on macOS (invalidation tracking of 2026-12-09). Style recalculation is the largest cost
of VivArcDi on the main thread: +347 ms (+48%) in 30 cycles against Vivaldi without it. The trace
names two causes: transitions of VivArcDi that run on every frame while the sidebar changes, and
`:has()` rules whose subject is a large container (the window, the tab bar or the column), so
that a change of one tab makes the browser restyle the whole container. This spec removes both
without changing how the sidebar looks.

## User stories

- **US-1.** As a user, I want VivArcDi to add as little work as possible to Vivaldi while I open,
  close and switch tabs and resize the window, so that the browser stays as light as without it.
- **US-2.** As a user, I want the sidebar to look and react exactly as today.

## Expected behavior

Nothing visible changes. The pill of the active tab, the hover of rows and tiles, the Favorites
grid, the clear row of Today, the compact tab bar and the single-column sidebar look as before.
Hover and focus feedback still fades in and out. Resizing the window, opening, closing and
activating a tab no longer start transitions in the sidebar, and the states that today come from
`:has()` on a large container come from marks that the modules set on the elements concerned.

## Requirements

### Functional

- **FR-1.** The compiled styles SHALL NOT contain a `:has()` whose subject is the window
  (`#browser`, `body`), the tab bar (`#tabs-tabbar-container`) or the tab column (`#tabs-container`
  and its frame). The states they test SHALL come from `data-vivarcdi-*` marks.
- **FR-2.** Transitions SHALL run only for hover and focus feedback. A change of size, position,
  layout or of the active tab SHALL apply at once.
- **FR-3.** Every rule changed by this spec SHALL keep its visual result.

### Non-functional

- **NFR-1.** In the invalidation benchmark (vertical tab bar, 30 cycles), the elements restyled
  with VivArcDi SHALL drop by at least 8% and the style recalculations by at least 10% against
  2026-12-09 (108,583 elements, 2,517 recalculations).
- **NFR-2.** The live scenarios of the specs that own the changed rules SHALL still pass.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE compiled styles SHALL NOT contain a `:has()` whose subject is the window, the tab bar or the tab column | auto: `no style rule puts :has on the window, the tab bar or the column` |
| AC-2 | WHEN the window is resized THE sidebar SHALL run no transition of VivArcDi | live: `no sidebar transition runs during a window resize` |
| AC-3 | WHEN a tab is opened, closed or activated THE sidebar SHALL run no transition other than hover and focus feedback | live: `no sidebar transition runs when tabs change` |
| AC-4 | WHEN the tab bar becomes narrow THE space header SHALL show only its icon, as today | manual |
| AC-5 | WHEN a tab becomes active THE pill and the active tile SHALL look as today | manual |
| AC-6 | WHILE the pointer moves over rows and tiles THE hover feedback SHALL fade as today | manual |
| AC-7 | WHILE the invalidation benchmark runs 30 cycles THE elements restyled with VivArcDi SHALL be at least 8% fewer and the style recalculations at least 10% fewer than on 2026-12-09 | manual |

## Out of scope

- Selector matching cost: under 1% of style time in the selector statistics.
- Rules of panels closed during the benchmark, such as the site controls panel.
- Moving the strip overflow variable off the column ([100](../100-strip-overflow-cost/spec.md),
  superseded).

## Open questions

- [x] Q-1. Which transitions stay? Decided: background and opacity on hover and focus of rows,
  tiles and buttons only; the design lists each one with its file and line.
- [x] Q-2. Is 30% fewer restyled elements the right threshold? Decided: yes; the two causes
  account for about 3,300 restyles out of 4,000 more than without VivArcDi.
- [x] Q-4. The benchmark of T8 measured 97,539 restyled elements (-10%) and 1,996 recalculations
  (-21%) against 2026-12-09, and -9% and -14% against a run of 0.91.1 in the same session: short of
  30%. The rest of the gap is not attributed yet: the private benchmark kept only the first 25
  causes of each trace, and a later probe found that the `:has()` restyles on `#tabs-container`,
  `#tabs-tabbar-container`, `.mainbar` and `#webpage-stack` happen without VivArcDi too (426 without
  it, 464 with it, in 10 cycles). The hover fades that AC-6 keeps are part of the rest. Decided: NFR-1
  and AC-7 follow the measured gain, with a margin for the noise of one run (1.4% between two runs of
  0.91.1); attributing the rest of the gap is a separate spec.
- [x] Q-3. `npm run live` does not start on macOS 27 because the deployed payload breaks the
  signature. Decided: the live checks run on Debian, or on the benchmark's re-signed lab, until
  the lab is fixed by its own spec.

## References

- Invalidation and selector traces of 2026-12-09 (private benchmark, not in the repo).
- [028 Arc sidebar look](../028-arc-sidebar-look/spec.md), [053 Single scroll](../053-single-scroll/spec.md),
  [097 Single-column sidebar](../097-single-column-sidebar/spec.md).
