# 082 Address edit popup: the address field as a PopupWindow

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Extends | [081](../081-popup-window/spec.md) (depends on it: uses the `PopupWindow` base, `PopupPlacement` and `PopupWindows` once 081 is `Approved`; 081 is a Draft on branch `docs/popup-window` and is not on `origin/main` yet). Relates to [074](../074-toolbar-waves/spec.md), [076](../076-compact-breaking-wave/spec.md), [078](../078-url-pill-actions/spec.md). |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

In Arc, a click on the address pill of the sidebar does not edit the pill in place. The pill disappears and a
floating panel opens over the top-left of the sidebar: the URL in a top row, already selected, and a list of
suggestions below. Tore decided on 2026-11-30 that this is a third implementation of the `PopupWindow` base of
[081](../081-popup-window/spec.md), in its own spec: `AddressEditPopupWindow`. In Vivaldi the focused address
field widens inside the sidebar and, in a narrow bar, overflows and pushes the buttons; the panel replaces that
with a window that floats above the sidebar, and the sidebar does not move.

The spec is a Draft: the behavior of the keyboard and of the suggestions is not visible in the reference, and
the choice between wrapping Vivaldi's native field and building our own is open (Q-1, Q-2).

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
| Field at rest | `div.UrlBar-AddressField` with CSS `min-width: 100%` of the bar |
| Field on `focus-within` | 348 px wide: it widens INSIDE the sidebar |
| Bar narrower than about 360 px | The field overflows and shifts the buttons to the right |
| Suggestions | `.OmniDropdown` (with `ul.OmniDropdown-Collection`), `position: absolute`, inside the address field, so inside `#tabs-container`, not at the root; clipped by the sidebar in a narrow bar (S-2) |
| Buttons of 078 | Drawn in the right container of the field; they move with it |

The shifting of the buttons is also the cause of the click failure of issue
[#334](https://github.com/valsar6/VivArcDi/issues/334) (the click never reaches our button, because the field takes
focus on `mousedown` and the buttons slide before `mouseup`). That failure is handled by the amendment Q-7 of
[078](../078-url-pill-actions/spec.md) on branch `docs/078-narrow-click` and is NOT part of this spec. This spec
removes the cause for the editing state; it does not replace that fix for the resting pill.

## Decision

1. The address field in edit state is an `AddressEditPopupWindow`, a concrete class of the `PopupWindow` of
   [081](../081-popup-window/spec.md), next to `SiteSettingsPopupWindow` and `ExtensionSettingsPopupWindow`. It
   uses the placement, the animation rule, the one-at-a-time rule and the host (a new `div`, child of `#app`) of 081.
2. 081 decided to wrap the native popup (decision C of its Q-2) and to take over anchor, position and clamp. The
   recommendation here is the same for the suggestions (Q-1); for the field itself it is open (Q-2).
3. The anchor is the resting pill; the panel is placed over it, not under it (Q-6): this is the one difference
   from the popups of 081, which open under a button.
4. Behavior of the sidebar is the rule of 080 and 081: the rect of the sidebar and of `.tab-strip`, the
   `scrollTop` of the tab list and the width of its scrollbar do not change while the panel is open.

## User stories

- **US-1.** As a Vivaldi user with a narrow sidebar, I want to type an address without the field pushing the
  buttons around, so that the sidebar stays still.
- **US-2.** As a user, I want a click on the address to select the whole URL and show suggestions in a panel over
  the page, as in Arc, so that I retype or pick a tab at once.
- **US-3.** As a maintainer, I want the address panel to be one more `PopupWindow`, so that it shares the
  placement, the animation and the closing rules of the other popups.

## Expected behavior

I click the address pill. The pill disappears and a panel opens over its place, with the favicon, the URL fully
selected and an info icon. Under the top row there is the list of suggestions, the first highlighted. The panel
is at least as wide as the pill and, in a narrow sidebar, wider than it, over the page. The tab list below does
not move. I type, choose, and the panel closes; or I click outside, and it closes and the pill is back as it
was, with no jump.

## Requirements

### Functional

- **FR-1.** `AddressEditPopupWindow` SHALL extend `PopupWindow` (081/FR-1) and SHALL implement every hook of it:
  content, disposal and self-closing.
- **FR-2.** WHEN the resting pill is activated (click, or the focus shortcut of Vivaldi that focuses the address
  field), the pill SHALL be hidden without changing its box in the layout and the panel SHALL open anchored to the
  pill, over it: top-left of the panel on the top-left of the pill, aligned to the start of the sidebar (to the
  end when the sidebar is on the right).
