# 032 Compact tab bar

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-11 |
| Amended by | [077 Archive button as an icon](../077-archive-icon/spec.md) (2026-11-28): FR-4, FR-8 and AC-12 no longer hold: the archive footer is a square icon button at any width, with no label and no footer rule in the compact stylesheet (077 FR-1, AC-6). AC-9 and AC-11 (archive part) stay true in meaning only: the icon shows, a click opens the archive, but it is left aligned and has no label. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Vivaldi's setting "Expand Tab Bar on hover" (Settings > Tabs > Tab Bar, Italian "Espandi la Barra delle
schede al passaggio del mouse") keeps the vertical tab bar at its minimum width and widens it while the
pointer is over it. At that width the rows that VivArcDi adds are cut: the space header shows nothing,
"New Tab" and "Archive" are clipped to a few letters. This spec gives three of them a compact form that
fits the narrow bar, so the bar stays readable like a column of icons.

## User stories

- **US-1.** As a user who keeps the tab bar narrow, I want to see which space I am in and to collapse
  or expand it with one click, without widening the bar.
- **US-2.** As that user, I want to open a new tab and the archive from the narrow bar, through icons
  that are not cut.

## Expected behavior

Seen in Tore's recording `registrazione-2026-11-11-13.59.16.mov` (Vivaldi 8.2 on macOS, VivArcDi 0.40.2):
with the setting on, the narrow bar shows the folder icons, the favicons of the tabs and a "+", but the
space header row is empty and the footer reads "Arch". When the pointer is over the bar it widens and
every row looks as usual; when the pointer leaves it shrinks again.

While the tab bar is at its minimum width:

1. **Space header.** The row becomes a single centered button: the current space icon (emoji or letter,
   as in [011](../011-space-header/spec.md)) with a small chevron beside it. The chevron points up while
   the space is expanded and down while it is collapsed. A click collapses or expands the space, as a
   click on the full header does. The name and the "New folder" `+` are hidden; the tooltip still shows
   the space name.
2. **New Tab.** The row shows only a centered `+`, with the same tooltip "New Tab" and the same action.
3. **Archive.** The footer shows a centered archive icon instead of the word "Archive": an open box with
   two sheets of paper sticking out, drawn in line style like Tore's example image. The tooltip stays
   "Archive (Cmd/Ctrl+Shift+A)" and a click opens the archive as today.

Revised by [077](../077-archive-icon/spec.md): the archive footer is now an icon button without a label at
every width, so it is no longer one of the compact rows.

When the bar widens on hover, the three rows go back to their full form at once, and they shrink again
when it narrows. With the setting off, nothing changes.

What a probe on Tore's Vivaldi 8.2 macOS saw (2026-11-11): the setting is the preference
`vivaldi.tabs.bar.expand_on_hover`; the narrow bar is 42 px wide; Vivaldi marks the container
`#tabs-tabbar-container` with the class `narrow` while it is narrow and removes it as soon as the bar
grows past about 100 px on hover, and puts it back when the bar shrinks (`tabs-hover-expand`,
`tabs-hover-expanded` and `tabs-hover-collapsed` mark the hover feature and its phase). The compact
forms therefore follow Vivaldi's own `narrow` class, with CSS only: no observer, no measurement, and a
container rebuilt by a layout change carries the class by itself.

The icon is drawn by VivArcDi as a line glyph in the same style as its other icons; the example image
is a reference for the shape only and is not copied.

## Requirements

### Functional

- **FR-1.** The compact state is the state in which Vivaldi marks the tab bar container `narrow`,
  whatever setting or drag caused it; the stylesheet switches the three rows on that class only.
- **FR-2.** In the compact state the space header shows the space icon and a chevron, centered; up when
  the space is expanded, down when it is collapsed; the name and the `+` are hidden.
- **FR-3.** In the compact state the New Tab row shows only the `+` glyph, centered.
- **FR-4.** In the compact state the archive footer shows the archive glyph, centered, instead of its label.
- **FR-5.** Tooltips, accessible names (`aria-label`, `aria-expanded`) and click actions are the same in
  both states.
