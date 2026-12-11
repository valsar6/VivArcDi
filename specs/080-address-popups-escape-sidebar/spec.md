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
| AC-9 | THE popups SHALL float above the page with the sidebar on the left, on the right and in the compact Breaking wave; in compact mode only the site-info popup is checked. In compact, hovering the bar and clicking the site-controls button SHALL open the popup, and the tab list SHALL scroll. WITH a popup open, a click on the web page SHALL close it as Vivaldi does today; this is not promised (see Q-9, unverified) and the checklist records what Tore sees. Amended by [096](../096-site-controls-panel/spec.md) FR-1: in compact the site-controls button opens the 096 panel; the site-info popup is checked through the info icon of 082. | manual |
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
| AC-29 | WHEN Tore sets the bar at the top and at the bottom on his own machine, THE three buttons SHALL be visible in the address field and each SHALL do its action on a click. | manual |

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
- [x] **Q-13.** A click on the web page may not close the popup (CDP showed it staying open; unknown if real).
  Recommendation: do not fix it here; the manual check AC-9 records what Tore sees, and if the native popup
  closed on that click before this spec, a follow-up task is opened.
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
