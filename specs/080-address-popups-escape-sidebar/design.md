# 080 Address field popups float above the sidebar: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-11-29 |
| Spec | [spec.md](spec.md) |
| Amendment | 2026-12-11, issue [#468](https://github.com/valsar6/VivArcDi/issues/468): the narrow rules apply to a left or right bar only; see [the amendment](#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468). |
| Amendment | 2026-12-11, issue [#502](https://github.com/valsar6/VivArcDi/issues/502): popups on Vivaldi 8.4 (FR-15 to FR-18, AC-30 to AC-35); see [the amendment](#amendment-of-2026-12-11-popups-on-vivaldi-84-issue-502). Approved by Tore, 2026-12-11. |
| Base | Based on origin/docs/080-8-4-anchor-positioning 56d9c1d7 until PR #551 merges; rebase on main after the merge. |
| Amended by | [096 design](../096-site-controls-panel/design.md) (2026-12-08): where the live scenarios below click the site-controls button to open the site info, `openSiteInfo` (now in `tests/live/scenarios/siteInfo.ts`) clicks the address field and then the info icon of 082; the final click of AC-11 opens the 096 panel. |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Option A, step 1 only (Q-1),
plus the component of Q-9 (amendment of 2026-11-29, approved by Tore): the earlier step 2 (release of
the overflow) and step 3 (`PopupScrollKeeper`) are removed. Option B (re-parenting) is not designed here.

## Approach

```text
step 1  .SiteInfoButton  visibility: hidden        (icon gone, still clickable by NativeClick)
          .button-popup  visibility: visible       (popup child shown again)         FR-1, AC-1
step 2  REMOVED by Q-9 (the overflow release, $popup-clippers)
step 3  REMOVED by Q-9 (PopupScrollKeeper, AC-10; it was never built)
step 4  narrow bar: only the site-controls button, centred in the field                  FR-7, AC-11
step 5  hover-expand clip: column-scroll beats Vivaldi's overflow: clip (no :not)        FR-8, AC-12
step 6  FloatingPopup: while an address popup is open it is position: fixed,
        with top, left, width from its native rect, aligned with its wrapper            FR-2, FR-9..12
```

The styles are in `src/styles/address-actions.scss` and `src/styles/column-scroll.scss` (both already in
`src/config.json` `styles`). The script is one class of `src/modules/addressactions/`, started and stopped
by `AddressActions`. No new module, no new config entry.

## Step 1: the collapse hides the icon, not the popup (FR-1)

Today (`src/styles/address-actions.scss:55-63`):

```scss
#{$root} #{$address-site-info} {
  flex: none; width: 0; min-width: 0; overflow: hidden; margin: 0; padding: 0; opacity: 0;
}
```

`overflow: hidden` clips the popup (a child of the wrapper) and `opacity: 0` makes the whole subtree
transparent, so the popup is invisible. After:

```scss
#{$root} #{$address-site-info} {
  flex: none;
  width: 0;
  min-width: 0;
  overflow: visible;
  margin: 0;
  padding: 0;
  visibility: hidden;
}

#{$root} #{$address-site-info} .button-popup {
  visibility: visible;
}
```

`visibility` is inherited and a child can set it back to `visible`, so the popup is shown and the icon is
not. `display: none` stays forbidden (078 FR-3): a synthetic `pointerdown` ... `click` sequence
(`src/modules/addressactions/NativeClick.ts`) still reaches the native button, because events do not
check `visibility`. Rule 2 uses the same token, so it is scoped to the tab bar field (FR-6).

The popup is absolutely positioned inside a zero-width wrapper. If the lab shows it shrinking to a
narrow box (it measured 330 x 347 at x=51 without the rule), T1 adds `width: max-content` or the measured
`min-width` to rule 2 and says so in the commit. This is the only unverified part of step 1; the scenario
`site info popup floats above the page` (T3) is its proof.

### The 078 contract that changes

- [078 design.md](../078-url-pill-actions/design.md), the paragraph "The native `SiteInfoButton` is kept and
  collapsed (Q-5)", lines 58-73: it said the icon is hidden with `width: 0`, `overflow: hidden` and
  `opacity: 0`. This commit already adds the sentence "Amended by 080" to that paragraph; nothing else of
  078 changes (078 AC-6 still holds: the popup opens, and now it is visible).
- `tests/styles/AddressActions.test.ts:27-33`, the test `address actions collapse the native icon without
  display none`, asserts `overflow: hidden` and `opacity: 0`: both are now wrong. T1 renames it to the AC-1
  text and rewrites it (see [Tests](#tests)). It is the only test of that name; no spec lists it as a check,
  so the rename touches no other document.

## Step 2 removed (Q-9)

Removed, with what hung on it:

| Removed | Where |
|---|---|
| The rule `#{$root} :is(#{$popup-clippers}):has(#{$address-popup}) { overflow: visible; }` | `src/styles/address-actions.scss:69-71` |
| The token `$popup-clippers` | `src/styles/_tokens.scss:348` |
| The test `popup open releases the sidebar overflow only with has button-popup` (AC-2) | `tests/styles/AddressActions.test.ts` |
| The test `column scroll hover rule yields to the popup release` (AC-12), replaced by `column scroll hover rule does not mention the popup` | `tests/styles/ColumnScroll.test.ts` |
| The `:not(:has(#{$address-popup}))` of the hover rule (S1, step 5) | `src/styles/column-scroll.scss:40` |
| FR-5 and AC-10 of the earlier text, `PopupScrollKeeper` (never built) and the conditional T6 | spec, design, tasks |

Why the release was wrong: removing the scroll container resets `scrollTop` to 0 and makes the 6 px
scrollbar vanish (column 354 to 360). A single axis cannot be released: `visible` computes to `auto` when
the other axis is not `visible`. Q-8, a gutter that padded the column to hide the width jump, compensated
that symptom and left the reset; it is rejected (spec, Amendment Q-9).

`$address-popup` stays: the floating rule and the selector key use the same value.

### Is the `:not(:has(popup))` of S1 still needed? No

Vivaldi's own hover-expand rule carries `:not(:has(:is(.button-popup, .menu, .OmniDropdown,
.UrlBar-AddressField:focus-within, .UrlBar-SearchField:focus-within)))`, so with a popup open it does not
match `#tabs-container`, and the base rule of `column-scroll.scss` (`overflow: hidden auto`) applies. Our S1
rule without the `:not` (with the extra specificity below) gives the same `overflow: hidden auto` in that case, so it has nothing to yield to.
Compact (S1, AC-12): the lab measured `scrollTop`, the scrollbar and the rects identical with the popup open
in compact (spec, Amendment Q-9), so FR-8 holds with the simpler rule. T19 removes the `:not`.

## FloatingPopup (Q-9)

**Name and place.** `src/modules/addressactions/FloatingPopup.ts`. It holds no Vivaldi name (the popup
selector and the column arrive by options), so it could be `core/dom`, but `tests/structure/ModuleBoundaries.test.ts`
fails "every core file is used by core or by two modules" for a core file with one module user, and only
`AddressActions` uses it. It moves to `core/dom` when a second module needs it (spec Q-11).

```ts
export const FLOATING_ATTRIBUTE = 'data-vivarcdi-floating';

export interface FloatingPopupOptions {
  document: Document;
  root: Element;                        // #browser: the subtree where a popup appears
  popup: string;                        // selector key addressPopup
  container: () => HTMLElement | null;  // selectors.get('tabsContainer')
  watch?: SubtreeWatcher;               // default watchSubtree(), replaceable in tests
  watchAttributes?: SubtreeWatcher;     // default watchSubtree(['class', 'style']) on the popup
  observeResize?: (target: Element, run: () => void) => () => void;
  timing?: FrameTiming;                 // FrameTask, replaceable in tests
}

export class FloatingPopup {
  constructor(options: FloatingPopupOptions);
  public start(): void;
  public stop(): void;
}
```

The CSS rule (in `src/styles/address-actions.scss`, new token `$floating-popup: '[data-vivarcdi-floating]'`
in `_tokens.scss`) holds the look; the script supplies only numbers as custom properties on the popup:

```scss
#{$root} #{$address-popup}#{$floating-popup} {
  position: fixed;
  top: var(--vivarcdi-popup-top);
  left: var(--vivarcdi-popup-left);
  right: auto;
  bottom: auto;
  width: var(--vivarcdi-popup-width);
  margin-left: 0;
}
```

`margin-left: 0` is required (without it the `-center` popup shifts by half its width: 760 instead of 925
measured). `right: auto` and `bottom: auto` are defensive for the bookmark `-left` popup (`right: 0`); T18
drops them if the lab shows no need. The measured attribute rule and the inline `setProperty` both survive a
React re-render, which rewrites only `--popupMax*`; the rule is chosen so the look stays in SCSS and in the
style tests. If the lab shows a Vivaldi rule that beats it, T18 moves to `setProperty(..., 'important')` and
says so.

### What it does

1. `start()` installs `watch(root, sync)`: a MutationObserver on `root` (`childList`, `subtree`), whose
   callback runs as a microtask, before the next paint. Nothing else is listened to while no popup is open
   (FR-12, AC-21).
2. `sync()` looks for `root.querySelector(popup)`.
   - Absent, or a different node from the one it follows: `release()`.
   - New, with a wrapper (`popup.parentElement`) and a container: `engage(popup)`.
   - The same node: nothing (the frame task and the attribute watcher handle it).
3. `engage(popup)`, synchronously (no frame is painted with the native position):
   1. if `container.scrollLeft !== 0` set it to 0 (the bookmark popup beyond the column makes it scroll,
      measured `scrollLeft` 86);
   2. `measure()`: read `popup.getBoundingClientRect()` and `wrapper.getBoundingClientRect()` with the popup
      still in Vivaldi's own position and margin; `offset = { dx: pr.left - wr.left, dy: pr.top - wr.top }`,
      `width = pr.width`, `signature = popup.className + '|' + popup.style.getPropertyValue('--popupWidth')`;
   3. write the three properties and set `FLOATING_ATTRIBUTE` (the CSS rule takes effect);
   4. attach `scroll` on the container (passive), `resize` on the window, `observeResize` on popup, wrapper
      and container, and `watchAttributes(popup, ...)`; all of them call `frame.request()`.
4. `align()` (the `FrameTask` callback, one run per frame at most): if `scrollLeft !== 0` set it to 0; compare
   the signature, and if it changed `remeasure()`; read the wrapper rect and the popup height; `left = wr.left
   + dx`, `top = wr.top + dy`; clamp (below); write a property only when its value changed, so the style
   attribute watcher does not loop.
5. `remeasure()`: remove `FLOATING_ATTRIBUTE` (Vivaldi's class, margin and `--popupWidth` apply again), run
   `measure()`, set the attribute. All in one task: no frame is painted in between. It runs only when the
   signature changed, not for `--popupMax*` rewrites (AC-16).
6. `release()`: remove the attribute and the three properties from the popup if it is still connected,
   remove every listener, disconnect the observers, cancel the frame, forget the popup. `stop()` does
   `release()` and removes the root watcher (AC-19).

### The clamp (FR-10)

`width = min(width, vw)`; `left = min(max(left, 0), vw - width)`; `top = min(max(top, 0), vh - height)`,
where `vw`, `vh` are `document.documentElement.clientWidth` and `clientHeight` and `height` is the popup's
current height (its max-height measured 646 to 728 px). If the popup is taller than the window, `top` is 0.
A popup that follows its button out of the column stays in the window (Q-14).

### Edge cases and risks

| # | Case | Behavior | Test |
|---|---|---|---|
| 1 | Offset taken from a popup the script already moved | `measure()` runs only at engage and in `remeasure()`, after the attribute is removed; never in `align()` | `floating popup measures the offset once with the column at scrollLeft zero` |
| 2 | Vivaldi changes the position class or `--popupWidth` while open | the attribute watcher compares the signature; a change goes to `remeasure()`; `--popupMax*` rewrites do not | `floating popup measures again only when the position class or the width change` |
| 3 | Anchor depends on the button (site wrapper 0 wide, bookmark 20 wide) | the offset is taken from the popup's own parent, not a constant | `floating popup keeps the offset of the site button and of the bookmark button` |
| 4 | `fixed` has no clamp (popup max-height 646 to 728, right edge) | the clamp above | `floating popup stays inside the viewport` |
| 5 | Vivaldi removes the popup while open (hash change of the active tab) | the root watcher sees it, `release()`; `stop()` does the same | `floating popup leaves nothing behind when the popup goes or the module stops` |
| 6 | Polling | none: scroll, resize, ResizeObserver and mutations, coalesced by `FrameTask`; no timer | `floating popup asks for no frame while nothing changes` |
| 7 | A click on the web view does not close the bookmark popup (the site-info one closes without VivArcDi seeing the press) | not handled and not promised; measured 3 of 3 on 8.3 and 8.4 (AC-9, Q-13, amendment of 2026-12-14) | none |
| 8 | No popup, no wrapper, no container; private window | nothing happens; the module runs in private windows and the component stores nothing (Q-12) | `floating popup does nothing without a popup a wrapper or a column` |
| 9 | `scrollLeft` of the column jumps after engage (native focus or `scrollIntoView` after our microtask; order unverified) | `align()` resets it and the offset is unaffected because it is taken from the wrapper | `floating popup measures the offset once with the column at scrollLeft zero` (second case) |
| 10 | The bar expands or compresses in compact (width 42 to 361) | the ResizeObserver on the column and the wrapper requests a frame | `floating popup follows its wrapper when the column scrolls` (resize case) |
| 11 | RTL | out of scope (spec) | none |

### Wiring

- `AddressActions.start`: after `bar.start()`, `this.#floating = new FloatingPopup({ document, root, popup:
  selectors.get('addressPopup'), container: () => document.querySelector(selectors.get('tabsContainer')) })`;
  `start()` it. `stop()`: `this.#floating?.stop()` and set it to `null`, with the others. It is created in the
  same `start` path as the bar, so it does not run when `chrome.tabs` is missing or all the options are off:
  they leave the module off, as today.
- Selector key `addressPopup`, value `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField
  .button-popup`, in `src/selectors/8.1.json`; in `tests/live/selector-states.json` as
  `{ "notChecked": "a popup exists only while open" }`, the convention the file has for selectors that match
  nothing in the default state.
- Logging: none in the normal path. A missing wrapper or container is silent (FR-11).

## Step 4: the narrow bar shows only the site-controls button (FR-7, AC-11; Q-7, Q-15)

Cascade evidence (Vivaldi 8.3.4191.47, common.css): `.tabs-left #tabs-tabbar-container.narrow
.toolbar-tabbar-before .UrlBar-AddressField { min-width: 30px; flex: 0 0 30px }` with `overflow: hidden`.
The `narrow` class follows the width preference, so it is also present in a left or right narrow bar, not
only in the compact wave. Measured: rest bar x 41..83, field x 47..77 (30 px), our group x 57..103 (46 px,
site-controls plus copy-link), `elementFromPoint` at the button hits `DIV.sdwrapper`; a synthetic hover
widens the bar to 73 px but the field stays 30 px.

Fix F1, in `src/styles/address-actions.scss`, all rules scoped by `$narrow-tab-bar` (token already in
`_tokens.scss:104`) and starting from `#{$root}`:

- the copy-link button (`$address-copy` or the token the file already uses for it; T10 reads the file)
  gets `display: none`; this is our own element, so the 078 ban on `display: none` (native button) does not
  apply, and AC-1 still forbids it on the native one;
- the group (`GROUP`) becomes `position: absolute; inset: 0; margin: auto` or the equivalent with
  `display: flex; justify-content: center; align-items: center`, inside a field that is made
  `position: relative`, so the site-controls button sits in the 30 px box, centred and clickable.

Copy link is lost in narrow bars: trade-off decided by Tore (Q-7). The rules are inside the same compile
as the rest of the file, so `address actions rules all start from the root` still holds.

Q-15 (issue #343) adds the second button to the same fix: 078 part C draws the extension shortcut after
Q-7, so with a usable extension the narrow group held extension 22 px + gap 2 px + site controls 22 px =
46 px and overflowed the 30 px field again. Measured on 0.78.3 (`main` 3613451, Vivaldi 8.3.4191.47,
fixture extension): compact bar 42 px, field x 47..77, extension x 39..61, site controls x 63..85. The
extension shortcut (`$address-extension`, a new token) gets `display: none` under `$narrow-tab-bar`, as
the copy link does, leaving the site-controls button at x 51..73 inside the field. The 243 px and 330 px
bars of 078 AC-24 do not carry the `narrow` class (measured: `left horizontal-pinned-tabs`), so they keep
all three buttons.

The amendment of 2026-12-11 (issue #468) scopes these rules to a narrow bar on the left or on the right;
see [the amendment](#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468).

AC-4 now holds in compact by a real click on our button. The helper `openSiteInfo` loses the fallback that
sent the pointer sequence to the native button when our button was not hit: it was a symptom of this
defect, not a feature.

## Step 5: the list scrolls under hover expand (FR-8, AC-12; Q-7)

Cascade evidence: with the `expand_on_hover` preference the bar has `.tabs-hover-expand` and Vivaldi's
`#browser #tabs-tabbar-container.left.tabs-hover-expand > #tabs-container:not(:has(:is(.button-popup,.menu,.OmniDropdown,.UrlBar-AddressField:focus-within,.UrlBar-SearchField:focus-within)))`
(3 ids, 4 classes) computes `overflow: clip` on `#tabs-container`. Our column-scroll rule
`#browser[data-vivarcdi-active] #tabs-container[data-vivarcdi-column-scroll]` (`column-scroll.scss:3`; 2
ids, 2 attributes) loses. Measured in compact: `scrollTop` stays 0, `scrollHeight` 1622 > `clientHeight` 736.
It also happens in a left or right bar with that preference.

Fix S1, one rule in `src/styles/column-scroll.scss`:

```scss
#{$root} #tabs-tabbar-container.tabs-hover-expand:is(.left, .right) > #tabs-container#{$column-scroll}#{$column-scroll} {
  overflow: hidden auto;
}
```

Specificity, a trap of the amendment: the old rule won with 3 ids and 7 classes or attributes, of which 3
came from the `:has(popup)` argument. Without it the rule has 3 ids and 4 attributes or classes (root
attribute, `.tabs-hover-expand`, `:is(.left, .right)`, the column-scroll attribute), which TIES with
Vivaldi's 3 ids and 4 classes (`.left`, `.tabs-hover-expand` and the 2 of `.UrlBar-AddressField:focus-within`,
the most specific argument of its `:not(:has(...))`), and a tie is decided by stylesheet order. So T19 writes
`#{$column-scroll}#{$column-scroll}` (the attribute twice, 3 ids and 5), not `!important`, which would also
override Vivaldi's own overflow in its other states (menu, OmniDropdown, focus). The AC-12 first test
computes the specificity and fails on a tie. With a popup open Vivaldi's own rule does not match and the
same `overflow: hidden auto` applies, so there is no release for the rule to yield to (Q-9).

## Step 3 removed (Q-9)

`PopupScrollKeeper`, its test and AC-10 are removed: it was never built (T6 was "not needed"), and with no release there is no scroll offset to restore. The scenario `tab list keeps its scroll after a popup closes` stays as a regression check that opening a popup never moves the scroll.

## Placements: left, right, compact (Q-2, AC-9)

The rule is the same on every placement; only the measure changes. Values measured on the lab by T2 (Vivaldi 8.3.4191.47, Mac, window 1440x825, `origin/main` 5a3b09a3, fix not
applied). No code comment holds them, because `no-line-comments` forbids them and the values belong to the
design.

| Placement | How the lab sets it | Value recorded |
|---|---|---|
| Left | `vivaldi.tabs.bar.position` = "left" (a string, not a number) | `#tabs-container` x 41..401 (360) |
| Right | the same preference | "right" (a string; T2 first recorded 2 and 1 by mistake); `#tabs-container.right`, `body` keeps `tabs-left`, `#main` stays class `left`; x 1080..1440 (360) |
| Compact | lab profile `Preferences.json`: `vivaldi.tabs.bar.expand_on_hover` true, `vivaldi.tabs.bar.width` 48, `vivaldi.toolbars.tabbar_before` ["Spacer","AddressField"], `tabbar_after` ["FlexibleSpacer","WorkspaceButton","FlexibleSpacer","NewTab"], position "left" | marker `body[data-vivarcdi-wave="breaking-wave"]` plus `.toolbar-tabbar-after`; the tab bar has class `narrow`; the `$compact` selector matches; rendered bar 42 px wide (x 41..83) |

| Placement | Sidebar x range | Site-info popup | Bookmark popup |
|---|---|---|---|
| Left | 41..401 (360); `.tab-strip` 47..395 | x 51..381, y -45..302 (330x347) | x 69..425, y 165..730 (356x565) |
| Right | 1080..1440 (360); `.tab-strip` 1086..1434 | x 925..1255, y -45..302 | x 1026..1382, y 165..730 |
| Compact | 41..83 (42); `.tab-strip` 47..77 | x 51..381, y -92..255 | none (see finding 1) |

After the amendment of 2026-11-29 the site-info popup is opened by a real click on our button in compact as
well (step 4), and AC-7 and AC-8 run in all three placements (steps 4 and 5).

The popups are the same through our button and through the native one. The sidebar rect after a popup
opens is identical to the rect before, in all three (41,54,360x736 for left). Popup computed style:
`visibility` visible, `opacity` 1; the popup does not inherit the opacity, only clipping hides it on main.

Address field and buttons:

| Placement | Address field | Native SiteInfoButton wrapper | Native BookmarkButton |
|---|---|---|---|
| Left | x47 y134, 348x30 | x51, 0x22 (collapsed) | x322, 22x22 |
| Right | x1086 y134, 348x30 | x1090, 0x22 | x1361, 22x22 |
| Compact | x47 y87, 30x30 | x51, 0x22 | 0x0 (hidden) |

Both popups open toward the page in the right layout. The check "beyond the edge" is
`popup.left < column.left` there: the site-info left edge (925) is 155 px past the sidebar edge 1080, the
bookmark one (1026) 54 px. On the left, the bookmark popup right edge 425 is 24 px past the sidebar edge
401; the site-info popup (right edge 381) fits the width but is clipped at the top (y -45).

Clipping ancestors (computed overflow x/y; `contain` is none everywhere):

| Popup | Placement | Chain from the button up |
|---|---|---|
| Site-info | Left | `div.button-toolbar.button-addressfield.SiteInfoButton` (hidden/hidden, 0x22) cuts everything; `.toolbar-tabbar-before` (visible, `container-type: inline-size`); `#tabs-container.left` (hidden/auto); `div.inner` (hidden/hidden); `#main.left` (hidden/hidden); `#browser` (clip/clip); `body` (hidden) |
| Site-info | Right | the same, with `#tabs-container.right` |
| Site-info | Compact | the same chain, but `.toolbar-tabbar-before` and `#tabs-container` both have `container-type: inline-size` |
| Bookmark | Left, Right | only `#tabs-container` cuts it |
| Bookmark | Compact | not applicable |

Hit test at the popup centre on current main: left `input.UrlBar-UrlField`, right
`div.tabbar-nested-buttons`, compact `webview`; bookmark popup, left: the popup itself.

### Measured findings

1. In compact the native BookmarkButton of the tab-bar address field is 0x0 (the field is 30 px wide), so
   no bookmark popup opens there. AC-6 for compact is not measurable as written. Decided (Tore, 2026-11-29): AC-6 is
   `n/a` in compact and stays in force for left and right (spec Q-5).
2. Compact needs the Breaking wave lists plus an extra `AddressField` in `tabbar_before`: the exact Breaking
   wave lists (`before: ['Spacer']`) have no address field in the tab bar.
3. The bookmark button only appears after a real page load (https://example.com/ after file:///); on
   file:/// the field has no BookmarkButton.
4. The first bookmark click shows nothing (`aria-expanded` false), the second opens it. A blind retry after
   1.2 s would close a popup that opened late, so a retry must read `aria-expanded` first.

Lab facts (2026-11-29, after T1 and T5): the site-info popup sits at x 51..381, y 172..225 (330x53) on the lab
page, inside the window; the earlier x 51..381, y -45..302 on main was measured with the collapse hiding it.
Superseded by Q-9: those figures were taken with the overflow released (the earlier T5 rule, removed). With
the component the popup is `position: fixed` and the clippers are not touched; the new figures are the
measures of the spec's Amendment Q-9 (site popup x 51..381 in compact and on the left, bookmark popup beyond the
column, 25 of 25 sample points visible).

Notes for the lab runs:

- `#tabs-container`'s `container-type` does not make a containing block for `fixed` (measured, Q-9); `contain`
  stays none everywhere.
- T7: a probe cannot write preferences; set the placements through the lab profile `Preferences.json`.
- Not verified (after Q-9): a private window, the outside click on the web view, the compression of the
  compact bar after the popup closes, the order of the native `scrollIntoView` against our engage.

The live scenarios of AC-4 to AC-8 loop over the placements through one helper (T7), so a failure says
which placement. In the right sidebar the popup must reach beyond the LEFT edge of the sidebar (towards the
page), so the check "beyond the edge" is a function of the side, not a fixed `right >`.

## Tests

The tests are written first (NFR-3) and seen to fail for the right reason before the code that fixes them.

### Unit (styles), `tests/styles/AddressActions.test.ts`

The file already compiles `address-actions.scss` with `sass` and splits the CSS into rules with the
helpers `rules()` and `compiled()`. `column-scroll.scss` is compiled the same way in the AC-3 test.

| AC | Test | File |
|---|---|---|
| AC-1 | `address actions collapse the native icon and keep its popup visible` | `tests/styles/AddressActions.test.ts` |
| AC-2 | removed by Q-9: `popup open releases the sidebar overflow only with has button-popup` is deleted | `tests/styles/AddressActions.test.ts` |
| AC-3 | `no popup rule changes the overflow of the sidebar ancestors` (replaces `no popup keeps the tab list scroll rule`) | same |
| AC-11 | `narrow address field shows only the site controls button inside the field` | same |
| AC-11 | `address actions narrow rules start from the narrow tab bar` | same |
| AC-12 | `column scroll beats the hover expand clip with no popup open` | `tests/styles/ColumnScroll.test.ts` |
| AC-12 | `column scroll hover rule does not mention the popup` (replaces `column scroll hover rule yields to the popup release`) | same |
| AC-13 | `floating popup pins the popup with the coordinates of its native rect` | `tests/modules/addressactions/FloatingPopup.test.ts` |
| AC-14 | `floating popup measures the offset once with the column at scrollLeft zero` | same |
| AC-15 | `floating popup follows its wrapper when the column scrolls` | same |
| AC-16 | `floating popup measures again only when the position class or the width change` | same |
| AC-17 | `floating popup keeps the offset of the site button and of the bookmark button` | same |
| AC-18 | `floating popup stays inside the viewport` | same |
| AC-19 | `floating popup leaves nothing behind when the popup goes or the module stops` | same |
| AC-20 | `floating popup does nothing without a popup a wrapper or a column` | same |
| AC-21 | `floating popup asks for no frame while nothing changes` | same |
| AC-22 | `address actions start and stop the floating popup` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-23 | `floating popup rule fixes the popup and clears its margin` | `tests/styles/AddressActions.test.ts` |

What each asserts:

- **AC-1** (replaces `address actions collapse the native icon without display none`). The rule of the
  `.SiteInfoButton` wrapper has `width: 0` and `visibility: hidden`, has neither `overflow: hidden` nor
  `opacity`; a rule whose selector ends in `.SiteInfoButton .button-popup` has `visibility: visible`; no
  rule of the file has `display: none`; every selector starts from the root (the existing test
  `address actions rules all start from the root` still holds).
- **AC-3** (rewritten). Neither compiled `address-actions.scss` nor `column-scroll.scss` has a rule that sets
  `overflow` on `#tabs-container`, `div.inner` or `#main` and mentions `.button-popup` or the popup token;
  `column-scroll.scss` still has the base rule on `#tabs-container` with the column-scroll mark and `overflow:
  hidden auto`; `address-actions.scss` has no `overflow` declaration on those three elements, and the
  token `$popup-clippers` is gone from `_tokens.scss`.
- **AC-23**. In the compiled `address-actions.scss` one rule has a selector that starts from the root, contains
  the popup token and `[data-vivarcdi-floating]`, and declares `position: fixed`, `margin-left: 0`, `top`,
  `left` and `width` reading `var(--vivarcdi-popup-top)`, `-left` and `-width`; no other rule mentions the
  floating attribute; `address actions rules all start from the root` still holds.
- **AC-11, first test.** In the compiled `address-actions.scss`, a rule whose selector contains
  `#tabs-tabbar-container.narrow` hides the copy-link button and the extension shortcut (`display: none`)
  and positions the group inside the field (centred); no narrow rule hides the site-controls button.
- **AC-11, second test.** Every rule whose selector mentions `.narrow` starts with the root and contains
  `$narrow-tab-bar` as written (`#tabs-tabbar-container.narrow`).
- **AC-12, first test.** A fixture string holds Vivaldi's selector `#browser #tabs-tabbar-container.left.tabs-hover-expand > #tabs-container:not(:has(:is(.button-popup,.menu,.OmniDropdown,.UrlBar-AddressField:focus-within,.UrlBar-SearchField:focus-within)))`;
  a small specificity function (ids, then classes, attributes and pseudo-classes, `:is`, `:not` and
  `:has` counted by their most specific argument) shows that the compiled hover rule of `column-scroll.scss`
  has `overflow: hidden auto` and a specificity above the fixture.
- **AC-12, second test.** The hover rule of `column-scroll.scss` contains neither `:has(` nor the popup
  token. Red proof: the rule of today has `:not(:has(` with the popup token.

### Unit (component), `tests/modules/addressactions/FloatingPopup.test.ts`

Fakes in `tests/modules/addressactions/fakes.ts` (T15): a root with `querySelector` returning a fake popup;
a popup with `className`, `style.setProperty`/`getPropertyValue`/`removeProperty`, attributes, a settable
rect, `parentElement` (the wrapper, with its own settable rect), `isConnected`; a container with `scrollLeft`
and recorded `scroll` listeners; `watch` and `watchAttributes` fakes that expose the callback; `observeResize`
that records targets and exposes `fire()`; `FrameTask` timing with a manual scheduler that counts requests; a
fake window with `innerWidth`/`innerHeight` and recorded `resize` listeners. No real timers.

- **AC-13**. Native rect (925, 120, 330x347), wrapper rect (925, 98): after the root watcher fires, the popup
  has the attribute and `--vivarcdi-popup-top` 120, `-left` 925, `-width` 330.
- **AC-14**. Container `scrollLeft` 86 and the wrapper at 231 before, 317 after the reset: the offset is
  taken after `scrollLeft` is 0 (call order recorded). Frames and a later `scroll` do not call the measure
  again (spy on the rect reads of the popup before the attribute). Second case: `scrollLeft` goes back to 86
  after engage: the next `align()` sets it to 0 and the coordinates still equal wrapper plus offset.
- **AC-15**. Wrapper top changes by -5: after a `scroll` event and one frame, `top` is the old value minus 5
  and `left` is unchanged; a `resize` event and a `fire()` of the resize observer do the same; the three
  causes in one frame run one `align()` (frame spy).
- **AC-16**. Changing the class from `button-popup-center` to `button-popup-right` and firing the attribute
  watcher removes the attribute, measures and sets it again (order recorded; the new coordinates are used);
  the same for `--popupWidth`; a rewrite of `--popupMax*` only runs no measure; a style mutation caused by
  our own properties runs no measure.
- **AC-17**. Two cases with the same code: wrapper 0 wide (site), popup `-center` with dx -165 and width
  330; wrapper 20 wide (bookmark), popup `-left` with dx -336 (right-aligned) and width 356. Each ends at its
  native rect, then follows a 5 px wrapper move keeping its own dx.
- **AC-18**. Window 1440x825: a wrapper pushed 100 px past the right edge puts `left` at `1440 - width`; a
  wrapper at y -40 puts `top` at 0; a popup of height 900 puts `top` at 0; a wrapper near the bottom puts
  `top` at `825 - height`.
- **AC-19**. After close (root `querySelector` returns null) and after the node is removed while open, no
  attribute, no `--vivarcdi-popup-*` property, no scroll or resize listener remains, the observers are
  disconnected and the frame is cancelled; `stop()` while open does the same and a second `stop()` is
  harmless; a new popup after a close is followed from scratch.
- **AC-20**. No popup; a popup without `parentElement`; `container()` returning null: nothing is written, no
  listener is added, nothing throws, and a later valid popup is engaged.
- **AC-21**. After engage and the first frame, running the scheduler with no event requests no frame and
  adds no timer (a counting scheduler); `start()` with no popup requests none.
- **AC-22** (`AddressActions.test.ts`). With the fakes the module already uses, `start()` creates a
  `FloatingPopup` with the `addressPopup` selector and the `tabsContainer` column and starts it; `stop()`
  stops it and a second `stop()` is harmless; with `chrome.tabs` missing it is not created.

### Live, `tests/live/scenarios/` (all `spec: '080'`)

| AC | Scenario | File |
|---|---|---|
| AC-4 | `site info popup floats above the page` | `site-info-popup-floats-above-the-page.live.ts` |
| AC-5 | `site info popup keeps the sidebar still` | `site-info-popup-keeps-the-sidebar-still.live.ts` |
| AC-6 | `bookmark popup floats above the page` | `bookmark-popup-floats-above-the-page.live.ts` |
| AC-7 | `tab list still scrolls with no popup` | `tab-list-still-scrolls-with-no-popup.live.ts` |
| AC-8 | `tab list keeps its scroll after a popup closes` | `tab-list-keeps-its-scroll-after-a-popup-closes.live.ts` |
| AC-24 | `popup follows its button while the list scrolls` | `popup-follows-its-button-while-the-list-scrolls.live.ts` |
| AC-25 | `nothing is left over after a popup closes` | `nothing-is-left-over-after-a-popup-closes.live.ts` |

Shared helper `tests/live/scenarios/addressPopups.ts` (new), built on `addressActions.ts` (`TAB_BAR_FIELD`,
`GROUP`, `SITE_BUTTON`, `SITE_INFO_POPUP`, `withAddressInTabBar`, `waitForButtons`):

```ts
export type Placement = 'left' | 'right' | 'compact';
export const HAS_BOOKMARK_POPUP: Readonly<Record<Placement, boolean>> = { left: true, right: true, compact: false };
export interface Rect { left: number; top: number; right: number; bottom: number }
export interface Sidebar { column: Rect; strip: Rect; bar: Rect }

export function rectOf(driver: Driver, css: string): Promise<Rect>;
export function sidebarRects(driver: Driver): Promise<Sidebar>;
export function openSiteInfo(driver: Driver): Promise<void>;
export function openBookmark(driver: Driver): Promise<void>;
export function closePopup(driver: Driver): Promise<void>;
export function inPlacement(driver: Driver, placement: Placement, check: () => Promise<void>): Promise<void>;
export function reachesPage(popup: Rect, column: Rect, placement: Placement): boolean;

export interface ScrollState { scrollTop: number; scrollLeft: number; scrollbar: number }
export function scrollState(driver: Driver): Promise<ScrollState>;
export function popupGrid(driver: Driver): Promise<{ hits: number; total: number }>;
export function floatingMarks(driver: Driver): Promise<{ attribute: number; properties: number; style: string }>;
```

New in Q-9: `scrollState` reads `scrollTop`, `scrollLeft` and `offsetWidth - clientWidth` of
`driver.selector('tabsContainer')`; `popupGrid` takes 25 points on a 5 by 5 grid inside the popup rect (inset 2
px) and counts those where `elementFromPoint` returns the popup or a descendant (total 25); `floatingMarks`
counts `[data-vivarcdi-floating]` elements, elements with a `--vivarcdi-popup-*` property in their style
attribute, and returns the `style` attribute of the column.

- `sidebarRects` reads `getBoundingClientRect()` of `driver.selector('tabsContainer')`,
  `driver.selector('tabStrip')` and `driver.selector('tabBar')`. Equal means each of `left`, `top`,
  `right`, `bottom` within `TOLERANCE` (1 px, `column.ts`).
- `openSiteInfo` waits for the buttons with `waitForButtons`, then `driver.click` on
  `${TAB_BAR_FIELD} ${GROUP} ${SITE_BUTTON}` (a real click, also in compact; there is no native-click fallback, see step 4; its action forwards `nativeClick`, the pointer
  sequence `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click` of
  `src/modules/addressactions/NativeClick.ts`, to the native button, as the 078 scenario
  `site controls opens the site info popup` does), then waits for `${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`
  with the 3000 ms limit and the same `aria-expanded` message on failure.
- `openBookmark` has no button of ours: it runs the same `nativeClick` sequence on the native
  `${TAB_BAR_FIELD} .BookmarkButton .BookmarkButton-Button button` through `driver.evaluate` (the wrapper `.BookmarkButton-Button` is a `div.button-toolbar` without `aria-expanded`; the control is its inner `button.ToolbarButton-Button`, with `aria-haspopup` and `aria-expanded`), with the sequence
  written in the expression (the scenarios are not modules and cannot import the payload class into the
  page; `NativeClick.ts` is only the model), then waits for `${TAB_BAR_FIELD} .button-popup`. If a plain
  `driver.click` on the native button opens it (the real mouse path), T3 uses that and says so: it is
  nearer to the user. Note the first click that showed no popup (spec, "Not verified"): the helper clicks
  again once after 500 ms if no popup is there, and the scenario message records that it needed it.
- `closePopup` is `driver.press('Escape')` followed by waiting until no `.button-popup` is in the field,
  as the 078 scenario does in its `finally`.
- `inPlacement` applies the placement (left: nothing; right: the preference value from the table above;
  compact: `CompactBar.run`), runs the check, and restores the preference in `finally`. Its label goes into
  every error: `[right] the popup is cut by the sidebar`.
- `reachesPage`: for left and compact, `popup.right > column.right` (the popup goes past the right edge);
  for right, `popup.left < column.left`.

Scenarios:

- **AC-4**: in the placement, the site-controls button opens the popup; `popupGrid` is 25 of 25 (visible,
  not clipped, above the sidebar and the web view); the popup rect lies inside the window; its computed
  `position` is `fixed`; no ancestor has `opacity` 0 or `display` none and `visibility` is read on the popup
  itself. `reachesPage` is not used: the popup is 330 px wide in a 360 px sidebar and never passes its edge
  (spec Q-6). The 25 of 25 is the measure of Q-9: natively 15 of 25 on the right.
- **AC-5**: with `openTabs` (40 tabs) and the list scrolled to 30, `sidebarRects` and `scrollState` before and
  after `openSiteInfo`, equal within `TOLERANCE` (the earlier "the list fits" excuse is gone: the list is long).
- **AC-6**: the same for `openBookmark` with `popupGrid` 25 of 25, `reachesPage` true and the rects equal. The
  scenario runs the placement loop over the placements whose `HAS_BOOKMARK_POPUP` flag is true (left and
  right) and skips compact, where the native button is 0x0 and no popup opens (Tore, 2026-11-29). The flag is
  typed per placement, so adding a placement forces the choice; the skipped placement is not an error and
  not a pass of a check, and `inPlacement` is not called for it in this scenario.
- **AC-7** (left, right and compact, Q-7): `openTabs(driver)` of `column.ts` (40 tabs), check `box.scrollHeight > box.clientHeight` and
  that setting `scrollTop = 120` reads back 120 (it scrolls) with no popup; closes the tabs after, as the
  other `column.ts` scenarios do.
- **AC-8** (left, right and compact; the early return that skipped it silently is removed, Q-7): now a
  regression check that opening a popup never moves the scroll. `openTabs`, set `scrollTop = 30` (the
  address field lives in the scrolling column, and above about 84 px the site-controls button leaves the
  view and cannot be clicked; Tore accepted this, 2026-11-29), `scrollState` before; `openSiteInfo`;
  `scrollState` while open; `closePopup`, wait one frame and 300 ms; `scrollState` after. `scrollTop`,
  `scrollLeft` and `scrollbar` equal in the three readings (within 1 px). The same with the bookmark popup in
  the placements with `HAS_BOOKMARK_POPUP` true. The `scrollbar` reading is what the release used to change
  (6 px to 0).
- **AC-24** (left, right and compact; site-info, and bookmark where `HAS_BOOKMARK_POPUP`): `openTabs`,
  `scrollTop = 30`, open the popup, read the popup rect and the wrapper rect, set `scrollTop` to 35 (a
  script, then once with a real wheel through the driver if it offers one), wait one frame; the wrapper moved
  by -5 and the popup by -5 within 1 px (the distance popup to wrapper unchanged), `scrollTop` is 35.
- **AC-25** (left, right and compact; the same popups): `floatingMarks` before; open; `floatingMarks` shows
  one attribute and the properties; `closePopup` (Escape); wait for the popup to go and one frame;
  `floatingMarks` has no attribute and no property, the column `style` attribute equals the one before, and
  `scrollState` equals the one before.
- **AC-11**: `site controls button is reachable in the narrow bar` (`site-controls-button-is-reachable-in-the-narrow-bar.live.ts`), in compact: `elementFromPoint` at the centre of the site-controls button returns the button, its rect lies inside the field rect, and the copy-link button has no box (`display: none`).
- **AC-12**: `tab list scrolls in the compact bar` (`tab-list-scrolls-in-the-compact-bar.live.ts`) runs the bodies of `tab list still scrolls with no popup` and `tab list keeps its scroll after a popup closes` in compact, with `scrollTop = 120` reading back 120 and `scrollHeight > clientHeight`.

AC-9 is covered by the live checks named in [spec.md](spec.md#amendment-of-2026-12-14-the-manual-checks-become-automatic):
`site info popup floats above the page`, `bookmark popup floats above the page`, `site controls button is
reachable in the narrow bar` and `tab list scrolls in the compact bar`; a click on the web page with a popup
open is measured, not required — the bookmark popup stays open, 3 of 3 on 8.3 and 8.4 (Q-13).

## Risks

- **The popup shrinks in the zero-width wrapper** (step 1): handled by the `width` note above; with Q-9 the
  explicit `width` of the floating popup also covers it.
- **Q-9 not yet proven on the lab as a component**: the measures were taken with a probe that set `fixed`
  by hand. The component adds the engage order (microtask, before paint), the re-measure and the
  frame alignment, which T20 checks on the lab. Order of the native `scrollIntoView` against our engage is
  unverified (edge case 9).
- **A first click on the bookmark button shows no popup** (spec, "Not verified"): the helper retries once;
  if it is a Vivaldi behavior independent of this spec the scenario message says so and Tore decides.
- **A click on the web page does not close the bookmark popup** (Q-13): measured on both channels; the press
  never reaches window.html, so the site-info popup that does close is Vivaldi's doing; not promised.
- **Compact: compression after close**: with the popup open and the mouse outside, the bar stays expanded
  (361 px) for at least 1.5 s; the compression after close was not measured, T20 reads it.
- **Our own style writes**: the attribute watcher on the popup sees the properties the component writes; the
  signature comparison and the write-only-on-change rule keep it from looping (AC-16, AC-21).
- **Placement preference values** are measured (T2); RTL is out of scope.
- **Pointer position in the lab**: `Driver.hover` moves the pointer over an element and the live scenarios
  read the popup grid with an inset of 30 px (OFFSET 30), so that a corner of the rounded popup or the
  pointer resting on the compact bar does not change what is measured. Scenarios end with `leaveBar`
  (hover over the web page) after the preferences are restored.
- **Lab availability**: the lab Vivaldi 8.3.4191.47 can crash on macOS 27 (`EXC_BREAKPOINT` on the main
  thread, always the same frames), after which `npm run live` never answers. One scenario
  (`the separator and the minus work on the pinned group`, issue 339) reproduces it on `main`. Run T20 in
  small groups of scenarios, each with a fresh Vivaldi, and read the scenario rows of `report.md` even
  after a crash.

## Amendment of 2026-12-11: the narrow rule is for vertical bars (issue #468)

Approved with the [spec amendment of 2026-12-11](spec.md#amendment-of-2026-12-11-the-narrow-rule-is-for-vertical-bars-issue-468)
(Tore, 2026-12-11; Q-16 to Q-19 answered as recommended). This design section and tasks T23 to T28 were
approved by Tore on 2026-12-11 (PR #545). It changes the scope of
[step 4](#step-4-the-narrow-bar-shows-only-the-site-controls-button-fr-7-ac-11-q-7-q-15) and nothing else:
FR-7 and FR-13 to FR-14, AC-26 to AC-29.

### Vertical or horizontal: the selector (FR-14)

Vivaldi writes the position of the bar as a class of `#tabs-tabbar-container`: `left` or `right` for a
vertical bar, `top` or `bottom` for a horizontal one (issue #468: `top narrow` and `bottom narrow`; the
compact bar of the Q-15 table: `left tabs-hover-expand tabs-hover-collapsed narrow ...`). The repository
already reads that class: `$tab-bar` (`src/styles/_vivaldi.scss:5`, `#tabs-tabbar-container:is(.left,
.right)`) for the sidebar look and Today, and [103](../103-horizontal-tab-bars/spec.md) FR-5 for the
payload. The rule keys on the same class, so no window width, media query or container query is read.

One new token in `src/styles/_vivaldi.scss`, next to `$narrow-tab-bar`:

```scss
$narrow-vertical-tab-bar: '#tabs-tabbar-container.narrow:is(.left, .right)';
```

Written in this order, not as `#{$tab-bar}.narrow`: the compiled selector then still contains
`#tabs-tabbar-container.narrow` as a prefix, so the two AC-11 tests (`selector.includes(NARROW)` and
`` startsWith(`${ROOT} ${NARROW}`) ``) keep passing unchanged, as the spec asks (AC-11 stays as it is).
`$narrow-tab-bar` stays for its other user, `src/styles/compact-tab-bar.scss:3` (out of scope).
`tests/styles/VivaldiNames.test.ts` maps every token of `_vivaldi.scss` to the selector catalog, so the new
token gets its row there: `'narrow-vertical-tab-bar'` extends `tabBar`, as `'narrow-tab-bar'` does.

### The SCSS change (FR-7, FR-13)

In `src/styles/address-actions.scss:88-105`, the four rules swap `#{$narrow-tab-bar}` for
`#{$narrow-vertical-tab-bar}`; selectors, declarations and order stay:

| Rule | Line | Selector after `#{$root}` |
|---|---|---|
| field `position: relative` | 88 | `#{$narrow-vertical-tab-bar} #{$address-field}` |
| group centred, `position: absolute` | 92 | `... #{$address-field} #{$address-group}` |
| copy link `display: none` | 99 | `... #{$address-field} #{$address-copy}` |
| extension shortcut `display: none` | 103 | `... #{$address-field} #{$address-extension}` |

With the bar at the top or at the bottom no rule of the file matches, so the group keeps its 078 place
in the field (the base rule at line 3) as in a wide vertical bar, and the three buttons show (FR-13). The
address field of the main toolbar is not under `#tabs-tabbar-container` and stays untouched (Q-18). The
extra class raises the specificity by one class; nothing of Vivaldi's competes with these four rules on
our own elements, and the field rule only adds `position: relative`.

No rule by room (Q-17): T23 measures the field first and stops the work if it is narrower than the group.

### Unit test (AC-26)

`tests/styles/AddressActions.test.ts`, next to the AC-11 tests, with
`const NARROW_VERTICAL = '#tabs-tabbar-container.narrow:is(.left, .right)'`:

- `address actions narrow rules apply only to a vertical bar`: every compiled rule whose selector
  contains `NARROW` starts with `${ROOT} ${NARROW_VERTICAL}`; the four rules (ends in `.UrlBar-AddressField`,
  `ADDRESS_GROUP`, `COPY_LINK`, `EXTENSION_SHORTCUT`) are among them; no selector of the file contains
  `.top` or `.bottom`; the compiled CSS has no `@container` and no `@media` that mentions `width`.

Red proof: on today's file the selectors start with `${ROOT} #tabs-tabbar-container.narrow #...`, without
the `:is(.left, .right)`, so the first assertion fails on the field rule.

### Live scenarios (AC-27, AC-28)

All `spec: '080'`, both need the fixture extension:
`npm run live -- --extension tests/live/fixtures/extension --only 080`.

| AC | Scenario | File |
|---|---|---|
| AC-27 | `address buttons show in a top and bottom bar` | `address-buttons-show-in-a-top-and-bottom-bar.live.ts` |
| AC-28 | `address buttons open their popup in a top and bottom bar` | `address-buttons-open-their-popup-in-a-top-and-bottom-bar.live.ts` |

Shared helper `tests/live/scenarios/horizontalAddress.ts` (new), built only on existing helpers:

```ts
export const HORIZONTAL_POSITIONS: readonly string[] = ['top', 'bottom'];
export const ADDRESS_BUTTONS: ReadonlyArray<readonly [name: string, css: string]>;
export interface ButtonReading { name: string; box: boolean; inside: boolean; hit: boolean; button: string; field: string }

export function inHorizontalBars(driver: Driver, check: (position: string) => Promise<void>): Promise<void>;
export function readButtons(driver: Driver): Promise<ButtonReading[]>;
export function buttonProblems(readings: ButtonReading[]): string[];
```

- `ADDRESS_BUTTONS` lists, in the 078 order, `copy link` (`COPY_BUTTON`), `extension shortcut`
  (`[data-vivarcdi-address-action="extensionShortcut"]`) and `site controls` (`SITE_BUTTON`), each under
  `${TAB_BAR_FIELD} ${GROUP}` (`addressActions.ts`).
- `inHorizontalBars` runs `withAddressInTabBar` (field in `tabbar_before`, Q-18), then `withPinnedFixture`
  (`siteControls.ts`), which pins the fixture extension through the 096 panel while the bar is still in
  its own place, then for each position `atPosition(driver, position, ...)` (`popupWindows.ts`): it
  writes `vivaldi.tabs.bar.position`, waits for the class, and puts the original value back in `finally`
  with the position in front of every error (`[top] ...`). Inside, before the check, it waits for the three
  buttons with `driver.waitForElement`; a missing extension shortcut fails with the `NO_FIXTURE` message of
  the 078 and 081 scenarios. The same nesting as the 081 AC-18 scenario.
- `keepingBarWidth` is not used: the scenarios write only the position preference, which `atPosition`
  restores; the width preference and the drag of the bar are not touched.
- The extension is pinned by `withPinnedFixture`, not by the runner: the log line "Vivaldi has no
  setOnToolbar: the extensions are not pinned" of `scripts/live/ExtensionPinner.ts` is about Vivaldi's own
  toolbar, while the shortcut of 096 FR-11 follows the VivArcDi pins (`vivarcdi.pinnedExtensions`), which
  `withPinnedFixture` writes through the panel and puts back.
- `readButtons` reads, in one `driver.evaluate`, for each button: `box` (`getClientRects().length > 0`),
  `inside` (its rect within the rect of `TAB_BAR_FIELD`), `hit` (`elementFromPoint` at its centre,
  `closest` of its css is the button) and the two rects as text; `buttonProblems` turns each false into
  a message such as `the extension shortcut has no box` or `the copy link button {rect} lies outside the
  field {rect}`.

Scenarios:

- **AC-27**: `inHorizontalBars`, then `buttonProblems(await readButtons(driver))` must be empty at `top`
  and at `bottom`; the error lists every problem of the position.
- **AC-28**: `inHorizontalBars`; at each position `openWindow(driver, 'extension')` then
  `closeWindow(driver, 'extension')` (`popupWindows.ts`: a real click on the shortcut, a second click when
  the first one only ran the action), then `openSiteControls(driver)` and `closeSiteControls(driver)`
  (`siteControls.ts`: a real click on the site-controls button, the 096 panel awaited, Escape). A
  `closeWindow` outcome of "stayed open" is an error. The placement of the extension window is not
  checked here: [081](../081-popup-window/spec.md) AC-18 owns it (Q-19).

The copy link is not clicked in AC-28: the spec asks only for the extension popup and the 096 panel, and
`copy button puts the address in the clipboard` of 078 covers the action. AC-29 is covered by AC-27 and
AC-28 plus that check of 078 (amendment of 2026-12-14).

Both scenarios fail on today's `main`: `readButtons` finds no box for the copy link and the extension
shortcut, and the first click on the shortcut lands at 0,0 (the AC-18 message of 081 at `[bottom]`).

### Measurement before the change (Q-17)

T23 runs a probe with `npm run live -- --extension tests/live/fixtures/extension --probe <file>` (the file
under the scratchpad, Tore's agreement for the lab) on `origin/main`, macOS lab and the Debian container.
Because the rule of today hides two buttons, the probe first sets inline styles that undo it on the field
of the tab bar (`display: inline-flex` on the copy link and the extension shortcut, `position: static` on
the group; inline beats the rule) and removes them at the end. For the bar at the top and at the bottom,
window 1440 px wide and the narrowest width Vivaldi accepts (`writeBounds` of `popupWindows.ts`), with 1
and with 40 tabs, it records: the classes of `#tabs-tabbar-container`, the rect of the field, of the group
and of each button, and `elementFromPoint` at each centre. The table goes into this design under
"Measured (T23)".

Stop rule (Q-17): if in any of these cases the field is narrower than the group (about 70 px) or a button
lies outside the field, T23 stops the work and brings the table back to Tore; no rule by room is written
without a new decision.

### Measured (T23)

Measured on 2026-12-11 on `origin/main` 69b119bf (payload 0.93.3): macOS lab Vivaldi 8.3.4191.55, Debian 13
arm64 container Vivaldi 8.3.4191.57, fixture extension loaded and pinned. The narrowest window Vivaldi
accepts is 500 px. In all 16 cases the bar classes are `top narrow horizontal-pinned-tabs` or `bottom narrow
horizontal-pinned-tabs`; the field is always 300 x 30 px, the group 70 px wide once shown, each button 22 px.
"Hit today" is what `elementFromPoint` finds with today's rules: the copy link (C) and the extension
shortcut (E) are `display: none`, so only site controls (S) is hit. "Shown" is what it finds with the inline
styles that undo the narrow rules. Horizontal ranges in CSS px.

| Platform | Pos | Window | Tabs | Field | Group shown | Fits | Hit today → shown |
|---|---|---|---|---|---|---|---|
| macOS | top | 1440 | 1, 40 | 282..582 | 508..578 | yes | S → C E S |
| macOS | top | 500 | 1, 40 | 282..582 | 508..578 | yes, but the field passes the window edge (500) | S → none |
| macOS | bottom | 1440 | 1, 40 | 204..504 | 430..500 | yes | S → C E S |
| macOS | bottom | 500 | 1, 40 | 204..504 | 430..500 | yes | S → C E S |
| Debian | top | 1440 | 1, 40 | 260.3..560.3 | 486.3..556.3 | yes | S → C E S |
| Debian | top | 500 | 1, 40 | 260.3..560.3 | 486.3..556.3 | yes, but the field passes the window edge | S → E only |
| Debian | bottom | 1440 | 1, 40 | 204.3..504.3 | 430.3..500.3 | yes | S → C E S |
| Debian | bottom | 500 | 1, 40 | 204.3..504.3 | 430.3..500.3 | yes | S → C E S |

The stop rule is not triggered: the field is never narrower than the group and the group lies inside the
field. At the top with a 500 px window Vivaldi's field does not shrink and runs past the window edge, so the
buttons past the edge cannot be hit; this exists today too. Tore decided on 2026-12-11 (option A) to proceed
as approved and record it as a limit of Vivaldi's layout: T28 lists it, and the live scenarios run at a
window where the field fits (the lab's 1260 px). At 500 px the tab strip shows no tab, also Vivaldi's layout
and out of scope.

### Mapping

| AC | Check | Where |
|---|---|---|
| AC-26 | auto: `address actions narrow rules apply only to a vertical bar` | `tests/styles/AddressActions.test.ts` |
| AC-27 | live: `address buttons show in a top and bottom bar` | `tests/live/scenarios/address-buttons-show-in-a-top-and-bottom-bar.live.ts` |
| AC-28 | live: `address buttons open their popup in a top and bottom bar` | `tests/live/scenarios/address-buttons-open-their-popup-in-a-top-and-bottom-bar.live.ts` |
| AC-29 | live: `address buttons show in a top and bottom bar`, `address buttons open their popup in a top and bottom bar`; auto: `copy button puts the address in the clipboard` (078) | `address-buttons-show-in-a-top-and-bottom-bar.live.ts`, `address-buttons-open-their-popup-in-a-top-and-bottom-bar.live.ts` |
| AC-11 | unchanged; `narrow address field shows only the site controls button inside the field`, `address actions narrow rules start from the narrow tab bar` and `site controls button is reachable in the narrow bar` stay green | as before |

### Risks

- **The top bar is not measured with the shortcut** (spec, "Not measured"): 081 AC-18 runs only at the
  bottom. T23 measures it before any code.
- **Vivaldi's own narrow rules at the top or bottom**: the measured cascade of step 4 is for `.tabs-left`;
  if Vivaldi narrows the field in a `top narrow` bar too, T23 sees a narrow field and the stop rule applies.
- **081 AC-18 at `[bottom]`**: with the shortcut shown the extension step can click it; if the window is
  then misplaced, that failure belongs to 081 (Q-19) and is reported, not fixed here.
- **A compact bar on the right** carries `right`, so it keeps the narrow rules; it is not run on the lab
  (the compact placement of the scenarios is on the left).
- **Debian**: not measured before T23; [103](../103-horizontal-tab-bars/spec.md) NFR-3 asks for the same
  behavior on macOS and Debian, so T23, T26 and T28 run on both.

## Amendment of 2026-12-11: popups on Vivaldi 8.4 (issue #502)

Based on origin/docs/080-8-4-anchor-positioning 56d9c1d7 until PR #551 merges; rebase on main after the
merge. Written for the [spec amendment of 2026-12-11](spec.md#amendment-of-2026-12-11-popups-on-vivaldi-84-issue-502)
(FR-15 to FR-18, AC-30 to AC-35; Q-20 to Q-24 answered by Tore, 2026-12-11). Status: Draft until Tore
approves it. Docs only; no tasks yet. It changes the floating rule of step 6, `NativePopupEscape` and
`FloatingPopup`; nothing else of 080.

### Approach

Two independent causes, two fixes, one shared helper.

```text
placement  the floating rule neutralises the anchor properties and sets the size   FR-15, AC-30, AC-31
escape     NativePopupEscape does not press while the popup is leaving             FR-16, FR-17, AC-33, AC-34
guard      FloatingPopup does not measure or write while the popup is leaving      FR-17, AC-32
checks     the six red checks go green on both channels, no version branch          FR-18, AC-35
```

### Evidence: the Escape analysis (Q-23)

Read-only bisect on the lab Vivaldi 8.4.4254.33, bookmark and site info popups, bar on the left. Verdict
**H2**; H1 is ruled out.

- Escape: Vivaldi starts its exit animation (the popup gets `button-popup-exit` and `button-popup-exit-active`).
  About 10 ms later the `#press` of `NativePopupEscape` (`NativePopupEscape.ts`, about line 57, a 0 ms timer)
  presses the native button again while the popup is still in the page. The popup then stays for at least
  3.5 s with `exit-active enter-done` at opacity 0.
- Only the re-press switched off: the popup is gone at 200 ms and Vivaldi's exit animation runs.
- The whole Escape handler switched off: the same result.
- Our re-placement switched off during the exit (H1): nothing changes.
- On stable 8.3.4191.57 the popup disappears within 60 ms with no animation, and the re-press is harmless
  (the popup is already gone when the timer fires, `#isOpen` is false).
- Not reached: the right, compact, top and bottom bars, and the bookmark popup with the module switched
  off. Only the left bar was measured. The implementation measures them and does not infer them from the left.

### The press rule (FR-16, FR-17, AC-33)

A new file `src/modules/addressactions/PopupLeaving.ts`:

```ts
export const LEAVING_CLASSES = ['button-popup-exit', 'button-popup-exit-active'] as const;

export const isLeaving = (popup: Element): boolean => LEAVING_CLASSES.some((name) => popup.classList.contains(name));
```

The class names are the measured ones of 8.4 (the analysis calls them `exit` and `exit-active` for short).
In `NativePopupEscape`, the press is guarded:

```ts
  #press(): void {
    const popup = this.#document.querySelector<HTMLElement>(this.#popup);
    if (popup === null || isLeaving(popup)) return;
    const button = this.#document.querySelector<HTMLElement>(this.#button);
    if (button !== null) nativeClick(button);
  }
```

- `#isOpen` stays for the keydown test; `#press` queries the popup itself because it needs the element.
- On a Vivaldi without those classes (8.3) `isLeaving` is always false, so the press happens as today and is
  harmless (measured on 8.3). On a future Vivaldi that renames the classes, the popup gets stuck again and
  visibly, instead of silently: a deterministic failure the live scenario of AC-34 reports.
- **Rejected: "wait for Vivaldi's exit, then press if the popup is still there".** Any timeout is arbitrary:
  it can fire while the animation still runs and bring the bug back intermittently, which is worse than a
  deterministic failure. There is no timer, no retry, no second look.
- **Scope.** `NativePopupEscape` only. `PopupWindow.dismiss` and `SiteSettingsPopupWindow.dismiss` (`#press`,
  `SiteSettingsPopupWindow.ts:130`) also press the native button, but they were not on the measured path and
  are not changed until a measurement shows a defect (AC-34 does not drive them).

### The guard of `FloatingPopup` (FR-17, AC-32)

`FloatingPopup.#align` returns at once when `isLeaving(engaged.popup)`: no measure, no removal or setting of
`data-vivarcdi-floating`, no write of `--vivarcdi-popup-*`. Today it re-measures when `className` changes
(`signatureOf`, `FloatingPopup.ts:132`), and the exit classes change `className`. The analysis shows this
is not the cause (H1), so the guard is defensive and required by FR-17; it is not claimed as the fix of the
stuck popup. `#sync` and `#release` are unchanged: when the popup leaves the DOM, FR-5 cleans up as before.
The properties already written stay while the popup fades, so it does not jump during Vivaldi's animation.

### The anchor properties and the size (FR-15, AC-30, AC-31; Q-20)

In `src/styles/address-actions.scss` (the rule of lines 69-85, and the site popup rule with `!important`),
the two floating rules gain:

```scss
  position-anchor: none;
  position-area: none;
```

and the same two declarations with `!important` in the `#{$root-site-popup}` rule, as its `top` and `left`
already have. No version test: 8.3 does not use these properties. (Amended 2026-12-11, T29: the `width` and
`height` declarations of the first design are not needed; see below. Approved by Tore, 2026-12-11; not yet
implemented.)

**Try: `margin: 0 !important`.** The floating rules also gain `margin: 0 !important` on
`[data-vivarcdi-floating]` (Vivaldi 8.4 popups carry `margin: 3px`, 8.3 has 0). It is a try: it stays only if
the lab measurements on both channels show the gap gone and no other placement moves (the six checks of AC-35,
the left, right, compact, top and bottom bars); otherwise it is reverted and the gap is documented as a known
difference with the two causes of "Measured (T29)". No fixed offset.

**Try: reread at the end of the enter transition.** `FloatingPopup` rereads the position of the bookmark popup
when Vivaldi's enter transition ends (`transitionend` or `animationend` on the popup, once, no version check),
through the same coalesced `#align` path and still ignoring a popup that is leaving (AC-32). The lab measures
whether it changes the gap; it stays only if it does and moves nothing else.

**Who decides the size after the neutralisation.** Measured in T29: the site-info popup is 330 x 312.78 px on
8.3 and on 8.4 with the anchor cancelled alone, so no `width` or `height` rule is needed and none is added
(they changed nothing). The width still comes from `--vivarcdi-popup-width` as today. The bookmark popup is
575.5 px high on 8.4.4254.33 against 565.47 px on 8.3.4191.57 (+10.03 px): Vivaldi's `font-size` is 13 px and
`line-height` 16.9 px on 8.4 against 11.5 px and 14.95 px on 8.3, and no sizing rule can equalise it. It is a
known difference, written in the spec (AC-31, Q-25) and in the Known problems row (T36).

#### Measured side effects of the neutralisation (Q-20)

| | Result |
|---|---|
| Position | fixed: bookmark popup top 292 to 147; site info popup 303 to 157 (stable: 159 and 162) |
| Exit animation | not suppressed: opacity 0.66 at 60 ms, then 0, `transitionend` events fire (Q-22 holds) |
| Escape | not fixed by this; it needs the press rule |

**Measured (T29): the causes of the gap on 8.4.** Vivaldi 8.4 popups carry `margin: 3px` (8.3: 0). The site
info popup is at top 154 + 3 = 157, a gap of 11 px from its button against 8 px on 8.3. The bookmark popup is
also read during Vivaldi's enter translate (-4 px), and on 8.4 no second read follows because its class never
changes (inferred); its gap is 2 px against 6 px on 8.3. The two tries above act on these causes; if they do
not hold, the gap is a known difference with these two causes (Q-25).

### Tests

#### Unit (auto)

| AC | Test (name verbatim) | File |
|---|---|---|
| AC-30 | `floating popup rule does not depend on the anchor positioning of Vivaldi` | `tests/styles/AddressActions.test.ts` |
| AC-32 | `floating popup ignores a popup that is leaving` | `tests/modules/addressactions/FloatingPopup.test.ts` |
| AC-33 | `native popup escape does not press the button while the popup is leaving` | `tests/modules/addressactions/NativePopupEscape.test.ts` |
| existing | `native popup escape presses its button again when the popup is still open` stays green: it is the 8.3 case, a popup with no exit class | same |

The AC-30 test reads the compiled rule and checks `position-anchor: none` and `position-area: none` in both
floating rules and the `!important` of the site popup rule (and `margin: 0 !important` while the try stays).

#### Live, `tests/live/scenarios/` (all `spec: '080'`, no version branch, FR-18)

| AC | Scenario (name verbatim) | Notes |
|---|---|---|
| AC-31 | `popup is placed the same with and without anchor positioning` | rect, width and height of the site info popup against the AC-24 position (within 1 px); the bookmark popup inside the window, its height not asserted (known difference) |
| AC-34 | `a native popup closed by Escape or outside click is gone within a second` | bookmark and site info popup, Escape and a real click on a clear point of the chrome, each popup found by its own selector of the catalog; waits on the removal (observer or 50 ms poll), 1 s is the failure timeout from the request, never a sleep (Q-21); the check allows 1200 ms, the 1 s of the spec plus 200 ms of margin for the 50 ms poll and the lab, because the exit animation of Vivaldi is not measured |
| AC-35 | the six existing scenarios under their names: `popup follows its button while the list scrolls`, `popup window is placed for the right, compact and bottom bars`, `site settings window opens under its button and clear of the tab strip`, `site settings window is visible with a narrow bar`, `nothing is left over after a popup closes`, `bookmark popup floats above the page` | not renamed; green on 8.3 and 8.4 |

#### Test matrix for the implementation (nothing is run for this design)

| Axis | Cases |
|---|---|
| Bar | left, right, compact, top, bottom; each measured, none inferred from the left (the analysis reached only the left) |
| Popup | bookmark, site info, each by Escape and by outside click |
| Popup selector | in the top bar Vivaldi re-parents the site-info popup under `#browser`; each popup is found by the selector of the catalog (`siteInfoPopup`, `bookmarkPopup`) |
| 8.3.4191.57 | the press still happens and the popup still closes within the existing bound |
| 8.4.4254.33 | the popup is gone within 1 s of the close request (FR-16) |
| 081 and 082 scenarios | run on both channels; the version-specific selector tests of `tests/live/SelectorCheck.test.ts` stay as they are |
| 070 coupling check | `tests/live/selector-states.json` says `extensionPopup`: "not checked". It is extended to a checked state (the scenarios of 081 open an extension popup, and `SelectorCheck` resolves it) |

### Mapping

| Part | FR | AC |
|---|---|---|
| Anchor neutralised, size set | FR-15 | AC-30, AC-31 |
| Press rule | FR-16, FR-17 | AC-33, AC-34 |
| `FloatingPopup` guard | FR-17 | AC-32 |
| Same scenarios on both channels | FR-18 | AC-35 |
| Compact and top bars; extension popup coupling check | FR-16, FR-18 | none: see "Gaps of the spec" |
| `docs/compatibility.md` row | FR-18 | none: documentation, Q-24 |

### Gaps of the spec (reported, not decided here)

1. **AC-34 names the left, right and bottom bars.** Tore asked for the compact and the top bar too, and for
   the bookmark popup with the module switched off. The amendment of 2026-12-11 widened AC-34 to the compact
   and top bars; the amendment of 2026-12-14 removed the module-off case, which the lab cannot measure
   (`location.reload` leaves the same document and `Page.reload` the bare one, without `#browser`).
2. **The 070 coupling check of `extensionPopup`** has no AC, and the spec's out of scope excludes "an 8.4
   selector file (070): no selector changes". The lab shows 8.4 gives the extension popup a different
   markup than `#browser > div.extension-popup` (`div.button-popup` with a `chrome-extension://` webview).
   Extending the check is a test change; changing the selector is not covered. Needs a spec decision.
3. **The 12 px difference** against AC-31's 1 px tolerance: answered in Q-25 (causes measured, two tries, bookmark height a known difference).

### Known problems row of `docs/compatibility.md` (FR-18, Q-24)

Written by the implementer, by hand (the page is curated, not generated), in the implementation PR, and
updated in the same PR of any later change of a channel's status; removed when AC-35 passes on both. Each
row names the channel and the first Vivaldi version where the problem applies, not only "8.4 is red", for
example: "Address popups are misplaced and stay open after Escape | snapshot, from 8.4.4250.3 | #502". The
existing row "With the bar on the left, the bookmark popup can open with no size and ignore Escape | both |
none yet" is updated to point at #502 and to name the version.

### Known: the compact toolbar shifts 6 px

Compact toolbar shifts 6 px (address edit, site settings); known, tracked in [#559](https://github.com/valsar6/VivArcDi/issues/559), no task.

### Risks

- **The classes are renamed** in a later Vivaldi: the press happens again and the popup sticks; AC-34 fails
  visibly. Accepted by Tore as the better failure.
- **The bookmark popup is taller on 8.4** (+10.03 px, Vivaldi's font size and line height): accepted as a
  known difference; no sizing rule is added.
- **`SitePopupPlacer` and `SiteControlsPlacer`** measure on a class change like `FloatingPopup` does. They
  are not changed; the six checks go through them, and a failure there is reported and handled in a new
  amendment.
- **Right bar offset of 576 px** (Q-23): measured again after FR-15, as the spec says; not designed here.
- **8.3 unaffected**: no unknown property is used by 8.3, and the press rule is a no-op there.

## Amendment of 2026-12-15: one press of the native button per closing

### Approach

`NativePopupEscape` stops being the only closer of a popup that a popup window owns. It gets one option, an
injected function `owned(popup): PopupCloser | null` (Q-27), where `PopupCloser` is `{ close(): void }`. It
reads it once, at the keydown (Q-28), keeps the result for the deferred task, and in the task:

1. the popup is missing or leaving: nothing, as today (FR-17, AC-33);
2. a closer was read at the keydown: `closer.close()` and no press by `NativePopupEscape` (FR-19);
3. no closer: `nativeClick(button)` as today (FR-20).

`PopupWindow.close()` already does nothing when the window is not open or is closing (`PopupWindow.ts`,
`close()`), so a window that the page-focus closer has closed at +15 ms makes the task at +16 ms a no-op and
the native button is pressed once, by the window. With no blur the task is the only closer and the window
presses once through `dismiss`.

### The link (FR-20, Q-27)

- `src/modules/addressactions/NativePopupEscape.ts`: `NativePopupEscapeOptions` gets
  `owned?: (popup: HTMLElement) => PopupCloser | null`, default `() => null`. `PopupCloser` is exported from
  the same file (a small interface, not an import of the window classes).
- `src/modules/addressactions/AddressActionSet.ts`: a method `windowOwning(popup: HTMLElement): PopupCloser |
  null` that returns the site-settings window when `popup` carries `data-vivarcdi-popup="site"` (the
  constant `POPUP_ATTRIBUTE` of `popups/PopupWindow.ts` and the kind of `SiteSettingsPopupWindow`) and `null`
  otherwise.
- `src/modules/addressactions/AddressActions.ts`: the `NativePopupEscape` of the site-info popup gets
  `owned: (popup) => this.#set?.windowOwning(popup) ?? null`; the one of the bookmark popup gets none. The
  set is read when the key arrives, so a rebuilt set is followed.
- No new import between modules: everything stays in `src/modules/addressactions/`.

### Tests

New cases in `tests/modules/addressactions/NativePopupEscape.test.ts`, with the fakes of the file and a fake
owner whose `close()` presses the same fake button once and then reports itself closed:

- `escape after a blur on a window-owned site info popup presses the native button once` (AC-43): Escape, then
  the owner is closed by its own path (the page-focus closer), then the task fires: one press sequence. The
  fake owner reports `null` once closed, so a read at press time would press again: the case checks Q-28.
- `escape on a window-owned site info popup presses the native button once` (AC-44): Escape, the task fires:
  one press sequence, sent by the owner's `close()`.
- `escape on a popup no window owns presses the native button once` (AC-45): `owned` returns `null`: one
  press sequence by `NativePopupEscape`.

The existing cases of the file stay as they are; `native popup escape does not press the button while the
popup is leaving` (AC-33) also covers a leaving popup that has an owner.

### Mapping

| Requirement or criterion | Where | Check |
|---|---|---|
| FR-19 | `NativePopupEscape.#onKeydown` reads `owned`, `#press` calls `close()` | AC-43, AC-44 |
| FR-20 | `owned` returns `null` for the bookmark popup and for a popup without the attribute | AC-45 |
| AC-46 | no code: the scenario of AC-34 in the full Windows lab | live: the existing name |

### Risks

- **The owner is closed and the popup stays**: not a case of this design: `close()` presses the native button
  once and Vivaldi closes the popup, as on every other close by the window.
- **The window is open but not yet engaged** (the native popup is not found yet): `NativePopupEscape` does not
  see a popup in the DOM either (`#isOpen`), so it does nothing, as today.
- **Other closers of the window** (its close button, another window claiming the place) already go through
  `close()` and its guard; they are not changed.

## Amendment of 2026-12-16: a closing asked during the opening animation waits for its end

### Approach

The window, not the callers, holds the press (FR-21): every closer already goes through
`PopupWindow.close()`, so the one place that changes is `close()` and its dismiss.

1. `close()` asks a small collaborator, `AppearGate`, whether the native popup is appearing (it has no
   `button-popup-appear-done` and no exit class).
2. If it is not, `close()` is as today: the guard, `dismiss()`, the flag `#closing`.
3. If it is, `close()` records one held closing (a second one only reuses it) and the gate calls `close()`
   again when the class `button-popup-appear-done` is set, through a `MutationObserver` on the popup's class
   attribute, with a timer at the limit (Q-29, 750 ms from the time the window found the popup) that does the
   same.
4. When the callback runs, `close()` re-reads the state: popup gone or exit class (FR-17), or window already
   closed by another path: nothing and release the gate (FR-22 a, b). Otherwise `dismiss()` once.

"Appearing" is read as: the popup has `button-popup-appear`, has no `button-popup-appear-done` and has no exit class. A popup with no appear class (another Vivaldi version, or a popup that does not animate) is not held, so its closing is sent at once.

`AppearGate` is a class of its own (single responsibility, injected timer and observer factory for tests, in
the style of `FrameTask`); the window only calls `gate.whenSettled(callback)` and `gate.cancel()`; the gate is
cancelled when the window releases everything.

### Files

- `src/modules/addressactions/popups/AppearGate.ts` (new), exposed to `PopupWindow.ts` only.
- `src/modules/addressactions/popups/PopupWindow.ts`: `close()` and the release of the window.
- The class names: `button-popup-appear-done` and the exit classes are read where FR-17 reads them
  (Q-31); no new Vivaldi class beyond `button-popup-appear-done`, noted in the compatibility of 8.3 and 8.4.

### Tests

New cases in the tests of the popup windows (`tests/modules/addressactions/popups/`), with fake timers and a
fake popup whose classes the test sets:

- `a closing asked while the popup appears presses the native button once at the end of the appearing`
  (AC-47): two `close()` calls with the appear classes, no press; the class `button-popup-appear-done` is
  set: one press sequence.
- `a held closing does not press a popup that has left` (AC-49): the popup is removed (and, in a second
  case, takes an exit class) before the end: no press.
- `a held closing presses at the limit when the appearing does not end` (AC-49): the timers advance to the
  limit: one press sequence.

AC-48 is the live scenario of AC-34, unchanged by name; it needs the full run of the Windows lab (T42 of the
earlier amendment moves to T46 below).

### Mapping

| Requirement or criterion | Where | Check |
|---|---|---|
| FR-21 | `PopupWindow.close()` and `AppearGate` | AC-47, AC-48 |
| FR-22 | the re-read in `close()` and the limit of `AppearGate` | AC-49 |

### Risks

- **The measured causes are not separated** (a synthetic press ignored, or cancelled by Vivaldi's own close at
  the blur): the held closing is right for both, but if Vivaldi closes the popup itself at the blur, the
  press at the end of the appearing finds no popup and does nothing (FR-22 a); a case the tests do not
  simulate and AC-48 would show.
- **A closing held while the user opens another popup**: the window closes the other one first, as `open()`
  does today; the held closing is released with the window.
- **The limit is shorter than the animation on a slow machine**: the press is sent at the limit and may meet
  the ignored phase again; the limit is one constant of 750 ms (Q-29), 2.5 times the longest appearing measured (304 ms), shared by every closer.

## Amendment of 2026-12-16 (second): a closing asked before the popup is found waits for it

### Approach

`AppearGate` already knows the time. It gains the moment the window opened (`opened()`, called by
`PopupWindow.open()` instead of the finding) and a second way to hold: `wait(release)`, a timer of the rest of
the limit, used when `close()` finds no popup (FR-23).

1. `PopupClosing.close()`: with no popup in the DOM it calls `gate.wait(release)`: one timer of
   `750 ms - (now - opened)`, no observer. A second `close()` finds the gate holding and does nothing.
2. When the timer ends with no popup: the gate is cleared and the window is released and closed WITHOUT a press
   (Q-32: a press with no popup would toggle the native button and open it).
3. `PopupWindow` tells `PopupClosing.found(popup)` when it engages the popup. If the gate is holding, it is
   cancelled and the rule of FR-21 applies: `request` holds a popup that appears (press once at the end or at
   the limit counted from the opening), and a popup that already appeared or does not animate is pressed at
   once through `#send`, which skips a popup that left.
4. `stop()` and the give-up of the window call `now()` as before, which cancels the gate.

### Files

`popups/AppearGate.ts` (`opened`, `wait`, the limit counted from the opening), `popups/PopupClosing.ts`
(`found`, the null branch of `close`), `popups/PopupWindow.ts` (`opened()` and `found()` calls). The fake
`PopupScene.show()` takes the classes of the popup so that a test finds it already appearing, as Vivaldi
inserts it.

### Tests

- `a closing asked before the popup is found presses once after it appears` (AC-50): two `close()` calls before
  the popup exists: no press; the popup is found with the appear classes: no press; `button-popup-appear-done`:
  one press.
- `a closing asked before the popup is found does not press when the popup never comes` (AC-50): the timer is
  the rest of the limit; it ends: no press, the window is closed.
- Two extra cases: a popup found already appeared is pressed at once; `stop()` while held presses once and
  leaves no timer or listener.

### Mapping

| Requirement or criterion | Where | Check |
|---|---|---|
| FR-23 | `AppearGate.wait`, `PopupClosing.close` and `found` | AC-50 |

### Risks

- **The window stays "open" for up to 750 ms after a closing that finds no popup** (a window that claims the
  place calls `close()` on the previous one, which is then held until the limit). The popup it holds never
  appeared, so nothing is visible; the mediator test now shows the popup first.
- **The trace shows one case**: the isolated runs do not reproduce the focus on the webview; AC-48 and the
  info icon scenario in the full run remain the check.
