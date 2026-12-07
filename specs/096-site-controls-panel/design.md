# 096 Site controls panel: design

| | |
|---|---|
| Status | Draft, awaiting Tore's approval |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-07) |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [078 design](../078-url-pill-actions/design.md), [081 design](../081-popup-window/design.md), [093 design](../093-site-controls-focus/design.md) |

It says **how**; the spec says **what**. Q-6 is open and is answered by task T1. Everything marked
**unmeasured** below is a hypothesis until T1 records it; where T1 contradicts this document, the task
stops and the design is amended before code.

## Approach

```text
Site controls button (078, press handling of 093 unchanged)
  -> SiteControlsAction.run(anchor)            unchanged class
       -> SiteControlsPopupWindow.toggle(anchor)      a PopupWindow of 081, kind 'controls'
            reveal:  SiteControlsPanel built and appended to #browser
                     PageActionsRow | ExtensionGrid | SiteSettingsRows | PanelFooter
            close:   Escape, outside press, page focus, tab change, page action, Run
                     -> node removed, focus back to the button

PinnedExtensions (chrome.storage.sync) -> AddressActionSet -> one button per pinned, enabled extension
NativePageButtons -> hides Vivaldi's page buttons of the tab bar field with CSS
```

The panel is the first `PopupWindow` whose node is ours: `reveal` creates it, `find` returns it,
`createPlacer` places it, `dismiss` removes it. The lifecycle, the one-window rule of `PopupWindows`, the
outside press, the page-focus close and the second click come from the base class unchanged.

## Files

| File | Class | Responsibility |
|---|---|---|
| `popups/SiteControlsPopupWindow.ts` | `SiteControlsPopupWindow` | The hooks, Escape, tab change, focus return |
| `popups/SiteControlsPlacer.ts` | `SiteControlsPlacer` | Places our node with `PopupPlacement` |
| `panel/SiteControlsPanel.ts` | `SiteControlsPanel` | The root node and the sections in order |
| `panel/PanelMenu.ts` | `PanelMenu` | An inline outlined box of `button` items |
| `panel/PanelKeys.ts` | `PanelKeys` | Arrow keys of the extension grid |
| `panel/PanelTexts.ts` | constants | Every string of the panel |
| `panel/PanelIcons.ts` | `PanelIcons` | SVG icons |
| `panel/PageActionsRow.ts` | `PageActionsRow` | The four buttons and the one warning |
| `panel/PageAction.ts` | interface | One page action |
| `panel/SharePageAction.ts` | `SharePageAction` | Share and its fallback menu |
| `panel/QrCodePageAction.ts` | `QrCodePageAction` | QR image and Copy image |
| `panel/TranslatePageAction.ts` | `TranslatePageAction` | Translate and Show original |
| `panel/CapturePageAction.ts` | `CapturePageAction` | Presses `CaptureImages` |
| `panel/ExtensionGrid.ts` | `ExtensionGrid` | Tiles, the + tile, the selected tile |
| `panel/ExtensionMenuItems.ts` | `ExtensionMenuItems` | The items of one extension's state |
| `panel/SiteSettingsRows.ts` | `SiteSettingsRows` | The four permission rows |
| `panel/PanelFooter.ts` | `PanelFooter` | Connection pill and the ··· menu |
| `ExtensionList.ts` | `ExtensionList` | Filter and order of the installed extensions |
| `PinnedExtensions.ts` | `PinnedExtensions` | The pinned ids in synced storage |
| `NativePageButtons.ts` | `NativePageButtons` | Marks what CSS hides |
| `core/browser/BrowserPageTools.ts` | `BrowserPageTools` | `vivaldi.utilities`, `vivaldi.tabsPrivate` |
| `core/browser/BrowserSiteSettings.ts` | `BrowserSiteSettings` | `sitePermissions`, `contentBlocking`, default reads |

Paths without a prefix are under `src/modules/addressactions/`.

