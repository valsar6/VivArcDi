# 119 Clear icons in the address bar: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-28 (in chat: approved design and tasks) |

It says **how**; the spec says **what**. File references are those of `9bf2d225` (0.118.0). The
measurements marked **T1** are not known yet: they are taken on a real Vivaldi by T1 and written here
before the CSS and the live scenarios are finalized. No number below is guessed.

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
  the open panel, the collapsed bookmark and Translate item) are measured by T1. This design fixes what
  the code shows and states what T1 decides.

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
| `src/modules/addressactions/NativePageButtons.ts` | Tells when the marks change; same mark rule | Changed |
| `src/modules/addressactions/panel/TranslatePageAction.ts` | `TranslatedTabs` accepts an optional change callback, called only when the set changes | Changed |
| `src/modules/addressactions/AddressIcons.ts` | `translate` (moved from `PanelIcons`) and `info` drawings | Changed |
| `src/modules/addressactions/panel/PanelIcons.ts` | `translate` points to `AddressIcons.translate` | Changed |
| `src/modules/addressactions/popups/AddressEditInfoButton.ts` | Draws `AddressIcons.info`; label, attributes and action stay | Changed |
| `src/modules/addressactions/popups/AddressFieldPanel.ts` | Writes panel placement variables if T1 finds the group needs them; clears the navigation row if T1 finds an overlap | Measured by T1 |
| `src/styles/address-actions.scss` | Info icon reset, open-panel row, lit Translate, hidden bookmark, narrow rule, panel border and outline | Changed |
| `src/styles/site-controls.scss` | Marked native Translate item takes no room while its popup stays visible | Changed |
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
- **T1 checks the containing block**: the group is inside the field's right `.toolbar-insideinput`, not
  a direct child of the field. If that container is static, the absolute rule is relative to the fixed
  field and the coordinates above hold. If it is positioned, T1 records its rect and the design changes
  before T5: either the offset is derived from the container's rect through custom properties written by
  `AddressFieldPanel`, or the panel placement writes the group origin in the same way, taking the
  containing block into account (the test of `AddressFieldPanel.test.ts` lines 134-141 proves a fixed
  field can be shifted by a containing block).
- **Panel look (FR-8)**: `address-actions.scss` lines 112-118 already set a 1 px border in
  `--colorBorder`, radius 12, the soft shadow token and visible overflow. T1 reads the computed
  `border`, `outline`, `box-shadow`, `background` and matched rules of the open field and its toolbar to
  find why the screenshot shows a heavy dark outline; the panel rule resets the offending native
  declaration and keeps exactly the 1 px theme border and soft shadow.
- **Navigation row (FR-8)**: `AddressFieldPanel.#placed` (`AddressFieldPanel.ts` lines 99-115) takes the
  resting field top from the toolbar offset; it does not read the Back/Forward/Reload row. T1 measures
  the field rect and the `nestedButtons` selector's rect in all placements. If the open field can touch
  or overlap that row, `AddressFieldPanelDependencies` and `AddressEditParts` gain
  `navigation?: () => HTMLElement | null` (from `selectors.get('nestedButtons')` in
  `AddressActionSet.#buildAddressWindow`), and `#placed` raises `top` to the row's bottom plus the gap
  T1 measures, still within the 4 px top tolerance of 082 AC-15. No clamp is added while T1 finds no
  overlap.

### Bookmark and native Translate item (FR-6, FR-7, AC-7, AC-8)

- Bookmark: under `#{$root}#{$page-buttons}` (the mark `NativePageButtons` sets while the module runs),
  rules in `address-actions.scss` collapse the tab-bar field's `.BookmarkButton` and its inner
  `.BookmarkButton-Button button`: `width: 0`, `min-width: 0`, `max-width: 0`, no margin/padding,
  `overflow: visible`, `visibility: hidden`. The `.button-popup` inside keeps `visibility: visible`.
  The selector is `$tab-bar-address-field`, so the main bar's bookmark button is untouched (NFR-4). The
  button stays in the DOM for Cmd/Ctrl+D and for a popup opened another way. `FloatingPopup` and
  `NativePopupEscape` keep working with the existing `bookmarkPopup` and `bookmarkButton` selectors;
  T1 probes the hidden button and its popup, and the existing `bookmark popup floats above the page`
  scenario is re-run in T6.
- Native Translate item: the existing marked rule in `site-controls.scss` lines 7-9 stays
  `visibility: hidden` (not `display: none`, so the dialog can remain visible) and gains
  `width: 0; min-width: 0; max-width: 0; margin: 0; padding: 0; overflow: visible;` so the item takes no
  room. `.button-popup` keeps `visibility: visible`. T1 measures the marked item's box and the
  `TranslatePopup` rect and hit test at full and at a 190 px sidebar; if the dialog is pushed or clipped
  at the narrow width, the fix is a floating rule for that dialog like the 080/096 floating popups,
  recorded in the T1 table. AC-8 presses the Translate button of our group, so it must work in the
  narrow sidebar (the bar expands on hover before the address is opened).

### Lit Translate and narrow bars (FR-4, NFR-3)

- `#{$root} #{$address-group} #{$address-translate}[aria-pressed="true"]` takes the accent color
  `var(--colorHighlightBg, #{$accent-fallback})` and a tinted accent background (the color-mix formula
  of the hover tint), with the icon stroke already `currentColor`. The selector beats the base hover and
  focus rules, so the lit state stays visible under the pointer; the 2 px focus outline is unchanged.
  T1 checks contrast in light and dark; a different tint is chosen there if needed, with the token.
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
| AC-11 | Italian manual checklist | Last task of [tasks.md](tasks.md) |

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
  the lit Translate button and the info icon is checked by T1 and by the AC-11 checklist.
