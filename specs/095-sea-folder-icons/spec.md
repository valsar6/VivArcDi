# 095 Sea folder icons

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-06 (in chat) |
| Depends on | [094 Nested folders and folder icons](../094-nested-folders/spec.md) (the picker, `LinkLabels` and the sync of the icons) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The icon picker of the folders ([094](../094-nested-folders/spec.md)) offers the line symbols of
`IconSymbols`. This spec adds a set of sea-themed symbols (an anchor, a wave, a shell and so on), drawn
for VivArcDi, in the same format as the others: one path, one color, the same 24 by 24 box. It adds
symbols only; where the icon is stored and synced is 094. Arc has no such set: this is a VivArcDi
choice.

## User stories

- **US-1.** As a user, I want sea symbols for my folders, so that a folder about boats, travel or the
  sea has a symbol that fits.
- **US-2.** As a user of two computers, I want a sea symbol chosen on one to show on the other, so that
  the set behaves like the base symbols.
- **US-3.** As a user of an older VivArcDi, I want a symbol I do not have yet to leave my folder with the
  default icon, not broken.

## Expected behavior

The picker lists the symbols of 094 (35 with the 11 it adds) and then the 26 sea symbols under a small
heading `Sea` (Tore, 2026-12-06): 61 symbols in all. The heading is `Sea` for everyone; localization is out
of scope. The grid has eight columns, as the emoji grid and as Arc's, when they fit the popover (FR-9),
and scrolls inside it.
A sea symbol is chosen, drawn, reset and synced exactly as a base symbol: the same label, the same sync
key, the same default icon when the symbol is not known (094 FR-10, FR-14, FR-15). Nothing else changes in
the menu.