Changed: `AddressActionSet.ts`, `AddressActions.ts`, `AddressActionBar.ts`, `AddressActionsOptions.ts`,
`ExtensionShortcutAction.ts` (parameter type and JSDoc), `SiteControlsAction.ts` (JSDoc only),
`popups/PopupWindowParts.ts` (`PopupKind` gains `'controls'`), `popups/AddressEditTrigger.ts`,
`core/browser/BrowserExtensions.ts`, `core/browser/PersistentStorage.ts`, `core/boot/Module.ts`,
`core/boot/ModuleStarter.ts`, `core/boot/VivArcDi.ts`, `core/boot/WindowServices.ts`,
`src/selectors/8.1.json`, `src/config.json`, `src/styles/_tokens.scss`.

Removed: `ExtensionChoice.ts`.

## The popup window

```ts
export interface PanelView {
  readonly element: HTMLElement;
  start(): void;
  stop(): void;
  focusFirst(): void;
}

export interface SiteControlsWindowParts {
  create: (close: () => void, anchor: HTMLElement) => PanelView;
  onTabActivated: (listener: () => void) => () => void;
}

export class SiteControlsPopupWindow extends PopupWindow {
  constructor(dependencies: PopupWindowDependencies, parts: SiteControlsWindowParts);
}
```

| Hook | Does |
|---|---|
| `kind` | `'controls'` |
| `closeControl` | `false`: the mockup has no close button and FR-13 lists the ways to close |
| `reveal(anchor)` | creates the view, appends it to `root`, adds the `keydown` capture listener and the tab listener, calls `start()` |
| `find()` | the view's element while connected |
| `createPlacer(node, anchor)` | `SiteControlsPlacer` |
| `dismiss()` | removes the element |
| `releaseContent()` | removes both listeners, calls `view.stop()`, removes the element, schedules the focus return |

- The base class engages in the same task as `reveal`, so the panel is on screen within one frame of the
  click (NFR-1). The skeleton is built synchronously; tab, extensions and settings fill it as they arrive.
- After `find()` engages the node, `focusFirst()` focuses the first page action (US-6).
- Escape: `preventDefault`, `stopPropagation`, `close()`. It closes the whole panel, also with a menu open.
- Tab change: `tabs.onActivated` of this window closes the panel. Without the event the panel still closes
  by the other ways.
- Focus return (FR-13): `releaseContent` defers one task with the injected `Timers`, then calls
  `anchor.focus()` when the anchor is connected. Deferred, because a `mousedown` outside moves the focus
  after the `pointerdown` that closed the window. `stop()` of the module sets a flag so nothing is
  focused then.
- `SiteControlsPlacer` writes `--vivarcdi-popup-top`, `--vivarcdi-popup-left` and
  `--vivarcdi-popup-max-height` on our node, only when a value changes, and reports `flags()`. The base
  class re-places on resize, scroll and size change (a menu or the QR code opening).
- `SiteControlsAction` keeps its gate on the native `siteInfoButton`, so 078 AC-7 is unchanged.

### The focus return and the trigger of 082

The Site controls button is inside the address field, and `AddressEditTrigger.#onFocus`
(`AddressEditTrigger.ts:76`) opens the address panel for any `focusin` inside the field unless a press was
just ignored. Returning the focus (FR-13), or tabbing to our buttons, would open it. Change: `#onFocus`
returns when the target matches `ignore()` (our group, the info button, the native controls), as `#onPress`
already does. The focus shortcut of Vivaldi targets the input and keeps working (082/AC-2). The press
handling of 093 (`IGNORE_FOCUS_MS`) stays as it is.

## SiteSettingsPopupWindow stays

It is not removed: the info icon of the address edit panel (082 FR-5, AC-6) opens it with the field as
anchor, and 096 does not change that. Only the Site controls button stops using it. So `AddressActionSet`
holds both windows, both built when `options.siteControls` is on.

| Existing test | What happens |
|---|---|
| The five of `popups/SiteSettingsPopupWindow.test.ts` | unchanged |
| `popup window is abstract and both concrete windows extend it` | unchanged; may list the new class too |
| Site popup style rules of `tests/styles/AddressActions.test.ts` | unchanged |
| 093 unit tests of the trigger and the selector | unchanged |
| `site controls forwards the click to the native button` | stays green (it checks the window is toggled and the native button receives nothing); 078 AC-5 text is superseded |
| `address buttons write nothing to storage` | stays green (it never pins); 078 NFR-3 and AC-14 are superseded by 096 NFR-4 |
| `browser extensions has no method that writes` | changes: the method list gains `installed`, `setEnabled`, `showExtensionOptions`; rename it with the lead, as `setEnabled` writes |
| `extension shortcut is not drawn without the extension API` | keeps its name; the part about the missing native button goes (078 AC-16) |
| The tests of `ExtensionChoice.test.ts`, `extension shortcut skips an extension not pinned to the toolbar`, `extension shortcut is not drawn without a pinned extension` | removed: 078 AC-19 and AC-26 to AC-28 are superseded by FR-8 and FR-11 |
| `every stored JSON key reads through the shared reader` | gains the key `vivarcdi.pinnedExtensions` |

