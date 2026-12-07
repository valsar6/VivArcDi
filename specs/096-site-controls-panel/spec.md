# 096 Site controls panel with the extensions

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-07 (in chat): Q-2, Q-4 and Q-5 as proposed; Q-3 as proposed, with the native buttons measured in the design phase |
| Amends | [078](../078-url-pill-actions/spec.md) FR-3 (the site-controls button opens this panel, not Vivaldi's site info popup) and FR-4a (every pinned extension gets a button, not one); [093](../093-site-controls-focus/spec.md) keeps its fix for the press of the button |
| Builds on | [081](../081-popup-window/spec.md): the panel is a `PopupWindow` |
| Design | Canvas <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>, artboard "A · Controlli del sito come in Arc"; direction A chosen by Tore on 2026-12-07 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Tore found the sidebar hard to read on 2026-12-07 (screen recording `Registrazione schermo 2026-12-07 alle
18.30.23.mov`): the right end of the address field changes under the pointer, because Vivaldi shows its own
page buttons (QR code, Translate, Install web app, Share) on hover in the same place as ours, and the
extensions have no place where the user can see them all. In Arc, the site-controls button of the address
field opens one panel that holds the page actions, every extension, the site settings and the connection
state. This spec gives VivArcDi that panel, and makes it the home of the extensions: the user runs, pins,
turns off and on, and configures any extension from it.

## User stories

- **US-1.** As a user, I want the right end of the address field to keep the same buttons whatever the
  pointer does, so that I never click a button that moved under it.
- **US-2.** As a user, I want one panel with what I can do on the current page, so that I do not search
  two toolbars for it.
- **US-3.** As a user with several extensions, I want to see them all in that panel and run any of them,
  so that an extension does not need a toolbar of its own.
- **US-4.** As that user, I want to pin the extensions I use most to the address field, so that they are
  one click away.
- **US-5.** As that user, I want to turn an extension off and on from the panel, so that I can stop one
  that slows or breaks a site without opening Vivaldi's extension page.
- **US-6.** As a keyboard user, I want to open, use and close the panel without a pointer.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Right end of the field at rest | The pinned extension of 078 (one), Copy link, Site controls | 078 FR-1, FR-4a |
| Pointer over the field | Vivaldi's own page buttons (QR, Translate, Install web app, Share) appear in the same place | Tore's recording of 2026-12-07; native buttons of `.toolbar-insideinput` |
| Site-controls button | Opens Vivaldi's site info popup, wrapped by `SiteSettingsPopupWindow` | 078 FR-3, 081, 093 |
| Extensions | No list of all extensions in the sidebar; the Extensions toolbar button is dropped by the waves of 074 | 078 Summary |

### After

The right end of the address field shows, in this order: one button for each pinned extension, Copy link,
Site controls. Vivaldi's own page buttons are no longer shown in the field of the tab bar, at rest or on
hover; what they do moves into the panel.

A click on Site controls opens the **site controls panel**, anchored to the button and drawn outside the
sidebar as every `PopupWindow` of 081. From top to bottom:

1. **Page actions**: a row of square buttons with an icon and a short name: **Share**, **QR code**,
   **Translate**. Each one does what Vivaldi's own button does, and opens Vivaldi's own popup or menu
   (Share keeps its submenu). Boost ([024](../024-site-boosts-and-zap/spec.md)) and the two captures of
   [025](../025-annotated-screenshots/spec.md), a portion of the page and the full page, join this row
   when those specs are implemented; they are not shown before.
2. **Extensions**: a grid of four tiles per row, one tile per installed extension, in Vivaldi's order,
   then a **+** tile. A tile shows the icon of the extension; a pinned extension has a small dot on its
   tile; a turned-off extension is shown greyed. A click on a tile opens its menu:
   - **Run**: runs the action of the extension on the active tab, as 078 FR-4 does; its popup opens as
     081 places it. Not offered for a turned-off extension.
   - **Pin to the address field** or **Unpin from the address field**.
   - **Turn off** or **Turn on**.
   - **Options**: opens the options of the extension as Vivaldi does; shown only when it has some.
   The **+** tile opens Vivaldi's extensions page in a new tab.
3. **Site settings**: the permissions of the current site, one row each with its name and its value
   JavaScript, Pop-ups and Sound (read and written with `chrome.contentSettings`) and the ad and tracker
   blocking level (with `vivaldi.contentBlocking`). A click changes the value for the site. Any other
   permission is in "All site settings" (Q-2).
4. **Footer**: the connection state of the page (Secure, Not secure, or the scheme of a local page), and
   a **···** button whose menu holds **Install as app** (when Vivaldi offers it for the page), **Cookies
   and site data** and **All site settings**.

The panel closes on Escape, on a click outside it, when the active tab changes, and after a page action
or Run, which open their own popup. Focus returns to the Site controls button.

Arc and VivArcDi differ on purpose in two points: Arc does not turn extensions off from this panel (Tore
asked for it, 2026-12-07), and Arc's first row has Share, New boost and two captures, of which only
Share exists in VivArcDi today; QR code and Translate take the place of the others for now (Tore,
2026-12-07).

## Requirements

### Functional

- **FR-1.** WHEN the site-controls button of 078 is clicked, THE module SHALL open the site controls
  panel, a concrete `PopupWindow` of 081, anchored to that button. A second click SHALL close it. This
  replaces 078 FR-3; the press handling of 093 stays.
- **FR-2.** THE panel SHALL show the sections Page actions, Extensions, Site settings and Footer, in this
  order, as described in Expected behavior.
- **FR-3.** WHEN a page action is clicked, THE module SHALL run Vivaldi's own action for it (Share, QR
  code, Translate) on the active tab, by the native click of 078 on Vivaldi's own button where one exists
  (Q-3), and SHALL close the panel. IF the native action is not reachable, THEN its button SHALL be
  disabled with a tooltip that says why, and one warning SHALL be logged.
