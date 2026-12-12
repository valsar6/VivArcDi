# 078 Address field actions: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-11-28 (parts A and B); part C added the same day after the spike of Q-2 proved it feasible |
| Spec | [spec.md](spec.md) |
| Amended by | [093 design](../093-site-controls-focus/design.md) (2026-12-06): the `addressFieldBox` guess in the Selectors table is superseded in part. |
| Amended by | [096 design](../096-site-controls-panel/design.md) (2026-12-08): the site-controls button toggles the 096 panel instead of pressing the native button; `ExtensionChoice`, the option `extensionId` and Amendment Q-9 are gone: one button per pinned, turned-on extension; the pins are stored. The test tables below carry the new names. |
| Amendment Q-9 | [Design](#amendment-q-9-only-a-pinned-extension) approved by Tore, 2026-12-05 |

Written after the spec was `Approved`. It says **how**; the spec says **what**. It covers the site
controls (part A), the copy link (part B) and the extension shortcut (part C, see
[Part C](#part-c-extension-shortcut)).

## Approach

**A new module, `address-actions`, draws one group of buttons in the address field.** The group is a
single `span` that holds the buttons in the order extension shortcut, copy link, site controls. Each
button is the face of an `AddressAction` (Command); the group knows nothing about copying or popups.
A button that cannot work is not added to the group (FR-5), so the other buttons stay (spec,
Expected behavior).

- **`AddressActions`** (`src/modules/addressactions/AddressActions.ts`) is the `Module`
  (`id = 'address-actions'`, `privateWindows = 'allowed'`, because it only forwards a click and copies
  a URL, as `CopyUrl` does, NFR-3). `start` reads the options, builds the enabled actions, hands them to
  an `AddressActionBar` and starts it. It writes nothing to storage and does not read `context.storage`
  (AC-14).
- **`AddressAction`** is the interface of a button: `id`, `label` (both `aria-label` and `title`),
  `icon` (SVG markup), `run(): Promise<void> | void`, and `needsAddress: boolean` (true for copy link and
  site controls, FR-7).
- **`CopyLinkAction`** calls `UrlCopier.copyActive()` and shows the `Toast` ("Copied", or "Copy failed"
  with the error logged), the same texts and the same log line as `CopyUrl` (FR-2, AC-2, AC-3).
- **`SiteControlsAction`** dispatches the pointer sequence (`pointerdown`, `mousedown`, `pointerup`,
  `mouseup`, `click`; bubbles, composed, button 0) on the native button found with
  `selectors.get('siteInfoButton')`, through `nativeClick` (below); a plain `click()` opens nothing on the
  lab (FR-3, AC-5). It is built only if that element exists when the module starts and when the bar
  is drawn again; otherwise it logs one warning and is left out (AC-7).
- **`AddressActionBar`** owns the `span[data-vivarcdi-address-actions]`, builds one `button` per action
  with `AddressButton`, keeps the group in the right `.toolbar-insideinput` of the tab bar field, after the `BookmarkButton`, with
  one `KeptElement` (Q-6), and
  sets `disabled` on the buttons that `needsAddress` while the active tab has no address (FR-7).
- **`AddressState`** reads whether the active tab has an address: `tabs.query({ active: true,
  currentWindow: true })` and `url || pendingUrl`, the rule of `UrlCopier`. It refreshes on
  `tabs.onActivated` and `tabs.onUpdated` (URL changes) and calls the bar. If `tabs.onActivated` is not
  available the state refreshes on `onUpdated` only; a click without an address still ends in "Copy
  failed", so a stale enabled button never lies.
- **`AddressIcons`** holds the three drawings as arrays of path data, and builds the SVG with
  `createElementNS` (16 px, `viewBox` 16, `fill="none"`, `stroke="currentColor"`, 1.5 stroke, round
  caps) so the color follows the theme (Q-3, NFR-2). The look is final only after Tore approves a
  screenshot (task T9).

**One `KeptElement`, not one per button (a refinement of FR-6).** `KeptElement` appends its element as the
last child of its parent whenever it is not the last. Three kept elements in the same parent would each
see another as last and push it aside in a loop. One kept group holds all the buttons, so each button
is drawn once, and the group is put back within one frame (AC-8). The parent is
`selectors.get('addressFieldBox')`, the right container of the field inside `.toolbar-tabbar-before` or
`.toolbar-tabbar-after` (the main bar field is never touched); the root to watch is `selectors.get('browser')` (the same root the
other kept elements of the payload use).

**The native `SiteInfoButton` is kept and collapsed (Q-5).** Lab structure of 2026-11-28: the field is
`div.UrlBar-AddressField[data-name=AddressField]` with a left `div.toolbar.toolbar-small.toolbar-insideinput`
(`div.button-toolbar.button-addressfield.SiteInfoButton`, 22x22, with `button.ToolbarButton-Button[title]
[aria-haspopup][aria-expanded]`), `div.UrlBar-UrlFieldWrapper` with the input, and a right
`div.toolbar.toolbar-small.toolbar-insideinput` (on the tab bar field `div.pageload` and
`div.BookmarkButton`, 23x22). The native button is therefore at the LEFT and our group at the right.
Decision: the native icon is collapsed where it is, and the sliders icon is the last button of the group,
at the right; the popup stays anchored at the native button, at the left. Tore judges this in AC-18; the
alternative is the sliders icon as the first button of the group. A rule of `address-actions.scss` hides
the native icon with `width: 0`, `overflow: hidden` and `opacity: 0`, not `display: none`, so the pointer
sequence still reaches it and the popup keeps its anchor in the field. Amended by
[080](../080-address-popups-escape-sidebar/design.md): that rule also hid the popup, which is a child of
the button; it now hides only the icon (`visibility: hidden`, the popup `visibility: visible`). On
`chrome://vivaldi-webui/startpage` the native button is internal and opens nothing; the module does not
detect that. The room it gave goes to the input (NFR-1): the
input is already a flexible child of `.toolbar-insideinput`, and the group takes 22 px per button from
it. The spike of the live scenario `site controls opens the site info popup` shows where the popup
lands; if the anchor looks wrong, the scenario fails and the rule changes before anything else is built.

**Styles.** `src/styles/address-actions.scss`, listed in `src/config.json` `styles`. Every rule starts
from `#{$root}`; the group is `display: inline-flex`, `gap: 2px`, `flex: none`; a button is 22 x 22 px
(as the native one), `background: transparent`, `border: 0`, `border-radius: 6px`, `color:
var(--colorFg)` at 70 % opacity, full opacity on hover, a `:focus-visible` outline of `var(--colorHighlightBg)`;
`:disabled` is 40 % opacity and `pointer-events: none`. Colors come from the tokens of `_tokens.scss`
(NFR-2); the file adds the few tokens it needs there, with no literals in the rules.

**`nativeClick`** (`src/modules/addressactions/NativeClick.ts`; both users are in this module, so it
is not in `shared/`): `nativeClick(element: HTMLElement): void` dispatches, in order, `PointerEvent('pointerdown')`,
`MouseEvent('mousedown')`, `PointerEvent('pointerup')`, `MouseEvent('mouseup')`, `MouseEvent('click')`, with
`{ bubbles: true, composed: true, cancelable: true, button: 0 }`. `SiteControlsAction` (FR-3) and
`ExtensionShortcutAction` (FR-4) both use it, so the sequence is written once.

```text
AddressActions.start ─ options ─▶ CopyLinkAction, SiteControlsAction  (Command)
                       │   (CopyLinkAction ─▶ UrlCopier.copyActive ─▶ Toast)
                       │   (SiteControlsAction ─▶ native SiteInfoButton.click)
                       └─▶ AddressActionBar ─ AddressButton x n ─ KeptElement(group, .toolbar-insideinput)
                                  ▲
                          AddressState (tabs.onActivated / onUpdated) ─ disabled
```

## Move of `UrlCopier` (a change to `copy-url`)

The spec says the module reuses `UrlCopier` and the texts of `CopyUrl`. Modules never import each other,
so the class cannot stay in `src/modules/copyurl`. It moves to `src/shared/clipboard/UrlCopier.ts`
(it imports `core/` and `shared/` only: `BrowserTabs`, `TextCopier`); `COPIED_TEXT` and `FAILED_TEXT`
move with it to `src/shared/clipboard/CopyTexts.ts`. `CopyUrl.ts` imports them from there and still
exports both constants (its test imports them from `CopyUrl.js`), so nothing of its behavior changes.
`tests/modules/copyurl/UrlCopier.test.ts` moves to `tests/shared/clipboard/UrlCopier.test.ts` with its
test names unchanged and the import path updated.

## Components

| File | Responsibility | Pattern |
|---|---|---|
| `src/modules/addressactions/AddressActions.ts` | The module: reads the options, builds the actions, starts the bar | – |
| `src/modules/addressactions/AddressActionsOptions.ts` | `ADDRESS_ACTIONS_OPTIONS`: `copyLink` (true), `siteControls` (true), `extensionShortcut` (true), `extensionId` (empty), `toastMs` (2000) | – |
| `src/modules/addressactions/AddressAction.ts` | The `AddressAction` interface | Command |
| `src/modules/addressactions/CopyLinkAction.ts` | Copies the active address and confirms | Command |
| `src/modules/addressactions/SiteControlsAction.ts` | Forwards the click to the native site-info button | Command |
| `src/modules/addressactions/AddressActionBar.ts` | The group, `KeptElement`, enabled state | – |
| `src/modules/addressactions/AddressButton.ts` | One `button` with label, title, icon, click | – |
| `src/modules/addressactions/AddressState.ts` | Whether the active tab has an address, refreshed on tab events | Observer |
| `src/modules/addressactions/AddressIcons.ts` | The three SVG drawings | – |
| `src/shared/clipboard/UrlCopier.ts`, `CopyTexts.ts` | Moved from `copy-url` | – |
| `src/modules/addressactions/NativeClick.ts` | The pointer sequence on a native button, used by parts A and C | – |
| `src/modules/addressactions/ExtensionShortcutAction.ts` | Part C: the extension button and its click | Command |
| `src/modules/addressactions/ExtensionChoice.ts` | Part C: picks the extension from the toolbar list | Strategy |
| `src/core/browser/BrowserExtensions.ts` | Part C: the one place that touches `chrome.management` and `vivaldi.extensionActionUtils` | Facade |
| `src/styles/address-actions.scss` | The group, the buttons, the collapse of the native icon | – |

## Signatures

```ts
export interface AddressAction {
  readonly id: 'copyLink' | 'siteControls' | 'extensionShortcut';
  readonly label: string;
  readonly icon: string;
  readonly needsAddress: boolean;
  run(): Promise<void> | void;
}

export class AddressState {
  constructor(tabs: Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated'>, onChange: (hasAddress: boolean) => void);
  start(): Promise<void>;
  stop(): void;
}

export class AddressActionBar {
  constructor(deps: {
    document: Document;
    parent: () => Element | null;
    root: Node;
    actions: readonly AddressAction[];
    timing?: FrameTiming;
    watch?: SubtreeWatcher;
  });
  start(): void;
  setAddressAvailable(available: boolean): void;
  stop(): void;
}

export class CopyLinkAction implements AddressAction {
  constructor(copier: Pick<UrlCopier, 'copyActive'>, toast: Pick<Toast, 'show'>, logger: Logger);
}

export class SiteControlsAction implements AddressAction {
  constructor(find: () => HTMLElement | null);
}
```

`SiteControlsAction.run` calls `nativeClick(find())` and logs a warning if it is `null`; `find` returns
the `button` inside `SiteInfoButton`, the one that listens. `AddressActions`
builds it only when `find()` is non-null at start, so the warning of AC-7 comes from `start`:
`the site info button was not found: the site controls button is off` (one `logger.warn`).

## Texts and logs

| Item | Text |
|---|---|
| Copy link, `aria-label` and `title` | `Copy link` |
| Site controls, `aria-label` and `title` | `Site controls` |
| Success toast | `Copied` (shared) |
| Failure toast | `Copy failed` (shared) |
| Error log | `Could not copy the address of the active tab` with the error (the line of `CopyUrl`) |
| Warning, no native button | `the site info button was not found: the site controls button is off` |
| Warning, no `chrome.tabs` | `chrome.tabs is missing: the address buttons are off` (the whole module stays off) |
| Part C texts | in [Part C](#part-c-extension-shortcut) |

The attributes are `data-vivarcdi-address-actions` on the group and `data-vivarcdi-address-action="copyLink"`
or `"siteControls"` on a button.

## Selectors

Two keys are added to `src/selectors/8.1.json` for parts A and B (a third, `extensionButtons`, for part C); both are candidates from the lab measurement of
2026-11-28 (structure under "The native `SiteInfoButton`" above) and task T4 checks them on the lab before
anything else uses them. They are scoped to the tab bar: the main bar field has the same classes and must
not match:

| Key | First guess | Used by |
|---|---|---|
| `addressFieldBox` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField > .toolbar-insideinput:last-child` (SUPERSEDED by 093/FR-4: `:not(:first-child)`) | the `KeptElement` parent, the scenarios |
| `siteInfoButton` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .SiteInfoButton button` | `SiteControlsAction`, the collapse rule |

`tests/live/selector-states.json`: in the default state the address field is in the main bar, so neither
selector matches there; the entry puts the field in the tab bar (the toolbar lists of the scenarios) and
`SelectorCheck` proves each resolves to one visible element. If the class of the native button is not
`SiteInfoButton`, T4 replaces the guess with the measured selector and says so in the commit.

## Rules

- The module imports `core/` and `shared/` only; every selector comes from the catalog (NFR-4).
- The group is never taller or wider than the field leaves it: the buttons are `flex: none`, the input
  keeps `flex: 1` and `min-width: 0` (NFR-1, AC-11).
- A disabled option builds no action (AC-13): the bar is built from the list of enabled actions.
- No storage call anywhere in the module (AC-14, NFR-3).

## Part C: extension shortcut

Spike result: see [spec Q-2](spec.md#open-questions). The shortcut is a face on Vivaldi's own extension
button; VivArcDi runs nothing of the extension itself.

- **`BrowserExtensions`** (`src/core/browser/BrowserExtensions.ts`, new, added to `ModuleContext` as
  `extensions`) is the only code that touches `vivaldi.extensionActionUtils` and `chrome.management`
  (as `BrowserPrefs` is for `vivaldi.prefs`). It has no method that writes. Methods:
  `available(): boolean` (both APIs exist), `toolbarExtensions(): Promise<ToolbarExtension[]>` (wraps
  `getToolbarExtensions(cb)` and `chrome.runtime.lastError`), `iconUrl(id, size): string`
  (`chrome://extension-icon/<id>/<size>/0`, the form `chrome.management.getAll` returns), and
  `execute(id, windowId): Promise<{ popupUrl?: string }>` (wraps `executeExtensionAction`). A
  `ToolbarExtension` is `{ id, name, actionType, enabled, visible, badgeText, badgeTooltip }`.
- **`ExtensionChoice.pick(list, wantedId)`** returns the entry whose id is `wantedId` if it is `visible` and
  `enabled`; otherwise the first `visible` and `enabled` one; otherwise `null` (AC-19). Pure, no DOM.
- **`ExtensionShortcutAction`** implements `AddressAction` (`id = 'extensionShortcut'`,
  `needsAddress = false`). `label` is the tooltip of the extension (`badgeTooltip`, else `name`); `icon`
  is an `img` of `chrome://extension-icon/<id>/16/0` (the 32 px URL in `srcset` for a dense screen), not
  an SVG, so the icon is the extension's own. Constructor:
  `(extension: ToolbarExtension, extensions: BrowserExtensions, find: (id: string) => HTMLElement | null,
  windowId: () => Promise<number>, logger: Logger)`.
- **Click strategy** in `run()`: `const native = find(id)`. If it exists, call `nativeClick(native)`, the helper of part A (the sequence `pointerdown`, `mousedown`, `pointerup`,
  `mouseup`, `click`, bubbles, composed, button 0; FR-4). A plain `click()` is never used alone: the spike showed it does nothing.
  If the native button is gone (Vivaldi re-rendered between draw and click), call
  `extensions.execute(id, await windowId())` (FR-4b, AC-20). An action without a popup runs. For an
  action with a popup `executeExtensionAction` runs nothing and returns `popupUrl`: the action sees it,
  logs the third warning below and stops. The module never guesses beforehand whether there is a popup.
- **Selector.** `extensionButtons` is added to `src/selectors/8.1.json`: `.toolbar-extensions button`
  (a list, the id is in `data-name`). `find(id)` takes the match whose `dataset.name` is `id`. With no
  extension loaded the selector matches nothing, so it has no entry in `tests/live/selector-states.json`
  for the default state; the scenario of AC-17 proves it on the lab with the fixture extension.
- **When it is built** (`AddressActions.start`), in this order, each failure drawing nothing and, except
  the first two, logging the warning of the table below once: option off, private window (AC-21, from
  `context.windows` as `CopyUrl` reads it); `extensions.available()` false (AC-16); the list is empty or
  `ExtensionChoice` returns `null` (no warning); no native button for the chosen id in
  `.toolbar-extensions` (AC-16, the warning names it). Because the list and the DOM can change, the
  module asks again on `tabs.onActivated` and when the bar redraws (AC-8 path): the shortcut is rebuilt
  from the current list, so an extension installed or hidden later appears or goes at the next redraw.
  No timer polls.
- **Bar integration.** `AddressActionBar` takes the actions as today; `AddressActions` passes the
  extension action first. Because the action set can change, the bar gets `replaceActions(actions)`
  (keeps the one `KeptElement`, rebuilds the buttons). The extension button is `22 x 22` as the others;
  its `img` is 16 px with `object-fit: contain`, so an icon of any shape fits (NFR-1).
- **Popup placement.** The popup is Vivaldi's own `div.extension-popup`, anchored at the position of the
  native button, which lives in the navigation toolbar, not in the tab bar. In the sidebar layout of 074
  that anchor may be far from the shortcut; this is looked at in AC-18 and recorded under Risks.

Texts and logs of part C:

| Item | Text |
|---|---|
| Button `aria-label` and `title` | the tooltip of the extension, else its name |
| Attribute | `data-vivarcdi-address-action="extensionShortcut"` and `data-extension-id` |
| Warning, no API | `the extension API is missing: the extension shortcut is off` |
| Warning, no native button | `the toolbar button of extension <id> was not found: the extension shortcut is off` |
| Warning, popup and no native button | `extension <id> has a popup and its toolbar button is gone: nothing was run` |

Option check: `extensionShortcut` (default `true`) and `extensionId` (default `''`) are added to
`ADDRESS_ACTIONS_OPTIONS` and to the `address-actions` entry of `src/config.json`.

The module stays complete without part C: with no extension, no API or the option off, the shortcut is
not built and the other two buttons are unchanged.

## Tests

| AC | Test | File |
|---|---|---|
| AC-1 | `address buttons are drawn at the right of the field` | `tests/modules/addressactions/AddressActionBar.test.ts` |
| AC-2 | `copy button copies the active address and confirms` | `tests/modules/addressactions/CopyLinkAction.test.ts` |
| AC-3 | `copy button reports a failure` | same |
| AC-5 | `site controls opens its window and sends the native button nothing` (renamed by 096) | `tests/modules/addressactions/SiteControlsAction.test.ts` |
| AC-7 | `site controls is not drawn without the native button` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-8 | `address buttons come back after a re-render` | `tests/modules/addressactions/AddressActionBar.test.ts` |
| AC-10 | `address buttons are disabled without an address` | same |
| AC-12 | `address buttons are labelled and keyboard reachable` | same |
| AC-13 | `a disabled address button is not drawn` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-14 | `address buttons write nothing to storage but the pinned set` (renamed by 096) | same |
| AC-15 | `extension shortcut runs the action of its extension` (renamed by 096) | `tests/modules/addressactions/ExtensionShortcutAction.test.ts` |
| AC-16 | `extension shortcut is not drawn without the extension API` | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-19 | `extension shortcut shows the icon and tooltip of each pinned extension` (renamed by 096) | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-20 | `extension shortcut falls back to the extension action only without a popup` | `tests/modules/addressactions/ExtensionShortcutAction.test.ts` |
| AC-21 | `extension shortcut is not drawn in a private window` | `tests/modules/addressactions/AddressActions.test.ts` |

| AC | Scenario | File |
|---|---|---|
| AC-4 | `copy button puts the address in the clipboard` | `tests/live/scenarios/copy-button-puts-the-address-in-the-clipboard.live.ts` |
| AC-6 | `site controls opens the site info popup` | removed by 096 |
| AC-9 | `address buttons survive a toolbar rebuild` | `tests/live/scenarios/address-buttons-survive-a-toolbar-rebuild.live.ts` |
| AC-11 | `address buttons keep the field size` | `tests/live/scenarios/address-buttons-keep-the-field-size.live.ts` |
| AC-17 | `extension shortcut opens the extension action` | `tests/live/scenarios/extension-shortcut-opens-the-extension-action.live.ts` |

AC-18 is `manual`. Each scenario default-exports a `Scenario` with `spec: '078'`. Fakes: the existing
`FakeTabs`, `FakeElement`, `CopyDocument` and `FakeClipboard`; a `FakeTabs` that fires `onActivated`
and `onUpdated` for the state tests; a fake `UrlCopier` (`copyActive` resolves or rejects). Part C adds a fake
`BrowserExtensions` (a list, `execute` calls recorded, `available` switch) and a fake native button in
`FakeElement` that records the event types it receives, in order. `BrowserExtensions` has its own tests
in `tests/core/browser/BrowserExtensions.test.ts` (wrapping, `lastError`, no write method). Points of the
live scenarios:

- `extension shortcut opens the extension action` needs the lab to load the fixture extension
  `tests/live/fixtures/extension/` (MV3, unpacked: an action with no popup whose `onClicked` sets a
  badge text and counts the clicks, then calls `chrome.action.setPopup` to a page of its own, so the
  second click opens a popup; the message `arm` gives it the popup at once, which the popup scenarios of 046 use before their first click). Run with `npm run live -- --extension tests/live/fixtures/extension`.
  The scenario reads the extension id from `.toolbar-extensions button[data-name]`, clicks the
  shortcut, checks the badge text, clicks again and checks that `div.extension-popup` holds a
  `webview`; without the option it fails with a message that names `--extension`.
- `address buttons survive a toolbar rebuild` chooses a wave through the service of
  [074](../074-toolbar-waves/spec.md) (`choose(id, { confirmed: true })`), so it needs 074 on the
  base; if 074 is not yet merged when the task runs, the scenario waits for it and says so.
- `address buttons keep the field size` measures the field, its row and the input with the group shown
  and with the group `display: none` (not with the options turned off), and compares the two.
- The scenarios put the field in the tab bar first (`withAddressInTabBar`, lists with `AddressField` in
  `toolbar-tabbar-before`) and load `file:///`; `site controls opens the site info popup` looks for
  `div.SiteInfo.button-popup`, a child of the `SiteInfoButton` wrapper.

## Amendment Q-7: mousedown without focus (approved by Tore, 2026-11-30)

Spec: [Amendment Q-7](spec.md#amendment-q-7-the-buttons-take-a-mouse-press-without-focus). Approved by Tore on
2026-11-30; the keyboard path is out of it (Q-8).

- **Code.** `AddressButton` (`src/modules/addressactions/AddressButton.ts`) adds, next to its `click` listener, a
  `mousedown` listener that calls `event.preventDefault()`. It does not call `stopPropagation`, and `click` and the
  keyboard stay as they are, so `SiteControlsAction`, `ExtensionShortcutAction` and `AddressActionBar` do not change.
  No style change (option A of the spec).
- **Tests.** In `tests/modules/addressactions/AddressActionBar.test.ts`: `address buttons do not take focus on a
  mouse press` (dispatch a cancelable `mousedown` on each button, assert `defaultPrevented`) and `address buttons
  still run their action after a mouse press and from the keyboard` (a `mousedown` then `click` runs the action once;
  a `click` without `mousedown`, as the keyboard sends it, runs it once). `FakeElement` needs `dispatchEvent` of a
  cancelable event if it lacks it.
- **Scenario.** `tests/live/scenarios/address-buttons-open-their-popup-with-a-narrow-bar.live.ts`, `spec: '078'`, named
  exactly as AC-24. For each width of 243 and 330 px (set through the sidebar width pref, restored in `finally`), it
  clicks the site controls with `driver.click`, waits for `.SiteInfo.button-popup` and `aria-expanded`, closes it, and
  does the same for the extension shortcut and `div.extension-popup`; without `--extension` it fails naming it, as the
  scenario of AC-17. It helps itself with `addressActions.ts` and `addressPopups.ts`.
- **Risk.** Keyboard focus still widens the field (Q-8); `preventDefault` on `mousedown` also stops a text selection
  start on the button, which a button does not need.

## Amendment Q-9: only a pinned extension

SUPERSEDED by [096 design](../096-site-controls-panel/design.md): `ExtensionChoice` is removed and `isOnToolbar` is not read. Kept as history.

Spec: [Amendment Q-9](spec.md#amendment-q-9-only-a-pinned-extension-gets-the-shortcut) (FR-11 to FR-13, AC-26 to
AC-29), approved by Tore on 2026-12-05. This design was approved by Tore on 2026-12-05. That Vivaldi draws a button only
when `isOnToolbar` is true was read from the 8.4.4250.3 package, not run.

### Choice

- `ToolbarExtension` (`src/core/browser/BrowserExtensions.ts`) gains `isOnToolbar?: boolean`, optional because FR-12
  covers a Vivaldi that does not report it. `toolbarExtensions()` already passes Vivaldi's entries through unchanged,
  so no method changes.
- `ExtensionChoice.pick` (`src/modules/addressactions/ExtensionChoice.ts`) keeps its signature. A usable entry is
  `visible && enabled && isOnToolbar !== false`: only an explicit `false` excludes, also for `wantedId` (FR-11,
  FR-12). Its JSDoc says so.
- `AddressActionSet.#buildExtension` does not change. With every extension unpinned, `pick` returns `null`: nothing
  is drawn and nothing is logged (AC-27), as for an empty list. Where the unpinned first entry used to end in the
  "toolbar button not found" warning, a pinned one is now chosen.
- FR-13: nothing is added to `BrowserExtensions`. The existing test `browser extensions has no method that writes` (renamed by 096 to `browser extensions changes an extension only through set enabled`)
  keeps its method list; no `setOnToolbar` in `src/`.

### Redraw after a pin change

A pin change must redraw the shortcut, or AC-29 holds only after the module starts again. FR-11 to FR-13 do not say
so; AC-29 implies it, and [Part C](#part-c-extension-shortcut) already says the shortcut is rebuilt from the current
list at the next redraw.

The code does not do that when only the chosen extension changes. `AddressActions.#redraw` compares the action ids
(`AddressActions.ts`, line 119), and the id is `extensionShortcut` for every extension: the bar keeps the old icon,
label and action, while `AddressActionSet` already points its popup window at the new extension.

- `AddressActionBar` replaces `actionIds()` (used only by `#redraw`) with
  `shows(actions: readonly AddressAction[]): boolean`: true when the drawn actions have the same `id` and the same
  `attributes`, in the same order. The shortcut carries `data-extension-id`, so another extension is another drawing.
- `AddressActions.#redraw` calls `replaceActions(actions)` when `shows(actions)` is false. An unchanged list is not
  redrawn, which matters: a redraw is itself a DOM change that asks for a refresh.
- No new trigger and no timer. The refresh already follows DOM changes below `#browser` and tab activation. Inferred,
  not measured: pinning or unpinning adds or removes a native button there.
- A change of the tooltip alone still does not redraw, as today.

### Tests

| AC | Test | File |
|---|---|---|
| AC-26 | `extension shortcut ignores the toolbar pinning of Vivaldi` (renamed by 096) | `tests/modules/addressactions/AddressActions.test.ts` |
| AC-27 | `extension shortcut is not drawn without a pinned extension` | same |
| AC-28 | `extension shortcut keeps the pinned extensions when pinning is not reported` (renamed by 096) | `tests/modules/addressactions/AddressActions.test.ts` |

AC-29 is `manual`. `ToolbarExtensionShape` in `fakes.ts` gains `isOnToolbar?: boolean`; `toolbarExtension()` still
leaves it out by default. The module tests use two extensions, each with its native button in `ExtensionDocument`.

- AC-26: with the first one unpinned, the drawn `data-extension-id` is the second; the same with `extensionId` naming
  the unpinned one. Then, in a running module, the shown extension is unpinned and the other pinned, a tab is
  activated, and the button shows the other.
- AC-27: all unpinned, the buttons are `copyLink` and `siteControls`, with no warning.
- AC-28: on entries without `isOnToolbar`, `pick` gives the named one, else the first visible and enabled one. It
  passes before the change too: it guards the behavior that stays, so NFR-5's "seen to fail" cannot apply to it.

No new live scenario. On a Vivaldi that reports pinning, `extension shortcut opens the extension action` needs the
fixture pinned, which is [047 Amendment Q-5](../047-snapshot-watch/spec.md#amendment-q-5-the-loaded-extensions-are-pinned-to-the-toolbar);
without it the shortcut is rightly not drawn.

### Risks

- `isOnToolbar` was not run. If a Vivaldi reports `false` for an extension whose button it draws, the shortcut skips
  it. Whether 8.3 reports the property, and whether 8.4 pins by itself the extensions a user already had, are not
  measured; AC-29 is the first real check.
- If the list changes before the new native button is drawn, one refresh logs the "toolbar button not found" warning
  and draws no shortcut; the next DOM change draws it.

## Risks

- **The popup anchor.** Measured: the popup is anchored at the native button, at the left of the field,
  not under the sliders icon at the right. AC-6 proves it opens; whether it lands well is a manual
  look (AC-18). If it lands badly, the collapse keeps the native button's width and moves only its
  icon out of sight.
- **Vivaldi clears `.toolbar-insideinput`.** `KeptElement` puts the group back, but a field that is
  rebuilt every frame would flicker; AC-8 and AC-9 prove it does not, on the lab.
- **Part C depends on Vivaldi's own handlers.** The pointer sequence works because Vivaldi's button
  listens to those events; a new Vivaldi may listen to others, and the extension API
  (`getToolbarExtensions`, `executeExtensionAction`) is Vivaldi's and not documented. AC-17 on the lab,
  also run on the snapshot channel (spec 047), is the alarm; the fallback covers actions without a popup
  only. Measured on one unpacked MV3 extension, macOS stable: store extensions, MV2, and several
  extensions are not measured.
- **The popup anchor of part C.** The native button is in the navigation toolbar, which the waves of
  074 may hide or shrink; the popup then appears where Vivaldi anchors it, not under the shortcut. If it
  lands badly the shortcut stays correct for actions without a popup and the popup case is reported in
  AC-18.
- **The extension `visible` flag** is read at build time; an extension hidden later is dropped at the
  next redraw, not at once.
- **Two `Toast` elements.** `CopyUrl` and `address-actions` each own a toast at the end of `#browser`;
  both use the same attribute, and only one shows at a time, since a click on the button or the shortcut
  does one copy.
