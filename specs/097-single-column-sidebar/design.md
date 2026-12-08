# 097 Single-column sidebar: design

| | |
|---|---|
| Status | Draft, awaiting Tore's approval |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-07) |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [055](../055-tile-web-panel/spec.md), [076 design](../076-compact-breaking-wave/design.md), [077 design](../077-archive-icon/design.md), [085 design](../085-settings-button/design.md) |

It says **how**; the spec says **what**. Everything marked **unmeasured** is a hypothesis until task T1
records it; where T1 contradicts this document, the task stops and the design is amended before code.

## Measured on the lab (Vivaldi 8.3, 2026-12-07)

- `#panels #switch button[data-name]`: `PanelBookmarks`, `PanelDownloads`, `PanelHistory`, `PanelNotes`,
  `PanelTranslate`, `PanelWindow`, `PanelReadingList`, `Divider`, `WEBPANEL_<id>` (one per web panel),
  `PanelWeb`, `FlexibleSpacer`.
- With `#switch` at `display: none`, the press sequence (`pointerdown`, `mousedown`, `pointerup`,
  `mouseup`, `click`; bubbling, composed, button 0) on `PanelBookmarks` opens the panel and a second press
  closes it. On a `WEBPANEL_` button it opens the web panel (`.panel.webpanel.visible` with a `webview`).
- `#panels-container` is `left icons` and 41 px with no panel open, `left expanded` and 400 px with one
  open (the panel itself is 359 px). Hiding `#switch` alone leaves a 41 px strip.
- **Not measured:** that a second press closes a web panel. The live check of AC-11 settles it; if it does
  not close, FR-4 cannot be met by a press and the work stops for Tore.

## Approach

A new module, `single-column` (`src/modules/singlecolumn/`), owns the three things this spec adds to the
column: the mark that hides the panel bar, the Library button with its menu, and the "+" menu. The user
turns it off in VivArcDi Settings to get the panel bar back (Q-3).

```text
SingleColumn.start
  #browser[data-vivarcdi-single-column] ──> single-column.scss hides #panels #switch
  LibraryButton (KeptElement in #tabs-container) ──> BottomMenu 'library'
        items: LibraryEntries 'archive'  <── today-archive
               PanelItems ──> shared PanelBar ──> press on the hidden button
               LibraryEntries 'settings' <── settings-page
  PlusButton (takes the click of Vivaldi's bottom NewTab) ──> BottomMenu 'new'
        New tab ──> press on Vivaldi's NewTab
        New folder ──> FolderCommands ──> bookmark-folders
        New space ──> WorkspaceCreator.openForm
```

No preference and no stored value is written (NFR-1). The stylesheet is injected for every window, so
every hiding rule starts from the module's mark: with the module off, nothing is hidden.

### Rejected alternatives

- **The Library button inside `today-archive`.** The menu also needs the panel bar and the settings page;
  it would grow a module about archiving into a second sidebar.
- **Moving the wave picker and the settings opener to `shared/`.** They drag `PreviewDrawing`, the waves
  protocol and the icons with them. The two owning modules offer their own items instead.
- **A VivArcDi "+" drawn over a hidden `NewTab`.** It breaks the guard and the layout of 076 and needs a
  second button positioned by anchor. Taking the click of the real button keeps both. It is the fallback
  only if T1 shows that the click cannot be taken, after a design amendment.
- **Writing `vivaldi.panels.*` to hide the bar.** NFR-1.

### Module rules

- `static override id = 'single-column'`, no options, `privateWindows` stays `never`: it draws the normal
  tab bar, and a private window has the Library of [013](../013-incognito-mode/spec.md).
- It stays off, with one warning and no mark, when `PanelBar.of` returns null, or the catalog lacks
  `tabsContainer`, or `#browser` is missing. The panel bar then stays visible.
