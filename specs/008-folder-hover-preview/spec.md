# 008 Folder hover preview

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | 2026-10-26 |
| Implemented | 2026-10-27 |
| Amendment | 2026-12-28: "never opened" is shown only when it says something (FR-2 replaced, FR-8, AC-9, AC-10, Q-1): Approved 2026-12-28 (in chat: "puoi eseguirli"), [amendment](#amendment-of-2026-12-28-the-never-opened-subtitle). |

## Summary

In Arc, resting the pointer on a folder in the sidebar opens a panel next to it with a search field
and the folder's pinned tabs, each with the time since it was last opened. The user finds and opens
a tab without expanding the folder, and sees at a glance which ones are used and which are forgotten.
This spec brings that panel to the bookmark folders shown in the tab bar (see
[009](../009-bookmark-folders-in-tab-bar/spec.md)), using the last-opened dates recorded by [007](../007-reopen-pinned-tabs/spec.md).

## User stories

- **US-1.** As a user, I want to see what a folder holds by resting the pointer on it, without
  opening it.
- **US-2.** As a user, I want each entry to say when I last opened it, so that I see which tabs I use.
- **US-3.** As a user, I want to type to filter the entries and open one with a click or Enter.

## Expected behavior

Seen in Arc (screenshot by Tore, 2026-10-26): with the pointer on the "Hobbies" folder, a rounded
panel opens to the right of the sidebar. At the top, a field "Search Hobbies…" has the focus. Below
it, one row per tab: favicon, title, and under the title the time since it was last opened in the
interface language ("23 minuti fa", "1 mese fa", "5 mesi fa"). The most recently opened is on top and
highlighted.

In VivArcDi the panel opens after the pointer rests on a folder for a short delay and closes when the
pointer leaves both the folder and the panel, or with Esc. Typing filters the rows by title and
address. Arrow keys move the highlight; Enter or a click activates the tab, which then peeks out
below the closed folder (009/AC-13) and becomes the most recent. A tab never opened since VivArcDi
started recording shows "never opened" and sits at the bottom.

## Requirements

### Functional

- **FR-1.** Resting the pointer on the title of a closed folder for `hoverDelayMs` opens the panel
  next to the sidebar, aligned with the folder. Expanded folders never open it.
- **FR-2.** One row per tab of the folder: favicon, title, and the time since its last opening from
  the 007 records, as relative time in the interface language.
- **FR-3.** Rows are sorted by last opening, most recent first; tabs without a record come last, in
  folder order.
- **FR-4.** The search field filters rows by title or address, ignoring case.
- **FR-5.** Up and Down move the highlight, Enter or a click activates the highlighted tab and closes
  the panel, Esc closes the panel.
- **FR-6.** The panel closes when the pointer leaves both the folder and the panel, after the same
  delay, and when the folder is expanded.
- **FR-7.** Options in `config.json`: `enabled` (true), `hoverDelayMs` (400).

### Non-functional

- **NFR-1.** The panel follows Vivaldi's theme colors and the rounded style of the Favorites grid.
- **NFR-2.** IF the folder's tabs cannot be read, THEN no panel opens and the error is logged.
- **NFR-3.** Stopping the module removes the panel, its styles and every listener.
- **NFR-4.** Works on Vivaldi 8.1 and 8.2, on macOS and Debian, with auto-hide on or off.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE relative time SHALL read as minutes, hours, days, months or years ago in the interface language. | auto: `formats the time since last opening in the interface language` |
| AC-2 | THE rows SHALL be sorted by last opening, most recent first, with unrecorded tabs last in folder order. | auto: `sorts rows by last opening with unrecorded tabs last` |
| AC-3 | WHEN the user types in the search field, THE panel SHALL show only rows whose title or address contains the text, ignoring case. | auto: `filters rows by title or address ignoring case` |
| AC-4 | WHEN the user presses Enter, THE module SHALL activate the highlighted tab and close the panel. | auto: `activates the highlighted tab on Enter` |
| AC-5 | WHEN the pointer rests on a closed folder title for the delay, THE panel SHALL open next to the sidebar with the folder's tabs. | manual |
| AC-8 | WHILE a folder is expanded, THE panel SHALL NOT open on hover. | manual |
| AC-6 | WHEN the pointer leaves the folder and the panel, THE panel SHALL close. | manual |
| AC-7 | WHEN Tore picks a tab in the panel, THE tab SHALL become active and show below the closed folder. | manual |

## Out of scope

- Editing the folder from the panel (rename, move, remove tabs).
- A panel for Favorites or for tabs outside folders, and the last-opened time on single tabs.

## Open questions

- [x] Should the last-opened time also show on a single pinned tab? No, only in the folder panel
  (Tore, 2026-10-26).
- [x] Closed folders only? Yes (Tore, 2026-10-26).
- [x] Delay before opening? 400 ms (Tore, 2026-10-26).

## Amendment of 2026-12-28: the "never opened" subtitle

Approved 2026-12-28 (in chat: "puoi eseguirli"). Found by the design critique of 2026-12-28 (finding F5): the panel
writes "never opened" under every row of a folder whose tabs have no record, so the same two words
repeat on every line and say nothing that the position (the last rows, FR-3) does not already say.
The sentence of Expected behavior "A tab never opened ... shows 'never opened'" is replaced by FR-2
of this amendment.

### Measured

From the code (`src/modules/folderpreview/PreviewPanelView.ts` line 121): a row whose `openedAt` is
null shows `texts.never`, "never opened" in English and "mai aperto" in Italian, and every such row
shows it, also when every row of the panel has no record. On a profile where the folder's tabs were
never opened, every row of the panel shows it. Rows without a record sit last (FR-3), so their place
already tells them apart when the folder has opened tabs too.

### Alternatives

| | 1. Only in a mixed list, recommended | 2. No subtitle without a record | 3. One heading for the unopened rows |
|---|---|---|---|
| No shown row has a record | No second line on any row | No second line | A heading "Never opened" above the rows |
| Some shown rows have a time | "never opened" under the rows without a record | No second line under them | A heading above the rows without a record |
| After a search that leaves only rows without a record | No second line | No second line | A heading above the shown rows |
| Change | one condition in the view | drop the label | a new heading element and its text in both languages |

### After

With alternative 1 (the requirements below follow it):

| Case | What happens after | Where |
|---|---|---|
| Shown rows, none with a time | No second line: favicon and title only | `PreviewPanelView.ts`, rule over the rows shown |
| Shown rows, at least one with a time | Rows without a record show "never opened", as today | as today |
| Sort and order | Unchanged: rows without a record last (FR-3) | `PreviewRows.ts` |

### Requirements

- **FR-2** (replaces the requirement): One row per tab of the folder: favicon, title, and the time
  since its last opening from the 007 records, as relative time in the interface language. A row
  without a record shows "never opened" in the interface language only when at least one of the rows
  shown has a time; otherwise it has no second line.
- **FR-8.** THE rule of FR-2 SHALL look at the rows shown: after a search filter (FR-4), "never
  opened" appears only when at least one of the rows left has a time.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-9 | THE row without a record SHALL show "never opened" only when at least one of the rows shown has a time, and SHALL have no second line otherwise. | auto: `shows never opened only when a shown row has a time` |
| AC-10 | WHEN a search leaves only rows without a record, THE rows SHALL have no second line. | auto: `shows no never opened after a search that leaves only unrecorded rows` |

### Out of scope

- The time format and the order of the rows (FR-3, AC-1, AC-2).
- The size and color of the subtitle (spec 122, text sizes and shadows in tokens, when approved).

### Open questions of this amendment

- [x] **Q-1. Where "never opened" stays.** Alternatives 1, 2 and 3 above. Answered (Tore, 2026-12-28):
  alternative 1, "never opened" only in a mixed list. It removes the repeated words when they say
  nothing and keeps them in a mixed folder, where the row with no time is the only sign that the tab
  was never opened.

## References

- [009 Bookmark folders in the tab bar](../009-bookmark-folders-in-tab-bar/spec.md): folders are Vivaldi
  bookmark folders shown in the tab bar.
- [007 Reopen pinned tabs](../007-reopen-pinned-tabs/spec.md), FR-6: the last-opened records.
- [Arc analysis](https://claude.ai/artifact/DatMo1dCfNV89fWfFSjVyr), section "Spaces, Pinned tabs e
  cartelle".
