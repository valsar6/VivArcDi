# 081 PopupWindow: popups of the address field live outside the sidebar

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-30 ("Approvo la 081"). Decided the same day: Q-1 to Q-4 and Q-6 to Q-10, the animation numbers (120 ms in, 80 ms out, 4 px slide) and the placement defaults of Q-7, and that the spikes are enough; Q-5 moved to issue #346. Amendment of 2026-11-30 (D-3, three ways to close), approved by Tore 2026-11-30. Amendment of 2026-11-30 (AC-9 and AC-35: the 5 s timeout and its notice; AC-11: no point in the tab strip; AC-32: five events), approved by Tore 2026-11-30. Amendment of 2026-11-30 (lab defects: the close button in `#browser`, AC-28 and AC-21 corrected, the scroll follow; AC-38 to AC-42), approved by Tore 2026-11-30. Amendment of 2026-11-30 (R-3 decided now: the window closes when the page takes the focus; FR-5, FR-13, AC-33, AC-43 to AC-45), decided by Tore 2026-11-30 |
| Amendment | 2026-12-07 (issue [#453](https://github.com/valsar6/VivArcDi/issues/453): FR-14 to FR-16, AC-20, AC-46 to AC-49): approved by Tore, 2026-12-07, with Q-11 to Q-13 answered as recommended. See [the amendment](#amendment-of-2026-12-07-issue-453-the-site-popup-at-the-bottom-bar) |
| Revision | 2026-12-07, after the lab probe of the reopened #453 (FR-17, FR-18, AC-50 to AC-53, Q-14): approved by Tore, 2026-12-07, with Q-14 answered. See [the revision](#revision-of-2026-12-07-second-click-and-inline-position) |
| Amendment | 2026-12-07 (issue [#424](https://github.com/valsar6/VivArcDi/issues/424): AC-14, AC-33, AC-45, AC-54): approved by Tore, 2026-12-07. See [the amendment](#amendment-of-2026-12-07-issue-424-the-click-on-the-page-with-the-extension-window) |
| Extends | [078](../078-url-pill-actions/spec.md) (the buttons and their actions). Relates to [080](../080-address-popups-escape-sidebar/spec.md) (`FloatingPopup`, see Q-1), [074](../074-toolbar-waves/spec.md) and [076](../076-compact-breaking-wave/spec.md). |
| Amended by | [096 Site controls panel](../096-site-controls-panel/spec.md) (rows amended with Tore's agreement, 2026-12-08): the site-controls button opens the 096 panel. `SiteSettingsPopupWindow` is opened only by the info icon of [082](../082-address-edit-popup/spec.md), with the address field as its anchor, so for the site window "the button" reads "the address field" and it has no second click. The extension window hangs from the button of a pinned extension, or from the site-controls button when Run is chosen in the panel. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The buttons VivArcDi adds to the address field of a vertical tab bar (site controls, extension shortcut of
[078](../078-url-pill-actions/spec.md)) must open a window that appears outside the sidebar, anchored to the
button, whatever the size of the sidebar. Tore decided on 2026-11-30 to build this as a component, not as one
more style patch: an abstract `PopupWindow` that a button's action opens, with one concrete class per tool
(`SiteSettingsPopupWindow`, `ExtensionSettingsPopupWindow`). It answers issue
[#334](https://github.com/valsar6/VivArcDi/issues/334) (extension popup) and replaces the per-popup script of
[080](../080-address-popups-escape-sidebar/spec.md) for the site popup, if Q-1 is answered as recommended.

## The problem

Measured on the lab (Vivaldi 8.3.4191.47, address field in `tabbar_before`, sidebar left, right and compact;
raw data in the scratchpad of the analysis, files `p334-*.json`):

| Popup | Where Vivaldi puts it | Result |
|---|---|---|
| Extension (`div.extension-popup`) | Direct child of `#browser`, `position: fixed`, `z-index: 7`, not clipped, sidebar rects unchanged | Anchored to the native Extensions toolbar button (top right, x=1317), not to our shortcut: up to about 1000 px away. A 380 by 560 popup sat at x=1054, y=47 |
| Site info (`div.SiteInfo.button-popup`) | Inline child of `.SiteInfoButton` in a vertical bar | Clipped by `#tabs-container`; 080 pins it with a script |
| Bookmark | Inline child of `.BookmarkButton-Button` in a vertical bar | As the site-info popup (080) |

- The in-sidebar symptom of #334 (popup inside the sidebar, moving the tab list) did NOT reproduce. It may
  depend on a layout that was not measured (the Extensions item placed inside the sidebar, hidden main
  toolbar, `render_in_dropdown`). Tore also supplied two screen recordings of popup behavior in Vivaldi; the
  author of this draft has not seen them (Q-5).
- New evidence of 2026-11-30 (Tore's screenshots, not seen by the author of this draft; sidebar about 480 px
  wide, address field in the tab bar, spec 080 merged): a click on the site-controls button shows NOTHING,
  although the popup carries `data-vivarcdi-floating` and `--vivarcdi-popup-top: 90px`, `-left: 57px`,
  `-width: 330px` set by `FloatingPopup`. With a huge sidebar the popup appears. The native Extensions
  toolbar (uBlock, Just Read, KeePassXC, Linkwarden, Extensions, Proton VPN) lives in the MAIN address bar
  (`.toolbar-addressbar` in `#main .mainbar`). This screenshot is UNREPRODUCED and UNEXPLAINED: spike S-1
  (2026-11-30, lab, Vivaldi 8.3.4191.47) measured the site popup visible and hit 25 of 25 on a 5 by 5 grid
  with the bar at 360, 480 and 680 px, with `position: fixed` rects equal to the CSS `top`/`left`, and with
  `FloatingPopup` not involved. The hypothesis that `container-type: inline-size` on `.toolbar-tabbar-before`
  makes the bar the containing block of the fixed popup is FALSIFIED. A read-only probe
  (`tore-probe-hit.js` in the scratchpad) is to be run on Tore's machine to see what differs there.
- A different narrow-bar failure was measured and is NOT part of 081: with a bar narrower than about 360 px
  (Tore's 243 px case) the click never reaches our button, because Vivaldi's address field takes focus
  (`min-width: 100%`, 348 px) and our buttons slide right between `mousedown` and `mouseup`, so our click
  handler does not run. It is handled by an amendment of spec 078 (branch `docs/078-narrow-click`).
- Each fix so far is tied to one native popup and to Vivaldi's own placement: 080 chases the site popup with
  a `MutationObserver` and offsets measured from the DOM; the extension popup would need a second, different
  chase. Both depend on Vivaldi's markup of the moment.

## Decision

1. The popup is a `PopupWindow`: an element that is shown in the DOM, owned by VivArcDi, and does not depend
   on the width, height, scroll or overflow of the sidebar.
2. `PopupWindow` is an abstract base class. `SiteSettingsPopupWindow` and `ExtensionSettingsPopupWindow` are
   its concrete classes, each with its own components for the content (Q-2).
3. The button's action follows the command pattern: what a button does is "open the PopupWindow that holds
   the GUI of this tool". The action (the command, `AddressAction.run()` today) does not know how a popup is
   placed or closed; the `PopupWindow` (the receiver) does.
4. The command lives in the sidebar; the GUI it activates does not.
5. Decided by Tore on 2026-11-30: the native popup is wrapped, not rebuilt (Q-2 = C). The native base is
   maintained upstream by Vivaldi; our customization takes over the anchor, the position, the stacking and the
   clamp, and gives the graphic effect (the animations of the cases below).

## User stories

- **US-1.** As a Vivaldi user, I want the site settings of the page to open in a window beside my button, over
  the page, so that my tab list does not move.
- **US-2.** As a Vivaldi user, I want the popup of my extension to open under the extension shortcut I
  clicked, so that I do not look for it at the other end of the window.
- **US-3.** As a maintainer, I want one abstraction for popups opened from the sidebar, so that a new tool is
  one new class and not one new script that chases Vivaldi's markup.

## Expected behavior

I click a button in the address field. A window appears right under it (or beside it, when the button is near
the bottom or the edge), above the page and above the sidebar, never cut by the sidebar and never inside it.
The sidebar and the tab list stay still. I close the window with a click outside it, with its close button or by
clicking the button again (Escape is a second iteration). Only one such window is open at a time. A popup larger than the window is
shrunk or moved so that it stays inside the window. Arc places the popup under the button; here it is the same.

## Requirements

### Functional

- **FR-1.** There SHALL be an abstract class `PopupWindow` with a fixed lifecycle: `open(anchor)`,
  `close()`, `isOpen()`, and the hooks a subclass implements: how its content is produced, how it is
  disposed and when it must close itself.
- **FR-2.** `PopupWindow` SHALL own the placement: it SHALL measure the bounding rect of the anchor (the
  button the user clicked), place the window under it, flip it above the anchor when there is not enough room
  below, align it to the start of the anchor (to its end when the sidebar is on the right) and clamp it in
  the window with a margin (Q-7). The placement SHALL be recomputed on the resize of the window, of the
  popup and of the anchor and when the anchor moves.
- **FR-3.** The shown element SHALL not be cut by the sidebar and SHALL have no point inside the rectangle of the
  tab strip: it SHALL be `position: fixed` above the sidebar. Amendment of 2026-11-30 (D-1 of the design): the
  site popup stays a child of `.toolbar-tabbar-before` and is not moved, so "not a descendant of the sidebar" does
  not hold for it (it was the first wording, with a host `div` under `#app`, Q-3). A wrapped native popup that Vivaldi renders inside the tab bar
  wrapper SHALL be moved out of it or hosted from outside it, as the design decides from the spike results
  (the extension popup needs no re-parenting, see S-2). Its size SHALL not depend on the size of
  the sidebar.
- **FR-4.** Opening and closing SHALL NOT change the rect of the sidebar, of `.tab-strip`, the `scrollTop`
  of the tab list or the width of its scrollbar (the rule of 080, AC-5 and AC-8, kept).
- **FR-5.** `PopupWindow` SHALL close (v1: no Escape, see FR-11) on a pointer press outside the window and outside its
  anchor, when the page takes the focus (FR-13), on a second click of the anchor, when a second `PopupWindow` opens (one at a time), when the
  active tab or the window loses focus where the native popup does, and on `stop()` of the module. After
  `close()`, nothing it added SHALL remain: no element, no listener, no observer, no style, no attribute.
  Amended by [096](../096-site-controls-panel/spec.md): the second click of the anchor does not apply to the site window, whose anchor is the address field.
- **FR-6.** `SiteSettingsPopupWindow` SHALL show the site settings of the active tab (the content of
  Vivaldi's site-info popup, Q-2). `ExtensionSettingsPopupWindow` SHALL show the popup of one extension, the
  one the extension shortcut shows (Q-2).
  Amended by [096](../096-site-controls-panel/spec.md) FR-1 and FR-11: the site window is opened by the info icon of 082; there is one extension window per extension, for every pinned one and for Run in the panel.
- **FR-7.** `SiteControlsAction` and `ExtensionShortcutAction` SHALL stay the commands: their `run()` SHALL
  ask their `PopupWindow` to open or toggle with the button as anchor, and SHALL NOT place or style anything
  (Q-6).
  Amended by [096](../096-site-controls-panel/spec.md): the window of `SiteControlsAction` is the 096 panel.
- **FR-8.** WHERE an extension has no popup, its action SHALL run as in 078 (FR-4b, the fallback with
  `executeExtensionAction`) and no `PopupWindow` SHALL be shown. WHEN the native button was pressed and no
  popup appears within 5 seconds, the window SHALL close itself and tell the user with the notice "This
  extension has no popup" (AC-9, AC-35). Amendment of 2026-11-30, approved by Tore.
- **FR-9.** A failure to build or place a window SHALL be logged by the module and SHALL leave Vivaldi
  working: the action falls back to what 078 does today (the native popup).
- **FR-11.** (Amendment of 2026-11-30, D-3. SECOND ITERATION, NOT in v1: Tore decided on 2026-11-30 to test
  Escape himself with a probe and to fix the other two closing ways first.) BOTH windows would close on Escape,
  handled by OUR listener on the document, in the capture phase, only while a window is open: it closes the
  window and returns the focus to the element that had it; with no window open it has no effect. The lab
  measured (T2, 2026-11-30): our capture `keydown` sees the real Escape for the site and bookmark popups (Vivaldi
  closes them) but NOT for the extension popup (the focus is in its webview, 0 events; the keys come by CDP, a
  real keyboard was not measured) and Vivaldi does not close it. The criteria are in "Second iteration" below.
  In v1 the two ways to close are the click outside the window (FR-5) and the close button (FR-12). Closing an
  extension popup on request (a second window, `stop()`, the close button, the outside click) uses a synthetic
  outside press on the tab strip, verified in T9 (see "Lab findings of T2").
- **FR-12.** (Amendment of 2026-11-30, D-3 and D-6 = yes.) The window SHALL have a close button in v1: a control owned
  by the `PopupWindow`, a sibling overlay at the corner of the wrapped popup, a child of `#browser` (the module root, as the toast) and never injected into Vivaldi's
  native node, with an `aria-label`, reachable by keyboard, with the same animation rule.
- **FR-13.** (Amendment of 2026-11-30, decided by Tore: risk R-3 is handled now. Escape stays in the second iteration.)
  Measured on the lab (Vivaldi 8.3.4191.47): a press on the webview of the page does NOT close the site popup and
  sends NO `pointerdown` to `window.html`; the window gets `blur` and the focus goes to the WEBVIEW
  (`document.activeElement` becomes the `WEBVIEW`). Vivaldi itself closes the popup for presses on the tab strip,
  the toolbar, the address field, the panels and the workspace button. So `PopupWindow`, in addition to the press
  outside (FR-5), SHALL close its window when the window of the browser loses the focus in favor of the webview of
  a page: it listens for `blur` on the window (`document.defaultView`) and, after the blur, checks that
  `document.activeElement` is a `WEBVIEW` that is neither inside the popup node nor inside the anchor (the webview
  of the extension popup is inside the popup node). The close goes through the same `close()` and the listener is
  released with the others (`stops`), only while a window is open. It SHALL NOT close for a blur that does not put
  the focus on a page webview: the focus passing to the popup itself or to the close button, or the window losing
  the focus to another application.
- **FR-10.** (Tore, 2026-11-30, Q-4 = b.) The placement of the extension popup SHALL be done by a dedicated
  class `ExtensionPopupTransform` (`src/modules/addressactions/popups/`) with one responsibility and one
  feature: to place a given popup node under a given anchor rect by `translate`, to place it again when told,
  and to release it. It SHALL take the node, the anchor and the window size through its constructor (or
  through the calls `place(anchor, window)`), SHALL NOT query the DOM and SHALL NOT know any Vivaldi
  selector, so that it is tested with fakes and numbers, like `PopupPlacement`. It SHALL write only
  `translate` and SHALL NEVER write `left`, `top` or `--anchorPosition`. `ExtensionSettingsPopupWindow`
  composes it and owns the observers (a `ResizeObserver` and a `MutationObserver` that re-measure on every
  Vivaldi rewrite and on a sidebar move) and the lifecycle (release on close, so the style is cleared). The
  arrow is hidden by a CSS rule on our floating state in v1.
- **FR-14.** (Amendment of 2026-12-07.) WHERE Vivaldi hangs the site info popup on `#browser` instead of inside
  `.SiteInfoButton` (measured with the tab bar at the bottom), `SiteSettingsPopupWindow` SHALL find it, place it and
  close it as in the other placements (FR-2, FR-5, FR-12, FR-13). The native popup SHALL NOT be left to Vivaldi's
  placement there. The node stays where Vivaldi puts it (D-1: nothing is moved).
- **FR-15.** (Amendment of 2026-12-07.) A popup on `#browser` is also what the main toolbar's site button produces.
  The window SHALL take only the site info popup (class `SiteInfo`), and SHALL NOT take one that was already in the
  document when it was asked to open. WHILE no window of ours is open, no popup SHALL be touched (NFR-2).
- **FR-16.** (Amendment of 2026-12-07.) With the left, right and compact bars the window SHALL behave as before this
  amendment.
- **FR-17.** (Revision of 2026-12-07.) A second click of the button of an open window SHALL leave it
  closed, also when Vivaldi removes its popup during the press, before the click. A press that ends with no click
  SHALL NOT affect a later activation of the button, by pointer or by keyboard.
  Amended by [096](../096-site-controls-panel/spec.md): it holds for the extension window and the 096 panel; the site window has no button of its own.
- **FR-18.** (Revision of 2026-12-07.) The placement of a marked site popup on `#browser` SHALL win
  over the position that Vivaldi writes inline on the node. The popups of the address field are not affected.

### Non-functional

- **NFR-1.** The classes SHALL follow the design principles of
  [CONTRIBUTING.md](../../CONTRIBUTING.md#principles): `PopupWindow` is a template method, the actions are
  commands, the placement is a separate class (`PopupPlacement`) with no DOM access, so that it can be
  tested with plain numbers.
- **NFR-2.** The popup SHALL cost nothing while closed: no observer, no listener, no element.
- **NFR-3.** The code SHALL be written test-first: each `auto:` test is written and seen to fail before the
  code that makes it pass; each `live:` scenario is written before the feature it proves.
- **NFR-4.** Vivaldi markup SHALL be read through `context.selectors`, versioned in `src/selectors/`.
- **NFR-5.** The windows SHALL store no data, so they run in private windows too.

## Today and after

| | Today | After |
|---|---|---|
| Command | `SiteControlsAction.run()` presses the native button (`src/modules/addressactions/SiteControlsAction.ts:27`); `ExtensionShortcutAction.run()` presses the native toolbar button (`ExtensionShortcutAction.ts:57-61`) | The same actions ask a `PopupWindow` to open, with the clicked button as anchor |
| Site popup | Native, inline in `.SiteInfoButton`, pinned by `FloatingPopup` (`FloatingPopup.ts:50-182`) | `SiteSettingsPopupWindow` (Q-1, Q-2) |
| Extension popup | Native `div.extension-popup`, anchored to the toolbar Extensions button, up to 1000 px from our shortcut | `ExtensionSettingsPopupWindow` anchored to our shortcut (Q-2, Q-4) |
| Extension popup placement | Nothing: Vivaldi anchors it to the toolbar Extensions button | `ExtensionPopupTransform` places the node by `translate`, composed by `ExtensionSettingsPopupWindow` that owns the observers and the release (FR-10) |
| Placement | Offsets measured from the native popup at the moment it appears (`FloatingPopup.ts:128-133`) | `PopupPlacement` from the anchor rect and the window size |
| Narrow bar (360 to 680 px) | Site popup visible (S-1); Tore's 480 px screenshot shows it invisible, unexplained | Visible, case C-3 |
| Close | Vivaldi's own | `PopupWindow` closes, Vivaldi's close is followed for wrapped native content (Q-8) |

## Cases: placement and animation

A study of the compositions the window must survive. C-1 is the optimal case; each next case changes one
thing. All cases share these rules, unless a case says otherwise: the window is placed by `PopupPlacement`
(Q-7: gap 4 px, margin 8 px), it enters with a fade and a short slide of 4 px towards its final position, in
120 ms with an ease-out curve, and leaves with the reverse in 80 ms; the transform and the opacity are the
only properties animated (no layout animation); `prefers-reduced-motion: reduce` turns the animation off. The
numbers are proposals to confirm on the lab. The animation is ours: the wrapped native popup has its own
(Vivaldi may show none), and the spike S-2 reports which Vivaldi animations conflict.

| Case | Composition | Expected placement | Enter / exit |
|---|---|---|---|
| C-1 | Sidebar left, optimal width (about 360 px), desktop window | Below the button, left edge aligned to the button, fully inside the window, over the page | Fade and slide down 4 px; reverse on exit |
| C-2 | Sidebar left, narrow (a button 30 px from the edge) | As C-1; the window is wider than the sidebar and overlays the page | As C-1 |
| C-3 | Sidebar left, narrow bar (360 to 680 px; Tore's 480 px screenshot is unexplained) | As C-1, and VISIBLE: not limited by the tab bar wrapper. Bars under about 360 px: the click is a matter of 078 | As C-1 |
| C-4 | Sidebar left, compact, hovered (076) | Below the button; opening does not make the bar collapse; the window stays while the pointer is on it | As C-1; no animation while the bar itself is animating |
| C-5 | Sidebar on the right | End of the window aligned to the end of the button, inside the window | Slide from the right, 4 px |
| C-6 | Address field in a bar at the top or at the bottom | Below the button, or above it when at the bottom (flip) | Slide away from the bar |
| C-7 | Small browser window, popup wider than the room right of the button | Moved left until inside the margin; the anchor arrow of a native popup is moved with it | As C-1 |
| C-8 | Popup taller than the window (380 by 560 extension popup in a window of 500) | Top at the margin, height reduced to the window minus the margins, content scrolls | Fade only, no slide |
| C-9 | Window resized while open | Placed again, at most once per frame, without animation | none |
| C-10 | Extension shortcut, popup anchored by Vivaldi to the toolbar Extensions button, up to 1000 px away | Under the shortcut (1 px off measured, S-3), not under the toolbar button; placed again on a resize, a sidebar move and every Vivaldi rewrite; our style cleared on close; the arrow hidden in v1 | As C-1 |

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE class `PopupWindow` SHALL be abstract: it SHALL NOT be instantiable, and `SiteSettingsPopupWindow` and `ExtensionSettingsPopupWindow` SHALL extend it and implement every hook. | auto: `popup window is abstract and both concrete windows extend it` |
| AC-2 | WHEN there is room, THE placement SHALL put the window below the anchor, aligned to its start. | auto: `popup placement puts the window below the anchor` |
| AC-3 | IF there is not room below the anchor, THEN THE placement SHALL flip the window above it, and IF neither fits, THEN clamp it in the window. | auto: `popup placement flips above and clamps in the window` |
| AC-4 | WHERE the sidebar is on the right, THE placement SHALL align the window to the end of the anchor and keep it inside the window. | auto: `popup placement aligns to the end for a sidebar on the right` |
| AC-5 | WHEN the anchor, the popup or the window is resized or the anchor moves, THE window SHALL be placed again, at most once per animation frame. | auto: `popup window places again on resize in one frame` |
| AC-6 | WHEN the window is closed, THEN no element, listener, observer, style or attribute that it added SHALL remain. | auto: `popup window close leaves nothing behind` |
| AC-7 | WHEN the pointer is pressed outside the window and its anchor, or the anchor is clicked again, THE window SHALL close; WHEN a second window opens, THE first SHALL close. | auto: `popup window closes on outside press, second click and a second window` |
| AC-8 | WHEN a button's action runs, THE action SHALL ask its `PopupWindow` to open with the button as anchor and SHALL NOT touch the position or the style of the popup. | auto: `address actions open their popup window with the button as anchor` |
| AC-9 | WHERE an extension has no popup, THE shortcut SHALL run the action as in 078, SHALL show no popup window, and, WHEN no popup appears within 5 seconds of the open request, THE window SHALL close itself and show the notice "This extension has no popup" through the shared notices (`core/dom/Notices`, `context.notices.show`, kind `neutral`). | auto: `extension shortcut without a popup shows no popup window` |
| AC-10 | IF building or placing the window throws, THEN THE module SHALL log it and fall back to the native popup. | auto: `popup window failure logs and falls back to the native popup` |
| AC-11 | WHEN the site-controls button is clicked, THE site settings window SHALL be visible, lie inside the window, have no point inside the rectangle of the tab strip (`#tabs-container .tab-strip`), and be placed under the button (its top within 16 px of the button's bottom and its left within the button's width of the button's left, unless clamped). Amended by [096](../096-site-controls-panel/spec.md): the window is opened through the info icon of 082 and its anchor is the address field: "under the button" reads "under the field". Not measured on the lab with this anchor yet (096 T12). | live: `site settings window opens under its button and clear of the tab strip` |
| AC-12 | WHEN the extension shortcut is clicked, THE extension popup SHALL be visible, inside the window, hit-testable on a 5 by 5 grid, and placed under the shortcut, not under the toolbar Extensions button. Amended by [096](../096-site-controls-panel/spec.md) FR-8: the shortcut is that of a pinned extension; the scenario pins the fixture extension first. | live: `extension popup opens under its shortcut` |
| AC-21 | WHILE the extension window is open, WHEN the browser window is resized, or the sidebar is moved right and back, or Vivaldi rewrites the position of its popup, THE window SHALL be placed again under the shortcut (within 2 px); WHEN it closes, THE style we added (`translate`, `transform`) SHALL be removed so that the next open starts clean (the scenario resizes the browser window to 900 by 780, because at 900 by 640 the clamp of AC-25 raises the popup and the offset cannot stay unchanged; it compares `transform` with the value it had at the start, as Vivaldi sets it inline to `unset`, and checks that a reopen starts clean); THE arrow SHALL not point at a wrong place (it is hidden in v1). Amended by [096](../096-site-controls-panel/spec.md) FR-8: the shortcut is that of a pinned extension; the scenario pins the fixture extension first. | live: `extension popup follows its shortcut and leaves no style` |
| AC-22 | THE extension window SHALL never write `left`, `top` or `--anchorPosition` of Vivaldi's popup. | auto: `extension popup window writes only translate and not left or top` |
| AC-23 | THE class `ExtensionPopupTransform` SHALL place a node under an anchor rect by `translate` only and SHALL never write `left`, `top` or `--anchorPosition`. | auto: `extension popup transform places by translate and never writes left top or anchor position` |
| AC-24 | WHEN Vivaldi rewrites the position of its popup (the `left` of the node goes from 1134 to 934 on a window resize from 1440 to 1240, or the node moves with the sidebar), THE transform SHALL, once told, recompute its offset so that the rect of the node lands at the anchor within 1 px, and again on the way back. | auto: `extension popup transform places again after a Vivaldi rewrite within 1 px` |
| AC-25 | WITH an anchor near the edge or a popup larger than the room, THE transform SHALL clamp the node inside the window, with the margin of Q-7. | auto: `extension popup transform clamps inside the window` |
| AC-26 | WHEN the transform is released, THE `translate` it wrote SHALL be removed and the style of the node SHALL be as it was found (the properties that were there, with the same values). | auto: `extension popup transform release leaves the node style as found` |
| AC-27 | WHEN the node is opened a second time after a release, THE transform SHALL leave nothing of the first open (no `translate` carried over). | auto: `extension popup transform second open leaves nothing from the first` |
| AC-28 | WITHOUT a node (null), or WHEN `place` is told for a node that is no longer connected, THE transform SHALL do nothing and throw nothing, on place and on place again; `release` on a node that is no longer connected is AC-40. | auto: `extension popup transform without a node does nothing and throws nothing` |
| AC-32 | WHEN a close is requested for the extension window (a second window, `stop()`, the close button, the outside click), THE window SHALL ask Vivaldi to close its popup with a synthetic outside press on the tab strip, the five events `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click` in this order, and SHALL release what it added. | auto: `extension popup window closes by a synthetic outside press on request` |
| AC-35 | WHEN the extension shortcut opens its window and no popup appears within 5 seconds of the open request, THE window SHALL close itself, release what it added and show the notice "This extension has no popup" (kind `neutral`) through the shared notices; WHEN the popup appears in time, THE timer SHALL be cleared and no notice SHALL show. | auto: `popup window closes and notifies when no popup appears within 5 seconds` |
| AC-33 | WHEN a site settings window or an extension window is open, THE click outside it (on the tab strip and over the page; over the page it is the focus taking of FR-13, AC-43) and its close button SHALL each close it (for the extension window the click over the page is checked by AC-54), with no element of ours left in `#browser`. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `both popup windows close by outside click and by the close button` |
| AC-34 | THE close button SHALL close its window, SHALL carry an `aria-label`, SHALL be reachable by keyboard, SHALL be a sibling overlay and not a child of Vivaldi's node, and SHALL be removed on close. | auto: `popup close button closes its window and is reachable by keyboard` |
| AC-36 | THE window SHALL ignore the untrusted presses that its own native click dispatches while it reveals the popup, and SHALL close only on a trusted press outside it. | auto: `popup window ignores the synthetic presses of its own native click` |
| AC-37 | WHEN the site settings window is placed, THE window SHALL write the room between its top and the bottom of the window (above the button when flipped, never under 120 px) in `--vivarcdi-popup-max-height`, and the stylesheet SHALL cap `max-height` with `min()` of it and Vivaldi's own cap. | auto: `site popup window caps its height to the room below the button` |
| AC-38 | THE style rule of the close button SHALL match the place where the button is inserted: the button is a child of `#browser`, and the rule `#browser[data-vivarcdi-active] [data-vivarcdi-popup-close]` with `position: fixed` applies to it (a child of the body is not matched, and an unstyled button took 14 px of the flex row of the body). | auto: `popup close button style rule matches where the button is inserted` |
| AC-39 | WHILE a window is open, THE width of `#app` and of the page webview SHALL equal those before, in the cases of AC-13 (the close button takes no room from the flex row). Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `popup window keeps the sidebar still` |
| AC-40 | WHEN the transform is released on a node that is no longer connected (Vivaldi detaches the node before `close()` releases the translate), THE `translate` it wrote SHALL still be removed and the style SHALL be as found; WHEN Vivaldi reuses the same node on the next open, THE transform SHALL start clean. | auto: `extension popup transform releases a detached node and reopens clean` |
| AC-41 | WHILE a window is open, WHEN any container scrolls (a `scroll` event, which does not bubble, caught in the capture phase on `document`), THE window SHALL be placed again, at most once per animation frame, for both windows; THE listener SHALL be passive, SHALL exist only while the window is open and SHALL be removed on close. | auto: `popup window places again when any container scrolls` |
| AC-42 | WHEN the tab list scrolls with a window open, THE window SHALL stay under its button (within the tolerance of the other placement scenarios), for the site and the extension windows, on the left, on the right and in compact. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `popup follows its button while the list scrolls` |
| AC-13 | WHILE a window is open, THE rects of the sidebar and of `.tab-strip`, the `scrollTop` of the tab list and the scrollbar width SHALL equal those before, with a list long enough to scroll, on the left, on the right and in compact. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `popup window keeps the sidebar still` |
| AC-14 | WHEN a site settings window is open and the page is clicked (a real press, which gives the focus to the page webview, FR-13), THE window SHALL be gone, with no element of ours left in `#browser`. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082. | live: `popup window closes and leaves #browser as it was` |
| AC-15 | WITH a popup taller or wider than the free space (the 380 by 560 extension popup in a small window), THE window SHALL stay inside the window of the browser. Amended by [096](../096-site-controls-panel/spec.md) FR-8: the shortcut is that of a pinned extension; the scenario pins the fixture extension first. | live: `large extension popup stays inside the window` |
| AC-16 | WITH the sidebar 360, 480 and 680 px wide and the address field in the tab bar (case C-3), WHEN the site-controls button is clicked, THE site settings window SHALL be visible (a regression guard: S-1 measured it visible, Tore's screenshot is unexplained): its centre is hit-testable as the popup, no ancestor has opacity 0 or display none, and it lies inside the window. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082. | live: `site settings window is visible with a narrow bar` |
| AC-17 | WHEN a window opens and closes (cases C-1 to C-8), THE window SHALL animate only `opacity` and `transform`, with the durations of the cases, and SHALL NOT animate when `prefers-reduced-motion: reduce` is set. | auto: `popup window animates opacity and transform only and honors reduced motion` |
| AC-18 | WITH the sidebar on the right, in compact and hovered, and with the address field in a bar at the bottom, THE window SHALL be placed as the cases C-4 to C-6 say and be inside the window. Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `popup window is placed for the right, compact and bottom bars` |
| AC-19 | WHILE the window of the browser is resized with a popup open, THE window SHALL stay inside it (cases C-7 and C-9). Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082 and hangs from the address field; the extension window needs the fixture extension pinned in the panel, which the scenario does first. | live: `popup window follows a resized browser window` |
| AC-43 | WHILE a window is open, WHEN the window of the browser loses the focus (`blur`) and, after the blur, `document.activeElement` is a `WEBVIEW` that is not inside the popup node or the anchor, THE window SHALL close through `close()` and the `blur` listener SHALL be released with the other listeners; WHILE no window is open, no `blur` listener SHALL exist. | auto: `popup window closes when the page takes the focus` |
| AC-44 | WHEN the window loses the focus and the focus does not go to a page webview (it goes to the popup node, to the close button or to the anchor, or `document.activeElement` is not a `WEBVIEW`, as when another application takes the focus), THE window SHALL stay open. | auto: `popup window stays open on a blur that does not give the focus to the page` |
| AC-45 | WHEN a site settings window is open and a real click is given on the page webview, THE window SHALL close (the blur and the focus of the webview are real; the presses synthesized by `nativeClick` neither blur the window nor focus a webview, so they close nothing, in line with AC-36). Amended by [096](../096-site-controls-panel/spec.md): the site window is opened through the info icon of 082. | live: `both popup windows close by outside click and by the close button` |
| AC-20 | WHEN Tore clicks the site-controls and the extension buttons on the left, on the right and in compact, and the site-controls button with the bar at the bottom, THE windows SHALL look and behave as in Arc: under the button (above it at the bottom), over the page, sidebar still, closing as expected, with the animation of the cases. Amended by [096](../096-site-controls-panel/spec.md): the site info is opened through the info icon of 082 and the extension buttons are those of pinned extensions. | manual |
| AC-46 | THE `siteInfoPopup` selector SHALL match the site info popup inside `.SiteInfoButton` of the tab bar and the one that is a direct child of `#browser`, and no other popup on `#browser`. | auto: `site info popup selector matches the address field and the browser root` |
| AC-47 | THE style rule that applies the placement of the site window SHALL reach a marked popup that is a direct child of `#browser`, and SHALL NOT reach one without our mark. | auto: `floating popup rule reaches a site popup on the browser root` |
| AC-48 | IF a site info popup is already in the document when the site window is asked to open, THEN THE window SHALL NOT mark, place or style it, and SHALL take the one that appears afterwards. | auto: `site popup window leaves a popup that was open before it` |
| AC-49 | WITH the tab bar at the bottom and the site window open, a click inside it SHALL leave it open, and a click on the tab strip, a click on the page, the close button and a second click of the site-controls button SHALL each close it, with nothing of ours left. Amended by [096](../096-site-controls-panel/spec.md): the window is opened through the info icon of 082; the site window has no button of its own, so the second click of the site-controls button is no longer one of the ways (that button now opens the 096 panel). | live: `site window at the bottom bar stays on a click inside and closes in each way` |
| AC-50 | THE style rule of a marked site popup that is a direct child of `#browser` SHALL declare its top, left, right and bottom edge with `!important`, and no rule for a popup of the address field SHALL do so. | auto: `root site popup rule overrides the inline position of Vivaldi` |
| AC-51 | WHEN a trusted press on the button of an open window removes the popup and the click follows, THE window SHALL stay closed and SHALL NOT reveal the popup again. | auto: `popup window stays closed on the click of the press that closed it` |
| AC-52 | IF a press on the button ends with no click (released elsewhere or cancelled), or a key is pressed before the next activation, THEN THE next activation SHALL open the window, and no listener of the press SHALL remain. | auto: `popup window opens on a later activation after a press with no click` |
| AC-53 | WHILE the tab bar is on a side, WHEN the button of an open site or extension window is clicked again, THE window SHALL close and stay closed, with nothing of ours left. Amended by [096](../096-site-controls-panel/spec.md): it holds for the extension window only; the site window has no button of its own (the second click of the 096 panel is 096 AC-17). | live: `both popup windows close by outside click and by the close button` |
| AC-54 | WHEN Tore clicks on the page with the extension window open, on macOS and on Debian, THE window SHALL close, with nothing of ours left. | manual |

## Amendment of 2026-12-07 (issue #453): the site popup at the bottom bar

Approved by Tore on 2026-12-07. He decided that with the tab bar at the bottom the site info popup is handled by VivArcDi as in the
other placements; the lookup is extended and the native popup is not left there. AC-18 is unchanged: it already asks
for this, and its scenario fails today.

Evidence:

- Issue [#453](https://github.com/valsar6/VivArcDi/issues/453), macOS, Vivaldi 8.3.4191.52: the click reaches our
  button and Vivaldi opens `DIV.SiteInfo.button-popup` as a child of `#browser`; `siteInfoPopup` matches nothing.
  [080](../080-address-popups-escape-sidebar/spec.md) had measured the same parent for horizontal bars and for the
  main toolbar (8.3.4191.47).
- Snapshot 8.4.4250.3 on the watch of issue [#423](https://github.com/valsar6/VivArcDi/issues/423) (run
  47834946457) fails the AC-18 scenario with the same message at `[bottom]`. The parent of the popup was not
  measured on Linux.

| | Today | After |
|---|---|---|
| Lookup | `siteInfoPopup` matches only inside `.SiteInfoButton` (`src/selectors/8.1.json:48`, `AddressActionSet.ts:111`) | Also the `.SiteInfo` popup on `#browser` |
| Placement style | The rule is scoped to the address field of the tab bar (`src/styles/_tokens.scss:354`, `address-actions.scss:69`), so a popup on `#browser` would get the properties and not move | The rule reaches both places, only with our mark |
| Window at the bottom | Never finds the popup, so places and marks nothing (`PopupWindow.ts:151-153`) | Placed above the button (C-6) and closable |

Inferred from the code, not measured: today at the bottom a press inside the native popup counts as outside
(`PopupWindow.ts:199`, no node is engaged), so it asks Vivaldi to close the popup. AC-49 covers it.

Regression risk, our placer handling a node outside the address field:

- The main toolbar's site popup has the same parent. Without FR-15 an open one could be taken, in any placement,
  before the tab bar's popup appears. AC-48 guards it.
- `position: fixed` and our width and height are written on a node that Vivaldi positions itself on `#browser`; how it
  rewrites that node on a resize is not measured. AC-18 checks the placement; AC-19 runs only with a side bar.
- `dismiss()` presses the native button again. That it closes a popup on `#browser` is not measured (AC-49).
- The other placements are guarded by the existing checks, which stay as they are: AC-11, AC-13, AC-16, AC-18
  (right and compact), AC-33, AC-42 and `site info popup floats above the page` of 080.

The site button of the address edit panel ([082](../082-address-edit-popup/spec.md)) opens the same window, so it
follows. Extension popup: see Q-11. The how is in [design.md](design.md#amendment-of-2026-12-07-the-site-popup-on-browser).

## Revision of 2026-12-07: second click and inline position

Approved by Tore on 2026-12-07. #453 was reopened after #467 (version 0.82.1). Measured on the lab, Vivaldi
8.3.4191.52; the placement failures are the same on Linux CI with Vivaldi stable.

| | Today | After |
|---|---|---|
| Second click, left, right, top and bottom bar | Vivaldi removes the popup inside the `pointerdown` on our button; the watcher releases the window (`PopupWindow.ts:141-148`), `toggle` sees it closed (`PopupWindow.ts:55-61`) and reveals it again; `dismiss()` never runs | The window stays closed (FR-17) |
| Site popup, bottom and top bar | Vivaldi keeps inline `bottom` and `left` on `#browser > .SiteInfo.button-popup`; they win over `address-actions.scss:69-79` and the popup is 124 px off | Our position wins (FR-18) |
| Scenario of AC-49 | Its list of controls counts the containers with `tabindex`, so it finds nothing to click | The `tabindex` part is removed; the criterion is unchanged |

- A prototype of the fix closed the site window on the second click at the four positions, and the extension window
  at left and right. With the three changes the AC-49 scenario passed.
- Rejected: the class `ignore-react-onclickoutside` on our button (the popup still reopens), and a time window after
  the removal (fragile).
- AC-7 has only an `auto:` check with a popup that stays in the DOM, so it could not see this; AC-53 adds the live one.
- `popup window is placed for the right, compact and bottom bars` (AC-18) **stays red at `[bottom]` on its extension
  step**: the extension shortcut is hidden in a narrow bar, which a bar at the top or at the bottom is
  (`address-actions.scss:96-98`). Out of scope here, see Q-14.
- The top bar (Q-13) is now measured. It is fixed by the same two changes and still has no live criterion of its own.

## Amendment of 2026-12-07 (issue #424): the click on the page with the extension window

The lab click on the page does not close the extension window, on Linux CI and on the macOS lab, so two live
scenarios are always red. Measured on Linux CI: `window.html` receives no `blur`, `focus`, `focusin`, `focusout` or
`pointerdown` event for that click. Tore confirmed on 2026-12-07 that a real click on the page closes the window on
macOS. Debian is not verified.

- AC-14, AC-33 and AC-45 keep their live check of the page click for the site window only.
- AC-54 checks the extension window by hand. The click on the tab strip, the close button and the second click of
  the button stay live for both windows.
- No product code changes. FR-13 stays as it is.

## Amendment D-3: ways to close

Amendment of 2026-11-30 (D-3 and D-6), approved by Tore 2026-11-30. Decision of Tore: the user has several ways to
close a popup window. In v1: (1) a click outside the window and (2) a close button owned by the window (D-6 = yes,
mandatory). Escape handled by our own listener is a second iteration. This changes FR-5, AC-7, AC-14 and the
former AC-29 and adds FR-11, FR-12 and AC-30 to AC-34. No ID is renumbered.

## Amendment: the page takes the focus (R-3)

Amendment of 2026-11-30, decided by Tore on 2026-11-30: risk R-3 is handled now, not in the second iteration. Escape
stays in the second iteration and out of scope. Measured on the lab (Vivaldi 8.3.4191.47): a press on the webview of
the page does not close the site popup and sends no `pointerdown` to `window.html`; only `blur` on the window and
`focus` on the WEBVIEW arrive. Vivaldi closes the popup by itself for presses on the tab strip, the toolbar, the
address field, the panels and the workspace button. The capture `pointerdown` listener of FR-5 therefore cannot
see a click on the page; FR-13 adds the `blur` rule, AC-43 to AC-45 check it, and AC-14 and AC-33 are worded for it.

- The live click on the page is given inside the page: `clickInPage` (`tests/live/scenarios/popupWindows.ts`) moves
  the pointer over `#webview-container`, then `Driver.clickInTab` sends `Input.dispatchMouseEvent` to the debugging
  target of the active tab, on the heading of the page, and asks for no focus. It replaces the click sent to
  `window.html` over the page, which left the focus in the webview of an open extension popup (commit e7fd846c on
  `test/423-live-scenarios`, not on `main` on 2026-12-07). Tore confirmed that a real click closes the extension
  popup (2026-12-07). The criteria are unchanged. Consistent with AC-36: the untrusted presses of `nativeClick`
  (`isTrusted` false) still close nothing, and they do not move the focus to a webview, so the `blur` rule does not
  fire for them either.
- It does not contradict AC-36, AC-7 or AC-32: the press outside stays the way for clicks on our window's
  surroundings that reach `window.html`; the `blur` rule is the addition for the page.

## Amendment: lab defects

Amendment of 2026-11-30, approved by Tore 2026-11-30, after the analysis of the defects of the lab run.

- The close button is a child of `#browser`, not of the body (D-6 of the design, AC-38, AC-39): the rule
  `#browser[data-vivarcdi-active] [data-vivarcdi-popup-close]` did not match a child of the body, and the unstyled
  button took 14 px of the flex row of the body and moved the column to the right.
- `release()` of the transform writes also on a detached node (AC-28 rewritten, AC-40): Vivaldi detaches the node
  before `close()` releases the translate and reuses the same node on the next open. The live scenario of AC-21 is
  corrected (900 by 780, `transform` compared with its start value, clean reopen).
- A window follows its button when any container scrolls (AC-41, AC-42). The scenario
  `popup follows its button while the list scrolls` carried `spec: '080'` and is reassigned to `'081'`; the
  implementer changes the scenario, this spec records it.

## Lab findings of T2

Measured on the lab (Vivaldi 8.3.4191.47, 2026-11-30, stable across two opens). Not measured: compact mode, the
sidebar on the right, private windows.

- **Site popup.** `.button-popup` with `role=dialog`, a child of `.SiteInfoButton`. **Bookmark popup.** The same,
  a child of `.BookmarkButton-Button`. They are told apart only by the parent wrapper and, for the site popup, by
  the class `SiteInfo`.
- **Extension popup.** `#browser > div.extension-popup`, with one child `webview.ignore-react-onclickoutside`.
- **Arrow.** It is NOT an element: it is the pseudo-elements `div.extension-popup::before` and `::after` (border
  triangles at `left` = `--anchorPosition`). `display: none` on both leaves the popup rect unchanged and the
  popup still hit at its centre (a click inside after hiding it, and the look, were not tested).
- **Closing by a synthetic outside press** (`pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click`): on
  `#tabs-container .tab-strip` it closes the site, bookmark and extension popups and Vivaldi REMOVES the node; on
  `#webview-container webview` it closes the bookmark and extension popups but NOT the site popup
  (unexplained). A real click on the tab strip once left the bookmark popup open while the synthetic one closed
  it (unexplained, not re-measured).
- **Escape.** See FR-11: seen for site and bookmark, not for the extension popup.
- **D-3 verified with these facts:** the outside click closing of the extension window uses the synthetic press on
  the tab strip. **Open implementation risk (not decided, T9 measures it):** a press over the page webview does
  not close the site popup, so the outside click of our window cannot rely on Vivaldi for that case; the window
  must close it itself, by asking Vivaldi (the toggle: `nativeClick` of the native button) or by another measured
  means. AC-33 includes a press over the page for this. Decided on 2026-11-30: FR-13, the window closes when the page takes the focus (see "Amendment: the page takes the focus (R-3)").

## Second iteration (not in v1)

Tore will test Escape himself with a probe and asked to fix the other two ways first. These criteria are
kept, not deleted, and are not part of the definition of done of v1. IDs are unchanged. The Escape parts of AC-7,
AC-14 and AC-33 were taken out of v1 and belong here.

| ID | Criterion | Check |
|---|---|---|
| AC-29 | WHEN Tore presses Escape with a real keyboard on the open extension popup, on macOS and on Debian, THE window SHALL close (by our listener) and the focus SHALL return; Tore reports what he sees, also whether Vivaldi closes the native popup by itself (S-3: it did not in the lab, key delivery by CDP). It is Tore's own probe test. | manual |
| AC-30 | WHILE a window is open, WHEN Escape is pressed, THE document listener (capture phase) SHALL close the window and return the focus to the element that had it before the window opened. | auto: `popup window closes on escape from a document listener and returns the focus` |
| AC-31 | WHILE no window is open, THE Escape key SHALL have no effect: no listener is attached and the event is not touched. | auto: `popup window ignores escape when no window is open` |

## Out of scope

- The bookmark popup and the native buttons of the field: they stay on 080 unless Q-1 says otherwise.
- Popups of the main toolbar, of the panel and of the page; a `PopupWindow` for them is a later spec.
- A generic settings GUI for extensions (options pages), and any change to Vivaldi's own extension system.
- Right-to-left layouts, as in 080.
- The invisible site popup at 480 px that did not reproduce (Q-5): issue [#346](https://github.com/valsar6/VivArcDi/issues/346), a second iteration after 081.
- Re-implementing in our own GUI the permissions, cookies and certificate pages of the site-info popup, unless
  Q-2 says so.

## Spikes (block the design)

Decided by Tore on 2026-11-30: no implementation action before the spikes; the design (`design.md`)
is written only when they have reported (S-1, S-2 and S-3 are measured; Tore decided on 2026-11-30 that they are enough). Each is a read-only task on the lab (Vivaldi 8.3.4191.47, a
throwaway profile, with Tore's agreement), with measures and screenshots, and nothing is committed to `src/`.

- **S-1. Narrow bar. Measured (2026-11-30).** On the lab the site popup is visible and 25 of 25 grid points
  hit it at 360, 480 and 680 px; the fixed rect equals the CSS `top`/`left`; `FloatingPopup` is not involved;
  the hypothesis of `container-type: inline-size` as containing block is FALSIFIED. Tore's 243 px failure
  has another cause, in spec 078 (see Problem). Host test (S-1/B, origin/main 06a1f423, window 1440 by 825, bar
  360 px, left): the DOM is `body > #app > #browser` and `#app` has only `#browser` as child. Two test hosts
  (`position: fixed`, z-index 99999), one a child of `#app` and one a child of `#browser`, were BOTH visible
  above the sidebar and the page (3 of 3 hits), not clipped when half outside the window, received real
  pointer events and input focus, and survived a window resize, a toolbar rebuild, a sidebar move and a tab
  open and close. No difference was measured between the two. Not tested: other Vivaldi versions, private
  windows, and Vivaldi's own popup above a host (the extension popup, z-index 7, is below a high host).
  The host check does not change that the 080 `FloatingPopup` (fixed in place) already escapes the
  clipping; the new host is about not depending on the DOM of the sidebar. Remaining: run the read-only probe `tore-probe-hit.js` on Tore's machine for the 480 px case.
- **S-2. Extension popup anchoring. Measured (2026-11-30).** After `nativeClick`, rewriting the inline
  `left`, `top` and `--anchorPosition` of `div.extension-popup`:
  - PASS: the popup sits under our shortcut; Vivaldi does not reset it when the popup resizes; a click inside
    the popup and a close on an outside click work, also with the node re-parented under `#app`.
  - FAIL: Vivaldi rewrites `left` and `--anchorPosition` on a window resize (our `!important` `left` was
    dropped, `top` stayed) and they stay Vivaldi's after the restore; moving the sidebar to the right and
    back while open does not re-apply ours; a second open reuses the style, so our `top` leaked into the next
    open (it must be removed on close).
  - Inconclusive: Escape (no unmodified baseline).
  - Not needed: re-parenting the extension popup under `#app`; it is already a root-level fixed element with
    no clipping ancestor.
  - Inferred, not measured: the wrapper needs a `MutationObserver` and a resize listener that re-apply, and a
    release on close. A wrapper that never touches Vivaldi's inline style (for example a `transform` on the
    node) is untested and is a candidate: spike S-3 (below).
- **S-3. Transform wrapper. Measured (2026-11-30, same lab and base as S-1/B).** Only `translate` or
  `transform` (the two behave the same) written on `div.extension-popup`; Vivaldi's `left`, `top` and
  `--anchorPosition` untouched.
  - PASS: the popup reaches the target under the shortcut (321, 167, 1 px off); it survives the popup's own
    resize (only the height changes); a click inside works; an outside click closes it.
  - FAIL unless handled: a window resize from 1440 to 1240 (Vivaldi rewrites its `left` from 1134 to 934, our
    fixed offset then lands at x=121 instead of 321; a recompute after the resize fixes it, and a second one
    is needed on the way back, because the offset is relative to Vivaldi's anchor, so every Vivaldi rewrite
    needs a new measure); the sidebar moved right and back (the popup stays, the offset is stale; PASS once
    re-placed); a second open (the `translate` persists in the node style: clear it on close).
  - Arrow: `--anchorPosition` stays 194 px from the popup's left, so the arrow sits about 190 px right of the
    shortcut (WRONG). Writing `--anchorPosition` fixes it, which a transform alone does not do; or hide the
    arrow with a CSS rule on our floating state.
  - Against S-2 (inline rewrite): both need re-placing on a resize, on a sidebar move and on every Vivaldi
    rewrite, and a release on close. The transform does not fight Vivaldi's own writes (no loop), while the
    inline rewrite loses its `!important` `left` on a resize.
  - Escape baseline (an unmodified popup opened by a real pointer click on the native Extensions button):
    Escape does NOT close extension popups in this lab (the count stays 1; the keys are delivered by CDP,
    inferred, so a real keyboard may differ); an outside click closes. Amendment of 2026-11-30: our own
    document listener would close the window on Escape (FR-11, AC-30, second iteration, not in v1).

## Open questions

- [x] **Q-1.** Answered (Tore, 2026-11-30): yes, absorb in two steps. Does 081 supersede or absorb the `FloatingPopup` of 080? Recommendation: absorb, in two
  steps. (1) 081 builds `PopupWindow` and `PopupPlacement` and moves the site popup to
  `SiteSettingsPopupWindow`; `FloatingPopup` then serves only the native bookmark popup, which no command of
  ours opens. (2) A later spec decides the bookmark popup; if it moves too, `FloatingPopup` is deleted.
  080 stays `Approved`/`Implemented` as history and is not marked `Superseded`: its measures (the clipping
  ancestors, the scroll container, the 5 by 5 grid) are still the reference. Its tests for the site popup
  move with the code.
- [x] **Q-2.** Answered (Tore, 2026-11-30): C, wrap the native popup and take over the anchor, the position and the clamp; the native base is maintained upstream and our customization gives the graphic effect. Reuse or wrap the native popups, or build our own GUI? This is the big decision.
  Options: (A) own GUI, rebuilt in our components: full control and no dependency on Vivaldi's markup, but a
  large job and the loss of everything the native site-info popup does (permissions, cookies, certificate);
  (B) re-parent the native node into our host: Vivaldi renders it with React, and moving the node breaks its
  updates and events; (C) wrap: the native popup stays where Vivaldi puts it and we take over only the
  anchor, the position, the stacking and the clamp, as 080 does; (D) for the extension, build the host
  ourselves and load the popup page of the extension (the `popupUrl` that `executeExtensionAction` returns,
  see `src/core/browser/BrowserExtensions.ts:11-13`) in a `webview` with the extension's partition.
  Recommendation: C for both in this spec, behind the `PopupWindow` seam: the subclass owns "what is the
  content" and today that is the native element. The base stays the same if a later spec replaces the
  content with an own GUI (A or D). D needs a spike first (does the extension popup work in a `webview` we
  create, with the right partition and size?); do not decide D without it. B is not recommended.
- [x] **Q-3.** Answered (Tore, 2026-11-30): the host is a new `div` that is a child of `#app`. NOT NEEDED in v1 (D-1 of the design, 2026-11-30: the site popup stays in place with `position: fixed`, nothing is moved; the extension popup needs no host); kept as history, with the measured tie. Measured by
  S-1/B: a measured tie with a host under `#browser` (both visible above the sidebar and the page, not
  clipped, real pointer events and focus, they survive resize, toolbar rebuild, sidebar move and tab
  changes). `#app` buys nothing over `#browser` and costs nothing, so Tore's choice stays. `position: fixed`,
  `z-index` above the sidebar (3 in 080), `pointer-events` only on the window; added on open and removed on
  close (NFR-2). A wrapped native popup (Q-2 = C) stays where Vivaldi renders it when that is outside the
  sidebar (the extension popup, S-2) and is hosted from outside the tab bar wrapper otherwise (the site
  popup: the design decides). `#app` is not in `src/selectors/` today: it is added there (NFR-4). Not
  tested: other versions, private windows, Vivaldi's own popup above a host.
- [x] **Q-4.** Answered (Tore, 2026-11-30): option (b), the transform wrapper, with a re-measure on every Vivaldi rewrite (`ResizeObserver` and `MutationObserver`), a release on close (style cleared), the arrow hidden by CSS in v1, and no write to Vivaldi's `left`, `top` or `--anchorPosition`; implemented by the dedicated class of FR-10. How does the extension popup follow our shortcut? Spikes S-2 and S-3 are measured. Options:
  (a) rewrite Vivaldi's inline `left`/`top`/`--anchorPosition` (S-2): Vivaldi overwrites them on a resize and
  the style leaks into the next open; (b) a `transform` wrapper that never writes Vivaldi's properties (S-3):
  no loop with Vivaldi, but the offset is relative to Vivaldi's anchor, so it needs re-measuring on every
  Vivaldi rewrite, the arrow is wrong unless hidden or written, and the `translate` must be cleared on
  close. Recommendation (the spike's, for Tore to decide): (b), with a `ResizeObserver` and a
  `MutationObserver` that re-measure and re-place on every Vivaldi rewrite and on a sidebar move, a release
  on close, and the arrow hidden by a CSS rule in v1 (no write to Vivaldi's properties). If both fail, D of
  Q-2, which Tore did not choose. Open until Tore decides.
- [x] **Q-5.** Answered (Tore, 2026-11-30): moved out of this spec to issue [#346](https://github.com/valsar6/VivArcDi/issues/346), for a second iteration after 081; the probe is at `~/Desktop/sonde-vivarci/081-popup-window/tore-probe-hit.js`. The in-sidebar symptom of #334 did not reproduce. Tore's screenshot of the site popup
  invisible with a 480 px bar did not reproduce either (S-1) and is unexplained; the 243 px click failure
  is a different cause, in spec 078. Recommendation: run the probe `tore-probe-hit.js` on Tore's machine
  and, before the design, Tore names the layout of the two recordings (where the Extensions item is, whether
  the main toolbar is hidden, `render_in_dropdown`). The 480 px case is now #346; AC-16 stays here as its regression guard. Recommendation for Tore: the case does not concern the design of
  `PopupWindow`; move it to a separate issue (with the probe `tore-probe-hit.js`) so that it no longer blocks
  approval, and keep AC-16 as the regression guard of C-3.
- [x] **Q-6.** Answered (Tore, 2026-11-30): the recommendation. Shape of the command. Recommendation: no new `Command` interface. `AddressAction`
  (`src/modules/addressactions/AddressAction.ts`) already is the command (`run()`); each action receives
  its `PopupWindow` and the button element it was clicked from, and calls `window.toggle(anchor)`. A small
  `PopupWindows` registry (a mediator) closes the open one when another opens (FR-5).
- [x] **Q-7.** Answered (Tore, 2026-11-30): the recommendation. Placement defaults. Recommendation: below the anchor with a gap of 4 px, aligned to its start
  (its end for a sidebar on the right), flipped above when there is not room below and more room above, and
  clamped with a margin of 8 px to the window; maximum size is the window minus the margins, content
  scrolls inside.
- [x] **Q-8.** Answered (Tore, 2026-11-30): the recommendation. Closing a wrapped native popup. Recommendation: `PopupWindow` closes by asking Vivaldi to
  close it the way a user does (Escape on the popup, a press outside), and follows Vivaldi's own close (the
  node disappears) to run its cleanup; it does not remove a native node itself.
- [x] **Q-9.** Answered (Tore, 2026-11-30): the recommendation. The bookmark button. Recommendation: out of scope here (no command of ours opens it); a
  `BookmarkPopupWindow` is a follow-up if Tore wants it, and 080's `FloatingPopup` stays until then.
- [x] **Q-10.** Answered (Tore, 2026-11-30): the recommendation. Names and folder. Recommendation: `src/modules/addressactions/popups/` with
  `PopupWindow.ts`, `PopupPlacement.ts`, `PopupWindows.ts`, `SiteSettingsPopupWindow.ts` and
  `ExtensionSettingsPopupWindow.ts`, and the base moved to `src/shared/` only when a second module uses it.
- [x] **Q-11.** Answered (Tore, 2026-12-07): the recommendation; evaluate on the lab after the site fix, and a hidden
  shortcut is a matter of 078. Is the extension popup at the bottom bar part of this amendment? No run has reached it: the AC-18
  scenario stops at the site case. Its selector (`#browser > div.extension-popup`) does not depend on the placement.
  But the note of T13 says the bottom bar keeps the class `narrow`, and `address-actions.scss:95-97` hides the
  extension shortcut in a narrow bar, so there may be nothing to click (inferred, not measured). Recommendation:
  AC-18 stays; run the scenario on the lab after the site fix. A popup that opens and is misplaced is fixed here. A
  hidden shortcut is a matter of 078: open an issue and decide there, without changing the rule here.
- [x] **Q-12.** Answered (Tore, 2026-12-07): yes. FR-15 and AC-48 ignore a popup that was open before the request. Recommendation: yes; it needs no
  knowledge of where the bar is, and it keeps the main toolbar's popup native.
- [x] **Q-13.** Answered (Tore, 2026-12-07): yes, covered with no live criterion of its own. The tab bar at the top: 080 measured the same parent there, so the extended lookup covers it too.
  Recommendation: accept it as a consequence (case C-6 already names the top), with no live criterion of its own;
  it is not verified until someone runs it.
- [x] **Q-14.** Answered (Tore, 2026-12-07): a separate issue against [078](../078-url-pill-actions/spec.md); AC-18 and
  its scenario stay unchanged. (Revision of 2026-12-07.) The extension shortcut is hidden with the bar at the top or at
  the bottom, so AC-18 stays red at `[bottom]` until 078 decides; the red step is a known failure.

## References

- Issues [#334](https://github.com/valsar6/VivArcDi/issues/334) (extension popup) and
  [#333](https://github.com/valsar6/VivArcDi/issues/333) (site and bookmark popups).
- Issues [#453](https://github.com/valsar6/VivArcDi/issues/453) (bottom bar) and
  [#423](https://github.com/valsar6/VivArcDi/issues/423) (snapshot watch).
- [078 Address field actions](../078-url-pill-actions/spec.md), part C (extension shortcut).
- [080 Address field popups float above the sidebar](../080-address-popups-escape-sidebar/spec.md).
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md).
- [Command](https://refactoring.guru/design-patterns/command),
  [Template Method](https://refactoring.guru/design-patterns/template-method),
  [Mediator](https://refactoring.guru/design-patterns/mediator).