### Live scenarios that change behavior

Vivaldi's site info popup is no longer opened by the Site controls button. Where a scenario tests that
popup, the helpers `openSiteInfo` (`addressPopups.ts`) and `openWindow(driver, 'site')`
(`popupWindows.ts`) open it through the 082 info icon (click the field, then the info icon), and
`anchorCss('site')` becomes the field. That this works in every placement is **unmeasured**. Where an
extension shortcut is needed, a helper first pins the fixture through the panel.

| Scenario (spec) | Change |
|---|---|
| `site controls opens the site info popup` (078) | Retire: replaced by 096 AC-1. `tests/live/SiteControlsScenario.test.ts` imports it and moves to the `openSiteInfo` helper |
| `site controls open the site info in the expanded compact bar` (093) | Retarget to the panel, with a new name: panel open, no address panel, group in the DOM |
| `site controls button is reachable in the narrow bar` (080) | The final click opens the panel |
| `address buttons open their popup with a narrow bar` (078) | The site part expects the panel; pins the fixture first |
| `site info popup floats above the page` (080) | Opens through the info icon |
| `site info popup keeps the sidebar still` (080) | Opens through the info icon |
| `nothing is left over after a popup closes` (080) | Opens through the info icon |
| `tab list keeps its scroll after a popup closes` (080) | Opens through the info icon |
| `site settings window opens under its button and clear of the tab strip` (081) | Info icon; anchor is the field |
| `site settings window is visible with a narrow bar` (081) | Info icon; anchor is the field |
| `site window at the bottom bar stays on a click inside and closes in each way` (081) | Info icon; "second click of the button" needs a new gesture or is dropped |
| `both popup windows close by outside click and by the close button` (081) | Info icon; pins the fixture; the second click applies to the extension only |
| `popup window closes and leaves #browser as it was` (081) | Info icon; pins the fixture |
| `popup window keeps the sidebar still` (081) | Info icon; pins the fixture |
| `popup window follows a resized browser window` (081) | Info icon; pins the fixture |
| `popup window is placed for the right, compact and bottom bars` (081) | Info icon; pins the fixture |
| `popup follows its button while the list scrolls` (081) | Info icon; pins the fixture |
| `the strip returns to its size after each popup closes` (092) | Info icon; pins the fixture |
| `extension shortcut opens the extension action` (078) | Pins the fixture first |
| `extension popup opens under its shortcut` (081) | Pins the fixture first |
| `extension popup follows its shortcut and leaves no style` (081) | Pins the fixture first |
| `large extension popup stays inside the window` (081) | Pins the fixture first |

The criteria of 078, 080, 081 and 093 that say "the site-controls button is clicked" for Vivaldi's popup,
and the retired or renamed checks, need their rows amended in those specs. That is a task of the lead and
needs Tore's agreement (T11).

## The panel

Mockup of direction A: one rounded panel under the button.

| Section | Content |
|---|---|
| Page actions | Four equal outlined buttons in one row, icon above a short label |
| Extensions | Heading "Extensions"; four filled tiles per row, icon centered; the + tile last; under the grid the inline menu of the selected extension |
| Site settings | Heading "Site settings"; rows of a round colored icon, the name in bold and the value on a second line |
| Footer | A separator; at the left a pill with a lock and the state; at the right a round ··· button |

Menus are never floating popups: `PanelMenu` is an outlined box inside the panel that pushes what follows
down. `core/dom/ContextMenu` is not used: its rows are not `button` elements and have no keyboard use
(FR-14). One menu is open at a time; the same opener closes it. A menu has a header only for an extension
(its name).

