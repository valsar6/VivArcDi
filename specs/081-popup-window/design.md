# 081 PopupWindow: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-11-30 (D-1 to D-6 answered; Escape is the second iteration). Spec amendment D-3 of 2026-11-30 included. Amendment of 2026-11-30 (lab defects: D-6 close button in `#browser`, detached release, scroll follow), approved by Tore 2026-11-30. Amendment of 2026-11-30 (R-3: close when the page takes the focus, T20), decided by Tore 2026-11-30 |
| Amendment | 2026-12-07 (issue #453, the site popup on `#browser`; T21 to T26): approved by Tore, 2026-12-07 |
| Revision | 2026-12-07, second click and inline position (T27 to T32): approved by Tore, 2026-12-07 |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-11-30) |
| Amended by | [096 design](../096-site-controls-panel/design.md) (2026-12-08): the command of the site-controls button toggles the 096 panel; `SiteSettingsPopupWindow` is opened only by the info icon of 082, anchored to the address field. In the live scenarios the site window has no second click, and the extension shortcut is pinned first (`tests/live/scenarios/siteControls.ts`). |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Decisions already taken and
not reopened here: wrap the native popup (Q-2 = C), host a new `div` under `#app` (Q-3, not needed in v1: D-1 and D-2), the transform
wrapper for the extension popup (Q-4 = b, FR-10), absorb `FloatingPopup` in two steps (Q-1). The open design
questions are in [the last section](#open-design-questions).

## Approach

```text
AddressButton click
  -> AddressAction.run()                      the command, unchanged contract (FR-7)
       -> popupWindow.toggle(anchor)          anchor = the button element that was clicked
            PopupWindow (abstract, template method)
              open():  PopupWindows.claim(this)        one window at a time
                       reveal(anchor)                  hook: ask Vivaldi to show its popup (NativeClick)
                       watch for find()                hook: the native node appears
                       placer = createPlacer(node)     hook: how this popup is placed
                       placer.place(); observers re-place; attribute + animation
              close(): dismiss()                       hook: ask Vivaldi to close it
                       release()                       placer.release(), observers, attribute, listeners
```

New files, all in `src/modules/addressactions/popups/` (Q-10; moved to `src/shared/` only when a second
module needs them):

| File | Class | One responsibility |
|---|---|---|
| `PopupPlacement.ts` | `PopupPlacement` | Pure numbers: from an anchor rect, a size, a window size and the side, where the window goes |
| `ExtensionPopupTransform.ts` | `ExtensionPopupTransform` | Place a given node under a given anchor by `translate`, again when told, release (FR-10) |
| `PopupWindow.ts` | `PopupWindow` (abstract) | The lifecycle: open, close, toggle, observers, close rules, animation state, failure fallback |
| `PopupWindows.ts` | `PopupWindows` | The mediator: at most one open window |
| `SiteSettingsPopupWindow.ts` | `SiteSettingsPopupWindow` | The hooks for Vivaldi's site-info popup |
| `ExtensionSettingsPopupWindow.ts` | `ExtensionSettingsPopupWindow` | The hooks for the extension popup; composes `ExtensionPopupTransform` |
| `PopupCloseButton.ts` | `PopupCloseButton` | The small close control (D-6 = yes, v1), an overlay owned by the window |
| `PopupMarks.ts` | `markPlacement` (function) | Writes the flags of a placement on the popup node, for the animation rule |
| `PopupAnchorPress.ts` | `PopupAnchorPress` | Remembers a press on the button until its click or the end of the gesture (revision of 2026-12-07) |

Changed in T20: `PopupWindow.ts` (the `blur` listener), `PopupWindow.test.ts`.

Changed in T17 to T19: `PopupCloseButton.ts` and `PopupWindow.ts` (parent `#browser`, scroll listener), `ExtensionPopupTransform.ts` (release on a detached node), `address-actions.scss` and the three live scenarios named in the table below.

Changed in T16: `PopupWindow.ts` (timer), `ExtensionSettingsPopupWindow.ts` (`missingNotice`), `AddressActionSet.ts` (passes `context.notices`).

Changed files: `SiteControlsAction.ts`, `ExtensionShortcutAction.ts`, `AddressActionSet.ts`,
`AddressActions.ts`, `AddressButton.ts` (passes its element to `run`), `AddressAction.ts`,
`FloatingPopup.ts` (step 1: the bookmark popup only), `src/selectors/8.1.json`,
`src/styles/address-actions.scss`, `src/styles/_tokens.scss`.

## Classes

### PopupPlacement (pure)

```ts
export interface Rect { left: number; top: number; right: number; bottom: number }
export interface Size { width: number; height: number }
export type Side = 'start' | 'end';

export interface PlacementInput {
  anchor: Rect;
  size: Size;         // natural size of the popup
  window: Size;       // inner size of the browser window
  side: Side;         // 'end' when the sidebar is on the right
  gap?: number;       // default 4 (Q-7)
  margin?: number;    // default 8 (Q-7)
}

export interface Placement { left: number; top: number; maxHeight: number; flipped: boolean }

export class PopupPlacement {
  public static compute(input: PlacementInput): Placement;
}
```

Rules (Q-7): below the anchor with the gap; flipped above when there is not room below and more room above;
aligned to the start of the anchor (its end for `'end'`); clamped with the margin to the window;
`maxHeight` is the window minus twice the margin, and the content scrolls inside (case C-8). No DOM access.

### ExtensionPopupTransform (FR-10)

```ts
export interface TransformDependencies {
  node: HTMLElement | null;        // the popup node, given: no query inside
  anchor: () => Rect;              // where the shortcut is now
  window: () => Size;
  side?: Side;                     // 'end' when the sidebar is on the right; default 'start'
  placement?: typeof PopupPlacement;
}

export class ExtensionPopupTransform {
  constructor(dependencies: TransformDependencies);
  public place(): void;     // measure, compute, write `translate` only; nothing on a null or detached node
  public release(): void;   // restore `translate` as it was found, also on a detached node
}
```

Rules:

- It reads the node's rect, subtracts its own current offset to get Vivaldi's natural rect, asks
  `PopupPlacement.compute` for the target and writes `translate: <dx>px <dy>px` only. It never writes `left`,
  `top`, `--anchorPosition` or `transform` (the animation owns `transform`, so the two never fight).
- `place()` is called again by the owner after every Vivaldi rewrite: the offset is relative to Vivaldi's
  anchor (S-3), so it re-measures every time (AC-24: left 1134 to 934 lands within 1 px).
- At construction it records the `translate` the node had (`style.getPropertyValue('translate')`);
  `release()` puts that back, or removes the property, so the style is as found (AC-26) and a second open
  carries nothing over (AC-27).
- With a `null` node `place()` and `release()` do nothing and throw nothing; `place()` does nothing on a node that is no longer connected (AC-28).
- `release()` does NOT check `isConnected`: it writes on a detached node too, because Vivaldi detaches the node before `close()` releases the translate and reuses the same node on the next open; a node left with our `translate` would reopen with a stale offset (AC-40). The only guard is the null node.
- No selectors, no observers, no timers: those belong to `ExtensionSettingsPopupWindow`.

### PopupWindow (abstract, template method)

```ts
export interface PopupWindowDependencies {
  document: Document;
  root: Node;                      // where to watch for the native popup
  windows: PopupWindows;
  logger: Logger;
  side: () => Side;
  watch?: SubtreeWatcher;           // finds the native node when the DOM changes
  watchAttributes?: SubtreeWatcher; // re-places after a Vivaldi rewrite; default `watchSubtree(['class', 'style'])`
  observeResize?: (target: Element, run: () => void) => () => void;
  timing?: FrameTiming;
  notices?: Pick<NoticeBoard, 'show'>;  // T16: the notice of the timeout
  wait?: PopupWait;                 // T16: replaceable timer, for tests
}

export abstract class PopupWindow {
  constructor(dependencies: PopupWindowDependencies);
  public toggle(anchor: HTMLElement): void;
  public open(anchor: HTMLElement): void;
  public close(): void;
  public isOpen(): boolean;
  public stop(): void;                              // close and forget (module stop)

  protected abstract get kind(): PopupKind;                           // 'site' | 'extension': the value of data-vivarcdi-popup
  protected get missingNotice(): string | null;                       // T16: text when no popup appears in time; null: no timer
  protected abstract reveal(anchor: HTMLElement): void;               // press the native button
  protected abstract find(): HTMLElement | null;                      // the native node, once shown
  protected abstract createPlacer(node: HTMLElement, anchor: HTMLElement): Placer;
  protected abstract dismiss(): void;                                 // ask Vivaldi to close it
}

export type PopupKind = 'site' | 'extension';
export interface PlacerFlags { flipped: boolean; tall: boolean }
export interface Placer { place(): void; release(): void; flags?(): PlacerFlags }   // flags() is optional
export const POPUP_WAIT_MS = 5000;   // T16: how long the window waits for the popup, AC-9 and AC-35
```

The base class does the same things for every tool: claims the mediator, calls `reveal`, watches `root` for
`find()` to return a node, then builds the placer and calls `place()`; observes the node, the anchor and the
`document.defaultView` resize with one `FrameTask` (at most one `place()` per frame, AC-5; a `MutationObserver`
on the node's `style` and `class` re-places after a Vivaldi rewrite); listens for a pointer press outside the node and the anchor and for the page taking the focus (`blur`, T20; v1: no Escape listener, see the
second iteration below) and for the node leaving the DOM; it creates a `PopupCloseButton` in `open()` and removes it in `release()`
(Vivaldi closed it: run `release`). `close()` calls `dismiss()` then `release()`; `release()` is idempotent
and removes every listener, observer, attribute and style (AC-6, NFR-2). Any exception in `reveal`, `find`,
`createPlacer` or `place` is caught, logged with `logger.error`, the window released, and the native popup
left as Vivaldi shows it (FR-9, AC-10): `reveal` was already the 078 behavior.

Attributes while engaged, all on the popup node and all removed in `release()` (`PopupWindow.ts`, `PopupMarks.ts`):

| Attribute | Value | Meaning |
|---|---|---|
| `data-vivarcdi-popup` | the `kind` of the window, `site` or `extension` | Marks the node as engaged |
| `data-vivarcdi-popup-state` | `entering`, `open`, `leaving` | The animation state |
| `data-vivarcdi-popup-flip` | present or absent | The window was flipped above the anchor (`Placer.flags().flipped`) |
| `data-vivarcdi-popup-tall` | present or absent | The popup is taller than `maxHeight`: fade only, no slide (C-8; `flags().tall`) |
| `data-vivarcdi-popup-side` | `end`, or absent | The sidebar is on the right (`dependencies.side()`), for the slide of C-5 |

`PopupMarks.markPlacement(node, flags, side)` writes the last three after every `place()`. The fifth hook is
`kind`, an abstract getter of the base class. `PopupWindowDependencies.watchAttributes` is optional: it
replaces the default `watchSubtree(['class', 'style'])` that re-places the window after a Vivaldi rewrite
(`watch` is the one that finds the node). The site placer reports `flags()`; the extension placer does not.

#### Follow a scroll of any container (T19, AC-41)

`open()` adds one listener `scroll` on `document`, in the capture phase (`scroll` does not bubble) and passive,
that asks the same `FrameTask` as the resize to place again; `release()` removes it with the same options (AC-6,
NFR-2). It is in the base class, so both windows follow; the close button is moved by the same `place()`.

#### Close when the page takes the focus (T20, FR-13, AC-43, AC-44)

Measured on the lab: a press on the page webview sends no `pointerdown` to `window.html`; the window gets `blur`
and the focus goes to the WEBVIEW, so `#onPress` cannot see it. `open()` adds a listener `blur` on
`document.defaultView` (the same `view` that carries `resize`), not capturing, and `release()` removes it
(`stops`); with no window open there is none (AC-43, AC-6, NFR-2). `FrameTask` is not used: this is not a
placement and one check per blur is enough.

```ts
readonly #onBlur = (): void => { /* defer one task, then #pageHasFocus() */ };
#pageHasFocus(): boolean;   // activeElement.tagName === 'WEBVIEW' and not inside the popup node or the anchor
```

Rules:

- The check runs after the blur, not in it: at `blur` time `document.activeElement` may not yet be the webview. It
  is deferred one task with the replaceable `wait` dependency (`wait.set(check, 0)`, the `PopupWait` of T16, so the
  test controls it); the handle is cleared in `release()` (a stop), so a close in between leaves nothing.
- `#pageHasFocus()` is true only when `document.activeElement` has `tagName` `WEBVIEW` and neither the popup
  node (`engaged.node.contains`) nor the anchor contains it: the webview of the extension popup lives inside the
  popup node and takes the focus when it opens, and it must not close the window (AC-44).
- When true it calls `close()`: the same path as the outside press, the close button and the timeout
  (`dismiss()` then `release()`), so all the stops run. When false nothing happens (focus on the popup, on the
  close button, on the anchor, or the window lost the focus to another application: `activeElement` is then
  not a `WEBVIEW`, or the check finds the focus unchanged).
- The listener does not look at `isTrusted`: a synthetic click of `nativeClick` neither blurs the window nor
  focuses a webview (AC-36 stays as it is); the real focus change is the signal.
- The `blur` of the window that is caused by Vivaldi moving the focus into the popup it just opened (extension
  popup webview) is the case of the second rule above; the test uses a webview inside the node.
- Log: nothing new in v1 (`logger.debug` is not needed); a failure in the check goes through `#guard` as the other
  listeners do.

#### Timeout when no popup appears (T16, AC-9, AC-35)

The base class starts a timer in `open()` right after `reveal()`, only when `missingNotice` is not `null`, and
clears it in `release()` and when `find()` returns the node. The wait is the named constant `POPUP_WAIT_MS = 5000`
(`PopupWindow.ts`), through the replaceable `wait` dependency (`PopupWait`: `{ set(run, ms): handle; clear(handle) }`,
default `setTimeout` and `clearTimeout`) so that tests do not wait. When it fires with no node: `close()` (which
releases and asks `dismiss()`), then `dependencies.notices.show(missingNotice, 'neutral')`. The extension window
returns `"This extension has no popup"`; the site window returns `null`. `notices` is the `context.notices` of the
module (`NoticeBoard`, `src/core/dom/Notices.ts`), passed by `AddressActionSet` to the extension window; the new
dependency is optional in the type and a missing board only skips the notice. The 078 fallback (the native button
is gone) is unchanged and shows no window and no timer.

### PopupCloseButton and PopupMarks (T15)

```ts
export const POPUP_CLOSE_ATTRIBUTE = 'data-vivarcdi-popup-close';
export interface CornerRect { top: number; right: number }

export class PopupCloseButton {
  constructor(parent: Element, close: () => void, stateAttribute: string);   // parent: `#browser`
  public place(rect: CornerRect): void;   // top right corner of the placed popup, inset 4 px, button 24 px
  public settle(): void;                  // state attribute to 'open'
  public remove(): void;                  // listener and element
}
```

The constructor appends a `button` (`type=button`, `aria-label="Close"`, `data-vivarcdi-popup-close`) to
`#browser` (the module root, as the toast; the implementer finds it as the toast does; it is NOT the body: the rule of the stylesheet is scoped to `#browser[data-vivarcdi-active]` and does not match a child of the body, and the unstyled button took 14 px of the flex row of the body), with the state `entering` in the shared attribute `data-vivarcdi-popup-state`; a click, which
the keyboard also raises on a `button`, calls `close`. It is created by the base class in `open()` and removed in
`release()`. `PopupMarks.ts` holds `markPlacement` and the three constants `POPUP_FLIP_ATTRIBUTE`,
`POPUP_SIDE_ATTRIBUTE` and `POPUP_TALL_ATTRIBUTE`, re-exported by `PopupWindow.ts`.

