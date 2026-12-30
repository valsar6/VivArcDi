# 082 Address edit popup: the address field as a PopupWindow

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-30 (Q-1 to Q-9 answered as recorded below). Amendment of 2026-11-30 (the measured fixed native field replaces the transform wrapper and the hidden pill; AC-2, AC-6, AC-8, AC-10, AC-15, AC-16 and AC-17 corrected; AC-23 and AC-24 added), approved by Tore 2026-11-30 |
| Amended by | [093 Site controls open the site info](../093-site-controls-focus/spec.md) (2026-12-06): the part of the trigger rule that clears the ignored press on the next task is superseded: the mark lasts `IGNORE_FOCUS_MS` (300 ms) and restarts on every ignored press. AC IDs and test names of this spec do not change. |
| Amended by | [096 Site controls panel](../096-site-controls-panel/spec.md) (approved by Tore 2026-12-08, in chat): focusing a control the trigger ignores inside the address field, for example with Tab, no longer opens the panel (FR-2, AC-2); the info icon is now the only way of ours to Vivaldi's site info (FR-5, AC-6 unchanged). |
| Amendment | 2026-12-08, issue [#478](https://github.com/valsar6/VivArcDi/issues/478): a real press on the info icon of the panel never reaches it, because Vivaldi's right `.toolbar-insideinput` paints above it; AC-25 added (see the amendment below). Approved by Tore, 2026-12-08 |
| Amendment | 2026-12-11, issue [#519](https://github.com/valsar6/VivArcDi/issues/519): Escape reaches Vivaldi before the panel closes (FR-8, AC-10 changed), and the field stays where the panel places it in a right bar under 360 px (FR-4 changed, FR-15, AC-26 and AC-27 added). See [the amendment](#amendment-of-2026-12-11-escape-and-the-narrow-right-bar-issue-519). Approved by Tore, 2026-12-11; not yet implemented |
| Amendment | 2026-12-11, lab of issue [#519](https://github.com/valsar6/VivArcDi/issues/519): AC-17 measures the sidebar as the user sees it (the tab slots, the scroll of the column, the strip frame with `--vivarcdi-strip-overflow`), no longer the box of `.tab-strip`; the live check name does not change. See [the amendment](#amendment-of-2026-12-11-ac-17-measures-the-visible-sidebar). Approved by Tore, 2026-12-11; not yet implemented |
| Amendment | 2026-12-16, issue [#621](https://github.com/valsar6/VivArcDi/issues/621): a blur that gives the focus to the page while the native site popup is still opening no longer closes the popup window; AC-28 added, then AC-29: the site popup window presses the native button again once when Vivaldi lost the first press (see the amendment below). AC-28 approved by Tore, 2026-12-16, in chat; AC-29 pending his review of the pull request |
| Amendment | 2026-12-30, "Marea": the panel is 560 px wide, with a 32 px radius, water at its bottom and a search icon (FR-3 and AC-3 changed; FR-16 to FR-18 and AC-30 to AC-32 added). See [the amendment](#amendment-of-2026-12-30-marea). Approved by Tore, 2026-12-30, in chat; not yet implemented. Corrected the same day with the lab measures (E-6, FR-7, FR-16, FR-18, AC-3, AC-18, AC-30, AC-31 changed; FR-19 and AC-33 to AC-35 added; Q-20 to Q-23): approved by Tore, 2026-12-30, in chat |
| Extends | [081](../081-popup-window/spec.md) (Approved and implemented on `origin/main`: the `PopupWindow` base, `PopupPlacement`, `PopupWindows`, the animation rule and the one-at-a-time rule; D-1: wrapped native content stays in place with `position: fixed`, no host). Relates to [074](../074-toolbar-waves/spec.md), [076](../076-compact-breaking-wave/spec.md), [078](../078-url-pill-actions/spec.md). |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In Arc, a click on the address pill of the sidebar does not edit the pill in place. The pill disappears and a
floating panel opens over the top-left of the sidebar: the URL in a top row, already selected, and a list of
suggestions below. Tore decided on 2026-11-30 that this is a third implementation of the `PopupWindow` base of
[081](../081-popup-window/spec.md), in its own spec: `AddressEditPopupWindow`. In Vivaldi the focused address
field widens inside the sidebar and, in a narrow bar, overflows and pushes the buttons; the panel replaces that
with a window that floats above the sidebar, and the sidebar does not move.

The mechanism is measured (amendment of 2026-11-30, below): the native field itself becomes the panel. It is
taken out of flow with `position: fixed`, kept over its own resting rect and at least 560 px wide (240 px before
2026-12-30), and the
height of its toolbar is frozen so the column does not move. Vivaldi's field keeps the focus, the whole-URL
selection, the typing, its omnibox dropdown, the arrows and Enter (lab, Vivaldi 8.3.4191.47, `origin/main`
35ae350d).

## The problem

### Reference: Arc (frames of a recording)

Source: Tore's screen recording of Arc. The recording was viewed by Claude ONLY as frames (2 per second, 12
frames), not as video: what follows is read from still images, and motion, timing and the exact curve of the
animation were not observed.

| Seen in the frames | Value |
|---|---|
| At the click | The pill disappears; a floating panel appears anchored at the top-left of the sidebar |
| Look | Rounded corners, a large soft shadow |
| Width | WIDER than the sidebar: about 240 px against about 187 px in the frame; it floats above the sidebar and overhangs the page |
| The sidebar below | Does not move and does not change size |
| Top row | Favicon, the URL already fully SELECTED (so it can be retyped), an info icon on the right |
| List below | The first item highlighted, then recent or open tabs and sites (for example MahjongSoul, Amazon, eBay, Contact the Team) |
| Resting pill, on hover | Small icons on the right (extension, link, reader): these are the buttons of [078](../078-url-pill-actions/spec.md) |
| Close | A click outside: the panel disappears and the pill returns, with no jump |

NOT visible in the recording: the keyboard (Enter, arrows, Escape), whether the suggestions are open tabs only
or also searches, how the list is ordered, the animation.

### Vivaldi today

Measured on the lab (Vivaldi 8.3.4191.47, address field in the tab bar):

| Aspect | Today |
|---|---|
| Field at rest | `div.UrlBar-AddressField[data-name=AddressField]` with CSS `min-width: 100%` of the bar |
| Field on `focus-within` | 348 px wide: it widens INSIDE the sidebar; in a 243 px bar it is clipped by the sidebar and pushes our 078 group from x 228..274 to x 345..391, outside the column (x 41..284): this is the bug Tore reported |
| Bar narrower than about 360 px | The field overflows and shifts the buttons to the right |
| Suggestions | `.OmniDropdown` (with `ul.OmniDropdown-Collection`), `position: absolute`, inside the address field, so inside `#tabs-container`, not at the root; clipped by the sidebar in a narrow bar (S-2) |
| Buttons of 078 | Drawn in the right container of the field (`src/styles/address-actions.scss:80-97`); they move with it |

The shifting of the buttons is also the cause of the click failure of issue
[#334](https://github.com/valsar6/VivArcDi/issues/334) (the click never reaches our button, because the field takes
focus on `mousedown` and the buttons slide before `mouseup`). That failure is handled by the amendment Q-7 of
[078](../078-url-pill-actions/spec.md) on branch `docs/078-narrow-click` and is NOT part of this spec. This spec
removes the cause for the editing state; it does not replace that fix for the resting pill.

## Decision

1. The address field in edit state is an `AddressEditPopupWindow`, a concrete class of the `PopupWindow` of
   [081](../081-popup-window/spec.md), next to `SiteSettingsPopupWindow` and `ExtensionSettingsPopupWindow`. It
   uses the placement, the animation rule, the one-at-a-time rule and the close rules of 081. The panel is the
   native field taken out of flow with `position: fixed`, exactly as the site popup of 081 stays in place with
   `position: fixed` (081/D-1): no host element, no re-parenting of the native field.
2. 081 decided to wrap the native popup (decision C of its Q-2). Here the native omnibox dropdown is wrapped the
   same way (Q-1); the field itself is kept and made the panel (Q-2).
3. The anchor is the resting pill; the panel is placed over it, not under it (Q-6): this is the one difference
   from the popups of 081, which open under a button.
4. Behavior of the sidebar is the rule of 080 and 081: the rect of the sidebar, of `.tab-strip` and of
   `.toolbar-tabbar-before` (or `.toolbar-tabbar-after`), the `scrollTop` of the tab list and the width of its
   scrollbar do not change while the panel is open.

## User stories

- **US-1.** As a Vivaldi user with a narrow sidebar, I want to type an address without the field pushing the
  buttons around, so that the sidebar stays still.
- **US-2.** As a user, I want a click on the address to select the whole URL and show suggestions in a panel over
  the page, as in Arc, so that I retype or pick a tab at once.
- **US-3.** As a maintainer, I want the address panel to be one more `PopupWindow`, so that it shares the
  placement, the animation and the closing rules of the other popups.

## Expected behavior

I click the address pill. The pill becomes a panel in its place: the native field is lifted out of the bar over
the same spot, at least as wide as the pill and, in a narrow sidebar, wider than it, over the page. The URL is
fully selected and our info icon sits at the right of the top row. Vivaldi's suggestion list opens below when
there is something to suggest. The tab list below does not move. I type and press Enter, or I choose a
suggestion, and the page opens and the panel closes; or I press Escape, and it closes and the focus goes to the
page; or I click outside, and it closes and the pill is back as it was, with no jump.

## Requirements

### Functional

- **FR-1.** `AddressEditPopupWindow` SHALL extend `PopupWindow` (081/FR-1) and SHALL implement every hook of it:
  content, disposal and self-closing.
- **FR-2.** WHEN the resting pill is activated (a pointer press on the field, or the focus shortcut of Vivaldi
  that focuses the address field), THE native field SHALL be taken out of flow and become the panel: it SHALL be
  `position: fixed`, placed over its own resting rect, aligned to the start of the sidebar (to the end when the
  sidebar is on the right), and the height of the toolbar that holds it SHALL be frozen so that the layout does
  not move.
  Amended by [096](../096-site-controls-panel/spec.md) (Tore, 2026-12-08): the focus of a control inside the field that the trigger ignores (our button group, the info icon, Vivaldi's site info and bookmark buttons) is not an activation; only the focus of the address text is.
- **FR-3.** The panel SHALL be at least as wide as the pill and SHALL grow beyond the sidebar when the sidebar is
  narrower than the minimum width of the panel (Q-6): width = the larger of the pill width and a minimum of
  240 px, inside the window with the margin of 081/Q-7 (8 px).
  Amended 2026-12-30: the minimum width is 560 px.
- **FR-4.** The panel SHALL NOT be clipped or moved by the sidebar. It SHALL stay where Vivaldi renders the field:
  no re-parenting of the native field (081/D-1) and no host element. Its own DOM ascendants SHALL NOT be
  restyled; only the field, its input and its toolbar receive the inline styles that FR-2, FR-13 and FR-14
  describe.
  Amended 2026-12-11 (issue #519): and the ones that FR-15 describes.
- **FR-5.** The top row SHALL be the native field itself (Vivaldi's favicon and URL), with our info icon at its
  right. The URL SHALL be fully selected when the panel opens (Q-4). WHEN the site settings popup window of 081
  exists (option `siteControls` on), the info icon SHALL open it with the field as anchor (Q-8); by the
  one-at-a-time rule that closes the panel.
- **FR-6.** Under the top row the panel SHALL show Vivaldi's native suggestion list (Q-1), kept inside the fixed
  field: the list SHALL NOT be clipped by the sidebar. The first item is Vivaldi's own highlight; the panel does
  not build, rank or replace suggestions.
- **FR-7.** The panel SHALL close, per 081/FR-5, on a pointer press outside it, on Escape, when another
  `PopupWindow` opens, and on `stop()` of the module; and it SHALL close when a suggestion is chosen, when the
  address is submitted, and on Tab (Q-3). On close the pill SHALL come back with no jump: the same rect, the same
  text, no flash, the inline styles of the field, of its input and of its toolbar as they were found.
  Amended 2026-12-30 (measured): Vivaldi's suggestion list SHALL close with the panel, in every way of closing it.
- **FR-8.** The keyboard SHALL behave as Q-3 says: Enter opens the highlighted suggestion, or the typed text if
  none is highlighted; Up and Down move the highlight; Escape closes the panel and returns the focus to the page
  (the active tab), not to the pill; Tab closes it. Enter and the arrows are Vivaldi's own behaviors and SHALL
  NOT be prevented; Escape and Tab are ours.
  Amended 2026-12-11 (issue #519): Escape SHALL NOT be prevented either. Vivaldi handles it
  first (it reverts the field to the address of the active tab and closes its suggestion list); then the panel
  closes and the focus goes to the page. Tab stays ours.
- **FR-9.** Opening and closing SHALL NOT change the rect of the sidebar, of `.tab-strip` or of the toolbar that
  holds the field, the `scrollTop` of the tab list or the width of its scrollbar (the rule of 080 and 081/FR-4).
- **FR-10.** WHILE the panel is open, the hover icons of the resting pill (extension, link, reader: the buttons of
  078) SHALL be hidden without changing their box and SHALL NOT be clickable; after close they SHALL be where
  they were (Q-5, Q-7). This spec does not add or move them; the `reader` icon is not built by 078 and stays out
  of scope.
- **FR-11.** A failure to build or place the panel SHALL be logged and SHALL leave Vivaldi working: the native
  field falls back to its own editing, with no style left on it (081/FR-9).
- **FR-12.** The behavior SHALL be a module option (`addressEdit`), OFF for the first release (Q-9) and turned on
  in the shipped config once Tore has checked AC-22: on by default since 0.79.1. WHERE the option is off, nothing
  of this spec SHALL be added to the field.
- **FR-13.** WHILE the panel is open, IF Vivaldi rewrites the frozen `min-height` of the toolbar, THE component
  SHALL write it again, driven by a `MutationObserver` and at most once per frame, never by polling.
- **FR-14.** WHEN the panel closes or the module stops, THE `style` attribute of the field, of its input and of
  its toolbar SHALL be as it was found: every property the panel wrote SHALL be restored with its former value
  and priority, and the ones that were absent SHALL be removed.
- **FR-15.** (Amendment of 2026-12-11.) WHILE the panel is open, THE drawn rect of the field
  SHALL be the one the placement computes, whatever offset Vivaldi's own rules add to the focused field: in
  particular the rule for a tab bar that is not `.wide` (under 360 px) with the sidebar on the right, which sets
  `transform: translateX(-100%)` and `right: -100%` on `.UrlBar-AddressField:focus-within` (Vivaldi
  8.3.4191.57, `style/common.css`). The properties the panel writes for this follow FR-14.
- **FR-16.** (Amendment of 2026-12-30.) WHILE the panel is open, ITS corners SHALL have a 32 px
  radius and its top row SHALL be 62 px high.
  Amended 2026-12-30 (measured): Vivaldi's loading counter ("0/1"), which it draws at the right edge of the field
  against the site information icon, SHALL NOT be drawn in the open panel.
- **FR-17.** (Same amendment.) WHILE the panel is open, THE bottom of the panel, under the last row of content
  (under the address row when the panel grows upward, FR-19),
  SHALL show two still layers of water in the highlight color of the theme. The water SHALL NOT take pointer events,
  SHALL be clipped by the radius of the panel and SHALL NOT be animated.
- **FR-18.** (Same amendment.) WHILE the panel is open, THE top row SHALL start with a search icon of 16 px in the
  stroke of the address buttons, in place of Vivaldi's site badge; IF the badge warns that the page is not secure or
  dangerous, THEN the badge SHALL stay and the search icon SHALL NOT be drawn (Q-19).
  Amended 2026-12-30 (measured): the badge has no width in our address bar today, so "stay" means that the open panel
  SHALL show its icon again, without its "Not Secure" text, whose message is in its tooltip. WHILE the person types,
  Vivaldi takes the warning off the badge and the search icon SHALL come back.
- **FR-19.** (Amendment of 2026-12-30, measured.) WHILE the room above the resting pill is larger than the room below
  it, THE panel SHALL grow upward: its bottom edge stays on the bottom edge of the pill, the address row stays at the
  bottom and Vivaldi's list opens above it, inside the window.

### Non-functional

- **NFR-1.** Classes follow [CONTRIBUTING.md](../../CONTRIBUTING.md#principles): the activation, the field layout
  with the toolbar freeze and the info icon are separate classes, injected, testable with fakes; placement is
  `PopupPlacement` of 081 with no DOM access.
- **NFR-2.** The panel SHALL cost nothing while closed: no element, no observer, no listener of the window
  (081/NFR-2). The module keeps one activation trigger: a `pointerdown` and a `focusin` listener on the document,
  which only look at the address field.
- **NFR-3.** Code SHALL be written test-first: each `auto:` test is seen to fail first; each `live:` scenario is
  written before the feature.
- **NFR-4.** Vivaldi markup (the field, its input, its toolbar, the dropdown, the native controls inside it) SHALL
  be read through `context.selectors`, versioned in `src/selectors/`.
- **NFR-5.** The panel SHALL write nothing to storage and SHALL NOT keep the typed text. It SHALL work in private
  windows too; Vivaldi's suggestions in a private window are Vivaldi's own (Q-1).
- **NFR-6.** Animation follows the rule of 081: `opacity` and `transform` only, 120 ms in and 80 ms out,
  `prefers-reduced-motion` turns it off. The address panel enters with a fade only (no slide); the exit is the
  same frame as the return of the pill (E-9).

## Today and after

| | Today | After |
|---|---|---|
| Edit state | The native field widens in place (348 px on `focus-within`) | `AddressEditPopupWindow`: the native field with `position: fixed`, over the pill (`AddressFieldPanel`) |
| Narrow bar (under about 360 px) | The field overflows, the buttons shift (`src/styles/address-actions.scss:80-97`) | The toolbar height is frozen; the panel overhangs the page; the column stays still |
| Selection | Vivaldi selects on focus (native behavior) | The URL is fully selected on open (Q-4) |
| Suggestions | Vivaldi's dropdown clipped by the sidebar | The same native dropdown, inside the fixed field, unclipped (Q-1) |
| Placement | CSS in the layout of the bar | `PopupPlacement` of 081 with `align: 'over'`, anchor = the pill (Q-6) |
| Hover icons | The buttons of 078 in the field | Hidden without moving while the panel is open, back at close (Q-7) |
| Info icon | – | Our button in the top row, opens the `SiteSettingsPopupWindow` of 081 (Q-8) |
| Close | Blur of the field | Press outside, Escape, Tab, choice, submit, another popup; the pill returns with no jump |
| Option | – | `addressEdit`, on by default since 0.79.1 (`src/config.json`, `AddressActionsOptions.ts`) |

## Cases: placement and animation

The cases of [081](../081-popup-window/spec.md#cases-placement-and-animation) and their common rule apply
(fade and slide of 4 px, 120 ms in, 80 ms out, `opacity` and `transform` only, reduced motion off), with two
differences: the anchor is the pill and the panel is placed OVER it, from its top-left (E-1), and the address
panel enters with a fade only (no slide). Gap 0, margin 8 px. The numbers are confirmed by the measurement of
the amendment.

| Case | Composition | Expected placement | Enter / exit |
|---|---|---|---|
| E-1 | Sidebar left, optimal width (about 360 px) | The field fixed over the pill's top-left, width = the pill width, Vivaldi's list below, over the tab list | Fade; no slide |
| E-2 | Sidebar left, narrow (about 190 px, the width of Arc's frame) | Panel at 560 px (240 px before 2026-12-30): wider than the sidebar, over the page; the column, the toolbar and the strip do not move | Fade; no slide |
| E-3 | Sidebar left, very narrow (under 160 px) | As E-2; the panel keeps the 560 px minimum, inside the window | Fade; no slide |
| E-4 | Sidebar on the right | End of the panel on the end of the pill; it overhangs the page to the left | Fade; no slide |
| E-5 | Compact sidebar, hovered (076) | Over the pill; opening does not make the bar collapse; the bar stays while the panel is open | Fade; no slide while the bar itself animates |
| E-6 | Address field at the bottom of the bar | Over the pill, from its bottom edge: the panel grows UPWARD, the address row stays on the pill and Vivaldi's list opens above it, capped to the room above and scrolling (amended 2026-12-30, FR-19; before: the list opened below the row, where there is no room) | Fade; no slide |
| E-7 | List taller than the window | The list is capped to the window minus the margins and scrolls | Fade only |
| E-8 | Window resized while open | Placed again, at most once per frame, no animation; the panel stays inside the window | none |
| E-9 | Close | The panel leaves and the pill returns in the same frame, same rect, no jump | none (best effort) |

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE class `AddressEditPopupWindow` SHALL extend `PopupWindow` and implement every hook of it. | auto: `address edit popup window extends popup window and implements every hook` |
| AC-2 | WHEN the pill is pressed, or the focus shortcut of Vivaldi focuses the address field, THE native field SHALL be taken out of flow and placed over its resting rect, aligned to its start (its end for a sidebar on the right), and the layout SHALL NOT move. Amended by [096](../096-site-controls-panel/spec.md) (Tore, 2026-12-08): the focus of a control the trigger ignores inside the field does not open the panel. | auto: `address edit popup opens over the pill without moving the layout` (in `AddressEditTrigger.test.ts` for the activation and in `AddressFieldPanel.test.ts` for the placement) |
| AC-3 | THE panel width SHALL be the larger of the pill width and the minimum of 560 px (240 px before 2026-12-30), capped to the window minus twice the margin. | auto: `address edit popup width is the larger of the pill and the minimum` |
| AC-4 | WHERE the sidebar is on the right, THE panel SHALL align to the end of the pill and stay inside the window. | auto: `address edit popup aligns to the end for a sidebar on the right` |
| AC-5 | WHEN the panel opens, THE whole URL of the active tab SHALL be selected in the native input. | auto: `address edit popup selects the whole url on open` |
| AC-6 | THE top row SHALL be the native field with Vivaldi's favicon and the URL, plus our info icon, which SHALL open the site settings popup window of 081 anchored to the field; the suggestion list SHALL be Vivaldi's own, its first item highlighted by Vivaldi. | auto: `address edit popup shows the top row and highlights the first suggestion` (the info icon and the top row; the first-item highlight is proven by AC-24) |
| AC-7 | WHEN a press happens outside the panel, or Escape is pressed, or a second window opens, THE panel SHALL close and the pill SHALL return. | auto: `address edit popup closes on outside press, escape and a second window` |
| AC-8 | WHEN the address is submitted with Enter, or a suggestion is chosen, THE panel SHALL close and Vivaldi SHALL open the address in the active tab; the key and the click SHALL NOT be prevented. | auto: `address edit popup hands the chosen address to vivaldi and closes` |
| AC-9 | WHEN the panel is closed, THEN no element (the info icon included), listener, observer, style or attribute that it added SHALL remain, and the field, its input and its toolbar SHALL have their `style` attributes from before. | auto: `address edit popup close leaves nothing behind` |
| AC-10 | WHEN a key is pressed in the panel, THE panel SHALL follow the keyboard of Q-3: Enter and the arrows SHALL NOT be prevented, Escape SHALL close it and return the focus to the page, and Tab SHALL close it. Amended 2026-12-11 (issue #519): Escape SHALL NOT be prevented; the panel SHALL still be open when the Escape `keydown` has been dispatched, and SHALL close and focus the page after it. | auto: `address edit popup keyboard enter arrows and escape` |
| AC-11 | WHILE the panel is open, THE hover icons of the pill SHALL be hidden without changing their box and SHALL NOT be clickable, and after close the group of 078 SHALL have its rect from before. | auto: `address edit popup hides the pill buttons while open and restores them` |
| AC-12 | IF building or placing the panel throws, THEN THE module SHALL log it and fall back to Vivaldi's own field, with no style left on it. | auto: `address edit popup failure logs and falls back to the native field` |
| AC-13 | WHERE the option `addressEdit` is off, THE field SHALL be Vivaldi's own and nothing of ours SHALL be added. | auto: `address edit popup option off leaves the native field` |
| AC-14 | WHEN the panel opens and closes, THE animation SHALL use only `opacity` and `transform`, and SHALL NOT run with `prefers-reduced-motion: reduce`. | auto: `address edit popup animates opacity and transform only and honors reduced motion` |
| AC-15 | WHEN the pill is clicked on a lab Vivaldi, THE panel SHALL be visible, `position: fixed`, inside the window, unclipped (all points of a 5 by 5 grid inside it hit it or its descendants), and its top-left SHALL be within 4 px of the pill's resting top-left. | live: `address edit popup opens over the pill outside the sidebar` |
| AC-16 | WITH the bar at 190, 243 and 360 px, WHEN the pill is clicked, THE rects of the sidebar and of the column SHALL equal those before, the panel SHALL be wider than the sidebar at 190 px, and after close the rect of the 078 group SHALL equal the one before. | live: `address edit popup keeps a narrow sidebar still` |
| AC-17 | WHILE the panel is open, THE rects of the sidebar, of `.tab-strip` and of the toolbar that holds the field, the `scrollTop` of the tab list and the scrollbar width SHALL equal those before, with a list long enough to scroll, on the left, on the right and in compact. Amended 2026-12-11: the rect of `.tab-strip` is no longer compared. WHILE the panel is open and after it closes, THE rects of the sidebar, of the column and of the toolbar that holds the field, the rects of the `.tab-position` slots of `.tab-strip`, the `scrollTop` and `scrollHeight` of the column, the scrollbar width, the top of the strip frame and the sum of its height and `--vivarcdi-strip-overflow` SHALL equal those before within 1 px, with a list long enough to scroll, on the left, on the right and in compact. | live: `address edit popup keeps the sidebar still` |
| AC-18 | WHEN the panel is closed by a press outside or by Escape, THE field SHALL return with the same rect, nothing of ours SHALL remain in `#app` or `#browser`, Vivaldi's list SHALL be gone, and after Escape the focus SHALL be on the page. Amended 2026-12-30: the same SHALL hold with text typed and the list open, for a press on the page, a press on the strip, Escape and Tab. | live: `address edit popup closes and the pill returns without a jump` |
| AC-19 | WHEN an address is typed and submitted in the panel, THE active tab SHALL navigate to it. | live: `address edit popup submits an address and the tab navigates` |
| AC-20 | WITH the sidebar on the right, in compact and hovered, and with the field at the bottom, THE panel SHALL be placed as the cases E-4 to E-6 say and be inside the window. | live: `address edit popup is placed for the right, compact and bottom bars` |
| AC-21 | WHILE the window of the browser is resized with the panel open, THE panel SHALL stay inside it and Vivaldi's list SHALL be capped to the room left. | live: `address edit popup follows a resized browser window` |
| AC-22 | WHEN Tore clicks the address in a narrow sidebar, on the left, on the right and in compact, THE panel SHALL look and behave as in Arc: pill gone, the URL selected, the list below, the sidebar still, no jump on close. | manual |
| AC-23 | WHEN the panel opens, THE component SHALL freeze the toolbar height with an inline `min-height` measured before, SHALL write it again when Vivaldi rewrites it at most once per frame, and on close or stop SHALL restore the `style` of the field, its input and the toolbar exactly as found. | auto: `address edit popup freezes the toolbar height and restores it` |
| AC-24 | WHEN the address is typed, Vivaldi's list SHALL open inside the fixed panel, unclipped and capped to the window; Down SHALL move the highlight (`aria-activedescendant`), the first item SHALL be highlighted, Escape SHALL close the panel and the list and give the focus to the page, and Enter SHALL navigate the active tab. | live: `address edit popup keeps the native dropdown unclipped and driven by the keyboard` |
| AC-25 | WHEN a real press lands on the centre of the info icon of the panel, THE element under that point SHALL be the icon or a descendant of it, and the press SHALL open the site settings popup window of 081. | live: `address edit popup info icon takes the press` |
| AC-26 | WHILE the panel is open over a field to which Vivaldi's narrow-bar rule adds `transform: translateX(-100%)` and `right: -100%`, THE drawn rect of the field SHALL equal the placement, and on close the `style` of the field SHALL be as found. | auto: `address edit popup places the field over vivaldi's narrow right bar shift` |
| AC-27 | WITH the sidebar on the right and the bar at 340, 356 and 360 px, WHEN the pill is clicked, THE right edge of the panel SHALL be within 4 px of the pill's resting right edge (or clamped inside the window), and the panel and its info icon SHALL be inside the window. | live: `address edit popup stays over the pill in a narrow right bar` |
| AC-28 | WHILE the popup window of 081 is open and the native popup has not appeared yet, WHEN the window blurs and the page takes the focus, THE popup window SHALL stay open and SHALL NOT press the native button again; once the native popup is engaged the same blur SHALL close it. | auto: `a page focus before the native popup appears does not close the window` (the check of 080 AC-50, which ships the same guard); live: `address edit popup closes the site info popup when the page takes the focus once it is open` |
| AC-29 | WHEN the site popup window has pressed the native button and, 300 ms later, it is still open and no native popup has appeared, THE window SHALL press the native button once more; WHEN the native popup has appeared or the window has closed, it SHALL NOT press again. | auto: `site settings window presses the native button again when Vivaldi lost the first press`, `site settings window does not press again once the native popup appeared`, `site settings window stops waiting for the native popup when it closes`; live: `address edit popup info icon takes the press` |
| AC-30 | WHILE the panel is open, ITS corners SHALL have a radius of 32 px and its top row SHALL be 62 px high, with the toolbar and the column unmoved and without Vivaldi's loading counter. | live: `the open address panel is round and tall` |
| AC-31 | WHILE the panel is open, in the light and dark themes, THE two layers of water SHALL be at its bottom, in the theme highlight, without animation, not hit by `elementFromPoint`, and the address SHALL keep a contrast of at least 4.5:1 over the water. Amended 2026-12-30 (Q-20): the rows of Vivaldi's list keep Vivaldi's colors and the water SHALL NOT cross them. | live: `the open address shows the tide at its bottom` |
| AC-32 | WHILE the panel is open, THE top row SHALL start with the search icon, unless Vivaldi's badge warns about the page; after close the icon SHALL be gone and the badge as before. | auto: `address edit popup draws the search icon and removes it on close` |
| AC-33 | WHILE the address field is at the bottom of the window, THE bottom edge of the panel SHALL be within 4 px of the bottom edge of the pill with and without the list, THE address row SHALL be under the list and as wide as the panel, and the panel SHALL be inside the window. | live: `the open address grows upward from a bottom bar` |
| AC-34 | WHEN the pill is opened with a click, THE whole URL SHALL still be selected after the button is released; a second click in the open panel SHALL place the caret as Vivaldi does. | auto: `address edit trigger keeps the selection through the press that opens`; live: `a click on the address selects the whole url` |
| AC-35 | WHILE Vivaldi's badge has the class `warning` or `insecure` and the panel is open, THE badge SHALL be visible, 22 px wide, without text, not over the address, and the search icon SHALL NOT be visible. | live: `the open address shows the warning of an insecure page` |

## Out of scope

- The fix of the click on the buttons of the resting pill in a narrow bar (issue #334): spec 078, amendment Q-7,
  branch `docs/078-narrow-click`.
- The popups of the site settings and of the extension: [081](../081-popup-window/spec.md).
- The address field of the MAIN toolbar (`.toolbar-mainbar.toolbar-addressbar`) and the command bar: only the field
  in the tab bar is handled here.
- A list of suggestions of our own, ranking, search engines and search suggestions from a network (Q-1 chooses
  Vivaldi's native omnibox). (A flip of Vivaldi's list above the row was listed here until 2026-12-30: see E-6 and FR-19.)
- A new keyboard shortcut. Right-to-left layouts.
- The animation of the hover icons of the resting pill (078).
- The bookmarks popup of the native button inside the field while the panel is open: it stays with 080 and 081.

## Spikes

- **S-1. Native field into the panel. Measured (Vivaldi 8.3.4191.47, macOS, window 1440x825, `origin/main`
  35ae350d, payload 0.78.4, throwaway profile; the field in `.toolbar-tabbar-before`, lists
  `['WorkspaceButton','TabButton','FlexibleSpacer','AddressField','Spacer']` before and `['NewTab']` after; bar
  dragged to 190, 243 and 360 px; sidebar left).** The fixed field keeps focus, typing, the whole-URL selection,
  the native dropdown, ArrowDown, Escape and Enter; a `transform` wrapper does NOT unclip the dropdown; a
  placeholder `div` in the field's slot does NOT reserve the space (Vivaldi leaves unknown toolbar children at
  0x0); freezing the toolbar `min-height` keeps the column, strip and bar still. The details are in the
  [amendment](#amendment-of-2026-11-30-the-measured-fixed-native-field).
- **S-2. Suggestions dropdown. Measured** in the first lab run and again in S-1: `.OmniDropdown` is
  `position: absolute` inside the field, clipped by the sidebar in a narrow bar; with the field fixed it is
  240 px wide, its 232-wide list is hit at 3 of 3 points, ArrowDown moves `aria-activedescendant` from
  `omni_option_0` to 1 and 2, Escape closes it and Enter navigates. Unexplained from the first run: a second
  typing at 360 px returned no dropdown (null); only the first run had data. The run of the amendment typed
  again after the field was fixed and got the list; the anomaly is not closed.
- **S-3. The pill hidden.** Measured: `visibility: hidden` and `opacity: 0` on the field keep its box exactly
  (231x30 at rest, 348x30 focused) and keep the focus in the input. Moot for the field itself (it becomes the
  panel), recorded for a separate-panel fallback; the rule is used for the 078 group (FR-10).

## Open questions

- [x] **Q-1.** **Answered (Tore, 2026-11-30):** wrap Vivaldi's native omnibox dropdown; do not build a list of
  our own. A list of our own (open tabs and recents) is a later spec.
- [x] **Q-2.** **Answered (Tore, 2026-11-30):** keep Vivaldi's native field as the top row and take it out of flow
  with `position: fixed`; reject the `transform` wrapper (it does not unclip the dropdown, S-1) and do not
  re-parent the node. The panel is not a separate box around a hidden pill.
- [x] **Q-3.** **Answered (Tore, 2026-11-30):** the recommendation. Enter opens the highlighted suggestion, or the
  typed text if none is highlighted; Up and Down move the highlight; Escape closes the panel and returns the
  focus to the page (the active tab), not to the pill; Tab closes.
- [x] **Q-4.** **Answered (Tore, 2026-11-30):** the whole URL is selected on open, always, also when the panel is
  opened by the focus shortcut of Vivaldi.
- [x] **Q-5.** **Answered (Tore, 2026-11-30):** the recommendation. The hover icons belong to the resting pill
  (078); this spec does not add or move them, and the `reader` icon stays out of scope.
- [x] **Q-6.** **Answered (Tore, 2026-11-30):** the recommendation: the cases of 081 with the anchor = the pill,
  the panel over it, minimum width 240 px, margin 8 px, right sidebar end-aligned, compact bar kept expanded.
- [x] **Q-7.** **Answered (Tore, 2026-11-30):** the 078 buttons are hidden while the panel is open and return at
  close; they are not drawn shifted over the panel and are not clickable through it.
- [x] **Q-8.** **Answered (Tore, 2026-11-30):** the info icon opens the `SiteSettingsPopupWindow` of 081, which
  closes the panel by the one-at-a-time rule.
- [x] **Q-9.** **Answered (Tore, 2026-11-30):** the option is OFF by default for the first release; it is turned on
  after Tore has checked AC-22.

## Amendment of 2026-11-30: the measured fixed native field

Amendment of 2026-11-30, approved by Tore 2026-11-30 with the answers of Q-1 to Q-9. It replaces the draft
mechanism (hide the pill, wrap the field with a `transform`, draw the panel around it) with the one measured on
the lab, corrects the criteria that named the draft mechanism, and adds AC-23 and AC-24. No ID is renumbered.

### What changes

| | Draft | Approved (measured) |
|---|---|---|
| The field | Kept in place over the pill with a `transform` and a changed width (Q-2) | Taken out of flow with `position: fixed`; the field itself is the panel |
| The pill | Hidden with its box kept (FR-2, S-3) | It IS the panel: the resting pill and the panel are the same element |
| The panel | A box of ours in the host of 081 (a `div` under `#app`) | No host, no re-parenting: 081/D-1; the field's own box, placed fixed |
| The toolbar | Not touched | Its height frozen with an inline `min-height`, reapplied on a Vivaldi rewrite (FR-13) |
| Width | Larger of the pill and 240 px (FR-3) | Same, forced on the field and its input with `!important` |
| The list | Native, wrapped | Native, inside the fixed field (unchanged) |
| The option | On by default (FR-12) | Off by default until AC-22 (Q-9, FR-12) |
| Criteria | AC-2 (pill hidden), AC-6, AC-8, AC-10, AC-15, AC-16, AC-17 | Corrected as in the table above; AC-23 and AC-24 added |

### Measured on the lab

Vivaldi 8.3.4191.47, macOS, window 1440x825, `origin/main` 35ae350d, payload 0.78.4, a throwaway profile,
read-only probes. Setup: the address field moved to `.toolbar-tabbar-before`, the lists as in S-1, the bar
dragged to 190, 243 and 360 px, the sidebar on the left.

- **Rest at 243 px.** Column x 41..284 (243 wide); the field `[data-name="AddressField"]` x 47 y 134, 231 by 30;
  its input 176 by 28; `.toolbar-tabbar-before` y 54, 116 high; the strip x 47 y 254, 231 by 45; our 078 group
  x 228 y 138, 46 by 22.
- **Native focus, the bug.** The field widens to 348 (x 47..395) and our group jumps to x 345..391, outside the
  243 column; the column and the strip do not move; the field is clipped by the sidebar.
- **Native dropdown at 243 px after typing "vivaldi".** `.OmniDropdown` is `position: absolute` inside the field,
  rect x 37 y 134, 348 by 371; the list `.OmniDropdown-Collection` x 41 y 168, 340 by 239, 12 items; at 3 points
  across the list `elementFromPoint` hits the dropdown 0 of 3 times (body, span and WEBVIEW are hit): it is
  clipped.
- **Fixed native field.** On `[data-name="AddressField"]`: `position: fixed`, `top: 20px`, `left: 20px`,
  `overflow: visible`, `background: white`, `z-index: 99999`, and `width: 240px !important`,
  `min-width: 0 !important`, `max-width: none !important`; on the input `width: 100% !important`,
  `min-width: 0 !important`. Results: the focus stays in the native input, the whole URL is selected on a click,
  typing works, `.OmniDropdown` is 240 wide with a 232-wide list and 3 of 3 hit-testable points, ArrowDown moves
  `aria-activedescendant` `omni_option_0` to 1 and 2, Escape closes the dropdown, Enter navigates the active tab
  to the typed URL (`https://example.com/`). The native field, its selection, typing, dropdown, keyboard and
  Enter all survive the fixed placement.
- **The toolbar collapse, and the placeholder that failed.** The fixed field alone collapses
  `.toolbar-tabbar-before` from 116 to 83 and moves the strip from y 254 to y 221 (by 33): the sidebar moves.
  Inserting a placeholder `div` in the field's slot did NOT reserve the space: Vivaldi leaves unknown toolbar
  children at 0x0.
- **Freezing the toolbar works.** An inline `min-height: <measured>px !important` on `.toolbar-tabbar-before`
  written at open keeps the column, strip, bar and toolbar rects identical at 190, 243 and 360 px while the field
  is fixed and while the native dropdown is open (strip y 254, toolbar 116 high), including focus, typing,
  ArrowDown and Escape. Removing the inline styles on close restores everything. The 078 group moves with the
  field inside the panel (x 210 y 24 in the 240 px panel) and returns at close.
- **The transform wrapper is rejected.** `transform: translate(...)` on the field keeps focus, typing, ArrowDown
  and Escape, but the native dropdown stays clipped by the sidebar (2 of 3 list points hit other elements). A
  transform alone cannot unclip the dropdown.

### Rejected options

| Option | Why it is not used |
|---|---|
| A `transform` on the field whose box does not change (the draft of Q-2) | The dropdown stays clipped by the sidebar (2 of 3 points); measured |
| A placeholder element in the field's slot | Vivaldi leaves unknown toolbar children at 0x0; measured |
| Re-parenting the native field into a host under `#app` | Vivaldi renders it with React; 081/Q-2 option B is not recommended, and 081/D-1 chose in place with `position: fixed` |
| Hiding the resting pill and drawing a separate panel | Redundant once the field itself is the panel; the panel would have to duplicate the native input, selection and dropdown |
| A list of suggestions of our own | Q-1: the native omnibox is wrapped |

### Not measured: covered by live and manual checks, not claimed

The right sidebar, compact mode, a window resize while the panel is open, an outside click on the page closing
Vivaldi's dropdown, private windows, a real keyboard (the lab delivered the keys by CDP), whether Vivaldi rewrites
the toolbar `min-height` during a long open, and the animation. AC-16, AC-17, AC-20, AC-21 and AC-24 cover them on
the lab; AC-22 is Tore's own check.

## Amendment of 2026-12-08: the info icon takes the press (issue #478)

Approved by Tore on 2026-12-08. Found on the lab (Vivaldi 8.3.4191.52, 2026-12-08, already on `origin/main`
with spec 082; Tore's measures quoted from
[#478](https://github.com/valsar6/VivArcDi/issues/478)). The info icon that AC-6 requires opens the site settings
popup when clicked by script, but a real press never reaches it: Vivaldi's right
`.toolbar-insideinput` of the field paints above the icon, so 16 live checks of 081 and 096 time out (issue
#424).

### What changes

| | Before | Amended |
|---|---|---|
| The info icon | AC-6 requires it and the popup; no check pressed it for real | AC-25: the hit test at the centre of the icon returns the icon or a descendant, and the press opens the site settings popup of 081 |
| Criteria | AC-1 to AC-24 | AC-25 added; AC-6 unchanged |

### Measured on the lab

Vivaldi 8.3.4191.52, macOS, 2026-12-08 (Tore's run, quoted from issue #478; not repeated here):

- At the centre of our info icon the hit element is Vivaldi's `.toolbar-insideinput` (z-index 2), so the press
  never reaches the button. Rects: icon [368,139,390,161], box [293,138,391,160].
- Our compiled rule for the icon sets its position and size and no `z-index` (measured on the stylesheet,
  2026-12-08).
- Opened by script on an `https` page, the site info popup covers the tab strip: a separate defect of the 081
  placement, out of scope here (left bar: popup [47,168,377,481], strip [47,287,395,332]).

### Out of scope

- The site info popup over the tab strip on `https` pages (081 FR-3, AC-11): its own amendment or issue.
- Whether the button draws a glyph of its own: not measured.

## Amendment of 2026-12-11: Escape and the narrow right bar (issue #519)

Approved by Tore, 2026-12-11. Two defects of issue [#519](https://github.com/valsar6/VivArcDi/issues/519),
measured on a Debian 13 lab, Vivaldi 8.3.4191.57 stable, window 1260x1004. The implemented behavior of FR-8,
AC-10 and the placement of FR-2 to FR-4 does not hold in these two cases.

### What changes

| | Before | Amended |
|---|---|---|
| Escape | Prevented by the panel; the panel closes and blurs the input (FR-8, AC-10) | Not prevented: Vivaldi reverts the field and closes its list, then the panel closes and the page takes the focus (FR-8, AC-10) |
| Right bar under 360 px | Vivaldi's `transform` and `right` move the fixed field away from the placement | The field is drawn where the placement says (FR-15, AC-26, AC-27) |
| Inline styles | Field, input and toolbar for FR-2, FR-13, FR-14 | Also the ones of FR-15, restored by FR-14 (FR-4) |
| Criteria | AC-1 to AC-25 | AC-10 changed (same test name); AC-26 and AC-27 added; AC-15, AC-16, AC-20 and AC-24 unchanged |

### Escape

- `AddressEditPopupWindow.#onKeydown`
  ([AddressEditPopupWindow.ts:124-135](../../src/modules/addressactions/popups/AddressEditPopupWindow.ts))
  listens on the document in the capture phase and, on Escape, calls `preventDefault()`, closes the panel and
  focuses the page in the same handler. Vivaldi then neither reverts the field nor closes its list on the key;
  the list goes away only through the blur of the close, a race. The risk "Escape and Vivaldi's dropdown" of
  [design.md](design.md#risks) recorded this as not measured.
- The auto test of AC-10, `address edit popup keyboard enter arrows and escape`
  ([AddressEditPopupWindow.test.ts:205-228](../../tests/modules/addressactions/popups/AddressEditPopupWindow.test.ts)),
  asserts that Escape is prevented once. Its name stays; its assertion follows the amended AC-10.
- Live check of AC-24, `address edit popup keeps the native dropdown unclipped and driven by the keyboard`: failing
  runs 3 of 6 before #527 and 5 of 8 on `e94e4864`. A candidate that does not prevent Escape and closes the
  panel and focuses the page in a 0 ms timeout passed 8 of 8.

### The narrow right bar

- Vivaldi 8.3.4191.57, `style/common.css`: with `#browser.tabs-right` and `#tabs-tabbar-container:not(.wide)`,
  `.UrlBar-AddressField:focus-within` gets `justify-content: flex-end`, `transform: translateX(-100%)` and
  `right: -100%`. The bar has `.wide` at 360 px and not at 356 or 340 px.
- The panel writes `left` and `top` on the fixed field
  ([AddressFieldPanel.ts:114-126](../../src/modules/addressactions/popups/AddressFieldPanel.ts)) and corrects them in
  two rounds against the drawn rect (`#correct`, lines 128-143, added by #527). With the rule above the drawn left
  moves 0.5 px per px of `left`, so two rounds do not converge.

Measured (probe `probe-519c-narrow-right.json`, sidebar on the right):

| Bar | `.wide` | Written `left` | Computed `right` | Computed `transform` | Drawn left, width | Info icon left |
|---|---|---|---|---|---|---|
| 360 | yes | 904px | 8px | none | 904, 348 | 1225 |
| 356 | no | 473px | -1260px | translateX(-344px) | 980.5, 344 | 1297.5 |
| 340 | no | 465px | -1260px | translateX(-328px) | 1000.5, 328 | 1301.5 |

At 356 and 340 px the info icon starts beyond the 1260 px window. With only `transform: none` set by the probe the
drawn left was 1054.9 (356) and 1078.9 (340): `right` alone still moves the field.

- The candidate of the requirement: while the panel is open, the panel writes the properties that cancel the
  rule (`transform`, `right`, `margin`) on the field, recorded and restored as FR-14 says (Q-11).

### Not measured

The candidate of FR-15 on the lab; a sidebar on the left under 360 px (the rule's selector names `.tabs-right`);
Escape with typed text and no list open; the main-toolbar address field; macOS.

### Open questions of the amendment

- [x] **Q-10.** When does the panel close after Escape: in a 0 ms timeout after the `keydown` (the measured
  candidate, 8 of 8), or on the `keyup` of Escape as Enter does? **Recommendation:** the 0 ms timeout, the one
  measured.
  Answer (Tore, 2026-12-11): the 0 ms timeout after the `keydown`.
- [x] **Q-11.** How is the narrow-bar offset cancelled: inline writes by `AddressFieldPanel` (`transform: none`,
  `right: auto`, `margin: 0`, with `!important`, restored by FR-14), or a rule of our stylesheet keyed on
  `[data-vivarcdi-popup="address"]`? **Recommendation:** the inline writes, so AC-9 and AC-23 cover their
  removal and no stylesheet rule depends on Vivaldi's selector.
  Answer (Tore, 2026-12-11): inline writes by `AddressFieldPanel`, restored by FR-14.
- [x] **Q-12.** Does one Escape always close the panel, also when the user typed text and Vivaldi's first Escape
  would only revert it? **Recommendation:** yes, one Escape closes the panel, as Q-3 says.
  Answer (Tore, 2026-12-11): yes, one Escape always closes the panel.
- [x] **Q-13.** The two-round `#correct` of #527 has an auto test,
  `address edit popup cancels a containing block that shifts a fixed field`, that maps to no acceptance criterion
  of this spec. Does it stay, and does it get an AC? **Recommendation:** keep it as a guard for other offsets
  and record it as part of AC-26 or a new AC in the design.
  Answer (Tore, 2026-12-11): the test and the two-round `#correct` it covers go away with the implementation of FR-15; no AC is added for them.
- [x] **Q-14.** Widths of AC-27: 340, 356 and 360 px on the right, as measured. Does the check also run on the
  left under 360 px, where the rule does not apply? **Recommendation:** no; AC-16 already covers the left.
  Answer (Tore, 2026-12-11): no, AC-27 runs on the right only.

## Amendment of 2026-12-11: AC-17 measures the visible sidebar

Approved by Tore, 2026-12-11. Measured in the lab of issue
[#519](https://github.com/valsar6/VivArcDi/issues/519): Debian 13, Vivaldi 8.3.4191.57 stable, window 1260x1004,
sidebar on the left, 40 tabs, the column scrolled by 30 px. AC-17 compares the box of `.tab-strip` before and after
the panel opens. In single-scroll mode ([053](../053-single-scroll/spec.md), FR-10) the bottom edge of that box
follows Vivaldi's inline `max-height` on the strip frame `.resize`, which Vivaldi refreshes late and which
`StripOverflow` ([StripOverflow.ts:68-83](../../src/modules/columnscroll/StripOverflow.ts)) compensates through
`--vivarcdi-strip-overflow`, the `margin-bottom` of the frame
([column-scroll.scss:11-14](../../src/styles/column-scroll.scss)). The check can then fail on a value that the user
does not see. The behavior of the panel does not change; only what AC-17 measures does.

### What changes

| | Before | Amended |
|---|---|---|
| Compared | Sidebar, `.tab-strip`, toolbar rects; `scrollTop`; scrollbar width | Sidebar, column, toolbar and `.tab-position` rects; `scrollTop`, `scrollHeight`; scrollbar width; frame top and height plus `--vivarcdi-strip-overflow` |
| When | While open | While open and after close |
| Tolerance | `TOLERANCE` of the lab, 1 px | 1 px, stated in AC-17 |
| Live check | `address edit popup keeps the sidebar still` | Same name |

The scenario
([address-edit-popup-keeps-the-sidebar-still.live.ts:9-27](../../tests/live/scenarios/address-edit-popup-keeps-the-sidebar-still.live.ts))
reads the strip through `sidebarRects`
([addressPopups.ts:102-108](../../tests/live/scenarios/addressPopups.ts)), the helper that the checks of AC-16 here,
080 AC-5 and 081 AC-13 also use. The name stays because the behavior it proves, the sidebar not moving, is the same.

### Measured

Probe `probe-519-strip.json`, runs s1 and s3 (s3 dispatches a window `resize` before the panel opens):

| Phase | Frame rect (top, bottom) | `max-height` | Overflow | Column `scrollHeight`, `scrollTop` | Last slot top |
|---|---|---|---|---|---|
| s1 before | 251, 1060 | 809px | 511px | 1592, 30 | 1472 |
| s1 open | 251, 980 | 729px | 591px | 1592, 30 | 1472 |
| s1 closed 1.5 s | 251, 980 | 729px | 591px | 1592, 30 | 1472 |
| s3 after `resize`, closed | 251, 980 | 729px | 591px | 1592, 30 | 1472 |
| s3 open | 251, 980 | 729px | 591px | 1592, 30 | 1472 |

- In s1 the `max-height` of 809 px is stale; opening the panel makes Vivaldi refresh it to 729 px. In s3 a window
  `resize` with no panel open does the same. In both, the bottom of `.tab-strip` moves by 80 px while the frame
  height plus the overflow stays 1320 px, the rects of the sidebar and of the column stay `1, 48, 361, 968`, and the
  slots do not move.
- In run s2 the cap was already fresh (792 px) and nothing changed on open.

### Tolerance

1 px, the `TOLERANCE` of the lab (`tests/live/scenarios/column.ts`) that every 080, 081 and 082 check uses. Layout
values can be fractional (a drawn left of 980.5 in the amendment of #519), and 1 px absorbs their rounding. All
amended quantities differed by 0 px in s1 and s3.

### Not measured

The sidebar on the right and compact with the amended quantities; a stale cap together with the panel on macOS; the
slots of a pinned group and of the favorites tiles.

### Open questions of the amendment

- [x] **Q-15.** Tolerance of the amended AC-17: 1 px, or exact equality? **Recommendation:** 1 px, the lab's
  `TOLERANCE`, since layout values can be fractional and every quantity measured 0 px.
  Answer (Tore, 2026-12-11): 1 px, the lab's `TOLERANCE`.
- [x] **Q-16.** Does the scenario keep a reading of the `.tab-strip` box, logged as a diagnostic without failing the
  check? **Recommendation:** yes, logged in the detail of the check when it differs, so a stale cap stays visible.
  Answer (Tore, 2026-12-11): yes, the `.tab-strip` box stays only as a logged diagnostic.
- [x] **Q-17.** 080 AC-5, 081 AC-13 and AC-16 here also compare `.tab-strip` through `sidebarRects`. Are they amended
  the same way? **Recommendation:** yes, each in its own amendment; this one changes only AC-17.
  Answer (Tore, 2026-12-11): yes, 080 AC-5, 081 AC-13 and 082 AC-16 are amended separately.
- [x] **Q-18.** Are all slots compared, or only the first and the last of the list? **Recommendation:** all
  `.tab-position` slots of `.tab-strip`, as a list of rects; 40 rects per placement cost little.
  Answer (Tore, 2026-12-11): all slots are compared.

## Amendment of 2026-12-16: the page focus during the opening (issue #621)

Approved by Tore on 2026-12-16, in chat. The guard of AC-28 reached `main` first with pull request #625 (issue #622, spec 080 AC-50); this amendment keeps its criterion and adds AC-29. Found by the nightly snapshot lab: `address edit popup info icon takes the
press` fails in the full catalog and passes alone. The timeline recorded by the diagnostic scenario (PR #624, run
49781981442) shows, in one failing run: the native press at 24 to 27 ms, a window blur with a `webview` active at
44 ms, and a second native press from `SiteSettingsPopupWindow.dismiss` at 45 ms; the native popup never appeared.

### What changes

| | Before | Amended |
|---|---|---|
| Page focus while opening | `PopupPageFocus` closed the window on any blur that left a `webview` active, also before the native popup was found; `dismiss` pressed the native button again and closed the popup that was opening | The blur is ignored until the native popup is engaged (AC-28); after that it closes the window as before |
| Lost press | When the address panel closes to hand over to the site window, Vivaldi can lose the native press: the focus goes to the `webview` 17 ms after the click and the native popup never mounts, with no later retry | The site window presses the native button once more when no native popup appeared within 300 ms (AC-29) |
| Criteria | AC-1 to AC-27 | AC-28 and AC-29 added; AC-25 unchanged |

### The lost press

Found by bisecting the full catalog (runs 49812163027 to 49813911882): the check fails after the scenarios 17 and 18
of the order (`closes the site info popup when the page takes the focus once it is open`, then `follows a resized
browser window`), 3 runs out of 3, and also in the full catalog without the first of them. The trace of a failing
press: focus out of the input at 16 ms, the native click at 19 to 24 ms, then at 41 ms a window blur with a `webview`
active, reached by Vivaldi and not through `HTMLElement.focus`; the native popup does not mount in the seconds that
follow. A passing press mounts the popup at 27 ms. With the second press of AC-29 (probe run 49827910970) the check
passes in the full catalog and in 3 of 3 runs of the pair.

### Not measured

Why Vivaldi loses the first press only after those scenarios is not measured; the second press recovers it. The caller of `close` in the failing run is inferred (the trace cuts its stack): `PopupPageFocus` is the only
caller that fits. The frequency in the full catalog is one sample.

## Amendment of 2026-12-30: Marea

Approved by Tore on 2026-12-30, in chat, with Q-19 answered as recommended. Tore found the open address ineffective and ugly when it widens, and chose the
"Marea" mockup among four, in chat on 2026-12-30. The mockups are static, light theme only; what Vivaldi
does with it was measured afterwards, [below](#measured-on-the-lab-2026-12-30).

| | Before | Amended |
|---|---|---|
| Width | Larger of the pill and 240 px | Larger of the pill and 560 px, capped to the window minus 16 px (FR-3, AC-3; same test name) |
| Shape | 12 px radius | 32 px radius, top row 62 px (FR-16, AC-30) |
| Bottom | Plain | Two still layers of water (FR-17, AC-31) |
| Left of the address | Vivaldi's badge | A search icon (FR-18, AC-32) |

The border of [119](../119-address-bar-icons/spec.md) FR-8 and the soft shadow stay.

### To measure in the design

Whether the native `.OmniDropdown` follows a 560 px field; how the water sits under it, since the list is Vivaldi's;
how the 62 px row combines with the frozen toolbar height (FR-13).

### Open questions of the amendment

- [x] **Q-19.** Does the search icon replace Vivaldi's site badge at the left? **Recommendation:** yes on a secure
  page, where the site information button already leads to the badge's content; a warning badge (not secure,
  dangerous) stays and the search icon is not drawn.
  Answer (Tore, 2026-12-30): as recommended.

### Measured on the lab (2026-12-30)

GitHub live lab, Debian, Vivaldi 8.3.4191.69 stable and 8.4 snapshot, window 1260x1004, with a prototype of the panel
in the page style. The numbers are in [design.md](design.md#amendment-of-2026-12-30-marea).

- The three points "to measure" hold: Vivaldi's list follows the 560 px field, fits inside the same rounded surface
  with the water under its last row, and the toolbar, the column and the strip do not move.
- **What the spec had wrong.** Vivaldi can open its list upward, and with the bar at the bottom growing downward leaves
  the list no room at all: E-6 changed, FR-19 and AC-33 added. Vivaldi's own list is under 4.5:1 today, with no water
  involved (links and the highlighted row 3.93:1 in light, the highlighted row 3.55:1 in dark): AC-31 changed.
- **Two defects seen on `main` today**, which a larger panel makes easier to see:
  - A click on the pill does not leave the URL selected (0 of 3 clicks; 2 of 2 openings by focus), against FR-5 and
    AC-5, whose check only runs without a real press: AC-34 added.
  - Vivaldi's suggestion list stays open, without the panel around it, when the person leaves the address with text
    typed: 15 of 15 after a press on the page (two kinds) and Tab. It is Vivaldi's own behavior, since it is the same
    15 of 15 with `addressEdit` off, but FR-7 and AC-18 do not allow it. The check of AC-18 closes the panel without
    typing, so there is no list to find: FR-7 and AC-18 changed.

### Open questions of the measured amendment

- [x] **Q-20.** Which text does the contrast of AC-31 cover? **Recommendation:** the address, the only text that the
  water reaches (measured 11.31:1 in light, 10.46:1 in dark); Vivaldi's list keeps its own colors, as FR-6 says.
  Answer (Tore, 2026-12-30): as recommended.
- [x] **Q-21.** The mock-up drew rows of 40 px and buttons of 28 px. **Recommendation:** keep Vivaldi's rows of 27 px
  (FR-6) and our buttons of 22 px ([119](../119-address-bar-icons/spec.md)): more suggestions fit, and the buttons do
  not change size between the closed and the open address.
  Answer (Tore, 2026-12-30): as recommended.
- [x] **Q-22.** The closed pill never shows that a page is not secure: our styles hide Vivaldi's badge there.
  **Recommendation:** out of Marea, in an amendment of [119](../119-address-bar-icons/spec.md) right after it.
  Answer (Tore, 2026-12-30): as recommended.
- [x] **Q-23.** The amendments of 2026-12-11 (Escape, the narrow right bar, AC-17) are approved and not implemented.
  **Recommendation:** implement Escape and the narrow right bar with Marea, because both change the same two classes;
  leave AC-17, which only changes a check, to its own pull request.
  Answer (Tore, 2026-12-30): as recommended.

## References

- [081 PopupWindow](../081-popup-window/spec.md): the base, `PopupPlacement`, `PopupWindows`, the cases and
  D-1 (in place with `position: fixed`).
- [078 Address field actions](../078-url-pill-actions/spec.md): the buttons of the pill; amendment Q-7 (branch
  `docs/078-narrow-click`) for the narrow-bar click.
- [080 Address field popups float above the sidebar](../080-address-popups-escape-sidebar/spec.md): the rule that
  the sidebar stays still.
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md).
- Issue [#334](https://github.com/valsar6/VivArcDi/issues/334).
- Tore's screen recording of Arc, 2026-11-30, viewed by Claude as 12 frames (2 per second).
- Lab measures of the amendment: Vivaldi 8.3.4191.47, `origin/main` 35ae350d, 2026-11-30.
- Issue [#519](https://github.com/valsar6/VivArcDi/issues/519); pull request #527 (the two-round correction).
- Lab measures of the amendment of 2026-12-11: Debian 13, Vivaldi 8.3.4191.57 stable, window 1260x1004,
  `origin/main` `e94e4864`.
- Lab measures of the AC-17 amendment of 2026-12-11: the same lab, probe `probe-519-strip.json` (runs s1, s2, s3).
- [053 Single scroll](../053-single-scroll/spec.md): the strip frame, its `max-height` and `--vivarcdi-strip-overflow`.
