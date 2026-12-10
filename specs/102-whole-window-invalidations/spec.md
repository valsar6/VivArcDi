# 102 Fewer whole-window style invalidations

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-10 (in chat, with the proposed answers to Q-1 to Q-3). Amended at the design: FR-1 and AC-1 name the descendant combinator, AC-6 added from Q-3, approved by Tore, 2026-12-10 (in chat) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

With 0.91.2, Vivaldi restyles 97,328 elements in the 30 cycles of the invalidation benchmark (vertical
tab bar, Vivaldi 8.3.4191.55 on macOS, 2026-12-10), against 53,132 without VivArcDi. A trace that
gives every restyled element to its cause, and a bisect that removes the `:has()` rules of one
stylesheet at a time, find the largest cause: the six `:has()` rules of `site-controls.css` have no
subject of their own (`[data-vivarcdi-site-controls] :has(> …)`), so Chrome invalidates the whole
window under `#browser` whenever a `:has()` state changes anywhere, even with the panel closed.
Without them the benchmark restyles 38% fewer elements. The next cause is the Favorites grid, which
writes its layout on the inline style of the whole tab strip at every update, sometimes twice. This
spec removes both without changing how the site controls panel and the Favorites grid look.

## User stories

- **US-1.** As a user, I want VivArcDi to add as little work as possible to Vivaldi while I open,
  close and switch tabs and resize the window, so that the browser stays as light as without it.
- **US-2.** As a user, I want the site controls panel and the Favorites grid to look and react as
  today.

## Expected behavior

Nothing visible changes. The site controls panel keeps its grid of page actions and extensions and
its More row. The Favorites grid keeps its columns. What changes is that the panel's layout follows
marks that the panel sets on its own elements, and the grid writes its layout only when it changes.

## Requirements

### Functional

- **FR-1.** The compiled styles SHALL NOT contain a `:has()` without a subject of its own, that is a
  `:has()` that starts a compound selector after a descendant combinator.
- **FR-2.** The states that the site controls rules test with `:has()` SHALL come from
  `data-vivarcdi-*` marks set by the site controls panel.
- **FR-3.** The Favorites grid SHALL write its layout properties only when their value changes, once
  per update.
- **FR-4.** Every change of this spec SHALL keep its visible result.

### Non-functional

- **NFR-1.** In the invalidation benchmark (vertical tab bar, 30 cycles), the elements restyled with
  VivArcDi SHALL drop by at least 30% against 0.91.2 (97,328 on 2026-12-10).
- **NFR-2.** The live scenarios of the specs that own the changed code SHALL still pass.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE compiled styles SHALL NOT contain a `:has()` that starts a compound selector after a descendant combinator | auto: `no style rule puts :has on any descendant` |
| AC-2 | WHEN the site controls panel shows page actions, extensions or the More row THE panel SHALL mark the element that holds them | auto: `the page actions row marks itself when it holds an action`, `the extension grid marks itself`, `the panel footer marks itself` |
| AC-3 | WHEN the Favorites grid updates with the same layout THE grid SHALL write nothing | auto: `the grid writes its layout only when it changes` |
| AC-4 | WHEN the site controls panel opens THE page actions, the extensions and the More row SHALL look as with 0.91.2 | manual |
| AC-5 | WHILE the invalidation benchmark runs 30 cycles THE elements restyled with VivArcDi SHALL be at least 30% fewer than with 0.91.2 | manual |
| AC-6 | WHEN the tab bar anchor is already marked THE anchor SHALL not write the mark again | auto: `the tab bar anchor writes its mark only when it is missing` |

## Out of scope

- Vivaldi's own `:has()` rules: they run without VivArcDi too.
- The hover fades that [101](../101-fewer-style-recalcs/spec.md) AC-6 keeps.
- The rows that VivArcDi inserts or moves, such as the clear row: they follow a change the user sees.

## Open questions

- [x] Q-1. Is 30% the right threshold? Decided: yes; removing the site controls rules alone gave
  38% in 10 cycles, and a margin covers the noise of one run.
- [x] Q-2. Should the grid write its layout on its own element instead of the tab strip, so that a
  change restyles only the tiles? Decided: the design measures both and keeps the strip if the
  difference is under 1,000 elements.
- [x] Q-3. Do the redundant writes of `TabBarAnchor` (187 per run) belong here? Decided: yes, as one
  more `auto` criterion in the design, because the fix is one comparison.

## References

- [101 Fewer style recalculations in the sidebar](../101-fewer-style-recalcs/spec.md), Q-4.
- Attribution trace and bisect of 2026-12-10 (private benchmark, not in the repo).