- **FR-3.** The panel SHALL be at least as wide as the pill and SHALL grow beyond the sidebar when the sidebar is
  narrower than the minimum width of the panel (Q-6). The proposal is: width = the larger of the pill width and
  a minimum of 240 px, inside the window with the margin of 081/Q-7.
- **FR-4.** The panel SHALL NOT be a descendant of the sidebar: it lives in the host of 081 (a `div`, child of
  `#app`). WHERE the native field or the native dropdown are moved or wrapped, the design says how, from the spike
  of Q-2.
- **FR-5.** The top row SHALL show the favicon of the active tab, the URL and an info icon. The URL SHALL be fully
  selected when the panel opens (Q-4).
- **FR-6.** Under the top row the panel SHALL show a list of suggestions with the first item highlighted (Q-1).
- **FR-7.** The panel SHALL close, per 081/FR-5, on a pointer press outside it, on Escape, when another
  `PopupWindow` opens, and on `stop()` of the module; and it SHALL close when a suggestion is chosen or the
  address is submitted. On close the pill SHALL come back with no jump: same rect, same text, no flash.
- **FR-8.** The keyboard SHALL behave as Q-3 says (Enter, arrows, Escape) and focus SHALL return to where it
  came from on Escape.
- **FR-9.** Opening and closing SHALL NOT change the rect of the sidebar, of `.tab-strip`, the `scrollTop` of the
  tab list or the width of its scrollbar (the rule of 080 and 081/FR-4).
- **FR-10.** The hover icons of the resting pill (extension, link, reader: the buttons of 078) SHALL behave as Q-5
  says, and SHALL NOT be shown shifted, duplicated or clickable under the panel while it is open (Q-7).
- **FR-11.** A failure to build or place the panel SHALL be logged and SHALL leave Vivaldi working: the field
  falls back to Vivaldi's own editing (081/FR-9).
- **FR-12.** The behavior SHALL be a module option (default on) so that a user can turn it off and get Vivaldi's
  field as it is; the option lives with the address options of 078 unless the design finds a better home.

### Non-functional

