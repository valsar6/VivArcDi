# 080 Address field popups float above the sidebar: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-11-29 |
| Spec | [spec.md](spec.md) |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Option A only (Q-1): two
style steps and, only if the lab shows the loss, one small script (Q-4). Option B (re-parenting) is not
designed here.

## Approach

```text
step 1  .SiteInfoButton  visibility: hidden        (icon gone, still clickable by NativeClick)
          .button-popup  visibility: visible       (popup child shown again)         FR-1, AC-1
step 2  :has(tab bar field .button-popup)
          #tabs-container, #main, .inner  overflow: visible   (both axes)            FR-2, AC-2
        no popup: column-scroll.scss untouched                                       FR-4, AC-3
step 4  narrow bar: only the site-controls button, centred in the field                  FR-7, AC-11
step 5  hover-expand clip: column-scroll beats Vivaldi's overflow: clip                  FR-8, AC-12
step 3  (only if AC-8 fails on the lab)
          PopupScrollKeeper saves scrollTop and puts it back after the popup closes  FR-5, AC-10
```

All of it is in `src/styles/address-actions.scss` (already listed in `src/config.json` `styles`) and, for
step 3, in one class of `src/modules/addressactions/`. No new module, no new config entry.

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

## Step 2: release the overflow while a popup is open (FR-2, FR-3, FR-4)

New tokens in `src/styles/_tokens.scss`, next to `$address-site-info` (line 344):

| Token | Value |
|---|---|
| `$address-popup` | `':is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .button-popup'` |
| `$popup-clippers` | `'#tabs-container, #main, .inner'` |

In `src/styles/address-actions.scss`:

```scss
#{$root} :is(#{$popup-clippers}):has(#{$address-popup}) {
  overflow: visible;
}
```

- **Both axes.** `overflow: visible` (the shorthand), never `overflow-x` alone: a `visible` on one axis
  computes to `auto` when the other is not `visible` (spec, "A constraint found while writing"). While the
  popup is open `#tabs-container` is no longer a scroll container; that is the cost of A and the reason for
  FR-5.
- **Only ancestors of the popup.** `:has(#{$address-popup})` limits the rule to the elements that contain a
  popup of the tab bar address field, so the other `.inner` elements of Vivaldi are not touched, and a
  popup of the main toolbar, of extensions or of downloads never matches (FR-6, which are direct children
  of `#browser` in the cases measured).
- **Specificity.** The rule is `#browser[data-vivarcdi-active] :is(...)`: 2 ids (the `:is` takes its most
  specific argument, `#tabs-container`) and 4 classes or attributes (root attribute plus the 3 of the
  `:has` argument, whose `:is(.a, .b)` counts once). The column-scroll rule
  `#browser[data-vivarcdi-active] #tabs-container[data-vivarcdi-column-scroll]` has 2 ids and 2
  attributes, so ours wins without `!important`. Vivaldi's own rules are ids at most plus classes below
  that.
- **Start with three, add on measure.** FR-2 names `#tabs-container`, `div.inner` and `#main`. The
  experiment of the spec also released `.tabbar-wrapper` and `#tabs-tabbar-container`. T5 starts with the
  three; if `site info popup floats above the page` still sees a clip, it adds the missing ancestor to
  `$popup-clippers`, walking up from the popup on the lab, and records which one it was in the commit.
- **FR-3.** `.tab-strip` already has `overflow: visible !important` (`src/styles/column-scroll.scss:15-17`)
  and the sidebar has its own width, so releasing the clip must not change their rects. The scenarios
  measure it. With a list long enough to scroll, the loss of the scroll offset does move `.tab-strip`; that
  is FR-5, tested by AC-8, and not part of AC-5 and AC-6, which use a list that fits.
- **FR-4, AC-3.** `src/styles/column-scroll.scss` is not edited. With no popup nothing matches `:has`, so
  `overflow: hidden auto` stays.