- `start` mounts the button, then sets the mark, then claims the bottom slot. `stop` undoes all three and
  closes any menu.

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
  aligned with the anchor, clamped inside the window, scrolling when taller than the room.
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
- A built-in item shows a copy of the `svg` of its hidden button; without one it has no icon.
- A web panel item takes its title and icon from its button (FR-3). Which attribute or child holds them is
  **unmeasured** (T1). Without a title the label is "Web panel"; without an icon a generic globe.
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
- `isOpen` asks whether the panel's button matches `activePanelButton`. How Vivaldi marks the button of
  the open panel is **unmeasured** (T1), for built-in and web panels. If the button carries no mark, the
  task stops: the other source (the `.panel` that is visible) needs a name per panel, measured only for
  Bookmarks.
- Choosing an open panel presses its button again. Nothing depends on the mark to open or close.
- The state is read when the menu opens; the menu closes at the first choice, so nothing follows it.

## VivArcDi Settings item (FR-4, FR-6)

`SettingsButton` stays in `settings-page` and becomes a `LibraryEntry`. It loses `selectors`, `watch`,
`timing`, `KeptElement` and `MISSING_PANEL_WARNING`.

```ts
export class SettingsButton implements LibraryEntry {
  public readonly id = 'settings';
  constructor(dependencies: SettingsButtonDependencies);
  public render(close: () => void): HTMLElement;
  public owns(target: EventTarget | null): boolean;
  public release(): void;
}
```

- The element keeps the marks of 085: `[data-vivarcdi-settings-button]` with
  `button[data-vivarcdi-settings-open]` (wave icon of the current wave or the neutral mark, then the text
  "VivArcDi Settings") and `button[data-vivarcdi-settings-caret]`. The main button also carries
  `data-vivarcdi-menu-item="settings"`.
- Main button: `close()`, then `SettingsOpener.open()` (075), with its notice and warning on failure.
- Caret: opens `WavePicker` (unchanged but for `contains(target)`, used by `owns`) beside the item, with
  the menu still open. A chosen wave closes the popover and focuses the item, as 085 Q-3; the Library menu
  stays open. The popover's "Open VivArcDi Settings…" closes both.
- `render` reads the waves service and follows `onChange`; `release` unfollows and stops the picker. Without
  the service there is no caret and the hidden reason of 085 stays.
- `SettingsPage.start` adds the entry when `options.button` is true and removes it in `stop`. The option now
  means "show VivArcDi Settings in Library".
- Nothing is drawn in the panel bar any more, with `single-column` on or off (FR-6). The catalog name
  `panelBar` is removed.

## The "+" menu (FR-8)

`PlusButton` takes over the activation of Vivaldi's `NewTab` in the bottom toolbar
(`bottomNewTabButton`). Vivaldi's element, its title and its look stay.

```ts
export class PlusButton {
  constructor(dependencies: { document: Document; selector: string;
    activate: (button: HTMLElement) => void; gestures: Pick<ElementGestures, 'click'> });
  public start(): void;
  public stop(): void;
  public passThrough(): boolean;
}
```

- Capture listeners on `document` for the five events of the press. For a primary-button event whose target
  is inside the selector: `preventDefault`, `stopPropagation`; on `click`, `activate(button)`. Middle and
  right click are left to Vivaldi. Keyboard activation reaches it as a `click`.
- That this keeps Vivaldi from opening a tab, and that Vivaldi has no `keydown` handler of its own on the
  button, are **unmeasured** (T1).
- `passThrough` presses the last activated button with `ElementGestures.click` while the listeners let the
  events pass, and returns false when it is gone.
- `aria-haspopup` and `aria-expanded` are set on the button when the menu opens and closes.
- Cmd/Ctrl+T never passes through these listeners.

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
- Whether Vivaldi focuses the name field by itself is **unmeasured**; VivArcDi does not move the focus.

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
starts from `#{$browser}[data-vivarcdi-single-column]`.

| Rule | Declarations |
|---|---|
| `#{$panels} #{$switch}` | `display: none !important` |
| `#{$panels-container}#{$icons}` | `width`, `min-width` and `flex-basis` 0 `!important` |
| `#{$panels-container}#{$expanded}` | the width of the panel, without the bar; see below |

- The bar stays in the DOM, and no rule targets `.panel`.
- `_vivaldi.scss` gains `$icons: '.icons'` and `$expanded: '.expanded'`, "style only" in
  `tests/styles/VivaldiNames.test.ts`.
