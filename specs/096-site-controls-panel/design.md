# 096 Site controls panel: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-07 (merge of PR #474); amended 2026-12-08 (in chat), including the Translate dialog (Tore's approval of 2026-12-08) |
| Amendment | 2026-12-30, [Faro](#amendment-of-2026-12-30-faro). Pending Tore's approval |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-07; amended 2026-12-08) |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [078 design](../078-url-pill-actions/design.md), [081 design](../081-popup-window/design.md), [093 design](../093-site-controls-focus/design.md) |

It says **how**; the spec says **what**. Task T1 measured on 2026-12-07 and 2026-12-08 on the macOS lab
(Vivaldi 8.3.4191.52) and in a Debian 13.8 container (8.3.4191.35); its results are in the sections below.
"Read in the bundle" means read in Vivaldi's `bundle.js`, not called. What is **not measured** is said in
place and listed under [Risks](#risks).

## Approach

```text
Site controls button (078, press handling of 093 unchanged)
  -> SiteControlsAction.run(anchor)            unchanged class
       -> SiteControlsPopupWindow.toggle(anchor)      a PopupWindow of 081, kind 'controls'
            reveal:  SiteControlsPanel built and appended to #browser
                     PageActionsRow | ExtensionGrid | SiteSettingsRows | PanelFooter
            close:   Escape, second click of the button -> node removed, focus back to the button
                     outside press, page focus, tab change, page action, extension run -> node removed only

PinnedExtensions (chrome.storage.sync) -> AddressActionSet -> one button per pinned, enabled extension
NativePageButtons -> hides Vivaldi's page buttons of the tab bar field with CSS
```

The panel is the first `PopupWindow` whose node is ours: `reveal` creates it, `find` returns it,
`createPlacer` places it, `dismiss` removes it. The lifecycle, the one-window rule of `PopupWindows`, the
outside press, the page-focus close and the second click come from the base class unchanged.

## Files

| File | Class | Responsibility |
|---|---|---|
| `popups/SiteControlsPopupWindow.ts` | `SiteControlsPopupWindow` | Hooks, Escape, tab change, focus return |
| `popups/SiteControlsPlacer.ts` | `SiteControlsPlacer` | Places our node with `PopupPlacement` |
| `panel/SiteControlsPanel.ts` | `SiteControlsPanel` | The root node and the sections in order |
| `panel/PanelMenu.ts` | `PanelMenu` | An inline tinted box of `button` items with an icon |
| `panel/PanelKeys.ts` | `PanelKeys` | Arrow keys of the extension grid |
| `panel/PanelTexts.ts` | constants | Every string of the panel |
| `panel/PanelIcons.ts` | `PanelIcons` | SVG icons |
| `panel/PageActionsRow.ts` | `PageActionsRow` | The four buttons and the one warning |
| `panel/PageAction.ts` | interface | One page action |
| `panel/SharePageAction.ts` | `SharePageAction` | Share and its fallback menu |
| `panel/QrCodePageAction.ts` | `QrCodePageAction` | QR image and Copy image |
| `panel/TranslatePageAction.ts` | `TranslatePageAction` | Presses the native Translate button; Show original |
| `panel/CapturePageAction.ts` | `CapturePageAction` | Presses `CaptureImages` |
| `panel/ExtensionGrid.ts` | `ExtensionGrid` | Tiles, the + tile, the selected tile |
| `panel/ExtensionMenuItems.ts` | `ExtensionMenuItems` | The items of one extension's state |
| `panel/SiteSettingsRows.ts` | `SiteSettingsRows` | The four permission rows |
| `panel/PanelFooter.ts` | `PanelFooter` | Connection pill and the ··· menu |
| `ExtensionList.ts` | `ExtensionList` | Filter and order of the installed extensions |
| `PinnedExtensions.ts` | `PinnedExtensions` | The pinned ids in `chrome.storage.sync` |
| `NativePageButtons.ts` | `NativePageButtons` | Marks what CSS hides and finds the marked Translate button |
| `core/browser/BrowserPageTools.ts` | `BrowserPageTools` | QR code, translation and its languages |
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
| `releaseContent()` | removes both listeners, calls `view.stop()`, removes the element, returns the focus when marked |

- The base class engages in the same task as `reveal`, so the panel is on screen within one frame of the
  click (NFR-1). The skeleton is built synchronously; tab, extensions and settings fill it as they arrive.
- After `find()` engages the node, a keyboard opening focuses the first page action (US-6) and a pointer
  opening focuses the panel itself (`tabindex="-1"`, no ring): the keys still work and Share is not ringed
  at every click, as the lab showed.
- Escape: `preventDefault`, `stopPropagation`, `close()`. It closes the whole panel, also with a menu open.
- Tab change: `tabs.onActivated` of this window closes the panel. Without the event the panel still closes
  by the other ways.
- Focus return (FR-13, AC-17): only Escape and the Site controls button return it, and only when the
  keyboard opened the panel. `AddressButton` reports the activation (`event.detail === 0` for Enter and
  Space) through `run(anchor, byKeyboard)`; `toggle` remembers it. The Escape handler marks the close, and
  so does an override of `toggle` that finds the window open, before it calls `super.toggle`.
  `releaseContent` calls `anchor.focus()` when the close is marked, the opening was from the keyboard and
  the anchor is connected; after a pointer opening it blurs the anchor if it has the focus, because a
  focused Site controls button keeps the narrow bar expanded (measured in T12: the field stays 348 px in a
  42 px bar). Every other close (outside press, page focus, tab change, page action, Run, another popup
  window, the stop of the module) leaves the focus alone: no timer and no stop flag are needed.
- `SiteControlsPlacer` writes `--vivarcdi-popup-top`, `--vivarcdi-popup-left` and
  `--vivarcdi-popup-max-height` on our node, only when a value changes, and reports `flags()`. The base
  class re-places on resize, scroll and size change (a menu or the QR code opening).
- `SiteControlsAction` keeps its gate on the native `siteInfoButton`, so 078 AC-7 is unchanged.

### The focus return and the trigger of 082

The Site controls button is inside the address field, and `AddressEditTrigger.#onFocus`
(`AddressEditTrigger.ts:76`) opens the address panel for any `focusin` inside the field unless a press was
just ignored. Returning the focus after Escape (FR-13), or tabbing to our buttons, would open it. Change: `#onFocus`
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
popup, the helpers `openSiteInfo` (`siteInfo.ts`) and `openWindow(driver, 'site')`
(`popupWindows.ts`) open it through the 082 info icon (click the field, then the info icon), and
`anchorCss('site')` becomes the field. That this works in every placement is **not measured**. Where an
extension shortcut is needed, a helper first pins the fixture through the panel. The helpers are in
`tests/live/scenarios/siteInfo.ts` (`openSiteInfo`, `popupsIn`) and `siteControls.ts` (the panel, the pin and its
restore).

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

Mockup: look A, "Acqua calma" (canvas <https://claude.ai/artifact/JFpPj7E9yuE3Qx5jKVsq6s>, Tore, 2026-12-28). One rounded
panel under the button, flat: areas are told apart by a tint of the text color, never by an outline.

| Section | Content |
|---|---|
| Page actions | One tinted strip with four equal buttons 54 px high, an 18 px icon above an 11 px label |
| Extensions | Heading "Extensions" with the 28 px + button at its right; six tiles per row, 40 px high, transparent, a 24 px icon centered; under the grid the inline menu of the selected extension |
| Site settings | Heading "Site settings"; rows of one line, 34 px high: a 16 px icon, the name, the value at the right; under the pointer or the focus the value moves left for a chevron |
| Footer | A tinted band across the panel: a lock and the state at the left, the ··· button at the right |

Menus are never floating popups: `PanelMenu` is a tinted box inside the panel that pushes what follows
down. `core/dom/ContextMenu` is not used: its rows are not `button` elements and have no keyboard use
(FR-14). One menu is open at a time; the same opener closes it. A menu has a header only for an extension
(its name). An item has an icon, found by its id in `PanelIcons.items`.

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
tiles: Left and Right by one, Up and Down by six, a row, stopping at the ends. The + button is outside the grid: Tab reaches it.

## Page actions (FR-3)

The active tab (`id`, `url`, `title`) is read once when the panel opens. The buttons are not ready before
it is read, so `navigator.share` runs inside the click with no `await` before it (user activation).

```ts
export interface Unavailable {
  tooltip: string;
  missing: string;
}

export interface PageAction {
  readonly id: 'share' | 'qr' | 'translate' | 'capture';
  label(tab: chrome.tabs.Tab): string;
  unavailable(): Unavailable | null;
  run(tab: chrome.tabs.Tab): Promise<'close' | 'stay'> | 'close' | 'stay';
}
```

| Action | Rule |
|---|---|
| Share | With `navigator.share`: `share({ title, url })`, close. `AbortError` is ignored, any other error logged. Without it: a `PanelMenu` with "Copy link" (`UrlCopier.copyActive`, the toast of `CopyUrl`) and "Send by email", then close |
| Email | `tabs.create({ url: 'mailto:?subject=<title>&body=<url>' })`, both encoded |
| QR code | `BrowserPageTools.qrCode(url, tabId)` returns the data URL; an inline box shows the image and "Copy image". The panel stays |
| Copy image | The base64 is decoded with `atob` into a `image/png` blob for `clipboard.write` with a `ClipboardItem`. Without `ClipboardItem` the button is disabled |
| Translate | Closes the panel, then `nativeClick` on the native Translate button: Vivaldi's dialog opens with the target language, always or never translate and the detected language. The module does not call `translatePage` |
| Show original | Shown for a translated tab (from the dialog or from Vivaldi): `revertTranslation(tabId)`, close |
| Capture | Closes the panel first, so it is not on screen when the selection opens, then `nativeClick(captureButton)` |

Share (measured): `navigator.share` is a function on macOS and undefined on Debian, so the code only tests
for it (NFR-6). `ClipboardItem` and the type `image/png` are supported on both; the write itself was not
executed. On Debian a tab on a `mailto:` URL reaches the handler and leaves no tab; on macOS it was not
measured (macOS has the share sheet, so the menu is not offered there).

Capture (measured): the button is
`#footer .toolbar-statusbar > div.button-toolbar > button.ToolbarButton-Button[data-name="CaptureImages"]`.
`nativeClick` on the `button` opens `div.CaptureArea` and `form.ControlPanel`. With the status bar off or
shown as an overlay the button is not in the DOM, and no command replaces it: `unavailable()` returns the
tooltip "Capture needs the status bar" whenever `captureButton` matches nothing. No preference is written.

Translation (measured): `revertTranslatePage(tabId)` of `vivaldi.tabsPrivate` resolves to a boolean;
`translatePage(tabId, source, target)` exists too, but the module no longer calls it (FR-3). There is no
getter of the translated state; two events of `vivaldi.tabsPrivate` report it.

| Event | Use |
|---|---|
| `onPageTranslated(tabId, source, target, error)` | translated when `error` is `no_error`, or when the source is `und` and the error is `unknown_language` (measured in T12: the page is translated, and `onIsPageTranslatedChanged` does not come); else not translated, and logged |
| `onIsPageTranslatedChanged(tabId, translated)` | sets or clears the state |

- The success value `no_error`, and that Vivaldi itself counts a tab as translated only then, are read in
  the bundle.
- The module listens from its start and holds a `Set` of translated tab ids for the window, cleared also on
  a navigation of the tab (`tabs.onUpdated` with a `url`). A translation made before the module started is
  not known. A translation made from Vivaldi's dialog reaches the same events, so reopening the panel shows
  Show original.
- Missing API or native button (AC-5): `unavailable()` says why; `PageActionsRow` disables the button with
  the tooltip and logs once per action and window: `page action <id> is off: <missing>`.

The dialog (Q-7, read in Vivaldi's `bundle.js` and measured on the lab, both on 2026-12-08): the Translate
button of the address field toggles Vivaldi's `TranslatePopup`, a `.button-popup` with `TranslatePopup-*`
classes: a "To:" target-language select, "Always translate X" and "Never translate X" for the source
language, the status of a translation, Translate, an Options menu and Show original.
`COMMAND_TAB_TRANSLATE_PAGE` is not a way to open it: its action calls `tabsPrivate.translatePage` with the
configured target, which is what FR-3 did before.

How the action opens it, measured in T15 (lab 8.3.4191.52, German Wikipedia, UI language en-US, the address
field in the tab bar as the live scenario helper puts it):

- Vivaldi draws the item as a `div.button-toolbar <uuid>` whose inner `button.ToolbarButton-Button` (title
  "Translate Page", `aria-haspopup`) holds the handlers. `nativeClick` on the wrapper does nothing; on the
  inner button it sets `aria-expanded` and opens the dialog. `NativePageButtons.find(document)` returns that
  inner button.
- The dialog is a child of the item, not a portal: `.button-popup` holding `.TranslatePopup`, 300×235 px,
  with "To:", "Always translate German", Translate and Options. It stays visible while the item is hidden
  because the marked button is hidden with `visibility: hidden` and its `.button-popup` shown with
  `visibility: visible`, as `address-actions.scss` already does for `.SiteInfoButton`; `display: none` would
  have hidden the dialog with it. The named buttons (`.create-qr-code`, `.PwaInstallButton`) keep
  `display: none`.
- With the field in the tab bar the `.toolbar-insideinput` holds 13 items and the translate item is marked;
  with the field in the main bar the `addressFieldItems` selector matches nothing, as 096 already says.
- The panel is closed before the press and while the dialog translates; Show original appears on the next
  opening.

`BrowserPageTools`:

```ts
export class BrowserPageTools {
  constructor(chromeApi: PageChromeHost | undefined, vivaldiApi: VivaldiPageHost | undefined);
  public canMakeQrCode(): boolean;
  public canTranslate(): boolean;
  public qrCode(url: string, tabId: number): Promise<string>;
  public revertTranslation(tabId: number): Promise<boolean>;
  public onTranslationChanged(listener: (tabId: number, translated: boolean, error?: string) => void): () => void;
}
```

`translate`, `sourceLanguage` and `interfaceLanguage` are removed: the source and the target are chosen in
Vivaldi's dialog. `canTranslate` now checks `revertTranslatePage` only, for Show original.

`qrCode` calls `vivaldi.utilities.generateQRCode(url, "dataurl", tabId)`.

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
public showExtensionOptions(id: string, windowId: number): Promise<void>;
```

All reject with `runtime.lastError`. `setEnabled` is measured to work from `window.html`.
`showExtensionOptions(extensionId, windowId)` of `vivaldi.extensionActionUtils` needs both arguments and
opens the options in a new active tab, so the panel then closes on the tab change.

`ExtensionList.of(installed, toolbar, ownId)` is pure:

- keeps `type === 'extension'`;
- drops `ownId` (`chrome.runtime.id`, the Vivaldi interface that hosts VivArcDi; VivArcDi installs no
  extension of its own). Measured: `getAll` returns only the user's extensions, neither Vivaldi nor
  component extensions, so no other filter is needed;
- orders by position in `getToolbarExtensions`, then the others in `getAll` order. Measured: both lists
  have the same order, and an extension without an action is listed too (`visible: false`). With an
  extension turned off, and after a manual reorder, the order is **not measured**.

The grid calls `installed()` once per opening (NFR-1). A tile is a `button` with the 24 px icon
(`ExtensionIcon`, below), the name as `aria-label` and `title`, a 4 px dot under the icon when
pinned, a faded look when off, a stronger tint while its menu is open.

| Item | Shown | Does |
|---|---|---|
| Pin or Unpin | always | `PinnedExtensions.pin` or `unpin`; the menu and the dot are redrawn |
| Turn off or Turn on | always; disabled when `mayDisable` is false | `setEnabled`; the tile and the menu are redrawn and the field refreshed |
| Options | only with a non-empty `optionsUrl` | `showExtensionOptions(id, windowId)` |

- A click on the tile of an enabled extension closes the panel, then calls
  `ExtensionShortcutAction.run(siteControlsButton)`; on a turned-off one it toggles the menu. `contextmenu`
  on a tile toggles the menu too; the event also comes from the keyboard, so no key is read. The toolbar
  entry has `visible: false` both without an action and with an action enabled per tab (measured on
  8.3.4191.64), so the two cannot be told apart and the click always runs, as on Vivaldi's own button.
- The run reuses 078 FR-4 and FR-4b: with the native toolbar button it opens the `ExtensionSettingsPopupWindow`
  of that id under the Site controls button; without it, `executeExtensionAction`, and for an action with a
  popup only the warning `extensionPopupGone`.
- A failed `setEnabled` disables the item for the rest of the panel's life and is logged once per id:
  `could not turn <on|off> extension <id>`.
- `ExtensionIcon.url(extension, size)` picks the match type of `chrome://extension-icon/<id>/<size>/<match>`
  from the `icons` of `chrome.management`. Measured on 8.3.4191.64 with test extensions: match 1 finds the
  closest bigger icon and match 2 the closest smaller, and each answers with the puzzle piece when it finds
  none; an extension with only a 128 px icon showed the puzzle with match 2. `icons` is missing when the
  manifest declares icons only for the action: `badgeIcon` of the toolbar entry (a 32 px PNG data URL)
  replaces them, accepted only in that form because the pinned button writes it as markup. A turned-off
  extension keeps its `icons` and has no `badgeIcon`.
- An extension with neither (`ExtensionIcon.exists` is false) shows `ExtensionIcon.island(size)`, a drawing
  in `currentColor`, in the tile and in the pinned button (AC-24b). An extension whose only icon is on its
  action shows it too while it is turned off, because Vivaldi gives no `badgeIcon` then.
- The + button calls `tabs.create({ url: 'vivaldi://extensions' })`.

## Pinned set (FR-8, Q-4)

```ts
export class PinnedExtensions {
  constructor(storage: VersionedStorage);
  public ids(): readonly string[];
  public has(id: string): boolean;
  public pin(id: string): void;
  public unpin(id: string): void;
  public onChange(listener: () => void): () => void;
}
```

- Key `vivarcdi.pinnedExtensions`, a `StoredFormat<string[]>` at version 1 (spec 037: bare array, entries
  that are not strings skipped). Every read goes through `storage.read`.
- The storage is a second `VersionedStorage` over `chrome.storage.sync`, given to modules as
  `context.syncAreaStorage`. `PersistentStorage` takes the area name (`'local'` or `'sync'`) so that its
  `onChanged` follows the right one; `WindowServices` wraps it in `NoticedStorage` and `GuardedStorage`
  like the local one. Without a sync area it works in memory and warns.
- Nothing promises that Vivaldi carries this area to another computer: that was never shown, and
  [030](../030-workspace-sync/design.md) rejected `chrome.storage.sync` for this reason. The spec keeps the
  area (Q-4); no text of the product or the docs says the pins are synced.
- An id whose extension is not installed is never removed (FR-8): it gives no button and no tile, and
  stays stored. Only `unpin` removes an id, so the class does not read the installed extensions.
- A change made in another window is drawn at the next refresh (tab change or panel opening).

## Address field (FR-11)

- `AddressActionSet.refresh()`: nothing in a private window; else `installed()` and `toolbarExtensions()`,
  and one `ExtensionShortcutAction` per pinned id that is installed and enabled, in `ExtensionList` order. Each id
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
first toolbar extension without having set anything. Tore accepted this on 2026-12-08.

## Site settings (FR-15)

```ts
export type SitePermission = 'javascript' | 'popups' | 'sound';
export type ContentSetting = 'allow' | 'block' | 'ask' | 'sessionOnly' | 'default';

export interface SiteOverride {
  origin: string;
  secondaryOrigin?: string;
  permission: string;
  setting: ContentSetting;
}

export interface BlockingChoice {
  blocking_category?: 'ad_blocking_1' | 'ad_blocking_2' | 'ad_blocking_3';
}

export interface EffectiveBlocking {
  group: string;
  selected_category: BlockingChoice;
}

export interface SecurityInfo {
  connectionStatus: string;
  identityStatus: string;
  issuerName: string;
  isSecure: boolean;
  safeBrowsingStatus: string;
}

export class BrowserSiteSettings {
  public available(): boolean;
  public overrides(origin: string): Promise<SiteOverride[]>;
  public defaultSetting(permission: SitePermission, url: string): Promise<ContentSetting>;
  public setPermission(origin: string, permission: SitePermission, setting: ContentSetting): void;
  public blockingCategories(url: string): Promise<EffectiveBlocking[]>;
  public setBlocking(domain: string, choice: BlockingChoice): Promise<boolean>;
  public securityInfo(tabId: number): Promise<SecurityInfo>;
  public showSiteData(tabId: number): void;
  public siteSettingsUrl(origin: string): string;
}
```

| Row | Read | Write |
|---|---|---|
| JavaScript, Pop-ups, Sound | the override of the origin, else `chrome.contentSettings.<name>.get` | `setSitePermission(origin, "*", permission, setting)` |
| Ads and trackers | `getEffectiveBlockingCategories(url)` | `overrideBlockingCategoryForDomain("ad_blocking", hostname, choice)` |

- `chrome.contentSettings` is only read: the class has no `set` or `clear` of it.
- Measured: the permissions are `javascript`, `popups`, `sound`; the settings used are `allow` and `block`,
  of an enum `allow`, `block`, `ask`, `sessionOnly`, `default`; the defaults are allow, block, allow.
  `getOverridesForSite` returns `[{ origin, secondaryOrigin?, permission, setting }]`. The row takes the
  entry of its permission whose `secondaryOrigin` is absent or `*`; `default` counts as no override.
- The origin is passed with an explicit port, as Vivaldi does (`https://example.com:443`); port 80 for
  `http` is by analogy, not measured. That a lookup without the port finds an exception written with `:443`
  is **not verified** (T12).
- A click on a permission row writes `block` when the value is `allow`, else `allow`, then reads again.
- Blocking: the row reads the `selected_category` of the group `ad_blocking`: no `blocking_category` is
  "Off", `ad_blocking_1` "Light", `ad_blocking_2` "Strong", `ad_blocking_3` "Aggressive". A click writes the
  next one in that order, "Off" (`{}`) after "Aggressive". The panel never omits the third argument, which
  removes the exception. `false` is logged as a failed write.
- Vivaldi uses the hostname as the domain and then reloads the page (read in the bundle; the write was not
  called). FR-15 asks for the same: after a successful write the
  panel reloads the active tab with `chrome.tabs.reload(tabId)`. A failed write reloads nothing. The
  permission rows do not reload.
- A tab with no `http` or `https` origin has the four rows disabled.

## Footer (FR-12)

- The state: "Secure connection" or "Not secure" for web pages from `isSecure` of `getSecurityInfo(tabId)`; for any
  other page the scheme (`file`, `vivaldi`), without a call. Measured: an `https` page is encrypted with
  `isSecure` true; `http`, `file` and `chrome` pages are unencrypted with `isSecure` false.
- The ··· button opens a `PanelMenu`: "Cookies and site data" (`showSiteDataDialog(tabId)`, whose callback
  has no argument) and "All site settings", disabled on a page with no web origin. No Install as app.
- "All site settings" opens a new tab on
  `chrome.runtime.getURL('components/settings/settings.html') + '?path=privacy&site=<origin>'`, with the
  origin and port as above (measured; `vivaldi://settings/?path=…` works too).
- These calls live in `BrowserSiteSettings`.

## Native page buttons (FR-4)

`NativePageButtons` sets `data-vivarcdi-page-buttons` on `#browser` while the module runs, so that the
stylesheet hides nothing when the module is off. CSS then hides with `display: none`, inside the tab bar
field only, `.create-qr-code`, `.PwaInstallButton` and `[data-vivarcdi-native-page-button]`.

Rule for Translate, which has no stable class: a direct child of a `.toolbar-insideinput` whose classes are
exactly two, `button-toolbar` and a token matching
`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` (case ignored), gets
`data-vivarcdi-native-page-button`. It runs at start and on each mutation frame; `stop()` removes the marks.

Measured: Translate is a direct child of the second `.toolbar-insideinput`, with exactly those classes, also
when the page is translated; the UUID differs per instance (between the two fields and between pages).

| Item of the box | Classes | Matched |
|---|---|---|
| `SiteInfoButton`, `.create-qr-code`, `.PwaInstallButton` | a UUID and a name | no |
| Feed, Reader View | `button-toolbar` only, no UUID | no |
| Permission and pop-up indicators (read in the bundle) | named classes | no |

## Selectors

| Name | Value |
|---|---|
| `nativePageButtons` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField :is(.create-qr-code, .PwaInstallButton)` |
| `addressFieldItems` | `:is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .toolbar-insideinput > *` |
| `captureButton` | `.toolbar-statusbar button[data-name="CaptureImages"]` |

`tests/live/selector-states.json`: `addressFieldItems` is `address-in-tab-bar`; `nativePageButtons` is
`notChecked` (needs the QR preference or an installable page); `captureButton` has no entry, so it is
checked with no prepared state, where the lab shows the status bar. The stylesheet repeats the selectors of
the field as tokens, as the other address rules do.

## Options, styles, private windows

- Options: `extensionId` removed; no new option. `siteControls` off means no button and no panel.
- `src/styles/site-controls.scss`, added as `styles/site-controls.css` to `styles` in `config.json`. Every
  rule starts from `#{$root}`, no literal color. The panel declares `--vivarcdi-panel-*` variables from
  `--colorBg`, `--colorFg` and `--colorHighlightBg` with the token fallbacks (NFR-3); the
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
| Page action without its API | tooltip "Not available in this Vivaldi" |
| Capture without `CaptureImages` | tooltip "Capture needs the status bar" |
| Translation reported an error | log `could not translate the page: <error>` |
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
| + button, before the grid | `button[data-vivarcdi-extension-add]` | Add extensions |
| Menu (`role="menu"`) | `[data-vivarcdi-panel-menu="extension"]`, `="share"`, `="more"`; header `[data-vivarcdi-menu-title]` | the header, "Share" or "More" |
| Menu item (`role="menuitem"`) | `button[data-vivarcdi-item="<id>"]` | the label |
| Setting row | `button[data-vivarcdi-setting="javascript"]`, `="popups"`, `="sound"`, `="blocking"`; value in `[data-vivarcdi-setting-value]` | `<name>: <value>` |
| Connection state | `[data-vivarcdi-connection]` | – |
| ··· button | `button[data-vivarcdi-more]` | More |
| Pinned field button | `[data-vivarcdi-address-actions] button[data-vivarcdi-address-action="extensionShortcut"][data-extension-id="<id>"]` | the badge tooltip, else the name |

| Item id | Label |
|---|---|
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
`chrome.storage.sync` under `vivarcdi.pinnedExtensions`; the scenario saves and restores it with
`driver.evaluate`. The fixture has no options page, so Options is not shown.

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
| AC-10 | `a click on an extension tile runs its action` | `panel/ExtensionGrid.test.ts` |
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
| AC-24, AC-24a | `extension icons match the closest declared size`, `an extension that declares no icon shows the icon of its action` | `ExtensionIcon.test.ts` |
| AC-24b | `an extension with no icon shows the island` | `panel/ExtensionGrid.test.ts`; the pinned button in `AddressActions.test.ts` |
| AC-26, AC-27 | `site controls lay out four page actions and six tiles per row`, `site controls panel is flat, without outlines` | `tests/styles/SiteControls.test.ts` |
| AC-25 | live: `a click on an extension tile runs the extension` | `tests/live/scenarios/` |
| AC-21 to AC-23 | manual | checklist of T14 |

Other tests, named by the task: the new methods in `tests/core/browser/`, the sync area of
`PersistentStorage`, `PinnedExtensions` (an id that is not installed stays stored), `ExtensionList`, the reused buttons of
`AddressActionBar`, and the focus on our controls in `popups/AddressEditTrigger.test.ts`.

## The lab run of T12

Run on 2026-12-08, Vivaldi 8.3.4191.52, commit `e177c5cd`, against `origin/main` `8c77d33e`: 12 PASS, 17 FAIL.
- `site controls panel manages the fixture extension` (AC-20) and 093 pass; the layout matches the mockup
  in the light and the dark theme (4 page-action buttons in a row, 4 tiles per row, inline menu, rows with a
  round icon, footer pill).
- Fourteen failures open Vivaldi's site info through the info icon of the 082 address panel, which cannot
  be clicked because Vivaldi's `.toolbar-insideinput` covers it (pre-existing, identical on `main`; issue
  #478). With a scripted click, 19 of the 22 rerun scenarios pass. Opened on `https`, that popup covers the
  tab strip (081 AC-11), which a `file:///` page hides.
- Fixed since: the 082 amendment of 2026-12-08 (AC-25) paints the info icon at `z-index: 3`, above
  Vivaldi's box, and removes the wrapper that called these failures known.
- Two failures came from the focus return keeping the narrow bar expanded (fixed: FR-13, AC-17).
- Two fail on `main` too: `extension shortcut opens the extension action` on its second click, and
  `popup window is placed for the right, compact and bottom bars` at the bottom bar.
- Measured: `getOverridesForSite` finds the entry with and without the port and with a trailing slash, and an
  immediate read sees the write; `chrome.tabs.detectLanguage` gives `fr` and `de`; `translatePage` accepts
  `en-US`, `it-IT` and `pt-BR` and reduces them; a blocking click changes the level and reloads the page;
  Cookies and site data is a native window above the panel, and an Escape sent to `window.html` closes the
  panel and leaves the dialog (a physical Escape is in T14).

## Risks

- **No native toolbar button.** Loaded extensions have a native button in `.toolbar-extensions` (measured).
  With the `Extensions` item removed from the toolbars an extension may have none: a click on an action with
  a popup then only warns.
- **Order and state of the list.** The order after a manual reorder, and what `getAll` and
  `getToolbarExtensions` return with an extension turned off, are not measured. If the toolbar list omits a
  turned-off extension, its tile moves to the end.
- **Not measured at all:** private window, the bar on the right; compact mode only for the focus return.
- **Info icon of 082 (issue #478).** The live checks that open Vivaldi's site info through the info icon of
  the address panel fail until #478 is fixed; their error says so.
- **Translate button rule.** Classes are weak. Another item with exactly `button-toolbar` and a UUID would
  be hidden; a change of Vivaldi shows Translate again.
- **Translate dialog and the pointer.** The dialog opens from the inner button and is visible while the item
  is hidden (measured with a synthetic click). Whether it survives Vivaldi hiding `.toolbar-insideinput` when
  the real pointer leaves the field was not measured; T14 checks it.
- **Writes never executed:** `clipboard.write` of the QR image.
- **Blocking row.** The reload after a change of level discards what the user typed in the page.
- **The QR image on a dark theme.** Whether `generateQRCode` returns a white background is not measured; a
  transparent PNG would not read on the dark theme.
- **Many pins.** The spec sets no limit; each button takes 22 px from the address.
- **Narrow bar.** When the hover bar collapses while the panel is open, the anchor moves.
- **Private window.** Site settings are written with the same call there; whether the exception stays in the
  normal profile is not measured.
- **Probe guard.** `scripts/live/probe/ProbeGuard.ts` does not stop `management.setEnabled`,
  `setSitePermission` or `overrideBlockingCategoryForDomain`. The guard fix is a separate change.

## Amendment of 2026-12-30: Faro

For FR-16 to FR-29, AC-2, AC-7, AC-8, AC-14, AC-16 and AC-28 to AC-41. Pending Tore's approval. Mockup: B,
"Faro" (canvas <https://claude.ai/artifact/3nD8MaTNcCVSySCdpfyxZn>). Where the sections above differ from
this one, this one wins. The lighthouse and the water come from 082 and 119 as amended on 2026-12-30: the
code starts after that work reaches `main`.

### What stays

`SiteControlsPopupWindow` as the window of the panel, `SiteControlsPlacer`, the four page actions and their
services, `ExtensionIcon`, `PinnedExtensions`, `ExtensionMenuItems`, the address field buttons and
`NativePageButtons`.

### Sections and parts

`SLOTS` of `SiteControlsPanel` becomes `site`, `page-actions`, `extensions`, `site-settings`, `footer`, and
`PanelSectionFactories` gets `site`. After the footer slot nothing follows; the status line sits before it.

| File (`src/modules/addressactions/`) | Change |
|---|---|
| `panel/SiteHeader.ts` (new) | The `site` section: lighthouse, hostname or page name, connection state (FR-12, FR-16). Takes `securityInfo` from `PanelFooter` |
| `panel/PanelStatus.ts` (new) | One empty `role="status"` element, `[data-vivarcdi-status]`, built with the panel. `say(text)` and `clear()` |
| `panel/PanelReason.ts` (new) | The visible reason of a disabled control (FR-26) |
| `panel/PanelMenuPlace.ts` (new) | Pure function: where the tile menu goes inside the panel |
| `panel/ReloadBand.ts` (new) | "Reload to apply" and its Reload button |
| `panel/SiteSettingsRows.ts` | Three switches and the segment row, Reset. Split into `PermissionSwitch.ts` and `BlockingSegments.ts` |
| `panel/ExtensionGrid.ts` | Three groups, the fold, the name in the heading, Manage |
| `panel/PanelFooter.ts` | "Cookies and site data" and the ··· menu with All site settings |
| `panel/PanelMenu.ts`, `PanelKeys.ts`, `QrCodePageAction.ts` | Overlay, Escape, groups |
| `AddressIcons.ts` | Adds `unlit`: the lighthouse without rays, its lamp stroked and hollow. `info` is the lit one |

`PanelHost` gets `status: PanelStatus`. `PanelIcons.lock`, `add` and `chevron` are removed.

### The site section (FR-16)

| Tab | Lighthouse | Name | State |
|---|---|---|---|
| `http`/`https`, `isSecure` | `AddressIcons.info`, highlight | hostname | Secure connection |
| `http`/`https`, not secure | `AddressIcons.unlit`, alert | hostname | Not secure |
| `chrome:`, `vivaldi:` | `unlit`, text color | Vivaldi page | none |
| `file:` | `unlit`, text color | Local file | none |
| other scheme | `unlit`, text color | the scheme without `:` | none |
| `getSecurityInfo` fails | `unlit`, text color | hostname | none; the failure is logged |

The drawing is 34 px, `aria-hidden`; the words carry the state. `[data-vivarcdi-connection]` moves here.

### Escape and the inner box (FR-24)

`PanelView` gets `dismissInner(): boolean`. The Escape listener of `SiteControlsPopupWindow` calls it first
and closes the panel only when it returns `false`. `SiteControlsPanel.dismissInner` closes the open menu
(`PanelMenu.dismiss()`, which focuses the opener), else asks each section (`PanelSection.dismissInner?`).
`PageActionsRow` asks its actions (`PageAction.dismiss?`); `QrCodePageAction.dismiss` removes the box and
focuses the QR code button, and `run` does the same when the box is already open. Focus return of the panel
(FR-13) is unchanged.

### The tile menu (FR-23)

The extension menu is `position: absolute` in the panel; Share and ··· stay inline. `menuPlace(panel, tile,
menu)` returns `top` and `left` in the panel's scrolled coordinates: below the tile when it fits in the
visible height of the panel, else above, else at the bottom edge; `left` clamps to the panel minus its
padding. So the sections do not move and the menu is not clipped (AC-39). The first item takes the focus.
The panel is `position: fixed`, so it is the containing block.

### Extensions (FR-5, FR-21, FR-22, FR-29)

- `ExtensionList.groups(list, pinned)` returns `pinned` (turned on and pinned), `on` and `off`, each in the
  order of `ExtensionList.of`. A pinned extension that is turned off is in `off`, with its dot.
- Each group is its own six column grid. The `off` grid is hidden behind
  `button[data-vivarcdi-extension-fold]`, "N turned off", `aria-expanded="false"` at each opening, absent
  when N is 0.
- A change (pin, turn) redraws the groups and keeps the focus on the same tile. A tile turned off while the
  fold is closed stays folded: the fold button takes the focus, and its number counts it.
- The open `off` grid is at most four rows high and scrolls inside itself, so many turned-off extensions
  never push the site settings out of the panel.
- `PanelKeys` reads the visible tiles of all groups as rows of at most six, a new row at each group. Left
  and Right go by one tile; Up and Down keep the column, clamped to the row's length.
- The heading reads the extension name while a tile has the pointer or the focus, then "Extensions" again.
- A tile's `aria-label` is the name, then ", pinned" and ", turned off" as they apply; its `title` is
  "right-click for options".
- A turned-off tile is greyed and crossed with a diagonal drawn by `::before`.
- `button[data-vivarcdi-extension-manage]`, "Manage", replaces the + button.

### Site settings (FR-18 to FR-20, Q-9)

- A permission row is a button with `role="switch"` and `aria-checked` true for `allow` and `sessionOnly`.
  It keeps `aria-label="<name>: <value>"` and shows the value in words. A click writes as before.
- After a successful permission write the `ReloadBand` appears. Reload calls `chrome.tabs.reload` and
  removes the band.
- Blocking is `[data-vivarcdi-setting="blocking"]` with `role="group"` and four
  `button[data-vivarcdi-level]` with `aria-pressed`. A click on the pressed one does nothing; another writes
  once and reloads once. An unknown level presses none and the row reads "Custom".
- **Reset** (`button[data-vivarcdi-reset]`, in the heading) shows while an override of one of the three
  permissions exists, or `getAllBlockingCategoryOverrides("ad_blocking")` lists the hostname. It removes
  only what the site has: `setSitePermission(origin, "*", permission, "default", …)` and
  `overrideBlockingCategoryForDomain("ad_blocking", hostname)` without the third argument. When blocking was
  removed the page reloads once; else the band shows. `removeAllBlockingCategoryOverrides` is never called:
  it removes the values of every site.

`BrowserSiteSettings`:

```ts
setPermission(origin, permission, setting): Promise<void>;   // rejects on runtime.lastError
removeBlocking(domain: string): Promise<boolean>;
blockingExceptions(): Promise<BlockingException[]>;          // { domain, selected_category }
showSiteData(tabId: number): Promise<void>;
```

Measured by T18 on the GitHub lab, Vivaldi 8.3.4191.69 on Linux (run 52815300006, 2026-12-30):

- `setSitePermission(origin, "*", permission, "default", …)` removes the exception of JavaScript, Pop-ups and
  Sound: `getOverridesForSite` is empty again (Q-9 answered as recommended).
- `getAllBlockingCategoryOverrides("ad_blocking")` returns `[{ domain, selected_category }]`. "Off" written
  as `{}` is listed with an empty `selected_category`; `overrideBlockingCategoryForDomain` with two arguments
  removes the entry and the global level applies again.
- A subdomain takes the level of its parent's entry. Reset looks for the exact hostname only, the one the
  panel writes: removing the parent's entry from a subdomain would change other sites. So on a subdomain
  that only inherits, Reset is not offered for blocking.

### Failures and reasons (FR-25, FR-26)

Each failure that is only logged today also calls `status.say`; the log stays. The texts are
`PANEL_FAILURES` in `PanelTexts.ts`, one per failure: share, email, QR code, copy image, extensions unread,
turn on or off, options, extensions page, setting read, setting change, reload, site data, site settings.
The next successful action clears the line. Copy image writes "Copied" in its button until the box closes.

`showPanelReason(control, reason, container)` adds `[data-vivarcdi-reason]` text in `container`, links it
with `aria-describedby` and keeps the `title`: under the strip for page actions, a second line in a menu
item, in place of the value in a settings row, under the button for Copy image. Two controls with the same
reason in one section share one line.

### Look (FR-17, FR-27, FR-28)

- Tokens: width 300, radius 32, tile and menu radius 12, strips and segments pill, tile 42, tile icon 24 (FR-5),
  lighthouse 34, switch 32×18.
- The water of 082 moves into a mixin, `_water.scss`, with its tokens renamed `$water-*`;
  `address-actions.scss` uses it and compiles to the same rules. The panel draws it on the footer section
  (`::before`, `::after`, `pointer-events: none`, no animation), pulled to the edges of the panel, so it
  scrolls with the content and never covers a control.
- No card inside the panel: the footer band and the tinted setting area are removed.
- Focus rings use `focus-ring` with a negative offset.
- Colors: `$surface`, `$ink`, `$highlight` and the alert `#c2412d` (the value of `$dialog-invalid-ink`).
  The alert is used as it is for the lighthouse (3:1) and mixed with `$ink` for "Not secure" (4.5:1); the
  mix is set by AC-40 on the lab, not guessed here.

### Live checks

Three scenarios, `spec: '096'`, on the hooks above; contrast reuses `settingsContrast.ts`.

| Scenario | Measures |
|---|---|
| `the lighthouse panel keeps its menu and focus rings inside` | Width 300, radius 32; the open tile menu inside the panel's box and hit on the grid; each control's ring (width plus offset) inside its box |
| `the lighthouse panel stays readable in light and dark` | Every text 4.5:1; icons, switches, off tiles, disabled controls 3:1, in both themes |
| `the lighthouse panel shows still water at its bottom` | Both layers present, `elementFromPoint` over them never returns them, no animation or transition |

`site controls panel manages the fixture extension` opens the fold before it looks for the turned-off tile.

### Acceptance criteria and tests

| AC | Test name | File (`tests/modules/addressactions/`) |
|---|---|---|
| AC-2 | `site controls panel shows its five sections in order` | `panel/SiteControlsPanel.test.ts` |
| AC-7 | `extensions section lists every user extension` | `panel/ExtensionGrid.test.ts` |
| AC-8 | `extension tile shows pinned and turned off states` | `panel/ExtensionGrid.test.ts` |
| AC-14 | `options and manage open the extension pages` | `panel/ExtensionGrid.test.ts` |
| AC-16 | `footer shows cookies and the menu` | `panel/PanelFooter.test.ts` |
| AC-28, AC-29 | `the site section shows the host and the state of the connection`, `a page without a web origin is named` | `panel/SiteHeader.test.ts` |
| AC-30 to AC-32 | `a changed permission offers a reload`, `the blocking level is chosen in one step`, `reset removes the values of the site` | `panel/SiteSettingsRows.test.ts` |
| AC-33, AC-34 | `turned off extensions are folded`, `a tile names its extension and its state` | `panel/ExtensionGrid.test.ts` |
| AC-35 | `the extension menu opens next to its tile` | `panel/PanelMenu.test.ts` |
| AC-36 | `escape closes the inner box first` | `popups/SiteControlsPopupWindow.test.ts` |
| AC-37, AC-38 | `a failed action is told in the panel`, `a disabled control shows its reason` | `panel/SiteControlsPanel.test.ts` |
| AC-39 to AC-41 | live, the three above | `tests/live/scenarios/` |

### Risks of the amendment

- **Reload band and the tab.** A tab change closes the panel, so the band is lost and the page keeps the old
  value until the next load.
- **Menu on a short window.** A panel lower than the menu scrolls; the menu goes to the bottom edge.
- **Critique F6** (actions of a tile only on right-click) is only partly solved (Q-10).

## Amendment of 2026-12-31: the site data dialog on Linux

For FR-30 to FR-35 (spec amendment "the site data dialog on Linux"). Where the sections above differ, this one
wins.

### Measured

On the GitHub lab, Vivaldi 8.3.4191.69 and snapshot 8.4.4255.6 on Linux under Xvfb (2026-12-30 and 2026-12-31;
runs 52850676261, 52852695461, 52853914186, 52866320747):

- `vivaldi.sitePermissions.showSiteDataDialog(tabId, cb)` calls back with no argument and no `runtime.lastError`
  and creates no X window; the same from Vivaldi's own "Manage On-Device Site Data" button in its site info
  popup, the same without VivArcDi, the same with openbox and the same with a DBus session bus. The X tree
  before and after is identical (4 windows, including a 1x1 helper).
- `vivaldi://settings/content/siteData` and `chrome://settings/content/siteData` load "Settings - On-device site
  data" on Linux; `chrome.windows.create({ type: 'popup', url })` opens a window 640x720. The dialog does not
  use them (FR-30 chooses our own dialog); they stay the page of AC-45.
- `getSiteData(tabId)` returns `{ cookieCount, storageCount, totalSize, thirdPartyCookiesAllowed, cookieSetting }`:
  with 3 cookies, 2 local storage keys and 1 session storage key it returned `cookieCount: 3`,
  `storageCount: 2`, `totalSize: 0`, `cookieSetting: "allow"`; `totalSize` stayed 0 with 10 kB in local
  storage. An unknown tab reports the lastError "Tab not found".
- `chrome.browsingData.remove({ origins: [origin] }, { cookies, localStorage, indexedDB, cacheStorage,
  serviceWorkers, fileSystems, webSQL })` calls back in about 4 ms with no error; `document.cookie`,
  `localStorage` and `sessionStorage` are empty at once; `getSiteData` reports the old numbers until the tab
  reloads, then 0 and 0. Chromium documents that the `origins` filter clears cookies of the whole registrable
  domain.
- `setSiteData(origin, { thirdPartyCookiesAllowed })` wrote without error and the summary did not change
  (`thirdPartyCookiesAllowed` stayed true); the dialog has no such switch.
- `navigator.platform` in `window.html` is "Linux x86_64"; `chrome.runtime.getPlatformInfo` exists.

### Platform choice (FR-30)

`PanelFooter` takes `platform` (from `document.defaultView?.navigator.platform ?? ''` in
`SiteControlsWindowBuilder`). On Linux a click opens `SiteDataDialog` after `webPageOf(tab)`; a page without a
web origin puts `PANEL_REASONS.noOrigin` in the panel's status line and opens nothing. Elsewhere the click
calls `showSiteData(tabId)` as before. The platform string is the only platform-dependent value in the module.

### Dialog structure (FR-31 to FR-35)

`SiteDataDialog` is a section-owned box appended to the panel root (`PanelHost.root`, new, passed by
`SiteControlsPanel`). It is `position: absolute; inset: 0` in the panel, with the panel's background and 32 px
radius, so it covers the panel; it scrolls inside itself on a short window and draws the water of FR-17 at its
bottom (`@include water(…, $site-controls-radius)`). Sections and the menu underneath do not move.

| Hook | What it is |
|---|---|
| `[data-vivarcdi-site-data-dialog]` | The overlay: `role="group"`, `aria-label="Cookies and site data"` |
| `[data-vivarcdi-site-data-back]` | `button`, 28x28 pill, chevron left, `aria-label="Back"`, `title="Back"`; takes the focus on opening |
| `[data-vivarcdi-site-data-host]` | The hostname of the page, 14 px 600, ellipsis |
| `[data-vivarcdi-site-data-stats]` | Tinted box (12 px radius, `fill`) with the two rows |
| `[data-vivarcdi-site-data-row]` | `data-vivarcdi-site-data-row="cookies"` or `"storages"`: 16 px icon, label, count |
| `[data-vivarcdi-site-data-count]` | The count, 12 px, tabular numerals; reads `…` while loading |
| `[data-vivarcdi-site-data-reason]` | Visible reason of the off Clear button, `aria-describedby` of it; hidden when empty |
| `[data-vivarcdi-site-data-status]` | `role="status"`; `data-vivarcdi-site-data-status="cleared"` in faded text, `"failed"` in the alert text |
| `[data-vivarcdi-site-data-actions]` | At the bottom: **Clear site data** (`[data-vivarcdi-site-data-clear]`, 34 px pill, fill, trash icon) above **All site data** (`[data-vivarcdi-site-data-all]`, 32 px pill, faded text, external-link icon) |

Copy and states: heading **Cookies and site data**; rows **Cookies** and **Storages**; **Clear site data**;
**All site data**. Opening: counts `…`, Clear off with reason "Reading the site data…". Loaded: counts from
`getSiteData`; Clear on when either count is above 0; off with "Nothing stored for this site." when both are 0.
Failure to read: status "Could not read the site data", log `could not read the site data`, Clear off with the
same reason. Clear: the button reads "Clearing…" and ignores clicks; success sets both counts to 0, status
"Site data cleared", reloads the tab (a failed reload is logged alone, not shown as a clear failure), Clear off
with the reason; failure sets status "Could not clear the site data", logs `could not clear the site data` and
makes Clear usable again. Without `chrome.browsingData.remove`, Clear is off at once with "Not available in this
Vivaldi". **All site data** calls `tabs.create({ url: 'vivaldi://settings/content/siteData' })`; a failure goes
to the status line and the log as for the settings page. Back, Escape (through `PanelFooter.dismissInner`) and
a second click on Cookies and site data close the dialog and focus the footer button; the panel stays.
`stop()` removes the dialog and drops the answers still on their way.

**Focus and reload.** A successful Clear reloads the tab, and the reload can leave Vivaldi's native keyboard
focus on the page while the dialog still shows Back as active. The dialog moves the focus to Back again (blur
then focus) when the reload returns, so Escape reaches the panel. Should the page take the focus right after
Escape closed an inner box, `PopupWindow.onPageFocus` lets `SiteControlsPopupWindow` give it back to the element
that had it, the opener, instead of closing the panel; a later page focus closes the panel as before.

### Services (FR-32, NFR-7)

`BrowserSiteSettings` adds:

```ts
interface SiteDataSummary {
  cookieCount: number;
  storageCount: number;
  totalSize: number;
  thirdPartyCookiesAllowed: boolean;
  thirdPartyCookiesBypassActive?: boolean;
  thirdPartyCookiesBypassExpiration?: number;
  cookieSetting: 'allow' | 'session_only' | 'block';
}
siteData(tabId: number): Promise<SiteDataSummary>;   // getSiteData; rejects on lastError or missing api
clearSiteData(origin: string): Promise<void>;        // browsingData.remove({ origins: [origin] }, …); origin as URL.origin (no default port added)
canClearSiteData(): boolean;                         // chrome.browsingData.remove is a function
```

`SiteChromeHost` gets `browsingData?: { remove(options, dataToRemove, callback) }`. The seven data types are
one constant. `siteData` and `clearSiteData` reject when their api is missing.

### Look (FR-35)

- Inherits the panel surface and tokens: `--vivarcdi-panel-bg`, `--vivarcdi-panel-fg`,
  `--vivarcdi-panel-fill`, `--vivarcdi-panel-hover`, `--vivarcdi-panel-faded`, `--vivarcdi-panel-disabled`,
  `--vivarcdi-panel-alert-text`.
- Geometry: overlay padding 14 px 14 px 24 px, gap 8 px; top row 28 px; host 14 px; stats box radius 12 px,
  rows 34 px; Clear 34 px pill; All site data 32 px pill; water 24 px high, `pointer-events: none`, no
  animation; focus rings `focus-ring(-$focus-ring-width, var(--vivarcdi-panel-accent))` from the panel rule.
- Icons (16 px, stroke 1.5, same family as the panel): cookie (`PanelIcons.siteData`), storage drawers,
  chevron left, trash can, external link.
- Text contrast and icon contrast are those of AC-40/AC-48; the water sits under the 24 px bottom padding and
  never under a control. `--vivarcdi-panel-alert-text` mixes the alert colour at 60% with the foreground, so
  the 12 px alert status text reaches 4.5:1 in both themes.

### Tests and live checks

| AC | Test name | File |
|---|---|---|
| AC-42 | `cookies and site data opens our dialog on Linux` | `tests/modules/addressactions/panel/PanelFooter.test.ts` |
| AC-43 | `site data dialog shows the cookies and storages of the site` | `tests/modules/addressactions/panel/SiteDataDialog.test.ts` |
| AC-44 | `clear removes the data of the site` | `tests/modules/addressactions/panel/SiteDataDialog.test.ts` |
| AC-45 | `all site data opens Vivaldi's on-device site data page` | `tests/modules/addressactions/panel/SiteDataDialog.test.ts` |
| AC-46 | `escape closes the site data dialog first` | `tests/modules/addressactions/panel/SiteDataDialog.test.ts` |
| AC-47 | `the site data dialog clears the data of the site` | `tests/live/scenarios/the-site-data-dialog-clears-the-data-of-the-site.live.ts` |
| AC-48 | `the lighthouse panel stays readable in light and dark` (extended to the dialog) | `tests/live/scenarios/the-lighthouse-panel-stays-readable-in-light-and-dark.live.ts` |
| AC-49 | `the lighthouse panel shows still water at its bottom` (extended to the dialog) | `tests/live/scenarios/the-lighthouse-panel-shows-still-water-at-its-bottom.live.ts` |

Services are tested in `tests/core/browser/BrowserSiteSettings.test.ts`; the dialog styles in
`tests/styles/SiteControls.test.ts`.

### Risks of the amendment

- **A Vivaldi fix.** If a later Vivaldi shows its dialog on Linux, FR-30 still picks ours there. Revisit then.
- **Stale counts.** `getSiteData` reports the old numbers until the tab reloads; the dialog shows zero after
  Clear and reloads the tab, so a later opening reads zero.
- **No size.** `totalSize` is always 0 on 8.3/8.4; the dialog shows counts only.
- **Registrable domain.** Chromium clears cookies of the whole registrable domain for the origins filter, so
  sibling subdomains lose their cookies too; the spec and the copy say "this site".
- **Reload and the page.** Clear reloads the page, discarding what the user typed, as the settings reload does.
