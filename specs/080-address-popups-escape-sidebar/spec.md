# 080 Address field popups float above the sidebar

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-11-29 (all four recommendations, with the notes of Q-1 to Q-4). Amended 2026-11-29: Q-7 (two compact-mode defects fixed here) |
| Implemented | |
| Extends | [078](../078-url-pill-actions/spec.md) (site-controls button and its collapse rule). Touches [074](../074-toolbar-waves/spec.md) (address field in the tab bar) and [076](../076-compact-breaking-wave/spec.md) (`container-type` on the tab bar). |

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

## Expected behavior

While the address field is in a vertical tab bar, the site-info popup and the bookmark popup open under
their button, above the web page, wider than the sidebar if they need it. The sidebar, its tab strip and
the toolbar do not change position or size, and the tab list does not scroll because of the popup. The
popups close as they do today (outside click, Escape). With no popup open nothing changes: the tab list
keeps its scrolling. In a horizontal bar and in the main toolbar nothing changes.

## Requirements

### Functional

- **FR-1.** THE collapse of the native `SiteInfoButton` (`src/styles/address-actions.scss:55-63`) SHALL
  hide only the native icon and SHALL NOT hide the popup that is its child. It SHALL still keep the
  button clickable by the forwarded events (078 FR-3), so `display: none` stays forbidden.
- **FR-2.** WHILE a `.button-popup` is open inside the tab bar address field, THE sidebar ancestors that
  clip it (`#tabs-container`, `div.inner`, `#main`) SHALL NOT clip it, so that it is shown whole and, where
  it is wider than the column (the bookmark popup), extends over the page. The rule SHALL be keyed on `:has(.button-popup)`, so it applies only while a popup exists.
- **FR-3.** WHILE a popup is open, THE position and size of the sidebar, of `.tab-strip` and of
  `.toolbar-tabbar-before` SHALL equal those before it opened.
- **FR-4.** WHILE no popup is open, THE tab list SHALL scroll as before (`#tabs-container` keeps its
  `overflow` of `column-scroll.scss` and of Vivaldi).
- **FR-5.** WHEN a popup closes, THE scroll position of the tab list SHALL be the one it had before the
  popup opened (see Q-4).
- **FR-6.** THE styles SHALL NOT touch the popups of a horizontal tab bar, of the main toolbar, of
  extensions or of downloads.
- **FR-7.** WHILE the tab bar is narrow (`$narrow-tab-bar`, left, right or compact), THE address field
  SHALL show only the site-controls button, centred in the field box, and SHALL NOT show the copy-link
  button. The rules are scoped by the `$narrow-tab-bar` token in `src/styles/address-actions.scss`. Copy
  link is lost in narrow bars: a trade-off decided by Tore (Q-7).
- **FR-8.** WHILE the bar has `tabs-hover-expand`, THE tab list SHALL scroll, through one rule in
  `src/styles/column-scroll.scss` that beats Vivaldi's `overflow: clip` and carries `:not(:has(popup))`, so
  that FR-2 (the release while a popup is open) stays effective.

### Non-functional

- **NFR-1.** The fix SHALL be styles only where it can; any script (re-parenting, Q-1) is a separate
  decision of Tore.
- **NFR-2.** Every rule SHALL start from `#{$root}`, use tokens and no literal colors, and live in
  `src/styles/address-actions.scss` or a file listed in `src/config.json`.
- **NFR-3.** The code SHALL be written test-first: each `auto:` test is written and seen to fail before
  the code that makes it pass; each `live:` scenario is written before the feature it proves.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE collapse of the native site-info button SHALL hide the icon and SHALL NOT hide its popup child, and SHALL NOT use `display: none`. | auto: `address actions collapse the native icon and keep its popup visible` |