- **FR-4.** WHILE the address field is in the tab bar, THE module SHALL hide Vivaldi's own page buttons
  of that field (QR code, Translate, Install web app, Share) with CSS, without removing them from the DOM,
  so that FR-3 can still use them. The field of the main bar SHALL NOT change.
- **FR-5.** THE Extensions section SHALL list every installed item of type `extension` that
  `chrome.management.getAll` returns, except VivArcDi itself and Vivaldi's component extensions, each as
  a tile with its 32 px icon, its name as `aria-label` and `title`, a dot when it is pinned, and a greyed
  look when it is turned off. The list SHALL be read again each time the panel opens.
- **FR-6.** WHEN a tile is clicked, THE module SHALL open the menu of that extension with the items Run,
  Pin or Unpin, Turn off or Turn on, and Options, as described in Expected behavior.
- **FR-7.** WHEN Run is chosen, THE module SHALL run the action of the extension as 078 FR-4 and FR-4b
  do, and SHALL close the panel.
- **FR-8.** WHEN Pin or Unpin is chosen, THE module SHALL add the extension to the pinned set or remove it,
  and the address field SHALL show or drop its button within one frame. The pinned set SHALL be VivArcDi's own
  list of extension ids in its versioned storage under `chrome.storage.sync` (Q-4); an id whose extension
  is gone SHALL be dropped.
- **FR-9.** WHEN Turn off or Turn on is chosen, THE module SHALL call `chrome.management.setEnabled` for
  that extension, and the tile SHALL show the new state. IF the call fails or the extension cannot be
  turned off (`mayDisable` false), THEN the item SHALL be disabled with a tooltip, and the error logged
  once.
- **FR-10.** WHEN Options is chosen, THE module SHALL call
  `vivaldi.extensionActionUtils.showExtensionOptions` for the extension, so the options open as Vivaldi
  opens them; the item is shown only when the extension has an `optionsUrl`. WHEN the **+** tile is clicked, THE module SHALL open `vivaldi://extensions` in a
  new tab.
- **FR-11.** THE address field SHALL show one button per pinned extension that is turned on, in Vivaldi's
  order, before Copy link. This replaces the single extension of 078 FR-4a; the option `extensionId`
  is removed.
- **FR-12.** THE Footer SHALL show the connection state of the active tab and the ··· menu with Install
  as app (only when Vivaldi offers it for the page), Cookies and site data, and All site settings. Install
  as app and Cookies and site data SHALL use Vivaldi's own actions; All site settings SHALL open Vivaldi's
  settings page of the site in a new tab.
- **FR-13.** THE panel SHALL close on Escape, on a click outside it, when the active tab changes, and
  after FR-3 or FR-7; THEN focus SHALL return to the Site controls button.
- **FR-14.** Every button, tile and menu item SHALL be a `button`, reachable with Tab and the arrow keys
  inside the grid, operable with Enter and Space, with an `aria-label` and a visible focus ring.

