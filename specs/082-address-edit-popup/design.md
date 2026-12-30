# 082 Address edit popup: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-11-30 (Q-1 to Q-9 answered in the spec; D-1 to D-4 below answered the same day) |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-11-30, with the amendment of the measured fixed native field) |
| Amended by | [093 design](../093-site-controls-focus/design.md) (2026-12-06): the ignored press of `AddressEditTrigger` lasts an interval, not the next task; marked below as superseded in part. |
| Amended by | [096 design](../096-site-controls-panel/design.md) (2026-12-08): the `focusin` rule of `AddressEditTrigger` also returns when the target is inside `ignore()`; marked below. |
| Amendment | 2026-12-08, AC-25 (issue [#478](https://github.com/valsar6/VivArcDi/issues/478)): the info icon paints above Vivaldi's right `.toolbar-insideinput`; approved by Tore, 2026-12-08 (see the amendment below). |
| Amendment | 2026-12-30, Marea: 560 px, round surface, water, search icon, upward from a bottom bar, and the amendment of 2026-12-11 (Escape, narrow right bar). See [the amendment](#amendment-of-2026-12-30-marea). Approved by Tore, 2026-12-30, in chat |

Written after the spec was `Approved`. It says **how**; the spec says **what**. Decisions already taken and not
reopened here: wrap Vivaldi's native omnibox dropdown (Q-1), keep the native field and make it the panel with
`position: fixed` (Q-2, the measured amendment), the option off by default (Q-9), the 078 buttons hidden while the
panel is open (Q-7), the info icon opening the `SiteSettingsPopupWindow` of 081 (Q-8).

## Approach

```text
pill press, or focus shortcut
  -> AddressEditTrigger.open(field)                     NFR-2: the only listener while closed
       -> AddressEditPopupWindow.open(field)            PopupWindow template of 081
            windows.claim(this)                         one window at a time (081)
            reveal(field):
              capture the resting field rect, toolbar rect and toolbar height BEFORE focus
              input.focus(); input.select()             AC-5
              AddressEditInfoButton in the field        AC-6, Q-8
              keydown and click listeners               AC-8, AC-10
            find(): the native field itself
            createPlacer(): AddressFieldPanel
              place():  field position: fixed over the pill, width max(pill, 240)   AC-2, AC-3, AC-4
                        input width 100%, min-width 0
                        toolbar min-height frozen, reapplied on a rewrite           FR-13, AC-23
              release(): field, input and toolbar styles exactly as found          FR-14, AC-9
            close(): dismiss(): input.blur()            the pill must not stay widened
                     release(): releaseContent(), placer.release(), attributes
```

New files, all in `src/modules/addressactions/popups/` (081/Q-10: moved to `src/shared/` only when a second
module needs them):

| File | Class | One responsibility |
|---|---|---|
| `AddressFieldPanel.ts` | `AddressFieldPanel` (a `Placer`) | Take the native field out of flow, place it over the pill, freeze the toolbar, restore exactly |
| `AddressEditTrigger.ts` | `AddressEditTrigger` | Notice that the resting pill was activated and ask the window to open |
| `AddressEditInfoButton.ts` | `AddressEditInfoButton` | The info icon of the top row: a `button` of ours in the field, opening the site settings window |
| `AddressEditPopupWindow.ts` | `AddressEditPopupWindow` | The hooks of the `PopupWindow` lifecycle for the address panel |

Changed: `src/modules/addressactions/popups/PopupWindow.ts` (two protected hooks, the `address` kind),
`PopupWindowParts.ts` (`PopupKind`), `AddressActionSet.ts` (builds and stops the window and the trigger),
`AddressActions.ts` (the option guard and the parts), `AddressActionsOptions.ts` (`addressEdit`),
`src/config.json`, `src/selectors/8.1.json`, `src/styles/address-actions.scss`, `src/styles/_tokens.scss`,
`tests/live/selector-states.json`.

## Classes

### AddressFieldPanel (FR-2, FR-3, FR-13, FR-14)

```ts
export interface AddressFieldElements {
  field: HTMLElement;          // div.UrlBar-AddressField[data-name=AddressField], the panel
  input: HTMLInputElement;     // input.UrlBar-UrlField
  toolbar: HTMLElement;        // .toolbar-tabbar-before or .toolbar-tabbar-after
}

export interface AddressFieldResting {
  field: { left: number; top: number; width: number; height: number };
  toolbar: { left: number; top: number };
  toolbarHeight: number;
}

export interface AddressFieldPanelDependencies {
  document: Document;
  elements: () => AddressFieldElements | null;   // measured once, at construction
  resting: AddressFieldResting;                  // captured by the window before focus (measured)
  side: () => Side;                              // 'end' when the sidebar is on the right (081)
  timing?: FrameTiming;
  watchAttributes?: SubtreeWatcher;              // on the toolbar; default watchSubtree(['style'])
}

export const MIN_PANEL_WIDTH = 240;   // Q-6, the frame of Arc
export const PANEL_ROOM_PROPERTY = '--vivarcdi-address-panel-room';

export class AddressFieldPanel implements Placer {
  constructor(dependencies: AddressFieldPanelDependencies);
  public place(): void;
  public release(): void;
  public flags(): PlacerFlags;   // { flipped: false, tall: false }: the panel never flips
}
```

Rules:

- The constructor reads `elements()`. A `null` result, or a missing field, input or toolbar, throws before anything
  is written: the window logs and falls back to the native field (AC-12).
- It takes the resting geometry from `dependencies.resting`, which the window captures **before** it focuses the
  input: focus widens the native field synchronously (measured: 231 → 348 px in the same task), so a rect read
  after `input.focus()` would be the widened one. It records the field's offset from the toolbar
  (`dx = resting.field.left - resting.toolbar.left`, `dy = resting.field.top - resting.toolbar.top`) and the
  resting toolbar height. The anchor of every later placement is the **live toolbar rect plus that offset**: the
  toolbar stays in flow (its height frozen), so the pill rect follows the sidebar when the window is resized or
  the bar moves (E-8), without reading the field, which is fixed (S-1).
- `place()` asks `PopupPlacement.compute` with `align: 'over'` (below), `anchor` = that rect, `size` = the resting
  field size, `window` = `document.documentElement.clientWidth/clientHeight`, `side`, `margin: 8`, and the width
  `Math.min(Math.max(resting.field.width, MIN_PANEL_WIDTH), clientWidth - 2 * margin)`.
- It writes on the field, with `setProperty(name, value, 'important')` where the measurement needed it:
  `position: fixed`, `top`, `left`, `width` (!important), `min-width: 0` (!important), `max-width: none`
  (!important), `overflow: visible`, `z-index: 99999`, and `PANEL_ROOM_PROPERTY` = `clientHeight - top - 8` px
  (the room Vivaldi's list may use, E-7, AC-21). On the input: `width: 100%` (!important), `min-width: 0`
  (!important). Every value is compared with the last written one, so the base class's attribute observer cannot
  loop (081's risk, AC-5 of 081).
- It writes `min-height: <toolbar height measured in the constructor>px` (!important) on the toolbar. A single
  `MutationObserver` on the toolbar style (`watchAttributes`, default `watchSubtree(['style'])`) asks one
  `FrameTask` to call `place()` again; `place()` rewrites `min-height` only when Vivaldi changed or removed it
  (FR-13, AC-23). No timer, no polling.
- `release()` restores exactly: for each property written on the field, the input and the toolbar it puts back the
  value and the priority found in the constructor, and removes the property when it was absent (FR-14, AC-9,
  AC-23). It cancels the frame and disconnects the observer first, so a restore is not observed.
- The look (background, radius, shadow, border) is in the stylesheet under the attribute, not inline; only the
  measured geometry is inline. If the lab shows a Vivaldi rule beating the stylesheet on the field, the same
  capture-and-restore mechanism takes those properties inline in `place()` (recorded as a risk).

### AddressEditTrigger (FR-2, NFR-2)

```ts
export interface AddressEditTriggerDependencies {
  document: Document;
  field: () => HTMLElement | null;
  isOpen: () => boolean;
  open: (anchor: HTMLElement) => void;
  ignore: () => string | null;   // native controls and our own controls inside the field
  timers?: Timers;               // clears the "ignored press" mark after IGNORE_FOCUS_MS (093; was: on the next task); systemTimers by default
}

export class AddressEditTrigger {
  constructor(dependencies: AddressEditTriggerDependencies);
  public start(): void;   // pointerdown (capture) and focusin on the document
  public stop(): void;
}
```

Rules:

- `pointerdown`, trusted: if the field is missing or does not contain the target, nothing. If the target is inside
  `ignore()` (the `SiteInfoButton`, the `BookmarkButton`, our 078 group and our info icon), it marks the press as
  ignored and does nothing (SUPERSEDED in part by 093: the mark lasts `IGNORE_FOCUS_MS`, 300 ms, restarted by every
  ignored press, not "the next task"); otherwise it calls `open(field)`. The press that gave the focus is
  the activation, so `focusin` is the fallback only.
- `focusin`: when `isOpen()` is false, the field contains the target and the last press was not ignored, it calls
  `open(field)` (AMENDED by 096: not when the target is itself inside `ignore()`). This is the focus shortcut of Vivaldi; a click already opened the panel synchronously on
  `pointerdown`, so `isOpen()` is true before its `focusin`.
- Both listeners are on the document, so a Vivaldi rebuild of the field needs no `KeptElement`. `stop()` removes
  them; while closed they are the only cost of this spec (NFR-2).
- Our info icon and the 078 buttons cancel `mousedown`, so a press on them does not focus the field; the ignored
  mark covers Vivaldi's native controls, which do (the mark lasts 300 ms, see 093).

### AddressEditInfoButton (FR-5, Q-8)

```ts
export const ADDRESS_EDIT_INFO_ATTRIBUTE = 'data-vivarcdi-address-edit-info';

export class AddressEditInfoButton {
  constructor(document: Document, parent: Element, open: () => void);
  public start(): void;   // append the button to the field
  public stop(): void;    // remove the button and its listener
}
```

- A `button type=button` with `aria-label="Site information"` and `title` the same, appended to the field
  (`parent` is the field the window received as anchor), marked `data-vivarcdi-address-edit-info`. It cancels
  `mousedown` (no focus loss) and calls `open` on `click`.
- `open` is `AddressEditPopupWindow`'s: `siteWindow?.open(field)`, where `siteWindow` is the
  `SiteSettingsPopupWindow` of 081 built by `AddressActionSet` when `siteControls` is on. The site window claims
  the mediator first, which closes the address panel and restores the field **before** it measures its anchor,
  so the anchor (the field) has its resting rect (AC-6). With `siteControls` off there is no site window and the
  icon is not created; the top row is then Vivaldi's field alone.
- The button exists only while the panel is open: the window creates it in `reveal()` and removes it in
  `releaseContent()`. Its place is the top-right corner of the panel, by the stylesheet under
  `[data-vivarcdi-popup='address']`.

### AddressEditPopupWindow (FR-1, FR-5 to FR-12)

```ts
export interface AddressEditParts {
  field: () => HTMLElement | null;
  input: () => HTMLInputElement | null;
  toolbar: (field: HTMLElement) => HTMLElement | null;   // closest(:is(.toolbar-tabbar-before, .toolbar-tabbar-after))
  page: () => HTMLElement | null;                        // the visible page webview, for Escape
  site: Pick<PopupWindow, 'open'> | null;                // SiteSettingsPopupWindow, when siteControls is on
}

export class AddressEditPopupWindow extends PopupWindow {
  constructor(dependencies: PopupWindowDependencies, parts: AddressEditParts);
  protected override get kind(): PopupKind;              // 'address'
  protected override get closeControl(): boolean;        // false: Arc's panel has no close button
  protected override reveal(anchor: HTMLElement): void;
  protected override find(): HTMLElement | null;
  protected override createPlacer(node: HTMLElement): Placer;
  protected override dismiss(): void;
  protected override releaseContent(): void;
}
```

- `kind` is `'address'`: the attribute `data-vivarcdi-popup="address"` on the field scopes the stylesheet (AC-11,
  AC-14).
- `closeControl` is `false`: the window creates no `PopupCloseButton` (081/FR-12 is about the popups of the
  buttons; Arc's panel closes by press, Escape, Tab, choice and submit).
- `reveal(anchor)`: reads the input; when it is missing it throws (failure fallback, AC-12). **Before focusing**,
  it captures the resting geometry (the field rect, the toolbar rect and the toolbar height) as
  `AddressFieldResting`, because focus widens the field synchronously. Then it focuses the input and selects the
  whole URL (`input.focus(); input.select()`), records `anchor` as the field, creates the `AddressEditInfoButton`
  with `open = () => parts.site?.open(anchor)`, and adds the two own listeners of the window: a capture `keydown`
  on the document and a `click` on the field. `#sync()` and the placement run in the same task, so nothing is
  painted widened (S-1).
- `find()`: `parts.field()`, when it is connected; otherwise `null` (nothing to engage, the native field is
  Vivaldi's).
- `createPlacer(node)`: `new AddressFieldPanel({ document, elements: () => ... node, input, toolbar(node) ...,
  resting, side, timing, watchAttributes })`, where `resting` is the geometry captured in `reveal()`. The parts
  are read once; the placer validates them (AC-12).
- `dismiss()`: `if (document.activeElement === input) input.blur();` so the resting field does not stay in
  `focus-within` and widened (FR-7). No synthetic native press: there is no native popup to dismiss.
- `releaseContent()`: removes the keydown and click listeners (only while open) and stops the info button. It runs
  on every close and on the failure path (the base calls it from `#release`), so a failure after `reveal` leaves
  nothing (AC-9).
- Keyboard, capture `keydown` on the document, only while open (AC-8, AC-10):
  - `Escape`: `preventDefault()`, `this.close()`, then `parts.page()?.focus()`: the panel closes, `dismiss()` blurs
    the input, Vivaldi's dropdown goes with the blur, and the focus is the page's, not the pill's (Q-3).
  - `Tab`: `this.close()` and nothing else: the default action still runs (Q-3); the focus leaves the field.
  - `Enter`: the `keydown` is left untouched, so Vivaldi handles the enter first and navigates to the highlighted
    suggestion or the typed text; the separate capture `keyup` listener closes the panel in a microtask after the
    release (Q-3, AC-8). Measured on the lab on 2026-12-01: closing on `keydown`, even in a microtask, blurred the
    input before Vivaldi acted and the tab stayed on `file:///`, failing AC-19; with the close on `keyup` the tab
    reaches the address.
  - Every other key (the arrows included) is untouched: the native highlight moves (AC-10, AC-24).
- `click` on the field while open: when the target is inside the native dropdown (`selectors.get('omniDropdown')`,
  passed as a string in the parts or checked by the window through a dependency), it calls `this.close()` without
  preventing anything: Vivaldi opens the chosen suggestion (AC-8). A press on the field or its input does not close
  it; a press outside is the base class's rule (081/FR-5).
- Failure (AC-12): any exception in `reveal`, `find`, `createPlacer` or `place` is caught by the base class's
  `#guard`, logged with `logger.error`, and released; the placer restores what it wrote. The field is Vivaldi's.

### PopupWindow changes (081 base)

Small, internal, no change of the behavior of the two windows of 081:

- `PopupKind` gains `'address'` (`PopupWindowParts.ts`).
- `protected get closeControl(): boolean { return true; }`, read in `#begin` around
  `new PopupCloseButton(...)`: the address window returns `false` (081's windows keep the close button, D-6 of
  081).
- `protected releaseContent(): void {}`, called from `#release` inside its own try/catch that logs
  `'the popup window could not release its content'`: the address window removes its own listeners and info icon
  there. 081's windows do not override it.

### PopupPlacement: the `over` mode (FR-2, FR-3, AC-2/3/4)

`PlacementInput` gains `align?: 'below' | 'over'` (default `'below'`). With `'over'`:

- `flipped` is always `false` and `wantedTop = input.anchor.top` (the panel starts on the top of the pill).
- `wantedLeft` is unchanged: the anchor's left for `'start'`, its right minus the width for `'end'`.
- The clamp, `maxHeight` and the width cap are those of 081 (`margin` 8), so the panel stays inside the window
  (E-2, E-3, E-4).
- `'below'` is byte-for-byte the current behavior: the tests of 081's AC-2 to AC-4 keep passing unchanged.

### Wiring (FR-12, AC-13)

- `AddressActionsOptions.ts:9-15`: `addressEdit: Option.boolean(false)` (Q-9).
- `src/config.json`: `"addressEdit": false` until the manual check, then `true` in 0.79.1 (T11); the code default
  stays `false`, so a config without the key keeps Vivaldi's own field;
  `tests/core/boot/options/ShippedConfig.test.ts` checks the key against the schema.
- `AddressActions.start()` (`src/modules/addressactions/AddressActions.ts:37-72`): the early return at lines 43-45
  also tests `addressEdit`, so the module still starts when only the panel is on. When the option is on,
  `AddressActionSet` builds an `AddressEditPopupWindow` with the parts of the field, the input, the toolbar, the
  page and the site window, and an `AddressEditTrigger` whose `open` is `window.open(field)` and whose `ignore`
  is the native-controls selector plus the constants of our group and info icon. `AddressActionSet` gains a
  `start()` that starts the trigger (the windows of 081 need no start), called by `AddressActions.start` after
  the bar; `AddressActionSet.stop()` stops the trigger and both windows (081's pattern), and
  `AddressActions.stop()` reaches it as today.
- `AddressActionSet` already builds the `SiteSettingsPopupWindow` (lines 81-87); the address window receives the
  same object, never a second one, so the one-at-a-time mediator (`PopupWindows`) holds both.
- `page()`: the visible page webview, `Array.from(document.querySelectorAll(selectors.get('tabWebview')))
  .find((view) => view.getBoundingClientRect().width > 0) ?? null` (the pattern of
  `tests/live/scenarios/popup-window-keeps-the-sidebar-still.live.ts`, lines 15-23).

## Selectors (`src/selectors/8.1.json`, NFR-4)

| Key | Value | Note |
|---|---|---|
| `tabAddressField` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) [data-name="AddressField"]` | The pill and the panel: measured on the lab in the amendment |
| `tabAddressInput` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField input.UrlBar-UrlField` | The native input that takes the focus and the selection |
| `addressToolbar` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after)` | Used with `field.closest(...)`: the toolbar whose height is frozen |
| `omniDropdown` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .OmniDropdown` | Measured in S-1/S-2: a choice inside it closes the panel |
| `addressNativeControls` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField :is(.SiteInfoButton, .BookmarkButton)` | A press on them is not an activation and does not open the panel |

`addressField` (`input.UrlBar-UrlField`) stays for the main bar; the new keys are scoped to the tab bar.
`tests/live/selector-states.json` gains the five new entries: `tabAddressField` and `addressNativeControls` with
`address-in-tab-bar`, `tabAddressInput` with `address-in-tab-bar`, `addressToolbar` with `address-in-tab-bar`,
`omniDropdown` with `{ "notChecked": "the dropdown exists only while the field is focused" }`.

## Styles

`src/styles/address-actions.scss` (tokens in `_tokens.scss`):

```scss
$address-panel: '[data-vivarcdi-popup="address"]';
$address-panel-info: '[data-vivarcdi-address-edit-info]';
$address-panel-dropdown: '.OmniDropdown';
$address-panel-radius: 12px;
$address-panel-shadow: 0 8px 24px color-mix(in srgb, var(--colorFg, #{$ink-fallback}) 24%, transparent);

#{$root} #{$address-panel} {
  background: var(--colorBg, #{$paper-fallback});
  border: 1px solid var(--colorBorder, color-mix(in srgb, var(--colorFg, #{$ink-fallback}) 12%, transparent));
  border-radius: $address-panel-radius;
  box-shadow: $address-panel-shadow;
  overflow: visible;
  --vivarcdi-popup-from: none;      // fade only: a fixed field must not slide (E-1)
}

#{$root} #{$address-panel} #{$address-group} { visibility: hidden; }   // AC-11, S-3: the box stays

#{$root} #{$address-panel} #{$address-panel-info} {
  position: absolute;
  top: 4px;
  right: 4px;
  width: $address-button-size;
  height: $address-button-size;
}

#{$root} #{$address-panel} #{$address-panel-dropdown} {
  max-height: var(--vivarcdi-address-panel-room);
}

#{$root} #{$address-panel} #{$address-panel-dropdown} .OmniDropdown-Collection {
  max-height: calc(var(--vivarcdi-address-panel-room) - #{$address-button-size} - 8px);
  overflow-y: auto;
}
```

- The look is a token set, no literal color (the stylesheet test of 081 checks it); the geometry is inline in
  `AddressFieldPanel`.
- The hidden group uses `visibility`, not `display: none` (S-3 keeps its box, AC-11); the group is our element,
  so the 078 ban on `display: none` is about the native button and is not involved.
- The dropdown cap uses the room property written by the placer (E-7, AC-21); the numbers of the
  `.OmniDropdown-Collection` rule are a proposal to confirm on the lab (the list is Vivaldi's).
- The address kind sets `--vivarcdi-popup-from: none`, so the shared entering/leaving states of 081 fade without
  a translate (AC-14); the reduced-motion query of 081 already covers `[data-vivarcdi-popup]`.

## Edge cases

| Case | What happens | Proven by |
|---|---|---|
| Bar at 190, 243, 360 px | The panel is max(pill, 240); the toolbar `min-height` keeps the column, the strip and the bar; the panel overhangs the page at 190 | AC-16, AC-23 |
| Sidebar on the right | `side` = `'end'`: the panel's right edge on the pill's right edge, clamped inside the window | AC-4, AC-20 |
| Compact, hovered | The panel opens over the pill; the bar stays expanded while the panel is open; the compact bar's own animation is not ours | AC-20 |
| Field at the bottom | Placed over the pill and clamped; Vivaldi's list opens below and is capped and scrolls (E-6, no flip) | AC-20, AC-24 |
| List taller than the window | `PANEL_ROOM_PROPERTY` caps the list; it scrolls | AC-21, AC-24 |
| Window resized while open | `place()` again at most once per frame, anchor = live toolbar rect + captured offset, clamped | AC-21 |
| Second open | `release()` restored every property, so the next open starts clean; the trigger is the field, not a toggle | AC-9, AC-2 |
| Vivaldi rewrites the toolbar | The observer re-applies `min-height` through one `FrameTask` | AC-23 |
| Click on the page | No `pointerdown` reaches the window; the base class's `blur` rule (081/FR-13, AC-43) closes the panel | AC-7, AC-18 |
| Press on our 078 buttons or the native controls | Not an activation (the trigger ignores it); while open, the press is inside the field and does not close the panel; the native bookmark popup stays with 080/081 | AC-2 |
| Private window | The module is `allowed`, the panel stores nothing and reads nothing | NFR-5 |
| Failure (no field, input or toolbar) | Logged by the base class, placer released, the native field untouched | AC-12 |

## Module option and config

`addressEdit` (boolean, default `false`) in `AddressActionsOptions.ts` and `src/config.json`. OFF for the first
release (Q-9): after the merge the panel does nothing until Tore has checked AC-22, then a one-line change turns
it on; since 0.79.1 the shipped config has `true`. No new module, no new style file, no storage.

## Tests

Layout: the new unit tests in `tests/modules/addressactions/popups/`
(`AddressFieldPanel.test.ts`, `AddressEditTrigger.test.ts`, `AddressEditPopupWindow.test.ts`); `PopupPlacement.test.ts`
is extended with the `over` mode; `tests/modules/addressactions/AddressActions.test.ts` gets the option-off test;
`tests/styles/AddressActions.test.ts` gets the two style criteria. Fakes follow
`tests/modules/addressactions/popups/fakes.ts` (`PopupElement`, `FakeDocument`, `PopupScene`, `FakePlacer`) and
`tests/modules/addressactions/fakes.ts`.

| AC | Test (verbatim) | File |
|---|---|---|
| AC-1 | `address edit popup window extends popup window and implements every hook` | `AddressEditPopupWindow.test.ts` (the class extends `PopupWindow`, `kind` is `address`, and the hooks `reveal`, `find`, `createPlacer`, `dismiss`, `releaseContent` and `closeControl` are its own, `closeControl` `false`) |
| AC-2 | `address edit popup opens over the pill without moving the layout` | `AddressEditTrigger.test.ts` (a press on the pill opens with the field as anchor; a press on our group, the info icon, `SiteInfoButton` or `BookmarkButton` does not; the focus shortcut opens; nothing while open) and `AddressFieldPanel.test.ts` (the panel's top-left on the pill's, the toolbar frozen) |
| AC-3 | `address edit popup width is the larger of the pill and the minimum` | `AddressFieldPanel.test.ts` (231 → 240; 348 → 348; capped to the window minus twice the margin) |
| AC-4 | `address edit popup aligns to the end for a sidebar on the right` | `AddressFieldPanel.test.ts` (side `end`: `left = anchor.right - width`, clamped) |
| AC-5 | `address edit popup selects the whole url on open` | `AddressEditPopupWindow.test.ts` (the input is focused and `select()` is called once) |
| AC-6 | `address edit popup shows the top row and highlights the first suggestion` | `AddressEditPopupWindow.test.ts` (the engaged node IS the native field; the info button is inside it, labelled; its click calls the site window's `open` with the field; the first-item highlight is Vivaldi's and is proven by AC-24) |
| AC-7 | `address edit popup closes on outside press, escape and a second window` | `AddressEditPopupWindow.test.ts` (the base class's outside press; Escape closes; a second window's `claim` closes it) |
| AC-8 | `address edit popup hands the chosen address to vivaldi and closes` | `AddressEditPopupWindow.test.ts` (Enter closes and is not prevented; a click inside the dropdown closes and is not prevented) |
| AC-9 | `address edit popup close leaves nothing behind` | `AddressEditPopupWindow.test.ts` (the info button, the listeners and the attributes gone; the placer released; a second open starts clean) |
| AC-10 | `address edit popup keyboard enter arrows and escape` | `AddressEditPopupWindow.test.ts` (Enter and the arrows not default-prevented; Escape prevented, closes, calls `page().focus()`; Tab closes and is not prevented) |
| AC-11 | `address edit popup hides the pill buttons while open and restores them` | `tests/styles/AddressActions.test.ts` (the rule of the address kind hides the 078 group with `visibility: hidden`, not `display: none`) |
| AC-12 | `address edit popup failure logs and falls back to the native field` | `AddressEditPopupWindow.test.ts` (missing input: `reveal` throws; missing elements: the placer throws before writing; `logger.error` called; the field style untouched) |
| AC-13 | `address edit popup option off leaves the native field` | `tests/modules/addressactions/AddressActions.test.ts` (option `addressEdit` false: no trigger listener, no window, the field untouched; the other options still start the module) |
| AC-14 | `address edit popup animates opacity and transform only and honors reduced motion` | `tests/styles/AddressActions.test.ts` (the address kind sets `--vivarcdi-popup-from: none`; the shared rule animates only `opacity` and `transform`; reduced motion off) |
| AC-23 | `address edit popup freezes the toolbar height and restores it` | `AddressFieldPanel.test.ts` (the measured height written at open; a rewrite by Vivaldi re-applied through one frame; release restores value and priority of the field, input and toolbar, and removes the ones that were absent) |

AC-2's name is carried by two files: the activation in `AddressEditTrigger.test.ts`, the placement in
`AddressFieldPanel.test.ts` (the precedent of 081/AC-8, which is in two action test files).

### Live scenarios (`tests/live/scenarios/`, `spec: '082'`)

A helper `addressEdit.ts` (like `addressPopups.ts`): `PANEL = '[data-vivarcdi-popup="address"]'`,
`INFO = '[data-vivarcdi-address-edit-info]'`, `openPanel` (a real click on `TAB_BAR_FIELD input.UrlBar-UrlField`,
then wait for the panel), `typeText(driver, text)` (one `driver.press` per character), `panelPlace` (rect of the
panel and of the pill taken before the click), `gridHits(driver, css)` (the 5 by 5 grid of
`addressPopups.popupGrid`, generalized), `styleOf(driver, css)` and `toolbarHeight`. The helpers of
`addressPopups.ts` (`rectOf`, `sidebarRects`, `scrollState`, `movedRects`, `inPlacement`, `withLongList`) and of
`popupWindows.ts` (`readBounds`, `writeBounds`, `windowSize`, `insideProblems`, `atPosition`) are reused.

| AC | Scenario name (verbatim) | File |
|---|---|---|
| AC-15 | `address edit popup opens over the pill outside the sidebar` | `address-edit-popup-opens-over-the-pill-outside-the-sidebar.live.ts` (fixed, visible, 5 by 5 grid, inside the window, top-left within 4 px of the resting pill) |
| AC-16 | `address edit popup keeps a narrow sidebar still` | `address-edit-popup-keeps-a-narrow-sidebar-still.live.ts` (bar dragged to 190, 243, 360 px with `dragBarTo`; the column rects; the panel wider than the sidebar at 190; the 078 group's rect after close) |
| AC-17 | `address edit popup keeps the sidebar still` | `address-edit-popup-keeps-the-sidebar-still.live.ts` (40 tabs, `scrollTop` 30; left, right, compact; the rects of the column, the strip and the toolbar, `scrollTop` and the scrollbar) |
| AC-18 | `address edit popup closes and the pill returns without a jump` | `address-edit-popup-closes-and-the-pill-returns-without-a-jump.live.ts` (outside press and Escape; the field's rect and `style` attribute, the toolbar's `style`; no `[data-vivarcdi-popup]`, no info icon, no dropdown; after Escape `document.activeElement` is the WEBVIEW) |
| AC-19 | `address edit popup submits an address and the tab navigates` | `address-edit-popup-submits-an-address-and-the-tab-navigates.live.ts` (type `example.com`, Enter, wait for `https://example.com/`) |
| AC-20 | `address edit popup is placed for the right, compact and bottom bars` | `address-edit-popup-is-placed-for-the-right-compact-and-bottom-bars.live.ts` (`inPlacement` right and compact, `atPosition('bottom')`; inside the window and anchored to the pill) |
| AC-21 | `address edit popup follows a resized browser window` | `address-edit-popup-follows-a-resized-browser-window.live.ts` (1000x700, 760x560, 900x620; inside the window; the list's bottom inside the window minus the margin) |
| AC-24 | `address edit popup keeps the native dropdown unclipped and driven by the keyboard` | `address-edit-popup-keeps-the-native-dropdown-unclipped-and-driven-by-the-keyboard.live.ts` (type `vivaldi`; the dropdown 5 by 5 grid; `aria-activedescendant` starts at `omni_option_0` and moves with ArrowDown; Escape closes the panel, the dropdown and gives the page the focus; in a short window the list is capped; Enter navigates) |

Each scenario restores the toolbar lists, the bar width, the position and the window size in a `finally`, as the
scenarios of 078, 080 and 081 do. AC-22 is the manual checklist of T11.

## Versions and branch

A new feature: branch `features/address-edit-popup`, minor bump (the version is read on `main` right before,
CONTRIBUTING "Versions are read late") in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`,
checked with `npm run release -- check --base origin/main --branch features/address-edit-popup`.
`docs/architecture.md:110` describes the module; the sentence gains the address panel.

## Risks

- **Vivaldi wins a property.** The measured inline writes use `!important`; if a Vivaldi rule beats the
  stylesheet on the look (background, radius, shadow), the implementer moves those three properties into the
  placer's captured writes. The restore mechanism already handles any property.
- **The list's cap.** The `max-height` on Vivaldi's `.OmniDropdown` and its collection is not measured in a short
  window; the live scenario of AC-21 and AC-24 measures it, and the implementer adjusts the numbers there.
- **The focus shortcut.** `focusin` is the signal for Vivaldi's own shortcut; the lab can send the shortcut with
  `driver.press('l', ['Meta'])`, but its binding is a Vivaldi preference (`vivaldi.keyboard.shortcuts`), not
  measured. The trigger's unit test covers the event; the manual check records what Tore sees.
- **Escape and Vivaldi's dropdown.** The panel closes and blurs the input; whether the blur always removes
  Vivaldi's dropdown is not measured. The live scenario of AC-24 checks that no dropdown remains after Escape; if
  one does, the implementer sends a synthetic Escape to the input before closing (the spike measured that Escape
  closes the dropdown).
- **The `min-height` of the toolbar.** Vivaldi may rewrite it on a compact expand or a toolbar rebuild; the
  observer re-applies it. A Vivaldi rebuild that replaces the toolbar element itself makes the placer's captured
  element stale; the base class's watch on the field catches a rebuilt field (the field leaves the DOM, the
  window releases) and the next open starts clean.
- **A press on the native bookmark or site-info button inside the panel.** It is inside the node, so it does not
  close the panel; Vivaldi opens its own popup there and 080's `FloatingPopup` pins the bookmark popup. Not
  measured; out of scope (spec, "Out of scope").
- **The 240 px minimum.** One frame of Arc; confirmed on the lab only as the width of the fixed field, not as the
  width Tore wants with a wider pill (the rule max(pill, 240) keeps the pill's width at 360 px).

## Open design questions

- [x] **D-1.** Answered by 081/D-1 and the measurement: no host element and no re-parenting. The panel is the
  native field in place with `position: fixed`, as the site popup of 081. A host under `#app` would need the field
  moved into it, which Q-2 forbids, and a separate box around it would need a frame the measurement does not
  have.
- [x] **D-2.** Answered (Tore, 2026-11-30, Q-8): the info icon is our `button` in the field, and it opens the
  `SiteSettingsPopupWindow` with the field as anchor; with `siteControls` off the icon is not created.
- [x] **D-3.** Answered (Tore, 2026-11-30, Q-9): the option is off by default; the config ships `false` and a
  one-line change turns it on after AC-22.
- [x] **D-4.** Answered: the panel has no close button (081/FR-12 is for the popups of the buttons); it closes by
  press outside, Escape, Tab, a choice, a submit and a second window. `closeControl` is the hook that says so.

## Not measured, covered elsewhere

The right sidebar, compact mode, a resize while open, an outside click on the page closing Vivaldi's dropdown,
private windows, a real keyboard, a long open with Vivaldi rewriting the toolbar, and the animation: AC-16,
AC-17, AC-20, AC-21, AC-24 (lab) and AC-22 (Tore). None of them is claimed by the design.

## Amendment of 2026-12-08: the info icon paints above the native box (AC-25)

Approved with the spec amendment of 2026-12-08. `AddressEditInfoButton` appends our `button` to the field, and
`AddressFieldPanel` places that field `fixed` with `z-index: 99999`, so the field is the stacking context of the
button. Vivaldi's right `.toolbar-insideinput` (`addressFieldBox`, `src/selectors/8.1.json`) is a sibling in the
same context; on the lab (8.3.4191.52) it paints at `z-index: 2` and its box [293,138,391,160] covers the centre
of the icon [368,139,390,161] (issue #478). Our rule set the icon's position and size and no `z-index`, so the
button stayed at `auto` and lost the hit test: the live driver's real click at the centre never reached it, while
a scripted `click` on the node did and hid the defect from the unit test.

### What changes

| File | Before | After |
|---|---|---|
| `src/styles/_tokens.scss` | No token | `$address-panel-info-z-index: 3`: one above the measured `2` of Vivaldi's box |
| `src/styles/address-actions.scss` | The info rule sets position, offsets, width and height | It also sets `z-index: $address-panel-info-z-index` |
| `tests/styles/AddressActions.test.ts` | No check on the icon's `z-index` | A test asserts the rule's value is the token's, above `2` |
| `tests/live/scenarios/siteInfo.ts` | `openSiteInfo` wraps every failure as "known failure, issue #478" | The wrapper goes; its failures report as the product defects they are |
| `tests/live/SiteControlsScenario.test.ts` | Two tests prove the #478 wrapper | Removed with the wrapper; AC-25's check proves the icon |
| `specs/096-site-controls-panel/design.md` | The T12 run records the icon failure as pre-existing #478 | A line records that this amendment fixes #478 |

### Choices

- **A `z-index` on our icon, not `pointer-events: none` on Vivaldi's box.** That box also holds the native bookmark
  button and its popup, which 082 keeps in place; taking its hits would break them. A `z-index` changes only our
  button's paint order inside the field's stacking context.
- **3, not 2.** Equal values would depend on the append order; one above the measured value does not.
- **A token.** The value couples us to Vivaldi's interface; the token names it and the styles test can assert it
  without repeating the number (070).
- **The live check stays the only end-to-end proof.** A unit test cannot hit-test; the scenario of AC-25 presses
  the icon for real in the left, right and compact bars, and the 16 scenarios of 081 and 096 under #478 press it
  in every placement, the bottom bar included.

### Risks

- Vivaldi may raise its box above 3 in a later release: only the styles test and the live check of AC-25 notice.
- The value `2` is Tore's measure on 8.3.4191.52. The analysis left a probe unrun; the implementation re-measures
  it before writing the token, with Tore's agreement for the lab.

## Amendment of 2026-12-30: Marea

The open address becomes one tall rounded surface with water at its bottom (FR-16 to FR-19, AC-30 to AC-35). It also
implements the amendment of 2026-12-11 on Escape and the narrow right bar (FR-8, FR-15, AC-10, AC-26, AC-27), because
both change the same two classes.

### Measured

GitHub live lab, Debian, 2026-12-30: stable 8.3.4191.69 (runs 52788166245, 52789150783, 52795521161, 52796632341,
52797981776) and snapshot 8.4 (run 52795528706). The shape was tried with a style sheet injected in the window; no
product code was changed. Values in px, `[left, top, width, height]`.

| Reading | Value |
|---|---|
| Pill, bar 360 wide, window 1260x1004 | `[7,128,348,30]` |
| Panel, no list | `[8,128,560,62]`; the 1 px on the left is the 8 px margin |
| Panel with 12 suggestions | `[8,128,560,498.6]`; list 324 of 324 visible; 25 of 25 points of the grid hit the panel |
| Window 900x400 | Panel 264 high (272 on 8.4), inside the window; the list scrolls, 89 of 324 visible (97 on 8.4) |
| Bar at the bottom, growing upward | Pill `[204,933,300,30]`; panel `[204,901,560,62]`, then `[204,476.4,560,486.6]`; the bottom edge stays at 963 |
| Toolbar, column, strip | Unmoved in every case above, except the strip in the 900x400 window on stable: 4 px, already before the typing, not on 8.4. The scenario waits for the resize to settle before it takes its first reading |
| Address over the water | 11.31:1 in light, 10.46:1 in dark; 16.1:1 without water |
| Vivaldi's list, its own colors | Links 3.93:1 (light); highlighted row 3.93:1 (light) and 3.55:1 (dark) |
| Vivaldi's `.above` and `.below` on the field | `above` once text is typed, also in a bar at the top: not a direction we can use |
| Badge of an `http` page | Classes `SiteInfoButton warning`, text "Not Secure"; while typing the class becomes `internal` or `web` |
| Selection after a click | 0 of 3 clicks keep the whole URL selected on `main`; 6 of 6 with the native `mousedown` prevented |

### What changes

| File | Before | After |
|---|---|---|
| `popups/AddressFieldPanel.ts` | Minimum 240 px; always from the top of the pill; `#correct` moves the field in two rounds; `flags()` never flipped | Minimum 560 px, row of 62 px; chooses the direction; writes `transform: none`, `right: auto` and `margin: 0`, all `!important`, in place of `#correct` (FR-15); `flags().flipped` is true when it grows upward |
| `popups/AddressEditSearchIcon.ts` (new) | - | A `span` of ours in the field, `data-vivarcdi-address-edit-search`, `aria-hidden="true"`, with `AddressIcons.search`; `start()` and `stop()` as `AddressEditInfoButton` |
| `popups/AddressEditPopupWindow.ts` | Creates the info button; Escape is prevented and closes at once | Also creates the search icon; Escape is not prevented and closes from a 0 ms timeout after the `keydown`, cancelled if the panel closes first |
| `popups/AddressEditTrigger.ts` | Opens on `pointerdown`; the `mousedown` that follows is Vivaldi's | After a `pointerdown` that opened the panel, prevents the first `mousedown` inside the field; the listener goes with that press (`mousedown`, `pointerup`, `pointercancel`) and with `stop()` |
| `AddressIcons.ts` | No search icon | `search`: `M7 2.8a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 1 0 0-8.4z` and `M10.2 10.2 14 14`; the lighthouse is in [119](../119-address-bar-icons/design.md#amendment-of-2026-12-30-the-lighthouse) |
| `src/styles/_tokens.scss` | `$address-panel-radius: 12px`, `$address-panel-inset: 4px` | Radius 32 px; new tokens for the row (62 px), the water (24 px high, 12% and 20%), the left edge of the text (48 px) and the side of the buttons (20 px); the inset is computed from the row and the button |
| `src/styles/address-actions.scss` | The panel is the field row; the list keeps Vivaldi's box | The rules below |
| `src/selectors/8.1.json` | `siteInfoButton` | Also `pageLoadTicker`: `.pageload-ticker` |

### The surface

- The field grows to hold the list: `height: auto`, `min-height: 62px`, `border-radius: 32px`, `box-sizing: border-box`.
  Its row is 60 px high inside the 1 px border, with the address at 16 px.
- `.OmniDropdown` becomes `position: static`, transparent and without border, shadow or radius, with a bottom padding of
  32 px that leaves the water free. Its `max-height` is `--vivarcdi-address-panel-room` less the 62 px of the row, and
  only `.OmniDropdown-Collection` scrolls.
- The water is `::before` and `::after` of the field: `$highlight` through a repeated wave mask of 140x24 px, the second
  shifted by `-35px 9px`, `pointer-events: none`, `z-index: 0` and the inner radius of the panel. No animation and no
  element of ours.
- The search icon is 20 px from the left. `.SiteInfoButton:is(.warning, .insecure)` in the open panel is shown at 22 px
  without `.button-badge`, and `:has()` on the same selector hides the search icon. The browser keeps the two in step
  while Vivaldi changes the class, so no observer is needed.
- `.pageload-ticker` is hidden in the open panel only.

### The direction (FR-19)

`AddressFieldPanel` compares the room below (`clientHeight - restingTop - 8`) with the room above
(`restingBottom - 8`). The larger one wins and is written to `--vivarcdi-address-panel-room`. Downward it writes `top`;
upward it writes `top: auto` and `bottom`, so the bottom edge holds while the list grows, without measuring the list.
`PopupMarks` already turns `flipped` into `data-vivarcdi-popup-flip`, which the styles use to put the list above the
row: `column-reverse` on the parent of `.UrlField`, because `.UrlField` and `.OmniDropdown` are siblings there. The
address panel has no slide, so the flag does not change its animation.

### Leaving the address

Measured on `main`, 5 rounds each, with text typed and the list open (runs 52798276774 with the panel, 52798285110 with
`addressEdit` off):

| Way of leaving | List still open after 1.5 s, panel on | Panel off | After a `mousedown` on `document.body` |
|---|---|---|---|
| Press over the page, sent to the window | 5 of 5 | 5 of 5 | closed, 10 of 10 |
| Press inside the page | 5 of 5 | 5 of 5 | closed, 10 of 10 |
| Tab | 5 of 5 | 5 of 5 (Tab stays in Vivaldi's list there) | closed, 10 of 10 |

Escape left it open 0 of 10 times after 0.8 s and 1 of 10 after 2.5 s (run 52795787323). Vivaldi closes the list only on
a `mousedown` that reaches its document outside the field, on Escape while the field has the focus, and on a submit; a
press in the page never reaches that document, and losing the focus is not one of the signals.

- `AddressEditPopupWindow.dismiss()` blurs the input as today and then, if `omniDropdown` is still in the field, sends a
  bubbling `mousedown` to `document.body`: the signal Vivaldi already listens to.
- `dismiss()` runs before the next popup window presses its native button, so the event cannot close that popup.
- When the panel closes because a suggestion was chosen or the address was submitted, the event is not sent: our `click`
  handler runs before Vivaldi's own, and the list must still be there for Vivaldi to act on it.
- Escape: the 0 ms timeout lets Vivaldi close its list; the event only covers the rest. With the list open that first
  Escape does not revert the address, and the panel is gone before a second one.

The typed text (FR-8, NFR-5). Measured with "blank" typed (runs 52807706383 on this branch, 52807714418 on `main`): after
Escape, a press over the page or Tab the field still reads "blank" on both, and the info icon then sends the tab to a
search for the text left in the field instead of opening the site information, because Vivaldi's site info button submits
an edited address. An Escape `keydown` sent to the input once the list is closed reverts it, and Vivaldi then selects the
address of the main toolbar, which takes the focus.

- `AddressEditRevert` notes the first `input` event while the panel is open. When the panel closes and nothing was chosen
  or submitted, it sends that Escape in a microtask, after Vivaldi has closed its list, and gives the focus back to the
  element that had it. When nothing had it, the input takes and drops it, so a Tab that closed the panel goes on
  from the address and not from the main toolbar.
- The `focusin` of that round trip is stopped: with no address field in the main toolbar Vivaldi selects the field of the
  tab bar, and `AddressEditTrigger` would open the panel again.
- The info icon closes the panel first when text was typed, and opens the site information after the revert.

### Tests

| Criterion | Check | Where |
|---|---|---|
| AC-3 | `address edit popup width is the larger of the pill and the minimum` (560) | `AddressFieldPanel.test.ts` |
| AC-10 | `address edit popup keyboard enter arrows and escape` | `AddressEditPopupWindow.test.ts` |
| FR-8, NFR-5 | `address edit popup gives the typed text back to vivaldi when it closes`, `address edit popup info icon waits for the typed text to leave` (new); live in `address edit popup closes and the pill returns without a jump` and `address edit popup info icon takes the press` | `AddressEditPopupWindow.test.ts` |
| AC-26 | `address edit popup places the field over vivaldi's narrow right bar shift` (new); `address edit popup cancels a containing block that shifts a fixed field` goes with `#correct` | `AddressFieldPanel.test.ts` |
| AC-32 | `address edit popup draws the search icon and removes it on close` (new) | `AddressEditPopupWindow.test.ts` |
| AC-34 | `address edit trigger keeps the selection through the press that opens` (new) | `AddressEditTrigger.test.ts` |
| AC-27, AC-30, AC-31, AC-33, AC-34, AC-35 | One new scenario each, with the name of the criterion | `tests/live/scenarios/` |
| AC-7, AC-15, AC-16, AC-18, AC-20, AC-21, AC-24, AC-25 | The scenarios of today, with the bottom case of AC-20 measured from the bottom edge and AC-18 with the list open | `tests/live/scenarios/` |

The direction, `bottom` and the room have unit tests of their own in `AddressFieldPanel.test.ts`, and the rules of the
surface in `tests/styles/AddressActions.test.ts`.

### Choices

- **One grown surface, not a separate card for the list.** A second box would need its own radius, shadow and water,
  and a frame between the two that FR-6 does not want.
- **Our own direction, not Vivaldi's class.** The class says `above` also in a bar at the top.
- **CSS decides between the badge and the search icon.** Vivaldi changes the class of the badge while the person types;
  a rule follows it at once and leaves nothing to restore.
- **Prevent one `mousedown`, not select again later.** A second selection after the press would also undo a caret that
  the person placed on purpose. The cost: the press that opens the panel cannot start a selection by dragging.
- **Vivaldi's rows and colors stay.** The panel does not restyle suggestions (FR-6).

### Risks

- **The shape depends on Vivaldi's `.UrlField`, `.OmniDropdown` and `.button-badge`.** They were the same on stable and
  snapshot; the live scenarios are the alarm for a later version.
- **Settings that change the field**, such as Vivaldi's own corner radius or a denser interface, were not measured. The
  panel sets its own height, radius and font size, so they should not reach it.
- **The synthetic `mousedown` reaches every listener of the window.** Ours that close on an outside press (icon picker,
  bottom menu, archive panel) close too, as with a real press outside; the drag listeners ignore `body`.
- **macOS is not measured.** The lab has no macOS runner; nothing here depends on the system except the font.
- **A very narrow window.** Under 576 px the panel is the window less 16 px, by AC-3; the text keeps 48 px on the left
  and 104 px on the right.