- **NFR-1.** Classes follow [CONTRIBUTING.md](../../CONTRIBUTING.md#principles): the suggestions source and the
  focus handling are separate classes, injected, testable with fakes; placement is `PopupPlacement` of 081 with no
  DOM access.
- **NFR-2.** The panel SHALL cost nothing while closed: no observer, no listener, no element (081/NFR-2). The
  resting pill is not touched while it is not in use.
- **NFR-3.** Code SHALL be written test-first: each `auto:` test is seen to fail first; each `live:` scenario is
  written before the feature.
- **NFR-4.** Vivaldi markup (the field, the dropdown, the pill wrapper) SHALL be read through
  `context.selectors`, versioned in `src/selectors/`.
- **NFR-5.** The panel SHALL write nothing to storage and SHALL NOT keep the typed text. It SHALL work in private
  windows too; no suggestion built by us SHALL include history in a private window (Q-1).
- **NFR-6.** Animation follows the rule common to the cases of 081: a fade and a short slide, `opacity` and
  `transform` only, `prefers-reduced-motion` turns it off.

## Today and after

| | Today | After |
|---|---|---|
| Edit state | The native field widens in place (348 px on `focus-within`) | `AddressEditPopupWindow`, over the pill, in the host of 081 |
| Narrow bar (under about 360 px) | The field overflows, the buttons shift | The sidebar stays still; the panel overhangs the page |
| Selection | Vivaldi selects on focus (native behavior) | The URL is fully selected on open (Q-4) |
| Suggestions | Vivaldi's dropdown under the field | The same dropdown wrapped, or a list of ours (Q-1) |
| Placement | CSS in the layout of the bar | `PopupPlacement` of 081, anchor = the pill, over it (Q-6) |
| Hover icons | The buttons of 078 in the field | Behavior of Q-5 and Q-7 |
| Close | Blur of the field | Press outside, Escape, choice, another popup; the pill returns with no jump |

## Cases: placement and animation

The cases of [081](../081-popup-window/spec.md#cases-placement-and-animation) and their common rule apply
(fade and slide of 4 px, 120 ms in, 80 ms out, `opacity` and `transform` only, reduced motion off), with one
difference: the anchor is the pill and the panel is placed OVER it, from its top-left, not below it. Gap 0, margin
8 px. The numbers are proposals to confirm on the lab and against the frames.

| Case | Composition | Expected placement | Enter / exit |
|---|---|---|---|
| E-1 | Sidebar left, optimal width (about 360 px) | Top-left of the panel on the top-left of the pill, width of the pill, list below, over the tab list | Fade; the pill is hidden at once, the panel grows from the pill (no slide) |
| E-2 | Sidebar left, narrow (about 190 px, the width of Arc's frame) | Panel at 240 px: wider than the sidebar, over the page; the sidebar does not move | As E-1 |
| E-3 | Sidebar left, very narrow (under 160 px) | As E-2; the panel keeps the 240 px minimum, inside the window | As E-1 |
| E-4 | Sidebar on the right | End of the panel on the end of the pill; it overhangs the page to the left | As E-1, from the right |
| E-5 | Compact sidebar, hovered (076) | Over the pill; opening does not make the bar collapse; the bar stays while the panel is open | No animation while the bar itself animates |
| E-6 | Address field at the bottom of the bar | Over the pill; the list flips ABOVE the top row when there is no room below | Slide away from the bar |
| E-7 | List taller than the window | The list is capped to the window minus the margins and scrolls | Fade only |
| E-8 | Window resized while open | Placed again, at most once per frame, no animation | none |
| E-9 | Close | The panel leaves and the pill returns in the same frame, same rect, no jump | Reverse, 80 ms |

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE class `AddressEditPopupWindow` SHALL extend `PopupWindow` and implement every hook of it. | auto: `address edit popup window extends popup window and implements every hook` |
| AC-2 | WHEN the pill is activated, THE pill SHALL be hidden without changing its box and the panel SHALL open over it, aligned to its start. | auto: `address edit popup opens over the pill and hides it without moving the layout` |
| AC-3 | THE panel width SHALL be the larger of the pill width and the minimum, and the panel SHALL stay inside the window with the margin. | auto: `address edit popup width is the larger of the pill and the minimum` |
| AC-4 | WHERE the sidebar is on the right, THE panel SHALL align to the end of the pill. | auto: `address edit popup aligns to the end for a sidebar on the right` |
| AC-5 | WHEN the panel opens, THE whole URL of the active tab SHALL be selected in the top row. | auto: `address edit popup selects the whole url on open` |
| AC-6 | THE top row SHALL show the favicon, the URL and an info icon, and the list SHALL highlight its first item. | auto: `address edit popup shows the top row and highlights the first suggestion` |
| AC-7 | WHEN a press happens outside the panel, or Escape is pressed, or a second window opens, THE panel SHALL close and the pill SHALL return. | auto: `address edit popup closes on outside press, escape and a second window` |
| AC-8 | WHEN a suggestion is chosen or the address is submitted, THE panel SHALL close and the typed or chosen address SHALL be handed to Vivaldi to open. | auto: `address edit popup hands the chosen address to vivaldi and closes` |
| AC-9 | WHEN the panel is closed, THEN no element, listener, observer, style or attribute that it added SHALL remain, and the pill SHALL have its rect and attributes from before. | auto: `address edit popup close leaves nothing behind` |
| AC-10 | WHEN a key is pressed in the panel, THE panel SHALL follow the keyboard of Q-3 (Enter, arrows, Escape) and Escape SHALL return the focus. | auto: `address edit popup keyboard enter arrows and escape` |
| AC-11 | WHILE the panel is open, THE hover icons of the pill SHALL NOT be shown or clickable under it, and the buttons of 078 SHALL be where they were after close. | auto: `address edit popup hides the pill buttons while open and restores them` |
| AC-12 | IF building or placing the panel throws, THEN THE module SHALL log it and fall back to Vivaldi's own field. | auto: `address edit popup failure logs and falls back to the native field` |
| AC-13 | WHERE the option is off, THE field SHALL be Vivaldi's own and nothing of ours SHALL be added. | auto: `address edit popup option off leaves the native field` |
| AC-14 | WHEN the open panel is animated, THE animation SHALL use only `opacity` and `transform`, and SHALL NOT run with `prefers-reduced-motion: reduce`. | auto: `address edit popup animates opacity and transform only and honors reduced motion` |
| AC-15 | WHEN the pill is clicked on a lab Vivaldi, THE panel SHALL be visible, inside the window, not a descendant of the sidebar, hit-testable on a 5 by 5 grid, and its top-left SHALL be within 4 px of the pill's top-left. | live: `address edit popup opens over the pill outside the sidebar` |
| AC-16 | WITH the bar at 190, 243 and 360 px, WHEN the pill is clicked, THE rects of the sidebar and of the buttons of 078 SHALL equal those before, and the panel SHALL be wider than the sidebar at 190 px. | live: `address edit popup keeps a narrow sidebar still` |
| AC-17 | WHILE the panel is open, THE rects of the sidebar and of `.tab-strip`, the `scrollTop` of the tab list and the scrollbar width SHALL equal those before, with a list long enough to scroll, on the left, on the right and in compact. | live: `address edit popup keeps the sidebar still` |
| AC-18 | WHEN the panel is closed by a press outside or by Escape, THE pill SHALL return with the same rect as before and no element of ours SHALL remain in `#app`. | live: `address edit popup closes and the pill returns without a jump` |
| AC-19 | WHEN an address is typed and submitted in the panel, THE active tab SHALL navigate to it. | live: `address edit popup submits an address and the tab navigates` |
| AC-20 | WITH the sidebar on the right, in compact and hovered, and with the field at the bottom, THE panel SHALL be placed as the cases E-4 to E-6 say and be inside the window. | live: `address edit popup is placed for the right, compact and bottom bars` |
| AC-21 | WHILE the window of the browser is resized with the panel open, THE panel SHALL stay inside it. | live: `address edit popup follows a resized browser window` |
| AC-22 | WHEN Tore clicks the address in a narrow sidebar, on the left, on the right and in compact, THE panel SHALL look and behave as in Arc: pill gone, the URL selected, the list below, the sidebar still, no jump on close. | manual |

## Out of scope

- The fix of the click on the buttons of the resting pill in a narrow bar (issue #334): spec 078, amendment Q-7,
  branch `docs/078-narrow-click`.
- The popups of the site settings and of the extension: [081](../081-popup-window/spec.md).
- The address field of the MAIN toolbar (`.toolbar-mainbar.toolbar-addressbar`) and the command bar: only the field
  in the tab bar is handled here.
- Ranking, search engines, search suggestions from a network and any change to the content that Vivaldi's
  omnibox offers, unless Q-1 chooses a list of our own.
- A new keyboard shortcut. Right-to-left layouts.
- The animation of the hover icons of the resting pill (078).

## Spikes (block the design)

- **S-1. Native field into the panel.** On the lab, move the native `input.UrlBar-UrlField` node, or place the
  field over the pill with a `transform` and no change of its box, and measure: does Vivaldi keep its focus,
  selection, typing, `Enter`, suggestion dropdown and `Escape`; does it keep working after a window resize, a
  sidebar side change and a second open. This extends spike S-3 (the transform wrapper) of
  [081](../081-popup-window/spec.md) to the address field; if S-3 of 081 fails for the extension popup, the result
  does not carry over and this spike runs on its own.
- **S-2. Suggestions dropdown. Measured (lab Vivaldi 8.3.4191.47, origin/main 06a1f423, address field in the
  left tab bar, 'vivaldi' typed).**
  - `.OmniDropdown` is `position: absolute`, `z-index: auto`, inside the address field (parent `div.observer` in
    `.UrlBar-AddressField`, which is its `offsetParent`): in `#tabs-container`, NOT at the root. Rect at a 360 px
    bar: x 47, y 134, 348 by 371, visible, opacity 1.
  - Clip ancestors: `#tabs-container` (overflow hidden or auto, z-index 3), `.inner`, `#main`, `#browser`
    (overflow clip) and `body`; `.toolbar-tabbar-before` has `container-type: inline-size`.
  - At a 243 px bar (column right edge x 284) the dropdown is x 37 to 385: the part right of x 284 is clipped
    (the point at 95% of its width is not hit). Our buttons of 078 sit above the dropdown row (x 335 to 381, y 138
    to 160) and the dropdown overlays the field row from y 134; no effect of our buttons was shown.
  - Unexplained: a second typing at 360 px returned no dropdown (null); only the first run has data.
  - Consequence: the native dropdown is clipped by the sidebar in a narrow bar, so wrapping it (decision C of 081)
    needs it taken out of the clipping. The candidate is the pattern of 080: `position: fixed` by a rule scoped
    to the panel, coordinates from custom properties, released on close; `fixed` escapes `overflow: clip`. A
    `transform` alone does NOT escape an overflow clip.
  - Not measured, still open: keyboard navigation of the dropdown inside a wrapped panel, selection by arrows,
    behavior with a real keyboard, and the dropdown after the fixed rule (its width, its position on resize, the
    second-typing case).
- **S-3. The pill hidden.** Measure that hiding the pill with `visibility` or `opacity` keeps its box, does not
  blur anything and returns with no jump.

## Open questions

- [ ] **Q-1.** Suggestions: wrap Vivaldi's native suggestions (omnibox) dropdown, or a list of our own?
  Recommendation: wrap the native dropdown (take over anchor, position, width and clamp), consistent with decision
  C of 081 (the native base is maintained upstream, our customization gives the graphic effect). A list of our own
  (open tabs and recents) is a later spec; if S-2 shows the dropdown cannot be wrapped, come back to Tore. Note
  that the frames do not tell whether Arc offers searches, so we do not copy a list we have not seen. S-2
  measured that the native dropdown is clipped by the sidebar in a narrow bar: wrapping it needs the `fixed` rule
  of 080 scoped to the panel; a `transform` is not enough. The wrap is feasible by that measure, not yet proven
  with the keyboard.
- [ ] **Q-2.** Field: move the native input into the panel, or a field of ours that hands the text to Vivaldi?
  Moving the native node is the risky part (Vivaldi renders it with React; 081/Q-2 option B was not recommended
  for the same reason). Recommendation: do not move it; keep the native input where it is, placed over the pill
  with a `transform` and a changed width, and draw the panel around it (top row, list). If S-1 shows that fails,
  use a field of ours that sets the text on the native input and forwards Enter. Decide after S-1.
- [ ] **Q-3.** Keyboard and focus. Recommendation: Enter opens the highlighted suggestion, or the typed text if
  none is highlighted; Up and Down move the highlight; Escape closes the panel and returns the focus to the page
  (the active tab), not to the pill; Tab closes it. These are Vivaldi's own behaviors where the native field is
  kept (Q-2), and none of them is visible in the recording.
- [ ] **Q-4.** Selection of the whole URL on open. Recommendation: yes, always, also when the panel is opened by the
  focus shortcut of Vivaldi, as the frames show.
- [ ] **Q-5.** Hover icons of the resting pill (extension, link, reader). Recommendation: they belong to the
  resting pill (078) and are drawn there on hover as today; this spec does not add or move them. The `reader` icon
  is not built by 078: say so and keep it out of scope.
- [ ] **Q-6.** Placement and animation cases, and the minimum width. Recommendation: reuse the cases of 081 and
  its common animation rule, with the anchor = the pill and the panel placed over it (cases E-1 to E-9), minimum
  width 240 px as in the frame (confirm on the lab, since the frame is one sample). Compact (076): the bar stays
  expanded while the panel is open. Sidebar on the right: end alignment.
- [ ] **Q-7.** The buttons of 078 while the panel is open. Recommendation: the panel covers the pill and its
  buttons; they are not drawn above it and are not clickable through it; they return at close at the same place
  (AC-11). A button of the top row of the panel (the info icon) opens the site settings popup of 081 as a second
  `PopupWindow` (which closes the panel, by the one-at-a-time rule) unless Tore prefers it to do nothing.
- [ ] **Q-8.** Does the info icon do anything in the panel? In Arc it is on the right of the top row; its action
  is not visible in the frames. Recommendation: same as the site-controls button (081), see Q-7.
- [ ] **Q-9.** Default and option: on by default, or off until the lab and the manual check pass?
  Recommendation: off by default for the first release (FR-12), on once Tore has checked AC-22.

## Notes from the spikes of 081

The host of the panel follows the decision of 081. From the spikes of 081: a host under `#app` and under
`#browser` behave identically (measured tie), and Escape does not close extension popups in the lab (CDP,
inferred). Neither changes this spec.

## References

- [081 PopupWindow](../081-popup-window/spec.md): the base, `PopupPlacement`, `PopupWindows`, the cases and the
  spikes S-1 to S-3.
- [078 Address field actions](../078-url-pill-actions/spec.md): the buttons of the pill; amendment Q-7 (branch
  `docs/078-narrow-click`) for the narrow-bar click.
- [080 Address field popups float above the sidebar](../080-address-popups-escape-sidebar/spec.md): the rule that
  the sidebar stays still.
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md).
- Issue [#334](https://github.com/valsar6/VivArcDi/issues/334).
- Tore's screen recording of Arc, 2026-11-30, viewed by Claude as 12 frames (2 per second).