```ts
export interface PanelMenuItem {
  id: string;
  label: string;
  run: () => void;
  disabledReason?: string;
}
```

A disabled control (item, page action, setting row) has `aria-disabled="true"`, its reason as `title`, and
ignores activation. It stays focusable so that a keyboard user can read why.

Keyboard (FR-14, AC-18): every control is a `button type="button"` in tab order with an `aria-label` and a
`:focus-visible` outline; Enter and Space come from the element. `PanelKeys` moves the focus among the
tiles: Left and Right by one, Up and Down by four, stopping at the ends.

## Page actions (FR-3)

The active tab (`id`, `url`, `title`) is read once when the panel opens. The buttons are not ready before
it is read, so `navigator.share` runs inside the click with no `await` before it (user activation).

```ts
export interface PageAction {
  readonly id: 'share' | 'qr' | 'translate' | 'capture';
  label(tab: chrome.tabs.Tab): string;
  unavailable(): string | null;
  run(tab: chrome.tabs.Tab): Promise<'close' | 'stay'> | 'close' | 'stay';
}
```

| Action | Rule |
|---|---|
| Share | With `navigator.share`: `share({ title, url })`, close. `AbortError` is ignored, any other error logged. Without it: a `PanelMenu` with "Copy link" (`UrlCopier.copyActive`, the toast of `CopyUrl`) and "Send by email", then close |
| Email | `tabs.create({ url: 'mailto:?subject=<title>&body=<url>' })`, both encoded. Whether a tab on a `mailto:` URL reaches the mail program is **unmeasured** |
| QR code | `BrowserPageTools.qrCode(url, tabId)` returns the data URL; an inline box shows the image and "Copy image". The panel stays |
| Copy image | The base64 is decoded with `atob` into a `image/png` blob for `clipboard.write` with a `ClipboardItem`. Support in `window.html` is **unmeasured**; without it the button is disabled |
| Translate | `translate(tabId, language)`; `true` closes the panel and remembers the tab. Any other result keeps it open and disables the button |
| Show original | Shown for a remembered tab: `revertTranslation(tabId)`, forget, close |
| Capture | Closes the panel first, then `nativeClick(captureButton)`, so the focus return cannot dismiss Vivaldi's selection |

- Translated tabs are a `Set` of tab ids held by the module for the window, cleared on a navigation of the
  tab (`tabs.onUpdated` with a `url`). A translation started elsewhere is not known; whether Vivaldi
  reports the state is **unmeasured** (T1).
- Interface language: the primary subtag of the window's `navigator.language`. That it is the language of
  Vivaldi's interface is **unmeasured** (T1 compares it with `chrome.i18n.getUILanguage()`).
- Missing API or native button (AC-5): `unavailable()` returns the reason; `PageActionsRow` disables the
  button and logs once per action and window: `page action <id> is off: <what is missing>`.
- Capture with the status bar hidden is Q-6. The fallback command is **unmeasured**: no command name or API
  is known. If T1 finds none, `CapturePageAction` is disabled in that case by the rule above.

`BrowserPageTools`:

```ts
export class BrowserPageTools {
  constructor(chromeApi: LastErrorHost | undefined, vivaldiApi: VivaldiPageHost | undefined);
  public canMakeQrCode(): boolean;
  public canTranslate(): boolean;
  public qrCode(url: string, tabId: number): Promise<string>;
  public translate(tabId: number, language: string): Promise<boolean>;
  public revertTranslation(tabId: number): Promise<boolean>;
}
```

Measured: the arguments `generateQRCode(url, "dataurl", tabId)`, `translatePage(tabId, "auto", "it")`,
`revertTranslatePage(tabId)` and their results. Callback or promise form is **unmeasured**.

## Extensions (FR-5 to FR-11)

`BrowserExtensions` stays the only place that touches `chrome.management` and
`vivaldi.extensionActionUtils`. Its JSDoc and the one of `ModuleContext.extensions` drop "read-only".

```ts
export interface InstalledExtension {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  mayDisable: boolean;
  optionsUrl: string;
}

public installed(): Promise<InstalledExtension[]>;
public setEnabled(id: string, enabled: boolean): Promise<void>;
public showExtensionOptions(id: string): Promise<void>;
```

