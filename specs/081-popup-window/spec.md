# 081 PopupWindow: popups of the address field live outside the sidebar

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Extends | [078](../078-url-pill-actions/spec.md) (the buttons and their actions). Relates to [080](../080-address-popups-escape-sidebar/spec.md) (`FloatingPopup`, see Q-1), [074](../074-toolbar-waves/spec.md) and [076](../076-compact-breaking-wave/spec.md). |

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
The sidebar and the tab list stay still. I close the window with Escape, with a click outside it or by
clicking the button again. Only one such window is open at a time. A popup larger than the window is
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
- **FR-3.** The shown element SHALL not be a descendant of the sidebar (`#tabs-container`,
  `.tabbar-wrapper`, `.toolbar-tabbar-before`): it SHALL be, or SHALL be shown in, a host that is a direct
  child of `#browser`, `position: fixed`, above the sidebar (Q-3). Its size SHALL not depend on the size of
  the sidebar.
- **FR-4.** Opening and closing SHALL NOT change the rect of the sidebar, of `.tab-strip`, the `scrollTop`
  of the tab list or the width of its scrollbar (the rule of 080, AC-5 and AC-8, kept).
- **FR-5.** `PopupWindow` SHALL close on Escape, on a pointer press outside the window and outside its
  anchor, on a second click of the anchor, when a second `PopupWindow` opens (one at a time), when the
  active tab or the window loses focus where the native popup does, and on `stop()` of the module. After
  `close()`, nothing it added SHALL remain: no element, no listener, no observer, no style, no attribute.