The set, chosen by Tore (Q-1), has 26 symbols, each a different thing: `anchor`, `wave`, `shell`, `fish`,
`sailboat`, `lighthouse`, `helm` (a ship's wheel), `starfish`, `jellyfish`, `trident`, `whale`, `dolphin`,
`octopus`, `crab`, `seahorse`, `swordfish`, `shark`, `turtle`, `coral`, `pearl`, `lifebuoy`, `compass`,
`submarine`, `seagull`, `treasure-map` and `pirate`. `pirate` is a pirate's tricorn hat; it is not a
second skull: `skull` of 094 is a bare skull and `pirate` shows no skull face, so the two read apart at
the size of a folder icon (AC-6 judges it). None of the ids exists in `IconSymbols` (its 24 ids) or
among the 11 of 094. Each is drawn anew for VivArcDi, in the line style of the existing symbols.

## Requirements

### Functional

- **FR-1.** `IconSymbols` lists the 26 sea symbols above (never fewer than 24), each with a unique `id`, a `label` for the picker
  and one `path` in the 24 by 24 box, the form of the existing symbols, and a way to tell the sea symbols
  from the base ones (a group), so that the picker can put them under a heading. Ids are kebab-case.
- **FR-2.** The ids do not repeat among the sea symbols, the base symbols and the symbols added by 094
  FR-17; an id once released is never reused for another drawing.
- **FR-3.** The sea symbols show after the base ones, under a heading `Sea`, in the folder picker and in
  the link picker of [027](../027-rename-pinned-tabs/spec.md): one set for both (Tore, 2026-12-06). The
  heading is a title in the grid, not a tab.
- **FR-4.** A sea symbol is stored, synced and reset as any other: no new storage, no new key, no new
  format.
- **FR-5.** A VivArcDi that does not know a sea symbol draws the default icon for it and keeps the value
  (094 FR-15).
- **FR-6.** Each symbol is one monochromatic path that takes the color of the text, as the others do.
- **FR-7.** The heading text is `Sea` for every language; the localization of UI texts, `Mare` included,
  is out of scope.
- **FR-8.** With 61 symbols in the picker, every symbol stays reachable by scrolling the grid, and the
  grid stays inside the popover.
- **FR-9.** The icons grid has eight columns of the existing 32 px cell when eight fit the popover, as the
  emoji grid has; if they do not fit without shrinking the cells, it keeps six columns and scrolls. The
  column count is `$picker-icon-columns`, so it also applies to the link picker of 027. The fit is
  worked out below.

**The fit of eight columns.** Measured from the code: the popover is 320 px wide (`$picker-width`), with
8 px of padding and `box-sizing: border-box` (`$picker-padding`, `icon-picker.scss` lines 3-12), so 304
px inside; a cell is 32 px (`$picker-cell-size`); the grids set a gap of 4 px (`$picker-section-gap`).
The emoji grid already lays eight of these cells in the same popover (`$picker-emoji-columns: 8`, and the
live scenario `the icon picker keeps its grid inside the popover` checks eight to a row). Inferred, not
measured on the icons grid: eight cells take 8 x 32 + 7 x 4 = 284 px, 20 px less than the 304 available,
so eight columns fit without reducing a cell. A classic scrollbar of about 15 px would leave 5 px, still
enough; macOS overlay scrollbars take none. If the lab shows the symbols wrapping to seven, the fallback
(six columns and scroll) applies. Height, inferred: 35 base symbols are 5 rows (5 x 32 + 4 x 4 = 176 px)
and 26 sea symbols 4 rows (140 px) under the heading, about 340 px against roughly 310 px free in the
360 px popover, so the grid scrolls.

### Non-functional

- **NFR-1.** No emoji and no image file; the symbols add no dependency and no network call.
- **NFR-2.** Each symbol is drawn by the project, not copied from an icon library or from Arc.
- **NFR-3.** Adding the set does not slow the picker noticeably: it draws 26 more buttons.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE `IconSymbols` set SHALL list the 26 sea symbols of the list, each with a kebab-case id, a label and exactly one path. | auto: `registers the sea symbols with an id, a label and one path each` |
| AC-2 | THE ids of `IconSymbols` SHALL be unique across the base, 094 and sea symbols (at least 61 ids). | auto: `keeps every symbol id unique across the sets` |
| AC-3 | WHEN the folder or the link picker opens, THE module SHALL show the sea symbols after the base symbols, under the heading `Sea`. | auto: `shows the sea symbols under a Sea heading after the base symbols` |
| AC-4 | WHEN a sea symbol is chosen for a folder, THE row SHALL draw it and the sync SHALL carry it by `uuid` as any symbol. | auto: `stores and syncs a sea symbol like any other` |
| AC-5 | IF a folder holds a sea symbol the version does not know, THEN THE row SHALL show the default folder icon and keep the value. | auto: `shows the default folder icon for a sea symbol that is not known` |
| AC-6 | THE sea symbols SHALL look like one family with the base symbols and be readable at the size of a folder icon, on macOS and Debian, on a light and a dark theme. | manual |
| AC-7 | WHEN the picker holds 61 symbols, THE grid SHALL stay inside the popover, sit eight to a row (or six under the fallback of FR-9) and reach the last symbol by scrolling. | live: `the icon picker keeps its grid inside the popover` |
| AC-8 | THE icons grid SHALL declare the columns of FR-9 and the emoji grid eight. | auto: `the emoji grid and the icons grid have eight columns` |

## Out of scope

- Other themes (animals, weather, tools); each would be its own spec.
- Colored or two-tone symbols, and emoji.
- Choosing a symbol for a live folder, or for a link by a new route.
- The localization of UI texts, `Mare` included: Tore's separate plan `.claude/plans/2026-12-06-ui-localization.md` (not tracked in the repository).
- Drawings: this spec carries none; they are made in the implementation and judged by AC-6.

## Open questions

- [x] **Q-1. Which sea symbols?** Answered (Tore, 2026-12-06): the list of 24 is good, and a `treasure-map`
  needs a `pirate` beside it: 26 symbols, `pirate` distinct from `skull` (Expected behavior). Ids checked
  against the 24 of `IconSymbols` and the 11 of 094: no collision.
- [x] **Q-2. Is the Italian heading `Mare` in scope?** Answered (Tore, 2026-12-06): out of scope. The UI
  is English only today (labels are strings in the code, `IconPicker.ts` `TAB_LABELS`; only dates follow
  the locale); the heading is `Sea` for everyone (FR-7).
- [x] **Q-2a. How does the picker show them?** Answered (Tore, 2026-12-06): after the base symbols,
  under a small heading `Sea` (FR-3).
- [x] **Q-3. Also in the link picker?** Answered (Tore, 2026-12-06): yes, one set for both pickers
  (094 Q-10).
- [x] **Q-4. Layout of the picker with 61 symbols.** Answered (Tore, 2026-12-06): eight columns as Arc
  if they fit the current popover, else six with scroll (FR-9, with the calculation).

## Risks

- `tests/shared/icons/IconSymbols.test.ts`, `has the 24 symbols of the design with unique ids and a path
  each`, compares the exact list of ids; it is rewritten by 094 and again here.
- `tests/styles/IconPicker.test.ts`, `the emoji grid has eight columns and the icons grid six`, asserts
  `$picker-icon-columns: 6;` in `_tokens.scss`; the column change breaks it, and it becomes AC-8.
- Live scenario `the icon picker keeps its grid inside the popover`
  (`tests/live/scenarios/the-icon-picker-keeps-its-grid-inside-the-popover.live.ts`): `checkIcons`
  expects exactly 24 cells and six to a row (lines 86-91); it breaks already with the 35 symbols of 094
  and needs eight to a row and the new count (AC-7). It was written for 027, so the change reaches the
  link picker too.
- `tests/shared/icons/IconPicker.test.ts` uses its own fake symbols: not at risk, but it needs a test for
  the heading (AC-3).

## References

- [094 Nested folders and folder icons](../094-nested-folders/spec.md): the picker, `LinkLabels`, the
  sync by `uuid`, FR-10, FR-14, FR-15, FR-17 and Q-10.
- [027 Rename and re-icon pinned tabs](../027-rename-pinned-tabs/spec.md): the link picker that shares
  the symbols; its FR-6 is amended by 094 (see its "Changes asked").
- [037 Versioned storage](../037-versioned-storage/spec.md).
- Code read: `src/shared/icons/IconSymbols.ts`, `src/shared/icons/IconPicker.ts`,
  `src/styles/icon-picker.scss`, `src/styles/_tokens.scss` (lines 225-240),
  `tests/styles/IconPicker.test.ts`.