- **The expanded width is unmeasured.** The container keeps 400 px while the panel is 359 px, so something
  still reserves the 41 px. T1 records which element holds the width (inline style or rule), where the
  panel sits inside the container, for the panel on the left and on the right, and after a resize by hand.
  The rule must not fix the panel's width, which the user can change. If no rule makes the container as
  wide as the panel and keeps resizing, the task stops for Tore.
- The same file styles the two menus with the theme variables and fallbacks (NFR-2), a visible focus ring,
  the check mark and the disabled rows. `settings-button.scss` changes its parent from `#{$panels}` to
  `[data-vivarcdi-bottom-menu]` and gains the text of the item.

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
| `activePanelButton` | from T1 | unmeasured |
| `bottomNewTabButton` | `.toolbar-tabbar-after .button-toolbar.newtab button` | unmeasured (T1) |
| `panelBar` | removed | |

`tests/live/selector-states.json` gains `activePanelButton` (not checked: only with a panel open) and, if
the boot lists have no `NewTab` below the strip, `bottomNewTabButton`.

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
| [085](../085-settings-button/spec.md) | AC-1, AC-2, AC-16 and the live AC-19 to AC-22 describe the panel bar button: retired with their tests and scenarios. The others keep their names |
| [076](../076-compact-breaking-wave/spec.md) | The left button is Library and `NewTab` opens a menu: `the compact new-tab button opens a tab` and `the compact archive button opens the archive panel` no longer hold |
| [077](../077-archive-icon/spec.md) | With the module on there is no Archive footer: `the archive footer is only an icon` and `the archive icon opens the archive panel` cannot pass on the lab. Its unit tests stay |
| [053](../053-single-scroll/spec.md) | `favorites and footer stay fixed while the column scrolls` reads either footer |
| [055](../055-tile-web-panel/spec.md) | "Removing a panel stays with Vivaldi: its own panel bar" is no longer reachable |
| [021](../021-auto-hide-tab-bar/spec.md) | See above |

`every live check has a scenario` ties each retired or renamed scenario to its `live:` row, so the spec
rows and the scenarios change in the same commit. T10 proposes the wording to Tore.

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
| AC-7 | auto: `the settings button is not drawn in the panel bar` | `tests/modules/settingspage/SettingsButton.test.ts` |
| AC-8 | auto: `the plus menu offers tab folder and space` | `tests/modules/singlecolumn/PlusMenu.test.ts` |
| AC-9 | auto: `a live folder row shows the live label` | `tests/modules/livefolders/LiveFolderRow.test.ts` |
| AC-10 | auto: `bottom menus close and work by keyboard` | `tests/modules/singlecolumn/BottomMenu.test.ts` |
| AC-11 | live: `library opens a panel with the panel bar hidden` | `tests/live/scenarios/library-opens-a-panel-with-the-panel-bar-hidden.live.ts` |
| AC-12 to AC-14 | manual | the Italian checklist of the last task |

AC-1 reads the compiled CSS, so it proves the rules, not the pixels: the live scenario also reads the
container's width with and without a panel. AC-9 goes from `LiveEntries.folder` to the drawn row, so it
covers both modules.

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

| Risk | Mitigation |
|---|---|
| A second press does not close a web panel | The live check; stop for Tore |
| No CSS rule gives the exact panel width | T1 first; stop for Tore |
| The click of `NewTab` cannot be taken from Vivaldi | T1; the rejected overlay, after an amendment |
| Vivaldi re-renders or overflows the buttons of a hidden bar, for example after a window resize | Items read the bar at each opening; a missing one is disabled with a warning. Unmeasured |
| The **Add web panel** popup of 055 is anchored to a hidden button | T1 opens it with the bar hidden; its live scenario must stay green |
| With the tab bar hidden or horizontal there is no Library button | Panel shortcuts of Vivaldi still work; Tore decides if that is enough |
| An auto-hidden tab bar slides away while the menu is open | The menu is a child of `#browser` and stays; checked in the manual step |