- **FR-6.** The compact state follows the bar live, also after a sidebar layout change, which makes
  Vivaldi build a new tab bar container (see [003](../003-pinned-tabs-and-folders/spec.md) AC-20 and
  AC-21).
- **FR-7.** The chevron and archive glyphs and the selector of the narrow bar live in `_tokens.scss`.
- **FR-8.** At any width the archive footer shows the archive glyph; in the full form it sits to the
  left of the label.

### Non-functional

- **NFR-1.** No script work for the compact state: no polling, no observer.
- **NFR-2.** Same behavior on macOS and Debian.
- **NFR-3.** With the setting off or the tab bar at a normal width, the tab bar looks as today, except for the archive icon of FR-8.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE compact rules of the stylesheet SHALL apply only under the narrow tab bar selector. | auto: `compact rules apply only to the narrow tab bar` |
| AC-2 | WHILE the tab bar is not narrow, THE stylesheet SHALL leave the three rows as they are. | auto: `wide tab bar keeps the full rows` |
| AC-3 | WHEN Tore changes the sidebar layout and back, THE compact rows SHALL still follow the narrow bar. | live: `the compact rows follow the narrow bar after the tab bar moves to the top and back` |
| AC-4 | WHILE the space is expanded, THE compact header SHALL show the up chevron, and the down chevron while it is collapsed. | auto: `compact header chevron follows the collapsed state` |
| AC-5 | THE stylesheet SHALL define the chevron and archive glyphs and the narrow selector as tokens. | auto: `compact tab bar uses tokens` |
| AC-6 | WHEN Tore turns on "Expand Tab Bar on hover", THE space header SHALL show the space icon with a chevron, centered. | live: `the narrow bar shows the space icon and a chevron centered on the space header` |
| AC-7 | WHEN Tore clicks the compact space header, THE space SHALL collapse or expand and the chevron SHALL turn. | live: `a click on the compact space header collapses and expands the space and turns the chevron` |
| AC-8 | WHILE the bar is narrow, THE New Tab row SHALL show only `+`, and a click SHALL open a new tab. | live: `the narrow bar shows only the plus on the new tab row and a click opens a new tab` |
| AC-9 | WHILE the bar is narrow, THE archive footer SHALL show the archive icon, and a click SHALL open the archive. | live: `the narrow bar shows the archive icon and a click opens the archive` |
| AC-10 | WHEN the pointer is over the narrow bar and it widens, THE three rows SHALL show their full form. | live: `the bar widened by the pointer shows the three rows in their full form` |
| AC-11 | WHEN Tore turns the setting off, THE space header and New Tab rows SHALL look as before and the archive footer SHALL show the icon beside "Archive". | live: `with the setting off the space header and new tab rows are full and the archive footer shows its icon` |
| AC-12 | THE archive footer SHALL draw the archive glyph before its label at any width. | auto: `archive footer shows the archive icon beside its label` |

## Out of scope

- Compact forms of other rows (folders, tabs, Favorites tiles, Clear): Vivaldi and the current styles
  already reduce them to icons.
- Changing Vivaldi's minimum width or the hover delay.
- The bottom bar with one icon per space of Arc ([028](../028-arc-sidebar-look/spec.md) section 9).

## Open questions

- [x] Chevron direction: up while the space is expanded, down while it is collapsed (Tore, 2026-11-11).
- [x] How to detect the compact state: Vivaldi's own `narrow` class on `#tabs-tabbar-container`, CSS
      only (probe, Tore, 2026-11-11).
- [x] While the bar is narrow the space header has no "New folder" `+`: folders are created from the
      widened bar (Tore, 2026-11-11).

## References

- Tore's request in the project thread, 2026-11-11, with the setting screenshot, the recording and the
  example archive icon.
- Specs [004](../004-today-tabs-and-keyboard/spec.md) (archive), [011](../011-space-header/spec.md),
  [021](../021-auto-hide-tab-bar/spec.md), [028](../028-arc-sidebar-look/spec.md).
- Incident record `docs/incidents/2026-11-11-sidebar-sections-lost.md`.