### Non-functional

- **NFR-1.** THE panel SHALL open within one frame of the click; the extension list is read with one
  `chrome.management.getAll` call per opening.
- **NFR-2.** In a private window the Extensions section SHALL NOT be shown (an extension may be off
  there and the module cannot tell), and no pinned extension button is drawn, as 078 NFR-3 says.
- **NFR-3.** The panel SHALL use the theme tokens (`--vivarcdi-*`) and be legible in the light and dark
  themes.
- **NFR-4.** The module SHALL take every Vivaldi selector from the catalog, touch `chrome.management` and
  `vivaldi.extensionActionUtils` only through `BrowserExtensions`, and write to storage only the pinned set of Q-4.
- **NFR-5.** The code SHALL be written test-first, as 078 NFR-5 says.
- **NFR-6.** macOS and Debian SHALL behave the same; no code depends on the platform.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the site-controls button is clicked, THE module SHALL open the site controls panel anchored to it, and a second click SHALL close it. | auto: `site controls button toggles the site controls panel` |
| AC-2 | THE panel SHALL show Page actions, Extensions, Site settings and Footer, in this order. | auto: `site controls panel shows its four sections in order` |
| AC-3 | THE Page actions row SHALL hold Share, QR code and Translate, and no Boost or capture button. | auto: `page actions are share, qr code and translate` |
| AC-4 | WHEN a page action is clicked, THE module SHALL press Vivaldi's own button of that action and close the panel. | auto: `page action presses the native button and closes the panel` |
| AC-5 | IF the native button of a page action is missing, THEN its button SHALL be disabled with a tooltip and one warning logged. | auto: `page action without a native button is disabled` |
| AC-6 | WHILE the address field is in the tab bar, Vivaldi's page buttons of that field SHALL be hidden and stay in the DOM; the field of the main bar SHALL keep them. | auto: `native page buttons are hidden in the tab bar field only` |
| AC-7 | THE Extensions section SHALL show one tile per installed extension except VivArcDi and component extensions, then a + tile. | auto: `extensions section lists every user extension` |
| AC-8 | A pinned extension's tile SHALL carry the pinned dot, and a turned-off extension's tile SHALL look greyed. | auto: `extension tile shows pinned and turned off states` |
| AC-9 | WHEN a tile is clicked, THE menu SHALL offer Run, Pin or Unpin, Turn off or Turn on, and Options only when the extension has an options page; Run SHALL NOT be offered for a turned-off extension. | auto: `extension menu offers the items of its state` |
| AC-10 | WHEN Run is chosen, THE module SHALL run the action of the extension and close the panel. | auto: `run in the extension menu runs the action` |
| AC-11 | WHEN Pin is chosen, THE address field SHALL show the extension's button within one frame; WHEN Unpin is chosen, it SHALL drop it. | auto: `pin and unpin update the address field` |
| AC-12 | WHEN Turn off or Turn on is chosen, THE module SHALL call `chrome.management.setEnabled` with the new state and update the tile. | auto: `turn off and on call set enabled` |
| AC-13 | IF `setEnabled` fails or `mayDisable` is false, THEN the item SHALL be disabled with a tooltip and the error logged once. | auto: `an extension that cannot be turned off has a disabled item` |
| AC-14 | WHEN Options is chosen, THE module SHALL call `showExtensionOptions` for the extension; WHEN + is chosen, it SHALL open `vivaldi://extensions` in a new tab. | auto: `options and plus open the extension pages` |
| AC-15 | THE address field SHALL show one button per pinned, turned-on extension, before Copy link, and no `extensionId` option SHALL exist. | auto: `address field shows every pinned extension` |
| AC-16 | THE Footer SHALL show the connection state and a ··· menu with Install as app only when Vivaldi offers it. | auto: `footer shows the connection state and its menu` |
| AC-17 | WHEN Escape is pressed, outside is clicked or the active tab changes, THE panel SHALL close and focus SHALL return to the Site controls button. | auto: `site controls panel closes and returns the focus` |
| AC-18 | Every control of the panel SHALL be reachable and operable with the keyboard and have an `aria-label`. | auto: `site controls panel is operable by keyboard` |
| AC-19 | WHILE the window is private, THE Extensions section and the pinned extension buttons SHALL NOT be shown. | auto: `private window shows no extensions` |
| AC-20 | On the lab with the fixture extension, the panel opens outside the sidebar, lists the extension, turns it off and on, and pins it to the field. | live: `site controls panel manages the fixture extension` |
| AC-21 | On Tore's Vivaldi (macOS), the right end of the field no longer changes on hover, and Share, QR code and Translate work from the panel. | manual |
| AC-22 | On Tore's Vivaldi (macOS), his own extensions are listed, one can be turned off and on, and a pinned one appears in the field. | manual |
| AC-23 | On Debian, AC-21 and AC-22 hold. | manual |

