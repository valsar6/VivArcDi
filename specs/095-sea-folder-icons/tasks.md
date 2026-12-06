# 095 Sea folder icons: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Every code task is test first: the tests of its
acceptance criteria are written red, with the names of the spec copied word for word, then the code
turns them green. Each task ends with `npx eslint` on the files it owns and `npx tsc --noEmit`.

Branch `features/sea-folder-icons`, version bump to the next minor after the one 094 takes (`0.82.0`
for 094, so `0.83.0` here; read `origin/main` again when the pull request is opened).

**Cross-spec dependency.** T1 starts only after tasks T1 (`SymbolGrid`, the picker options and
the 35 symbols), T2 (`IconSync`) and T4 (the icon on the folder row) of [094](../094-nested-folders/tasks.md)
are merged or on the branch it builds from; its tests of AC-4 and AC-5 use them. The
implementation branch is stacked on the one of 094.

**Parallel work.** T2 and T3 own one file each and run at once, in their own worktrees from the commit
of T1, with `vivarcdi-implementer`. T1 runs alone first; T4 runs alone after T2 and T3; T5 and T6 are the
lead's.

## Files owned by each task

| Task | Files |
|---|---|
| T1 | `src/shared/icons/{IconSymbols,SeaSymbols,SeaAnimals,SeaThings,SymbolGrid,IconPicker}.ts`, `src/styles/icon-picker.scss` (the heading), the tests of AC-1 to AC-5 |
| T2 | `src/shared/icons/SeaAnimals.ts` |
| T3 | `src/shared/icons/SeaThings.ts` |
| T4 | `src/styles/_tokens.scss`, `src/styles/icon-picker.scss` (the columns), `tests/styles/IconPicker.test.ts`, `tests/live/scenarios/the-icon-picker-keeps-its-grid-inside-the-popover.live.ts` |

## Tasks

- [ ] **T1. The group, the heading and the skeleton of the set** (after 094 T1, T2 and T4, alone). Tests first:
  `registers the sea symbols with an id, a label and one path each` (AC-1),
  `keeps every symbol id unique across the sets` (AC-2), `lists the sea symbols after the base
  symbols`, `shows the sea symbols under a Sea heading after the base symbols` (AC-3),
  `stores and syncs a sea symbol like any other` (AC-4), `shows the default folder icon for a sea
  symbol that is not known` (AC-5). Then `IconSymbol.group`, `SeaSymbols`, the two empty data files
  `SeaAnimals.ts` and `SeaThings.ts`, the heading in `SymbolGrid` and its style. Satisfies AC-3 to
  AC-5; AC-1 and AC-2 stay red until T2 and T3. Done when the tests of AC-3 to AC-5 are green and the
  rest fail only for the missing symbols.
- [ ] **T2. The 12 animals** (parallel with T3, after T1). `SeaAnimals.ts`: `fish`, `jellyfish`,
  `starfish`, `whale`, `dolphin`, `octopus`, `crab`, `seahorse`, `swordfish`, `shark`, `turtle`,
  `seagull`, each one path in the 24 by 24 box in the line style of `IconSymbols`, drawn anew. Satisfies
  AC-1, AC-2 (with T3). Done when the file is lint clean and its ids are unique.
- [ ] **T3. The 14 things** (parallel with T2, after T1). `SeaThings.ts`: `anchor`, `wave`, `shell`,
  `sailboat`, `lighthouse`, `helm`, `trident`, `coral`, `pearl`, `lifebuoy`, `compass`, `submarine`,
  `treasure-map`, `pirate` (a tricorn hat, not a second skull), the same way. Satisfies AC-1, AC-2
  (with T2). Done when the tests of AC-1 and AC-2 are green with T2 merged.
- [ ] **T4. Eight columns and the scenario** (after T2 and T3, alone). Tests first: `the emoji grid and
  the icons grid have eight columns` (AC-8), replacing the old six-column test. Then
  `$picker-icon-columns: 8`, the heading across the grid, and the amendment of the scenario `the icon
  picker keeps its grid inside the popover`, which proves 027 and not this spec (61 cells, eight to a
  row, the last symbol reached by scrolling), so that it stays true. AC-7 is `manual`. The lead runs the
  scenario on the lab with Tore's agreement (`vivarcdi-lab-runner`); if eight do not fit, the token goes
  back to 6, the scenario to six to a row, and the spec is amended in the same commit with the measure.
  Satisfies AC-8. Done when the styles test passes and the scenario passes on the lab.
- [ ] **T5. Documentation and version** (the lead). Bump `package.json` and
  `installer/vivarcdi/__init__.py` to the next minor; a line on the sea symbols in `docs/manual` next to
  the folder icons of 094; tick this file; set the spec and the design to `Implemented` and the index row
  with it. Done when `make check` is green.
- [ ] **T6. The manual checklist** (the lead). Write, in Italian, the verification checklist for Tore
  from AC-6 and AC-7: open the picker from a folder and from a link, find the `Sea` heading after the base
  symbols, scroll to the last symbol, check eight symbols to a row inside the popover, judge the 26 drawings at the size of a folder icon on macOS and
  Debian, on a light and a dark theme, and check that `pirate` and `skull` read as two things.
