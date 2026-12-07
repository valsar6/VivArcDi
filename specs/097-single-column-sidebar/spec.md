# 097 Single-column sidebar: Library, the + menu and Live labels

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-07 (decision card in chat). Status stays Draft until the design PR adds design.md, tasks.md and the live scenario, which the repository requires of an Approved spec |
| Amends | [021](../021-auto-hide-tab-bar/spec.md) (the panel bar is hidden always, not only with the tab bar); [077](../077-archive-icon/spec.md) and [076](../076-compact-breaking-wave/spec.md) (the left button of the bottom row becomes Library); [085](../085-settings-button/spec.md) (VivArcDi Settings moves from the panel bar into Library) |
| Related | [096](../096-site-controls-panel/spec.md) (the address field of direction A); [026](../026-live-folders/spec.md) (Live Folders) |
| Design | Canvas <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>, artboard "A · Colonna unica: fondo e Libreria"; direction A chosen by Tore on 2026-12-07 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Tore found the sidebar hard to read on 2026-12-07: Vivaldi's panel bar (Bookmarks, Downloads, History,
Notes, Translate, Reading list, the web panels and the VivArcDi Settings button) is a second column of
icons without names beside the sidebar, and the bottom row shows three icons whose meaning is not clear.
Arc has one column: everything that is not a tab is reached from the Library button at the bottom left,
and the "+" at the bottom right opens a small menu of things to create. This spec gives VivArcDi that
single column. It is the second part of direction A; the address field is [096](../096-site-controls-panel/spec.md).

## User stories

- **US-1.** As a user, I want one column at the side of the window, so that I do not have to tell two
  columns of icons apart.
- **US-2.** As a user, I want to reach bookmarks, downloads, history, notes, the reading list, my web
  panels and VivArcDi Settings from one Library button, so that nothing is lost when the panel bar goes.
- **US-3.** As a user, I want the "+" at the bottom to let me choose a new tab, a new folder or a new
  space, so that I create what I need from one place.
- **US-4.** As a user, I want to recognize a Live Folder at a glance, so that I know its content updates
  by itself.
- **US-5.** As a keyboard user, I want Library and the "+" menu to work without a pointer, and the
  archive shortcut to keep working.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Panel bar | Vivaldi's `#panels #switch` column shows beside the sidebar; it hides only while the tab bar is auto-hidden | [021](../021-auto-hide-tab-bar/spec.md) FR-4 |
| VivArcDi Settings | A button at the bottom of the panel bar | [085](../085-settings-button/spec.md) |
| Bottom row | Archive icon (left), Vivaldi's `WorkspaceButton` (middle, opens the space menu), `NewTab` (right) | [076](../076-compact-breaking-wave/spec.md), [077](../077-archive-icon/spec.md) |
| Live Folder row | Looks like any other folder | [026](../026-live-folders/spec.md) |

### After

- **No panel bar.** Vivaldi's panel bar is hidden at all times. A panel that is opened (from Library or
  from a shortcut) still slides in beside the page as Vivaldi shows it; only the column of buttons is gone.
- **Library.** The left button of the bottom row is **Library**: a books icon, tooltip "Library".
  A click opens a menu above it:
  - **Archive** (the archive panel of 004; Cmd/Ctrl+Shift+A still opens it directly);
  - **Bookmarks**, **Downloads**, **History**, **Notes**, **Reading list**, **Window**: Vivaldi's own
    panels (`PanelBookmarks`, `PanelDownloads`, `PanelHistory`, `PanelNotes`, `PanelReadingList`,
    `PanelWindow`);
  - **Web panels**: one item per web panel of the user, with its icon and name;
  - **VivArcDi Settings**, with the current wave of 085 as its icon.
  An item opens the panel (or the page) and closes the menu. A panel that is already open is marked, and
  choosing it again closes it.
- **Space button.** The middle button stays Vivaldi's `WorkspaceButton`: a click opens Vivaldi's
  drop-down of spaces, as today (Tore, 2026-12-07).