### PopupWindows (mediator)

```ts
export class PopupWindows {
  public claim(window: PopupWindow): void;   // closes the other open window first
  public free(window: PopupWindow): void;
}
```

### SiteSettingsPopupWindow

- `reveal`: `nativeClick` of the native site-info button (found with `selectors.get('siteInfoButton')`).
- `find`: the first match of `siteInfoPopup` that was not in the document when the window was asked to open
  (amendment of 2026-12-07, below).
- `createPlacer`: v1, in place (D-1 recommendation): the popup keeps its parent and is placed by the
  `--vivarcdi-popup-top/-left/-width` properties and the `data-vivarcdi-floating` attribute of 080, but the
  numbers come from `PopupPlacement` and the anchor rect, not from offsets measured at the moment of
  opening. The existing rule `#{$root} #{$address-popup}#{$floating-popup}` is reused, with the second selector of
  the amendment of 2026-12-07.
- `dismiss`: `nativeClick` of the native button again (Vivaldi toggles it).

### ExtensionSettingsPopupWindow

- `reveal`: `nativeClick` of the native toolbar button of the chosen extension (the 078 `find(id)`); when it
  is gone, the 078 fallback (`executeExtensionAction`) stays in `ExtensionShortcutAction` (AC-9: no popup,
  no window).
