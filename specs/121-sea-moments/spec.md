# 121 Sea marks in the quiet moments

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-28 (in chat: "approviamo", then the chart marks chosen on the mockup) |
| Amendment | 2026-12-28: live checks for the empty archive and the empty folder panel (AC-6, AC-7): Approved 2026-12-28 (in chat: "puoi eseguirli"), [amendment](#amendment-of-2026-12-28-live-checks-for-the-empty-archive-and-the-empty-folder-panel). |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi keeps Arc's behavior and takes a face of its own from the sea, drawn like a nautical chart:
few thin marks, only where there is nothing to read past them. The everyday tab list stays as it is.

## User stories

- **US-1.** As a user, I want empty places to look made on purpose, so that I know nothing is broken.
- **US-2.** As a user, I want to recognize VivArcDi without anything getting in the way of my tabs.

## Expected behavior

A mark is a small line drawing (a buoy, a spyglass, a lighthouse) in the color of the text around it,
so it follows every skin, the one made of the Vivaldi theme colors included. It is still: it never moves.

It appears in these moments:

- the empty archive, a buoy on the water above "No archived tabs";
- a folder panel search with no result, a spyglass above "No match";
- the top of VivArcDi Settings, a lighthouse beside the name of the page.

It never appears in the tab list, the Favorites grid, the space header, menus or dialogs. The folder
icons of [095](../095-sea-folder-icons/spec.md) stay as they are.

## Requirements

### Functional

- **FR-1.** VivArcDi draws the marks from one shared set, used by every place that shows one.
- **FR-2.** The marks appear only in the moments listed above.
- **FR-3.** A mark takes `currentcolor` and has no color of its own.
- **FR-4.** A mark is decoration: it is hidden from assistive technology and takes no focus or click.

### Non-functional

- **NFR-1.** Marks are inline vector shapes: no image file, no network, no animation.
- **NFR-2.** A panel with a mark still fits where it fits today.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE the archive is empty, THE archive panel SHALL show a mark above its text. | auto: `the empty archive shows a sea mark` |
| AC-2 | WHEN a folder panel search has no result, THE panel SHALL show a mark above its text. | auto: `a search with no result shows a sea mark` |
| AC-3 | WHEN VivArcDi Settings opens, THE heading SHALL show a mark. | live: `the settings heading shows a sea mark` |
| AC-4 | THE marks SHALL take the color of the text around them and be hidden from assistive technology. | auto: `a sea mark has no color of its own and is hidden from readers` |
| AC-5 | WHILE the tab bar shows tabs, folders and Favorites, THE tab list SHALL contain no mark. | live: `the tab list shows no sea mark` |

## Out of scope

- Animations, backgrounds, gradients and textures.
- New folder icons, the app icon, the installer window.
- A first run or onboarding screen: it does not exist yet.

## Open questions

- [x] Q-1. Which drawing where? The nautical chart set of the [mockup](https://claude.ai/artifact/NskahbBkMKiU6xoCdXNv1J):
  buoy, spyglass, lighthouse; the spyglass replaces a magnifying glass,
  more of the sea (Tore, 2026-12-28).
- [x] Q-2. Are these three moments enough? Yes (Tore, 2026-12-28).
- [x] Q-3. May the words take a light sea tone? No, the texts stay (Tore, 2026-12-28).

## Amendment of 2026-12-28: live checks for the empty archive and the empty folder panel

These two moments are the only ones of the spec without a live scenario on the lab Vivaldi. AC-1 and
AC-2 are proved by unit tests with a fake DOM, which see the mark in the tree but not it drawn on
screen, at its size, above the text and hidden from assistive technology.

### Today

| Moment | What happens today | Where |
|---|---|---|
| Empty archive | The empty state is the buoy mark and "No archived tabs", inserted when there are no entries. Only the unit test reads it | [ArchiveList.ts](../../src/modules/today/ArchiveList.ts) lines 96-101, `#empty`; [ArchivePanel.test.ts](../../tests/modules/today/ArchivePanel.test.ts) line 95 |
| Folder panel search with no result | The empty state is the spyglass mark and the text "No match" ("Nessun risultato" in Italian), drawn when the search leaves no row. Only the unit test reads it | [PreviewPanelView.ts](../../src/modules/folderpreview/PreviewPanelView.ts) lines 129-136, `#empty`; [PreviewText.ts](../../src/modules/folderpreview/PreviewText.ts) lines 7-9; [PreviewPanel.test.ts](../../tests/modules/folderpreview/PreviewPanel.test.ts) line 75 |

The other two moments have live scenarios already: AC-3 (`the settings heading shows a sea mark`) and
AC-5 (`the tab list shows no sea mark`).

### After

Two live scenarios on the lab Vivaldi, the same way as the existing ones of the spec:

| Scenario | What it does |
|---|---|
| `the empty archive shows a buoy above its text` | Saves the stored archive, makes it empty, opens the archive panel from its item in the Library menu of the footer (or from its own footer button when the Library is not there), and reads `[data-vivarcdi-archive] .vivarcdi-archive-empty`: a `data-vivarcdi-chart-mark="buoy"` with a positive box, `aria-hidden="true"`, whose bottom is above the top of the non-empty text of the empty state. At the end it puts the stored archive back |
| `a folder search with no result shows a spyglass above its text` | Creates a bookmark folder with one link in the workspace folder, rests the pointer on its closed row, waits for the panel, types a query that matches no link, and reads `.vivarcdi-preview-empty`: a `data-vivarcdi-chart-mark="spyglass"` with a positive box, `aria-hidden="true"`, whose bottom is above the top of the non-empty text of the empty state |

Each scenario puts back what it changed (the bookmark folder is removed, the stored archive
restored), so the next one starts from the same state. The scenario reads the text element, not its
wording, so it holds in the language of the lab window.

### Requirements

FR-1 to FR-4, NFR-1 and NFR-2 are unchanged. The amendment adds no module, option or runtime behavior.

### Acceptance criteria

This amendment adds two live scenarios, which the criteria of this spec did not have before. AC-1
and AC-2 stay as they are.

| ID | Criterion | Check |
|---|---|---|
| AC-6 | WHILE the archive is empty, WHEN the archive panel opens, THE panel SHALL draw the buoy mark, hidden from assistive technology, at its size, fully above the text of the empty state. | live: `the empty archive shows a buoy above its text` |
| AC-7 | WHEN a folder panel search leaves no result, THE panel SHALL draw the spyglass mark, hidden from assistive technology, at its size, fully above the text of the empty state. | live: `a folder search with no result shows a spyglass above its text` |

### Out of scope

- A manual check of the two moments: the live scenarios replace it.
- New marks, new moments, the drawing of the marks and the colour they take (FR-3).
- The wording of the empty states in any language.

### Open questions

- [x] Q-4. Do the two scenarios also check that the mark takes the colour of the text around it
  (FR-3)? Reading the computed colour of a mark whose stroke is `currentcolor` is brittle on the lab,
  and AC-4 covers it. The proposal is to leave it out and check only the hidden attribute and the
  position. Answered (Tore, 2026-12-28): leave the colour out; the scenarios check only the hidden
  attribute and the position.
