# 097 Single-column sidebar: Library, the + menu and Live labels

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-07 (decision card in chat). Amended and approved by Tore, 2026-12-08 (in chat), after T1: US-3, Today, After, FR-1 to FR-3, FR-6 to FR-8, AC-1, AC-2, AC-8, AC-12, AC-13, Out of scope; Q-4 to Q-7 added. Amended again and approved by Tore, 2026-12-08 (in chat): US-3, After, FR-6, FR-8, FR-11, AC-7, AC-13, AC-15; Q-7 amended, Q-8 to Q-10 added |
| Amends | [021](../021-auto-hide-tab-bar/spec.md) (the panel bar is hidden wherever Library is usable, not only with the tab bar); [077](../077-archive-icon/spec.md) and [076](../076-compact-breaking-wave/spec.md) (the left button of the bottom row becomes Library); [085](../085-settings-button/spec.md) (VivArcDi Settings is also in Library; the panel bar button shows only where the bar does, never in a private window) |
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
- **US-3.** As a user, I want Vivaldi's "+" button, where the tab bar shows it, to let me choose a new
  tab, a new folder or a new space, so that I create what I need from one place.
- **US-4.** As a user, I want to recognize a Live Folder at a glance, so that I know its content updates
  by itself.
- **US-5.** As a keyboard user, I want Library and the "+" menu to work without a pointer, and the
  archive shortcut to keep working.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Panel bar | Vivaldi's `#panels #switch` column shows beside the sidebar; 021 would hide it only with an auto-hidden tab bar (not implemented) | [021](../021-auto-hide-tab-bar/spec.md) FR-4 |
| VivArcDi Settings | A button at the bottom of the panel bar | [085](../085-settings-button/spec.md) |
| Buttons, Breaking wave | One bottom row: Archive icon, Vivaldi's `WorkspaceButton` (opens the space menu), `NewTab` | [076](../076-compact-breaking-wave/spec.md), [077](../077-archive-icon/spec.md) |
| Buttons, other waves | `WorkspaceButton` at the top; the Archive icon in its own footer | [074](../074-toolbar-waves/spec.md), [077](../077-archive-icon/spec.md) |
| `NewTab` | Hidden with no wave (`none`, the default); full-width row mid-column in Still water, at the bottom in Swell; 28 x 28 px at the bottom right in Breaking wave; none in Ripple | `src/styles/sidebar-look.scss`, `src/modules/toolbarwaves/` |
| Live Folder row | Looks like any other folder | [026](../026-live-folders/spec.md) |

### After

- **No panel bar.** While the window has a usable Library button, Vivaldi's panel bar is hidden. A panel
  that is opened (from Library or from a shortcut) still slides in beside the page as Vivaldi shows it;
  only the column of buttons is gone, and the panel fills the width Vivaldi gives it, 41 px more than
  today. The page gains nothing from an open panel; with no panel open the bar takes no room.
- **When the panel bar stays.** In a private window, and while the tab bar is at the top, at the bottom or
  hidden, there is no usable Library button and the panel bar stays visible as Vivaldi draws it. An
  auto-hidden tab bar on the left or right counts as left or right: Library shows when the bar does.
- **Library.** Library takes the place of the Archive icon (at the left of the bottom row in Breaking
  wave, at the start of its own footer elsewhere): a books icon, tooltip "Library".
  A click opens a menu above it:
  - **Archive** (the archive panel of 004; Cmd/Ctrl+Shift+A still opens it directly);
  - **Bookmarks**, **Downloads**, **History**, **Notes**, **Reading list**, **Window**: Vivaldi's own
    panels (`PanelBookmarks`, `PanelDownloads`, `PanelHistory`, `PanelNotes`, `PanelReadingList`,
    `PanelWindow`);
  - **Web panels**: one item per web panel of the user, with its icon and name;
  - **VivArcDi Settings**, with the current wave of 085 as its icon.
  An item opens the panel (or the page) and closes the menu. A panel that is already open is marked, and
  choosing it again closes it.
- **Settings button of 085.** It stays at the end of the panel bar in a normal window, so it shows wherever
  the bar shows (tab bar at the top, at the bottom or hidden; module off) and is hidden with the bar where
  there is a usable Library button. A private window has the bar without the button.
- **Space button.** Vivaldi's `WorkspaceButton` stays where the wave puts it (the middle of the bottom
  row in Breaking wave, the top of the sidebar otherwise): a click opens Vivaldi's drop-down of spaces, as
  today (Tore, 2026-12-07).