All reject with `runtime.lastError`. `setEnabled` is measured to work from `window.html`. The argument list
of `showExtensionOptions` is **unmeasured**.

`ExtensionList.of(installed, toolbar, ownId)` is pure:

- keeps `type === 'extension'`;
- drops `ownId` (`chrome.runtime.id`, the Vivaldi interface that hosts VivArcDi; VivArcDi installs no
  extension of its own) and component extensions. How `getAll` marks a component extension is
  **unmeasured**;
- orders by position in `getToolbarExtensions`, then the others in `getAll` order. That this is "Vivaldi's
  order", and whether a turned-off extension is in the toolbar list, are **unmeasured**.

The grid calls `installed()` once per opening (NFR-1). A tile is a `button` with the 32 px icon
(`iconUrl(id, 32)`), the name as `aria-label` and `title`, a dot at the bottom right of the icon when
pinned, a faded look when off, an accent outline while its menu is open.

| Item | Shown | Does |
|---|---|---|
| Run | only when enabled | closes the panel, then `ExtensionShortcutAction.run(siteControlsButton)` |
| Pin or Unpin | always | `PinnedExtensions.pin` or `unpin`; the menu and the dot are redrawn |
| Turn off or Turn on | always; disabled when `mayDisable` is false | `setEnabled`; the tile and the menu are redrawn and the field refreshed |
| Options | only with a non-empty `optionsUrl` | `showExtensionOptions(id)` |

- Run reuses 078 FR-4 and FR-4b: with the native toolbar button it opens the `ExtensionSettingsPopupWindow`
  of that id under the Site controls button; without it, `executeExtensionAction`, and for an action with a
  popup only the warning `extensionPopupGone`.
- A failed `setEnabled` disables the item for the rest of the panel's life and is logged once per id:
  `could not turn <on|off> extension <id>`.
- The + tile calls `tabs.create({ url: 'vivaldi://extensions' })`.

## Pinned set (FR-8, Q-4)

```ts
export class PinnedExtensions {
  constructor(storage: VersionedStorage);
  public ids(): readonly string[];
  public has(id: string): boolean;
  public pin(id: string): void;
  public unpin(id: string): void;
  public keepOnly(installed: ReadonlySet<string>): void;
  public onChange(listener: () => void): () => void;
}
```

- Key `vivarcdi.pinnedExtensions`, a `StoredFormat<string[]>` at version 1 (spec 037: bare array, entries
  that are not strings skipped). Every read goes through `storage.read`.
- The storage is a second `VersionedStorage` over `chrome.storage.sync`, given to modules as
  `context.syncedStorage`. `PersistentStorage` takes the area name (`'local'` or `'sync'`) so that its
  `onChanged` follows the right one; `WindowServices` wraps it in `NoticedStorage` and `GuardedStorage`
  like the local one. Without a sync area it works in memory and warns.
- 030 is not the model for the medium: it rejected `chrome.storage.sync` because its probe could show that
  writes are accepted but not that Vivaldi carries them, and syncs through bookmarks. This design follows
  FR-8 as written. Whether the set reaches the other computer is **unverified**.
- `keepOnly` runs only after a successful `installed()`, never on a failure or a missing API. See Risks.
- A change made in another window is drawn at the next refresh (tab change or panel opening).

## Address field (FR-11)

- `AddressActionSet.refresh()`: nothing in a private window; else `installed()` and `toolbarExtensions()`,
  `keepOnly`, and one `ExtensionShortcutAction` per pinned and enabled id, in `ExtensionList` order. Each id
  has its own `ExtensionSettingsPopupWindow`, so a click on a second button closes the first popup
  (`PopupWindows`) and opens its own.
- A button is drawn whether or not the native toolbar button exists; the click follows FR-4 and FR-4b.
- The buttons keep `data-vivarcdi-address-action="extensionShortcut"` and `data-extension-id`, so the narrow
  bar rule of 080 and the existing helpers hold.
- A DOM mutation redraws from the cached list and reads nothing. Today `AddressActions.#refresh` calls the
  extension API on every mutation frame; with `getAll` that is dropped. The list is read at start, on tab
  activation, at panel opening and after pin, unpin, turn off and on.