- `find`: `root.querySelector(selectors.get('extensionPopup'))` (`div.extension-popup`).
- `createPlacer`: `new ExtensionPopupTransform({ node, anchor: () => rectOf(anchor), window: () => size })`.
  The popup stays a root-level fixed element (S-2: no re-parenting). The CSS hides its arrow while
  `data-vivarcdi-popup="extension"` is on it (v1).
- `dismiss`: a synthetic outside press (`pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click`) on
  `selectors.get('tabStrip')` (`#tabs-container .tab-strip`; the lab measured that it closes the popup and
  Vivaldi removes the node, T2; verified again in T9, see D-3). Vivaldi does not close the extension
  popup on Escape (S-3); Escape is a second iteration (FR-11). The press goes to `#tabs-container .tab-strip`,
  the element measured to close the site, bookmark and extension popups (T2); on the page webview it does not
  close the site popup.

### Commands

`AddressAction.run()` becomes `run(anchor: HTMLElement): Promise<void> | void`. `AddressButton` calls
`action.run(this.#element)`. `SiteControlsAction(find, window)` calls `window.toggle(anchor)`;
`ExtensionShortcutAction` does when the extension has a popup (it finds the native button first as 078
does) and keeps the 078 fallback otherwise. AC-8 and AC-9 are tested on these two classes with a fake
`PopupWindow`. A `PopupWindow` constructed in `AddressActionSet` receives the shared `PopupWindows` mediator
created in `AddressActions.start()` and stopped in `AddressActions.stop()`.