- **FR-6.** `SiteSettingsPopupWindow` SHALL show the site settings of the active tab (the content of
  Vivaldi's site-info popup, Q-2). `ExtensionSettingsPopupWindow` SHALL show the popup of one extension, the
  one the extension shortcut shows (Q-2).
- **FR-7.** `SiteControlsAction` and `ExtensionShortcutAction` SHALL stay the commands: their `run()` SHALL
  ask their `PopupWindow` to open or toggle with the button as anchor, and SHALL NOT place or style anything
  (Q-6).
- **FR-8.** WHERE an extension has no popup, its action SHALL run as in 078 (FR-4b, the fallback with
  `executeExtensionAction`) and no `PopupWindow` SHALL be shown.
- **FR-9.** A failure to build or place a window SHALL be logged by the module and SHALL leave Vivaldi
  working: the action falls back to what 078 does today (the native popup).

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
| Placement | Offsets measured from the native popup at the moment it appears (`FloatingPopup.ts:128-133`) | `PopupPlacement` from the anchor rect and the window size |
| Close | Vivaldi's own | `PopupWindow` closes, Vivaldi's close is followed for wrapped native content (Q-8) |

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE class `PopupWindow` SHALL be abstract: it SHALL NOT be instantiable, and `SiteSettingsPopupWindow` and `ExtensionSettingsPopupWindow` SHALL extend it and implement every hook. | auto: `popup window is abstract and both concrete windows extend it` |
| AC-2 | WHEN there is room, THE placement SHALL put the window below the anchor, aligned to its start. | auto: `popup placement puts the window below the anchor` |
| AC-3 | IF there is not room below the anchor, THEN THE placement SHALL flip the window above it, and IF neither fits, THEN clamp it in the window. | auto: `popup placement flips above and clamps in the window` |
| AC-4 | WHERE the sidebar is on the right, THE placement SHALL align the window to the end of the anchor and keep it inside the window. | auto: `popup placement aligns to the end for a sidebar on the right` |
| AC-5 | WHEN the anchor, the popup or the window is resized or the anchor moves, THE window SHALL be placed again, at most once per animation frame. | auto: `popup window places again on resize in one frame` |
| AC-6 | WHEN the window is closed, THEN no element, listener, observer, style or attribute that it added SHALL remain. | auto: `popup window close leaves nothing behind` |
| AC-7 | WHEN Escape is pressed, or the pointer is pressed outside the window and its anchor, or the anchor is clicked again, THE window SHALL close; WHEN a second window opens, THE first SHALL close. | auto: `popup window closes on escape, outside press, second click and a second window` |
| AC-8 | WHEN a button's action runs, THE action SHALL ask its `PopupWindow` to open with the button as anchor and SHALL NOT touch the position or the style of the popup. | auto: `address actions open their popup window with the button as anchor` |
| AC-9 | WHERE an extension has no popup, THE shortcut SHALL run the action as in 078 and SHALL show no window. | auto: `extension shortcut without a popup shows no popup window` |
| AC-10 | IF building or placing the window throws, THEN THE module SHALL log it and fall back to the native popup. | auto: `popup window failure logs and falls back to the native popup` |
| AC-11 | WHEN the site-controls button is clicked, THE site settings window SHALL be visible, lie inside the window, not be a descendant of the sidebar, and be placed under the button (its top within 16 px of the button's bottom and its left within the button's width of the button's left, unless clamped). | live: `site settings window opens under its button outside the sidebar` |
| AC-12 | WHEN the extension shortcut is clicked, THE extension popup SHALL be visible, inside the window, hit-testable on a 5 by 5 grid, and placed under the shortcut, not under the toolbar Extensions button. | live: `extension popup opens under its shortcut` |
| AC-13 | WHILE a window is open, THE rects of the sidebar and of `.tab-strip`, the `scrollTop` of the tab list and the scrollbar width SHALL equal those before, with a list long enough to scroll, on the left, on the right and in compact. | live: `popup window keeps the sidebar still` |
| AC-14 | WHEN a window is open and Escape is pressed, or the page is clicked, THE window SHALL be gone, with no element of ours left in `#browser`. | live: `popup window closes and leaves #browser as it was` |
| AC-15 | WITH a popup taller or wider than the free space (the 380 by 560 extension popup in a small window), THE window SHALL stay inside the window of the browser. | live: `large extension popup stays inside the window` |
| AC-16 | WHEN Tore clicks the site-controls and the extension buttons on the left, on the right and in compact, THE windows SHALL look and behave as in Arc: under the button, over the page, sidebar still, closing as expected. | manual |

## Out of scope

- The bookmark popup and the native buttons of the field: they stay on 080 unless Q-1 says otherwise.
- Popups of the main toolbar, of the panel and of the page; a `PopupWindow` for them is a later spec.
- A generic settings GUI for extensions (options pages), and any change to Vivaldi's own extension system.
- Right-to-left layouts, as in 080.
- Re-implementing in our own GUI the permissions, cookies and certificate pages of the site-info popup, unless
  Q-2 says so.

## Open questions

- [ ] **Q-1.** Does 081 supersede or absorb the `FloatingPopup` of 080? Recommendation: absorb, in two
  steps. (1) 081 builds `PopupWindow` and `PopupPlacement` and moves the site popup to
  `SiteSettingsPopupWindow`; `FloatingPopup` then serves only the native bookmark popup, which no command of
  ours opens. (2) A later spec decides the bookmark popup; if it moves too, `FloatingPopup` is deleted.
  080 stays `Approved`/`Implemented` as history and is not marked `Superseded`: its measures (the clipping
  ancestors, the scroll container, the 5 by 5 grid) are still the reference. Its tests for the site popup
  move with the code.
- [ ] **Q-2.** Reuse or wrap the native popups, or build our own GUI? This is the big decision.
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
- [ ] **Q-3.** Where does the host live? Recommendation: a direct child of `#browser`, `position: fixed`,
  `z-index` above the sidebar (3 in 080) and at the level of the native popups (7 measured for
  `div.extension-popup`), with `pointer-events` only on the window. It is added when a window opens and
  removed when it closes (NFR-2). A wrapped native popup keeps its own parent when the host is not needed.
- [ ] **Q-4.** How does the extension popup follow our shortcut? The native popup is placed by Vivaldi
  with inline `left`/`top` and `--anchorPosition` (the arrow) relative to the Extensions toolbar button.
  Recommendation: after `nativeClick` of the toolbar button, wait for `div.extension-popup`, then write
  its `left` and `top` from `PopupPlacement` and set `--anchorPosition` to the distance of the anchor's
  centre from the popup's left; watch the inline style and write it again if Vivaldi resets it. To verify in
  the design: whether Vivaldi rewrites `style` on its own (a spike on the lab). If it does, the fallback is D
  of Q-2.
- [ ] **Q-5.** The in-sidebar symptom of #334 did not reproduce. Recommendation: before the design, Tore
  names the layout of the two recordings (where the Extensions item is, whether the main toolbar is hidden,
  `render_in_dropdown`); the analyzer reproduces it on the lab. This spec fixes the anchoring (measured)
  and the stacking by construction (FR-3); the in-sidebar case gets its own `live:` scenario only once
  reproduced.
- [ ] **Q-6.** Shape of the command. Recommendation: no new `Command` interface. `AddressAction`
  (`src/modules/addressactions/AddressAction.ts`) already is the command (`run()`); each action receives
  its `PopupWindow` and the button element it was clicked from, and calls `window.toggle(anchor)`. A small
  `PopupWindows` registry (a mediator) closes the open one when another opens (FR-5).
- [ ] **Q-7.** Placement defaults. Recommendation: below the anchor with a gap of 4 px, aligned to its start
  (its end for a sidebar on the right), flipped above when there is not room below and more room above, and
  clamped with a margin of 8 px to the window; maximum size is the window minus the margins, content
  scrolls inside.
- [ ] **Q-8.** Closing a wrapped native popup. Recommendation: `PopupWindow` closes by asking Vivaldi to
  close it the way a user does (Escape on the popup, a press outside), and follows Vivaldi's own close (the
  node disappears) to run its cleanup; it does not remove a native node itself.
- [ ] **Q-9.** The bookmark button. Recommendation: out of scope here (no command of ours opens it); a
  `BookmarkPopupWindow` is a follow-up if Tore wants it, and 080's `FloatingPopup` stays until then.
- [ ] **Q-10.** Names and folder. Recommendation: `src/modules/addressactions/popups/` with
  `PopupWindow.ts`, `PopupPlacement.ts`, `PopupWindows.ts`, `SiteSettingsPopupWindow.ts` and
  `ExtensionSettingsPopupWindow.ts`, and the base moved to `src/shared/` only when a second module uses it.

## References

- Issues [#334](https://github.com/valsar6/VivArcDi/issues/334) (extension popup) and
  [#333](https://github.com/valsar6/VivArcDi/issues/333) (site and bookmark popups).
- [078 Address field actions](../078-url-pill-actions/spec.md), part C (extension shortcut).
- [080 Address field popups float above the sidebar](../080-address-popups-escape-sidebar/spec.md).
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md).
- [Command](https://refactoring.guru/design-patterns/command),
  [Template Method](https://refactoring.guru/design-patterns/template-method),
  [Mediator](https://refactoring.guru/design-patterns/mediator).