- Pin and unpin redraw synchronously from the cache (within one frame).
- `AddressActionBar.replaceActions` reuses the `button` element of an action whose id, label and attributes
  did not change. Without this, pinning would replace the Site controls button, the anchor of the open
  panel.
- The option `extensionShortcut` keeps its meaning: whether the field draws extension buttons.

### The `extensionId` option

Removed from `AddressActionsOptions` and `src/config.json`. Nothing is migrated. A user who still has it in
a `config.json` gets the schema warning `option "extensionId" is not known: ignored`. The pinned set starts
empty for everyone: the field shows no extension until one is pinned, also for users who today see the
first toolbar extension without having set anything.

## Site settings (FR-15)

```ts
export type SitePermission = 'javascript' | 'popups' | 'sound';

export class BrowserSiteSettings {
  public available(): boolean;
  public overrides(origin: string): Promise<{ origin: string; permission: string; setting: string }[]>;
  public defaultSetting(permission: SitePermission, url: string): Promise<string>;
  public setPermission(origin: string, permission: string, setting: string): void;
}
```

| Row | Read | Write |
|---|---|---|
| JavaScript, Pop-ups, Sound | the override of the origin, else `chrome.contentSettings.<name>.get` | `setSitePermission(origin, "*", permission, setting)` |
| Ad and tracker blocking | `getEffectiveBlockingCategories` | `overrideBlockingCategoryForDomain(group, domain, category)` |

- `chrome.contentSettings` is only read: the class has no `set` or `clear` of it.
- A click on a permission row switches between allowed and blocked, then reads again.
- **Unmeasured** (T1): the permission and setting strings of `sitePermissions`; the arguments and result of
  `getEffectiveBlockingCategories`; the category values and their order; the exact group string (measured:
  `ad_blocking`, `ad_blocking_1` on the lab). Their types and the blocking methods are written after T1.
- A tab with no `http` or `https` origin has the four rows disabled.

## Footer (FR-12)

- The pill: "Secure" or "Not secure" for web pages from `getSecurityInfo`; for any other page the scheme
  (`file`, `vivaldi`), without a call. Arguments and result of `getSecurityInfo` are **unmeasured**.
- The ··· button opens a `PanelMenu`: "Cookies and site data" (`showSiteDataDialog`, arguments
  **unmeasured**) and "All site settings" (a new tab on Vivaldi's page of the site; the URL is
  **unmeasured**). No Install as app.
- Both calls live in `BrowserSiteSettings`.

## Native page buttons (FR-4)

`NativePageButtons` sets `data-vivarcdi-page-buttons` on `#browser` while the module runs, so that the
stylesheet hides nothing when the module is off. CSS then hides with `display: none`, inside the tab bar
field only, `.create-qr-code`, `.PwaInstallButton` and `[data-vivarcdi-native-page-button]`.

Rule for Translate, which has only a UUID class: an element of `addressFieldItems` with a class token that
matches `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` (case ignored) gets
`data-vivarcdi-native-page-button`. It runs at start and on each mutation frame; `stop()` removes the marks.

**Unmeasured** (T1): that Translate is a direct child of a `.toolbar-insideinput` of the field, and that no
other item there has such a class. If either is false, T1 stops and records a new rule here.

## Selectors

| Name | Value | State |
|---|---|---|
| `nativePageButtons` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField :is(.create-qr-code, .PwaInstallButton)` | classes measured |
| `addressFieldItems` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .toolbar-insideinput > *` | nesting unmeasured |
| `captureButton` | not written until T1 reads the DOM of `CaptureImages` | unmeasured |

`tests/live/selector-states.json`: `addressFieldItems` is `address-in-tab-bar`; `nativePageButtons` is
`notChecked` (needs the QR preference or an installable page); `captureButton` is set after T1. The
stylesheet repeats the selectors as tokens, as the other address rules do.

## Options, styles, private windows

- Options: `extensionId` removed; no new option. `siteControls` off means no button and no panel.
- `src/styles/site-controls.scss`, added as `styles/site-controls.css` to `styles` in `config.json`. Every
  rule starts from `#{$root}`, no literal color. The panel declares `--vivarcdi-panel-*` variables from
  `--colorBg`, `--colorFg`, `--colorBorder` and `--colorHighlightBg` with the token fallbacks (NFR-3); the
  sidebar's `--vivarcdi-*` theme variables are not in scope under `#browser`. Width 280 px, rounded,
  `overflow-y: auto` under `--vivarcdi-popup-max-height`. The enter animation is the one of
  `[data-vivarcdi-popup]`.
