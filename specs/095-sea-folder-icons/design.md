# 095 Sea folder icons: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |

Line numbers are those of `origin/main` at `a4a61930` (2026-12-06). The design builds on the
[094 design](../094-nested-folders/design.md): its `SymbolGrid`, its picker options and the 35 symbols.

## Approach

The sea set is data plus one small picker change, and nothing else. Storage, sync and drawing of an
icon are those of 094, which treat a symbol as an opaque id: `LinkLabels` stores `{ symbol: <id> }`,
`IconSync` carries it, `LabelIcon.create` draws it when `IconSymbols.byId` knows it and returns null
otherwise (`LabelIcon.ts` lines 40-43), which is the default icon (FR-4, FR-5, 094 FR-15). So an older
VivArcDi that receives `anchor` shows the default folder icon and keeps the value.

**The data.** `IconSymbol` (`IconSymbols.ts` lines 1-8) gains `group?: string`, the heading text of the
group the symbol belongs to. The 26 sea symbols live in two files, `SeaAnimals.ts` (12) and
`SeaThings.ts` (14), split so that two implementers can draw them at the same time; `SeaSymbols.ts`
joins them and gives every symbol the group `Sea`. `IconSymbols.all()` returns the base symbols (35)
followed by the sea ones (26), 61 in all, in that order, and `byId` searches both.

**The heading.** `SymbolGrid` (a class of 094) draws a heading element, `data-vivarcdi-picker-heading`,
before the first symbol of each group, whenever `group` differs from the previous symbol's; a symbol with
no group starts no heading. The heading is a full-width cell of the same grid, not a tab (FR-3).
`IconPickerDependencies.symbols` accepts the optional `group`, so the folder picker and the link picker
(`LabelCommands.ts` line 80) both show it with no change to their callers. The mark is defined in
`SymbolGrid.ts` and re-exported by `IconPicker.ts` with the other `data-vivarcdi-picker-*` marks.

**The columns.** `$picker-icon-columns` goes from 6 to 8 (`_tokens.scss` line 237). The calculation is in
the spec (FR-9): 8 x 32 + 7 x 4 = 284 px in 304 px. It is inferred, so the lab settles it: the live
scenario `the icon picker keeps its grid inside the popover` (AC-7) measures the first row of the icons
grid. If eight do not fit, the token returns to 6 and the scenario and AC-8 are amended with the same
commit that records the measure; no glyph is made smaller.

### Rejected alternatives

- **A second `Sea` tab in the picker:** it needs a change to `IconPicker`'s tab model and hides the
  symbols behind a click; Tore chose a heading in the same grid.
- **A group registry** (`{ id, title, symbols }[]`): one optional field says the same with less code.
- **Localized heading:** out of scope; the UI is English only (spec, Q-2).
- **Shipping the drawings in the spec:** the spec says the drawings are made in the implementation and
  judged by AC-6.

## Components

### `src/shared/icons/`

| Class or file | Responsibility | Pattern |
|---|---|---|
| `IconSymbols.ts` | `IconSymbol.group?: string`; `all()` returns the base symbols then `SeaSymbols.all()`; `byId` searches the whole list | Static registry |
| `SeaSymbols.ts` (new) | `SeaSymbols.all()`: `SeaAnimals` then `SeaThings`, each with `group: 'Sea'` | Static registry |
| `SeaAnimals.ts` (new) | The 12 animals, plain `{ id, label, path }`: `fish`, `jellyfish`, `starfish`, `whale`, `dolphin`, `octopus`, `crab`, `seahorse`, `swordfish`, `shark`, `turtle`, `seagull` | Data |
| `SeaThings.ts` (new) | The 14 things: `anchor`, `wave`, `shell`, `sailboat`, `lighthouse`, `helm`, `trident`, `coral`, `pearl`, `lifebuoy`, `compass`, `submarine`, `treasure-map`, `pirate` | Data |
| `SymbolGrid.ts` (094) | Draws `data-vivarcdi-picker-heading` before the first symbol of a new group | Existing, extended |
| `IconPicker.ts` | Type of `symbols` gains `group?`; re-exports `HEADING_ATTRIBUTE` | Existing, extended |

Each file is one `readonly IconSymbol[]` of one line per symbol (id, label, one path in the 24 by 24
box, drawn anew in the line style of `IconSymbols.ts`, `stroke-width 1.8`, no fill). Labels read
`Fish`, `Treasure map`, and so on; ids are kebab-case, so `treasure-map` is the only one with a hyphen.
`pirate` is a tricorn hat with no skull face; `skull` of 094 is a bare skull; the two never share a
silhouette (AC-6 judges it).

### Styles

`src/styles/icon-picker.scss`: `[data-vivarcdi-picker-heading]` spans the grid (`grid-column: 1 / -1`),
small and muted, with the gap of the grid above it. `src/styles/_tokens.scss`: `$picker-icon-columns: 8`.

## Vivaldi interface

None. **Configuration:** none.

## Test map

| AC | Test | File |
|---|---|---|
| AC-1 | `registers the sea symbols with an id, a label and one path each` | `tests/shared/icons/IconSymbols.test.ts` |
| AC-2 | `keeps every symbol id unique across the sets` | same |
| AC-3 | `shows the sea symbols under a Sea heading after the base symbols` | `tests/shared/icons/IconPicker.test.ts`, with its own fake symbols that carry `group: 'Sea'`; the order of the real set has a test of its own in `IconSymbols.test.ts`, `lists the sea symbols after the base symbols` |
| AC-4 | `stores and syncs a sea symbol like any other` | `tests/modules/workspacesync/IconSync.test.ts` |
| AC-5 | `shows the default folder icon for a sea symbol that is not known` | `tests/modules/folders/view/FolderRowLabels.test.ts` |
| AC-6 | manual | the checklist of the last task |
| AC-7 | manual: 61 symbols, eight to a row (six under the fallback of FR-9), the last symbol reached by scrolling. The scenario `the icon picker keeps its grid inside the popover` belongs to 027 and is amended only to stay true | the checklist of the last task |
| AC-8 | `the emoji grid and the icons grid have eight columns` | `tests/styles/IconPicker.test.ts`, which replaces `the emoji grid has eight columns and the icons grid six` |

The tests of the existing files that assert the old counts are rewritten here: the exact list of
`IconSymbols.test.ts` (`has the 24 symbols of the design with unique ids and a path each`, already
rewritten by 094) and the styles test above.

## Risks

| Risk | Mitigation |
|---|---|
| Eight columns do not fit the popover and the cells wrap | The fallback of FR-9: six columns; the lab run of AC-7 decides before the pull request opens, and the spec is amended in the same commit as the measure |
| Two symbols read the same at 20 px (`pirate` and `skull`, `shell` and `starfish`) | AC-6 is a person's judgment on both platforms; a symbol that fails is redrawn, its id kept |
| An id of the set collides with an existing one | AC-2 compares all 61 ids; the ids were checked against the 24 of `IconSymbols` and the 11 of 094 when the spec was written |
| An older VivArcDi receives a sea symbol | Draws the default icon and keeps the value (094 FR-15); no error |
| The link picker also grows, to 61 symbols | Decided by Tore (094 Q-10); the grid scrolls inside the popover |
| `IconSymbols.test.ts` compares the exact id list, so it fails at each addition | It is rewritten with the set it tests; the sea ids are listed in the test file, which is the second place a rename must change |
| Drawing 26 paths is slow and subjective | Two files and two implementers; each file ends with `npx eslint` clean; the review is the manual check |