## Out of scope

- Boost (024) and the captures (025): they join the row when their specs are implemented.
- The single-column layout of direction A (hiding Vivaldi's panel bar, the Library button, the space
  dots, the LIVE label of Live Folders): a separate spec.
- Reordering extensions, removing an extension, installing from the Chrome Web Store inside the panel.
- Extension badges (counters) on the tiles.

## Open questions

- [x] **Q-1.** Can `window.html` turn an extension off and on with `chrome.management.setEnabled`?
  Answered by the probe `sidebar-redesign/sonda-estensioni.js`, run by Tore on the lab with the fixture
  extension on 2026-12-07: yes. `setEnabled(id, false)` returned without error and `get` read
  `enabled: false`; `setEnabled(id, true)` brought it back to `true`. The fixture reports
  `mayDisable: true`.
- [x] **Q-2.** How are the Site settings rows read and written? The probe of 2026-12-07 found
  `chrome.contentSettings` in `window.html` with `javascript`, `popups`, `sound`, `cookies`, `images`,
  `location`, `camera`, `microphone`, `notifications`, `clipboard`, `automaticDownloads` and others, and
  the namespaces `vivaldi.contentBlocking` and `vivaldi.sitePermissions`. Proposed answer: the rows are
  JavaScript, Pop-ups and Sound through `chrome.contentSettings`, plus the ad and tracker blocking level
  through `vivaldi.contentBlocking`; the signatures of the two Vivaldi namespaces are measured in the
  design phase. Any other permission is left to "All site settings". **Decided by Tore, 2026-12-07: yes.**
- [x] **Q-3.** Which native buttons give Share, QR code, Translate and Install as app? Proposed answer: the
  buttons Vivaldi draws in `.toolbar-insideinput` (seen in the recording: "Installa … web app",
  "Condividi la pagina", QR, Translate), added to the selector catalog. The probe of 2026-12-07 found no `.UrlBar-AddressField` on the lab,
  so the buttons are not measured yet: a second probe runs in the design phase with the field in the tab
  bar on an `https` page. The namespaces `vivaldi.pageActions`, `vivaldi.pwa`, `vivaldi.utilities` and
  `vivaldi.translateHistory` exist and are the fallback if a native button is missing. QR needs
  `vivaldi.address_bar.show_qr_generator` on: if the button is absent while it is off, the installer of
  014 turns it on.
- [x] **Q-4.** Where is the pinned set kept? The probe of 2026-12-07 found no `setOnToolbar` in
  `vivaldi.extensionActionUtils` (its functions are `executeExtensionAction`, `executeMenuAction`,
  `getExtensionMenu`, `getToolbarExtensions`, `removeExtension`, `showExtensionOptions`,
  `showGlobalError`, `triggerGlobalErrors`), so Vivaldi's toolbar set cannot be written. Proposed answer:
  VivArcDi keeps its own list of pinned extension ids in its versioned storage
  ([037](../037-versioned-storage/spec.md)), under `chrome.storage.sync` so that it follows Vivaldi Sync
  like the workspace settings of [030](../030-workspace-sync/spec.md). An id whose extension is gone is
  dropped. NFR-4 changes accordingly. **Decided by Tore, 2026-12-07: yes.**
- [x] **Q-5.** Options: `vivaldi.extensionActionUtils.showExtensionOptions` exists. Proposed answer: Options
  calls it, so the options open as Vivaldi opens them (a tab or an embedded dialog), and FR-10 uses
  `optionsUrl` only to decide whether the item is shown. **Decided by Tore, 2026-12-07: yes.**

## References

- Tore's recording `Registrazione schermo 2026-12-07 alle 18.30.23.mov` and his Arc screenshot of the site
  controls panel (2026-12-07, thread "Ridisegnare la sidebar e le funzionalità").
- Design canvas: <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>.
- [078](../078-url-pill-actions/spec.md) spike Q-2: `chrome.management.getAll` and
  `vivaldi.extensionActionUtils` work from `window.html`.
