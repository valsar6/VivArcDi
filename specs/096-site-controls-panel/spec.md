# 096 Site controls panel with the extensions

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-07, 22:13 Europe/Rome (in chat): the spec with the amendment that followed the second and third probes (page actions through Vivaldi's APIs, Capture in, Install as app out, site permissions written with `vivaldi.sitePermissions`). Q-2, Q-4 and Q-5 answered as proposed the same day. Q-6 stays open: task T1 answers it. Amended and approved by Tore, 2026-12-08 (in chat), after T1: FR-3, FR-4, FR-8, FR-11, FR-13, FR-15, AC-4b, AC-15, AC-17, AC-21, Q-2, Q-4; Q-6 answered. Amended again by Tore, 2026-12-08 (in chat), after the lab run of T12: FR-3 (Translate from an unknown language), FR-13 and AC-17 (the focus returns to the button only after a keyboard opening). Amended and approved by Tore, 2026-12-08 (in chat): Translate opens Vivaldi's translate dialog (FR-3, FR-4, AC-4b, AC-21); Q-7 and Q-8 answered as proposed. Amended by Tore, 2026-12-28 (in chat): a click on a tile runs the extension with no Run to press, and every extension shows its icon (FR-5, FR-6, FR-7, FR-13, AC-9, AC-10, AC-24, AC-25). Look amended and approved by Tore, 2026-12-28 (in chat): the calm look A, with an island in place of the puzzle for an extension with no icon (Expected behavior, FR-5, FR-10, FR-14, AC-7, AC-14, AC-24b, AC-26, AC-27) |
| Amendment | 2026-12-30, "Faro": a new look and behavior of the panel (FR-2, FR-5, FR-12, AC-2, AC-7, AC-8, AC-14 and AC-16 changed; FR-16 to FR-29 and AC-28 to AC-41 added). See [the amendment](#amendment-of-2026-12-30-faro). Approved by Tore, 2026-12-30, in chat, with Q-9, Q-10 and Q-11 answered as recommended. Asked by Tore, 2026-12-30, in chat: AC-21 to AC-23 are checked by the lab instead of by hand (Linux; no macOS runner). 2026-12-31: VivArcDi's own site data dialog on Linux (FR-30 to FR-35 added, NFR-6 amended, AC-42 to AC-49 added). See [the amendment](#amendment-of-2026-12-31-the-site-data-dialog-on-linux). Approved by Tore, 2026-12-31, in chat |
| Amends | [078](../078-url-pill-actions/spec.md) FR-3 (the site-controls button opens this panel, not Vivaldi's site info popup) and FR-4a (every pinned extension gets a button, not one); [093](../093-site-controls-focus/spec.md) keeps its fix for the press of the button |
| Builds on | [081](../081-popup-window/spec.md): the panel is a `PopupWindow` |
| Design | Canvas <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>, artboard "A · Controlli del sito come in Arc"; direction A chosen by Tore on 2026-12-07. The look of the panel since 2026-12-28: canvas <https://claude.ai/artifact/JFpPj7E9yuE3Qx5jKVsq6s>, artboards "A · Acqua calma" and "A · Stati" |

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

1. **Page actions**: one tinted strip of four equal buttons with an icon and a short name: **Share**, **QR code**,
   **Translate**, **Capture**.
   - **Share** opens the share sheet of the system with the address and title of the page. Where the
     system has none (Debian, Q-6), it opens a small menu with **Copy link** and **Send by email**.
   - **QR code** shows the QR code of the address inside the panel, with a **Copy image** button.
   - **Translate** opens Vivaldi's own translate dialog next to the address field, where the user
     chooses the target language, sets always or never translate for the source language and reads the
     language Vivaldi detected, and then presses **Translate**; the page is not translated before that.
     While the page is translated the button reads **Show original** and reverts it (Q-8).
   - **Capture** opens Vivaldi's own capture, where the user chooses an area or the full page. It needs
     Vivaldi's status bar: while the status bar is hidden or shown as an overlay, the button is disabled
     and its tooltip says so.
   Boost ([024](../024-site-boosts-and-zap/spec.md)) joins this row when its spec is implemented, and
   the captures of [025](../025-annotated-screenshots/spec.md) then replace Vivaldi's capture.
2. **Extensions**: the title with a **+** button at its right, then a grid of six tiles per row, one tile
   per installed extension, in Vivaldi's order. A tile shows the icon of the extension, or a small island
   with a palm when the extension has none; a pinned extension has a small dot under its icon; a
   turned-off extension is shown greyed. A click on a tile runs the action of the extension on
   the active tab, as 078 FR-4 does; its popup opens as 081 places it. A right click on a tile, or a
   click on a turned-off one, which has nothing to run, opens its menu:
   - **Pin to the address field** or **Unpin from the address field**.
   - **Turn off** or **Turn on**.
   - **Options**: opens the options of the extension as Vivaldi does; shown only when it has some.
   The **+** button opens Vivaldi's extensions page in a new tab.
3. **Site settings**: the permissions of the current site, one line each with its icon, its name
   and its value: JavaScript, Pop-ups and Sound, and the ad and tracker blocking level (Ads and trackers). A click changes the value for the site. Any other
   permission is in "All site settings" (Q-2).
4. **Footer**: a tinted band with the connection state of the page (Secure connection, Not secure, or the scheme of a local page), and
   a **···** button whose menu holds **Cookies and site data** and **All site settings**. Install as app
   is not in the panel (Tore, 2026-12-07): it stays in Vivaldi's own menus and commands.

The panel closes on Escape, on a click outside it, when the active tab changes, and after a page action
(except QR code, which shows its code in the panel) or a click that runs an extension, which open their
own popup. It also closes on
a second click of the Site controls button. A panel opened with the keyboard gives the focus to its first
control and returns it to that button after Escape or that second click; a panel opened with the pointer
gives the focus to the panel itself and leaves no focus on the button, so that the bar of the address
field goes back to its size. In every other case the focus stays where it is.

Arc and VivArcDi differ on purpose in two points: Arc does not turn extensions off from this panel (Tore
asked for it, 2026-12-07), and Arc's first row has Share, New boost and two captures; VivArcDi has
Share, QR code, Translate and Vivaldi's capture until 024 and 025 exist (Tore, 2026-12-07).

## Requirements

### Functional

- **FR-1.** WHEN the site-controls button of 078 is clicked, THE module SHALL open the site controls
  panel, a concrete `PopupWindow` of 081, anchored to that button. A second click SHALL close it. This
  replaces 078 FR-3; the press handling of 093 stays.
- **FR-2.** THE panel SHALL show the sections Site, Page actions, Extensions, Site settings and Footer, in this
  order (amended 2026-12-30, "Faro").
  order, as described in Expected behavior.
- **FR-3.** WHEN a page action is clicked, THE module SHALL act on the active tab as follows (Q-3):
  - Share: call `navigator.share` with the title and address of the tab and close the panel; WHERE
    `navigator.share` is missing, open the fallback menu Copy link (the `UrlCopier` of `CopyUrl`) and
    Send by email (a `mailto:` link with the title as subject and the address as body).
  - QR code: call `vivaldi.utilities.generateQRCode(url, "dataurl", tabId)` and show the returned PNG in
    the panel, with Copy image; the panel stays open.
  - Translate: close the panel, then press Vivaldi's native Translate button of the address field with
    the native click of 078, as Capture does with its button; Vivaldi's translate dialog SHALL open
    next to the field and SHALL offer the target language, always or never translate and the detected
    language, before any translation starts. The module SHALL NOT call `translatePage` itself. WHILE the
    tab is translated, the button reads Show original and calls `revertTranslatePage(tabId)` (Q-8).
    Vivaldi reports a page it translated from a language it cannot tell (`und` with
    `unknown_language`) as translated: that case SHALL count as translated, so that Show original is
    offered.
  - Capture: press Vivaldi's `CaptureImages` button with the native click of 078, and close the panel.
    The button is in the DOM only while the status bar is shown (not as an overlay) and no command
    replaces it: WHILE it is missing, Capture is disabled with a tooltip saying that it needs the status
    bar. No preference is written.
  IF the API or the native button an action needs is missing, THEN its button SHALL be disabled with a
  tooltip that says why, and one warning SHALL be logged.
- **FR-4.** WHILE the address field is in the tab bar, THE module SHALL hide Vivaldi's own page buttons
  of that field (`.create-qr-code`, the Translate button, `.PwaInstallButton`) with CSS, without removing
  them from the DOM. The field of the main bar SHALL NOT change. The Translate button has no stable class
  (besides `button-toolbar` it has a UUID that differs between instances: between the two fields and
  between pages), so it is found by a rule recorded in the design. HOW the module hides the Translate
  button SHALL leave its dialog able to open and be seen (Q-7).
- **FR-5.** THE Extensions section SHALL list every installed item of type `extension` that
  `chrome.management.getAll` returns, except VivArcDi itself and Vivaldi's component extensions, in three groups, pinned, then the other turned-on ones, then the turned-off ones (FR-21), each in Vivaldi's order, each as
  a tile with its 24 px icon, or the island of AC-24b when it has none, its name as `aria-label` and `title`, a dot when it is pinned, and a greyed
  look when it is turned off. The list SHALL be read again each time the panel opens.
- **FR-6.** WHEN a tile is right-clicked, or its context menu is asked with the keyboard, or the tile of a
  turned-off extension is clicked, THE module SHALL open the menu of that extension with the items Pin or
  Unpin, Turn off or Turn on, and Options, as described in Expected behavior, and SHALL keep Vivaldi's
  own context menu closed. The same gesture on the tile of the open menu SHALL close it.
- **FR-7.** WHEN the tile of a turned-on extension is clicked, THE module SHALL close the panel and run the
  action of the extension as 078 FR-4 and FR-4b do.
- **FR-8.** WHEN Pin or Unpin is chosen, THE module SHALL add the extension to the pinned set or remove it,
  and the address field SHALL show or drop its button within one frame. The pinned set SHALL be VivArcDi's own
  list of extension ids in its versioned storage under `chrome.storage.sync` (Q-4); an id whose extension
  is not installed SHALL be ignored: it gives no button and stays stored.
- **FR-9.** WHEN Turn off or Turn on is chosen, THE module SHALL call `chrome.management.setEnabled` for
  that extension, and the tile SHALL show the new state. IF the call fails or the extension cannot be
  turned off (`mayDisable` false), THEN the item SHALL be disabled with a tooltip, and the error logged
  once.
- **FR-10.** WHEN Options is chosen, THE module SHALL call
  `vivaldi.extensionActionUtils.showExtensionOptions` for the extension, so the options open as Vivaldi
  opens them; the item is shown only when the extension has an `optionsUrl`. WHEN the **+** button is clicked, THE module SHALL open `vivaldi://extensions` in a
  new tab.
- **FR-11.** THE address field SHALL show one button per pinned extension that is turned on, in Vivaldi's
  order, before Copy link. This replaces the single extension of 078 FR-4a; the option `extensionId`
  is removed with no migration: the button a user sees today is gone until that extension is pinned
  (accepted by Tore, 2026-12-08).
- **FR-12.** THE Site section SHALL show the hostname of the active tab and its connection state, read with
  `vivaldi.sitePermissions.getSecurityInfo`. THE Footer SHALL show **Cookies and site data**
  (`vivaldi.sitePermissions.showSiteDataDialog`) and a ··· menu with All site settings, which opens Vivaldi's
  settings page of the site in a new tab (amended 2026-12-30).
  `vivaldi.sitePermissions.getSecurityInfo`, and the ··· menu with Cookies and site data
  (`vivaldi.sitePermissions.showSiteDataDialog`) and All site settings, which opens Vivaldi's settings
  page of the site in a new tab.
- **FR-15.** THE Site settings rows SHALL read the values of the site with
  `vivaldi.sitePermissions.getOverridesForSite(origin)` (an override wins over the default of
  `chrome.contentSettings`) and write them with `vivaldi.sitePermissions.setSitePermission(origin, "*",
  permission, setting)`, the call Vivaldi's own popup uses; they SHALL NOT write with
  `chrome.contentSettings`, whose rules override the user's choices and whose `clear` removes them for
  every site. The ad and tracker blocking row SHALL read
  `vivaldi.contentBlocking.getEffectiveBlockingCategories` and write
  `vivaldi.contentBlocking.overrideBlockingCategoryForDomain(group, domain, category)` for the group of
  ad blocking, and SHALL then reload the page, as Vivaldi does, so that the new level acts at once.
- **FR-13.** THE panel SHALL close on Escape, on a second click of the Site controls button, on a click
  outside it, when the active tab changes, and after FR-3 or FR-7. WHEN the keyboard opened it and it is
  closed with Escape or with the button, focus SHALL return to the Site controls button; a panel opened
  with the pointer SHALL leave no focus on that button when it closes, and in every other case the module
  SHALL NOT move the focus.
- **FR-14.** Every button, tile and menu item SHALL be a `button`, reachable with Tab and, for the tiles, the
  arrow keys (Left and Right by one, Up and Down by a row of six), operable with Enter and Space, with an `aria-label` and a visible focus ring.

Added by the amendment of 2026-12-30, "Faro":

- **FR-16.** THE Site section SHALL draw the lighthouse of [119](../119-address-bar-icons/spec.md): lit, in the
  theme highlight, with the hostname and "Secure connection"; unlit, in the alert color, with "Not secure".
  WHERE the tab has no web origin, it SHALL be unlit in the text color and read "Vivaldi page", "Local file" or
  the name of the scheme. No lock is drawn.
- **FR-17.** THE panel SHALL be 300 px wide with a 32 px radius, on the theme surface, with no card inside it, and
  SHALL show under its footer two still layers of water as [082](../082-address-edit-popup/spec.md) FR-17 draws
  them. Colors come from `--colorBg`, `--colorFg`, `--colorHighlightBg` and the alert color only.
- **FR-18.** THE JavaScript, Pop-ups and Sound rows SHALL be switches with their value in words. WHEN one
  changes, THE section SHALL show "Reload to apply" with a Reload button.
- **FR-19.** THE Ads and trackers row SHALL be four segments, Off, Light, Strong and Aggressive. A click SHALL
  write that level as FR-15 says and reload the page once. WHERE Vivaldi reports another level, no segment SHALL
  be pressed and the row SHALL read "Custom".
- **FR-20.** WHILE the site has a value of its own for one of the four rows, THE heading SHALL show **Reset**,
  which SHALL remove those values (Q-9).
- **FR-21.** THE turned-off extensions SHALL be behind a button "N turned off", closed at each opening. The arrow
  keys of FR-14 SHALL work across the three groups.
- **FR-22.** WHILE a tile has the pointer or the focus, THE Extensions heading SHALL read the name of the
  extension. The `aria-label` of a tile SHALL add "pinned" or "turned off", and its `title` "right-click for
  options" (Q-10).
- **FR-23.** THE menu of a tile SHALL lie over the panel next to its tile, inside the panel, without moving the
  sections, and SHALL take the focus.
- **FR-24.** WHEN Escape is pressed with a menu or the QR code open, THE module SHALL close that box only and
  focus the control that opened it. A second click on QR code SHALL close the code.
- **FR-25.** IF an action or a change fails, THEN THE panel SHALL say so in a status line (`role="status"`) and
  log it as today. WHEN Copy image succeeds, its button SHALL read "Copied".
- **FR-26.** WHERE a control is disabled, THE panel SHALL show the reason as visible text near it, not only in a
  tooltip.
- **FR-27.** Every focus ring SHALL be drawn inside its control.
- **FR-28.** Tiles and menus SHALL have a 12 px radius; strips and segments SHALL be pills.
- **FR-29.** THE button that opens Vivaldi's extensions page SHALL read **Manage**, in place of the + button.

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
| AC-2 | THE panel SHALL show Site, Page actions, Extensions, Site settings and Footer, in this order. | auto: `site controls panel shows its five sections in order` |
| AC-3 | THE Page actions row SHALL hold Share, QR code, Translate and Capture, in this order, and no Boost button. | auto: `page actions are share, qr code, translate and capture` |
| AC-4 | WHEN Share is clicked, THE module SHALL call `navigator.share` with the tab's title and address; WHERE it is missing, it SHALL open the menu Copy link and Send by email. | auto: `share uses the system sheet or the fallback menu` |
| AC-4a | WHEN QR code is clicked, THE panel SHALL show the image `generateQRCode` returns for the tab's address and stay open. | auto: `qr code shows the generated image in the panel` |
| AC-4b | WHEN Translate is clicked, THE module SHALL close the panel and press Vivaldi's native Translate button, so that Vivaldi's translate dialog opens with the target language, always or never translate and the detected language, and the module SHALL NOT call `translatePage`; WHILE the tab is translated, the button SHALL read Show original and call `revertTranslatePage`. | auto: `translate opens the native translate dialog` |
| AC-4c | WHEN Capture is clicked, THE module SHALL press Vivaldi's `CaptureImages` button and close the panel. | auto: `capture presses the native capture button` |
| AC-5 | IF the API or native button of a page action is missing, THEN its button SHALL be disabled with a tooltip and one warning logged. | auto: `page action without its api is disabled` |
| AC-6 | WHILE the address field is in the tab bar, Vivaldi's page buttons of that field SHALL be hidden and stay in the DOM; the field of the main bar SHALL keep them. | auto: `native page buttons are hidden in the tab bar field only` |
| AC-7 | THE Extensions section SHALL show one tile per installed extension except VivArcDi and component extensions, and a Manage button beside its title. | auto: `extensions section lists every user extension` |
| AC-8 | A pinned extension's tile SHALL carry the pinned dot, and a turned-off extension's tile SHALL look greyed and crossed. | auto: `extension tile shows pinned and turned off states` |
| AC-9 | WHEN the menu of a tile opens, IT SHALL offer Pin or Unpin, Turn off or Turn on, and Options only when the extension has an options page. | auto: `extension menu offers the items of its state` |
| AC-10 | WHEN the tile of a turned-on extension is clicked, THE module SHALL close the panel and run the action of the extension, with no menu; WHEN the tile of a turned-off one is clicked, IT SHALL open the menu. | auto: `a click on an extension tile runs its action` |
| AC-11 | WHEN Pin is chosen, THE address field SHALL show the extension's button within one frame; WHEN Unpin is chosen, it SHALL drop it. | auto: `pin and unpin update the address field` |
| AC-12 | WHEN Turn off or Turn on is chosen, THE module SHALL call `chrome.management.setEnabled` with the new state and update the tile. | auto: `turn off and on call set enabled` |
| AC-13 | IF `setEnabled` fails or `mayDisable` is false, THEN the item SHALL be disabled with a tooltip and the error logged once. | auto: `an extension that cannot be turned off has a disabled item` |
| AC-14 | WHEN Options is chosen, THE module SHALL call `showExtensionOptions` for the extension; WHEN Manage is chosen, it SHALL open `vivaldi://extensions` in a new tab. | auto: `options and manage open the extension pages` |
| AC-15 | THE address field SHALL show one button per pinned, turned-on extension, before Copy link, and no `extensionId` option SHALL exist; a pinned id that is not installed SHALL give no button and stay stored. | auto: `address field shows every pinned extension` |
| AC-16 | THE Footer SHALL show Cookies and site data and a ··· menu with All site settings, and no Install as app. | auto: `footer shows cookies and the menu` |
| AC-16a | THE Site settings rows SHALL read with `getOverridesForSite` and `getEffectiveBlockingCategories`, write with `setSitePermission` and `overrideBlockingCategoryForDomain`, and never write with `chrome.contentSettings`. | auto: `site settings rows use the vivaldi site permission calls` |
| AC-17 | WHEN the keyboard opened the panel and Escape is pressed or the Site controls button is clicked again, THE panel SHALL close and focus SHALL return to that button; WHEN the panel was opened with the pointer, THE focus SHALL NOT stay on that button; WHEN outside is clicked or the active tab changes, THE panel SHALL close and the focus SHALL NOT be moved. | auto: `site controls panel closes and returns the focus` |
| AC-18 | Every control of the panel SHALL be reachable and operable with the keyboard and have an `aria-label`. | auto: `site controls panel is operable by keyboard` |
| AC-19 | WHILE the window is private, THE Extensions section and the pinned extension buttons SHALL NOT be shown. | auto: `private window shows no extensions` |
| AC-20 | On the lab with the fixture extension, the panel opens outside the sidebar, lists the extension, turns it off and on, and pins it to the field. | live: `site controls panel manages the fixture extension` |
| AC-21 | The right end of the field SHALL NOT change under the pointer; Share SHALL hand the title and the address to the share sheet; the QR code SHALL be opaque with a contrast of at least 4.5:1 in light and dark, and Copy image SHALL put a PNG on the clipboard; Translate SHALL open Vivaldi's dialog, translating from it SHALL change the page and Show original SHALL revert it; Capture SHALL open the selection while the status bar is shown and say why it cannot otherwise; Escape SHALL leave a narrow bar narrow and, after a keyboard opening, return the focus. | live: `the address field shows the same buttons under the pointer`, live: `share hands the page to the system or offers copy and email`, live: `the QR code of the panel is legible and can be copied`, live: `translate from the panel changes the page and show original reverts it`, live: `capture opens from the panel and says why it cannot`, live: `escape on the panel leaves the narrow bar as it was` |
| AC-22 | THE panel SHALL list every installed extension; one SHALL be turned off and on, a pinned one SHALL appear in the field and run on a click. | live: `the panel lists every installed extension`, live: `site controls panel manages the fixture extension`, live: `a click on an extension tile runs the extension` |
| AC-23 | WHERE the system has no share sheet, Share SHALL offer "Copy link" and "Send by email", and both SHALL work. | live: `share hands the page to the system or offers copy and email` |
| AC-24 | THE icon of an extension, in a tile and in the pinned button of the address field, SHALL be an icon the extension has: the smallest declared icon that covers the size (match type 1), else the biggest declared one (match type 2), so that no extension with an icon shows the puzzle. Added for issue #651, corrected on 2026-12-28: match type 2 alone finds only smaller icons. | auto: `extension icons match the closest declared size` |
| AC-24a | WHERE an extension declares no icon and its action has one, THE tile and the pinned button SHALL show the icon of the action. | auto: `an extension that declares no icon shows the icon of its action` |
| AC-24b | WHERE an extension has no icon, neither declared nor on its action, THE tile and the pinned button SHALL show a small island with a palm, in the color of the text, and never the puzzle piece of Chromium. | auto: `an extension with no icon shows the island` |
| AC-25 | On a live Vivaldi, a click on the tile of an extension whose only icon is 128 px wide SHALL open its popup, and the tile SHALL show that icon. | live: `a click on an extension tile runs the extension` |
| AC-26 | THE panel SHALL show four page actions and six tiles per row. | auto: `site controls lay out four page actions and six tiles per row` |
| AC-27 | THE panel SHALL be flat: tinted areas and no outlines. | auto: `site controls panel is flat, without outlines` |
| AC-28 | THE Site section SHALL show the hostname, a lit lighthouse with "Secure connection" on a secure page, and an unlit one in the alert color with "Not secure" otherwise. | auto: `the site section shows the host and the state of the connection` |
| AC-29 | WHERE the tab has no web origin, THE Site section SHALL read "Vivaldi page", "Local file" or the name of the scheme, with an unlit lighthouse and no lock. | auto: `a page without a web origin is named` |
| AC-30 | WHEN a permission row is clicked, THE switch SHALL change and a band "Reload to apply" with a Reload button SHALL appear; Reload SHALL reload the tab. | auto: `a changed permission offers a reload` |
| AC-31 | THE Ads and trackers row SHALL show Off, Light, Strong and Aggressive with the current one pressed; a click on another SHALL write it once and reload once. | auto: `the blocking level is chosen in one step` |
| AC-32 | WHILE the site has a value of its own, THE Site settings heading SHALL show Reset, which SHALL remove them. | auto: `reset removes the values of the site` |
| AC-33 | THE turned-off extensions SHALL be behind a "N turned off" button, closed at each opening and absent when there are none. | auto: `turned off extensions are folded` |
| AC-34 | WHILE a tile has the pointer or the focus, THE Extensions heading SHALL read its name; its `aria-label` SHALL say when it is pinned or turned off. | auto: `a tile names its extension and its state` |
| AC-35 | WHEN the menu of a tile opens, IT SHALL lie over the panel next to the tile without moving the sections, with the focus on its first item; Escape SHALL close it alone and focus the tile. | auto: `the extension menu opens next to its tile` |
| AC-36 | WHEN Escape is pressed with a menu or the QR code open, THE panel SHALL stay; a second click on QR code SHALL close the code. | auto: `escape closes the inner box first` |
| AC-37 | IF an action or a change fails, THEN THE panel SHALL say so in a status line; WHEN Copy image succeeds, its button SHALL read "Copied". | auto: `a failed action is told in the panel` |
| AC-38 | WHERE a control is disabled, THE reason SHALL be visible text in the panel. | auto: `a disabled control shows its reason` |
| AC-39 | THE panel SHALL be 300 px wide with a 32 px radius, its menu SHALL not be clipped, and every focus ring SHALL be drawn inside its control. | live: `the lighthouse panel keeps its menu and focus rings inside` |
| AC-40 | In the light and dark themes, every text of the panel SHALL reach 4.5:1 and every icon, switch, turned-off tile and disabled control 3:1. | live: `the lighthouse panel stays readable in light and dark` |
| AC-41 | THE panel SHALL show two still layers of water under its footer, not hit by `elementFromPoint` and without animation. | live: `the lighthouse panel shows still water at its bottom` |

## Out of scope

- Boost (024) and the captures (025): they join the row when their specs are implemented.
- Install as app (Tore, 2026-12-07): Vivaldi's own button is hidden in the tab bar field and the action
  stays in Vivaldi's menus and commands.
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
  **Amended after the third probe (2026-12-07, Tore's lab):** `getOverridesForSite(origin)` returns
  `[{ origin, permission, setting }]` and `setSitePermission(origin, "*", permission, setting)` writes an
  exception that `chrome.contentSettings` also reads; the ad blocking level is the group `ad_blocking`
  (`ad_blocking_1` on the lab), changed with `overrideBlockingCategoryForDomain(group, domain, category)`.
  The rows therefore read and write through `vivaldi.sitePermissions` and `vivaldi.contentBlocking`
  (FR-15), not `chrome.contentSettings`. That `chrome.contentSettings` rules override the user's choices
  is Chromium's documented behavior, not measured here.
  **Corrected after T1 (Tore, 2026-12-08):** a level is not a string beside the group.
  `getEffectiveBlockingCategories(url)` returns `[{ group, selected_category: { blocking_category? } }]`
  and the third argument of `overrideBlockingCategoryForDomain` is an object `{ blocking_category? }`: in
  the group `ad_blocking`, `ad_blocking_1` is Light, `ad_blocking_2` Strong, `ad_blocking_3` Aggressive and
  `{}` is off; with no third argument the exception is removed. The rows stay JavaScript, Pop-ups, Sound
  and the blocking level: no Picture-in-Picture row.
- [x] **Q-3.** Which native buttons give Share, QR code, Translate and Install as app? **Answered by the
  second and third probes (2026-12-07, Tore's lab, field in the tab bar):** QR is `.create-qr-code` only
  while `show_qr_generator` is on, and `vivaldi.utilities.generateQRCode(url, "dataurl", tabId)` returns
  a `data:image/png;base64` string without it; Translate has no stable class, and
  `vivaldi.tabsPrivate.translatePage(tabId, "auto", "it")` and `revertTranslatePage(tabId)` return `true`
  (Vivaldi accepted the request; that the text changes is a manual check); Share is not in the field
  (`SharePageButton` exists only when placed on a toolbar), and `navigator.share` exists on the macOS lab
  (Debian unverified, Q-6); Install is `.PwaInstallButton` (seen on squoosh.app) and leaves the panel;
  Capture is Vivaldi's `CaptureImages` button, in the status bar by default. FR-3 and FR-4 follow these
  results. Earlier proposal, kept for the record: Proposed answer: the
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
  ([037](../037-versioned-storage/spec.md)), under `chrome.storage.sync`. NFR-4 changes accordingly.
  **Decided by Tore, 2026-12-07: yes.** **Amended (Tore, 2026-12-08):** the area stays, but nothing here
  promises that Vivaldi carries it to another computer; that was never shown
  ([030](../030-workspace-sync/spec.md) rejected `chrome.storage.sync` for this reason). An id whose
  extension is not installed is ignored and stays stored, not dropped.
- [x] **Q-5.** Options: `vivaldi.extensionActionUtils.showExtensionOptions` exists. Proposed answer: Options
  calls it, so the options open as Vivaldi opens them (a tab or an embedded dialog), and FR-10 uses
  `optionsUrl` only to decide whether the item is shown. **Decided by Tore, 2026-12-07: yes.**
- [x] **Q-6.** What does Capture do when Vivaldi's status bar is hidden, and does Debian's Vivaldi have
  `navigator.share`? Proposed answer: measured in T1 of the design; if `CaptureImages` is not in the DOM
  with the status bar hidden, Capture runs Vivaldi's capture command instead, and Debian uses the
  fallback menu of FR-3. **Answered (Tore, 2026-12-08), measured by T1 on 2026-12-07 and 2026-12-08**
  (macOS lab 8.3.4191.52, Debian 13.8 container 8.3.4191.35): with the status bar hidden or shown as an
  overlay, `CaptureImages` is not in the DOM and no capture command exists, so Capture is disabled by the
  missing-button rule of FR-3 and no preference is written; `navigator.share` is undefined on Debian and a
  function on macOS, so Debian uses the fallback menu.
- [x] **Q-7.** How does Translate open Vivaldi's dialog while its button is hidden by FR-4? Vivaldi's
  dialog is the `TranslatePopup` of its own UI and the address-field button toggles it (read in the
  bundle of 2026-12-08). Proposed answer: press the native Translate button with `nativeClick`, as
  `SiteSettingsPopupWindow` presses the site info button, and let Vivaldi place its dialog; if the
  dialog is a child of the hidden button and `display: none` keeps it invisible, hide the button so
  that its `.button-popup` stays visible (as the stylesheet already does for `.SiteInfoButton`) or
  adopt the popup with a placer. The design measures it in the lab; if none works, stop for Tore.
  **Answered (Tore, 2026-12-08, in chat): as proposed.**
- [x] **Q-8.** When the tab is already translated, does the button still revert directly, or does it
  open the dialog again? Proposed answer: it still reads Show original and calls
  `revertTranslatePage`, as today; Vivaldi's dialog keeps its own Show original for a translation made
  outside the panel. **Answered (Tore, 2026-12-08, in chat): as proposed.**

## Amendment of 2026-12-30: Faro

Approved by Tore on 2026-12-30, in chat. A `/impeccable critique` of the panel scored it 21/40 with 21 findings: it looked like a
panel of any browser, "Not secure" wore the same closed padlock as "Secure", the blocking level cycled with a
reload at each click, and the rows drew a submenu arrow but changed at once. Tore asked for all 21 to be fixed
and chose mockup **B, "Faro"**, over A, in chat on 2026-12-30:
<https://claude.ai/artifact/3nD8MaTNcCVSySCdpfyxZn>. The mockups are static; nothing below is measured on
Vivaldi. Where the Expected behavior above differs from this section, this section wins.

| | Before | Amended |
|---|---|---|
| Top | Page actions | The site: lighthouse, hostname, connection state (FR-16) |
| Look | 280 px, tinted areas, look "A, Acqua calma" | 300 px, 32 px radius, water at the bottom; the reference look for other panels (FR-17) |
| Permissions | Rows that change on click | Switches, "Reload to apply", Reset (FR-18, FR-20) |
| Blocking | One row that cycles four levels | Four segments, one reload (FR-19) |
| Extensions | Vivaldi's order, all shown, + | Pinned first, turned-off folded, name in the heading, Manage (FR-5, FR-21, FR-22, FR-29) |
| Footer | Connection state and ··· | Cookies and site data and ··· (FR-12) |
| Failures and reasons | Log and tooltips | Visible in the panel (FR-25, FR-26) |

The QR code box, the Share menu and the pages without a web origin are not drawn in the mockups.

### Design record, on approval

`DESIGN.md` (private) adds this panel to the places where the sea appears, the still water to it as to the open
address, and "Not secure" to the states that use the alert color.

### Order of the work

The lighthouse and the water are those of [082](../082-address-edit-popup/spec.md) and
[119](../119-address-bar-icons/spec.md), amended on 2026-12-30: this amendment is implemented after that work
reaches `main`, and reuses its drawings.

### Out of scope of the amendment

A neutral theme built on mockup A: a separate spec, if Tore asks for it.

### Open questions of the amendment

- [x] **Q-9.** How is a permission exception removed? Not measured. **Recommendation:**
  `setSitePermission(origin, "*", permission, "default")`, and for blocking the call without the third argument
  (Q-2); the design measures the first in the lab.
  Answer (Tore, 2026-12-30): as recommended.
- [x] **Q-10.** The actions of a tile stay on right-click and the context-menu key. **Recommendation:** keep it
  so, with the name in the heading and the hint in the tooltip, and no extra button on each tile.
  Answer (Tore, 2026-12-30): as recommended.
- [x] **Q-11.** Does the turned-off group remember that it was opened? **Recommendation:** no, closed at each
  opening, so nothing new is stored.
  Answer (Tore, 2026-12-30): as recommended.

## Amendment of 2026-12-31: the site data dialog on Linux

Approved by Tore, 2026-12-31, in chat ("vai con la 2, la parte di UI falla disegnare a impeccable. prepara dei
TDD per assicurarti che su linux funzioni tutto"). Issue #747.

On Linux a click on **Cookies and site data** of the Footer showed nothing: `vivaldi.sitePermissions.showSiteDataDialog`
calls back with no argument and no `runtime.lastError`, and opens no window. Measured on the GitHub lab on
2026-12-30, Vivaldi 8.3.4191.69 and snapshot 8.4.4255.6, under Xvfb with and without a window manager: Vivaldi's
own site info popup does the same on its "Manage On-Device Site Data" button, Vivaldi without VivArcDi does the
same on the API, and `xwininfo -root -tree` shows the same windows before and after (not even a 1x1 one). Vivaldi's
binary calls Chromium's `PageSpecificSiteDataDialog` controller, which on Linux creates no native window. The
same data is reachable on Linux: `vivaldi.sitePermissions.getSiteData(tabId)` returns `cookieCount`,
`storageCount`, `thirdPartyCookiesAllowed`, `cookieSetting` and `totalSize` (`totalSize` stayed 0 with 10 kB of
local storage), `chrome.browsingData.remove` takes an `origins` list, and `vivaldi://settings/content/siteData`
("On-device site data") opens. Measured on 2026-12-31 (run 52866320747): with 3 cookies and local and session
storage, `getSiteData` returns 3 and 2; after `chrome.browsingData.remove({ origins: [origin] }, …)` the
cookies, local storage and session storage are empty at once, `getSiteData` reports zero only after the tab
reloads, and a failed `getSiteData` for an unknown tab reports "Tab not found".

Where the Expected behavior above differs from this section, this section wins.

### Requirements of the amendment

- **FR-30.** WHERE `navigator.platform` starts with "Linux", WHEN **Cookies and site data** of the Footer is
  chosen, THE module SHALL open VivArcDi's own site data dialog inside the panel and SHALL NOT call
  `vivaldi.sitePermissions.showSiteDataDialog`; on every other platform it SHALL call `showSiteDataDialog` as
  before. WHERE the tab has no web origin (`http` or `https`), the Linux dialog SHALL NOT open and the status
  line SHALL say "Not available on this page".
- **FR-31.** THE dialog SHALL cover the panel, rounded like it, and SHALL show a **Back** button, the title
  **Cookies and site data**, the hostname of the page, and two rows, **Cookies** and **Storages**, with the
  counts `vivaldi.sitePermissions.getSiteData(tabId)` returns. WHILE the counts are read, the values SHALL read
  "…" and Clear SHALL be off with the visible reason "Reading the site data…". WHERE both counts are zero,
  Clear SHALL be off with the visible reason "Nothing stored for this site.". IF the read fails, the dialog's
  status line SHALL say "Could not read the site data", the failure SHALL be logged, and Clear SHALL be off
  with that reason.
- **FR-32.** THE dialog SHALL show **Clear site data**. WHEN it is clicked, THE module SHALL call
  `chrome.browsingData.remove` with `origins: [the origin of the page]` and `cookies`, `localStorage`,
  `indexedDB`, `cacheStorage`, `serviceWorkers`, `fileSystems` and `webSQL` true, so that only that origin is
  cleared (cookies go for the whole registrable domain, as Chromium documents). WHILE the call runs, the
  button SHALL read "Clearing…" and ignore clicks. WHEN it succeeds, the
  status line SHALL read "Site data cleared", the tab SHALL reload, both counts SHALL read 0, and Clear SHALL
  be off with the reason "Nothing stored for this site.". IF it fails, the status line SHALL say "Could not
  clear the site data", the failure SHALL be logged, and Clear SHALL work again. WHERE `chrome.browsingData.remove`
  is missing, Clear SHALL be off with the visible reason "Not available in this Vivaldi".
- **FR-33.** THE dialog SHALL show **All site data**, which opens `vivaldi://settings/content/siteData` in a
  new tab.
- **FR-34.** WHEN Escape is pressed with the dialog open, or Back is clicked, or **Cookies and site data** is
  clicked again, THE dialog SHALL close, the panel SHALL stay, and the focus SHALL return to **Cookies and site
  data**. Opening the dialog SHALL give the focus to Back.
- **FR-35.** Every control of the dialog SHALL be a button, reachable with Tab and operable with Enter and
  Space, with an `aria-label`; every focus ring SHALL be drawn inside its control. THE dialog SHALL draw the
  two still layers of water of FR-17 at its bottom, behind its controls, without animation and without taking
  the pointer, and its text and icons SHALL reach the contrast of AC-48 in the light and dark themes.
- **NFR-6 (amended).** macOS and Windows SHALL behave the same. The only code that depends on the platform is
  the choice of FR-30: on Linux, where Vivaldi's dialog creates no window, VivArcDi opens its own dialog;
  elsewhere it calls Vivaldi's.
- **NFR-7.** Every call to `vivaldi.sitePermissions.getSiteData` and `chrome.browsingData.remove` SHALL go
  through `BrowserSiteSettings`.

### Acceptance criteria of the amendment

| ID | Criterion | Check |
|---|---|---|
| AC-42 | WHERE the platform is Linux, a click on Cookies and site data SHALL open VivArcDi's dialog in the panel and SHALL NOT call `showSiteDataDialog`; elsewhere it SHALL call `showSiteDataDialog`. WHERE the page has no web origin on Linux, the status line SHALL say "Not available on this page" and the dialog SHALL NOT open. | auto: `cookies and site data opens our dialog on Linux` |
| AC-43 | THE dialog SHALL show Back, the title, the hostname, and the Cookies and Storages counts from `getSiteData(tabId)`, with the reading, empty and failed states of FR-31. | auto: `site data dialog shows the cookies and storages of the site` |
| AC-44 | WHEN Clear site data is clicked, THE module SHALL call `chrome.browsingData.remove` with the origin of the page and the seven data types of FR-32, reload the tab, show zero for both counts and "Site data cleared", leave Clear off with its reason, and handle the running, failed and missing-API states of FR-32. | auto: `clear removes the data of the site` |
| AC-45 | WHEN All site data is clicked, THE module SHALL open `vivaldi://settings/content/siteData` in a new tab. | auto: `all site data opens Vivaldi's on-device site data page` |
| AC-46 | Escape, Back and a second click on Cookies and site data SHALL close only the dialog, returning the focus to Cookies and site data; opening SHALL focus Back. | auto: `escape closes the site data dialog first` |
| AC-47 | On the lab on Linux, with a cookie and local storage on the page, the dialog opens, shows the counts, clears them, reloads the page and shows the empty state; Escape closes only the dialog. | live: `the site data dialog clears the data of the site` |
| AC-48 | In light and dark, every text of the dialog SHALL reach 4.5:1 and every icon 3:1. | live: `the lighthouse panel stays readable in light and dark` |
| AC-49 | THE dialog SHALL show two still water layers at its bottom, not hit by `elementFromPoint` and without animation. | live: `the lighthouse panel shows still water at its bottom` |

## References

- Tore's recording `Registrazione schermo 2026-12-07 alle 18.30.23.mov` and his Arc screenshot of the site
  controls panel (2026-12-07, thread "Ridisegnare la sidebar e le funzionalità").
- Design canvas: <https://claude.ai/artifact/8S6zmitonFsiBBPUjgbqg1>.
- [078](../078-url-pill-actions/spec.md) spike Q-2: `chrome.management.getAll` and
  `vivaldi.extensionActionUtils` work from `window.html`.