- **"+" menu.** Vivaldi's `NewTab` button, wherever it is visible, opens a menu: **New tab** (first, as
  Vivaldi's button does), **New folder** (the new folder of [012](../012-editable-folders/spec.md), with
  its name ready to type), **New space** (Vivaldi's new-workspace form, as `WorkspaceCreator` opens it).
  With no wave (the default) and in Ripple no `NewTab` is shown, so there is no "+" menu. A visible
  `NewTab` of a horizontal tab bar opens the menu too. While the module is on, `NewTab` is reachable with
  Tab. A modified or non-primary click stays Vivaldi's. Cmd/Ctrl+T still opens a new tab directly.
- **LIVE label.** A Live Folder row of 026 shows a small "LIVE" label after its name, in the theme colors.

## Requirements

### Functional

- **FR-1.** WHILE the window has a usable Library button (the module is on, which it never is in a private
  window, and the tab bar is on the left or the right, auto-hidden or not), THE stylesheet SHALL hide
  Vivaldi's panel bar (`#panels #switch`) in every wave, without removing it from the DOM, and SHALL NOT
  hide an open panel. It SHALL also give back the bar's room: with no panel open
  (`#panels-container.icons`) the container SHALL be 0 px wide; with a docked panel open
  (`#panels-container.expanded`) the container SHALL keep the width Vivaldi gives it and the panel SHALL
  fill it, so that dragging and the animation stay Vivaldi's; a floating panel (`.overlay`) SHALL take no
  room in the layout and SHALL fill its width the same way. Otherwise the panel bar SHALL stay visible and
  no hiding or width rule SHALL apply. This replaces the condition of 021 FR-4
  (`panel-bar.hideWithTabBar`).
- **FR-2.** Library SHALL be an icon-only `button` with `aria-label="Library"` and `title="Library"`, in
  the place of the Archive icon of 077 and 076.
- **FR-3.** WHEN Library is clicked, THE module SHALL open the Library menu above the button with the
  items of Expected behavior, in that order; the Web panels group lists the panel bar's
  `button[data-name^="WEBPANEL_"]` with their names (`aria-label`) and icons, and is left out when there
  is none.
- **FR-4.** WHEN a Library item is chosen, THE module SHALL open what it names and close the menu:
  Archive with the opener of 004; a Vivaldi panel or a web panel by pressing its hidden panel-bar button
  with the native press of `PanelBar` (Q-1); VivArcDi Settings with the opener of 075. WHILE a panel is
  open, its item SHALL be marked, and choosing it SHALL close the panel.
- **FR-5.** THE shortcut Cmd/Ctrl+Shift+A SHALL keep opening the archive (004 FR-4).
- **FR-6.** THE panel-bar button of 085 SHALL stay drawn at the end of the panel bar of a normal window,
  so that it shows wherever the bar shows and is hidden with the bar where there is a usable Library button,
  with no hiding rule of its own. In a private window it SHALL NOT be drawn. The VivArcDi Settings item of
  Library is a second rendering of it, with the icon of the current wave and the wave caret. The `button`
  option of 085, when off, removes both.
- **FR-7.** Vivaldi's `WorkspaceButton` SHALL stay where the wave puts it, with its own drop-down.
- **FR-8.** WHERE Vivaldi's `NewTab` button is visible, WHEN it is activated without a modifier (primary
  click, Enter or Space), THE module SHALL open the "+" menu with New tab, New folder and New space, in
  this order; a modified or non-primary click SHALL reach Vivaldi. New tab SHALL open a tab as Vivaldi's
  `NewTab` does; New folder SHALL start the new folder of 012 in the current space; New space SHALL open
  Vivaldi's new-workspace form through `WorkspaceCreator`'s menu steps, leaving the name to the user. This
  holds for a visible `NewTab` of a horizontal tab bar too.
- **FR-9.** THE row of a Live Folder SHALL show the label "LIVE" after its name, with
  `aria-hidden="true"` and the folder's accessible name extended with ", live folder".
- **FR-10.** Library and the "+" menu SHALL close on Escape, on a click outside, and after a choice;
  focus SHALL return to their button. Their items SHALL be `button` elements reachable with the arrow keys.