- **Compact mode.** `#tabs-container` and `.toolbar-tabbar-before` carry `container-type: inline-size`
  there (`src/styles/compact-breaking-wave.scss:11-13`, `:15-18`). That gives them layout and inline-size
  containment, which makes them containing blocks for positioned descendants but does not clip. T7
  measures it; if the popup is cut or mispositioned, the follow-up is the spec of option B (Q-1), not a
  change here.

## Step 4: the narrow bar shows only the site-controls button (FR-7, AC-11; Q-7)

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
#{$root} #tabs-tabbar-container.tabs-hover-expand:is(.left, .right) > #tabs-container#{$column-scroll}:not(:has(#{$address-popup})) {
  overflow: hidden auto;
}
```

Specificity: 3 ids (`#browser`, `#tabs-tabbar-container`, `#tabs-container`) and 7 classes or attributes
(root attribute, `.tabs-hover-expand`, `:is(.left, .right)`, the column-scroll attribute, and the 3 of
the `:has` argument, counted by its most specific branch), above Vivaldi's 3 ids and 4 classes. The
`:not(:has(popup))` keeps the step 2 release effective: while a popup is open the rule does not match and
the step 2 rule (`overflow: visible`) wins as before. `$address-popup` lives in `_tokens.scss`, which
`column-scroll.scss` already uses.

## Step 3: keep the scroll offset (conditional, FR-5, AC-8, AC-10)

Built only if `tab list keeps its scroll after a popup closes` is red with steps 1 and 2 in place (task
T6). Decision of Tore (Q-4).

**`PopupScrollKeeper`** (`src/modules/addressactions/PopupScrollKeeper.ts`): it follows the scroll offset of
the column while no popup is open and puts it back when the popup goes.

```ts
export interface PopupScrollKeeperOptions {
  container: () => HTMLElement | null;
  popup: string;
  frame: FrameTask;
}

export class PopupScrollKeeper {
  constructor(options: PopupScrollKeeperOptions);
  public start(): void;
  public stop(): void;
}
```

- `container` returns the `tabsContainer` element (`selectors.get('tabsContainer')`); `popup` is the new
  selector key `addressPopup`, value `:is(.toolbar-tabbar-before, .toolbar-tabbar-after)
  .UrlBar-AddressField .button-popup`, added to `src/selectors/8.1.json` and to
  `tests/live/selector-states.json` (a popup exists only while open, so T6 follows the convention the file
  already has for selectors that match nothing in the default state).
- It stores `top`, the last `scrollTop` seen. A `scroll` listener on the container updates `top` only when
  `container.querySelector(popup)` is `null`: when the popup is open the browser resets the offset because
  the element is not a scroll container, and that reset must not overwrite `top`. Reading `scrollTop` in a
  `MutationObserver` callback would force a style recalculation that already applies the `:has` rule, so
  the offset is never read at open time.
- A `MutationObserver` (`childList`, `subtree`) on the container notices that the popup was removed (it was
  present at the previous call and is not now) and asks `frame.request()`; the frame callback sets
  `container.scrollTop = top`. One frame after the close, because Vivaldi and the browser lay out the
  restored `overflow` first.
- `stop()` disconnects the observer, removes the listener and cancels the frame. Logging: none in the normal
  path; `logger.debug` is not used.
- Started and stopped by `AddressActions` (`src/modules/addressactions/AddressActions.ts`): built in
  `start` after the bar, `stop()` in `stop()`, set to `null` with the others. It runs in private windows like
  the module (`privateWindows = 'allowed'`) and stores nothing.

If the lab shows the offset survives, T6 is closed as "not needed", with the measured values in the commit
of T5, and neither `PopupScrollKeeper`, its selector key nor AC-10 are built (AC-10 is then marked
`n/a` in the spec by the lead).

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
With a popup open the only ancestors with non-visible overflow are `#browser` (clip), `body` and `html`;
`#tabs-container`, `#main` and `.inner` are released by the T5 rule `#{$root} :is(#{$popup-clippers}):has(#{$address-popup}) { overflow: visible; }`.

