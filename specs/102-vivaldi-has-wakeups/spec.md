# 102 VivArcDi stops waking Vivaldi's own :has() rules

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – (Tore chose the proposed answers to Q-1 to Q-4 on 2026-12-10, in chat; approval follows the probe, as Q-2 and Q-3 say) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

After [101](../101-fewer-style-recalcs/spec.md), the invalidation benchmark (vertical tab bar, 30
cycles, Vivaldi 8.3.4191.55 on macOS, 2026-12-10) still finds 1,315 style recalculations caused by
`:has()` rules on four large elements of Vivaldi: `#tabs-container` (357), `#tabs-tabbar-container`
(268), `.mainbar` and its address bar (480) and `#webpage-stack` (210). Vivaldi without VivArcDi has
none. The rules are Vivaldi's own, in `common.css`; no rule of VivArcDi has them. VivArcDi wakes them
by changing something inside those elements. This spec finds those changes and removes the ones that
the user does not see, without changing how VivArcDi looks or behaves.

## User stories

- **US-1.** As a user, I want VivArcDi to add as little work as possible to Vivaldi while I open,
  close, switch and point at tabs and resize the window, so that the browser stays as light as
  without it.
- **US-2.** As a user, I want the sidebar, the address bar and the pages to look and react exactly as
  today.

## Expected behavior

Nothing visible changes. VivArcDi changes elements inside the tab column, the tab bar, the address
bar and the page stack only when what it shows there changes. Vivaldi then has fewer reasons to check
its own `:has()` rules on those elements again.

## Requirements

### Functional

- **FR-1.** VivArcDi SHALL NOT write an attribute, a class, an inline style or a child inside
  `#tabs-container`, `#tabs-tabbar-container`, `.mainbar` or `#webpage-stack` when the value it
  writes is already there.
- **FR-2.** While the pointer moves over the tabs and nothing else changes, VivArcDi SHALL change
  nothing inside `.mainbar` or `#webpage-stack`.
- **FR-3.** Every change of this spec SHALL keep its visible result.

### Non-functional

- **NFR-1.** In the invalidation benchmark, the recalculations caused by `:has()` on the four elements
  SHALL drop by at least 50% against 0.91.2 (1,315 on 2026-12-10).
- **NFR-2.** The live scenarios of the specs that own the changed code SHALL still pass.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the pointer moves over the tabs and nothing else changes THE payload SHALL change nothing inside the address bar or the page stack | live: `pointing at the tabs leaves the address bar and the page stack untouched` |
| AC-2 | WHEN the state VivArcDi shows does not change THE payload SHALL write nothing inside the tab column or the tab bar | live: `an unchanged sidebar gets no writes` |
| AC-3 | WHILE the invalidation benchmark runs 30 cycles THE recalculations caused by `:has()` on the four elements SHALL be at least 50% fewer than with 0.91.2 | manual |
| AC-4 | WHEN tabs are opened, closed, activated and pointed at THE sidebar, the address bar and the pages SHALL look as with 0.91.2 | manual |

## Out of scope

- The hover fades that [101](../101-fewer-style-recalcs/spec.md) AC-6 keeps.
- Vivaldi's CSS itself: VivArcDi cannot change `common.css`.
- The `:has()` rules of `site-controls.css`, whose subject is one small element.
- The installer and `npm run live` on macOS 27.

## Open questions

- [x] Q-1. Which changes of VivArcDi wake each of the four rules? Decided: a read-only probe on the
  benchmark's lab records, during the 30 cycles, every mutation inside the four elements with the
  stack of the script that made it, and the design starts from that list, file and line.
- [x] Q-2. Is 50% the right threshold? Decided: yes for the draft; it is set again after the probe,
  as 101 learned (101 Q-4), before the design is approved.
- [x] Q-3. Do AC-1 and AC-2 hold as worded, or does the probe show that some writes are needed (for
  example `--PositionY` of the clear row)? Decided: the probe decides; a needed write gets named as an
  exception in the criterion before approval.
- [x] Q-4. Should each removed write also get an `auto` test? Decided: yes; the design adds one
  `auto` criterion per class it changes, with the name of its test.

## References

- [101 Fewer style recalculations in the sidebar](../101-fewer-style-recalcs/spec.md), Q-4.
- Invalidation traces of 2026-12-09 and 2026-12-10 (private benchmark, not in the repo).
