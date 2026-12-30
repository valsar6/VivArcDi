# 119 Clear icons in the address bar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-28 (in chat: approved design and tasks) |
| Amendment | 2026-12-30: the site information icon is a lighthouse (FR-1, AC-1, AC-11). See [the amendment](#amendment-of-2026-12-30-the-lighthouse). Approved by Tore, 2026-12-30, in chat |

It says **how**; the spec says **what**. File references are those of `9bf2d225` (0.118.0). The
measurements marked **T1** were taken on real Vivaldi (stable 8.3 and snapshot 8.4) and are recorded in
[Measured](#measured); they corrected the bookmark anchor, the native Translate item in a narrow bar,
the panel outline and the popup appearing check. No number below is guessed.

## Approach

One group of buttons keeps its place at the right of the tab-bar address field. It gains a **Translate**
button of VivArcDi, first in the group, only while Vivaldi draws its native Translate item. The info icon
of the open address gets a real drawing, and while the address is open the group shows only **Copy link**
and **Translate** beside it. Vivaldi's bookmark button and native Translate item leave the layout of the
tab-bar field without leaving the DOM, so their popups still work.

```text
address field, at rest
[Translate*] [extension] ... [Copy link] [Site controls]   (* only when Vivaldi offers Translate)

address field, open (the native field is the panel)
[Translate*] [Copy link]                             (i)   (* only when offered)
```

- The drawing and label of Translate follow one state: translated tabs of the active tab. The state
  exposes the active tab and announces when a tab is translated, reverted or navigated.
- Vivaldi's native page buttons are marked as today. The mark now also tells when it changes, and it is
  taken before the first set of buttons is built, so a page that offers Translate shows it in the first
  paint of the group.
- The visual unknowns of the spec (the heavy outline, the bar touching the navigation row, spacing in
  the open panel, the collapsed bookmark and Translate item) were measured by T1 and recorded in
  [Measured](#measured); the rules below already carry the chosen declarations.

The panel of 096 does not change: its Translate row keeps working as before, and its `TranslatePageAction`
and `TranslatedTabs` behavior stay as 096 describes.

## Components

| Class or file | Responsibility | Change |
|---|---|---|
| `src/modules/addressactions/TranslateAction.ts` | `AddressAction` for Translate: label, lit state, native dialog or revert | New |
| `src/modules/addressactions/AddressAction.ts` | `AddressActionId` adds `'translate'` | Changed |
| `src/modules/addressactions/AddressActionSet.ts` | Builds Translate first from the active tab and native mark; starts `TranslatedTabs` when Translate or the panel needs it | Changed |
| `src/modules/addressactions/AddressState.ts` | Reports the active tab, not only whether it has an address | Changed |
| `src/modules/addressactions/AddressActions.ts` | Starts marks before the bar, includes `translate` in the guard, passes the active tab, redraws on mark changes | Changed |
| `src/modules/addressactions/AddressActionsOptions.ts` | `translate: Option.boolean(true)` | Changed |
| `src/modules/addressactions/NativePopupEscape.ts` | Waits for the appearing animation before pressing the native button, so Escape closes a popup pressed right after opening | Changed |
| `src/modules/addressactions/PopupAppearing.ts` | `isAppearing` also true while a popup animation is running (Vivaldi 8.4 Web Animations API) | Changed |
| `src/modules/addressactions/NativePageButtons.ts` | Tells when the marks change; same mark rule | Changed |
| `src/modules/addressactions/panel/TranslatePageAction.ts` | `TranslatedTabs` accepts an optional change callback, called only when the set changes | Changed |
| `src/modules/addressactions/AddressIcons.ts` | `translate` (moved from `PanelIcons`) and `info` drawings | Changed |
| `src/modules/addressactions/panel/PanelIcons.ts` | `translate` points to `AddressIcons.translate` | Changed |
| `src/modules/addressactions/popups/AddressEditInfoButton.ts` | Draws `AddressIcons.info`; label, attributes and action stay | Changed |
| `src/modules/addressactions/popups/AddressFieldPanel.ts` | Clamps the panel top 4 px below the navigation row (`nestedButtons`) | Changed |
| `src/modules/addressactions/popups/AddressEditPopupWindow.ts`, `AddressActionSet.ts` | Pass `navigation` to the panel | Changed |
| `src/styles/address-actions.scss` | Info icon reset, open-panel row, lit Translate, hidden bookmark and its 22 px anchor, narrow rule, panel border and `outline: none` | Changed |
| `src/styles/site-controls.scss` | Marked native Translate item takes no room, stays laid out with `display: flex !important` and keeps its popup visible | Changed |
| `src/styles/_tokens.scss` | Address button selectors, panel inset, bookmark tokens | Changed |
| `src/config.json` | `"translate": true` under `address-actions` | Changed |

## Signatures

```ts
// AddressActionsOptions.ts
export const ADDRESS_ACTIONS_OPTIONS = OptionSchema.of({
  copyLink: Option.boolean(true),
  siteControls: Option.boolean(true),
  extensionShortcut: Option.boolean(true),
  translate: Option.boolean(true),
  toastMs: Option.number(DEFAULT_TOAST_MS, { min: MIN_TOAST_MS, max: MAX_TOAST_MS }),
  addressEdit: Option.boolean(false),
});

// AddressAction.ts
export type AddressActionId = 'copyLink' | 'siteControls' | 'extensionShortcut' | 'translate';

// TranslateAction.ts
export interface TranslateActionParts {
  /** The active tab as it is now; read at run time, not copied at construction. */
  activeTab: () => chrome.tabs.Tab | undefined;
  pageTools: Pick<BrowserPageTools, 'canTranslate' | 'revertTranslation'>;
  translated: Pick<TranslatedTabs, 'has'>;
  /** Vivaldi's Translate button, null while it is not drawn. */
  translateButton: () => HTMLElement | null;
  /** Closes the open address panel, if open, before the footer action runs. */
  closeAddress: () => void;
  logger: Logger;
}

export class TranslateAction implements AddressAction {
  public readonly id = 'translate';
  public readonly icon: string;
  public readonly needsAddress = false;
  public get label(): string;
  public get attributes(): Readonly<Record<string, string>> | undefined;
  public constructor(parts: TranslateActionParts);
  public run(): Promise<void>;
}

// AddressActionSet.ts
public setActiveTab(tab: chrome.tabs.Tab | undefined): void;
public current(): AddressAction[];

// AddressState.ts
constructor(
  tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>,
  onChange: (tab: chrome.tabs.Tab | undefined) => void,
);

// Panel/TranslatePageAction.ts
export class TranslatedTabs {
  constructor(
    pageTools: Pick<BrowserPageTools, 'onTranslationChanged'>,
    tabs: Pick<BrowserTabs, 'onUpdated'>,
    logger: Logger,
    onChange?: () => void,
  );
}

// NativePageButtons.ts
export interface NativePageButtonsDependencies {
  document: Document;
  root: Element;
  items: string;
  watch?: SubtreeWatcher;
  timing?: FrameTiming;
  /** Called once when the set of marked items changes. */
  changed?: () => void;
}

// AddressIcons.ts
export class AddressIcons {
  public static readonly copyLink: string;
  public static readonly siteControls: string;
  public static readonly translate: string;
  public static readonly info: string;
}
```

`AddressActionSet.current()` returns `[translate?, ...extensions, copyLink?, siteControls?]` filtered by
the options and by what can work now. `AddressActionBar` keeps a button whose `id`, `label` and
`attributes` are unchanged, so a new `TranslateAction` with the same drawing keeps its DOM button; the
action reads `activeTab()` at run time.

## Rules

### The option (FR-9, NFR-2)

- `translate` is a schema option of the module and a key of `address-actions` in `src/config.json`,
  default `true`. The guard of `AddressActions.start` (`AddressActions.ts` lines 44-50) includes it:
  the module starts only when no option at all is on.
- No settings-page switch is added: the Settings page of 075 switches a module's `enabled` only
  (`SettingsOverrides.apply`), and a per-option switch is out of 075's scope. The option behaves like
  `copyLink`, `siteControls` and `extensionShortcut`, which are also `config.json` options.
- With `translate: false` the address bar draws no Translate button; Vivaldi's own Translate item keeps
  its existing hidden treatment and the 096 panel row stays.

### Translate in the address bar (FR-2 to FR-4, AC-2 to AC-4, AC-10)

- `AddressActionSet` builds a `TranslateAction` only when `options.translate`,
  `pageTools.canTranslate()` and `NativePageButtons.find(document)` are all true. Otherwise it returns
  null and no placeholder is added; the other actions keep their order.
- `label` is `PANEL_TEXTS.showOriginal` when `translated.has(activeTab()?.id)` and
  `PANEL_TEXTS.translate` otherwise. `attributes` is `{ 'aria-pressed': 'true' }` when translated and
  undefined otherwise. `AddressButton` already copies `aria-label`, `title` and extra attributes
  (`AddressButton.ts` lines 16-24); the icon is `AddressIcons.translate`.
- `run()` reads `activeTab()` again. Without a tab id it does nothing. If translated, it calls
  `closeAddress()`, then awaits `revertTranslation(tabId)`; a rejection logs
  `PANEL_LOGS.revertError(message)` and returns. Otherwise it reads `translateButton()`, returns if null,
  calls `closeAddress()`, then `nativeClick(native)`. It never calls Vivaldi's translation API for the
  dialog and never throws to the click handler.
- The panel action of 096 stays the source of the dialog text and the revert rule; `TranslateAction`
  shares `PANEL_TEXTS` and `PANEL_LOGS` with it and uses `nativeClick` of `NativeClick.ts`.
- `TranslatedTabs` starts when either the 096 panel exists (`controlsWindow !== null`) or
  `options.translate` is on, because the address button needs the state even without the panel. Its
  optional `onChange` runs only when a tab id is added to or removed from its set, including when a URL
  update clears a translated tab. The logger line of 096 stays as it is.
- `AddressState` follows the active tab's id and address. It emits when either changes, passing the
  active `chrome.tabs.Tab | undefined` instead of a boolean. `AddressActions` sets the bar's address
  availability and `AddressActionSet.setActiveTab(tab)`, then redraws. Initial construction of the bar
  happens before `AddressState.start`; the Translate button can be drawn first and its action still
  reads the tab later.

### Marks and redraws (FR-2, FR-7)

- `NativePageButtons` keeps the mark rule of 096 (`NativePageButtons.ts` lines 25-28 and 78-80):
  a direct child of `addressFieldItems` with exactly `button-toolbar` and one UUID is marked. It now
  remembers the marked elements, invokes `changed` once when the marked set differs (an item appears,
  changes class or disappears), and invokes nothing on `stop`.
- `AddressActions.start` creates `#task` and starts `NativePageButtons` before `AddressActionSet` and
  `AddressActionBar` are built, so `set.current()` and the first `new AddressActionBar` see the mark of
  the page. The `changed` callback is `(): void => this.#task?.request()`, so a Vivaldi redraw that adds
  or removes Translate redraws the group on the next frame. `AddressActionBar` reuses the unchanged
  buttons, so only the first item is added or removed.
- Existing `#followTabs` (extension refresh on tab activation) and `#redraw` stay.

### The site information icon (FR-1, AC-1)

- `AddressIcons.info` is a stroked 16 px SVG with the same attributes as `AddressIcons.copyLink`: a
  circle (`M8 2.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11z`), a stem (`M8 7.2v3.8`) and a dot
  (`M8 5.2h.01`), 1.5 stroke, round caps and joins, `aria-hidden="true"`.
- `AddressEditInfoButton` sets `button.innerHTML = AddressIcons.info` when it creates the button; its
  `type`, `aria-label`, `title`, attribute, mousedown and click handlers and the `Site information` label
  stay unchanged (`AddressEditInfoButton.ts` lines 17-32).
- In `address-actions.scss` the rule that ends in `#{$address-panel-info}` (currently lines 124-131)
  keeps its absolute position, z-index 3 and size, and gains the look of a group button: inline-flex
  centering, no margin/padding/border, transparent background, the resting color mix, the hover tint,
  the radius token and the 2 px accent `:focus-visible` outline. Its SVG is 16 px. This removes the
  browser's default button border and background seen in the spec's screenshot.

### Open address: row, border and navigation row (FR-5, FR-8, AC-5, AC-6, AC-9)

- While the field carries `data-vivarcdi-popup="address"`, the group shows only Translate (if drawn)
  and Copy link: the extension and Site controls rules get `display: none` under the panel selector;
  the group gets `visibility: visible`, a panel-relative position and the info icon's z-index. Hidden
  buttons take no room. Copy link remains a normal button: its `mousedown` is prevented
  (`AddressButton.ts` line 24), the click target is inside the field anchor, and
  `AddressEditPopupWindow.#onClick` closes only for the dropdown, so the panel stays open and keeps the
  input focus (FR-5, AC-6).
- Geometry: the info icon is at `top: $address-panel-inset` and `right: $address-panel-inset` of the
  field. The group's visible row has `right: calc($address-panel-inset + $address-button-size + $address-gap)`
  and the same top, so its last button (Copy link) sits 2 px left of the info icon and the buttons have
  the group's 2 px gap. With Translate it spans two 22 px buttons; without it Copy link sits last.
  `$address-panel-inset: 4px` replaces the two literal 4 px values.
- **Containing block (measured by T1)**: the group is inside the field's right `.toolbar-insideinput`,
  which is static; the group's `offsetParent` is the fixed `.UrlBar-AddressField`, so the absolute rule
  is relative to the fixed field and the coordinates above hold. No placement variable is written.
- **Panel look (FR-8)**: `address-actions.scss` lines 112-118 already set a 1 px border in
  `--colorBorder`, radius 12, the soft shadow token and visible overflow. T1 found the heavy dark
  outline comes from Vivaldi's `.UrlBar-AddressField:focus-within` rule (`outline: 2px solid
  var(--colorHighlightBg); outline-offset: -2px`). The panel rule adds `outline: none`, keeping exactly
  the 1 px theme border and soft shadow.
- **Navigation row (FR-8)**: `AddressFieldPanel.#placed` (`AddressFieldPanel.ts` lines 99-115) takes the
  resting field top from the toolbar offset and does not read the Back/Forward/Reload row. T1 measured
  the field and the `nestedButtons` row in all placements: the row bottom is 4 px above the resting
  field top. `AddressFieldPanelDependencies` and `AddressEditParts` gain
  `navigation?: () => HTMLElement | null`, read through `NavigationRow.find` with `selectors.get('nestedButtons')`
  in `AddressActionSet.#buildAddressWindow`; `#placed` raises `top` to `Math.max(top, rowBottom +
  DEFAULT_GAP)`, still within the 4 px top tolerance of 082 AC-15. `AddressEditPopupWindow` forwards
  `navigation` to the panel. Vivaldi gives the same class to the row of the tabs and workspace buttons,
  whose bottom sits below the pill top in the default lab layout, so `NavigationRow.find` takes only the
  row that holds the Back, Forward and Reload buttons; that other row never moves the panel (measured on
  the 2026-12-29 watch, 16 px on 8.4 and 17.5 px on 8.3).

### Bookmark and native Translate item (FR-6, FR-7, AC-7, AC-8)

- Bookmark: under `#{$root}#{$page-buttons}` (the mark `NativePageButtons` sets while the module runs),
  rules in `address-actions.scss` collapse the tab-bar field's `.BookmarkButton` and its inner
  `.BookmarkButton-Button button`: `width: 0`, `min-width: 0`, `max-width: 0`, no margin/padding,
  `overflow: visible`, `visibility: hidden`. The `.button-popup` inside keeps `visibility: visible`.
  The selector is `$tab-bar-address-field`, so the main bar's bookmark button is untouched (NFR-4). The
  button stays in the DOM for Cmd/Ctrl+D and for a popup opened another way. `FloatingPopup` and
  `NativePopupEscape` keep working with the existing `bookmarkPopup` and `bookmarkButton` selectors.
  T1 found that a collapsed wrapper (0 px wide) moves Vivaldi's popup centering left by 11 px, so the
  popup crosses the column's 6 px scrollbar strip and loses points to it; the rule gives
  `.BookmarkButton-Button` `padding-left: $address-button-size` (22 px): its 22 px border box stays the
  box Vivaldi 8.3 centers the popup on, while the zero-width inner button that Vivaldi 8.4 uses as the
  CSS anchor (`anchor-name`) moves to the wrapper's right edge, the place of the native button's right
  edge, so the popup opens at `107 → 463` in stable and `118 → 474` in snapshot left placement, and
  `838 → 1194` in both right placements, all with 25/25 grid points. T1 also found that Vivaldi ignores
  a press on the native button while the popup is in its appearing animation: 8.3 marks it with
  `button-popup-appear` without `button-popup-appear-done`, and 8.4 plays it as Web Animations API
  animations without those classes; `isAppearing` accepts either, and `NativePopupEscape` waits for
  `isAppearing` to end (polling every 50 ms, at most 750 ms) before pressing. Probes are in
  [Measured](#measured); the existing `bookmark popup floats above the page` scenario is run in T6.
- Native Translate item: the existing marked rule in `site-controls.scss` lines 7-9 stays
  `visibility: hidden` (not `display: none`, so the dialog can remain visible) and gains `display: flex
  !important`, `width: 0; min-width: 0; max-width: 0; margin: 0; padding: 0; overflow: visible;` so the
  item takes no room and stays laid out in a narrow bar. `.button-popup` keeps `visibility: visible`.
  T1 found Vivaldi's own `.tabs-left #tabs-tabbar-container:not(.wide) ... .button-toolbar` rule sets
  `display: none` at a 190 px sidebar (whose bar class is `left horizontal-pinned-tabs`, without
  `.narrow`), which made the dialog 0×0; `display: flex !important` overrides it. The dialog stays
  fully visible at both full and 190 px widths without a new floating rule. AC-8 presses the Translate
  button of our group, so it works in the narrow sidebar (the bar expands on hover before the address
  is opened).

### Lit Translate and narrow bars (FR-4, NFR-3)

- `#{$root} #{$address-group} #{$address-translate}[aria-pressed="true"]` takes the accent color
  `var(--colorHighlightBg, #{$accent-fallback})` and a tinted accent background (the color-mix formula
  of the hover tint), with the icon stroke already `currentColor`. The selector beats the base hover and
  focus rules, so the lit state stays visible under the pointer; the 2 px focus outline is unchanged.
  T1 measured the light theme accent `rgb(93,122,238)` and the 12% tint; the dark theme shares the
  same highlight token formula, and AC-11 checks both themes.
- Narrow vertical bars keep the 080 rules: Copy link and extension shortcuts hidden, group centered,
  Site controls alone among our buttons. A narrow rule hides `$address-translate` with
  `display: none` too. When the address is open in such a bar, the panel-specific rule restores the
  open row (Copy link, Translate) and wins by including both `#{$narrow-vertical-tab-bar}` and
  `#{$address-panel}` in its selector, so the user can still copy or translate while editing.

### Texts and logs

| Use | Text | Source |
|---|---|---|
| Translate label when not translated | `Translate` | `PANEL_TEXTS.translate` (existing) |
| Label when translated | `Show original` | `PANEL_TEXTS.showOriginal` (existing) |
| Lit state attribute | `aria-pressed="true"` | New, on the button while translated |
| Revert failure | `PANEL_LOGS.revertError(message)` | Existing, logged by `TranslateAction` on a rejected revert |
| Missing API or native button | No new text or log | NFR-2: the button is left out |

No new user-visible string is introduced; no new log message is introduced.

### Configuration and tests to change

- `src/config.json`: add `"translate": true` to `address-actions` beside `copyLink` and `siteControls`.
- `tests/modules/addressactions/fakes.ts`: `action` accepts `translate`; add a fake native mark query
  and an active tab helper for the wiring tests.
- `tests/styles/AddressActions.test.ts`: the existing filter of `address actions collapse the native
  icon and keep its popup visible` must allow `display: none` in narrow rules and panel rules (it
  currently forbids every `display: none` except Copy link, extension and extension popup). The narrow
  test gains an assertion that Translate has a hidden narrow rule. The 082 test `address edit popup
  hides the pill buttons while open and restores them` is replaced by a test of the 119 rule (Copy link
  and Translate visible, extension and Site controls `display: none`, group placed beside the info icon);
  082 AC-11 is amended by 119. The old behavior is no longer valid.
- `tests/modules/addressactions/popups/AddressFieldPanel.test.ts`: add assertions for any placement
  properties introduced by T1, and for the navigation clamp if T1 requires it.
- `tests/modules/addressactions/panel/TranslatePageAction.test.ts`: add a test for the change callback;
  existing 096 tests and names stay.
- `tests/modules/addressactions/AddressActions.test.ts`: existing id expectations without a native mark
  stay as they are (Translate is absent); add the AC-2 and AC-10 cases with a marked fake item.
- `tests/modules/addressactions/NativePageButtons.test.ts`: the existing stylesheet assertions
  (`display: none` and `visibility: hidden` selectors) stay true if the marked rule only gains
  declarations; add the `changed` callback cases.

## T1 measurements to record

T1 adds a `Measured` subsection with the actual values and the chosen declarations, and corrects this
design where they differ. No implementation task assumes a number for these rows.

| What | What T1 records |
|---|---|
| Open panel outline and border | Computed `border`, `outline`, `box-shadow`, `background`, matched rules and the panel rect; the heavy dark outline's cause and the declarations that reset it |
| Navigation row | Rect of the panel and of `nestedButtons` in left, right and compact placements; whether a clamp is needed and its gap |
| Open-panel icons | `offsetParent` of the group, rects and centers of Translate, Copy link and the info icon; equal 2 px steps and hit test at each icon |
| Bookmark | Width/visibility of `.BookmarkButton` and its inner button, main-bar bookmark unchanged, and a probe of the hidden button's popup |
| Native Translate item | Box of the marked item and rect, hit test and clipping of `TranslatePopup` at a full and a 190 px sidebar; whether a floating rule is needed |
| Translate page | A reachable page where Vivaldi offers Translate (recommended: local `http://127.0.0.1:<port>` with `<html lang="de">` and an article; else the lab-reachable page), its markup and the native button and dialog selectors |
| Spacing and size | Resting group rects and steps in the existing bar, plus the open panel; whether the group changes the field size (NFR-1) |
| Lit contrast | The accent color and background in the light and dark themes, and where the lit state is clearly distinct |

## Measured

T1 ran the probe scenario on the GitHub live lab (Ubuntu, default light theme, Vivaldi stable
8.3.4191.64, window 1260×1004, sidebar 360 px wide). Values are CSS pixels from `getBoundingClientRect`
and `getComputedStyle`; the probe was removed before the last run.

### Open panel outline and border

- Panel rect: left placement `8, 145.5 → 356, 175.5` (348×30); right placement `904, 145.5 → 1252,
  175.5`; compact placement `8, 105.5 → 356, 135.5`.
- Computed panel: `border: 1px solid rgb(219, 219, 219)` (theme `--colorBorder`), `border-radius: 12px`,
  `box-shadow: color(srgb 0.219608 0.219608 0.219608 / 0.24) 0px 8px 24px 0px`, `background-color:
  rgb(245, 245, 245)`, `position: fixed`, `overflow: visible`, `outline: none`.
- The heavy outline came from Vivaldi's `.UrlBar-AddressField:focus-within { outline: 2px solid
  var(--colorHighlightBg); outline-offset: -2px }`; the light theme accent measured `rgb(93, 122, 238)`.
  `.unified-ui ...` sets `border-color: transparent`, and the panel rule puts the 1 px `--colorBorder`
  back. The panel rule adds `outline: none` and keeps the border, radius and soft shadow.
- After merging [122](../122-type-and-shadow-tokens/spec.md), `$address-panel-shadow` follows the
  shared `elevation(3)` scale: the panel keeps the 1 px theme border and adds the scale's edge and
  `0 8px 20px` shadow; `tests/styles/AddressActions.test.ts` asserts that token's output.

### Navigation row

- Left placement: `nestedButtons` navigation row `7, 104.5 → 355, 141.5` (348×37, with Back, Forward
  and Reload); panel top 145.5 = row bottom 141.5 + 4.
- Right placement: row `905, 104.5 → 1253, 141.5`; panel top 145.5 = 141.5 + 4.
- Compact placement: row `7, 64.5 → 355, 101.5`; panel top 105.5 = 101.5 + 4.
- The clamp uses the existing `DEFAULT_GAP` (4 px) below the navigation row and keeps the panel
  within the 4 px top tolerance of 082 AC-15. No placement property is written for the group.

### Open-panel icons

- Field rect `8, 145.5 → 356, 175.5` (348×30), `position: fixed`, z-index 99999.
- The group is `position: absolute` inside the field's right `.toolbar-insideinput` (static); its
  `offsetParent` is the fixed `.UrlBar-AddressField`, so the panel-relative coordinates hold without
  placement variables.
- Group `281, 150.5 → 327, 172.5` (46×22), `gap: 2px`, `top: 4px`, `right: 28px`, z-index 3.
- Centers: Translate `(292, 161.5)`, Copy link `(316, 161.5)`, info `(340, 161.5)`; steps 24 px and
  24 px; hit test true at all three centers; Site controls `display: none`.

### Bookmark

- Stable 8.3, collapsed sidebar bookmark in left placement with the long list: `.BookmarkButton` width 0
  at x 274, `visibility: hidden`; wrapper `.BookmarkButton-Button` `274, 132 → 296, 154` (22×22,
  `padding-left: 22px`), `visibility: hidden`, `overflow: visible`; inner `button` width 0 at 296 (right
  edge of the wrapper); Vivaldi does not use CSS anchoring.
- Stable 8.3 popup rect left placement `107, 160 → 463, 725.47` (356×565.47), `position: fixed`, z-index 10,
  `visibility: visible`; grid 25/25 points hit.
- Stable 8.3 popup rect right placement `838, 160 → 1194, 725.47`; wrapper `1172, 132 → 1194, 154`;
  grid 25/25.
- Before the anchor, wrapper width 0 put the left popup at `96, 160 → 452, 725.47`: column `1 → 361`
  with 6 px scrollbar strip (clientWidth 354, offsetWidth 360), the grid hit 20/25 and the misses hit
  `div#tabs-container.left` (the scrollbar strip). The 22 px box on `.BookmarkButton-Button` restores
  the popup center and gives 25/25; the rule resets only the wrapper padding, not the button.
- Snapshot 8.4, left placement: field `7, 120 → 349, 150` (342×30, 6 px narrower than 8.3);
  wrapper `274, 124 → 296, 146`; Vivaldi sets `anchor-name: --button-popup-anchor-N` on the inner
  `button`, which with `padding-left: 22px` sits at `296, 124 → 296, 146` (0 wide, right edge of the
  wrapper). With its previous `padding-right: 22px` the inner button stayed at 274 and the left popup
  opened at `96 → 452` with grid 20/25, all misses at `x = 358` hitting `div#tabs-container.left`.
  With `padding-left: 22px` the left popup is `118, 141.71 → 474, 717.21` (356×575.5), `position: fixed`,
  z-index 50, and the right popup `838, 141.71 → 1194, 717.21`; grid 25/25 both. The wrapper border box
  is the same `274 → 296` in both versions, so 8.3 keeps its 25/25.
- Stable and snapshot main-bar bookmark unchanged: stable field `241, 9 → 1012, 39`; mark
  `986, 13 → 1008, 35` (22×22, visible); inner button `987, 14 → 1007, 34` (20×20, visible).
- Escape timing on stable 8.3: the bookmark popup enters with `button-popup-appear
  button-popup-appear-active` (~305 ms, opacity 12% → 100%) and ends with `button-popup-appear-done
  button-popup-enter-done`. A native button press while the popup is still appearing is ignored by
  Vivaldi; a press after `enter-done` closes it (both with the product pointer sequence and with the
  live helper's).
- Escape timing on snapshot 8.4: the popup enters through the Web Animations API (two running
  animations, ~300 ms, opacity 0.23 → 1, transform `translateY(-3.29px)` → `none`) with no appear
  classes in `className`; `getAnimations()` is empty once it finishes. A press during the animation
  (opacity 0.34) is ignored and the popup stays open; a press after the animations end closes it. The
  live Escape at 28194 ms reached the capture listener with target `webview`; `NativePopupEscape`
  pressed the native button at 28465 ms, after the animations ended, and the popup closed.
- `isAppearing` therefore returns true for the appear class without `button-popup-appear-done` or while
  `getAnimations()` has a `running` animation. `NativePopupEscape` waits for `isAppearing(popup)` to
  become false (polling every 50 ms, at most 750 ms) before pressing the button; if the popup closes or
  leaves during the wait, it does not press.

### Native Translate item

- Full 360 px sidebar: marked item `.button-toolbar <uuid>` at `279, 124.5 → 279, 161.5` (0×37),
  `display: flex`, `visibility: hidden`, width/min/max 0, `overflow: visible`; inner button
  `279, 132 → 281, 154` (2×22); `offsetParent` is the field `7, 128 → 355, 158` (348×30).
- `TranslatePopup` full: wrapper fixed `129, 158.5 → 485.34, 393.27` (356.34×234.77), z-index 10,
  `data-vivarcdi-floating`; popup same rect, visible; grid 25/25; inside 1260×1004.
- 190 px sidebar (bar class `left horizontal-pinned-tabs`, width 190): field `7 → 185` (178×30). Vivaldi's
  `.tabs-left #tabs-tabbar-container:not(.wide) .UrlBar-AddressField:not(:focus-within)
  .UrlBar-UrlFieldWrapper + .toolbar .button-toolbar…` rule sets `display: none` on the marked item
  (our `.narrow` rule does not match because the bar has no `.narrow` class at 190 px), so the dialog
  measured 0×0 before the fix. With `display: flex !important` on the marked rule the item stays
  0×37 at x 110 and the dialog measures `279, 136.5 → 635.34, 371.27` (356.34×234.77), fixed, z-index
  10, floating, grid 25/25, inside 1260×1004, nothing outside. No extra floating rule is needed.

### Translate page

- Local fixture from `tests/live/scenarios/translatePage.ts`: `http://127.0.0.1:<port>/article`,
  `<!doctype html><html lang="de">` with title `Das Wetter in Berlin` and an `<article>` with an `h1`
  and two paragraphs. Vivaldi offers Translate on it; the native item is marked
  `[data-vivarcdi-native-page-button]` (`.button-toolbar` plus a UUID) with its inner `button`.
- The native dialog is `.TranslatePopup` inside the `.button-popup` wrapper; the sticky bar state is
  `left wide horizontal-pinned-tabs` at 360 px, `left horizontal-pinned-tabs` at 190 px.

### Spacing and size

- Resting, 360 px sidebar: field `7, 128 → 355, 158` (348×30). With Translate the group is
  `281, 132 → 351, 154` (70×22, gap 2): Translate `281 → 303`, Copy link `305 → 327`, Site controls
  `329 → 351`, steps 24 px. Without Translate the group is `305 → 351` (46×22): Copy link `305 → 327`,
  Site controls `329 → 351`. The field stays 348×30 either way (NFR-1).
- 190 px sidebar: field `7 → 185` (178×30); group `111, 132 → 181, 154` (70×22): Translate `111 → 133`,
  Copy link `135 → 157`, Site controls `159 → 181`.
- The open panel keeps the same 348×30 field and 24 px icon steps (see above).

### Lit contrast

- Light theme `--colorHighlightBg` measured `rgb(93, 122, 238)`; the lit background is
  `color-mix(in srgb, var(--colorHighlightBg) 12%, transparent)` and the icon uses `currentColor` in
  the accent. Resting icon color measured `color(srgb 0.219608 0.219608 0.219608 / 0.7)` (70% ink).
- The lab runs the default light theme. The dark theme uses the same highlight and tint tokens; the
  AC-11 live scenario checks the resting, open and lit icons over the field in both themes.
- AC-11 measured in the live lab on stable 8.3.4191.64 and snapshot 8.4.4255.6, two runs each:
  `vivarcdi-light` rest and open icons `5.99:1`, lit Translate `3.40:1`; `vivarcdi-dark` rest icons
  `8.94:1` at rest and `8.33:1` with the address open, lit Translate `5.14:1` at rest and `4.35:1`
  with the address open. Every ratio is above the 3:1 threshold.

### Clarity in light and dark (AC-11)

- The live scenario `the address bar icons stay clear in light and dark` runs on the Translate page
  with the address in the tab bar, once in `vivarcdi-light` and once in `vivarcdi-dark`. In each theme
  it reads the rest icons (Translate, any pinned extensions, Copy link, Site controls) and the
  open-panel icons (Translate, Copy link, Site information).
- It checks that each visible button is 22×22 px and holds a 16×16 px `svg` with
  `viewBox="0 0 16 16"`, `stroke="currentColor"`, `stroke-width="1.5"`, `fill="none"`, round caps and
  joins, `aria-hidden="true"`, at least one non-empty path and a drawing centred in the button; that
  the icons share a row and equal steps; that the resting color composited over the field has at
  least 3:1 contrast; and that Translate with `aria-pressed="true"` differs from the rest color and
  has at least 3:1 contrast against its tinted background. The colors are resolved with a canvas and
  composited over the ancestor backgrounds over `--colorBg`; the reading notes the ratios in the lab
  report.

## Acceptance criteria to checks

| AC | Test or check | Where |
|---|---|---|
| AC-1 | `the site information button draws its icon` | `tests/modules/addressactions/popups/AddressEditInfoButton.test.ts` (new) |
| AC-2 | `translate is the first address button while vivaldi offers it` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-3 | `translate in the address bar opens the native dialog` | `tests/modules/addressactions/TranslateAction.test.ts` (new) |
| AC-4 | `translate in the address bar shows the original of a translated page` | `tests/modules/addressactions/TranslateAction.test.ts` (new) |
| AC-5 | `the open address shows evenly spaced icons` | `tests/live/scenarios/the-open-address-shows-evenly-spaced-icons.live.ts` (new) |
| AC-6 | `copy link works while the address is open` | `tests/live/scenarios/copy-link-works-while-the-address-is-open.live.ts` (new) |
| AC-7 | `the bookmark button leaves the sidebar address bar` | `tests/live/scenarios/the-bookmark-button-leaves-the-sidebar-address-bar.live.ts` (new) |
| AC-8 | `the translate dialog is visible from the address bar` | `tests/live/scenarios/the-translate-dialog-is-visible-from-the-address-bar.live.ts` (new) |
| AC-9 | `the open address keeps clear of the navigation row` | `tests/live/scenarios/the-open-address-keeps-clear-of-the-navigation-row.live.ts` (new) |
| AC-10 | `translate is not drawn when its option is off` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-11 | `the address bar icons stay clear in light and dark` | `tests/live/scenarios/the-address-bar-icons-stay-clear-in-light-and-dark.live.ts` (new) |

The live scenarios use the helpers of `tests/live/scenarios/addressActions.ts`, `addressEdit.ts`,
`addressPopups.ts` and `compactBar.ts`; the Translate page is served by a new helper beside them so
AC-5, AC-8 and the dialog findings share one page. AC-8 uses a 190 px sidebar and the Translate button of
our group on the page T1 found; the scenario asserts the dialog rect is inside the window and its
points hit the dialog.

## Risks

- **Open-panel geometry.** The group's containing block may be `.toolbar-insideinput` rather than the
  field, and a containing block can shift a fixed field. T1 measures it before T5 writes the rule; the
  spec's AC-5 has no margin for a wrong row.
- **Hidden native buttons and their popups.** Making the bookmark and native Translate items 0 px wide
  can move or clip their popups. T1 checks the bookmark scenario and the Translate dialog at 190 px;
  visibility (not `display: none`) and a floating rule are the fallbacks.
- **Reader Mode and 119.** 104 (Draft) keeps Reader Mode first of the pill; when both are implemented,
  Reader Mode precedes the VivArcDi group and Translate is first of the group. This design places
  Translate first in the group, as 119 AC-2 says; 104 remains a separate, unapproved spec.
- **Settings switch.** The `translate` option exists in the module schema and `config.json`, as the
  other address action options do; no switch exists in the Settings page, because 075 supports only
  `enabled`. A settings toggle needs a 075 amendment and is not in this spec.
- **Light and dark themes.** The accent and tint formulas exist in the tokens; the visual contrast of
  the lit Translate button and the info icon is checked by T1 and by the AC-11 live scenario.

## Amendment of 2026-12-30: the lighthouse

It replaces what [The site information icon](#the-site-information-icon-fr-1-ac-1) says of the drawing: the circle, the
stem and the dot leave `AddressIcons.info`. The button, its label, its title, its handlers and its style do not change.

### What changes

| File | Before | After |
|---|---|---|
| `src/modules/addressactions/AddressIcons.ts` | `svg(paths)` draws strokes only; `INFO_PATHS` is a circle, a stem and a dot | `svg(paths, filled)` adds filled paths with `fill="currentColor" stroke="none"`; `info` is the lighthouse of the table in the spec, with the lamp as the closed path `M8 1.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z` |
| `tests/modules/addressactions/popups/AddressEditInfoButton.test.ts` | Looks for the circle, the stem and the dot | Looks for the filled tower and lamp and for the stroked base and rays |
| `tests/live/scenarios/the-address-bar-icons-stay-clear-in-light-and-dark.live.ts` | Reads the contrast of the strokes | Also reads the computed `fill` of the filled paths, which must equal the color of the strokes |

### Choices

- **The `svg` keeps `fill="none"`.** Only the two filled paths set a fill, so the checks of AC-11 on the `svg` and
  the other icons stay as they are.
- **A second, optional list of paths, not a general drawing format.** One icon needs it.

### Risks

- At 16 px on a screen with a scale of 1 the rays are 2 px long and can look soft. The live scenario saves a
  screenshot of both themes, which is looked at before the pull request is announced.