Notes for T5 and T7:

- T5: do not rely on `#tabs-container`'s `container-type` alone; `contain` stays none, and in compact only
  `overflow` clips.
- T7: a probe cannot write preferences; set the placements through the lab profile `Preferences.json`.
- Not verified: Escape, hover expand of the compact bar, a real mouse click on the bookmark button, the fix
  itself, a private window.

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
| AC-2 | `popup open releases the sidebar overflow only with has button-popup` | same |
| AC-3 | `no popup keeps the tab list scroll rule` | same |
| AC-11 | `narrow address field shows only the site controls button inside the field` | `tests/styles/AddressActions.test.ts` |
| AC-11 | `address actions narrow rules start from the narrow tab bar` | same |
| AC-12 | `column scroll beats the hover expand clip with no popup open` | `tests/styles/ColumnScroll.test.ts` |
| AC-12 | `column scroll hover rule yields to the popup release` | same |
| AC-10 | `popup scroll keeper restores the tab list scroll after the popup closes` | `tests/modules/addressactions/PopupScrollKeeper.test.ts` (only if T6 runs) |

What each asserts:

- **AC-1** (replaces `address actions collapse the native icon without display none`). The rule of the
  `.SiteInfoButton` wrapper has `width: 0` and `visibility: hidden`, has neither `overflow: hidden` nor
  `opacity`; a rule whose selector ends in `.SiteInfoButton .button-popup` has `visibility: visible`; no
  rule of the file has `display: none`; every selector starts from the root (the existing test
  `address actions rules all start from the root` still holds).
- **AC-2**. A rule exists whose selector contains `:has(` and `.button-popup` and starts from the root;
  its body is `overflow: visible`; no rule that sets `overflow: visible` on `#tabs-container`, `#main` or
  `.inner` lacks the `:has(` (the release is never unconditional); the body does not use `overflow-x`
  alone.
- **AC-3**. The compiled `column-scroll.scss` still has the rule on `#tabs-container` with the column-scroll
  mark and `overflow: hidden auto`, and it contains no `:has(`; `address-actions.scss` has no rule on
  `#tabs-container` without `:has(`.
- **AC-11, first test.** In the compiled `address-actions.scss`, a rule whose selector contains
  `#tabs-tabbar-container.narrow` hides the copy-link button (`display: none`) and positions the group
  inside the field (centred); no narrow rule hides the site-controls button.
- **AC-11, second test.** Every rule whose selector mentions `.narrow` starts with the root and contains
  `$narrow-tab-bar` as written (`#tabs-tabbar-container.narrow`).
- **AC-12, first test.** A fixture string holds Vivaldi's selector `#browser #tabs-tabbar-container.left.tabs-hover-expand > #tabs-container:not(:has(:is(.button-popup,.menu,.OmniDropdown,.UrlBar-AddressField:focus-within,.UrlBar-SearchField:focus-within)))`;
  a small specificity function (ids, then classes, attributes and pseudo-classes, `:is`, `:not` and
  `:has` counted by their most specific argument) shows that the compiled hover rule of `column-scroll.scss`
  has `overflow: hidden auto` and a specificity above the fixture.
- **AC-12, second test.** The hover rule contains `:not(:has(` with the popup token, so it does not match
  while a popup is open (the step 2 rule keeps applying).
- **AC-10** (T6). A fake container (an object with `scrollTop` and listeners as in the other fakes of
  `tests/modules/addressactions/fakes.ts`), a fake `MutationObserver` and a `FrameTask` with a manual
  scheduler: scroll to 200 with no popup; add the popup, fire the reset to 0, remove the popup, run the
  frame: `scrollTop` is 200. A second case: a `scroll` event while the popup is open does not change the
  saved value.

### Live, `tests/live/scenarios/` (all `spec: '080'`)

