# 097 Single-column sidebar: design

| | |
|---|---|
| Status | Implemented |
| Approved | Tore, 2026-12-08 (merge of PR #476); amended the same day (in chat), after T1, and again for Q-8 to Q-10 |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-07, amended 2026-12-08) |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [055](../055-tile-web-panel/spec.md), [076 design](../076-compact-breaking-wave/design.md), [077 design](../077-archive-icon/design.md), [085 design](../085-settings-button/design.md) |

It says **how**; the spec says **what**. Task T1 measured what the first version marked as unmeasured;
what is still open is said so where it matters and listed under [Risks](#risks).

## Measured on the lab

### Before the design (Vivaldi 8.3, 2026-12-07)

- `#panels #switch button[data-name]`: `PanelBookmarks`, `PanelDownloads`, `PanelHistory`, `PanelNotes`,
  `PanelTranslate`, `PanelWindow`, `PanelReadingList`, `Divider`, `WEBPANEL_<id>` (one per web panel),
  `PanelWeb`, `FlexibleSpacer`.
- With `#switch` at `display: none`, the press sequence (`pointerdown`, `mousedown`, `pointerup`,
  `mouseup`, `click`; bubbling, composed, button 0) on `PanelBookmarks` opens the panel and a second press
  closes it. On a `WEBPANEL_` button it opens the web panel (`.panel.webpanel.visible` with a `webview`).
- `#panels-container` is `left icons` and 41 px with no panel open, `left expanded` and 400 px with one
  open (the panel itself is 359 px). Hiding `#switch` alone leaves a 41 px strip.

### T1 (Vivaldi 8.3.4191.52, window 1440 x 825, 2026-12-08)

- `#panels-container` has the inline style `width: min(400px, 65vw); --controlsWidth: 41px`;
  `#ui-region-panel` has inline `min-width` and `max-width` 359px; `.panel-group` and the region have
  `contain: strict`.
- With the rules of [Stylesheet](#stylesheet-fr-1), docked on the left the container is 404 px and the
  panel 403 px. Docked and floating (`.overlay`), left and right, dragging included, were measured.
- The button of the open panel matches `#panels #switch .button-toolbar.active > button[data-name]`,
  built-in and web.
- A second press closes a web panel: `.visible` is removed, `.panel.webpanel` and its `webview` stay,
  hidden at 0 width.
- A web panel button has its name in `aria-label` (`title` is the name, a line break and the address) and
  its icon in `img.button-icon.favicon` (a data URL, or a `srcset` of `chrome://favicon2`). A built-in
  button has `span.button-icon > svg`. The default profile has three web panels.
- Vivaldi's PanelToggle gives a third state, `#panels-container.switcher`, already 0 px; presses from
  Library work in it.
- `WorkspaceButton` is at the top with no wave, in Still water, Ripple and Swell; the row of three exists
  only in Breaking wave. `NewTab` is hidden with no wave, a full-width row mid-column in Still water, none
  in Ripple, a full-width row at the bottom in Swell, 28 x 28 px at the bottom right in Breaking wave.
- Bottom `NewTab`, **Breaking wave only**: `div.button-toolbar.newtab > button[data-name=NewTab]` with
  `tabindex="-1"`; `.toolbar-tabbar-after .button-toolbar.newtab button` matches once. Capture listeners on
  `document` stop Vivaldi for trusted pointer events and see Enter and Space (Vivaldi's own button opens no
  tab from the keyboard). A script press let through by the listeners opens a tab.
- **Add web panel** of 055: `.CustomizePanelPopup` is a child of `#panels-container`, is visible with the
  bar hidden, has the address field focused, and adding works. A gap of about 47 px stays (cosmetic).
- Quick Commands > "Customize Panels" opens the same popup (the command is listed only after a panel has
  been opened once); switching a web panel off there removes it. Vivaldi's Settings > Panel has no web
  panel list and the panel header has no remove. Right-click menus were not measured.
- The new workspace form opens with the name field focused and "New Workspace" selected.
- Tab bar states:

| Tab bar | `#browser` | Container | Library footer |
|---|---|---|---|
| left, right | `tabs-left`, `tabs-right` | `.left`, `.right` (narrow: `.narrow`) | visible |
| top, bottom | | `.top`, `.bottom` | in the DOM, off screen |
| hidden | `tabs-off` | `.none` | 0 size |
| auto-hide | `auto-hide tabs-left` | `.left` | off screen until revealed |

Library did not exist at T1: the footer column is read as the footer the sidebar has today (inferred).

## Approach

A new module, `single-column` (`src/modules/singlecolumn/`), owns the three things this spec adds to the
column: the mark that hides the panel bar, the Library button with its menu, and the "+" menu. The user
turns it off in VivArcDi Settings to get the panel bar back (Q-3).

```text
SingleColumn.start
  #browser[data-vivarcdi-single-column] ──> single-column.scss, only with a left or right
                                           tab bar that holds the Library button
  LibraryButton (KeptElement in #tabs-container) ──> BottomMenu 'library'
        items: LibraryEntries 'archive'  <── today-archive
               PanelItems ──> shared PanelBar ──> press on the hidden button
               LibraryEntries 'settings' <── settings-page
  PlusButton (takes the activation of Vivaldi's NewTab in the tab bar) ──> BottomMenu 'new'
        New tab ──> press on Vivaldi's NewTab
        New folder ──> FolderCommands ──> bookmark-folders
        New space ──> WorkspaceCreator.openForm
  NewTabFocus (tabindex="0" on Vivaldi's NewTab in the tab bar)
settings-page ──> SettingsButton (panel bar, normal windows) and SettingsLibraryEntry (Library)
```

No preference and no stored value is written (NFR-1). The stylesheet is injected for every window, so
every hiding and width rule starts from the condition of [Stylesheet](#stylesheet-fr-1): the module's mark
and a usable Library button. Without either, the panel bar is Vivaldi's.

### Rejected alternatives

- **The Library button inside `today-archive`.** The menu also needs the panel bar and the settings page;
  it would grow a module about archiving into a second sidebar.
- **Moving the wave picker and the settings opener to `shared/`.** They drag `PreviewDrawing`, the waves
  protocol and the icons with them. The two owning modules offer their own items instead.
- **A VivArcDi "+" drawn over a hidden `NewTab`.** It breaks the guard and the layout of 076 and needs a
  second button positioned by anchor. Taking the activation of the real button keeps both, and T1 showed
  that it can be taken.
- **A "+" where Vivaldi shows no `NewTab`** (no wave, Ripple). Decided against (Tore, 2026-12-08).
- **A negative margin on the panel container.** Rejected by T1: on the right side it pushed the tab bar to
  `x = -41` after a drag.
- **Writing `vivaldi.panels.*` to hide the bar.** NFR-1.

### Module rules

- `static override id = 'single-column'`, no options, `privateWindows` stays `never`: it draws the normal
  tab bar, and a private window has the Library of [013](../013-incognito-mode/spec.md). With no mark
  there, the panel bar is visible (Q-7).
- It stays off, with one warning and no mark, when `PanelBar.of` returns null, or the catalog lacks
  `tabsContainer`, or `#browser` is missing. The panel bar then stays visible.
- `start` mounts the button, then sets the mark, then claims the bottom slot. `stop` undoes all three and
  closes any menu. The "+" parts (`PlusButton`, `NewTabFocus`) start and stop with the module.

## What moves to `src/shared/`

A module never imports another, and a shared file needs two module users
(`every shared file is used by two modules`), so each move lands in the task that adds the second user.

| File | From | Users |
|---|---|---|
| `shared/panels/PanelBar.ts` | `modules/favorites/panels/PanelBar.ts` | `favorites`, `singlecolumn` |
| `shared/popups/PopupPageFocus.ts` | `modules/addressactions/popups/PopupPageFocus.ts` | `addressactions`, `singlecolumn` |
| `shared/library/LibraryEntries.ts` (new) | | `today`, `settingspage`, `singlecolumn` |

`WebPanelForm` and `WebPanelList` stay in `favorites` and import the moved `PanelBar`.
`FolderCommands`, `WorkspaceCreator`, `WorkspaceMenu`, `ElementGestures`, `Poll`, `QuietMoment` and
`MenuWarnings` are shared already.

### `LibraryEntries`

One registry per window, like `FolderCommands.of`, through which modules offer an item to the menu and
learn whether the Library holds the bottom slot.

```ts
export const MENU_ITEM_ATTRIBUTE = 'data-vivarcdi-menu-item';

export interface LibraryEntry {
  readonly id: 'archive' | 'settings';
  render(close: () => void): HTMLElement;
  owns?(target: EventTarget | null): boolean;
  release?(): void;
}

export class LibraryEntries {
  public static of(scope: object): LibraryEntries;
  public add(entry: LibraryEntry): () => void;
  public get(id: LibraryEntry['id']): LibraryEntry | undefined;
  public setHosted(hosted: boolean): void;
  public onHosted(listener: (hosted: boolean) => void): () => void;
}
```

- `render` is called at each opening of the menu. The main button of the returned element carries
  `data-vivarcdi-menu-item="<id>"`.
- `owns` says that a target belongs to the entry although it is outside the menu (the wave popover).
- `release` is called when the menu closes.
- `onHosted` calls the listener at once with the current value, so the start order of the modules does not
  matter.
- An entry that nobody added (its module is off) is left out of the menu.

## Library button (FR-2)

```html
<div data-vivarcdi-library-footer>
  <button type="button" data-vivarcdi-library aria-label="Library" title="Library"
          aria-haspopup="menu" aria-expanded="false"><svg aria-hidden="true">books</svg></button>
</div>
```

- `LibraryButton` builds it and keeps it at the end of `tabsContainer` with `KeptElement`, as
  `ArchiveButton` does today. The books icon is built with `createElementNS` in `LibraryIcon.ts`, 16 x 16,
  stroke only, `currentColor`.
- **Replacing the Archive icon of 077.** `today-archive` follows `onHosted`: `true` stops its
  `ArchiveButton`, `false` starts it again. Only one of the two footers is ever in `#tabs-container`, so
  the two `KeptElement`s never compete for the last child. With `single-column` off, the Archive icon of
  077 is back.
- **The compact row of 076.** A token `$bottom-start`,
  `:is([data-vivarcdi-archive-footer], [data-vivarcdi-library-footer])`, replaces `$archive-footer` in
  `compact-breaking-wave.scss` (the `:has()` guard and the two position rules) and in `column-scroll.scss`
  (the sticky footer). The button look of 077 (`today.scss`) moves to a mixin in `_bottom-button.scss`
  used by both footers; the compiled CSS of the Archive footer does not change.

## Menus (FR-3, FR-10)

`BottomMenu` serves both menus. `core/dom/ContextMenu` is not used: its rows are not buttons and have no
arrow keys.

```ts
export type MenuRow =
  | { kind: 'command'; id: string; label: string; run: () => void; icon?: Element;
      checked?: boolean; disabledReason?: string }
  | { kind: 'entry'; element: HTMLElement }
  | { kind: 'heading'; label: string };

export interface BottomMenuDependencies {
  readonly document: Document;
  readonly parent: () => Element;
  readonly kind: 'library' | 'new';
  readonly label: string;
  readonly align: 'start' | 'end';
  readonly owns?: (target: EventTarget | null) => boolean;
  readonly onClose?: () => void;
  readonly timers?: Timers;
}

export class BottomMenu {
  public open(anchor: HTMLElement, rows: readonly MenuRow[]): void;
  public close(restoreFocus?: boolean): void;
  public get isOpen(): boolean;
}
```

```html
<div data-vivarcdi-bottom-menu="library" role="menu" aria-label="Library">
  <button type="button" role="menuitemcheckbox" aria-checked="false"
          data-vivarcdi-menu-item="PanelBookmarks">icon, "Bookmarks"</button>
</div>
```

- Appended to `#browser`, `position: fixed`, above the anchor, its start edge (Library) or end edge ("+")
  aligned with the anchor, clamped inside the window, scrolling when taller than the window. With a `NewTab`
  at the top of the window the clamp puts the menu over its button (not measured, T11).
- Opening focuses the first button and sets `aria-expanded="true"` on the anchor. Opening one menu closes
  the other.
- Down and Up move through every `button` of the menu, wrapping; Home and End go to the ends. Headings are
  not focusable. Enter and Space are the native activation.
- Closes on Escape, on a `mousedown` outside the menu, the anchor and what `owns` claims, on the focus
  moving to a page (`PopupPageFocus`), and on the anchor's second activation.
- Escape and the arrows are ignored when `owns(target)` is true.
- Order on a choice: close, give the focus back to the anchor, then run. What the choice opens takes the
  focus after that (the archive search, the folder name field, Vivaldi's workspace form).
- A close by an outside click or by the page does not move the focus back; Escape and a choice do.
- A disabled row has `aria-disabled="true"` and its reason as `title`, stays focusable and does nothing.

## Library items (FR-3, FR-4)

| Order | Item id | Label | Does |
|---|---|---|---|
| 1 | `archive` | Archive | the toggle of 004, from the `today-archive` entry |
| 2 | `PanelBookmarks` | Bookmarks | press |
| 3 | `PanelDownloads` | Downloads | press |
| 4 | `PanelHistory` | History | press |
| 5 | `PanelNotes` | Notes | press |
| 6 | `PanelReadingList` | Reading list | press |
| 7 | `PanelWindow` | Window | press |
| 8 | `WEBPANEL_<id>` | the panel's title, under the heading "Web panels" | press |
| 9 | `settings` | VivArcDi Settings | the `settings-page` entry |

`PanelTranslate`, `PanelWeb`, `Divider` and `FlexibleSpacer` are never listed. The order is the spec's, not
the bar's. Without a web panel there is neither heading nor item.

- `PanelItems.rows()` reads the bar at each opening of the menu, so panels added or removed since are seen.
- A built-in item shows a copy of the `span.button-icon > svg` of its hidden button; without one it has no
  icon.
- A web panel item takes its name from the button's `aria-label`, never from `title` (which also holds the
  address), and a copy of its `img.button-icon.favicon` (FR-3). Without a name the label is "Web panel";
  without an icon a generic globe.
- A built-in button that is missing (NFR-3): the row is disabled with the reason "Not in Vivaldi's panel
  bar" and one warning per name and window.

### `PanelBar`

```ts
export const PANEL_SELECTOR_NAMES = ['panelAddButton', 'panelAddressField', 'panelAddSubmit',
  'webPanelButton', 'panelSwitchButton', 'activePanelButton'] as const;

export interface WebPanelButton { id: string; title: string; icon: Element | null }

public button(name: string): HTMLElement | null;
public webPanels(): WebPanelButton[];
public isOpen(name: string): boolean;
public show(name: string): boolean;
```

- `show` now finds any button of the bar (`panelSwitchButton`), not only web panels; 055's **Show web
  panel** keeps working through it.
- The press stays the one of 055/AC-10 and gains `composed: true`, as measured. A hidden button has an
  empty rectangle, so the coordinates are 0; the lab press worked on hidden buttons.

### Marking the open panel (FR-4)

- The item of a panel is `role="menuitemcheckbox"`; `aria-checked="true"` when `isOpen(name)`, drawn with
  a tint and a check mark.
- `isOpen` asks whether the panel's button matches `activePanelButton`
  (`.button-toolbar.active` around it), measured for built-in and web panels.
- Choosing an open panel presses its button again. Nothing depends on the mark to open or close.
- The state is read when the menu opens; the menu closes at the first choice, so nothing follows it.

## VivArcDi Settings: button and Library item (FR-4, FR-6)

One content, two renderings, all in `settings-page`:

| Class | File | Role |
|---|---|---|
| `SettingsControls` (new) | `SettingsControls.ts` | The element of 085: open button, wave icon, caret, `WavePicker`, reason; follows the waves service |
| `SettingsButton` (kept) | `SettingsButton.ts` | The panel bar rendering: keeps `selectors`, `watch`, `timing`, `KeptElement` and `MISSING_PANEL_WARNING` |
| `SettingsLibraryEntry` (new) | `SettingsLibraryEntry.ts` | The `LibraryEntry` of Library |

```ts
export interface SettingsControlsDependencies {
  readonly document: Document;
  readonly opener: Pick<SettingsOpener, 'open'>;
  readonly logger: Logger;
  readonly waves?: () => WavesService | undefined;
  readonly popoverHost?: () => HTMLElement;
}

export interface SettingsControlsLook {
  readonly reasonId: string;
  readonly text?: string;
  readonly beforeOpen?: () => void;
}

export class SettingsControls {
  constructor(dependencies: SettingsControlsDependencies, look: SettingsControlsLook);
  public build(): HTMLElement;
  public contains(target: EventTarget | null): boolean;
  public stop(): void;
}

export class SettingsLibraryEntry implements LibraryEntry {
  public readonly id = 'settings';
  constructor(dependencies: SettingsControlsDependencies);
  public render(close: () => void): HTMLElement;
  public owns(target: EventTarget | null): boolean;
  public release(): void;
}
```

- `SettingsButtonDependencies` extends `SettingsControlsDependencies`; the public methods of
  `SettingsButton` do not change. The attribute and text constants move with the code to
  `SettingsControls.ts`, and `SettingsButton.ts` exports them again, so the tests of 085 keep their imports.
- Both renderings keep the marks of 085: `[data-vivarcdi-settings-button]` with
  `button[data-vivarcdi-settings-open]` and `button[data-vivarcdi-settings-caret]`.
- The panel bar rendering stays icon only, with `reasonId` `vivarcdi-settings-waves-reason` as today. It
  hangs in `panelBar` (`#panels #switch .toolbar-panel`), inside the `#switch` that FR-1 hides, so it needs
  no rule of its own.
- The Library rendering adds the text "VivArcDi Settings" after the icon, uses `reasonId`
  `vivarcdi-settings-waves-reason-library` (both elements can be in the DOM at once) and puts
  `data-vivarcdi-menu-item="settings"` on the main button.
- Library main button: `beforeOpen` is the menu's `close`, then `SettingsOpener.open()` (075), with its
  notice and warning on failure.
- Library caret: opens `WavePicker` (unchanged but for `contains(target)`, used by `owns`) beside the item,
  with the menu still open. A chosen wave closes the popover and focuses the item, as 085 Q-3; the Library
  menu stays open. The popover's "Open VivArcDi Settings…" closes both.
- `render` builds new controls; `release` stops them. Without the waves service there is no caret and the
  hidden reason of 085 stays.
- With `options.button` true, `SettingsPage.start` adds the entry at once and starts `SettingsButton` only
  after `new WindowKind(runtime, logger).isPrivate()` (`core/boot/WindowKind.ts`) answers false; a window
  whose kind cannot be read counts as normal. `stop` removes the entry and the button, and an answer that
  arrives after `stop` draws nothing. With the option false there is neither.
- The catalog name `panelBar` stays.

## The "+" menu (FR-8)

`PlusButton` takes over the activation of Vivaldi's `NewTab` in the tab bar (`tabBarNewTabButton`),
wherever the wave or the user's lists show it. Vivaldi's element, its title and its look stay. A hidden
button (no wave) gets no event and Ripple has none, so there is no "+" menu there and no rule for it. A
visible `NewTab` of a horizontal tab bar is taken the same way (Q-10); whether the selector matches it there
is not measured (T11).

```ts
export class PlusButton {
  constructor(dependencies: { document: Document; selector: string;
    activate: (button: HTMLElement) => void; gestures: Pick<ElementGestures, 'click'> });
  public start(): void;
  public stop(): void;
  public passThrough(): boolean;
}
```

- Capture listeners on `document` for the five events of the press. Only an event inside the selector with
  the primary button and none of `altKey`, `ctrlKey`, `metaKey`, `shiftKey` is taken: `preventDefault`,
  `stopPropagation`, and on `click` `activate(button)`. A modified or non-primary click passes to Vivaldi
  untouched, so Alt-click keeps "reopen closed tab" (that the first design's rule would have swallowed it
  is inferred, not measured).
- Enter and Space without a modifier: the listeners take `keydown` and `keyup` the same way and call
  `activate` once, on `keydown`, since Vivaldi's button does nothing with them. That no `click` follows
  them is to be checked in the lab (T11).
- `passThrough` presses the last activated button with `ElementGestures.click` while the listeners let the
  events pass, and returns false when it is gone.
- `aria-haspopup` and `aria-expanded` are set on the button when the menu opens and closes.
- Cmd/Ctrl+T never passes through these listeners.

### Reaching it with Tab (FR-11)

```ts
export class NewTabFocus {
  constructor(dependencies: { document: Document; selector: string; root: Node;
    watch?: SubtreeWatcher; timing?: FrameTiming });
  public start(): void;
  public stop(): void;
}
```

- `start` sets `tabindex="0"` on every match of `tabBarNewTabButton`, then watches `#browser` with
  `watchSubtree(['tabindex'])` and one `FrameTask`, so a replaced button and a rewritten attribute are both
  set again. A button that already has `0` is not written, so the observer does not loop.
- The value each button had before the first write is kept in a `WeakMap`. `stop` unwatches, cancels the
  frame and gives every current match that value back (removing the attribute when there was none).
- A hidden button is not in the tab order whatever the attribute says.

| Item id | Label | Does |
|---|---|---|
| `new-tab` | New tab | `passThrough()`, so the tab is the one Vivaldi's `NewTab` opens |
| `new-folder` | New folder | `FolderCommands.requestNewFolder()`: 012 creates it in the current space and edits its name |
| `new-space` | New space | `WorkspaceCreator.openForm()` |

- `FolderCommands` gains `get listening(): boolean`. Without a listener (`bookmark-folders` off) the row is
  disabled with the reason "Bookmark folders are off".

### New space

```ts
export class WorkspaceCreator extends MenuCommand {
  public openForm(): Promise<MenuResult>;
}
```

- `openForm` runs `menu.open()` and `menu.startCreate()` and stops: no name, no save. The user types it.
- `MenuCommand.attempt` gains `keepOpen`: with it the popup is closed only when a step fails.
- `single-column` builds `MenuParts` with an editor that always answers false, since nothing is renamed, so
  it needs no React internals.
- A result other than `done` shows the notice `Could not open the new space form`.
- Vivaldi focuses the name field with "New Workspace" selected; VivArcDi does not move the focus.

## LIVE label (FR-9)

The row of a live folder is drawn by `bookmark-folders`
(`src/modules/folders/view/FolderRowElement.ts`), from the `live: true` that `live-folders` publishes. The
label is added there, beside the live icon and the warning mark of 026; `live-folders` needs no code.

- After the name (or the name field): `span[data-vivarcdi-live-label]` with text `LIVE` and
  `aria-hidden="true"`, before the warning mark.
- The row element gets `aria-label="<title>, live folder"`. `title` is unchanged.
- Style in `live-folders.scss`: small capitals-like text in a rounded tag, colors from the theme
  variables.

## Stylesheet (FR-1)

`src/styles/single-column.scss`, added to `styles` in `src/config.json`. Every rule that hides or resizes
starts from `$column`: the module's mark and a Library button inside a left or right tab bar (an
auto-hidden one included). With the tab bar at the top, at the bottom or hidden, in a private window and
with the module off, none applies and the panel bar stays. The combined selector has not been tried in the
lab (T11).

```scss
$column: '#{$browser}[data-vivarcdi-single-column]:has(#{$tab-bar} #{$library-button})';
$container: '#{$column} #{$panels-container}';

#{$column} #{$panels} #{$switch} {
  display: none !important;
}

#{$container}#{$icons},
#{$container}#{$overlay} {
  width: 0 !important;
  min-width: 0 !important;
  border: 0 !important;
}

#{$container}#{$expanded}:not(#{$overlay}) #{$ui-region-panel} {
  min-width: 100% !important;
  max-width: 100% !important;
}

#{$container}#{$overlay}#{$expanded} {
  #{$ui-region-panel} {
    min-width: calc(100% + var(--controlsWidth)) !important;
    max-width: calc(100% + var(--controlsWidth)) !important;
    align-self: flex-start !important;
  }

  &#{$left} #{$panel-group} {
    left: 0 !important;
    box-sizing: content-box !important;
    padding-right: var(--controlsWidth) !important;
  }

  &#{$right} {
    #{$panel-group} {
      right: 0 !important;
      box-sizing: content-box !important;
      padding-left: var(--controlsWidth) !important;
    }

    #{$ui-region-panel},
    #{$panels} > #{$slide-bar} {
      margin-left: calc(-1 * var(--controlsWidth)) !important;
    }
  }
}
```

- The declarations are the ones T1 measured, with `$column` in place of `#browser`. `--controlsWidth` is
  Vivaldi's own variable, so no width is written and the user's drag still works.
- The bar stays in the DOM, no rule targets `.panel`, and `.switcher` needs no rule.
- `_tokens.scss` gains `$library-button: '[data-vivarcdi-library]'`. `_vivaldi.scss` gains `$icons`,
  `$expanded`, `$overlay` (`.overlay`), `$ui-region-panel` (`#ui-region-panel`), `$panel-group`
  (`.panel-group`) and `$slide-bar` (`.SlideBar`), "style only" in `tests/styles/VivaldiNames.test.ts`.
- The same file styles the two menus with the theme variables and fallbacks (NFR-2), a visible focus ring,
  the check mark and the disabled rows. `settings-button.scss` keeps its `#{$panels}` rules for the panel
  bar button and gains the same look under `[data-vivarcdi-bottom-menu]`, with the text of the item. No
  rule hides the panel bar button: it goes with `#switch`.

## Option `panel-bar.hideWithTabBar` (FR-1, Q-3)

No code and no `config.json` key exists: 021 is Approved and not implemented. Removing the option is an
amendment of [021](../021-auto-hide-tab-bar/spec.md): FR-4, AC-6, the last open question, the
configuration and the panel bar rule of its design, and the selector `panelBar` and the rule in its tasks.
The task of the lead (T10) does it; the rest of 021 stays.

## Selector catalog (`src/selectors/8.1.json`)

| Name | Selector | State |
|---|---|---|
| `panelSwitchButton` | `#panels #switch button[data-name]` | measured |
| `panelsContainer` | `#panels-container` | measured |
| `activePanelButton` | `#panels #switch .button-toolbar.active > button[data-name]` | measured |
| `tabBarNewTabButton` | `#tabs-tabbar-container .button-toolbar.newtab > button` | measured in a narrower form, Breaking wave only |
| `panelBar` | `#panels #switch .toolbar-panel`, kept for the button of 085 | in the catalog today |

`tests/live/selector-states.json` gains `activePanelButton` (not checked: only with a panel open) and, if
the boot lists show no `NewTab` in the tab bar, `tabBarNewTabButton`.

The lab's `web-panel-form` state pressed `#panels button[data-name="PanelWeb"]`, which the hidden bar
leaves at 0 x 0. It now presses the button with the synthetic sequence of 055 when the button has no
box, the only opener the harness has, and clicks it as before when the bar is visible.

## Registration

`src/modules/index.ts` registers `SingleColumn`; `src/config.json` gains `"single-column": { "enabled":
true }` and the style; `FeatureTexts.ts` gains `Keeps one column: Library and a + menu in place of the
panel bar.`; `FeatureGroups.ts` lists it under `sidebar`.

## Texts and log lines

| Text | Where |
|---|---|
| `Library` | `aria-label` and `title` of the button, name of its menu |
| `New` | `aria-label` of the "+" menu |
| item labels of the two tables above, `Web panels`, `Web panel` | menus |
| `Not in Vivaldi's panel bar` | `title` of a disabled panel item |
| `Bookmark folders are off` | `title` of a disabled New folder |
| `Could not open the new space form` | notice |
| `LIVE`, `, live folder` | live folder row |
| `the single column is off: <what is missing>` | one `warn` at start |
| `the library item <label> is off: the panel bar has no "<data-name>"` | one `warn` per name |

## Effects on other specs and checks

| Spec | Effect |
|---|---|
| [085](../085-settings-button/spec.md) | The button stays; not drawn in private windows (its FR-9 and FR-15). Every check keeps its name. AC-1, AC-2, AC-16 and their tests hold as they are. AC-19 to AC-22 hold only where the bar shows: their scenarios are retargeted (T9) and their rows say so (T10). AC-23 holds where the bar shows |
| [076](../076-compact-breaking-wave/spec.md) | The left button is Library and `NewTab` opens a menu: `the compact new-tab button opens a tab` and `the compact archive button opens the archive panel` no longer hold |
| [077](../077-archive-icon/spec.md) | With the module on there is no Archive footer: `the archive footer is only an icon` and `the archive icon opens the archive panel` cannot pass on the lab. Its unit tests stay |
| [053](../053-single-scroll/spec.md) | `favorites and footer stay fixed while the column scrolls` reads either footer |
| [055](../055-tile-web-panel/spec.md) | Kept. **Add web panel** works with the bar hidden. "Removing a panel stays with Vivaldi: its own panel bar" holds only where the bar shows; elsewhere Quick Commands > "Customize Panels" |
| [021](../021-auto-hide-tab-bar/spec.md) | See above |

The checks of 076 and 077 that can no longer hold are retired or rewritten, with an amendment note in
those specs (Tore, 2026-12-08). `every live check has a scenario` ties each retired or renamed scenario to
its `live:` row, so the spec rows and the scenarios change in the same commit (T9, T10).

## Tests

Test names are the `auto:` texts. Each is written and seen red before the code.

| AC | Check | File |
|---|---|---|
| AC-1 | auto: `the panel bar is hidden and its panels still show` | `tests/styles/SingleColumn.test.ts` |
| AC-2 | auto: `the bottom row starts with library` | `tests/modules/singlecolumn/LibraryButton.test.ts` |
| AC-3 | auto: `library lists its items in order` | `tests/modules/singlecolumn/LibraryMenu.test.ts` |
| AC-4 | auto: `a library item opens and closes its panel` | same |
| AC-5 | auto: `library opens the archive and the settings` | `tests/modules/singlecolumn/LibraryEntries.test.ts` |
| AC-6 | auto: `the archive shortcut still opens the archive` | `tests/modules/today/TodayArchive.test.ts` |
| AC-7 | auto: `the settings button shows only where library does not` | `tests/modules/settingspage/SettingsPage.test.ts` |
| AC-8 | auto: `the plus menu offers tab folder and space` | `tests/modules/singlecolumn/PlusMenu.test.ts` |
| AC-9 | auto: `a live folder row shows the live label` | `tests/modules/livefolders/LiveFolderRow.test.ts` |
| AC-10 | auto: `bottom menus close and work by keyboard` | `tests/modules/singlecolumn/BottomMenu.test.ts` |
| AC-11 | live: `library opens a panel with the panel bar hidden` | `tests/live/scenarios/library-opens-a-panel-with-the-panel-bar-hidden.live.ts` |
| AC-12 to AC-14 | manual | the Italian checklist of the last task |
| AC-15 | auto: `the new tab button is reachable with tab while the module is on` | `tests/modules/singlecolumn/PlusMenu.test.ts` |

AC-1 reads the compiled CSS, so it proves the rules (each one under `$column`), not the pixels: the live
scenario also reads the container's width with and without a panel, with no wave, the tab bar on the left
and a docked panel. AC-9 goes from `LiveEntries.folder` to the drawn row, so it
covers both modules.

AC-7 starts `SettingsPage` in a normal window (the button is drawn, and `panelBar` of
`src/selectors/8.1.json` starts with `#panels #switch `, the element AC-1 hides) and in a private one
(no button). The window kind is now asked before drawing, so the fake runtime of that file gains
`windows.getCurrent` (without it every start adds a warning) and the tests that look for the button, or its
absence, wait one turn first.

## Live scenario hooks

| What | Selector |
|---|---|
| Module mark | `#browser[data-vivarcdi-single-column]` |
| Library button | `button[data-vivarcdi-library]` |
| Library menu | `[data-vivarcdi-bottom-menu="library"]` |
| An item | `[data-vivarcdi-bottom-menu="library"] button[data-vivarcdi-menu-item="PanelBookmarks"]` |
| A web panel item | `button[data-vivarcdi-menu-item^="WEBPANEL_"]` |
| Open mark | `aria-checked="true"` on the item |
| Panel open or closed | `#panels-container.expanded`, `#panels-container.icons` |
| Panels | `.panel.panel-bookmarks`, `.panel.webpanel.visible webview` |

## Risks

| Risk | Measured on the lab (2026-12-08) or mitigation |
|---|---|
| The combined condition of the stylesheet | Measured: the bar is hidden and the container 0 px with a left or right tab bar holding Library; the bar stays with the tab bar at the top, at the bottom or hidden, and the module off |
| Debian, a private window | Left for the manual checklist; the driver attaches to one window and cannot reach a private one |
| Fullscreen, a floating panel, tab bar and panel both on the right | Measured: fullscreen keeps the mark and hides the bar; a floating panel takes no room and fills its width; both on the right open and close |
| An auto-hidden tab bar | The lab profile cannot reveal it from the driver; the rules applied while it was off screen. Left for the manual checklist |
| `tabBarNewTabButton` and the keyboard take only in Breaking wave | Measured in Still water and Swell: the "+" menu opens with the three rows; Enter and Space open it with no click and no tab; a double click leaves the menu open |
| That Tab reaches `NewTab` once it has `tabindex="0"` | Not measured; Vivaldi may keep Tab for itself. Left for the manual checklist |
| A horizontal tab bar: the place of the "+" menu at the top of the window | Not measured |
| The scenarios of 085 with the tab bar at the top | Measured: 4 of 4 pass |
| A click on Library that opens nothing, in the first fresh lab process, about once every four runs | With the input counter the scenario tells the two apart: the input never reached the page, or the payload ignored it. Five runs after the counter were clean; the cause is not established, and a failed run now names the case |
| Vivaldi re-renders or overflows the buttons of a hidden bar, for example after a window resize | Items read the bar at each opening; a missing one is disabled with a warning. Unmeasured |
| The gap of about 47 px beside the **Add web panel** popup | Accepted as cosmetic; the live scenario of 055 stays green |
| An auto-hidden tab bar slides away while the menu is open | The menu is a child of `#browser` and stays; checked in the manual step |