- **"+" menu.** The right button opens a menu: **New tab** (first, as Vivaldi's `NewTab` does),
  **New folder** (the new folder of [012](../012-editable-folders/spec.md), with its name ready to type),
  **New space** (Vivaldi's new-workspace form, as `WorkspaceCreator` opens it). Cmd/Ctrl+T still opens a
  new tab directly.
- **LIVE label.** A Live Folder row of 026 shows a small "LIVE" label after its name, in the theme colors.

## Requirements

### Functional

- **FR-1.** THE stylesheet SHALL hide Vivaldi's panel bar (`#panels #switch`) at all times, in every
  wave and layout, without removing it from the DOM, and SHALL NOT hide an open panel. It SHALL also
  give back the bar's room: WHILE no panel is open (`#panels-container.icons`), the container SHALL be
  0 px wide; WHILE a panel is open (`#panels-container.expanded`), the container SHALL be as wide as the
  panel, without the 41 px of the bar (Q-1). This replaces the
  condition of 021 FR-4 (`panel-bar.hideWithTabBar`).
- **FR-2.** THE left button of the bottom row SHALL be Library, an icon-only `button` with
  `aria-label="Library"` and `title="Library"`, in the place of the Archive icon of 077 and 076.
- **FR-3.** WHEN Library is clicked, THE module SHALL open the Library menu above the button with the
  items of Expected behavior, in that order; the Web panels group lists the panel bar's
  `button[data-name^="WEBPANEL_"]` with their titles and icons, and is left out when there is none.
- **FR-4.** WHEN a Library item is chosen, THE module SHALL open what it names and close the menu:
  Archive with the opener of 004; a Vivaldi panel or a web panel by pressing its hidden panel-bar button
  with the native press of `PanelBar` (Q-1); VivArcDi Settings with the opener of 075. WHILE a panel is
  open, its item SHALL be marked, and choosing it SHALL close the panel.
- **FR-5.** THE shortcut Cmd/Ctrl+Shift+A SHALL keep opening the archive (004 FR-4).
- **FR-6.** THE panel-bar button of 085 SHALL NOT be drawn any more; its wave caret moves into the
  VivArcDi Settings item, which shows the icon of the current wave.
- **FR-7.** THE middle button SHALL stay Vivaldi's `WorkspaceButton`, with its own drop-down.
- **FR-8.** WHEN the right button is clicked, THE module SHALL open the "+" menu with New tab, New
  folder and New space, in this order. New tab SHALL open a tab as Vivaldi's `NewTab` does; New folder
  SHALL start the new folder of 012 in the current space; New space SHALL open Vivaldi's new-workspace
  form through `WorkspaceCreator`'s menu steps, leaving the name to the user.
- **FR-9.** THE row of a Live Folder SHALL show the label "LIVE" after its name, with
  `aria-hidden="true"` and the folder's accessible name extended with ", live folder".
- **FR-10.** Library and the "+" menu SHALL close on Escape, on a click outside, and after a choice;
  focus SHALL return to their button. Their items SHALL be `button` elements reachable with the arrow keys.

### Non-functional

- **NFR-1.** No Vivaldi preference SHALL be written to hide the panel bar; the change is CSS only, so
  that removing VivArcDi brings the panel bar back.
- **NFR-2.** The menus SHALL use the theme tokens and be legible in the light and dark themes.
- **NFR-3.** Every Vivaldi selector SHALL come from the catalog; a missing panel-bar button leaves its
  item disabled with a tooltip and one warning.
- **NFR-4.** The code SHALL be written test-first; macOS and Debian behave the same.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE panel bar SHALL be hidden in every wave while it stays in the DOM, the panel container SHALL be 0 px wide while no panel is open and as wide as the panel while one is open, and an opened panel SHALL be visible. | auto: `the panel bar is hidden and its panels still show` |
| AC-2 | THE left button of the bottom row SHALL be Library with its label and tooltip. | auto: `the bottom row starts with library` |
| AC-3 | WHEN Library is clicked, THE menu SHALL list Archive, the six Vivaldi panels, the web panels and VivArcDi Settings, in order, and omit the web panels group when there is none. | auto: `library lists its items in order` |
| AC-4 | WHEN a Vivaldi or web panel item is chosen, THE module SHALL press its hidden panel-bar button and close the menu; choosing an open panel SHALL close it. | auto: `a library item opens and closes its panel` |
| AC-5 | WHEN Archive or VivArcDi Settings is chosen, THE module SHALL open the archive or the settings page. | auto: `library opens the archive and the settings` |
| AC-6 | Cmd/Ctrl+Shift+A SHALL still open the archive. | auto: `the archive shortcut still opens the archive` |
| AC-7 | THE panel-bar Settings button of 085 SHALL NOT be drawn. | auto: `the settings button is not drawn in the panel bar` |
| AC-8 | WHEN "+" is clicked, THE menu SHALL offer New tab, New folder and New space, in order, and each SHALL do what FR-8 says. | auto: `the plus menu offers tab folder and space` |
| AC-9 | THE row of a Live Folder SHALL show the LIVE label and an accessible name that says it is live. | auto: `a live folder row shows the live label` |
| AC-10 | Library and the "+" menu SHALL close on Escape, outside click and choice, return the focus, and work with the arrow keys. | auto: `bottom menus close and work by keyboard` |
| AC-11 | On the lab, with the panel bar hidden, Library opens the Bookmarks panel and a web panel. | live: `library opens a panel with the panel bar hidden` |
| AC-12 | On Tore's Vivaldi (macOS), there is one column only, and every panel, web panel and VivArcDi Settings opens from Library. | manual |
| AC-13 | On Tore's Vivaldi (macOS), the "+" menu creates a tab, a folder and a space. | manual |
| AC-14 | On Debian, AC-12 and AC-13 hold. | manual |

## Out of scope

- The address field and the site controls panel: [096](../096-site-controls-panel/spec.md).
- One icon per space in the bottom row (proposed, declined by Tore on 2026-12-07).
- Section titles in the sidebar (direction B, not chosen).
- Adding or removing web panels from Library (Vivaldi's own panel settings stay the place).

## Open questions

- [x] **Q-1.** Does a hidden panel-bar button still open its panel with the native press, and does the
  panel show while `#switch` is hidden? **Answered by the probe `sidebar-redesign/sonda-pannelli-nascosti.js`,
  run by Tore's Claude Code on the lab, 2026-12-07:** yes. With `#switch` at `display: none` (0 px), the
  press sequence on `PanelBookmarks` opened the panel (`#panels-container` class `left expanded`, 400 px,
  `.panel.panel-bookmarks` 359 px) and a second press closed it (`left icons`); the press on a
  `WEBPANEL_` button opened the web panel (`.panel.webpanel.visible` and its `webview`, 359 px). The
  container kept 41 px with no panel open and 400 px with one open, so hiding `#switch` alone does not give
  the room back: FR-1 collapses the container too. The bar lists `PanelBookmarks`, `PanelDownloads`,
  `PanelHistory`, `PanelNotes`, `PanelTranslate`, `PanelWindow`, `PanelReadingList`, the `WEBPANEL_`
  buttons and `PanelWeb`. Closing a web panel with a second press was not measured (a live check of AC-11).
- [x] **Q-2.** Should the Library menu also hold the Translate and Reading list panels Vivaldi shows
  today? Proposed answer: Reading list yes (listed above); Translate no, it is a page action of 096. **Decided by Tore, 2026-12-07: yes.**
- [x] **Q-3.** Does 021's option `panel-bar.hideWithTabBar` stay? Proposed answer: no, it is removed,
  since the bar is always hidden; a user who wants the panel bar back turns this module off in
  VivArcDi Settings. **Decided by Tore, 2026-12-07: yes.**

## References

- Tore's recording `Registrazione schermo 2026-12-07 alle 18.30.23.mov` and his Arc screenshot
  (2026-12-07, thread "Ridisegnare la sidebar e le funzionalità").
- Design canvas: <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>.