| AC | Scenario | File |
|---|---|---|
| AC-4 | `site info popup floats above the page` | `site-info-popup-floats-above-the-page.live.ts` |
| AC-5 | `site info popup keeps the sidebar still` | `site-info-popup-keeps-the-sidebar-still.live.ts` |
| AC-6 | `bookmark popup floats above the page` | `bookmark-popup-floats-above-the-page.live.ts` |
| AC-7 | `tab list still scrolls with no popup` | `tab-list-still-scrolls-with-no-popup.live.ts` |
| AC-8 | `tab list keeps its scroll after a popup closes` | `tab-list-keeps-its-scroll-after-a-popup-closes.live.ts` |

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
```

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

- **AC-4**: in the placement, the site-controls button opens the popup; `elementFromPoint` at the centre
  of the popup rect returns the popup or a descendant (it is visible, not clipped to nothing as at
  `y=-85` in a zero-width box); the popup rect lies inside the window; no ancestor has `opacity` 0 or
  `display` none and `visibility` is read on the popup itself. `reachesPage` is not used: the popup is 330 px
  wide in a 360 px sidebar and never passes its edge (spec Q-6, Tore, 2026-11-29). After T1 the popup sits at
  x 51..381, y 172..225 (330x53) on the lab page.
- **AC-5**: `sidebarRects` before and after `openSiteInfo`, equal within `TOLERANCE`; the list is the one
  of the lab, which fits.
- **AC-6**: the same for `openBookmark` (`reachesPage` stays for this popup, which does go beyond the column): `reachesPage` true and the rects equal. The scenario runs the
  placement loop over the placements whose `HAS_BOOKMARK_POPUP` flag is true (left and right) and skips
  compact, where the native button is 0x0 and no popup opens (Tore, 2026-11-29). The flag is typed per
  placement, so adding a placement forces the choice; the skipped placement is not an error and not a pass
  of a check, and `inPlacement` is not called for it in this scenario.
- **AC-7** (left, right and compact, Q-7): `openTabs(driver)` of `column.ts` (40 tabs), check `box.scrollHeight > box.clientHeight` and
  that setting `scrollTop = 120` reads back 120 (it scrolls) with no popup; closes the tabs after, as the
  other `column.ts` scenarios do.
- **AC-8** (left, right and compact; the early return that skipped it silently is removed, Q-7): `openTabs`, set `scrollTop = 60` (the address field lives in the scrolling column, and above about 84 px the site-controls button leaves the view and cannot be clicked; Tore accepted this for now, 2026-11-29), `openSiteInfo`, `closePopup`, wait one frame and 300 ms,
  `scrollTop` is 200 within 1 px. Run it also with the bookmark popup, in the placements with `HAS_BOOKMARK_POPUP` true. This is the scenario that decides
  whether T6 is needed.

- **AC-11**: `site controls button is reachable in the narrow bar` (`site-controls-button-is-reachable-in-the-narrow-bar.live.ts`), in compact: `elementFromPoint` at the centre of the site-controls button returns the button, its rect lies inside the field rect, and the copy-link button has no box (`display: none`).
- **AC-12**: `tab list scrolls in the compact bar` (`tab-list-scrolls-in-the-compact-bar.live.ts`) runs the bodies of `tab list still scrolls with no popup` and `tab list keeps its scroll after a popup closes` in compact, with `scrollTop = 120` reading back 120 and `scrollHeight > clientHeight`.

AC-9 is `manual`: see T9. It now also asks to hover the compact bar, click site controls and scroll the list
in compact.

## Risks

- **The popup shrinks in the zero-width wrapper** (step 1): handled by the `width` note above.
- **The `#tabs-container` scroll offset is lost** (step 2): the reason for step 3.
- **A first click on the bookmark button shows no popup** (spec, "Not verified"): the helper retries once;
  if it is a Vivaldi behavior independent of this spec the scenario message says so and Tore decides.
- **Taller list while the popup is open**: with `overflow: visible` a list longer than the sidebar
  spills below the column for the time the popup is open, and `#browser` clips it at the window edge. The
  scenarios do not assert it; T9 asks Tore to look at it.
- **Placement preference values** are unverified (T2).