- Private window (NFR-2, AC-19): no Extensions section, no `PinnedExtensions`, no extension button, no
  storage read or write for them. The module keeps `privateWindows = 'allowed'`; the rule that a module
  with stored data keeps `never` is met by not creating the store there. An unknown window kind counts as
  private, as today.

## Log and tooltip texts

| Case | Text |
|---|---|
| Page action without its API or button | tooltip "Not available in this Vivaldi" |
| Translate refused | tooltip "Vivaldi could not translate this page" |
| `mayDisable` false | tooltip "This extension cannot be turned off" |
| `setEnabled` failed | tooltip "Could not change this extension" |
| No web origin | tooltip "Not available on this page" |
| Extension list failed | log `could not read the extensions` |
| Setting read or write failed | log `could not <read or change> the setting <name>` |

## Live scenario hooks

For `site controls panel manages the fixture extension`
(`tests/live/scenarios/site-controls-panel-manages-the-fixture-extension.live.ts`, `spec: '096'`).

| Element | Selector | `aria-label` |
|---|---|---|
| Panel (child of `#browser`, `role="dialog"`) | `[data-vivarcdi-site-controls][data-vivarcdi-popup="controls"]` | Site controls |
| Sections, in order | `section[data-vivarcdi-section="page-actions"]`, `="extensions"`, `="site-settings"`, `="footer"` | – |
| Page actions | `button[data-vivarcdi-page-action="share"]`, `="qr"`, `="translate"`, `="capture"` | Share, QR code, Translate or Show original, Capture |
| QR box | `[data-vivarcdi-qr] img`, `button[data-vivarcdi-qr-copy]` | Copy image |
| Extension tile | `button[data-vivarcdi-extension-tile][data-extension-id="<id>"]` | the extension name |
| Tile states | `[data-vivarcdi-pinned]`, `[data-vivarcdi-off]`, `aria-expanded="true"` while its menu is open | – |
| + tile | `button[data-vivarcdi-extension-add]` | Add extensions |
| Menu (`role="menu"`) | `[data-vivarcdi-panel-menu="extension"]`, `="share"`, `="more"`; header `[data-vivarcdi-menu-title]` | the header, "Share" or "More" |
| Menu item (`role="menuitem"`) | `button[data-vivarcdi-item="<id>"]` | the label |
| Setting row | `button[data-vivarcdi-setting="javascript"]`, `="popups"`, `="sound"`, `="blocking"`; value in `[data-vivarcdi-setting-value]` | `<name>: <value>` |
| Connection pill | `[data-vivarcdi-connection]` | – |
| ··· button | `button[data-vivarcdi-more]` | More |
| Pinned field button | `[data-vivarcdi-address-actions] button[data-vivarcdi-address-action="extensionShortcut"][data-extension-id="<id>"]` | the badge tooltip, else the name |

| Item id | Label |
|---|---|
| `run` | Run |
| `pin`, `unpin` | Pin to the address field, Unpin from the address field |
| `turn-off`, `turn-on` | Turn off, Turn on |
| `options` | Options |
| `copy-link`, `email` | Copy link, Send by email |
| `site-data`, `all-settings` | Cookies and site data, All site settings |

Flow: run with `--extension tests/live/fixtures/extension`; find the id by the name
`VivArcDi fixture extension` with `chrome.management.getAll`; put the field in the tab bar
(`withAddressInTabBar`); click `[data-vivarcdi-address-action="siteControls"]`; check that the panel is a
child of `#browser` and is hit on the 5 by 5 grid (`gridProblem`); find the tile; turn it off and on
through the menu, reading `enabled` from `chrome.management.get` and `[data-vivarcdi-off]`; pin it and wait
for the field button. Clean up: unpin and turn it on, also after a failure. The pinned set is
`chrome.storage.sync` under `vivarcdi.pinnedExtensions`, which `Driver.storage` does not read for sure
(check before relying on it). The fixture has no options page, so Options is not shown.