- **FR-11.** WHILE the module is on, Vivaldi's `NewTab` in the tab bar SHALL have `tabindex="0"` (Vivaldi
  gives it `-1`), kept when Vivaldi redraws the button or the attribute. WHEN the module stops, the
  button SHALL get Vivaldi's value back.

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
| AC-1 | WHILE there is a usable Library button, THE panel bar SHALL be hidden in every wave while it stays in the DOM, the panel container SHALL be 0 px wide while no panel is open, an opened panel SHALL be visible and fill the width Vivaldi gives it, docked or floating; otherwise no hiding or width rule SHALL apply. | auto: `the panel bar is hidden and its panels still show` |
| AC-2 | Library SHALL be in the place of the Archive icon, with its label and tooltip. | auto: `the bottom row starts with library` |
| AC-3 | WHEN Library is clicked, THE menu SHALL list Archive, the six Vivaldi panels, the web panels and VivArcDi Settings, in order, and omit the web panels group when there is none. | auto: `library lists its items in order` |
| AC-4 | WHEN a Vivaldi or web panel item is chosen, THE module SHALL press its hidden panel-bar button and close the menu; choosing an open panel SHALL close it. | auto: `a library item opens and closes its panel` |
| AC-5 | WHEN Archive or VivArcDi Settings is chosen, THE module SHALL open the archive or the settings page. | auto: `library opens the archive and the settings` |
| AC-6 | Cmd/Ctrl+Shift+A SHALL still open the archive. | auto: `the archive shortcut still opens the archive` |
| AC-7 | THE panel-bar Settings button of 085 SHALL be drawn in a normal window, inside the part of the panel bar that FR-1 hides, and SHALL NOT be drawn in a private window. | auto: `the settings button shows only where library does not` |
| AC-8 | WHEN the visible `NewTab` is activated, THE menu SHALL offer New tab, New folder and New space, in order, and each SHALL do what FR-8 says; a modified or non-primary click SHALL reach Vivaldi. | auto: `the plus menu offers tab folder and space` |
| AC-9 | THE row of a Live Folder SHALL show the LIVE label and an accessible name that says it is live. | auto: `a live folder row shows the live label` |
| AC-10 | Library and the "+" menu SHALL close on Escape, outside click and choice, return the focus, and work with the arrow keys. | auto: `bottom menus close and work by keyboard` |
| AC-11 | On the lab, with the panel bar hidden, Library opens the Bookmarks panel and a web panel. | live: `library opens a panel with the panel bar hidden` |
| AC-12 | On Tore's Vivaldi (macOS), with the tab bar on a side, there is one column only, and every panel, web panel and VivArcDi Settings opens from Library. | manual |
| AC-13 | On Tore's Vivaldi (macOS), in a wave that shows `NewTab`, the "+" menu, opened with the pointer or with Tab and Enter, creates a tab, a folder and a space. | manual |
| AC-14 | On Debian, AC-12 and AC-13 hold. | manual |
| AC-15 | WHILE the module is on, Vivaldi's `NewTab` in the tab bar SHALL be reachable with Tab, also after Vivaldi redraws it, and SHALL get Vivaldi's value back when the module stops. | auto: `the new tab button is reachable with tab while the module is on` |

## Out of scope

- The address field and the site controls panel: [096](../096-site-controls-panel/spec.md).
- One icon per space in the bottom row (proposed, declined by Tore on 2026-12-07).
- Section titles in the sidebar (direction B, not chosen).
- Adding or removing web panels from Library. Vivaldi's own places stay: **Add web panel** (055), and
  Quick Commands > "Customize Panels", where switching a web panel off removes it (the command is listed
  only after a panel has been opened once). Vivaldi's Settings > Panel has no web panel list.
- A "+" menu where Vivaldi shows no `NewTab` (no wave, Ripple).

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
  **Completed by T1 (2026-12-08):** a second press closes a web panel too.
- [x] **Q-2.** Should the Library menu also hold the Translate and Reading list panels Vivaldi shows
  today? Proposed answer: Reading list yes (listed above); Translate no, it is a page action of 096. **Decided by Tore, 2026-12-07: yes.**
- [x] **Q-3.** Does 021's option `panel-bar.hideWithTabBar` stay? Proposed answer: no, it is removed,
  since the bar is always hidden; a user who wants the panel bar back turns this module off in
  VivArcDi Settings. **Decided by Tore, 2026-12-07: yes.** **Amended (Tore, 2026-12-08):** the bar is not
  hidden at all times; it stays where there is no usable Library button (Q-6, Q-7). The option still goes.
- [x] **Q-4.** Where does the "+" menu open, since only Breaking wave has the bottom row? **Answered (Tore,
  2026-12-08):** from Vivaldi's `NewTab` wherever it is visible; no "+" menu with no wave (the default) or
  in Ripple.
- [x] **Q-5.** How wide is an open panel without the bar? **Answered (Tore, 2026-12-08):** it fills
  Vivaldi's width, 41 px more than today; the page gains nothing, dragging and the animation do not change.
  With no panel open the container is 0 px.
- [x] **Q-6.** What happens when there is no usable Library button (tab bar horizontal or hidden)?
  **Answered (Tore, 2026-12-08):** the panel bar stays visible. An auto-hidden tab bar on the left or right
  still counts as left or right.
- [x] **Q-7.** And in a private window? **Answered (Tore, 2026-12-08):** the module is off and the panel
  bar is visible there. The Settings button of 085 is not drawn there. **Completed by Q-9:** it stays in
  normal windows.
- [x] **Q-8.** How does a keyboard user reach the "+" menu, since Vivaldi's `NewTab` has `tabindex="-1"`?
  **Answered (Tore, 2026-12-08):** while the module is on, the button gets `tabindex="0"`, kept through
  Vivaldi's redraws and restored when the module stops.
- [x] **Q-9.** Is the panel-bar button of 085 removed? **Answered (Tore, 2026-12-08):** no. It stays at the
  end of the panel bar, shown wherever the bar is shown in a normal window and hidden together with it. The
  Library item is a second rendering. In a private window the button is not drawn (Q-7).
- [x] **Q-10.** With a horizontal tab bar, does a visible `NewTab` there open the "+" menu too? **Answered
  (Tore, 2026-12-08):** yes, accepted as it is.

## References

- Tore's recording `Registrazione schermo 2026-12-07 alle 18.30.23.mov` and his Arc screenshot
  (2026-12-07, thread "Ridisegnare la sidebar e le funzionalità").
- Design canvas: <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>.
