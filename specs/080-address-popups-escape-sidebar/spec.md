# 080 Address field popups float above the sidebar

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-29 (all four recommendations, with the notes of Q-1 to Q-4). Amended 2026-11-29: Q-7 (two compact-mode defects fixed here). Amendment of 2026-11-29 (Q-9), approved by Tore 2026-11-29. Amendment of 2026-11-30 (Q-15), approved by Tore 2026-11-30 |
| Implemented | |
| Extends | [078](../078-url-pill-actions/spec.md) (site-controls button and its collapse rule). Touches [074](../074-toolbar-waves/spec.md) (address field in the tab bar) and [076](../076-compact-breaking-wave/spec.md) (`container-type` on the tab bar). |
| Amended by | [096 Site controls panel](../096-site-controls-panel/spec.md) (rows amended with Tore's agreement, 2026-12-08): the site-controls button opens the 096 panel. The site-info popup of this spec is now opened by a click on the address field and then on the info icon of [082](../082-address-edit-popup/spec.md); read "the site-controls button" that way wherever it opens that popup (Summary, FR-1, AC-4, AC-5, AC-8, AC-9, AC-11, AC-25). |
| Amendment | 2026-12-11, issue [#468](https://github.com/valsar6/VivArcDi/issues/468): the narrow-bar rules of FR-7 apply to a vertical bar only, so a bar at the top or at the bottom shows every address button (FR-7 changed, FR-13 and FR-14, AC-26 to AC-29 added, Q-16 to Q-19 open). See [the amendment](#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468). Approved by Tore, 2026-12-11; not yet implemented. |
| Amendment | 2026-12-11, issue [#502](https://github.com/valsar6/VivArcDi/issues/502): Vivaldi 8.4 places the popups with anchor positioning and animates their exit, so the popups are misplaced and stay open (FR-15 to FR-18, AC-30 to AC-35 added, Q-20 to Q-24 open). See [the amendment](#amendment-of-2026-12-11-popups-on-vivaldi-84-issue-502). Approved by Tore, 2026-12-11; not yet implemented. |
| Amendment | 2026-12-11, gaps of the design of #502: AC-31 keeps its 1 px for width and height and accepts the placement gap as a known difference; AC-34 widened to the compact and top bars and the bookmark popup with the module off; AC-36 added (the 070 coupling check of `extensionPopup`); Q-25 answered in the amendment below. Approved by Tore, 2026-12-11; not yet implemented. |
| Amendment | 2026-12-14, issues [#574](https://github.com/valsar6/VivArcDi/issues/574) and [#581](https://github.com/valsar6/VivArcDi/issues/581) and Q-13: the manual criteria become automatic. AC-9 and AC-29 are no longer `manual`; they name the live checks that cover them, and a click on the web page with a popup open is a recorded measurement, not a requirement (the bookmark popup stays open, 3 of 3 on 8.3 and 8.4). T9, T28 and T38 ask for no manual checklist. See [the amendment](#amendment-of-2026-12-14-the-manual-checks-become-automatic). Approved by Tore, 2026-12-14. |
| Amendment | 2026-12-14, issues [#574](https://github.com/valsar6/VivArcDi/issues/574) and [#581](https://github.com/valsar6/VivArcDi/issues/581): AC-34 no longer names the bookmark popup with the `address-actions` module switched off, because the live lab cannot restart window.html; the check closes a popup by a real click on a clear point of the chrome. See [the amendment](#amendment-of-2026-12-14-the-module-off-case-and-the-outside-click), implemented in [#592](https://github.com/valsar6/VivArcDi/pull/592). Approved by Tore, 2026-12-14. |
| Amendment | 2026-12-11, measurements of T29: the causes of the placement gap on 8.4 (popup margin 3 px, the bookmark popup read during Vivaldi's enter translate), a try of `margin: 0 !important` and of a reread at the end of the enter transition, and the bookmark popup height accepted as a known difference (AC-31 limited to the site-info popup; FR-15, Q-25 changed). Approved by Tore, 2026-12-11; not yet implemented. |
| Amendment | 2026-12-15, runs 49613716552 and 49624677112 of the full Windows lab: Escape on a site-info popup opened from the payload's button is answered by two closers that press the native button twice, and the popup stays (FR-19 and FR-20, AC-43 to AC-46 added, Q-27 and Q-28 open). See [the amendment](#amendment-of-2026-12-15-one-press-of-the-native-button-per-closing). Approved by Tore, 2026-12-15 ("approvato", with the recommendations of Q-27 and Q-28), on [#617](https://github.com/valsar6/VivArcDi/pull/617); not yet implemented. |
| Amendment | 2026-12-16, runs 49650509428, 49664854574 and 49669050148 of the Windows lab: a closing the payload asks while the native popup is still in its opening animation does not close it (FR-21 and FR-22, AC-47 to AC-49 added, AC-46 rewritten, Q-29 to Q-31 open). See [the amendment](#amendment-of-2026-12-16-a-closing-asked-during-the-opening-animation-waits-for-its-end). Approved by Tore, 2026-12-16 (Q-29 to Q-31 answered, by voice through the lead); not yet implemented. |
| Amendment | 2026-12-16, issue [#622](https://github.com/valsar6/VivArcDi/issues/622): the window blur that follows the press on the native button closes the window before the native popup has appeared, and the closing presses the button a second time (FR-23, AC-50 added, Q-32 answered). See [the amendment](#amendment-of-2026-12-16-a-page-focus-before-the-native-popup-appears-issue-622). Approved by Tore, 2026-12-16 (Q-32: the guard in `PopupWindow`); not yet implemented. |
| Amendment | 2026-12-26, issue [#684](https://github.com/valsar6/VivArcDi/issues/684): Vivaldi starts to close the site-info popup by itself, the focus moves to the page, and the window presses the native button although the popup is already leaving (FR-24, AC-51 added; no change of intent, FR-16 already forbids it). See [the amendment](#amendment-of-2026-12-26-a-closing-asked-while-the-popup-is-leaving-issue-684). To be approved by Tore on its pull request. |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

When the address field lives in a vertical tab bar (waves of 074), the popups of its buttons open inside
the sidebar: the native site-info popup (opened by the site-controls button of 078 or by the native
button) and the native bookmark popup. They take room in the sidebar, are cut at its edge and, for the
bookmark popup, scroll the tab list and so move the sidebar content. In Arc the popup floats under the
button, above the page. Tore decided on 2026-11-29 to give this a spec of its own (issue
[#333](https://github.com/valsar6/VivArcDi/issues/333)).

Measured on the lab (Vivaldi 8.3.4191.47, address field in `tabbar_before`, tab bar on the left,
2026-11-29):

- In a vertical bar Vivaldi renders the popup inline: `div.SiteInfo.button-popup` is a child of
  `.SiteInfoButton` (position absolute, z-index 10, offset parent the wrapper); the bookmark popup is a
  child of `.BookmarkButton-Button`. In a horizontal bar (top or bottom) and in the main toolbar the popup
  is a direct child of `#browser` and is fine.
- The clipping ancestors are Vivaldi's own: `#tabs-container` (overflow-x hidden, overflow-y auto,
  z-index 3, relative), `div.inner` (hidden), `#main` (hidden), `#browser` (clip). VivArcDi sets none of
  them, except that the column-scroll rule makes `#tabs-container` `overflow: hidden auto`
  (`src/styles/column-scroll.scss:3-4`). `.toolbar-tabbar-before` has our `container-type: inline-size`
  (`src/styles/compact-breaking-wave.scss:11-13` and `:15-18`, compact mode only) but is not the clipper.
- Bookmark popup: 356 px wide at x=69..425, the sidebar ends at x=401. `#tabs-container` is a scroll
  container and scrolled 86 px: `.tab-strip` moved from x=47 to x=-39 and `.toolbar-tabbar-before` to
  x=-45. This is the "moves the sidebar" symptom.
- Site-info popup: our rule `src/styles/address-actions.scss:55-63` (`width: 0; overflow: hidden;
  opacity: 0` on `.SiteInfoButton`, from commit f1e41071, 078 T5-T7) hides the whole popup, which is a
  child of the collapsed wrapper (popup at y=-85 inside a zero-width box; `elementFromPoint` misses it). On
  current main the site-controls button therefore opens a popup nobody sees. Without the rule the popup
  sits at x=51, y=132, 330x347, inside the sidebar width, over the tab list.
- Experiment: `overflow: visible` on `#tabs-container`, `.tabbar-wrapper`, `#tabs-tabbar-container`,
  `.inner` and `#main` put the bookmark popup at x=155..511, beyond the sidebar, with the sidebar and strip
  rects unchanged.

Not verified: compact mode, the sidebar on the right (preference `position`: 1 left, 0 top, 3 bottom,
the right one probably 2), the effect on tab-list scrolling, on other popups (extensions, downloads), and
a first click on the bookmark button that sometimes showed no popup.

A constraint found while writing this spec: `#tabs-container` is a scroll container
(`overflow-y: auto`), and in CSS a `visible` on one axis computes to `auto` when the other axis is not
`visible` or `clip`. So `overflow-x: visible` alone cannot work there; releasing it means `overflow:
visible` on both axes, which stops it being a scroll container while the popup is open. See Q-4.

**Amendment of 2026-11-29 (Q-9), approved by Tore 2026-11-29.** The two-step plan below (the release of the
overflow of the sidebar ancestors while a popup is open, "step 2") is replaced by a small script, see
[Amendment Q-9](#amendment-q-9-the-popup-is-fixed-and-the-scroll-container-is-left-alone). The text that
follows describes what was measured before it; where it speaks of the release, read it as superseded.

**Amendment of 2026-11-30 (Q-15), approved by Tore 2026-11-30.** The narrow bar hides the extension shortcut as
well as the copy link, so only the site-controls button stays. The rule of Q-7 hid the copy link only and
078 part C added the extension shortcut afterwards, so with a usable extension the 30 px field held a
46 px group again (issue [#343](https://github.com/valsar6/VivArcDi/issues/343)); see
[Amendment Q-15](#amendment-q-15-the-narrow-bar-hides-the-extension-shortcut-too).

**Amendment of 2026-12-11 (issue [#468](https://github.com/valsar6/VivArcDi/issues/468)), pending Tore's
approval.** A tab bar at the top or at the bottom also carries the `narrow` class, so the rules of FR-7 hide
the copy link and the extension shortcut there too. The amendment scopes them to a vertical bar; see
[the amendment](#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468).

**Amendment of 2026-12-11 (issue [#502](https://github.com/valsar6/VivArcDi/issues/502)), approved by Tore 2026-12-11; not yet
implemented.** Vivaldi 8.4 places the popups with CSS anchor positioning and animates their exit. The popups are
placed and closed the same on 8.3 and 8.4; see
[the amendment](#amendment-of-2026-12-11-popups-on-vivaldi-84-issue-502).

Two defects found by the compact-mode check (T7) are fixed inside this spec (Q-7): "we do not release a
broken element".

- **Defect 1, the narrow bar.** The `narrow` class of `#tabs-tabbar-container` comes from the width
  preference, so it also applies to a left or right narrow bar, not only to the compact wave. Vivaldi's
  `common.css` has `.tabs-left #tabs-tabbar-container.narrow .toolbar-tabbar-before .UrlBar-AddressField
  { min-width: 30px; flex: 0 0 30px }` plus `overflow: hidden`, so the 30 px field clips our 46 px button
  group. Measured on the lab: rest bar x 41..83, field x 47..77, our group x 57..103, the site-controls
  button is not painted and a real click hits `DIV.sdwrapper` (the webview side); a synthetic hover
  expands the bar to 73 px but the field stays 30 px.
- **Defect 2, the hover-expand clip.** `#tabs-container` computes `overflow: clip` whenever the bar has
  `.tabs-hover-expand` (the `expand_on_hover` preference), in compact and also in a left or right bar with
  that preference. Vivaldi's `#browser #tabs-tabbar-container.left.tabs-hover-expand > #tabs-container:not(:has(:is(.button-popup,.menu,.OmniDropdown,.UrlBar-AddressField:focus-within,.UrlBar-SearchField:focus-within)))`
  (3 ids, 4 classes) beats our `#browser[data-vivarcdi-active] #tabs-container[data-vivarcdi-column-scroll]`
  (`src/styles/column-scroll.scss:3`, `overflow: hidden auto`; 2 ids, 2 attributes), so the list does not
  scroll: `scrollTop` stays 0 while `scrollHeight` 1622 > `clientHeight` 736.

## User stories

- **US-1.** As a user, I want the site-info popup of the address field to float above the page, so that
  it is readable and not cut by the sidebar, as in Arc.
- **US-2.** As a user, I want the bookmark popup to open without moving the sidebar or scrolling the tab
  list.
- **US-3.** As a user, I want the tab list to scroll as before when no popup is open.
- **US-4.** As a user, I want opening or closing a popup not to move the tab list, change its scroll
  position or make its scrollbar appear or disappear (Q-9).

## Expected behavior

While the address field is in a vertical tab bar, the site-info popup and the bookmark popup open under
their button, above the web page, wider than the sidebar if they need it. The sidebar, its tab strip and
the toolbar do not change position or size, and the tab list does not scroll because of the popup. The
popups close as they do today (outside click, Escape). The tab list is never touched: its scroll position,
its scrollbar and the widths of the column are the same with a popup open, closed or opening (Q-9). With no
popup open nothing changes: the tab list keeps its scrolling. In a horizontal bar and in the main toolbar nothing changes.

## Requirements

### Functional

- **FR-1.** THE collapse of the native `SiteInfoButton` (`src/styles/address-actions.scss:55-63`) SHALL
  hide only the native icon and SHALL NOT hide the popup that is its child. It SHALL still keep the
  button clickable by the forwarded events (078 FR-3), so `display: none` stays forbidden.
- **FR-2.** WHILE a `.button-popup` is open inside the tab bar address field, A SCRIPT SHALL set it to
  `position: fixed` with explicit `top`, `left` and `width` taken from its native rect, so that it is shown
  whole, above the page, also where it is wider than the column (the bookmark popup). The sidebar ancestors
  SHALL NOT be changed: no style rule releases the `overflow` of `#tabs-container`, `div.inner` or `#main`
  (Q-9; the release of the earlier text is removed).
- **FR-3.** WHILE a popup is open, THE position and size of the sidebar, of `.tab-strip` and of
  `.toolbar-tabbar-before`, and the `scrollTop`, the `scrollLeft` and the scrollbar width (`offsetWidth -
  clientWidth`) of `#tabs-container`, SHALL equal those before it opened, also with a list long enough to
  scroll.
- **FR-4.** THE tab list SHALL scroll as before, with a popup open or not (`#tabs-container` keeps its
  `overflow` of `column-scroll.scss` and of Vivaldi at all times).
- **FR-5.** WHEN a popup closes, or Vivaldi removes it while it is open (for example on a change of the
  active tab), THE script SHALL stop following it and SHALL leave nothing behind: no attribute, no custom
  property, no listener, no frame. The same holds when the module stops.
- **FR-6.** THE styles SHALL NOT touch the popups of a horizontal tab bar, of the main toolbar, of
  extensions or of downloads.
- **FR-7.** WHILE the tab bar is narrow (`$narrow-tab-bar`, left, right or compact), THE address field
  SHALL show only the site-controls button, centred in the field box, and SHALL NOT show the copy-link
  button or the extension-shortcut button. The rules are scoped by the `$narrow-tab-bar` token in
  `src/styles/address-actions.scss`. Copy link and the extension shortcut are lost in narrow bars: a
  trade-off decided by Tore (Q-7, Q-15). Amendment of 2026-12-11, pending: "narrow" means a narrow bar on
  the left or on the right; see [FR-13](#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468).
- **FR-8.** WHILE the bar has `tabs-hover-expand`, THE tab list SHALL scroll, through one rule in
  `src/styles/column-scroll.scss` that beats Vivaldi's `overflow: clip`. The rule no longer carries
  `:not(:has(popup))` (Q-9): there is no release for it to yield to.
- **FR-9.** WHILE a popup is open, THE script SHALL keep it aligned with its button wrapper: when the list
  scrolls, when the window is resized, when the bar changes width (compact expand) and when Vivaldi changes
  the position class or the width of the popup. The offset between popup and wrapper SHALL be measured once
  at open, after `#tabs-container.scrollLeft` is set to 0 and with the popup's margin cleared, never from a
  popup already moved by the script; it is measured again only when Vivaldi changes the position class or
  `--popupWidth`.
- **FR-10.** THE script SHALL keep the fixed popup inside the viewport (`left` between 0 and the window
  width minus the popup width, `top` between 0 and the window height minus its height); a fixed popup has no
  automatic clamp.
- **FR-11.** WITH no popup, no button wrapper or no `#tabs-container`, THE script SHALL do nothing. It runs
  in every window where the module runs (Q-12).
- **FR-12.** THE alignment SHALL be driven by events (scroll of the column, window resize, observed
  size changes, mutations), coalesced to one run per animation frame, and SHALL NOT be a permanent polling
  loop.

### Non-functional

- **NFR-1.** The fix SHALL be styles only where it can; any script (re-parenting, Q-1) is a separate
  decision of Tore. Amended by Q-9: the one script allowed is the `FloatingPopup` component of Q-9, which
  only sets `position: fixed` coordinates on the popup and moves nothing in the Vivaldi tree; re-parenting
  stays forbidden.
- **NFR-2.** Every rule SHALL start from `#{$root}`, use tokens and no literal colors, and live in
  `src/styles/address-actions.scss` or a file listed in `src/config.json`.
- **NFR-3.** The code SHALL be written test-first: each `auto:` test is written and seen to fail before
  the code that makes it pass; each `live:` scenario is written before the feature it proves.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE collapse of the native site-info button SHALL hide the icon and SHALL NOT hide its popup child, and SHALL NOT use `display: none`. | auto: `address actions collapse the native icon and keep its popup visible` |
| AC-2 | `Removed by Q-9`: the release of the sidebar overflow while a popup is open no longer exists. | none (the test `popup open releases the sidebar overflow only with has button-popup` is deleted) |
| AC-3 | THE styles SHALL NOT change the `overflow` of `#tabs-container`, `div.inner` or `#main` because of a popup, and the tab list scroll rule of `column-scroll.scss` SHALL be unchanged. | auto: `no popup rule changes the overflow of the sidebar ancestors` |
| AC-4 | WHEN the site-controls button is clicked (a real click on our button, also in compact), THE site-info popup SHALL be visible, lie inside the window and not be hidden or clipped (its centre is hit-testable as the popup, no ancestor has opacity 0 or display none, `visibility` is read on the popup itself) and, as Q-9 measured, all points of a 5 by 5 grid inside its rect hit the popup and its `position` is `fixed`. Amended by [096](../096-site-controls-panel/spec.md) FR-1: the popup is opened through the info icon of 082, not by a click on the site-controls button. | live: `site info popup floats above the page` |
| AC-5 | WHILE the site-info popup is open, THE rects of the sidebar and of `.tab-strip` SHALL equal those before, with a list long enough to scroll (the clause "on a list that fits" of the earlier text is dropped). Amended by [096](../096-site-controls-panel/spec.md): the popup is opened through the info icon of 082. | live: `site info popup keeps the sidebar still` |
| AC-6 | WHEN the bookmark button is clicked with the sidebar on the left or on the right, THE popup SHALL be fully visible beyond the sidebar (the 5 by 5 grid of AC-4 all hits the popup) and the rects of the sidebar and of `.tab-strip` SHALL equal those before, with a list long enough to scroll. | live: `bookmark popup floats above the page` (n/a in compact mode, see Q-5) |
| AC-7 | WHILE no popup is open, THE tab list SHALL scroll with a long list of tabs, on the left, on the right and in compact. | live: `tab list still scrolls with no popup` |
| AC-8 | WHEN a popup opens and WHEN it closes, THE `scrollTop` of the tab list and the scrollbar width of `#tabs-container` SHALL be those before it opened (a regression check: opening a popup never moves the scroll), on the left, on the right and in compact. Amended by [096](../096-site-controls-panel/spec.md): the site-info popup is opened through the info icon of 082. | live: `tab list keeps its scroll after a popup closes` |
| AC-9 | THE popups SHALL float above the page with the sidebar on the left, on the right and in the compact Breaking wave; in compact mode only the site-info popup is checked. In compact, hovering the bar and clicking the site-controls button SHALL open the popup, and the tab list SHALL scroll. WITH a popup open, a click on the web page is measured, not required: the site-info popup closes and the bookmark popup stays open (Q-13). Amended by [096](../096-site-controls-panel/spec.md) FR-1: in compact the site-controls button opens the 096 panel; the site-info popup is checked through the info icon of 082. Amendment of 2026-12-14: no manual checklist; the checks below cover it. | live: `site info popup floats above the page` (left, right and compact); live: `bookmark popup floats above the page`; live: `site controls button is reachable in the narrow bar` (compact hover and click); live: `tab list scrolls in the compact bar` (the scrollbar does not appear or vanish: `tab list keeps its scroll after a popup closes`); the page click is measured in the amendment of 2026-12-14 |
| AC-10 | `Removed by Q-9`: there is no release, so no scroll keeper is built or planned. | none |
| AC-11 | WHILE the tab bar is narrow, THE address field SHALL show only the site-controls button, inside the field box and reachable by a real click, and SHALL NOT show the copy-link button or the extension-shortcut button. Amended by [096](../096-site-controls-panel/spec.md) FR-1 and FR-11: the real click opens the 096 panel, and every extension button is that of a pinned extension; the scenario pins the fixture extension when the lab has it. Amendment of 2026-12-11, pending: the narrow bar is a left or right one (AC-26). | auto: `narrow address field shows only the site controls button inside the field`; auto: `address actions narrow rules start from the narrow tab bar`; live: `site controls button is reachable in the narrow bar` (in compact: `elementFromPoint` at its centre is the button, its rect lies inside the field rect, neither the copy-link nor the extension-shortcut button has a box) |
| AC-12 | WHILE the bar has `tabs-hover-expand`, THE tab list SHALL scroll, with a popup open or not, through one rule that does not mention the popup. | auto: `column scroll beats the hover expand clip with no popup open`; auto: `column scroll hover rule does not mention the popup`; live: `tab list scrolls in the compact bar` (runs `tab list still scrolls with no popup` and `tab list keeps its scroll after a popup closes` in compact too) |
| AC-13 | WHILE a popup is open, THE `FloatingPopup` component SHALL set it to `position: fixed` with `top`, `left` and `width` equal to its native rect, and SHALL clear its `margin-left`. | auto: `floating popup pins the popup with the coordinates of its native rect` |
| AC-14 | THE component SHALL set `scrollLeft` of the column to 0 before it measures, and SHALL measure the offset between popup and wrapper once, never from a popup it already moved. | auto: `floating popup measures the offset once with the column at scrollLeft zero` |
| AC-15 | WHEN the column scrolls or the window is resized, THE component SHALL move the popup so that its offset from the wrapper is unchanged. | auto: `floating popup follows its wrapper when the column scrolls` |
| AC-16 | WHEN Vivaldi changes the position class or `--popupWidth` of the open popup, THE component SHALL measure again; WHEN it changes anything else (for example `--popupMax*`), it SHALL NOT. | auto: `floating popup measures again only when the position class or the width change` |
| AC-17 | THE component SHALL keep the offset of each button: the site wrapper is 0 wide and the bookmark wrapper 20 wide, and the popup lands at the same place relative to its own wrapper in both. | auto: `floating popup keeps the offset of the site button and of the bookmark button` |
| AC-18 | THE component SHALL keep the popup inside the viewport on the four sides. | auto: `floating popup stays inside the viewport` |
| AC-19 | WHEN the popup closes, is removed by Vivaldi while open, or the module stops, THE component SHALL remove its attribute and properties, its listeners, its observers and its pending frame. | auto: `floating popup leaves nothing behind when the popup goes or the module stops` |
| AC-20 | WITH no popup, no wrapper or no column, THE component SHALL do nothing and throw nothing. | auto: `floating popup does nothing without a popup a wrapper or a column` |
| AC-21 | WITH nothing changing, THE component SHALL ask for no frame and start no timer. | auto: `floating popup asks for no frame while nothing changes` |
| AC-22 | THE module `AddressActions` SHALL start the component with the module and stop it in `stop()`. | auto: `address actions start and stop the floating popup` |
| AC-23 | THE style rule of the floating popup SHALL be scoped by the popup token and the floating attribute, read the coordinates from custom properties, set `position: fixed` and `margin-left: 0`, and start from the root. | auto: `floating popup rule fixes the popup and clears its margin` |
| AC-24 | WHILE a popup is open and the list scrolls by a few pixels, THE popup SHALL move with its button wrapper (distance from the wrapper within 1 px), and `scrollTop` SHALL be the one set. Amended by [096](../096-site-controls-panel/spec.md): the site-info window hangs from the address field, not from a button of ours (see 081 AC-42). | live: `popup follows its button while the list scrolls` |
| AC-25 | WHEN a popup closes by Escape, THE page SHALL have no `data-vivarcdi-floating` attribute, no `--vivarcdi-popup-*` property, and `#tabs-container` SHALL have the same `style` attribute, `scrollTop`, `scrollLeft` and scrollbar width as before. Amended by [096](../096-site-controls-panel/spec.md): the site-info popup is opened through the info icon of 082. | live: `nothing is left over after a popup closes` |

## Out of scope

- The extension popup anchored at the far native button instead of the sidebar, issue
  [#334](https://github.com/valsar6/VivArcDi/issues/334). It has a different cause. Spec 078 part C needs
  its own update for it.
- Building popups of VivArcDi's own, or changing the content of the native ones.
- Popups of a horizontal tab bar or of the main toolbar (already fine).
- A copy-link button in narrow bars: dropped by Q-7, not planned.
- Hiding the 078 buttons in a vertical bar (option C below): it does not fix the native bookmark popup.
- Right-to-left layouts (RTL): the offsets and the clamp are measured for left-to-right only (Q-9).
- Making a click on the web page close the popup when Vivaldi does not (Q-9, unverified).

## Amendment Q-9: the popup is fixed and the scroll container is left alone

Amendment of 2026-11-29 (Q-9), approved by Tore 2026-11-29. Decision of Tore: opening a popup must NOT change the
state of the scroll container; scrollbar, `scrollTop` and widths are independent of the popup state.

### What changes

| | Before (step 2 of option A) | After (Q-9) |
|---|---|---|
| Clippers while a popup is open | `overflow: visible` on `#tabs-container`, `div.inner`, `#main` (`$popup-clippers`, `address-actions.scss:69-71`) | untouched |
| Scroll container | removed while the popup is open | always there |
| Popup | `position: absolute` inside the column, released from clipping | `position: fixed`, `top`, `left`, `width` from its native rect, set by `FloatingPopup` |
| Scroll position | lost, then to be restored by a keeper (FR-5, AC-10) | never moves, nothing to restore |
| `column-scroll.scss` hover rule | `:not(:has(popup))` so the release wins | no `:not(:has(popup))` |
| NFR-1 | styles only | one script allowed: `FloatingPopup` |

### Measured on the lab

Vivaldi 8.3.4191.47, 1440x825, 40 tabs, list at `scrollTop` 30 (raw data in the scratchpad of the session,
`zz-measure3.json`):

- The popup is `div.button-popup` (position absolute, z-index 10, Vivaldi's CSS), its `offsetParent` is the
  button wrapper (`.SiteInfoButton` 0 wide, `.BookmarkButton-Button` 20 wide). The clippers are
  `#tabs-container` (`overflow: hidden auto`), `div.inner` and `#main` (hidden), `#browser` (clip), `body`
  (hidden). No ancestor has `transform`, `filter`, `contain`, `will-change` or `content-visibility`; the
  `container-type: inline-size` of `.toolbar-tabbar-before` (and of `#tabs-container` in compact) does not
  make a containing block for `fixed` (`left` equals the rect exactly).
- Releasing the overflow removes the scroll container: `scrollTop` 30 goes to 0 and the 6 px scrollbar
  vanishes (the column goes from 354 to 360). One axis cannot be released alone (`visible` becomes `auto`
  when the other is not `visible`). With `position: fixed`, `scrollTop` (30), the scrollbar (6), the column
  and the strip rects stay identical on the left, on the right and in compact, and after Esc or an outside
  click nothing is left (no attribute, no style).
- Natively the popups are clipped at left and right (site-info right 15 of 25 sample points visible, bookmark
  20 of 25). With `fixed` 25 of 25 are visible, also outside the column and above the web view. In compact the
  site-info popup (x 51..381) fits inside the expanded column (41..401) and is not clipped natively; `fixed`
  keeps it identical. In compact, when the mouse leaves the bar with the popup open, the popup stays open and
  the bar stays expanded (361 px) for at least 1.5 s; the compression after close was not measured.
- Vivaldi positions the popup by class, not by inline `top` and `left`: the right and compact site popup uses
  `.button-popup-center` (`left: 50%; margin-left: calc(var(--popupWidth) * -0.5)`) on a 0-wide wrapper; the
  left site popup uses `.button-popup-right` (`left: var(--edgeMargin)`, 0); the bookmark popup uses `-center`
  on the left (left 10 px, margin -178) and `-left` on the right (`right: 0`). The inline style holds only
  `--popupWidth`, `--buttonHeight`, `--edgeMargin` and `--popupMax*`. With `fixed`, `margin-left` MUST be 0 or
  the popup shifts by half its width (760 instead of 925).
- The address field scrolls with the list: with `scrollTop += 5` (script and a real CDP wheel) the wrapper
  moves by -5 and a fixed popup stays still; Vivaldi does not close the popup on scroll. Realigning from the
  wrapper rect (a constant offset) gives a 0 px error.
- A window resize of -6 px makes React rewrite only the `--popupMax*` inline properties (2 or 3 style
  mutations, no class or attribute change). Inline properties set with `setProperty(..., 'important')`, and a
  `[data-attr]` CSS rule that reads custom properties set inline, both survive equally. A hash change of the
  active tab removes the popup node.
- Esc closes the fixed popup. A click on the web view through CDP did NOT close it: unknown whether it is a
  CDP limit or real Vivaldi behavior; a click on the bottom status bar did.
- Unexplained: the bookmark popup on the left (native x 63..419, beyond the column at 401) makes
  `#tabs-container` scroll horizontally (`scrollLeft` 86, probably focus or `scrollIntoView`). With `fixed`,
  `scrollLeft` returns to 0 and the wrapper jumps from 231 to 317. So the offset must be measured with
  `scrollLeft` at 0.

### Q-8 is superseded

The draft of Q-8 (branch `wip/080-q8`, never part of the approved text: a `ScrollbarGutter` component that
padded the column to compensate the lost scrollbar, with its AC-13 to AC-18) is rejected: it compensated one
symptom (the width jump when the scrollbar vanishes) and left the reset of `scrollTop` to 0, which is the
visible one. Its ACs are not carried over; the AC numbers 13 and above of this spec are new.

### The mechanism

A component `FloatingPopup` (own class, own unit tests, see [design](design.md#floatingpopup-q-9)), started
by `AddressActions`. WHILE an address popup is open (new selector key `addressPopup`), it sets the popup to
`position: fixed` with `top`, `left` and `width` (custom properties on the popup, read by one SCSS rule) from
the native rect, and keeps it aligned with its button wrapper. Design risks and their answers are in the
design's edge-case table. Not promised: that a click on the web page closes the popup (unverified, AC-9).

## Amendment Q-15: the narrow bar hides the extension shortcut too

Amendment of 2026-11-30 (Q-15), approved by Tore 2026-11-30. The source is issue
[#343](https://github.com/valsar6/VivArcDi/issues/343): the live scenario `site controls button is
reachable in the narrow bar` failed on `main` with the button 8 px outside the field.

### What changes

| | Before | After (Q-15) |
|---|---|---|
| Buttons in the narrow bar | copy link hidden, extension shortcut visible | copy link and extension shortcut hidden |
| AC-11 first auto check | proves the copy-link rule | proves the copy-link rule and the extension-shortcut rule |
| AC-11 live check | the copy-link button has no box | neither the copy-link nor the extension-shortcut button has a box |

FR-7 and AC-11 already said "only the site-controls button". 078 part C added the extension shortcut
after the rule of Q-7 and nothing hid it in the narrow bar. This amendment names it, so the rule and its
checks cannot drift again.

### Measured on the lab

Vivaldi 8.3.4191.47, VivArcDi 0.78.3 (`main` 3613451), 2026-11-30, fixture extension loaded, window
1920x1048. A temporary read-only scenario measured the bar, the field and the wrappers:

| State | Bar class | Bar width | Field | Group contents | Buttons |
|---|---|---|---|---|---|
| left, start | `left wide horizontal-pinned-tabs` | 360 | 348 | 70 | extension x321, copy x345, site x369 |
| left, 243 px | `left horizontal-pinned-tabs` | 243 | 231 | 70 | extension x204, copy x228, site x252 |
| left, 330 px | `left horizontal-pinned-tabs` | 330 | 318 | 70 | extension x291, copy x315, site x339 |
| compact | `left tabs-hover-expand tabs-hover-collapsed narrow horizontal-pinned-tabs` | 42 | 30 | 46 | extension x39..61, copy `display: none`, site x63..85 |

In the compact `.narrow` bar the group held the extension shortcut and the site-controls button, 22 px
each with the 2 px gap, so it was 46 px inside the 30 px field. Centred, it overflowed 8 px on each side:
the site-controls button at x 63..85 against the field x 47..77, the message of issue #343. Without a
usable extension the group holds only the site-controls button (x 51..73, inside the field), which is why
the T20 run of spec 080 was green.

The 243 px and 330 px bars of 078 AC-24 do not carry the `narrow` class, so the rule of Q-15 does not
change `address buttons open their popup with a narrow bar`.

### The mechanism

One more rule in `src/styles/address-actions.scss`, scoped by `$narrow-tab-bar` and starting from
`#{$root}`: the extension shortcut (`$address-extension`) gets `display: none`, as the copy link already
does. It is our own element, so the 078 ban on `display: none` (native button) does not apply. The style
test of AC-11 checks both rules, and the live scenario checks both boxes.

## Amendment of 2026-12-11: the narrow rule is for vertical bars (issue #468)

Amendment of 2026-12-11, issue [#468](https://github.com/valsar6/VivArcDi/issues/468). Approved by Tore, 2026-12-11; not yet implemented.
Tore decided on 2026-12-11 to write it. Q-7 and Q-15 decided the narrow rule for a 30 px field in a left, right
or compact bar. Vivaldi also sets the `narrow` class on a bar at the top or at the bottom, where the field is
not 30 px wide, so the rule hides two buttons there that have room.

### Measured

- Issue #468, macOS lab, Vivaldi 8.3.4191.52, commit e03db1c3: with the tab bar at the top or at the
  bottom, `#tabs-tabbar-container` has the classes `top narrow` or `bottom narrow`. The narrow rules hide the
  copy link and the extension shortcut (`display: none`); a click on the extension shortcut lands on nothing
  and the extension popup does not open.
- Lab run of 2026-12-11, Vivaldi 8.3.4191.57: the check `popup window is placed for the right, compact and
  bottom bars` ([081](../081-popup-window/spec.md) AC-18) stays red at `[bottom]` on its extension step; the
  extension shortcut has its rect at 0,0.
- The [081](../081-popup-window/spec.md) T13 note already recorded a "permanent `narrow` bottom bar".

Not measured: the width of the address field at the top and at the bottom, with the three buttons shown;
where the centred group of FR-7 (`position: absolute; inset: 0`) lands in a wide field; Debian; the top bar
with the extension shortcut (AC-18 does not run at the top).

### What changes

| | Today | After |
|---|---|---|
| Narrow rules (`src/styles/address-actions.scss:88-105`) | scoped by `$narrow-tab-bar` (`src/styles/_vivaldi.scss:7`), any position | scoped to a narrow bar on the left or on the right |
| Top or bottom bar, buttons | site controls only, centred over the field | copy link, extension shortcut (pinned extension, 096 FR-11) and site controls, in the 078 order |
| Top or bottom bar, group | `position: absolute`, centred in the field | in its place of 078, as in a wide vertical bar |
| Narrow left, right or compact bar | site controls only | unchanged |
| Address field in the main toolbar | not under `#tabs-tabbar-container`, untouched | unchanged |
| 081 AC-18 at `[bottom]` | red on the extension step | the shortcut has a box; the placement is 081's |

### Requirements

- **FR-7 (changed).** "The tab bar is narrow" reads "the tab bar is narrow and on the left or on the right",
  compact included. The rest of FR-7 is unchanged.
- **FR-13.** WHILE the tab bar is at the top or at the bottom, THE address field in the tab bar SHALL show
  the copy-link button, the extension-shortcut button (when 078 and 096 give one) and the site-controls
  button, in the order and place they have in a wide vertical bar, each inside the field box and reachable by
  a real click (subject to Q-16 and Q-17).
- **FR-14.** THE narrow rules of `src/styles/address-actions.scss` SHALL start from `#{$root}`, be scoped by
  a token that combines `$narrow-tab-bar` with the left or right position class that Vivaldi sets on
  `#tabs-tabbar-container`, and SHALL NOT read the width of the window
  ([103](../103-horizontal-tab-bars/spec.md) FR-5).

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-26 | THE narrow rules of the address field (the field, the group, the copy link, the extension shortcut) SHALL apply only to a narrow bar on the left or on the right. | auto: `address actions narrow rules apply only to a vertical bar` |
| AC-27 | WHILE the tab bar is at the top and at the bottom, with the fixture extension pinned, THE copy-link, extension-shortcut and site-controls buttons SHALL each have a box inside the field rect, and `elementFromPoint` at the centre of each SHALL be that button. | live: `address buttons show in a top and bottom bar` |
| AC-28 | WHEN the extension shortcut and the site-controls button are clicked with the bar at the top and at the bottom, THE extension popup and the 096 panel SHALL open. | live: `address buttons open their popup in a top and bottom bar` |
| AC-29 | WHEN the bar is at the top and at the bottom, THE three buttons SHALL be visible in the address field, each inside the field and reached by a click at its centre, and each SHALL do its action on a click. Amendment of 2026-12-14: no manual checklist; the checks below and the known 500 px limit of Vivaldi's layout (T23) cover it. | live: `address buttons show in a top and bottom bar`; live: `address buttons open their popup in a top and bottom bar` (extension popup and 096 panel); auto: `copy button puts the address in the clipboard` ([078](../078-url-pill-actions/spec.md); the same button and handler at any bar position) |

AC-11 and its checks stay as they are: they run in the compact bar, which is on the left.

### Out of scope

- The placement of the extension popup at the bottom bar: [081](../081-popup-window/spec.md) AC-18 is
  unchanged and owns it.
- The other users of `$narrow-tab-bar` (`src/styles/compact-tab-bar.scss:3`, the space header of 032): the
  space header is not drawn in a horizontal bar ([103](../103-horizontal-tab-bars/spec.md) FR-3).
- A rule that hides buttons in a horizontal bar by room, unless Q-17 asks for it.

### Open questions

- [x] **Q-16.** Which buttons show at the top and at the bottom? **Recommendation:** all three, as in a wide
  vertical bar: the field there is a row, not a 30 px column, and the issue is that two working actions are
  lost. Alternative: site controls and extension shortcut only, keeping copy link out as in Q-7.
  Answer (Tore, 2026-12-11): all three buttons.
- [x] **Q-17.** What minimum room does the field need? The group with three buttons is 70 px (Q-15 table).
  **Recommendation:** no room rule in this amendment; the first design task measures the field width at the
  top and at the bottom (window 1440 px and the narrowest Vivaldi allows, 1 and 40 tabs). If the field is
  narrower than the group, the design stops and brings the measure back. Alternative: a container query that
  hides the copy link below a measured width.
  Answer (Tore, 2026-12-11): no minimum rule for now; the first design task measures the field width.
- [x] **Q-18.** Which address field positions does it cover? **Recommendation:** the address field in the tab
  bar (`tabbar_before` and `tabbar_after`, waves of [074](../074-toolbar-waves/spec.md)), which the same
  selector reaches; the live checks use `tabbar_before` (`withAddressInTabBar`). The address field in the main
  toolbar is not affected today and stays so.
  Answer (Tore, 2026-12-11): the address field in the tab bar, before or after the tabs; the main toolbar is untouched.
- [x] **Q-19.** What of 081 AC-18? **Recommendation:** unchanged. With the shortcut shown its bottom
  extension step can click it; a misplaced popup then is a matter of 081. 081 Q-14 named 078 for the hidden
  shortcut; the rule and FR-7 are owned here (Q-7, Q-15), so the amendment is in 080.
  Answer (Tore, 2026-12-11): 081 AC-18 stays unchanged.

## Amendment of 2026-12-11: popups on Vivaldi 8.4 (issue #502)

Amendment of 2026-12-11, issue [#502](https://github.com/valsar6/VivArcDi/issues/502). Approved by Tore, 2026-12-11; not yet implemented. Vivaldi 8.4 changes how the
native popups are placed and how they close. Both changes make the requirements of FR-2, FR-9, FR-10 and
FR-5 fail on 8.4 while they hold on 8.3.

### Measured

Debian arm64 container, snapshot 8.4.4254.33 against stable 8.3, probes `probe-snap2` (8.4), `probe-stable`
(8.3) and `probe-snap-noaa` (8.4 with the `address-actions` module disabled), and the live probe
`zz-probe-84.live.ts`. These are the lab measures, not a Mac run.

1. **Placement.** 8.4 places the bookmark and site-info popups with CSS anchor positioning
   (`position-anchor: --button-popup-anchor-N`, `position-area: span-right bottom`). 8.3 sets neither
   property. With an anchor, the inset properties of a `position: fixed` box are counted from the anchor
   area, not from the window. Our floating rule (`src/styles/address-actions.scss:69-85`, coordinates from
   `src/modules/addressactions/FloatingPopup.ts` and `popups/SiteControlsPlacer.ts`) sets `top` and `left`
   as window coordinates, so on 8.4 the popup lands too far down: site info, button bottom 146 px + `top`
   154 px + 3 px margin gives 303 px where 162 px is wanted; bookmark, `top` 144 px gives 289 px instead of
   under the field. With the bar on the right the site-info popup lands outside the window (`left` 922 px
   is shown at 1498 px; 576 px of the shift is not explained).
2. **Closing.** 8.4 adds an exit animation to the bookmark and site-info popups; 8.3 removes the popup at
   once. In the tab bar the popup stays in the DOM with `exit-active` and `enter-done` at opacity 0 for at
   least 3 s. With the module disabled the exit ends within 500 ms. So something of ours keeps the popup
   after the exit starts. Hypothesis, not isolated: `FloatingPopup` measures again when the class name of
   the popup changes (`FloatingPopup.ts:132`, signature `className|width`) and sets the attribute and the
   properties again (`:142-144`, `:163`); `NativePopupEscape` presses the native button again while the
   popup is still in the DOM (`NativePopupEscape.ts:56-66`, `#isOpen` is a DOM query), which can reopen it.
3. **Checks red on 8.4:** `popup follows its button while the list scrolls`, `popup window is placed for
   the right, compact and bottom bars`, `site settings window opens under its button and clear of the tab
   strip`, `site settings window is visible with a narrow bar` (site info about 153 px from its button),
   `nothing is left over after a popup closes`, `bookmark popup floats above the page` (the popup is 0 by 0
   or does not close).

Not measured: the candidate fix (`position-area: none` and `position-anchor: none` on the floating rule);
the right-bar offset of 576 px; which of the two hypotheses of point 2 holds, or both; Mac; 8.3.4191.57.

### What changes

| | Today | After |
|---|---|---|
| Placement on 8.3 | `top` and `left` are window coordinates | unchanged |
| Placement on 8.4 | `top` and `left` counted from the anchor: the popup is shifted | the popup is where FR-2, FR-9 and FR-10 say, as on 8.3 |
| How placement is chosen | the rule assumes the 8.3 model | the rule does not depend on the model (FR-15), no version test |
| Close on 8.3 | the popup is removed at once | unchanged |
| Close on 8.4 | the popup stays 3 s or more at opacity 0 | removed within the bound of FR-16, nothing of ours left (FR-5) |
| Live checks of AC-4 to AC-25 | red on 8.4 for the six names above | the same names, green on 8.3 and on 8.4 |

### Requirements

- **FR-15.** THE placement of a floating popup (FR-2, FR-9, FR-10) SHALL give the same position and the
  same size in the window on every supported Vivaldi version, whether Vivaldi places the popup with fixed
  `top` and `left` (8.3) or with CSS anchor positioning (8.4). Our placement decides the position and the
  size: the popup is `sized-to-content` on 8.4, so cancelling the anchor alone could place it well and size
  it badly. The rule SHALL NOT test the Vivaldi version, SHALL NOT leave an anchor property or an automatic
  size of Vivaldi acting on the popup while it is floating (Q-20 chooses how; the width comes from
  `--vivarcdi-popup-width`, and the design says whether the height is given up to Vivaldi's content size or
  set by an explicit `max-content` equivalent), and the popup SHALL stay fully inside the window. (Amended 2026-12-11, T29: the lab shows that no width or height rule is needed for the site-info popup, and none can equalise the bookmark popup height; see AC-31 and Q-25.)
- **FR-16.** WHEN a native popup of the address field is closed by Escape or by an outside click, THE
  popup SHALL be removed from the DOM within 1 s (Q-21), also when Vivaldi runs an exit animation, and
  nothing of ours SHALL keep it, re-place it, or reopen it during that time.
  A click during the first ~120 ms of the opening animation may be ignored; the scenario waits for the popup
  to be fully open (opacity 1) before the outside click, with a 150 ms upper bound.
- **FR-17.** WHILE a popup is leaving (Vivaldi has added its exit classes), THE component SHALL NOT measure it
  again, SHALL NOT set its attribute or properties again, and `NativePopupEscape` SHALL NOT press the native
  button. FR-5 holds when the popup is finally removed: no attribute, custom property, class, listener or
  frame of ours is left on the popup, on the page or on `#tabs-container`.
- **FR-18.** A requirement that holds on both models SHALL be checked by the same `live:` scenario on every
  channel; no scenario branches on the Vivaldi version. Where one channel cannot be checked, the failure is
  a row of [compatibility.md](../../docs/compatibility.md) "Known problems" with its channel and issue
  (the way [070](../070-vivaldi-coupling-guards/spec.md) and the snapshot watch of [047](../047-snapshot-watch/spec.md)
  treat a version: the stable lab and the nightly snapshot run the same scenarios).

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-30 | THE floating rule of the popups SHALL cancel the anchor positioning of Vivaldi (or the coordinates SHALL be made relative to it, as Q-20 decides) so that `top` and `left` are window coordinates in both models. | auto: `floating popup rule does not depend on the anchor positioning of Vivaldi` |
| AC-31 | WHEN the popup carries an anchor on 8.4 or none on 8.3, THE site-info popup SHALL have its rect where AC-24 puts it: its width and height are those it has on 8.3 for the same content (within 1 px: 330 x 312.78 on both versions, measured in T29), and no point of the popup lies outside the window. The bookmark popup is inside the window, but its height is a known difference of Vivaldi, not covered by the 1 px: 575.5 px on 8.4.4254.33 (snapshot) against 565.47 px on 8.3.4191.57 (stable), +10.03 px. The placement gap is not covered either: see Q-25. | live: `popup is placed the same with and without anchor positioning` |
| AC-32 | WHEN a popup is leaving (its class list has an exit class), THE component SHALL NOT measure it again nor write its attribute or properties. | auto: `floating popup ignores a popup that is leaving` |
| AC-33 | WHEN Escape is pressed and the popup is leaving, THE module SHALL NOT press the native button. | auto: `native popup escape does not press the button while the popup is leaving` |
| AC-34 | WHEN a bookmark popup and a site-info popup are each closed by Escape and by a click outside, in the left, the right, the compact, the top and the bottom bar, THE popup SHALL be gone from the DOM within 1 s and the page SHALL have no `data-vivarcdi-floating` attribute and no `--vivarcdi-popup-*` property. Each bar is measured; none is inferred from another. | live: `a native popup closed by Escape or outside click is gone within a second` |
| AC-35 | THE six checks of the Measured section, whose names stay as they are, SHALL pass on 8.3 and on 8.4. | live: `popup follows its button while the list scrolls`; live: `popup window is placed for the right, compact and bottom bars`; live: `site settings window opens under its button and clear of the tab strip`; live: `site settings window is visible with a narrow bar`; live: `nothing is left over after a popup closes`; live: `bookmark popup floats above the page` |
| AC-36 | THE coupling check of [070](../070-vivaldi-coupling-guards/spec.md) SHALL cover `extensionPopup` against the catalog of every Vivaldi version in `index.json` (8.1 and 8.4), no longer as "not checked". | auto: `selector check checks extensionPopup against every version catalog` |

AC-1 to AC-29 keep their ids, texts and checks.

### Out of scope

- Switching Vivaldi 8.4 itself, or hiding its exit animation: the popup keeps Vivaldi's animation (Q-22).
- The popups of 081 and 082 that have their own placement; they are touched only through the red checks above.
- Changing a selector or the 8.4 catalog ([070](../070-vivaldi-coupling-guards/spec.md)): `src/selectors/8.4.json` is already merged (PR #550, which gives `extensionPopup` its 8.4 markup). AC-36 is not selector drift: it only makes the existing check of 070 cover a selector that is already in both catalogs.
- Closing the placement gap of Q-25 other than by the two tries of Q-25 (the margin rule and the reread), which are kept only when the lab measurements show them to work.
- Equalising the bookmark popup height between 8.3 and 8.4: no rule can (Q-25).
- Fixing the 576 px right-bar offset by itself: it is measured again after FR-15 (Q-23).

### Open questions

- [x] **Q-20.** Neutralize the anchor properties or move to the anchor model? **Recommendation:** neutralize:
  `position-anchor: none` and `position-area: none` on the floating rule, so the existing `top` and `left`
  stay window coordinates and nothing else changes; one rule, no version test, and 8.3 ignores unknown
  properties it does not use. Moving to the anchor model means reading the anchor from the popup and
  dropping the script on 8.4 only, which needs a version test that FR-15 forbids. Untested: the first
  design task checks the neutralized rule on 8.4, right bar included.
  Answer (Tore, 2026-12-11): neutralize the anchor properties. If `position-anchor: none` suppresses Vivaldi's exit animation, that is an accepted side effect or is avoided; the first design task measures it. FR-15 now covers the size too.
- [x] **Q-21.** How long may the exit take? **Recommendation:** 1 s. Vivaldi's own exit ends within 500 ms
  with the module disabled; 1 s leaves a margin for a slow machine and is far under the 3 s measured. Check
  every 50 ms, never a fixed wait.
  Answer (Tore, 2026-12-11): 1 s, measured from the moment we ask for the close. The check waits on the removal (polling or an observer) and does not sleep 1 s; 1 s is the failure timeout.
- [x] **Q-22.** Keep Vivaldi's exit animation? **Recommendation:** yes; the amendment only stops us blocking
  it. Alternative: remove the popup at once, which fights Vivaldi's own state.
  Answer (Tore, 2026-12-11): keep Vivaldi's exit animation.
- [x] **Q-23.** Does the Escape cause need its own analysis task before the design? **Recommendation:** yes,
  one read-only task first: bisect on 8.4 with `FloatingPopup` alone, `NativePopupEscape` alone and
  `SiteControlsPlacer` alone disabled, and report which keeps the popup. The two hypotheses call for
  different fixes (FR-17 covers both), and the same task re-measures the right-bar offset of 576 px.
  Answer (Tore, 2026-12-11): yes, a read-only analysis before the design, time-boxed to 30-60 minutes, that tells H1 (we block the exit animation) from H2 (`NativePopupEscape` presses the native button during the exit), or both. If the time-box ends unclear, the design proceeds with H1 and H2 is a follow-up.
- [x] **Q-24.** How are channel-specific checks expressed? **Recommendation:** they are not: the scenarios
  have no version branch (FR-18); the nightly watch runs them on the snapshot, the stable lab on 8.3, and a
  red channel is a "Known problems" row until fixed. The rows of `docs/compatibility.md` for the six checks
  are added by the lead with the implementation, and removed when AC-35 passes.
  Answer (Tore, 2026-12-11): yes, as FR-18. The Known problems rows of `docs/compatibility.md` are curated by hand, not generated, and name the channel and the first Vivaldi version affected.
- [x] **Q-25.** The neutralised popup sits about 12 px higher than on stable (bookmark popup 147 against
  159; site info 157 against 162), which AC-31 as first written (1 px) cannot accept, and the bookmark popup
  is taller on 8.4. **Measured (T29, 8.4.4254.33 snapshot against 8.3.4191.57 stable, with the neutralised
  rule):**
  - Vivaldi 8.4 popups carry `margin: 3px`; on 8.3 the margin is 0. The site-info popup is at top 154 + 3 =
    157 on 8.4, so its gap from the button is 11 px against 8 px on 8.3.
  - The bookmark popup is also read by `FloatingPopup` while Vivaldi's enter translate runs (about -4 px). On
    8.4 no second read follows, because the class of the popup never changes (inferred, not measured). Its
    gap is 2 px against 6 px on 8.3.
  - The bookmark popup height is 575.5 px on 8.4 against 565.47 px on 8.3 (+10.03 px): Vivaldi uses
    `font-size` 13 px and `line-height` 16.9 px on 8.4 against 11.5 px and 14.95 px on 8.3. Width and height
    rules changed nothing, so no sizing rule can equalise it. The site-info popup is 330 x 312.78 px on both.

  Answer (Tore, 2026-12-11): (1) the neutralising rule gets `margin: 0 !important` on
  `[data-vivarcdi-floating]` as a TRY: it is kept only if lab measurements on both channels show the gap
  gone and no other placement moves; otherwise it is reverted and the gap is documented as a known difference
  with the two causes above. (2) `FloatingPopup` rereads the bookmark popup position at the end of Vivaldi's
  enter transition (`transitionend` or `animationend`, no version check); the lab measures whether it changes
  the gap. (3) No fixed offset. (4) AC-31 is limited to the site-info popup; the bookmark popup height is a
  KNOWN DIFFERENCE (575.5 px on 8.4.4254.33 against 565.47 px on 8.3.4191.57, cause: Vivaldi's font size and
  line height), written here and in the Known problems row of
  [compatibility.md](../../docs/compatibility.md) (T36), with its channel and first version.

- [x] **Q-26.** Must an outside click during the enter animation of a popup close it? **Measured (run
  49049145352, 8.4.4254.33 snapshot, left bar, site-info popup):** when the outside click lands 0 to 14 ms
  after the popup opened, the popup never gets `button-popup-exit` or `button-popup-exit-active` and stays in
  the document; when it lands about 150 ms after, the popup is removed about 190 ms later. The behaviour is
  the same on every run of the scenario. **Recommendation:** decide whether AC-34 covers the case. If it
  does, it is a product defect (`NativePopupEscape` or `FloatingPopup`); if it does not, the check of
  AC-34 waits for the end of the enter animation (`enter-done`) before the gesture and FR-16 says so.
  **Options:** (a) the product closes the popup during the enter animation, fixed in `NativePopupEscape` or
  `FloatingPopup`; (b) a click during the enter animation may be ignored, the check waits for `enter-done`
  and one line is added to FR-16; (c) the behaviour depends on how long the animation runs, which is
  measured before deciding.

  Answer (Tore, 2026-12-13): option (b), with the scenario waiting for a real signal. The outside-click
  scenario waits for the popup to be fully open (opacity 1, stable for two frames) before the outside click,
  with a 150 ms upper bound; `enter-done` is not used, it was never observed on the site-info popup. A click
  during the first ~120 ms of the opening animation may be ignored; 150 ms is the accepted bound. FR-16
  says so in one line. Measured (run 49097810163, 8.4.4254.33): a click at 30, 60 and 90 ms does not close
  the popup, a click at 120 ms closes it 185 ms later.

## Amendment of 2026-12-14: the manual checks become automatic

### Measured

- A click on the web page with a popup open, on both channels: the press never reaches window.html (the
  page webview takes it); the site-info popup still closes, so Vivaldi closes it, and the bookmark popup
  stays open for the whole 1200 ms of the check — 3 of 3 on 8.3.4191.57 and 8.4.4254.33 (probe
  `probe: 574 outside click gestures`, run 49246407210 stable and 49245970304 snapshot). This answers Q-13.
- AC-9's clauses already have live checks: `site info popup floats above the page`, `bookmark popup floats
  above the page`, `site controls button is reachable in the narrow bar` and `tab list scrolls in the compact
  bar`. AC-29's have live checks too: `address buttons show in a top and bottom bar` (each button has a box,
  lies inside the field and is what a click at its centre reaches) and `address buttons open their popup in
  a top and bottom bar` (the extension popup and the 096 panel); the copy action is `copy button puts the
  address in the clipboard` of 078, the same button and handler at any bar position.
- AC-34, extended by the amendment of 2026-12-14 (in [#592](https://github.com/valsar6/VivArcDi/pull/592)),
  checks the site-info and bookmark popups on the left, right, compact, top and bottom bars, each closed by
  Escape and by a real click on a clear point of the chrome.

### What changes

- AC-9 and AC-29 are no longer `manual`: they name the live checks above, and a click on the web page is a
  recorded measurement, not a requirement.
- T9, T28 and T38 ask for no manual checklist: the checks above run in the lab. Tore's approval of this
  amendment replaces the manual runs those tasks describe.
- The 500 px limit of the top bar stays a known limit of Vivaldi's layout (Measured T23), recorded and not a
  check.
- Q-13 is answered by the measurement and stays "not promised".

## Amendment of 2026-12-14: the module-off case and the outside click

### Measured

- A click of the lab over the page area never reaches window.html: the page webview takes it. Vivaldi closes
  the site-info popup on it, not the bookmark popup, which stays open for the whole 1200 ms of the check
  (3 of 3, both channels: 8.3.4191.57 and 8.4.4254.33).
- A real click on a clear point of the tab strip closes both popups on both channels: 21–23 ms on
  8.3.4191.57 and 186–207 ms on 8.4.4254.33, 3 of 3 each (probe `probe: 574 outside click gestures`, run
  49246407210 on stable and 49245970304 on snapshot).
- With the bar at the top, Vivaldi re-parents the site-info popup under `#browser`; a generic
  `.button-popup` inside the address field does not see it, and the check timed out waiting for opacity 1
  (run 49247099324). The selector of the catalog (`siteInfoPopup`, which names
  `#browser > .SiteInfo.button-popup`) does.
- The lab cannot restart window.html: `location.reload()` leaves the same document (the same
  `performance.timeOrigin` after 8 s, run 49250060187), and `Page.reload` leaves the bare document, with no
  `#browser` and no VivArcDi (run 49251424722). The bookmark popup with `address-actions` switched off
  cannot be measured in the lab, so AC-34 no longer names it.
- On 8.3.4191.57 the address panel does not open on the first focus right after the site-info popup is
  closed with Escape — the field takes the focus, one `focusin`, and the panel stays absent; a second focus
  after a blur opens it (2 of 2, probe `probe: 581 bottom immediate reopen`, run 49257467283). On 8.4 the
  first focus opens it, and the bar was never reached on 8.3 before because the check failed at the left bar.

### What changes

- AC-34 drops the bookmark popup with the `address-actions` module switched off. The baseline it compared
  (a native popup closing without VivArcDi's floating-popup code) stays covered by the payload's unit tests.
- The live condition closes a popup by a real click on a clear point of the chrome (the tab strip first),
  and finds each popup by its own selector of the catalog.
- In the bottom bar, a focus that does not open the address panel is given back and tried once more, so the
  setup step does not fail on 8.3.
- FR-16 is unchanged: a click on the chrome is an outside click; a click over the page is the recorded
  measurement of Q-13 and not a requirement (amendment of 2026-12-14).

## Amendment of 2026-12-15: one press of the native button per closing

### Measured

Full runs of the live lab on Windows (T10e of [108](../108-windows-support/spec.md)), Vivaldi 8.3.4191.57, with a
probe in the scenario `a native popup closed by Escape or outside click is gone within a second` that
records, in ms from its start, the keydown at the window and at the document, the window blur, and every
untrusted pointer or click event with the call frames of its first `pointerdown`:

- Run 49613716552 (branch `fix/108-escape-timeline`, 69baf194), `[left]`, the site-info popup. Escape reaches
  the window and the document (`defaultPrevented=true` at the document), then two untrusted press sequences
  on the native site-info button, at +10 ms and +11 to +21 ms after the key. The popup is never removed
  (`node=original`, no exit class) and `button-popup-appear-done` is set only 260 ms after the key.
- Run 49624677112 (5ba5bd9d), same scenario, same result, with the frames. The window blur comes at +3 ms,
  before the keydown at +4 ms. The first press sequence, at +15 ms, comes from
  `nativeClick < #press < SiteSettingsPopupWindow.dismiss < PopupWindow.#guard < SiteSettingsPopupWindow.close`.
  The second, at +16 ms, comes from `nativeClick < #press < NativePopupEscape`. Escape is seen at the window
  in capture, at the document in capture and at the window in bubble.
- The earlier full runs show the same failure with only the focus fields: run 49587570439 (0.109.9), focus
  inside the popup after the focus call, in the page webview 100 ms after Escape, popup present at opacity 1.
- Full runs with the scenario, 8.3.4191.57: 49317070642 and 49328068944 (0.109.1) pass; 49351350896 (0.109.4),
  49395297866 (0.109.5), 49501537729 (0.109.7), 49587570439 (0.109.9) and the two runs above fail, always at
  the first Escape, on the left bar. The same scenario on its own passed in 21 of 21 runs (10 on the branch
  with the probe and 10 on `main` in run 49596333922, and run 49529119078). The 0.109.1 passes ran before
  the lab commits `a9f7ada7` and `54a2b6d6` (pinned window, no throttling); no file of the scenario or of
  `src/modules/addressactions` changed between 0.109.1 and 0.109.4.
- In a run that passes, the trace shows the keydown at the window in capture only, no bubble, no untrusted
  press, and the popup removed 3 to 9 ms later: Vivaldi handles Escape. This is read from the pass and the
  fail side by side, not measured in one run.

Not measured: whether the second press exists on 8.4 or on macOS; why the popup opens slowly in the full run
only (the lab commits above are a correlation); Escape with no blur in the lab (the check has no step that
withholds the blur).

### The mechanism

`PopupPageFocus` (`src/shared/popups/PopupPageFocus.ts`) starts a task at 0 ms after each window blur; when
the focus is a page webview that the window does not own it calls the window's `close()`.
`SiteSettingsPopupWindow` (`popups/SiteSettingsPopupWindow.ts`) closes by pressing the native button
(`dismiss`). `NativePopupEscape` (`NativePopupEscape.ts`) also starts a task at 0 ms at the keydown, and
presses the same button when the popup is in the DOM and not leaving. Two tasks, two presses of a button that
opens and closes: the first closes, the second opens again, and the DOM never changes. When the window has
closed before the task of `NativePopupEscape` runs, it has already removed its mark `data-vivarcdi-popup`,
so a test of ownership made at press time does not see it.

### What changes

| | Today | After |
|---|---|---|
| Escape on a site-info popup owned by a popup window, with a blur | two presses, the popup stays | one press (FR-19) |
| Escape on the same popup, with no blur | one press by `NativePopupEscape` | one press, through the window's `close()` (FR-19) |
| Escape on a popup no window owns (bookmark popup, site info opened by the native button) | one press | unchanged (FR-20) |
| Escape while the popup is leaving | no press (FR-17) | unchanged |

### Requirements

- **FR-19.** WHEN Escape is pressed while a popup window owns the native popup (the popup carries
  `data-vivarcdi-popup`), THE closing SHALL be asked once, through that window's `close()`, and
  `NativePopupEscape` SHALL NOT press the native button itself. Ownership is read when the key arrives, not
  when the deferred task runs, so a window that has closed in between does not hand the press back to
  `NativePopupEscape`.
- **FR-20.** WHEN no popup window owns the native popup, `NativePopupEscape` SHALL press the native button
  once, as FR-16 and FR-17 say. The link between the two stays inside the `address-actions` module; no module
  imports another.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-43 | WHEN a popup window owns the site-info popup, the window loses the focus to a page webview and Escape is pressed in the same turn, THE native button SHALL receive one press sequence (one `click`). | auto: `escape after a blur on a window-owned site info popup presses the native button once` |
| AC-44 | WHEN a popup window owns the site-info popup and Escape is pressed with no blur, THE native button SHALL receive one press sequence, sent by the window's close. | auto: `escape on a window-owned site info popup presses the native button once` |
| AC-45 | WHEN no popup window owns the popup, Escape SHALL press the native button once. | auto: `escape on a popup no window owns presses the native button once` |
| AC-46 | Rewritten by the amendment of 2026-12-16: see AC-48 and the live check there. The one-press fix of this amendment is necessary and not sufficient. | see AC-48 |

AC-1 to AC-42 keep their ids, texts and checks.

### Out of scope

- Waiting in the scenario for `button-popup-appear-done` before Escape: it would hide the defect, since a
  user can press Escape at the same moment.
- Why the popup opens slowly in the full run of the Windows lab (the lab commits `a9f7ada7` and `54a2b6d6`).
- The two other failures of run 49624677112, `library opens a panel with the panel bar hidden` (already red in
  run 49395297866) and `the reserved height follows a window resize` (in no earlier run): not this spec.
- Hiding or shortening Vivaldi's opening animation.

### Open questions

- [x] **Q-27.** How does `NativePopupEscape` reach the window that owns the popup? **Recommendation:** an
  injected function `owned(popup): { close(): void } | null`, given by `AddressActions` to each
  `NativePopupEscape` from the set that builds the windows (`AddressActionSet`); it is the smallest link and
  needs no new type. Alternatives: pass the registry `PopupWindows` with a `current()` accessor (it holds
  only the claimed window, and `NativePopupEscape` would know the window classes); or test only the
  attribute `data-vivarcdi-popup` and skip the press (rejected: with no blur nobody closes the popup, and
  Escape would do nothing).
  Answer (Tore, 2026-12-15): an injected function `owned(popup)` given by `AddressActions`.
- [x] **Q-28.** When is ownership read? **Recommendation:** at the keydown, kept for the deferred task
  (FR-19). Reading it at press time fails on the measured order: the window closes at +15 ms and the task of
  `NativePopupEscape` runs at +16 ms, when the window is no longer open and the mark is gone.
  Answer (Tore, 2026-12-15): ownership is read at the keydown and kept for the deferred task.

## Amendment of 2026-12-16: a closing asked during the opening animation waits for its end

### Measured

Windows lab, Vivaldi 8.3.4191.57, windows-latest, with the one-press fix of the amendment above (`main`,
0.109.13):

- Run 49650509428 (full, fix at 3c8398be): AC-46 fails although a single press now occurs. The press comes
  from `SiteSettingsPopupWindow.close` (via `PopupPageFocus`), the window blur reaches the page webview at
  +5 ms, and the popup stays: no exit class, no removal. So the double press was not the whole cause.
- Run 49664854574 (isolated, probe on `fix/108-appear-measure`, 60271c7b, placements in the order bottom, top,
  compact, right, left, repeat 5): a trusted click on the native button and a trusted Escape close the popup
  in 20 of 20 cells, 5 of 5 each, during the opening animation and after it. The class `button-popup-appear-done`
  comes 271 to 301 ms after the popup is added; opacity is at 0.99 or more from the first frame.
- Run 49669050148 (isolated, commit c460a2a5, repeat 5): the site-info popup is opened by the payload's
  button, then the focus is given to the page webview with no key. During the opening animation the popup stays
  in 25 of 25 cells (5 placements, 5 repeats): window blur at +3 ms, one untrusted press sequence at +5 to
  +10 ms with the frames `nativeClick < #press < SiteSettingsPopupWindow.dismiss < PopupWindow.#guard <
  SiteSettingsPopupWindow.close`, no exit class, no removal, `button-popup-appear-done` at +290 to +304 ms.
  After `button-popup-appear-done` the same focus change closes the popup in 25 of 25 cells, the press
  sequence followed by the removal 2 ms later.
- The cells that open the popup with a click on the native button were not measured: in all of them the click
  was refused because the payload's address field covers the button. This is a flaw of the probe, not a
  result.

Not separated by these runs: whether Vivaldi ignores a synthetic press while the popup appears, or closes the
popup itself on the blur and the press of the payload cancels it (the trace records only synthetic events).
Whether a trusted press that arrives later than +5 ms closes the same popup: the trusted probes of run
49664854574 arrive through several debugger calls, so "synthetic" and "early" are not told apart. Whether
`webview.focus()` from the window equals the page taking the focus by itself.

### What changes

| | Today | After |
|---|---|---|
| The payload closes a native popup (page focus, outside click, Escape) while it is still appearing | one press; the popup stays open | the press is held and sent once, when the appearing ends (FR-21) |
| The popup leaves or disappears before the appearing ends | no press | unchanged: no press (FR-22) |
| The appearing does not end within the limit | not applicable | the press is sent at the limit (FR-22) |
| A closing asked after the appearing, or on a popup that is not appearing | one press | unchanged |

### Requirements

- **FR-21.** WHEN the payload asks to close a native popup of this spec through the window that owns it
  (`PopupWindow.close()`: the page-focus closer, the outside click, the closer of `NativePopupEscape`, the
  close button) while the popup is appearing, that is, it has no `button-popup-appear-done` and none of the
  exit classes, THE window SHALL hold the closing and press the native button once, when the popup gets
  `button-popup-appear-done`. A second closing asked while one is held SHALL NOT add a second press.
- **FR-22.** A held closing SHALL NOT press (a) when the popup has left the DOM or has the exit classes
  (Vivaldi closed it itself, FR-17), (b) when the window is closed in the meantime by another path, and
  SHALL press anyway once the limit of Q-29 (750 ms) has passed since the popup was found, even if
  `button-popup-appear-done` is not set. The press goes through the same `dismiss` as today.
- A closing asked on a popup that is not appearing, and the opening of a popup, are not changed.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-47 | WHEN a closing is asked while the popup has the appear classes and no `button-popup-appear-done`, THE native button SHALL receive no press until the popup gets `button-popup-appear-done`, and then one press sequence. Two closings asked in that interval SHALL give one sequence. | auto: `a closing asked while the popup appears presses the native button once at the end of the appearing` |
| AC-48 | WHEN the focus moves to a page webview, or Escape is pressed, while the site-info popup appears, THE popup SHALL be gone within a second of the end of the appearing, at the five bar placements. This replaces AC-46: it is the check of AC-34, in the full run of the Windows lab. | live: `a native popup closed by Escape or outside click is gone within a second` |
| AC-49 | WHEN the popup leaves the DOM or takes an exit class while the closing is held, THE native button SHALL receive no press; WHEN `button-popup-appear-done` never comes, THE native button SHALL receive one press at the limit of Q-29. | auto: `a held closing does not press a popup that has left` ; auto: `a held closing presses at the limit when the appearing does not end` |

AC-1 to AC-45 keep their ids, texts and checks.

### Out of scope

- Hiding or shortening Vivaldi's opening animation (as in the amendment above).
- The cells of the probe that open the popup with the native button (the covered button): a flaw of the probe.
- Whether Vivaldi ignores a synthetic press or cancels it (not separated); the held closing is correct in both
  cases.
- Bookmark popup: it has no popup window and no `PopupWindow.close()`; its Escape stays as FR-20 says.

### Open questions

- [x] **Q-29.** The safety limit. **Recommendation:** 500 ms after the window finds the native popup: the
  appearing lasts 271 to 304 ms in the measurements (a margin of about 200 ms). Alternatives: 1000 ms (the
  window of AC-34), 400 ms.
  Answer (Tore, 2026-12-16, by voice): 750 ms after the window finds the popup (Tore allowed 750 to 1000 ms
  for margin). It is 2.5 times the longest appearing measured (304 ms), and a press at the limit still falls
  inside the 1200 ms of the scenario. One constant, shared by every closer.
- [x] **Q-30.** Does the outside click wait too? **Recommendation:** yes, the same `close()` path
  (`PopupWindow.#onPress` calls `close()`); the "~120 ms" outside click ignored of `popupGone.ts` is probably the
  same behavior, not separated here.
  Answer (Tore, 2026-12-16, by voice): yes, the outside click waits too, through the same `close()` and the
  same limit.
- [x] **Q-31.** How does the window know that the popup is appearing? **Recommendation:** by the class
  `button-popup-appear-done` and the absence of the exit classes, as FR-17 reads the exit classes today; no
  reliance on other Vivaldi classes. Alternative: a fixed delay from the time the popup is found.
  Answer (Tore, 2026-12-16, by voice): read `button-popup-appear-done` and the absence of the exit classes,
  with no fixed delay.

## Amendment of 2026-12-16: a page focus before the native popup appears (issue #622)

### Measured

Run 49782642459 of `live-lab.yml` (Linux, 8.3.4191.57, branch `fix/622-info-icon-trace`, d3bf0207), scenario
`address edit popup info icon takes the press` (AC-25 of [082](../082-address-edit-popup/spec.md)), with the
trace of `escapeTrace.ts` started before the click:

- Full run, `[left]`: the press on the native site-info button at +16 ms comes from `SiteSettingsPopupWindow.reveal`
  (`node=absent`, no popup yet). The window blurs at +38 ms with `activeElement=webview`. At +39 ms a second press
  sequence comes from `SiteSettingsPopupWindow.dismiss < SiteSettingsPopupWindow.close`. The popup never
  appears (`popups=0`, `siteInfoPopup=missing`).
- The same scenario run on its own, 3 of 3: the popup is added at +30 to +52 ms and there is no blur.

Not measured: why the blur comes only in the full run (the page webview holds the focus there).

### The mechanism

`PopupPageFocus` calls the window's `close()` on a blur to a page webview that the window does not own. While the
native popup has not appeared, `PopupWindow` has nothing engaged, and `close()` presses the native button through
`dismiss`: the button toggles, so the second press closes the popup that the first one was opening.

### Requirements

- **FR-23.** WHILE a popup window is open and its native popup has not appeared, a focus that moves to a page
  webview SHALL NOT close the window and SHALL NOT press the native button. From the moment the popup appears,
  the rule of FR-16 applies as before.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-50 | WHEN a popup window is open, the native popup has not appeared and the window loses the focus to a page webview, THE window SHALL stay open and the native button SHALL receive no press sequence beyond the one that opened it. | auto: `a page focus before the native popup appears does not close the window` |

The live check of AC-25 covers the same case in the full run. AC-1 to AC-49 keep their ids, texts and checks.

### Out of scope

- Why the focus is on the page webview in the full run.
- The give-up timer of a native popup that never appears (`missingNotice`): unchanged.

### Open questions

- [x] **Q-32.** Where does the guard sit? **Recommendation:** in `PopupWindow`, in the callback given to
  `PopupPageFocus`: it returns when nothing is engaged (`#engaged === null`). `PopupPageFocus` stays shared and
  unchanged. Alternative: a `ready` argument of `PopupPageFocus` (touches `src/shared`, used by other popups).

## Amendment of 2026-12-26: a closing asked while the popup is leaving (issue #684)

### Measured

Run 51779778713 of `snapshot-watch.yml` (Linux, 8.4.4255.6, 0.114.1), scenario `a native popup closed by Escape
or outside click is gone within a second`, `[left]`, site-info popup, times from the Escape:

- +8 ms: the popup takes `button-popup-exit` and `button-popup-exit-active`. No press of ours came before: Vivaldi
  closed it.
- +10 ms: the window blurs with `activeElement=webview`.
- +16 ms: `SiteSettingsPopupWindow.dismiss`, called by `PopupClosing.now`, presses the native button, which no
  longer has `button-pressed`.
- +21 ms: the popup takes the exit classes again. It is still in the DOM at 1200 ms, with opacity 0.

In run 51939566116, where the scenario passes, the press comes before the exit classes (+15 ms against +26 ms) and
the popup is gone at +182 ms.

### The mechanism

`PopupClosing.close()` asks whether the popup is appearing, not whether it is leaving. FR-17 and AC-33 stop
`NativePopupEscape` and FR-22 stops a held closing, but a closing that is not held presses the button at once. The
button toggles, so the press reaches a popup that was already closing. FR-16 forbids it: nothing of ours reopens
the popup or keeps it.

### Requirements

- **FR-24.** WHEN a closing is asked through the window that owns the native popup, or the window is stopped, while
  the popup is leaving (FR-17) or is no longer in the DOM, THE window SHALL release what it added and SHALL NOT
  press the native button.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-51 | WHEN the native popup has an exit class and the window is closed or stopped, THE native button SHALL receive no press and THE window SHALL be closed, with no listener or timer left. | auto: `a closing asked on a popup that is leaving does not press the native button` |

AC-34 is the live check of the same case. AC-1 to AC-50 keep their ids, texts and checks.

### Out of scope

- Why Vivaldi sometimes closes the popup before the press of ours and sometimes after.

## Design options

- **A (superseded by Q-9 in its step 2), styles in two steps.** (1) Replace the `opacity: 0` collapse of `.SiteInfoButton`
  with one that hides only the native icon, for example `width: 0; overflow: visible; visibility: hidden`
  on the button inside the wrapper, with `visibility: visible` for `.button-popup`. This changes the 078
  contract: [design.md](../078-url-pill-actions/design.md) lines 58-73 and the test `address actions
  collapse the native icon without display none` (`tests/styles/AddressActions.test.ts:27-33`).
  (2) While `:has(.button-popup)`, set `overflow: visible` on `#tabs-container`, `div.inner` and `#main`
  (specificity above `column-scroll.scss:3`). The popup is positioned so that it extends over the page.
  Risk: `#tabs-container` stops being a scroll container while the popup is open, so its scroll offset can
  be lost (FR-5, AC-8).
- **B (fallback).** Re-parent `.button-popup` to `#browser` while open (MutationObserver, `KeptElement`
  pattern), positioned from the button rect. Risk: it fights Vivaldi's React tree and its outside-click and
  Escape handling.
- **C (rejected).** Hide the 078 buttons in a vertical bar: it leaves the native bookmark popup as it is.

A variant of A (not verified when first written): give the popup `position: fixed` with coordinates from the
button. Q-9 measured it: it escapes the clipping, `container-type: inline-size` (076) does not make a
containing block, and the coordinates need the script of Q-9. It is now the chosen mechanism.

## Open questions

- [x] **Q-1.** A only, or A with B as a fallback now? Recommendation: A only; write B in a follow-up spec
  if the live scenarios fail on the right side or in compact mode, because B is a script that fights
  Vivaldi's own handling. Answered (Tore, 2026-11-29): option A only, in its two steps (the collapse hides the icon and not the
  popup; the overflow of the sidebar ancestors is released only while a popup is open, through
  `:has(.button-popup)`, on both axes, with a specificity above the column-scroll rule). B stays a
  follow-up spec, written only if the lab shows A failing on the right side or in compact mode.
- [x] **Q-2.** Cover the sidebar on the right and compact mode in this spec, or in a follow-up?
  Recommendation: in this spec, as the manual criterion AC-9 and a lab check of each before the Approved
  design is closed; the rule is the same, only the measure changes. Splitting it would ship a fix that
  may be wrong on the right side. Answered (Tore, 2026-11-29): yes, the right sidebar and compact mode are in this spec (AC-9
  and a lab check of each), driven test-first with lab verification of the UX. The preference value of the
  right sidebar and the compact marker are not verified yet: the design makes measuring them the first lab
  task.
- [x] **Q-3.** Ship the site-info invisibility bug on main (FR-1 alone) as its own quick fix first?
  Recommendation: yes, a patch of one rule and its test, because the site-controls button of 078 opens a
  popup nobody sees today; the overflow release (FR-2) follows in this spec. Answered (Tore, 2026-11-29): yes, the
  collapse fix (FR-1, AC-1) is the first task, one rule and its test, releasable alone.
- [x] **Q-4.** If releasing the overflow of `#tabs-container` loses the scroll offset, is it acceptable
  to restore it with a small script (save `scrollTop` when a popup opens, restore when it closes)?
  Recommendation: yes, but only if the lab shows the loss; check it first with AC-8. Answered (Tore, 2026-11-29): yes, a
  small script may save and restore the scroll offset if, and only if, the lab shows the loss; it is a
  conditional task with its own test (AC-10). Moot after Q-9: there is no release, so no keeper.
- [x] **Q-5.** In compact mode the native bookmark button of the tab-bar field is 0x0 and no bookmark popup opens
  (measured, [design](design.md#measured-findings), finding 1): what does AC-6 do there? Recommendation: `n/a`
  in compact, in force for left and right. Answered (Tore, 2026-11-29): AC-6 is `n/a` in compact mode, because the
  button is 0x0 (field 30 px wide) and there is no popup to check; it stays in force for left and right.
- [x] **Q-6.** The site-info popup is 330 px wide inside a 360 px sidebar, so it never goes past the sidebar
  edge: what does AC-4 check? Recommendation: that it is visible and not clipped, not that it goes beyond the
  edge. Answered (Tore, 2026-11-29): user usability first, AC-4 checks that the popup is visible, lies inside
  the window and is not hidden or clipped; "reaches beyond the edge" stays only for the bookmark popup (AC-6),
  which is 356 px wide and does go past the column.
- [x] **Q-7.** The two compact-mode defects of T7 (the 30 px field clips our button group; the hover-expand
  clip stops the list scrolling): fixed in this spec or released as known issues? Recommendation: fixed here.
  Answered (Tore, 2026-11-29): fixed inside spec 080, "we do not release a broken element", usability first.
  F1: in a narrow bar only the site-controls button is shown, centred in the field; copy link is lost in
  narrow bars, a trade-off Tore accepts. S1: one `column-scroll.scss` rule for `.tabs-hover-expand` with
  `:not(:has(popup))`. AC-7 and AC-8 now run in compact, AC-4 holds there by a real click, and the silent
  skip of the AC-8 scenario goes.
- [x] **Q-8.** Superseded draft (compensate the scrollbar with a gutter component): rejected, see the Amendment Q-9;
  it was never part of the approved text.
- [x] **Q-9.** Opening a popup must not change the state of the scroll container: is the release of step 2
  replaced by a fixed popup moved by a script? Recommendation: yes, as measured above. Amendment of
  2026-11-29 (Q-9), approved by Tore the same day, with Q-10 to Q-14 as recommended. It removes step 2 (the overflow release, `$popup-clippers`), FR-5 and AC-10 of the earlier text
  (keeper) and the `:not(:has(popup))` of FR-8, supersedes Q-8, and amends NFR-1.
- [x] **Q-10.** Should the popup follow its button when the list scrolls, or stay still where it opened?
  Recommendation: follow (FR-9, AC-15, AC-24): a popup that stays while its button moves away looks detached,
  and the realignment costs one rect read per frame; staying still is one line less in the component.
- [x] **Q-11.** Where does the component sit, in `src/modules/addressactions/FloatingPopup.ts` or
  `src/core/dom/`? Recommendation: in the module. It holds no Vivaldi name (selectors arrive by options), but
  its only user is `AddressActions`, and `tests/structure/ModuleBoundaries.test.ts` ("every core file is used
  by core or by two modules") fails for a core file with one module user. Move it to `core/dom` when a second
  module needs it.
- [x] **Q-12.** Private windows: the module runs there (`privateWindows = 'allowed'`) and the component stores
  nothing. Recommendation: it runs there too (FR-11 means "do nothing" only when popup, wrapper or column is
  missing); the lab does not exercise a private window.
- [x] **Q-13.** A click on the web page does not close the bookmark popup: measured 3 of 3 on 8.3.4191.57 and
  8.4.4254.33 (probe `probe: 574 outside click gestures`, runs 49246407210 stable and 49245970304 snapshot);
  the site-info popup closes even though the click never reaches window.html, so that closing is Vivaldi's,
  not VivArcDi's. Not promised, no follow-up until someone asks for it (amendment of 2026-12-14).
- [x] **Q-14.** When the list scrolls the button out of the column, the popup follows it and the clamp keeps it
  in the window (FR-10) rather than hiding it. Recommendation: clamp, never hide or close: Vivaldi does not
  close it on scroll either.

## References

- Issue [#333](https://github.com/valsar6/VivArcDi/issues/333); issue
  [#334](https://github.com/valsar6/VivArcDi/issues/334) (out of scope); issue
  [#468](https://github.com/valsar6/VivArcDi/issues/468) (amendment of 2026-12-11), related
  [#453](https://github.com/valsar6/VivArcDi/issues/453)
- [081 PopupWindow](../081-popup-window/spec.md) AC-18 and Q-14, [103 Horizontal tab bars](../103-horizontal-tab-bars/spec.md),
  [105 Fixed sidebar ends](../105-fixed-sidebar-ends/spec.md)
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md),
  [078 Address field actions](../078-url-pill-actions/spec.md)
- [design.md](design.md#floatingpopup-q-9) for the component of Q-9
- `src/styles/address-actions.scss`, `src/styles/column-scroll.scss`, `src/styles/compact-breaking-wave.scss`,
  `tests/styles/AddressActions.test.ts`