## Acceptance criteria and tests

Unit tests are in `tests/modules/addressactions/`.

| AC | Test name | File |
|---|---|---|
| AC-1 | `site controls button toggles the site controls panel` | `popups/SiteControlsPopupWindow.test.ts` |
| AC-2 | `site controls panel shows its four sections in order` | `panel/SiteControlsPanel.test.ts` |
| AC-3 | `page actions are share, qr code, translate and capture` | `panel/PageActionsRow.test.ts` |
| AC-4 | `share uses the system sheet or the fallback menu` | `panel/SharePageAction.test.ts` |
| AC-4a | `qr code shows the generated image in the panel` | `panel/QrCodePageAction.test.ts` |
| AC-4b | `translate toggles the translation of the tab` | `panel/TranslatePageAction.test.ts` |
| AC-4c | `capture presses the native capture button` | `panel/CapturePageAction.test.ts` |
| AC-5 | `page action without its api is disabled` | `panel/PageActionsRow.test.ts` |
| AC-6 | `native page buttons are hidden in the tab bar field only` | `NativePageButtons.test.ts` (marks and compiled stylesheet) |
| AC-7 | `extensions section lists every user extension` | `panel/ExtensionGrid.test.ts` |
| AC-8 | `extension tile shows pinned and turned off states` | `panel/ExtensionGrid.test.ts` |
| AC-9 | `extension menu offers the items of its state` | `panel/ExtensionMenuItems.test.ts` |
| AC-10 | `run in the extension menu runs the action` | `panel/ExtensionMenuItems.test.ts` |
| AC-11 | `pin and unpin update the address field` | `AddressActions.test.ts` |
| AC-12 | `turn off and on call set enabled` | `panel/ExtensionMenuItems.test.ts` |
| AC-13 | `an extension that cannot be turned off has a disabled item` | `panel/ExtensionMenuItems.test.ts` |
| AC-14 | `options and plus open the extension pages` | `panel/ExtensionGrid.test.ts` |
| AC-15 | `address field shows every pinned extension` | `AddressActions.test.ts` |
| AC-16 | `footer shows the connection state and its menu` | `panel/PanelFooter.test.ts` |
| AC-16a | `site settings rows use the vivaldi site permission calls` | `panel/SiteSettingsRows.test.ts` |
| AC-17 | `site controls panel closes and returns the focus` | `popups/SiteControlsPopupWindow.test.ts` |
| AC-18 | `site controls panel is operable by keyboard` | `panel/SiteControlsPanel.test.ts` |
| AC-19 | `private window shows no extensions` | `AddressActions.test.ts` |
| AC-20 | live: `site controls panel manages the fixture extension` | the scenario above |
| AC-21 to AC-23 | manual | checklist of T14 |

Other tests, named by the task: the new methods in `tests/core/browser/`, the sync area of
`PersistentStorage`, `PinnedExtensions` (including the dropped id), `ExtensionList`, the reused buttons of
`AddressActionBar`, and the focus on our controls in `popups/AddressEditTrigger.test.ts`.

## Risks

- **A pin lost across computers.** `keepOnly` removes from a synced set an extension that is not installed
  here, so a computer that lacks it unpins it for the others, if Vivaldi carries the set. This is the
  literal FR-8.
- **No native toolbar button.** An extension pinned here but not on Vivaldi's toolbar, or with the
  `Extensions` item gone, may have no native button: a click on an action with a popup then only warns.
  T1 reads which extensions have one.
- **Translate rule.** A UUID class is weak. A false match hides another button; a change of Vivaldi shows
  Translate again.
- **Focus back after a click on the page.** FR-13 takes the focus from the page the user just clicked.
- **Many pins.** The spec sets no limit; each button takes 22 px from the address.
- **Narrow bar.** When the hover bar collapses while the panel is open, the anchor moves.
- **Private window.** Site settings are written with the same call there; whether the exception stays in the
  normal profile is unmeasured.
- **Probe guard.** `scripts/live/probe/ProbeGuard.ts` does not stop `management.setEnabled`,
  `setSitePermission` or `overrideBlockingCategoryForDomain`. T1's probes must not call them. The guard fix
  is a separate change.