## Host element and the real site popup (decided: D-1, D-2)

Decided by Tore on 2026-11-30: the real site popup stays in place with `position: fixed`; nothing is moved,
no `PopupHost` and no `app` selector in v1 ("the sidebar is not a limit for a placement relative to the
computed area"). The extension popup is a root-level fixed element and needs no host (S-2). The host of Q-3
is therefore not needed in v1. The evaluation is kept as history:

| Host | Clips? | What was measured | Verdict |
|---|---|---|---|
| In place (`.SiteInfoButton`, as 080) with `position: fixed` | Escapes the clipping as long as no ancestor makes a containing block | 080: hit 25 of 25; S-1 at 360, 480 and 680 px: visible, fixed rect equals the CSS values | CHOSEN (D-1); React keeps the node |
| `#app` | No | S-1/B: a test host was visible, unclipped, with pointer and focus | Measured tie; not needed |
| `#browser` | Clips non-fixed content | Same as `#app` | Tie; not needed |
| `#main` | Clips (`overflow: hidden`, 080) | Not measured | Not recommended |

The spike S-4 and `PopupHost` are cancelled (T3 and T10). If a case ever shows the in-place popup failing
(for example the 480 px case of #346), a new decision reopens it; moving a React node stays Q-2 option B.

## FloatingPopup absorbed in two steps (Q-1)

1. **Step 1, this spec.** `SiteSettingsPopupWindow` replaces `FloatingPopup` for the site-info popup. The
   selector `addressPopup` is split into `siteInfoPopup` and `bookmarkPopup`; `FloatingPopup` is given
   `bookmarkPopup`, so it serves only the native bookmark popup, which no command of ours opens. Its tests
   for the site popup move to `tests/modules/addressactions/popups/`; its behaviors (clamp, scroll reset) are
   those of `PopupPlacement` and the base class. The CSS rule `#{$floating-popup}` is shared.
2. **Step 2, a later spec.** A `BookmarkPopupWindow` replaces the last use and `FloatingPopup.ts` is deleted.

## Selectors (`src/selectors/8.1.json`, NFR-4)

| Key | Value | Note |
|---|---|---|
| `siteInfoPopup` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .SiteInfoButton > .button-popup, #browser > .SiteInfo.button-popup` | First part measured in T2 (`role=dialog`, class `SiteInfo`); second in #453 (bottom bar) |
| `bookmarkPopup` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .BookmarkButton-Button > .button-popup` | Measured in T2; told apart from the site popup by the parent wrapper |
| `extensionPopup` | `#browser > div.extension-popup` | Measured in T2: one child `webview.ignore-react-onclickoutside` |
| `sidebarEnd` | `#tabs-tabbar-container.right` | T9: the side of the windows is `end` when it matches, replacing the half-window guess on the button position |
| `tabStrip` | `#tabs-container .tab-strip` | Target of the synthetic outside press (T2), and the rectangle that AC-11 checks the site window stays clear of |

`extensionPopupArrow` is NOT a selector: the arrow is the pseudo-elements `::before` and `::after` of
`div.extension-popup` (border triangles at `left` = `--anchorPosition`). The v1 rule hides them with
`display: none` on both, in the stylesheet; measured: the popup rect is unchanged and its centre is still hit;
a click inside after hiding and the look are not tested (T9 and T13 look at them). Not measured: compact
mode, the sidebar on the right, private windows.

`tests/live/selector-states.json` and `SelectorCheck.test.ts` are updated for the new keys (they list the
state of each selector); `addressPopup` stays until step 2 removes it.

## Styles

`src/styles/address-actions.scss` (tokens in `_tokens.scss`):

```scss
$popup-enter: 120ms;
$popup-leave: 80ms;
$popup-slide: 4px;
$popup-close: '[data-vivarcdi-popup-close]';   // T15: the close button, a child of #browser (T17)
$popup-close-size: 24px;                      // T15: its width and height

[data-vivarcdi-popup] {
  transition: opacity $popup-enter ease-out, transform $popup-enter ease-out;
}
[data-vivarcdi-popup-state='entering'] { opacity: 0; transform: translateY(-$popup-slide); }
[data-vivarcdi-popup-state='leaving']  { opacity: 0; transform: translateY(-$popup-slide); transition-duration: $popup-leave; }
@media (prefers-reduced-motion: reduce) { [data-vivarcdi-popup] { transition: none; } }
[data-vivarcdi-popup='extension'] <the arrow selector> { display: none; }
```

Only `opacity` and `transform` are animated (AC-17). The slide follows the case: `translateY` up for a flip
and for the bottom bar (C-6), `translateX` for the right sidebar (C-5), none for C-8, chosen by the attributes
`data-vivarcdi-popup-flip`, `data-vivarcdi-popup-side` and `data-vivarcdi-popup-tall` (see PopupWindow), which set
the custom property `--vivarcdi-popup-from` that the `entering` and `leaving` states use as `transform`. Placement uses `translate` (extension) and the 080 custom
properties (site), never `transform`. The exit animation is best effort: Vivaldi may remove its node at
once, in which case there is nothing to animate (D-4).

## Amendment of 2026-12-07: the site popup on `#browser`

FR-14 to FR-16, AC-46 to AC-49 (issue #453). The same window takes a node with another parent; no new class and no
change to `PopupPlacement` or the placer. Nothing is moved (D-1). `PopupWindow` was unchanged in this first version
(T21 to T24); the [revision](#revision-of-2026-12-07-second-click-and-inline-position) changes it.

### Lookup (AC-46, AC-48)

The selector gets a second part (table "Selectors"). It is a list, so every user must pass it whole to
`querySelector` or `querySelectorAll` and never append to it. `selector-states.json` is unchanged.

A popup already open can match before ours appears, so the window needs all the matches, not the first:

```ts
export interface SiteSettingsParts {
  button: () => HTMLElement | null;
  popups: () => readonly HTMLElement[];   // replaces popup()
}
```

- `AddressActionSet.#buildSiteWindow`: `popups` is `Array.from(root.querySelectorAll(siteInfoPopup))`.
- `SiteSettingsPopupWindow.reveal()`: remember the set of `popups()`, then press the native button.
- `find()`: the first of `popups()` that is not in that set, else `null`.
- `releaseContent()`: forget the set. `dismiss()` is unchanged.

No placement is read: the rule holds for every bar, the top included (Q-13). No new log line or user text.

### Style (AC-47)

One rule, two selectors, in `address-actions.scss`; the new token sits next to `$address-popup` in `_tokens.scss`:

```scss
$root-site-popup: '> .SiteInfo.button-popup';

#{$root} #{$address-popup}#{$floating-popup},
#{$root} #{$root-site-popup}#{$floating-popup} { ... }   // the declarations of today
```

Only a node with the mark `data-vivarcdi-floating` is styled, so the main toolbar's popup stays native.

### Tests

| AC | Test or scenario (verbatim) | File |
|---|---|---|
| AC-46 | `site info popup selector matches the address field and the browser root` | `tests/live/SelectorCheck.test.ts` (the exact value of `siteInfoPopup` in `8.1.json`) |
| AC-47 | `floating popup rule reaches a site popup on the browser root` | `tests/styles/AddressActions.test.ts` (the second selector under the root, and the mark on every part) |
| AC-48 | `site popup window leaves a popup that was open before it` | `SiteSettingsPopupWindow.test.ts` (an old node and a new one: only the new one is marked and placed; the old one alone: nothing is) |
| AC-49 | `site window at the bottom bar stays on a click inside and closes in each way` | `site-window-at-the-bottom-bar-stays-on-a-click-inside-and-closes-in-each-way.live.ts`, `spec: '081'` |
| AC-18 | `popup window is placed for the right, compact and bottom bars` | unchanged |
| AC-20 | manual | T26 |

The AC-49 scenario uses `withAddressInTabBar`, `atPosition(driver, 'bottom', ...)`, `openWindow(driver, 'site')`
and, after each way to close, `expectGone`: `clickOutside(driver, 'strip')`, `clickInPage`, `clickCloseButton`, and a
second `driver.click(SITE_SHORTCUT)`. For the click inside it clicks a part of the popup that is not a control, chosen
from the DOM of the lab. `clickInPage` comes from e7fd846c.

### Risks of the first version, after the lab

- Resolved by the revision: Vivaldi does keep `bottom` and `left` inline on a popup of `#browser`.
- Resolved by the revision: Vivaldi does remove the popup on the press on our button, at every bar position.
- Still open: a resize with the window open at the bottom has no criterion. The lab saw our `!important` position
  follow resizes.
- Still open: if the tab bar's own popup is already open at the request, the press closes it and nothing is taken; the
  window then holds no node and its next close presses the button again. Expected only after a failed window (FR-9).

### Branch and version

`fix/bottom-bar-popup` from `origin/main`, patch bump (merged as #467, 0.82.1).

## Revision of 2026-12-07: second click and inline position

Approved by Tore on 2026-12-07. FR-17, FR-18, AC-50 to AC-53.

### Second click (AC-51, AC-52)

A new class in `popups/PopupAnchorPress.ts`, owned by `PopupWindow`:

```ts
export class PopupAnchorPress {
  constructor(document: Document, timers: Timers = systemTimers);
  public remember(): void;   // a trusted press on the anchor; replaces one still pending
  public consume(): boolean; // true when a press is pending; forgets it and removes its listeners
}
```

While a press is pending it listens on `document`, in the capture phase, and ignores untrusted events:

| Event | Effect | Case |
|---|---|---|
| `pointerup`, `pointercancel` | Forget after one task (`timers.set(forget, 0)`) | The click is dispatched in the task of the release, so it still finds the press; a drag away gets no click and is forgotten |
| `keydown` | Forget at once | Enter or Space on the button is never swallowed, also if the release was lost |
| `pointerdown` | Forget at once | A new gesture, if the release was lost |

`remember()` is called during a `pointerdown`; a listener added during a dispatch does not receive that event.

Changes to `PopupWindow`:

```ts
public toggle(anchor: HTMLElement): void {
  const pressed = this.#anchorPress.consume();
  if (this.isOpen()) this.close();
  else if (!pressed) this.open(anchor);
}
```

- `#onPress` (`PopupWindow.ts:199-208`): for a trusted press inside the anchor call `remember()`; otherwise, outside
  the popup node too, `close()` as today.
- `#release()` does NOT forget the press: the watcher releases the window between the press and the click, which is
  the case to cover.
- `stop()` calls `consume()` before `close()`, so a stopped module leaves no listener (AC-6).
- `open()` does not consume: `AddressEditPopupWindow` and the info button of
  [082](../082-address-edit-popup/spec.md) behave as today. A press on the address field is remembered and forgotten
  at its release.
- If Vivaldi leaves the popup in place, the window is still open at the click and `close()` runs as before.
- `PopupWindow.ts` is at the `max-lines` limit of ESLint: move the body of `#listen` to
  `followPlacement(engaged, anchor, request, dependencies)` in `PopupWindowParts.ts`, with no change of behavior.
- No new log line or user text.

The prototype proved the idea (remember the press, consume it in `toggle`); the three clearing events above are
design and are checked by AC-52 and by the lab run (T31).

### Inline position (AC-50)

A second rule in `address-actions.scss`, after the shared one, only for the marked popup on `#browser`:

```scss
#{$root} #{$root-site-popup}#{$floating-popup} {
  top: var(--vivarcdi-popup-top) !important;
  left: var(--vivarcdi-popup-left) !important;
  right: auto !important;
  inset-block-end: auto !important;
}
```

`inset-block-end` is the bottom edge, as in the shared rule: with the four physical names Stylelint asks for the
`inset` shorthand (`declaration-block-no-redundant-longhand-properties`). The lab verified `bottom`; T31 checks this
spelling. Nothing is written to Vivaldi's inline style, and `release()` is unchanged: without the mark the rule no
longer applies.

The existing test `floating popup rule fixes the popup and clears its margin` expects one rule with the mark
(`tests/styles/AddressActions.test.ts:73-85`). It keeps its name and picks the shared rule, the one that includes
`.UrlBar-AddressField .button-popup`.

### Live scenarios (AC-49, AC-53)

- `site-window-at-the-bottom-bar-...live.ts`: remove `, [tabindex]:not([role="dialog"])` from `CONTROLS`.
- `both-popup-windows-close-...live.ts`: a fourth way, `a second click of its button`, on `anchorCss(kind)`. A `Way`
  receives the kind too.
- In both, the second click is followed by `afterOpen(driver)` before `expectGone`: the new popup appeared 25 to 29 ms
  after the click, and a check in that gap would pass.

### Tests of the revision

| AC | Test or scenario (verbatim) | File |
|---|---|---|
| AC-50 | `root site popup rule overrides the inline position of Vivaldi` | `tests/styles/AddressActions.test.ts` (the four declarations on the `#browser` rule; none `!important` on the address field) |
| AC-51 | `popup window stays closed on the click of the press that closed it` | `PopupWindow.test.ts` (press on the anchor, node removed, watcher fires, `toggle`: no reveal, no dismiss; the next `toggle` opens) |
| AC-52 | `popup window opens on a later activation after a press with no click` | `PopupWindow.test.ts` (release elsewhere and timer, `pointercancel`, `keydown`, new `pointerdown`; each then opens, with no listener left) |
| AC-53 | `both popup windows close by outside click and by the close button` | the scenario of AC-33 |
| AC-49 | `site window at the bottom bar stays on a click inside and closes in each way` | its scenario, corrected |

`popups/fakes.ts` gets a `fire(type, event)` on `FakeDocument` for the events other than `pointerdown`.

AC-18 stays red at `[bottom]` on the extension step (spec, Q-14): do not change that scenario or the narrow rule here.

### Branch and version of the revision

`fix/453-second-click-and-placement` from `origin/main`, patch bump (0.82.1 to 0.82.2 at the time of writing).

## Module option and config

No new option, no change to `src/config.json`: the windows are part of the `address-actions` module and
are on while the buttons are on. A failure falls back to the native popup (FR-9), so no switch is needed.

## Tests

Layout: `tests/modules/addressactions/popups/` with `PopupPlacement.test.ts`,
`ExtensionPopupTransform.test.ts`, `PopupWindow.test.ts` (with a minimal concrete subclass in `fakes.ts`),
`PopupWindows.test.ts`, `SiteSettingsPopupWindow.test.ts`, `ExtensionSettingsPopupWindow.test.ts`; the
existing `SiteControlsAction.test.ts`, `ExtensionShortcutAction.test.ts` and `AddressActions.test.ts` are
extended; `tests/styles/AddressActions.test.ts` for the animation rule. Fakes follow
`tests/modules/addressactions/fakes.ts` (`FakeElement`, `FakeTabs`, a fake `Logger`).

| AC | Test (verbatim) | File |
|---|---|---|
| AC-1 | `popup window is abstract and both concrete windows extend it` | `PopupWindow.test.ts` |
| AC-2 | `popup placement puts the window below the anchor` | `PopupPlacement.test.ts` |
| AC-3 | `popup placement flips above and clamps in the window` | `PopupPlacement.test.ts` |
| AC-4 | `popup placement aligns to the end for a sidebar on the right` | `PopupPlacement.test.ts` |
| AC-5 | `popup window places again on resize in one frame` | `PopupWindow.test.ts` |
| AC-6 | `popup window close leaves nothing behind` | `PopupWindow.test.ts` |
| AC-7 | `popup window closes on outside press, second click and a second window` | `PopupWindow.test.ts` |
| AC-8 | `address actions open their popup window with the button as anchor` | `SiteControlsAction.test.ts` |
| AC-9 | `extension shortcut without a popup shows no popup window` | `ExtensionShortcutAction.test.ts` (the 5 s timeout and its notice are AC-35) |
| AC-10 | `popup window failure logs and falls back to the native popup` | `PopupWindow.test.ts` |
| AC-30 | Second iteration, not in v1: `popup window closes on escape from a document listener and returns the focus` | `PopupWindow.test.ts` |
| AC-31 | Second iteration, not in v1: `popup window ignores escape when no window is open` | `PopupWindow.test.ts` |
| AC-32 | `extension popup window closes by a synthetic outside press on request` | `ExtensionSettingsPopupWindow.test.ts` |
| AC-34 | `popup close button closes its window and is reachable by keyboard` | `PopupCloseButton.test.ts` |
| AC-36 | `popup window ignores the synthetic presses of its own native click` | `PopupWindow.test.ts` (an untrusted `pointerdown` does not close; measured on the lab in T9) |
| AC-43 | `popup window closes when the page takes the focus` | `PopupWindow.test.ts` (a `blur` on the fake window, then `activeElement` a `WEBVIEW` outside the node: closed after the deferred check, the listener gone after close; no `blur` listener while closed) |
| AC-44 | `popup window stays open on a blur that does not give the focus to the page` | `PopupWindow.test.ts` (blur with the focus on the popup node, a `WEBVIEW` inside it, the close button, the anchor, or no webview at all: still open) |
| AC-37 | `site popup window caps its height to the room below the button` | `SiteSettingsPopupWindow.test.ts` (the property, the flip, the 120 px floor) and `tests/styles/AddressActions.test.ts` (the `min()` rule) |
| AC-17 | `popup window animates opacity and transform only and honors reduced motion` | `tests/styles/AddressActions.test.ts` |
| AC-38 | `popup close button style rule matches where the button is inserted` | `tests/styles/AddressActions.test.ts` (the selector of the rule against the parent that `PopupCloseButton` uses, and `position: fixed`) |
| AC-40 | `extension popup transform releases a detached node and reopens clean` | `ExtensionPopupTransform.test.ts` (a node with `isConnected` false: release removes our translate; the same node placed again starts clean) |
| AC-41 | `popup window places again when any container scrolls` | `PopupWindow.test.ts` (a `scroll` event on the fake document, capture and passive, causes one new placement per frame, and the listener is gone after close) |
| AC-35 | `popup window closes and notifies when no popup appears within 5 seconds` | `PopupWindow.test.ts` (with a fake `wait` and a fake notice board; a case that the timer is cleared when the popup appears in time) |
| AC-22 | `extension popup window writes only translate and not left or top` | `ExtensionSettingsPopupWindow.test.ts` |
| AC-23 | `extension popup transform places by translate and never writes left top or anchor position` | `ExtensionPopupTransform.test.ts` |
| AC-24 | `extension popup transform places again after a Vivaldi rewrite within 1 px` | `ExtensionPopupTransform.test.ts` |
| AC-25 | `extension popup transform clamps inside the window` | `ExtensionPopupTransform.test.ts` |
| AC-26 | `extension popup transform release leaves the node style as found` | `ExtensionPopupTransform.test.ts` |
| AC-27 | `extension popup transform second open leaves nothing from the first` | `ExtensionPopupTransform.test.ts` |
| AC-28 | `extension popup transform without a node does nothing and throws nothing` | `ExtensionPopupTransform.test.ts` (null node, and `place` on a detached node) |

AC-24 uses the numbers of the spike: a node with a Vivaldi `left` of 1134 that becomes 934, the anchor at the
same rect, and the expectation that `node rect + translate` equals the target within 1 px both times.
AC-8 is asserted for the site action in `SiteControlsAction.test.ts` and for the extension action in
`ExtensionShortcutAction.test.ts` under the same name (the name is the check; the two files each carry it).

### Live scenarios (`tests/live/scenarios/`, `spec: '081'`)

The helpers of `addressPopups.ts` (placements, `rectOf`, `hiddenReason`, `openSiteInfo`) are reused.

| AC | Scenario name (verbatim) | File |
|---|---|---|
| AC-11 | `site settings window opens under its button and clear of the tab strip` | `site-settings-window-opens-under-its-button-and-clear-of-the-tab-strip.live.ts` (renamed from `...-outside-the-sidebar.live.ts`; the check is no point inside the rect of `#tabs-container .tab-strip`, not the absence of a sidebar ancestor) |
| AC-12 | `extension popup opens under its shortcut` | `extension-popup-opens-under-its-shortcut.live.ts` |
| AC-13 | `popup window keeps the sidebar still` | `popup-window-keeps-the-sidebar-still.live.ts` |
| AC-14 | `popup window closes and leaves #browser as it was` | `popup-window-closes-and-leaves-browser-as-it-was.live.ts` |
| AC-15 | `large extension popup stays inside the window` | `large-extension-popup-stays-inside-the-window.live.ts` |
| AC-16 | `site settings window is visible with a narrow bar` | `site-settings-window-is-visible-with-a-narrow-bar.live.ts` |
| AC-18 | `popup window is placed for the right, compact and bottom bars` | `popup-window-is-placed-for-the-right-compact-and-bottom-bars.live.ts` |
| AC-19 | `popup window follows a resized browser window` | `popup-window-follows-a-resized-browser-window.live.ts` |
| AC-33 | `both popup windows close by outside click and by the close button` | `both-popup-windows-close-by-outside-click-and-by-the-close-button.live.ts` |
| AC-21 | `extension popup follows its shortcut and leaves no style` | `extension-popup-follows-its-shortcut-and-leaves-no-style.live.ts`; corrected: resize to 900 by 780 (at 900 by 640 the clamp of AC-25 raises the popup), `transform` compared with its value at the start (Vivaldi sets it inline to `unset`), and the reopen starts clean (T18) |
| AC-45 | `both popup windows close by outside click and by the close button` | the scenario of AC-33 (case `a click over the page`, `clickInPage`: the pointer moves over `#webview-container`, then `Driver.clickInTab` clicks the heading of the page through the target of the active tab, with no focus asked); `popup window closes and leaves #browser as it was` (AC-14) clicks the page the same way. Commit e7fd846c, `test/423-live-scenarios` |
| AC-39 | `popup window keeps the sidebar still` | the scenario of AC-13, extended with the width of `#app` and of the page webview before and while open (T17) |
| AC-42 | `popup follows its button while the list scrolls` | `popup-follows-its-button-while-the-list-scrolls.live.ts`; `spec: '081'` instead of `'080'` (T19) |

The scenarios of 080 for the site popup (`site info popup floats above the page` and the others) stay as
regression and are renamed only if their subject moves. AC-33 and AC-14 also click inside the page with `clickInPage` (risk R-3, closed by FR-13 and T20). AC-20 is manual; AC-29 (Escape) is Tore's own probe, second iteration.

## Versions and branch

A new feature: branch `features/popup-window`, minor bump (`0.77.2` to `0.78.0` at the time of writing;
the lead reads the version on `main` right before, CONTRIBUTING "Versions are read late") in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py`, checked with
`npm run release -- check --base origin/main --branch features/popup-window`. `docs/architecture.md` lists
the new classes if it lists the module's classes today.

## Risks

- A `MutationObserver` on the node's `style` that re-places can loop if our write changes `style`. `translate`
  is written only when its value changes, and the observer ignores our own property (checked in the test of
  AC-5).
- `translate` and the animation `transform` are independent CSS properties, but a Vivaldi style that sets
  `translate` would conflict; none was seen (S-3).
- The synthetic outside press of `dismiss` may not close the extension popup (D-3, verified in T9); a second window, `stop()`, the close button and the outside click all rely on it, on the tab strip as measured.
- Vivaldi's own close animation, if any, and our exit animation may overlap (D-4).
- R-3. Closed on 2026-11-30 (Tore): a press over the page webview does not close the site popup and sends no `pointerdown`; the window listens for `blur` and, when the focus goes to a page `WEBVIEW`, closes itself (T20, FR-13). Residual risk: the timing between `blur` and `activeElement` (one deferred task, measured by the implementer in the lab) and the extension popup webview, which is inside the node and excluded.
- A real click on the tab strip once left the bookmark popup open while the synthetic one closed it (unexplained, not re-measured).
- A new Vivaldi version renames `div.extension-popup`: the selector is versioned (NFR-4) and the window
  falls back to the native popup when `find` fails (FR-9).

## Open design questions

- [x] **D-1.** Answered (Tore, 2026-11-30): keep the real site popup in place with `position: fixed`; no
  re-parenting ("the sidebar is not a limit for a placement relative to the computed area"). Was: in place
  or move the node under `#app`.
- [x] **D-2.** Answered (Tore, 2026-11-30): yes, no `PopupHost` and no `app` selector for now. T3 and T10 are
  cancelled.
- [x] **D-3.** Answered (Tore, 2026-11-30) and verified on the lab (T2): the extension window closes by a synthetic outside press on the tab strip. The user has several ways to close: in v1 the outside click and the close button; Escape is a second iteration (amendment D-3 of the spec: FR-11 to FR-12, AC-29 to AC-34). Risk R-3 (the site popup does not close on a press over the page webview) was closed by FR-13 and T20 on 2026-11-30. Was: how the base class closes the extension popup on request.
- [x] **D-4.** Answered (Tore, 2026-11-30): accepted. The exit animation of a node that Vivaldi removes at once: best effort, no promise beyond AC-17.
  Recommendation: accept.
- [x] **D-5.** Answered (Tore, 2026-11-30): measured on the lab in T2: `bookmarkPopup` as in "Selectors"; the arrow is the pseudo-elements `::before` and `::after`, hidden in v1 (Q-4); a follow-up for an arrow that follows the shortcut.
- [x] **D-6.** Answered (Tore, 2026-11-30): YES, the close button is in v1 (FR-12, AC-34, T15 mandatory). Amended 2026-11-30 (lab defects, AC-38, AC-39, T17): the parent is `#browser`, not the body. A
  `PopupCloseButton`: a `button` that the window creates as a sibling overlay (a child of `#browser`, the module root as the toast,
  positioned at the top right corner of the wrapped popup by the same placement, never inside Vivaldi's
  node), with an `aria-label`, reachable by keyboard, using the same animation rule, removed in `release()`.

## Second iteration: Escape

Not built in v1. The base class would own a capture-phase `keydown` listener on the document, attached only
while a window is open, closing it through `close()` and returning the focus to the element that had it at
`open()` (FR-11, AC-30, AC-31). The lab measured that it sees the real Escape for the site and bookmark popups
but not for the extension popup (focus in the webview, 0 events; CDP, a real keyboard not measured). Tore tests
it with a probe first. No hook is added to the base class in v1.
