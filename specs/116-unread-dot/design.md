# 116 Unread dot on Favorite tiles: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-23 (in chat): go-ahead to complete spec 116 without further questions |
| Amended | 2026-12-23: [the checklist on the lab](#amendment-of-2026-12-23-the-checklist-on-the-lab), approved with the spec amendment (Tore, in chat) |

Written after the spec is `Approved`. It says **how**; the spec says **what**. File and line references are
those of the base `21beb0c7` plus the spec commit.

## Approach

**A module of its own, `unread-dot`, in `src/modules/unreaddot/`, that decorates the tiles through the DOM
and never imports the Favorites module** (FR-1, NFR-3). The two modules meet in two places only: the marks
that the Favorites module already puts on its tiles and that live in `src/shared/tabs/TabBarMarks.ts`
(`TILES_ATTRIBUTE`, `TILE_ATTRIBUTE`, `TILE_SOURCE_ATTRIBUTE`, `PINNED_TILE_SOURCE`), and the tab data in
`vivExtData` read through `src/core/tabs/TabData.ts` (`ownOf(tab).favoriteId`). Both are already shared
code, so `tests/structure/ModuleBoundaries.test.ts` stays green.

Rejected:

- **Inside `favorites-grid` with an option.** It breaks FR-1 (own module, off by default, switch in
  Settings) and would put a `config.json` option into a module that is on for everyone.
- **Moving `LinkedTabs` and `TabChanges` to `src/shared`.** A refactor of an Implemented module (001, 034,
  035) for a feature that needs ten lines of the same rule. The rule is repeated once, in
  `UnreadTiles`, and the duplication is named here; a later spec may share it.
- **A real child element for the dot.** The tile's `> *` rule puts every child in grid cell `1 / 1`
  (`src/styles/favorites.scss` 147 to 196) and the rebuild would drop it with the tile. A pseudo-element
  `::after` drawn from one attribute on the tile needs no element and costs one attribute change (NFR-4).

How a tile finds its tab (FR-2, FR-6, FR-10). The module queries `chrome.tabs` itself, once per burst of tab
events, and builds two sets of unread tile ids from the tabs of the window:

| Grid | Tile id | Tab of the tile |
|---|---|---|
| Bookmark Favorites (no `data-vivarcdi-tile-source` on the grid) | Bookmark id | The tab whose `TabData.ownOf(tab).favoriteId` is that id, in the workspace of the active tab; with several, the active one, else the latest `lastAccessed` (the rule of `LinkedTabs.#preferred`) |
| Pinned tiles (grid root has `data-vivarcdi-tile-source="pinned"`) | Tab id | The tab with that id, if it is pinned, has no `favoriteId` and is in the workspace of the active tab |

The two id spaces are both numeric strings, so a set per grid is kept and a tile is looked up by the source
of its parent grid. A tab counts only when it is loaded (`!UnloadedTabs.isUnloaded(tab)`, FR-5, AC-7) and
its title passes the rule. Vivaldi's preference `vivaldi.tabs.counter_detection` gates the whole result
(FR-9): off gives two empty sets.

The marks are applied by `DotMarks`, which sets `data-vivarcdi-unread` on a tile with `toggleAttribute`, only
when the value differs. It is called from two places: after each read of the tabs, and **synchronously from
the callback of a `MutationObserver`** when tiles are drawn again. The callback runs in the microtask after
the mutation, before the next paint, so the rebuilt tile never shows a frame without the dot (FR-7, AC-8).
The last result of the read is kept in the module, so the observer needs no new read.

Workspaces (FR-10, Q-6): the workspace is that of the active tab, `TabData.of(activeTab)`, as in
`LinkedTabs.snapshot` and `PinnedFavorites.tilesOf`, not `context.activeWorkspace`, so that the dot and the
tile agree on what "this workspace" is.

Switching (Q-9, confirmed): `SettingsOverrides.apply` runs in `VivArcDi.boot` before the modules start
(`src/core/boot/VivArcDi.ts` 217), so a switch takes effect when the window starts again. The explanation text
says so.

Style: the stylesheet `styles/unread-dot.css` is listed in `config.json` and loaded by `StyleInjector`
whatever the module state (`VivArcDi.ts` 207); it holds one rule on `[data-vivarcdi-unread]`, which exists
only while the module marks a tile, so with the module off the style matches nothing (FR-1; see Risks).

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/modules/unreaddot/UnreadDot.ts` | The `Module`: `id = 'unread-dot'`, `privateWindows = 'never'`; `start` checks `tabs.available`, builds the parts, reads once; `stop` undoes all | Module |
| `src/modules/unreaddot/UnreadRule.ts` | `UnreadRule.matches(title)`: Vivaldi's pattern, zero is not unread | Static pure function |
| `src/modules/unreaddot/UnreadTiles.ts` | `UnreadTiles.of(tabs, detection)`: the two sets of unread tile ids | Static pure function |
| `src/modules/unreaddot/DotMarks.ts` | Reads the tiles of the document and sets or removes the mark | Collaborator |
| `src/modules/unreaddot/TileRedraws.ts` | `MutationObserver` on `#browser` that calls back when a grid or a tile is added | Collaborator |
| `src/modules/unreaddot/TabEvents.ts` | Subscribes to `onUpdated`, `onActivated`, `onRemoved`, `onCreated`; a missing event is warned once | Collaborator |
| `src/styles/unread-dot.scss` | One rule: the dot as `::after` of a marked tile | Style |
| `src/styles/_tokens.scss` | `$unread-dot-size`, `$unread-dot-inset-block`, `$unread-dot-inset-inline`, `$unread-mark` | Tokens |
| `src/modules/index.ts` | `.register(UnreadDot)` at the end of the chain | Registration |
| `src/config.json` | `"unread-dot": { "enabled": false }` after `favorites-grid`; `"styles/unread-dot.css"` in `styles` | Configuration |
| `src/settings/sections/FeatureTexts.ts` | The explanation (FR-13) | Text |
| `src/settings/FeatureGroups.ts` | `'unread-dot'` in the `sidebar` group | Group |

### Signatures

```ts
export const UNREAD_ATTRIBUTE = 'data-vivarcdi-unread';
export const COUNTER_DETECTION_PREF = 'vivaldi.tabs.counter_detection';

export class UnreadRule {
  public static matches(title: string | undefined): boolean;
}

export interface UnreadSets {
  favorites: ReadonlySet<string>;
  pinned: ReadonlySet<string>;
}

export class UnreadTiles {
  public static readonly none: UnreadSets;
  public static of(windowTabs: chrome.tabs.Tab[], detection: boolean): UnreadSets;
}

export class DotMarks {
  constructor(document: Document);
  public apply(unread: UnreadSets): void;
  public clear(): void;
}

export class TileRedraws {
  constructor(document: Document, root: Element, onDrawn: () => void);
  public start(): void;
  public stop(): void;
}

export class TabEvents {
  constructor(tabs: TabEventsApi, logger: Logger, onChange: () => void);
  public start(): void;
  public stop(): void;
}
```

`TabEventsApi` is `Pick<BrowserTabs, 'onUpdated' | 'onActivated' | 'onRemoved' | 'onCreated'>`.

### Rules

- **UnreadRule.** `/^\((\d+)\D*?\)\s+/` (Vivaldi's `^\((?<n>\d+)\D*?\)\s+`, without the title group); matches only when
  `Number(group 1) > 0`. Gmail and Fastmail exceptions are not copied (Q-10). `undefined` does not match.
- **UnreadTiles.of.** With `detection` false returns `none`. Otherwise: `active` is the tab with `active`;
  `workspace = TabData.of(active)`; for each loaded tab in that workspace whose title matches:
  with `ownOf(tab).favoriteId` defined it is a candidate of that bookmark (the preferred one wins: active,
  else greater `lastAccessed`); without it and `tab.pinned === true` it is a pinned tile `String(tab.id)`.
  A bookmark whose preferred tab is unloaded or does not match gives no dot: the preferred tab is chosen
  **before** the title test, so the dot follows the tab the tile opens.
- **DotMarks.apply.** `document.querySelectorAll('[data-vivarcdi-tile]')`; for each tile, `pinned =
  tile.parentElement?.getAttribute(TILE_SOURCE_ATTRIBUTE) === PINNED_TILE_SOURCE`; `want =
  (pinned ? sets.pinned : sets.favorites).has(tile.getAttribute(TILE_ATTRIBUTE))`; set only if `hasAttribute`
  differs. `clear` removes the mark from every tile (called by `stop`).
- **TileRedraws.** Observer on `root` (`document.querySelector(selectors.get('browser'))`, else `document.body`)
  with `{ childList: true, subtree: true }`. A record counts when its `target` has `data-vivarcdi-tiles`, or
  an added element has `data-vivarcdi-tiles` or `data-vivarcdi-tile`, or contains one. One call of `onDrawn`
  per batch of records. The callback never reads the tabs.
- **UnreadDot.start.** If `!tabs.available`: `logger.warn('the unread dots need chrome.tabs, which is not available')`
  and return (AC-14, FR-12). A `SerialTask` runs `#read`: `tabs.query({ currentWindow: true })`, the detection
  flag, `UnreadTiles.of`, store in `#unread`, `DotMarks.apply`. Errors: `logger.error('Could not read the tabs for the unread dots', error)`;
  the marks stay as they were. The detection flag is `prefs.available ? (await prefs.get(COUNTER_DETECTION_PREF)) !== false : true`,
  and `prefs.onChange(COUNTER_DETECTION_PREF, request)` when `prefs.canFollow`. The module adds no click,
  hover or focus listener (AC-13, FR-11).
- **stop.** Unsubscribes the tab events and the preference, stops the observer, cancels the task, `DotMarks.clear()`.

### Style

```scss
@use 'tokens' as *;

#{$root} #{$own-tile}#{$unread-mark}::after {
  content: '';
  position: absolute;
  inset-block-end: $unread-dot-inset-block;
  inset-inline-end: $unread-dot-inset-inline;
  width: $unread-dot-size;
  height: $unread-dot-size;
  border-radius: 50%;
  background-color: var(--colorHighlightBg, #{$accent-fallback});
  pointer-events: none;
}
```

`$unread-mark: '[data-vivarcdi-unread]'`. The accent is Vivaldi's `--colorHighlightBg` with
`$accent-fallback`, as `live-folders.scss` and `dialog.scss` do (Q-3). Starting values: size 8px, inset block
2px, inset inline 4px; the lab fixes them (AC-10). The pinned minus is 24px high and centred in a 44px tile
(`$minus-badge-size`, `_minus.scss`), so the free band under it is 10px; the numbers are kept inside it. The
tile is already `position: relative` (`favorites.scss` 150 to 156).

## Vivaldi interface

- No selector is added to `src/selectors/<version>.json`; `selectors.get('browser')` already exists.
- Marks read: `data-vivarcdi-tiles`, `data-vivarcdi-tile`, `data-vivarcdi-tile-source="pinned"`. Mark written:
  `data-vivarcdi-unread` on a tile, nothing else.
- Private APIs: none. `chrome.tabs` (`query`, four events), `vivaldi.prefs` through `BrowserPrefs`
  (`vivaldi.tabs.counter_detection`). Fallbacks: no `chrome.tabs` gives one warning and no start; no prefs
  gives detection on (Vivaldi's own default); a failed read keeps the marks and logs once per failure.

## Pressed Vivaldi elements

None.

## Configuration

`config.json`: `"unread-dot": { "enabled": false }`, no options (`OptionSchema.none`), and
`styles/unread-dot.css` in `styles`. Settings: text in `FeatureTexts.ts`:
`'Shows a dot on a favorite or pinned tile when its page has unread items in the title. Applies when the window starts again.'`;
group `sidebar`. Log lines: `[VivArcDi:unread-dot] the unread dots need chrome.tabs, which is not available`,
`... Could not read the tabs for the unread dots`, `... A tab event is missing: dots may lag behind the tabs`.

## Acceptance criteria to checks

Test files are in `tests/modules/unreaddot/` unless a path is given. `fakes.ts` of that folder holds
`TabEvents`-style `FakeTabs` (query plus the four events and `emit`), a `TilesDocument` of `DomNode`
(`querySelectorAll` for `[attr]` selectors, grids with `data-vivarcdi-tiles` and optional
`data-vivarcdi-tile-source`), a `FakeObserver` swapped for `MutationObserver` in `beforeEach` and restored in
`afterEach`, and `FakePrefs` of `tests/modules/toolbarwaves/fakes.ts`.

| AC | Check | File and fake |
|---|---|---|
| AC-1 | auto: `unread-dot is off in config.json` | `UnreadDot.test.ts`: reads `src/config.json`, asserts `modules['unread-dot'].enabled === false` |
| AC-2 | auto: `the module adds nothing while it is off` | `UnreadDot.test.ts`: `createDefaultRegistry().createEnabled(shipped modules)` has no `unread-dot`; an unstarted `UnreadDot` leaves zero observers, zero tab listeners and no `data-vivarcdi-unread` on a tile whose tab has a count |
| AC-3 | auto: `the unread rule reads a leading count in the title` | `UnreadRule.test.ts`: the seven titles of the criterion |
| AC-4 | auto: `a tile shows the dot while its tab title has a count` | `UnreadDot.test.ts`: a Favorite tile and a pinned tile; `emit` a title `(3) Home / X`, then `Home / X` |
| AC-5 | live: `a tile shows a dot while its page title has a count` | `tests/live/scenarios/a-tile-shows-a-dot-while-its-page-title-has-a-count.live.ts` |
| AC-6 | live: `a pinned tile shows the dot like a Favorite` | `a-pinned-tile-shows-the-dot-like-a-favorite.live.ts` |
| AC-7 | auto: `a tile with no loaded tab shows no dot` | `UnreadTiles.test.ts`: no tab, `discarded: true`, `status: 'unloaded'` |
| AC-8 | auto: `the dot survives a redraw of the tiles` | `UnreadDot.test.ts`: replace the tiles of the grid, fire the `FakeObserver` once, assert the mark with no `emit` and no `query` after the redraw |
| AC-9 | live: `the dot stays after the favorites are rebuilt` | `the-dot-stays-after-the-favorites-are-rebuilt.live.ts` |
| AC-10 | live: `the dot sits at the bottom right of the tile` | `the-dot-sits-at-the-bottom-right-of-the-tile.live.ts` |
| AC-11 | auto: `the dot follows the counter detection preference of Vivaldi` | `UnreadDot.test.ts`: `FakePrefs.edit(pref, false)` clears the dot, `true` brings it back |
| AC-12 | auto: `a tab of another workspace gives no dot` | `UnreadTiles.test.ts`: `vivExtData` with another `workspaceId` |
| AC-13 | auto: `a click on a tile does not clear the dot` | `UnreadDot.test.ts`: click on the tile, mark stays, no click listener on the document |
| AC-14 | auto: `the native fallback grid gets no dot` | `UnreadDot.test.ts`: `tabs.available` false: one warning, no observer, a native tab wrapper unmarked |
| AC-15 | auto: `a pinned row of the list gets no dot` | `UnreadDot.test.ts`: a pinned tab with a count and a row element without `data-vivarcdi-tile`; only tiles are marked |
| AC-16 | auto: `unread-dot is listed in the Settings features` | `tests/settings/FeatureCatalog.test.ts`: `FeatureCatalog` over the shipped `config.json` lists `unread-dot`, `enabled` false, text non-empty, `groupOf('unread-dot') === 'sidebar'` |
| AC-17 | auto: `no module imports another module` | Existing test in `tests/structure/ModuleBoundaries.test.ts`; not written anew |
| AC-18 | auto: `the module does not start in a private window` | `UnreadDot.test.ts`: `UnreadDot.privateWindows === 'never'` and `createEnabled({ 'unread-dot': { enabled: true } }, true)` gives no module |
| AC-19 | live: `a private window shows no dot` | `a-private-window-shows-no-dot.live.ts`, with `lab.privateWindow()` (amendment) |
| AC-20 | live: `the dot is a small round mark` | `the-dot-is-a-small-round-mark.live.ts` |
| AC-21 | live: `the dot takes the accent colour on a light and a dark theme` | `the-dot-takes-the-accent-colour-on-a-light-and-a-dark-theme.live.ts` |
| AC-22 | live: `the dot keeps clear of the minus under the pointer` | `the-dot-keeps-clear-of-the-minus-under-the-pointer.live.ts` |

Live scenarios need the module on. `tests/live/scenarios/unreadDot.ts` holds `withUnreadDot(driver, lab, body)`:
it keeps the stored `vivarcdi.settings` (`driver.storage`), writes the bare JSON text
`{ "waves": <kept or "still-water">, "modules": { ...kept, "unread-dot": true } }` (version 1 of
`SettingsChoices`, `src/settings/SettingsChoices.ts` 36 to 46) to `chrome.storage.local`, calls `lab.restart()`,
runs `body` on the new driver and restores the stored value in `finally`. It also holds
`startTitleSite()`, a local HTTP server in the pattern of `linkSite.ts`: `/page` serves a page whose script
polls `/title` every 100 ms and sets `document.title`, and `setTitle(text)` changes the answer. The
scenarios use `createTile` of `tile.ts`, open the tab with a click on the tile, set `(3) Lab`, then `Lab`.
AC-6 pins a tab created active with the same URL (the minus scenario's pattern). AC-9 stores the tile
element, adds a second bookmark to the Favorites folder, waits until the stored element is gone and
asserts the new tile carries the mark. AC-10 reads the pseudo-element from `getComputedStyle(tile, '::after')`
(`right`, `bottom`, `width`, `height`, since a pseudo-element has no rect), derives its box in the tile, and
checks it lies in the bottom right quarter and apart from the `span` or `img` icon and, on the pinned tile,
from `[data-vivarcdi-tile-minus]`.

## Amendment of 2026-12-23: the checklist on the lab

**A private window for the scenarios.** `LabControl` (`scripts/live/LabRestart.ts`) gains
`privateWindow(): Promise<PrivateWindow>`, with `PrivateWindow { driver: Driver; close(): Promise<void> }`.
`LiveRun.#control` passes it through to `LabRestart.privateWindow()`, which:

1. lists the targets of the running Vivaldi (`listTargets`, `scripts/live/cdp/WindowTarget.ts`) and keeps
   the socket URLs of the `window.html` targets it already knows;
2. asks the current window for `chrome.windows.create({ incognito: true, focused: true })`,
   which answers null: Vivaldi hides a private window from the normal one;
3. waits, with the poll of `WindowTarget.find`, for a `window.html` target whose socket URL is new, connects
   to it with `parts.attach`'s connection type, waits for the interface (`waitForInterface`) and starts the
   payload with `PayloadInjector`, as `#startPayload` does for the normal window;
4. returns a `Driver` on that connection with the same selectors, `pageTabs(endpoint)` and the report note;
5. `close()` asks the private window to remove itself and closes the connection; the run's `Cleanup` also
   closes it, once, if the scenario did not. A window that never showed a target closes with Vivaldi.

A failure names its stage (`private window: open`, `target`, `interface`, `inject`), as a restart does. Whether
Vivaldi lists the `window.html` of a private window as its own target is inferred, not measured: the first
lab run shows it, and the run's failure names the targets seen when it does not.

**AC-19.** In `withUnreadDot`, the scenario starts the title site, pins its page in the normal window
(`pinPage`), sets `(3) Lab` and waits for the dot on that pinned tile (the module is on). It then opens the
private window, waits for `[data-vivarcdi-active]` on `#browser` there (the payload runs; `ActivationMarker`
is `allowed` in private windows), creates a tab of the same page in it with `chrome.tabs.create` from the
private driver, waits until that tab's title is `(3) Lab`, waits one more second, and fails if any element
of the private window carries `data-vivarcdi-unread`. It closes the private window in `finally`.

**AC-20.** On the Favorite tile with the dot, `getComputedStyle(tile, '::after')`: `width` and `height` are
`8px`, and `border-radius` is `50%` or at least half the width.

**AC-21.** The scenario reads `vivaldi.themes.system` (the list of Vivaldi's own themes) and, among those with no
background image, picks the one with the lightest `colorBg` and the one with the darkest, by relative
luminance; it fails when they are not one light (0.5 or more) and one dark. For each, it sets
`vivaldi.theme.schedule.enabled` to `off`, without which Vivaldi ignores the choice, then
`vivaldi.themes.current`, waits until `--colorBg` on `#browser` changes, and reads on the Favorite tile with
the dot: the computed `background-color` of `::after`, which must equal the colour of `--colorHighlightBg`
resolved on the tile, and the colour behind the dot, from the computed backgrounds of the tile and its
ancestors composited until opaque. The contrast of the two must be at least 3:1, with the luminance formula of
`the-connect-button-stays-readable-on-a-dark-theme.live.ts`, and goes in the report as a note. The theme and
the schedule of the start are set back in `finally`. The backdrop ignores background images and
`backdrop-filter`.

**AC-22.** On the pinned tile with the dot, `driver.hover(tile)`, wait until `[data-vivarcdi-tile-minus]`
has a box larger than zero, then the layout reading of AC-10 must show no overlap between the dot and the
minus. `layoutOf`, `overlaps` and `describe` move from the AC-10 scenario to `unreadDot.ts`; the
reading now includes the minus, a `button`, next to the `img` and the `span` of the icon.

| Risk | Mitigation |
|---|---|
| A private window may not be its own `window.html` target | The capability fails at `target` and lists the targets; the design is then revised before any retry |
| A light or dark theme may fail 3:1 with Vivaldi's own accent | That is a finding for Tore, not a reason to lower the threshold; the report gives the two colours |
| Changing the theme may leave the lab profile on another theme | `finally` sets the theme of the start back; the next scenario restarts anyway |

## Risks

| Risk | Mitigation |
|---|---|
| FR-1 says the style is not applied while off, but `StyleInjector` loads every listed stylesheet | The one rule needs `[data-vivarcdi-unread]`, which only the module sets; a test of `tests/styles/UnreadDot.test.ts` (`the unread dot style applies only to a marked tile`) asserts every selector of the compiled CSS contains it |
| The observer on `#browser` sees every Vivaldi mutation (specs 100 to 102) | The callback only tests the target and the added elements for two attributes and never reads layout; it sets an attribute only when it differs; the live runs of AC-9 and `no-sidebar-transition-runs-when-tabs-change` show no regression |
| The dot and the pinned minus may touch on a tile lower than 44px (`tileHeight` option) | The free band is 10px at 44px; AC-10 measures it at the default; below it the dot may touch the minus on hover only, and T6 reports the limit to Tore instead of hiding the dot |
| Vivaldi may keep a stale title on a discarded tab (Q-8, inferred) | No dot for an unloaded tab, whatever its title |
| The lab restart per live scenario costs time and leaves the module on until the next restart | `withUnreadDot` restores the stored switch; the module marks only tiles whose title has a count |
| `onUpdated` fires often | `SerialTask` merges a burst into at most two reads, as `PinnedFavorites` does |
| The tab rule repeats `LinkedTabs` | Named in Approach; the two sit in different modules by NFR-3 |
