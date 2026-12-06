# 095 Sea folder icons

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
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

The picker lists the symbols of 094 and then the sea symbols (Q-2 asks whether in a group of their own).
A sea symbol is chosen, drawn, reset and synced exactly as a base symbol: the same label, the same sync
key, the same default icon when the symbol is not known (094 FR-10, FR-14, FR-15). Nothing else changes in
the menu.

The set, proposed in Q-1: `anchor`, `wave`, `shell`, `fish`, `sailboat`, `lighthouse`, `helm` (a ship's
wheel), `starfish`, `jellyfish`, `trident`. Each is drawn anew for VivArcDi, in the line style of the
existing symbols.

## Requirements

### Functional

- **FR-1.** `IconSymbols` lists the sea symbols of Q-1, each with a unique `id`, a `label` for the picker
  and one `path` in the 24 by 24 box, the form of the existing symbols.
- **FR-2.** The ids do not repeat among the sea symbols, the base symbols and the symbols added by 094
  FR-17; an id once released is never reused for another drawing.
- **FR-3.** The sea symbols show in the folder picker after the base ones, in the arrangement Q-2
  decides, and in the link picker of [027](../027-rename-pinned-tabs/spec.md) (Q-3).
- **FR-4.** A sea symbol is stored, synced and reset as any other: no new storage, no new key, no new
  format.
- **FR-5.** A VivArcDi that does not know a sea symbol draws the default icon for it and keeps the value
  (094 FR-15).
- **FR-6.** Each symbol is one monochromatic path that takes the color of the text, as the others do.

### Non-functional

- **NFR-1.** No emoji and no image file; the symbols add no dependency and no network call.
- **NFR-2.** Each symbol is drawn by the project, not copied from an icon library or from Arc.
- **NFR-3.** Adding the set does not slow the picker noticeably: it draws a few more buttons.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE `IconSymbols` set SHALL list every sea symbol of Q-1, each with an id, a label and exactly one path. | auto: `registers the sea symbols with an id, a label and one path each` |
| AC-2 | THE ids of `IconSymbols` SHALL be unique across the base, 094 and sea symbols. | auto: `keeps every symbol id unique across the sets` |
| AC-3 | WHEN the folder picker opens, THE module SHALL show the sea symbols after the base symbols. | auto: `shows the sea symbols after the base symbols in the folder picker` |
| AC-4 | WHEN a sea symbol is chosen for a folder, THE row SHALL draw it and the sync SHALL carry it by `uuid` as any symbol. | auto: `stores and syncs a sea symbol like any other` |
| AC-5 | IF a folder holds a sea symbol the version does not know, THEN THE row SHALL show the default folder icon and keep the value. | auto: `shows the default folder icon for a sea symbol that is not known` |
| AC-6 | THE sea symbols SHALL look like one family with the base symbols and be readable at the size of a folder icon, on macOS and Debian, on a light and a dark theme. | manual |

## Out of scope

- Other themes (animals, weather, tools); each would be its own spec.
- Colored or two-tone symbols, and emoji.
- Choosing a symbol for a live folder, or for a link by a new route.
- Drawings: this spec carries none; they are made in the implementation and judged by AC-6.

## Open questions

- [ ] **Q-1. Which sea symbols?** Proposal, ten: `anchor`, `wave`, `shell`, `fish`, `sailboat`,
  `lighthouse`, `helm`, `starfish`, `jellyfish`, `trident`. Alternatives: drop `trident`, add `whale` or
  `compass`, or reduce to eight (`anchor`, `wave`, `shell`, `fish`, `sailboat`, `lighthouse`, `helm`,
  `starfish`).
- [ ] **Q-2. How does the picker show them?** Proposal: after the base symbols, in the same grid, under
  a small heading `Sea`. Alternative: the same grid with no heading, or a second tab `Sea` (the picker
  has tabs, but a second `Icons` tab means a code change in `IconPicker`).
- [ ] **Q-3. Also in the link picker?** `IconSymbols` is shared with the picker of link icons (027), so
  the sea symbols reach it too, as the 11 symbols of 094 do (094 Q-10). Proposal: yes, one set. Alternative:
  folder picker only.

## References

- [094 Nested folders and folder icons](../094-nested-folders/spec.md): the picker, `LinkLabels`, the
  sync by `uuid`, FR-10, FR-14, FR-15, FR-17 and Q-10.
- [027 Rename and re-icon pinned tabs](../027-rename-pinned-tabs/spec.md): the link picker that shares
  the symbols.
- [037 Versioned storage](../037-versioned-storage/spec.md).
- Code read: `src/shared/icons/IconSymbols.ts`, `src/shared/icons/IconPicker.ts`.