| AC-2 | WHILE a `.button-popup` is open, THE sidebar ancestors that clip it SHALL release their overflow, through a `:has(.button-popup)` rule. | auto: `popup open releases the sidebar overflow only with has button-popup` |
| AC-3 | WHILE no popup is open, THE `#tabs-container` scroll rule SHALL be unchanged. | auto: `no popup keeps the tab list scroll rule` |
| AC-4 | WHEN the site-controls button is clicked (a real click on our button, also in compact), THE site-info popup SHALL be visible, lie inside the window and not be hidden or clipped (its centre is hit-testable as the popup, no ancestor has opacity 0 or display none, `visibility` is read on the popup itself). | live: `site info popup floats above the page` |
| AC-5 | WHILE the site-info popup is open, THE rects of the sidebar and of `.tab-strip` SHALL equal those before. | live: `site info popup keeps the sidebar still` |
| AC-6 | WHEN the bookmark button is clicked with the sidebar on the left or on the right, THE popup SHALL be visible beyond the sidebar and the rects of the sidebar and of `.tab-strip` SHALL equal those before. | live: `bookmark popup floats above the page` (n/a in compact mode, see Q-5) |
| AC-7 | WHILE no popup is open, THE tab list SHALL scroll with a long list of tabs, on the left, on the right and in compact. | live: `tab list still scrolls with no popup` |
| AC-8 | WHEN a popup closes, THE scroll position of the tab list SHALL be as before it opened, on the left, on the right and in compact. | live: `tab list keeps its scroll after a popup closes` |
| AC-9 | THE popups SHALL float above the page with the sidebar on the left, on the right and in the compact Breaking wave; in compact mode only the site-info popup is checked. In compact, hovering the bar and clicking the site-controls button SHALL open the popup, and the tab list SHALL scroll. | manual |
| AC-10 | `n/a`: AC-8 is green on the lab after T5, so no keeper is built. IF the lab shows that AC-8 fails, THEN WHEN a popup closes, THE tab list scroll keeper SHALL restore the scroll offset saved before the popup opened. | auto: `popup scroll keeper restores the tab list scroll after the popup closes` |
| AC-11 | WHILE the tab bar is narrow, THE address field SHALL show only the site-controls button, inside the field box and reachable by a real click, and SHALL NOT show the copy-link button. | auto: `narrow address field shows only the site controls button inside the field`; auto: `address actions narrow rules start from the narrow tab bar`; live: `site controls button is reachable in the narrow bar` (in compact: `elementFromPoint` at its centre is the button, its rect lies inside the field rect, the copy-link button has no box) |
| AC-12 | WHILE the bar has `tabs-hover-expand`, THE tab list SHALL scroll, and WHILE a popup is open THE overflow release SHALL still apply. | auto: `column scroll beats the hover expand clip with no popup open`; auto: `column scroll hover rule yields to the popup release`; live: `tab list scrolls in the compact bar` (runs `tab list still scrolls with no popup` and `tab list keeps its scroll after a popup closes` in compact too) |

## Out of scope

- The extension popup anchored at the far native button instead of the sidebar, issue
  [#334](https://github.com/valsar6/VivArcDi/issues/334). It has a different cause. Spec 078 part C needs
  its own update for it.
- Building popups of VivArcDi's own, or changing the content of the native ones.
- Popups of a horizontal tab bar or of the main toolbar (already fine).
- A copy-link button in narrow bars: dropped by Q-7, not planned.
- Hiding the 078 buttons in a vertical bar (option C below): it does not fix the native bookmark popup.

## Design options

- **A (recommended), styles in two steps.** (1) Replace the `opacity: 0` collapse of `.SiteInfoButton`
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

A variant of A (not verified): give the popup `position: fixed` with coordinates from the button. It
escapes overflow clipping, but `container-type: inline-size` (076) may make the tab bar its containing
block, and the coordinates need a script.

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
  conditional task with its own test (AC-10).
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

## References

- Issue [#333](https://github.com/valsar6/VivArcDi/issues/333); issue
  [#334](https://github.com/valsar6/VivArcDi/issues/334) (out of scope)
- [074 Toolbar waves](../074-toolbar-waves/spec.md), [076 Compact Breaking wave](../076-compact-breaking-wave/spec.md),
  [078 Address field actions](../078-url-pill-actions/spec.md)
- `src/styles/address-actions.scss`, `src/styles/column-scroll.scss`, `src/styles/compact-breaking-wave.scss`,
  `tests/styles/AddressActions.test.ts`
