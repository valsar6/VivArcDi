# 078 Address field actions

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-28. Scope note: parts A (site controls), B (copy link) and C (extension shortcut) are approved with design and tasks. Part C was approved after the spike of Q-2 proved it feasible (Tore, 2026-11-28); its priority is second, after site controls. |
| Amendment | Q-7 and Q-8 (issue #334, narrow bar click), 2026-11-30: **approved by Tore, 2026-11-30** (Q-7 yes, option A; Q-8 option 1, the keyboard is not covered). See [Amendment Q-7](#amendment-q-7-the-buttons-take-a-mouse-press-without-focus). |
| Amendment 2 | Q-9 (extensions not pinned to the toolbar), 2026-12-05: **approved by Tore, 2026-12-05**. See [Amendment Q-9](#amendment-q-9-only-a-pinned-extension-gets-the-shortcut). |
| Amended by | [093 Site controls open the site info](../093-site-controls-focus/spec.md) (2026-12-06): the first-guess selector `addressFieldBox` with `:last-child` is superseded by `:not(:first-child)` (FR-4), so our info button of 082 in the field does not break the parent of the group. |
| Amended by | [096 Site controls panel](../096-site-controls-panel/spec.md) (approved by Tore 2026-12-07; these rows amended with his agreement, 2026-12-08): the site-controls button opens the 096 panel, not Vivaldi's site-info popup (FR-3, AC-5, AC-6, AC-24, AC-25); every pinned, turned-on extension gets a button (FR-4, FR-4a, FR-5, FR-9, FR-11, FR-12, the option `extensionId`, AC-15 to AC-17, AC-19, AC-26 to AC-29); the pins are stored (NFR-3, AC-14). Expected behavior and Out of scope read accordingly. The old text stays, marked where it stands. |
| Implemented | |
| Extends | [074](../074-toolbar-waves/spec.md): the `AddressField` that lives in the tab bar. Reuses the `CopyUrl` module (`src/modules/copyurl`). |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In Arc, the address "pill" at the top of the sidebar shows a few small icons at its right: the lightning
bolt of a pinned extension, a copy-link icon and a site-controls (sliders) icon. Tore decided on
2026-11-28 to have the same in VivArcDi's sidebar, in the address field that lives in the tab bar
(`AddressField`, with the Back, Forward and Reload row above it, see [074](../074-toolbar-waves/spec.md)).
If Vivaldi's preferences cannot give them, a new spec builds them: this is that spec.

Measured on the lab (Vivaldi 8.3.4191.47, 2026-11-28), Vivaldi cannot give them:

- The field is `div.UrlBar-AddressField[data-name=AddressField]` (there is no `.UrlBar` class) with three
  children: a left `div.toolbar.toolbar-small.toolbar-insideinput` that holds `SiteInfoButton` (22x22,
  title "Informazioni sul sito", the native site-info popup), `div.UrlBar-UrlFieldWrapper` with the input,
  and a right `div.toolbar.toolbar-small.toolbar-insideinput`. In the tab bar field the right one holds
  `div.pageload` and `div.BookmarkButton` (23x22); in the field of the main bar it is empty. No button
  for extensions, copy link or QR is visible.
- The address field is in the tab bar only when the toolbar lists say so; by default it is in
  `.toolbar-mainbar.toolbar-addressbar`, where a second `.UrlBar-AddressField` exists. Everything of this
  spec is about the field inside `.toolbar-tabbar-before` or `.toolbar-tabbar-after`.
- `vivaldi.address_bar.show_qr_generator` (default false, "visibility of QR button") turned on added
  nothing on a `file://` tab. Not verified on an `http(s)` page.
- `prefs_definitions.json` has no `copy` or `page_actions` key under `vivaldi.address_bar`. Related
  keys: `extensions.render_in_dropdown` (false), `hidden_extensions` (ids whose button is hidden),
  `show_all_toggle`, `show_hidden_toggle`, `show_pwa_install` (true), `show_full_url`, `cutcopy_encoded`.
- The `Extensions` toolbar button renders a `.toolbar-extensions` container (empty in the lab, which has
  no extension). The waves of 074 drop it, so extensions have no toolbar access in the sidebar.

What the code does today:

- `CopyUrl` (`src/modules/copyurl/CopyUrl.ts`) copies the address of the active tab on
  Cmd/Ctrl+Shift+C, through `UrlCopier.copyActive()` and a `Toast` ("Copied" / "Copy failed"). It has
  no button.
- Nothing in `src/` calls `chrome.management` or `vivaldi.extensionActionUtils`: `ModuleContext` offers
  `tabs`, `bookmarks`, `runtime` (messages and windows) and `windows`, no extension API. The spike of
  Q-2 (below) measured what `window.html` reaches.
- The selector catalog (`src/selectors/8.1.json`) has `addressField` (`input.UrlBar-UrlField`) but no
  selector for `.toolbar-insideinput` or `SiteInfoButton`.

## User stories

- **US-1.** As a user, I want a copy-link icon in the address field, so that I copy the address of the
  tab with one click, as in Arc.
- **US-2.** As a user, I want a site-controls icon in the address field, so that I open the permissions
  and settings of the site from where the address is.
- **US-3.** As a user, I want a shortcut to one extension in the address field, so that I use it
  without a toolbar that the sidebar no longer has.

## Expected behavior

At the right of the address field of the tab bar (in its right container, after the bookmark button),
VivArcDi draws up to three small icon buttons, in this order: extension shortcut, copy link, site
controls. Each is independent: one that cannot work in
this window is not drawn, and the others stay. The buttons do not change the size of the field, appear
again if Vivaldi rebuilds the field, and are drawn in the colors of the theme, light or dark.

- Copy link copies the address of the active tab and confirms it briefly.
- Site controls opens Vivaldi's own site-info popup of the active tab. The popup stays anchored at the
  native button, which is at the left of the field. On `chrome://vivaldi-webui/startpage` the native
  button is internal and nothing opens.
- Extension shortcut shows the icon of one extension and runs its action, with its popup if it has one
  (part C). It is the first visible extension of Vivaldi's toolbar, unless an option names another.
  It needs the native `Extensions` item in the navigation toolbar: without it nothing is drawn.

Superseded by [096](../096-site-controls-panel/spec.md): Site controls opens the site controls panel, and every pinned, turned-on extension has its own
button, drawn also without its native toolbar button.

## Requirements

### Functional

- **FR-1.** WHILE `AddressField` is in the tab bar, THE module SHALL draw the buttons of this spec at
  the right `.toolbar-insideinput` container of the field, after the bookmark button, each as a
  `button` element. The module SHALL act only on the `AddressField` inside `.toolbar-tabbar-before` or
  `.toolbar-tabbar-after`, never on the one of the main bar.
- **FR-2.** WHEN the copy-link button is clicked, THE module SHALL copy the address of the active tab
  with the `UrlCopier` of `CopyUrl`, and show the confirmation of `CopyUrl` ("Copied", or "Copy
  failed" with the error logged). It SHALL NOT copy in a second way.
- **FR-3.** WHEN the site-controls button is clicked, THE module SHALL open Vivaldi's site-info popup
  by dispatching the sequence `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click` (bubbling,
  composed, button 0) on the `button` inside the native `SiteInfoButton`, with the same helper as the
  extension shortcut (FR-4); a plain `click()` opens nothing and SHALL NOT be used. It SHALL NOT build
  its own popup.
  Superseded by [096](../096-site-controls-panel/spec.md) FR-1: the button opens the site controls panel. Vivaldi's site-info popup is opened by the info icon of [082](../082-address-edit-popup/spec.md).
- **FR-4.** WHERE an extension shortcut is enabled and an extension is chosen, WHEN its button is
  clicked, THE module SHALL run the action of that extension on the active tab, by dispatching the
  sequence `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click` (bubbling, composed, button 0) on
  the native button of that extension in `.toolbar-extensions`, so that a popup opens in Vivaldi's own
  `div.extension-popup`. A plain `click()` does nothing and SHALL NOT be the only means.
  Amended by [096](../096-site-controls-panel/spec.md) FR-7 and FR-11: "an extension is chosen" reads as a pinned, turned-on extension, or the one whose Run is chosen in the panel.
- **FR-4a.** The chosen extension SHALL be the one named by the option `extensionId` if it is in the
  toolbar and visible; otherwise the first extension that `vivaldi.extensionActionUtils.getToolbarExtensions`
  lists with `visible` true. Its button SHALL show the icon `chrome://extension-icon/<id>/16/0` (or the
  32 px one on a dense screen) and the tooltip of the extension (`badgeTooltip`, else its name).
  Superseded by [096](../096-site-controls-panel/spec.md) FR-8 and FR-11: one button per pinned, turned-on extension, in Vivaldi's order, and no `extensionId`. The icon and tooltip rule stays.
- **FR-4b.** IF the native button of the chosen extension is gone when the button is clicked and its
  action has no popup, THEN THE module SHALL call
  `vivaldi.extensionActionUtils.executeExtensionAction(id, windowId)` with the id of the current window;
  it SHALL NOT call it for an action with a popup (it opens nothing).
- **FR-5.** IF the native element a button depends on is missing (the `SiteInfoButton`, or for the
  extension shortcut the `.toolbar-extensions` button of the chosen extension), or the API it needs is
  not reachable (`chrome.management`, `vivaldi.extensionActionUtils`), THEN THE module SHALL NOT draw
  that button, and SHALL log one warning naming the cause. On the start page the native button is present
  but opens nothing; that is not detected. No extension at all is not a warning: nothing
  is drawn.
  Amended by [096](../096-site-controls-panel/spec.md): the extension button no longer depends on the native button of `.toolbar-extensions`, and its absence logs nothing at drawing time; the click follows FR-4 and FR-4b. The rest stays.
- **FR-6.** WHEN Vivaldi replaces the address field or its container, THE module SHALL draw the buttons
  again within one frame, with `KeptElement`, once per button.
- **FR-7.** WHILE the active tab has no copyable address (a new tab, an empty address), THE copy-link
  and site-controls buttons SHALL be disabled, not hidden, so that the field does not change.
- **FR-8.** Each button SHALL have an `aria-label` and a `title`, reachable by keyboard (Tab, Enter and
  Space), and SHALL show a visible focus ring.
- **FR-9.** Each button SHALL be enabled in the options of the module (`copyLink`, `siteControls`,
  `extensionShortcut`), by default as Q-1 recommends, and a disabled one is not drawn. All three are on by default; the
  extension shortcut draws nothing while the window has no visible extension. A fourth option,
  `extensionId` (string, default empty), names the extension of the shortcut; empty means the first
  visible one.
  Amended by [096](../096-site-controls-panel/spec.md) FR-11: the option `extensionId` is removed; `extensionShortcut` says whether the field draws extension buttons, and it draws none until one is pinned.

### Non-functional

- **NFR-1.** No button SHALL change the width or height of the address field or of the row it is in
  (the room for the buttons is taken from the input, which already grows). The live check compares the
  sizes with the group shown and with the group `display: none`.
- **NFR-2.** The buttons SHALL use the colors of the theme tokens (`--vivarcdi-*`), and be legible in the
  light and the dark theme.
- **NFR-3.** The module SHALL write nothing to storage, in any window; it has no stored data. It SHALL
  be allowed in private windows only where `CopyUrl` is (`privateWindows = 'allowed'`), and the
  extension shortcut SHALL NOT be drawn in a private window (an extension may be off there, and the
  module cannot tell).
  Amended by [096](../096-site-controls-panel/spec.md) FR-8 and NFR-4: the module writes one thing, the pinned set in `chrome.storage.sync`, and none in a private window.
- **NFR-4.** The module SHALL import `core/` and `shared/` only, take every selector from the
  catalog, and have a `src/styles` file listed in `src/config.json`.
- **NFR-5.** The code SHALL be written test-first: each `auto:` test of this spec is written and seen
  to fail before the code that makes it pass; a `live:` scenario is written before the feature it
  proves.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHILE `AddressField` is in the tab bar, THE module SHALL draw the copy-link and site-controls buttons in the right container of the field. | auto: `address buttons are drawn at the right of the field` |
| AC-2 | WHEN the copy-link button is clicked, THE module SHALL copy the address of the active tab and show "Copied". | auto: `copy button copies the active address and confirms` |
| AC-3 | IF copying fails, THEN THE module SHALL show "Copy failed" and log the error. | auto: `copy button reports a failure` |
| AC-4 | WHEN the copy-link button is clicked on a lab Vivaldi, THE clipboard SHALL hold the address of the active tab. | live: `copy button puts the address in the clipboard` |
| AC-5 | WHEN the site-controls button is clicked, THE module SHALL dispatch the pointer sequence on the native `SiteInfoButton` button. Superseded by [096](../096-site-controls-panel/spec.md) FR-1: the click opens the site controls panel and the native button receives nothing; without the native button the action does nothing. | auto: `site controls opens its window and sends the native button nothing` (renamed from `site controls forwards the click to the native button`) |
| AC-6 | WHEN the site-controls button is clicked on a lab Vivaldi, THE site-info popup SHALL open. Superseded by [096](../096-site-controls-panel/spec.md) AC-1: the button no longer opens Vivaldi's popup. | none (the live scenario `site controls opens the site info popup` is removed) |
| AC-7 | IF the native `SiteInfoButton` is missing, THEN THE site-controls button SHALL NOT be drawn and one warning SHALL be logged. | auto: `site controls is not drawn without the native button` |
| AC-8 | WHEN Vivaldi replaces the address field, THE buttons SHALL be drawn again within one frame, once each. | auto: `address buttons come back after a re-render` |
| AC-9 | WHEN Vivaldi rebuilds the toolbar on a lab Vivaldi (a wave of 074 is chosen), THE buttons SHALL be there, once each. | live: `address buttons survive a toolbar rebuild` |
| AC-10 | WHILE the active tab has no address, THE copy-link and site-controls buttons SHALL be disabled and stay in place. | auto: `address buttons are disabled without an address` |
| AC-11 | THE buttons SHALL NOT change the size of the address field (measured with the group shown and with the group `display: none`). | live: `address buttons keep the field size` |
| AC-12 | EACH button SHALL have an `aria-label`, a `title` and be reachable and activated by keyboard. | auto: `address buttons are labelled and keyboard reachable` |
| AC-13 | A button turned off in the options SHALL NOT be drawn. | auto: `a disabled address button is not drawn` |
| AC-14 | THE module SHALL write nothing to storage. Amended by [096](../096-site-controls-panel/spec.md) NFR-4: except the pinned set, written when the user pins or unpins in the panel. | auto: `address buttons write nothing to storage but the pinned set` (renamed from `address buttons write nothing to storage`) |
| AC-15 | WHERE the extension shortcut is enabled and an extension is in the toolbar, THE module SHALL draw its button and, on a click, dispatch the pointer sequence on the native button of that extension. Amended by [096](../096-site-controls-panel/spec.md) FR-11: "an extension is in the toolbar" reads "an extension is pinned in the panel and turned on", whatever Vivaldi's toolbar says; the click opens its window of [081](../081-popup-window/spec.md), which presses the native button. | auto: `extension shortcut runs the action of its extension` (renamed from `extension shortcut runs the chosen action`) |
| AC-16 | IF `chrome.management`, `vivaldi.extensionActionUtils` or the native `.toolbar-extensions` button is not reachable, THEN THE extension shortcut SHALL NOT be drawn and one warning SHALL be logged. Amended by [096](../096-site-controls-panel/spec.md): a missing native `.toolbar-extensions` button no longer hides the shortcut and logs no warning here; the missing API still does. | auto: `extension shortcut is not drawn without the extension API` |
| AC-17 | WHERE the lab Vivaldi has an extension installed, THE extension shortcut SHALL run its action, first without a popup and then, once the extension gives it one, with a popup that opens in Vivaldi's own popup. Amended by [096](../096-site-controls-panel/spec.md) FR-8: the scenario pins the fixture extension through the panel first. | live: `extension shortcut opens the extension action` |
| AC-18 | THE icons SHALL look like Arc's in the light and the dark theme, and sit well in the field. | manual |
| AC-19 | THE extension shortcut SHALL show the extension named by `extensionId`, else the first visible one, with its icon and tooltip. Superseded by [096](../096-site-controls-panel/spec.md) FR-8 and FR-11: the field shows every pinned, turned-on extension, in Vivaldi's order, each with its icon and tooltip; there is no `extensionId`. | auto: `extension shortcut shows the icon and tooltip of each pinned extension` (renamed from `extension shortcut shows the first visible extension`) |
| AC-20 | IF the native button is gone at the click, THEN THE module SHALL call `executeExtensionAction` with the window id, which runs an action without a popup; for an action with a popup it runs nothing and the module only logs a warning. | auto: `extension shortcut falls back to the extension action only without a popup` |
| AC-21 | THE extension shortcut SHALL NOT be drawn in a private window. | auto: `extension shortcut is not drawn in a private window` |

AC-15 to AC-17 and AC-19 to AC-21 belong to part C. AC-18 is the one manual check for all three icons.

## Amendment Q-7: the buttons take a mouse press without focus

Amendment of 2026-11-30 (Q-7 and Q-8), **approved by Tore, 2026-11-30**. The source is issue #334: with a real pointer, our buttons do nothing in a narrow
bar.

### The problem, as measured

Lab Vivaldi 8.3.4191.47, address field in the left tab bar, real pointer through `driver.click`; Tore reproduced it
on his machine at about 243 px.

- A click on one of our buttons (`data-vivarcdi-address-action`, for example `siteControls`) fails when the bar is
  narrower than about 360 px: it fails at 243, 270, 300 and 330 px and works at 360 px; the flip is between 331 and
  360 px (not measured more finely). The `click` handler of `AddressButton` never runs, so `SiteControlsAction.run`
  is never called and the native popup does not open (`aria-expanded` stays `false`).
- The cause: `pointerdown` and `mousedown` hit our button; Vivaldi's address field takes `focus-within` and its CSS
  goes from `min-width: 100%` to `min-width: 348px`. The field is wider than the narrow sidebar, so our buttons slide
  right before `mouseup` (at 243 px a button went from x 252 to x 369, +117 px). `mouseup` and `click` land on another
  element (`INPUT.UrlBar-UrlField` at 243, a button that is not ours at 330, `DIV.UrlBar-AddressField`), and the
  browser sends no `click` to our button.
- Focus alone is enough: a script `.focus()` gives the same shift. Hover alone does not.
- The native side is fine: a synthetic native sequence (`NativeClick`) opens the popup at all widths and the popup is
  visible. The `FloatingPopup` of [080](../080-address-popups-escape-sidebar/spec.md) is not involved.

Not measured: the extension shortcut (part C) at narrow widths. It shares the group and the `AddressButton`, so it
very probably has the same defect; the live scenario of AC-24 measures it.

### The candidate fix, as tested

Injected in the lab, repo untouched: `preventDefault()` on `mousedown` of our buttons, so a mouse press does not give
them focus and the field does not widen. A real click then opened the popup at 243, 330 and 345 px.

Inferred, not measured: the group needs no other change; after the popup opens, focus moves into the popup and the
field may widen to 348 px anyway, which does not matter once the popup is open.

### Requirement

- **FR-10.** WHEN a mouse button is pressed on a button of the group, THE module SHALL cancel the default action of
  the `mousedown` (so the button does not take focus), and the `click` that follows SHALL still run the action of the
  button, at any width of the bar. The keyboard (Tab, Enter, Space) SHALL work as before.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-22 | WHEN a mouse button is pressed on a button of the group, THE module SHALL cancel the default of the `mousedown`. | auto: `address buttons do not take focus on a mouse press` |
| AC-23 | WHEN a button of the group is clicked, or activated with Enter or Space, THE action SHALL still run once. | auto: `address buttons still run their action after a mouse press and from the keyboard` |
| AC-24 | WHEN the bar is 243 px or 330 px wide and a button is pressed with a real pointer, THE popup of the site controls and the popup of the extension shortcut SHALL open. Amended by [096](../096-site-controls-panel/spec.md) FR-1: for the site controls it is the 096 panel that SHALL open; the scenario pins the fixture extension first. | live: `address buttons open their popup with a narrow bar` |
| AC-25 | WHEN Tore clicks the site controls and the extension shortcut in a narrow bar on his own machine, THE popups SHALL open. Amended by [096](../096-site-controls-panel/spec.md): the site controls open the 096 panel, and the shortcut is that of a pinned extension. | manual |

The live scenario sets the bar to each width, clicks with the real pointer and checks `aria-expanded` and the popup
(`.SiteInfo.button-popup`, `div.extension-popup`); the extension part needs `--extension` as in AC-17.

### Alternatives

| | Option | State |
|---|---|---|
| A | `preventDefault()` on `mousedown` of our buttons (recommended) | Tested: opens at 243, 330 and 345 px |
| B | Run the action on `pointerdown` | Not tested; changes the click semantics (no cancel by moving away) and the native popup may close on the `pointerup` |
| C | Give the group `min-width` or `flex: none` so it does not slide | Not tested; the field still overflows, the buttons may stay under the pointer but the layout changes |

Recommendation: A. It is the smallest change, it is measured, and it keeps the click semantics.

### Open questions of this amendment

- [x] **Q-7.** Approve the amendment and option A? Recommendation: yes, as measured above.
  **Answered (Tore, 2026-11-30):** yes, the amendment and option A (`preventDefault` on `mousedown`).
- [x] **Q-8.** The keyboard path: Tab to a button still gives it focus, so the field still widens to 348 px and the
  buttons slide, and an Enter on a focused button did not open the popup even at 360 px (not verified: the key
  delivery of the lab, or a real defect). Recommendation: accept it as a known limit of this amendment, say so in the
  PR, and open a follow-up issue that measures Enter and Space with real key events and, if it is a defect, fixes it
  in its own change. Alternative: widen the amendment to the keyboard now (more work, more unknowns).
  **Answered (Tore, 2026-11-30):** option 1, as recommended: the keyboard path is a known limit, a separate follow-up
  issue measures Enter and Space with real key events, and this amendment does NOT cover the keyboard.

## Amendment Q-9: only a pinned extension gets the shortcut

Amendment of 2026-12-05, **approved by Tore, 2026-12-05**. It changes FR-4a.

### The problem

Read from the Vivaldi 8.4.4250.3 package, not run: Vivaldi draws the button of an extension only when
`isOnToolbar` is true. FR-4a looks at `visible` alone, so it can choose an extension that has no native
button. FR-5 then draws no shortcut, even when a later extension is pinned.

### Requirement

- **FR-11.** WHERE `getToolbarExtensions` reports `isOnToolbar` false for an extension, THE module
  SHALL NOT choose it, even when `extensionId` names it: the choice falls to the first extension that
  is visible, enabled and not reported as unpinned.
  Superseded by [096](../096-site-controls-panel/spec.md) FR-8 and FR-11: `isOnToolbar` is not read; the pins of the panel decide.
- **FR-12.** WHERE `getToolbarExtensions` reports no `isOnToolbar`, THE module SHALL choose as FR-4a
  says.
  Superseded by [096](../096-site-controls-panel/spec.md) FR-8 and FR-11: there is no choice to make, whatever Vivaldi reports.
- **FR-13.** THE module SHALL NOT pin or unpin an extension.
  Amended by [096](../096-site-controls-panel/spec.md): it still holds for Vivaldi's toolbar; the pins of 096 are VivArcDi's own list.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-26 | WHEN the first or the named extension is reported as not pinned, THE shortcut SHALL show the first pinned one. Superseded by [096](../096-site-controls-panel/spec.md) FR-11: Vivaldi's toolbar pinning is ignored; an extension pinned in the panel SHALL be shown also when it is reported as not on the toolbar. | auto: `extension shortcut ignores the toolbar pinning of Vivaldi` (renamed from `extension shortcut skips an extension not pinned to the toolbar`) |
| AC-27 | IF every extension is reported as not pinned, THEN THE shortcut SHALL NOT be drawn. Amended by [096](../096-site-controls-panel/spec.md) FR-8: "pinned" is the pin of the panel; IF no extension is pinned there, THEN no extension button is drawn and nothing is logged. | auto: `extension shortcut is not drawn without a pinned extension` |
| AC-28 | WHEN Vivaldi does not report pinning, THE choice SHALL be the one of FR-4a. Superseded by [096](../096-site-controls-panel/spec.md) FR-11: there is no choice; WHEN Vivaldi does not report toolbar pinning, THE field SHALL show the pinned extensions and keep them at a tab change. | auto: `extension shortcut keeps the pinned extensions when pinning is not reported` (renamed from `extension shortcut keeps its choice when pinning is not reported`) |
| AC-29 | WHEN Tore unpins the first extension on Vivaldi 8.4 and keeps another pinned, THE shortcut SHALL show the pinned one. Superseded by [096](../096-site-controls-panel/spec.md) FR-11 and AC-22: unpinning from Vivaldi's toolbar does not change the field. | none |

### Alternatives

- Keep an unpinned extension as the choice and run it with `executeExtensionAction`: FR-4b says that
  opens no popup, so the button would do nothing for most extensions.

### Open questions of this amendment

- [x] **Q-9.** Approve the amendment? Recommendation: yes. Not measured: whether 8.4 pins by itself
  the extensions a user already had in the toolbar.
  **Answered (Tore, 2026-12-05):** yes.

## Out of scope

- The keyboard path in a narrow bar (Tab focus widening the field, Enter and Space on a focused button): a separate
  follow-up issue measures it with real key events (Q-8); [Amendment Q-7](#amendment-q-7-the-buttons-take-a-mouse-press-without-focus) does not cover it.
- A settings page entry for the options: it belongs to [075](../075-settings-page/spec.md).
- A QR code button (Q-4, to be looked at in another area), the PWA install button and the "show hidden extensions" toggles.
- Changing the Vivaldi popup of site info, or building a popup of VivArcDi's own.
- Showing every extension, or an extension menu: only one shortcut.
  Both lines above are superseded by [096](../096-site-controls-panel/spec.md), which builds that panel and lists every extension.
- The QR code button: the spike showed that `vivaldi.address_bar.show_qr_generator` set to true shows
  `div.button-toolbar.create-qr-code` on an `http` page (not on `file://`); it is for another spec (Q-4).
- Extensions that are not unpacked MV3 ones, and a second or third extension: not measured.
- The Back, Forward and Reload row and the waves ([074](../074-toolbar-waves/spec.md)).

## Open questions

- [x] **Q-1.** Which of the three icons are in this spec? Recommendation: copy link and site controls
  (parts A and B) in, the extension shortcut (part C) as a second, optional step of this spec, started
  only when Q-2 is proven by a spike; if it is not, part C and AC-15 to AC-17 move to a spec of their
  own and nothing of A and B waits for it.
  **Answered (Tore, 2026-11-28):** all three icons are in this spec, in this priority: site controls
  first, then the extension shortcut if the spike proves it feasible, then copy link. Part A is the
  site controls, part B the copy link, part C the extension shortcut. If the spike says no, part C and
  AC-15 to AC-17 move to a spec of their own, and A and B do not wait for it.
- [x] **Q-2.** Is the extension shortcut feasible? Recommendation: a spike on a lab with one extension
  installed. Which extension (the first one, or one chosen in the options) is decided then.
  **Answered (Tore, 2026-11-28), spike outcome: feasible.** Measured on the lab (Vivaldi stable, macOS,
  one unpacked MV3 extension; report in the spike folder of the session):
  - `chrome.management.getAll` works from `window.html` (id, name, enabled, type, icons 16/32/48 as
    `chrome://extension-icon/<id>/<size>/0`). `vivaldi.extensionActionUtils.getToolbarExtensions(cb)` is
    the better source for the toolbar: `actionType` (`page` or `browser`), `visible`, `enabled`,
    `badgeText`, `badgeTooltip`. `chrome.action` and `chrome.browserAction` are undefined.
  - A plain `button.click()` on the native button does nothing. The sequence `pointerdown`, `mousedown`,
    `pointerup`, `mouseup`, `click` on `.toolbar-extensions button` runs both a popup and a non-popup
    action; the popup opens in Vivaldi's own `div.extension-popup`.
  - `vivaldi.extensionActionUtils.executeExtensionAction(id, windowId, cb)` runs only an action without
    a popup; for a popup action it just returns `popupUrl` and opens nothing.
  - The native button is `div.toolbar-extensions > div.button-toolbar.<id>.ExtensionIcon >
    button.ToolbarButton-Button[data-name=<id>] > img.button-icon`, in the navigation toolbar (default
    list `... AddressField, Spacer, Extensions, VPNButton ...`). It is absent from the DOM if `Extensions`
    is dropped from `vivaldi.toolbars.navigation`. The Breaking wave of 074 edits only `tabbar_before`
    and `tabbar_after`, so it does not remove it.
  **Decision (Tore):** part C is in this spec, second after the site controls. Click the native button
  with the pointer sequence; `executeExtensionAction` is the fallback for an action without a popup;
  draw nothing if the native button is missing. Which extension: the first visible one, unless the
  option `extensionId` names another; default empty (first visible).
- [x] **Q-3.** Icon drawings. Recommendation: draw them as inline SVG, 16 px, stroke only, as the other
  icons of the Arc look, and have Tore approve a screenshot of the three before the look is
  final (AC-18).
  **Answered (Tore, 2026-11-28):** as recommended.
- [x] **Q-4.** QR on `http(s)` pages. `show_qr_generator` showed nothing on a `file://` tab, not
  verified on a web page. Recommendation: out of this spec; check it once on a web page in the spike
  of Q-2, and give it a spec of its own only if it shows there.
  **Answered (Tore, 2026-11-28):** out of this spec, to be looked at in another area. Follow-up: the
  spike showed that `show_qr_generator` true shows `div.button-toolbar.create-qr-code` on an `http`
  page, so it deserves a spec of its own.
- [x] **Q-5.** Keep Vivaldi's `SiteInfoButton` or replace it? Recommendation: keep it for its popup and
  hide only its icon (visually, not `display: none`, so it stays clickable by the forwarded events),
  and show VivArcDi's sliders icon in its place, which keeps FR-3 simple and the popup native. The
  alternative, a second button next to the native one, shows two controls of the same kind.
    **Answered (Tore, 2026-11-28):** as recommended. Lab fact of 2026-11-28: the native button is at the
  LEFT of the field and the group is in the right container, so "in its place" reads as follows: the
  native icon is collapsed where it is, the sliders icon is the last button of the group at the right,
  and the popup stays anchored at the left. If this looks wrong, the alternative is the sliders icon as
  the first button of the group; Tore looks at it in AC-18.
- [x] **Q-6.** Where do the buttons live: inside `.toolbar-insideinput` or after it? Recommendation:
  inside it, as the last children through `KeptElement`, because the field already reserves the room
  there; the spike of the implementation checks that Vivaldi does not clear that container.
  **Answered (Tore, 2026-11-28):** as recommended, in the right container (after the bookmark button).

## References

- [074 Toolbar waves](../074-toolbar-waves/spec.md)
- [080 Address popups escape the sidebar](../080-address-popups-escape-sidebar/spec.md)
- Issue #334 (narrow bar click); `src/modules/addressactions/AddressButton.ts`
- [075 VivArcDi Settings](../075-settings-page/spec.md)
- `src/modules/copyurl/CopyUrl.ts`, `src/modules/copyurl/UrlCopier.ts`
- `src/core/dom/KeptElement.ts`, `src/core/dom/TabBarAnchor.ts`
