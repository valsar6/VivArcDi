# 103 Horizontal tab bars keep their tabs

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-10 (in chat) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

With VivArcDi installed and the tab bar at the top or at the bottom of the window, the tab strip is empty:
the host that VivArcDi puts before the strip (`[data-vivarcdi-anchor]`) is as wide as the window and does not
shrink, and it pushes Vivaldi's `.resize > .tab-strip` out of the bar. Tore decided on 2026-12-10 that a
horizontal tab bar, top or bottom (Vivaldi's default is the top), must keep its tabs with VivArcDi installed,
and that this blocks the public beta ([098](../098-public-beta/spec.md)). This spec makes the tabs of a
horizontal bar visible and usable again and keeps the vertical-only parts of VivArcDi out of that bar.

## What was measured

Mac lab, Vivaldi 8.3.4191.55, payload 0.91.1, tab bar at the top and at the bottom:

- `#tabs-container .tab-strip` is 0 px wide, has no children and there is no `.tab-header`.
- The `[data-vivarcdi-anchor]` host before the strip has a computed width of 1440 px (the viewport) and
  `flex: 0 0 auto`. It comes from `src/styles/base.scss` lines 7-14 (`flex: none; width: 100%;
  contain: inline-size`), written for a column, and in a row it takes the whole bar.
- Disabling `base.css` restores the strip. Removing only `data-vivarcdi-active` from `#browser` restores it too.
- The CI live check `site window at the bottom bar stays on a click inside and closes in each way`
  ([081](../081-popup-window/spec.md) AC-49) fails the same way on stable 8.3.4191.55 and snapshot 8.4.4254.33
  (issues [#501](https://github.com/valsar6/VivArcDi/issues/501) and
  [#502](https://github.com/valsar6/VivArcDi/issues/502)).
- The rule comes from commit 44a89c64 (2026-10-27). Whether earlier versions showed the defect is not known.
- The installer does not move the tab bar: the position is the user's.

## User stories

- **US-1.** As a user whose tab bar is at the top or at the bottom, I want to see and use my tabs with
  VivArcDi installed, so that installing it does not break my browser.
- **US-2.** As a user, I want VivArcDi to leave my horizontal bar as Vivaldi draws it, apart from the parts
  that make sense in a row, so that nothing in it is squeezed, cut or out of place.
- **US-3.** As a user who moves the bar between a side and the top or the bottom, I want the tabs to be
  there after the move without a restart.

## Expected behavior

| | Today (0.91.x) | After |
|---|---|---|
| Tab strip at the top or bottom | 0 px wide, no tab shown | As wide as Vivaldi makes it, every tab shown |
| `[data-vivarcdi-anchor]` host in a horizontal bar | 1440 px wide, takes the bar | Not shown, or sized by the bar (Q-2) |
| Favorites grid, space header, folders in a horizontal bar | Drawn in the host, take the bar | Not drawn there (Q-1) |
| Moving the bar from a side to the top | Tabs vanish | Tabs stay; the sidebar sections go away |
| Moving the bar from the top to a side | Tabs shown by Vivaldi | The sections return in the sidebar |
| Vertical bar, left or right | Unchanged | Unchanged |

The sections that VivArcDi draws in the host (the Favorites grid, the space header, the folders, the
"+" row, the private window banner) are made for a column. In a row VivArcDi stops drawing them and Vivaldi's
bar shows alone. The address field in the tab bar, the "+" menu of Vivaldi's `NewTab` and the popup windows
([081](../081-popup-window/spec.md), [082](../082-address-edit-popup/spec.md),
[096](../096-site-controls-panel/spec.md)) keep working as the specs that own them say.

## Requirements

### Functional

- **FR-1.** WHILE the tab bar is at the top or at the bottom, Vivaldi's tab strip SHALL show every tab,
  with a width given by Vivaldi's own layout.
- **FR-2.** WHILE the tab bar is at the top or at the bottom, the host before the tab strip SHALL NOT take
  any space from the strip.
- **FR-3.** WHILE the tab bar is at the top or at the bottom, VivArcDi SHALL NOT draw its vertical-only
  sections (Favorites grid, space header, folders, "+" row) in the bar.
- **FR-4.** WHEN the tab bar moves between a side and the top or the bottom, the tab strip SHALL show its
  tabs and VivArcDi's sections SHALL follow the new position, with no restart.
- **FR-5.** The rule that decides the position of the bar SHALL read what Vivaldi sets (the
  `vivaldi.tabs.bar.position` preference or the attribute that Vivaldi's window carries for it), not the
  size of the window.
- **FR-6.** In a vertical bar, left or right, every rule of `base.scss` SHALL apply as before.
- **FR-7.** The site window, the address edit popup and the "+" menu SHALL still open and close as their
  specs say with the bar at the top and at the bottom.

### Non-functional

- **NFR-1.** The change SHALL add no rule that tests the whole window with `:has()`
  ([102](../102-whole-window-invalidations/spec.md) FR-1).
- **NFR-2.** Vivaldi SHALL never be blocked: if the position of the bar cannot be read, the sections stay out
  of the bar rather than draw over the tabs.
- **NFR-3.** The behavior SHALL be the same on macOS and Debian, on stable 8.3 and on the snapshot 8.4.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the tab bar is at the top, THE tab strip SHALL be wider than 0 px and hold a `.tab-header` for each tab of the window | live: `a top tab bar keeps its tabs` |
| AC-2 | WHILE the tab bar is at the bottom, THE tab strip SHALL be wider than 0 px and hold a `.tab-header` for each tab of the window | live: `a bottom tab bar keeps its tabs` |
| AC-3 | WHILE the tab bar is at the top or at the bottom, THE host before the tab strip SHALL have no box or SHALL be 0 px wide | auto: `the anchor takes no space in a horizontal bar` |
| AC-4 | WHILE the tab bar is at the top or at the bottom, THE Favorites grid, space header, folders and "+" row SHALL NOT be added to the host | auto: `the sidebar sections stay out of a horizontal bar` |
| AC-5 | WHEN the tab bar moves from a side to the top and back, THE tab strip SHALL keep its tabs and the sections SHALL return in the sidebar | live: `moving the tab bar between a side and the top keeps the tabs` |
| AC-6 | IF the position of the bar cannot be read, THEN THE sections SHALL stay out of the bar | auto: `an unreadable bar position keeps the sections out` |
| AC-7 | WHILE the tab bar is on a side, THE rules of `base.scss` for the host SHALL be as in 0.91.1 | auto: `the anchor keeps its column rules in a vertical bar` |
| AC-8 | WITH the tab bar at the bottom and the site window open, THE behavior of [081](../081-popup-window/spec.md) AC-49 SHALL hold again on stable and on snapshot | live: `site window at the bottom bar stays on a click inside and closes in each way` |
| AC-9 | WHEN Tore opens Vivaldi with the bar at the top (the default) and at the bottom, on macOS and on Debian, THE tabs SHALL be visible and usable and the bar SHALL look as Vivaldi's without VivArcDi apart from its address field and its "+" button | manual |

## Out of scope

- Arc-like sidebar sections in a horizontal bar (a compact Favorites row, folders in a row): a feature of its
  own, if wanted.
- Moving the tab bar for the user: the installer and the modules do not change `vivaldi.tabs.bar.position`.
- The single scroll ([053](../053-single-scroll/spec.md)): it applies to the vertical bar only.
- Why 44a89c64 was not caught by a live check at a horizontal bar: a matter of the live suite, not of this fix.

## Open questions

- [x] **Q-1.** Which VivArcDi elements appear in a horizontal bar? **Recommendation:** none of the sections
  of the host (Favorites grid, space header, folders, "+" row, private banner): they are built for a column,
  and showing them in a row needs a design of its own. The elements that are not in the host stay as the
  specs say: the address field in the tab bar (078, 082), the "+" menu on a visible `NewTab` (097 Q-10),
  and the popup windows (081, 096). Alternatives: (a) draw the sections in a row above the strip, which is a
  new feature; (b) leave the sections and only fix the width of the host, which shows the grid and the
  folders as a column in a bar one row high.
  Answered (Tore, 2026-12-10): as recommended.

- [x] **Q-2.** How is the host kept out of the way? **Recommendation:** do not create it, and remove it if it
  exists, while the bar is horizontal, because a box that holds nothing but dead sections serves no one.
  Alternative: keep the host and size it in the row (`display: none` or `flex: 0 1 auto; width: auto`),
  which is a one-rule fix but leaves the modules adding sections nobody sees.
  Answered (Tore, 2026-12-10): as recommended.

- [x] **Q-3.** Is it a regression? **Recommendation:** treat it as one, since the rule dates from
  2026-10-27, and still do not look for the first bad version: the fix is the same. Alternative: bisect the
  releases with the lab to name the first version for the changelog; it costs a few runs and changes nothing
  in the code.
  Answered (Tore, 2026-12-10): as recommended.

- [x] **Q-4.** Which check keeps it from coming back? **Recommendation:** the two live scenarios of AC-1 and
  AC-2 run in the CI watch on stable and snapshot, so a width of 0 px in a horizontal bar turns the watch red
  on the day it appears.
  Answered (Tore, 2026-12-10): as recommended.

- [x] **Q-5.** What of a window narrower than the bar needs (many tabs, compact bar)? **Recommendation:**
  nothing here: Vivaldi's own scroll and shrink rules apply, as without VivArcDi.
  Answered (Tore, 2026-12-10): as recommended.


## References

- [097 Single-column sidebar](../097-single-column-sidebar/spec.md), Q-6 and Q-10 (horizontal bars).
- [035 Core layout](../035-core-layout/spec.md), [053 Single scroll](../053-single-scroll/spec.md) (vertical bar only).
- [081 PopupWindow](../081-popup-window/spec.md), AC-18 and AC-49, amendment of issue #453.
- [098 Public beta](../098-public-beta/spec.md): this defect blocks it.
- Issues [#501](https://github.com/valsar6/VivArcDi/issues/501) and [#502](https://github.com/valsar6/VivArcDi/issues/502).
- `src/styles/base.scss` lines 7-14, `src/core/dom/TabBarAnchor.ts`, commit 44a89c64.
- Measures of Tore's lab, 2026-12-10, Vivaldi 8.3.4191.55, payload 0.91.1.
