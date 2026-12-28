# What is missing

VivArcDi does not have every Arc feature yet. This page is the single list of what is missing: each
feature names how it works in Arc, its spec and the acceptance criteria that define it, with the status
of [the spec index](../specs/README.md). **Draft** is still open for discussion, **Approved** is decided
and not built, and **In progress** means the code is already in `main`, the spec is not yet Implemented
and it waits for the author's verification: it ships, and may still change. What the project will never build is listed with its reason,
below. The [manual](manual/README.md) shows what VivArcDi does today.

## Missing features

| Feature | In Arc | Spec | Status | Criteria |
|---|---|---|---|---|
| [Theme color per space](#theme-color-per-space) | Each space has its own color, and a picker like Arc's sets it. | [019 Space theme color](../specs/019-space-theme-color/spec.md) | In progress | 019/AC-1, 019/AC-6 |
| [Auto-hide tab bar](#auto-hide-tab-bar) | The vertical sidebar hides to give the page the width and returns when the pointer touches the left edge. | [021 Auto-hide tab bar](../specs/021-auto-hide-tab-bar/spec.md) | Approved | 021/AC-1, 021/AC-2 |
| [Split view by drag](#split-view-by-drag) | Drag a link of your folders or a Favorites tile to the edge of the page to tile the two side by side, and pin the pair with a name and an icon. | [022 Split from a dragged tab](../specs/022-split-from-drag/spec.md) | In progress | 022/AC-1, 022/AC-3 |
| [Command panel](#command-panel) | One shortcut opens a search box and an action list: run an action on the tab, switch to an open tab or search a site. | [023 Command panel with tab actions](../specs/023-command-panel/spec.md) | Draft | 023/AC-1, 023/AC-2 |
| [Boosts and Zap](#boosts-and-zap) | Boost this site changes its colors and font, and Zap hides an element you click on every page of the site. | [024 Site boosts and zap](../specs/024-site-boosts-and-zap/spec.md) | Approved | 024/AC-1, 024/AC-3 |
| [Annotated screenshots](#annotated-screenshots) | A capture opens an editor to draw on it before copying or saving. | [025 Annotated screenshots](../specs/025-annotated-screenshots/spec.md) | Approved | 025/AC-1, 025/AC-2 |
| Folder menu | A right click on a folder opens a menu to rename, re-icon, duplicate, move, nest, turn into a space or delete it. | [033 Folder menu](../specs/033-folder-menu/spec.md) | In progress | 033/AC-1, 033/AC-7 |
| Call Picture in Picture with the participants | The Picture in Picture window of a call shows the shared screen and every participant, with the call buttons. | [072 Call Picture in Picture with the participants](../specs/072-call-pip-participants/spec.md) | In progress | 072/AC-1, 072/AC-2 |
| Toolbar waves | The sidebar keeps back, forward and reload in one row at the top, and the archive, the spaces and new tab at the bottom. | [074 Toolbar waves](../specs/074-toolbar-waves/spec.md) | In progress | 074/AC-3, 074/AC-12 |
| Compact Breaking wave | The bottom of the sidebar is one row of icons: the archive at the left, a small space switcher in the middle and the + at the right. | [076 Compact Breaking wave](../specs/076-compact-breaking-wave/spec.md) | In progress | 076/AC-5, 076/AC-6 |
| Archive button as an icon | The archive is an icon, a box with a sparkle, at the left of the bottom row of the sidebar. | [077 Archive button as an icon](../specs/077-archive-icon/spec.md) | In progress | 077/AC-1, 077/AC-2 |
| Address field actions | Small icons at the right end of the address field copy the link and open the controls of the site. | [078 Address field actions](../specs/078-url-pill-actions/spec.md) | In progress | 078/AC-1, 078/AC-2 |
| Application icon | The user picks the icon of the application among a set of designs. | [079 Application icon](../specs/079-app-icon/spec.md) | Draft | 079/AC-1, 079/AC-20 |
| Address field popups above the sidebar | A popup opened from the address field floats under it, over the page, and the sidebar does not cut it. | [080 Address field popups float above the sidebar](../specs/080-address-popups-escape-sidebar/spec.md) | In progress | 080/AC-4, 080/AC-9 |
| Popup windows outside the sidebar | The popup of the site controls or of an extension opens under its button and extends past the sidebar. | [081 PopupWindow: popups of the address field live outside the sidebar](../specs/081-popup-window/spec.md) | In progress | 081/AC-2, 081/AC-7 |
| Nested folders and folder icons | Folders hold folders, each level indented, and each folder can take a symbol of its own. | [094 Nested folders and folder icons](../specs/094-nested-folders/spec.md) | In progress | 094/AC-1, 094/AC-16 |
| Site controls panel | The site controls button opens a panel with the page actions, the extensions and the site settings. | [096 Site controls panel with the extensions](../specs/096-site-controls-panel/spec.md) | In progress | 096/AC-1, 096/AC-2 |
| Reader Mode and Translate in the address pill | The first two icons of the address pill are Vivaldi's Reader Mode and Translate, and they stay in a narrow bar. | [104 Reader Mode and Translate first in the address pill](../specs/104-pill-page-actions/spec.md) | Draft | 104/AC-1, 104/AC-3 |
| Fixed sidebar ends | The address field and the Favorites stay at the top of the sidebar and the bottom row stays at the bottom; only the folders and the tabs in between scroll. | [105 Fixed sidebar ends](../specs/105-fixed-sidebar-ends/spec.md) | Approved | 105/AC-1, 105/AC-2 |
| Import from Arc | Spaces, pinned tabs, folders and Favorites live in the sidebar file of Arc, which Vivaldi's importer does not read. | [118 Import from Arc](../specs/118-arc-import/spec.md) | Approved | 118/AC-3, 118/AC-7 |
| Clear icons in the address bar | Small, evenly spaced icons sit at the right of the address, with an information icon while it is open. | [119 Clear icons in the address bar](../specs/119-address-bar-icons/spec.md) | Draft | 119/AC-1, 119/AC-5 |
| Arc integrations | Calendars, mail, notes, badges, Picture in Picture, a Spotify player and previews of Notion, Confluence, Linear, GitHub and Figma, 16 in all besides Google Meet. | [107 Arc integrations](../specs/107-arc-integrations/spec.md) | Draft | 107/AC-1, 107/AC-10 |

## Not an Arc feature

| Spec | Why |
|---|---|
| [090 GitHub token refresh](../specs/090-github-token-refresh/spec.md) | A fix to the GitHub token, not a behavior Arc has. |
| [101 Fewer style recalculations in the sidebar](../specs/101-fewer-style-recalcs/spec.md) | A performance fix to the styles of the sidebar, not a behavior Arc has. |
| [100 Strip overflow measures only when the tabs change](../specs/100-strip-overflow-cost/spec.md) | A performance fix to the single scroll, not a behavior Arc has. |
| [102 Fewer whole-window style invalidations](../specs/102-whole-window-invalidations/spec.md) | A performance fix, not a behavior Arc has. |
| [103 Horizontal tab bars keep their tabs](../specs/103-horizontal-tab-bars/spec.md) | A fix to Vivaldi's top and bottom tab bars, not a behavior Arc has. |
| [120 Vivaldi theme skin and a readable sidebar](../specs/120-vivaldi-skin/spec.md) | A choice of VivArcDi for Vivaldi themes and a readability fix, not a behavior Arc has. |
| [122 Text sizes and shadows in tokens](../specs/122-type-and-shadow-tokens/spec.md) | A style change to the text sizes and shadows of VivArcDi, not a behavior Arc has. |

## What will never come

- **Arc Max AI.** It is a service on Vivaldi's side, not an interface VivArcDi can draw.
- **Easels.** There is no Vivaldi host for Arc's canvas of free-form notes.
- **Shared spaces.** There is no shared backend behind VivArcDi to collaborate through.
- **A separate profile for each space.** In Vivaldi the profile belongs to the browser, and its
  workspaces share it: a mod of the window cannot give each space its own cookies and sessions.
- **The two-finger swipe between spaces.** No gesture event reaches Vivaldi's window, and the swipe
  already goes back and forward in the page.
- **The mobile browsers.** VivArcDi patches Vivaldi's desktop interface; the mobile browsers have no
  such interface to patch.

## Theme color per space

Each workspace already has its own color, chosen with **Edit Theme Color…**: see
[Theme color](manual/tab-bar.md#theme-color) in the manual. What is missing is the last look at the colors
on a real screen.

## Auto-hide tab bar

Hide the tab bar with Cmd/Ctrl+S to give the page the whole width. Move the pointer to the left edge
and the bar slides over the page; move away and it hides again. A button or Cmd/Ctrl+S keeps it open.

## Split view by drag

Dragging a link of your folders or a Favorites tile onto an edge of the page already works: see
[Split view by drag](manual/tab-bar.md#split-view-by-drag) in the manual. What is missing is **Pin split**, which
keeps the pair as one pinned row with its own name and icon.

## Command panel

A panel like Arc's Command Bar, opened with a shortcut still to choose. Type an action such as "pin" and
run it on the current tab (Pin, Unpin, Favorite, Pin to folder, Archive, Copy URL, Copy as Markdown
link), switch to an open tab by part of its title, or type a site name and a query to search that site.

## Boosts and Zap

**Boost this site** (Cmd/Ctrl+Shift+B) opens a small panel with a font, a background and a text color
for the site. **Zap** turns the pointer into a picker: click an element to hide it on every page of the
site, also after a restart.

## Annotated screenshots

After Vivaldi's own capture, draw on the picture with an arrow, a box, a pen or text, then copy it with
Cmd/Ctrl+C or save it with Cmd/Ctrl+S.
