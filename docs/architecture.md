# Architecture

VivArcDi has two halves that never import each other: the **payload** (`src/`, compiled to `dist/`),
which runs inside Vivaldi, and the **installer** (`installer/`), which puts the built payload there.

## Build

The payload is TypeScript and SCSS. `npm run build` (`scripts/build.mjs`) writes `dist/`, which is
git-ignored:

| Step | Tool | Result |
|---|---|---|
| Scripts | esbuild, one output file per `.ts`, no bundling | `dist/loader.js`, `dist/core/**/*.js`, `dist/shared/**/*.js`, `dist/modules/**/*.js` |
| Page scripts | esbuild, one IIFE bundle per `src/page/*.ts`, helpers in `src/page/lib/` | `dist/page/*.js` |
| Styles | Sass, partials (`_*.scss`) skipped | `dist/styles/*.css` |
| Static files | copied as they are: `.json` and `.html` | `dist/config.json`, `dist/selectors/*.json`, `dist/settings/settings.html` |

The scripts are not bundled because the loader resolves its files by URL at runtime
(`import.meta.url`, `ResourceLoader`, `StyleInjector`), so `dist/` keeps the layout of `src/`.
Page scripts are the exception: they run inside web pages, injected with `webview.executeScript`,
where payload URLs cannot be imported. `peek-links.ts` becomes `dist/page/peek-links.js`, which
defines the global `VivArcDiPeekLinks` with the file's exports.
Every page script exports `install` and `uninstall`, built on `src/page/lib/PageInstall.ts`. The
interface runs them through `ScriptRunner`, which reads `chrome.runtime.lastError`, logs a closed tab at
debug level and warns once per purpose (spec 038).
A shortcut that must also work inside web pages and does not depend on the tab is set up with
`ForwardedKeys` (`core/browser/`: loads the bundle, keeps it in the tab pages, receives its messages)
and, on the page side, `forwardKeys` (`page/lib/`: cancels the press and sends the message). The
archive shortcuts and the settings page shortcut use them.
The installer never runs Node. CI commits `dist/` and `installer/` on top of the `dist` branch, see the
README.

## Payload

Vivaldi draws its interface with web technologies. Its entry point is `window.html`, inside the
Vivaldi installation. The installer adds a single line to it, between two markers:

```html
<!-- vivarcdi:start -->
<script type="module" src="vivarcdi/loader.js"></script>
<!-- vivarcdi:end -->
```

and copies `dist/` next to it as `vivarcdi/`, adding a generated `build.json` with the VivArcDi and
Vivaldi versions.

`loader.js` is the composition root: it builds the module registry (`src/modules/index.ts`) and
boots `VivArcDi` (`src/core/boot/VivArcDi.ts`) with it, which:

1. loads `config.json` and `build.json`;
2. picks the selector catalog for the running Vivaldi version;
3. waits for Vivaldi's interface to exist;
4. injects the stylesheets listed in the configuration;
5. checks the options of every module against its schema (see below);
6. creates and starts every module whose `enabled` is `true`;
7. logs a self-check summary on `VivArcDi:boot` and, when two or more modules failed and
   `activation-marker` started, shows one notice (spec 039).

A module that fails to start is logged and skipped; the others keep running, and Vivaldi itself is
never blocked. The summary is `info`, `warn` or `error`; it lists the failed module ids and the
counts of modules that are off in the configuration, for this window or because of their options.
Selectors the catalog does not define and a catalog that stands in for a newer Vivaldi get their own
lines.

### Modules

A module is a class that extends `Module` (`src/core/boot/Module.ts`), declares a static `id`, and
implements `start(context)` and `stop()`. The context gives it the document, the selector catalog,
a logger tagged with its id, its options from `config.json`, the build versions, `tabs`, a
promise-based wrapper of `chrome.tabs` (`src/core/browser/BrowserTabs.ts`; check `tabs.available` first),
`runtime` for `chrome.runtime` messages and new windows (`src/core/browser/BrowserRuntime.ts`), and
`payload`, which loads files that ship with VivArcDi, `storage`, whose `save(key, value)` resolves
`saved`, `failed` or `memory` and whose `mode` tells whether anything is kept, and `notices`, one shared
toast per window (`show`, and `once(key, ...)` for a notice that appears once per session).
`storage` also has `read(key, format)` for JSON values: they carry a version, a value from a newer
VivArcDi is read-only for the window session, and an unreadable value is copied to a recovery key
before it is overwritten (spec 037).
`tabs.ownWindowId()` resolves the id of the window that runs the payload, or `null` when it cannot be
read. `TabDataWriter` writes `vivExtData` only to tabs of that window, so two windows never write the
same tab (spec 042).
The context also gives `extensions`, a wrapper of `chrome.management` and `vivaldi.extensionActionUtils`
(`src/core/browser/BrowserExtensions.ts`), `pageTools` for the QR code and the original of a translated
tab (`BrowserPageTools.ts`), `siteSettings` for the permissions of a site through `vivaldi.sitePermissions`
and `vivaldi.contentBlocking`, its site data and the removal of an origin's cookies and storages through
`chrome.browsingData` (`BrowserSiteSettings.ts`), and `syncAreaStorage`, a second versioned
storage over `chrome.storage.sync` (spec 096).

A module with options declares them as a static `options` schema (`src/core/boot/options/`): for
each option its kind, its default and the values it accepts. The boot checks the module's section of
`config.json` before `start`, so `context.options` is typed, complete and valid. A value of the wrong
type, out of range or not among its choices is replaced by the default, never by the nearest limit,
and leaves one warning; an unknown option is dropped with a warning; a missing required option keeps
the module off ([spec 036](../specs/036-module-options/spec.md)).

Modules mark Vivaldi's elements with `data-vivarcdi-*` attributes and stylesheets style those marks.
Vivaldi re-renders its interface often and rewrites the `class` attribute when it does, but leaves
unknown data attributes alone. Modules that follow the interface observe it with a
`MutationObserver` and redraw through `FrameTask`, at most once per animation frame.

Vivaldi can also replace its containers, for example when the layout of the sidebar changes. An
observer attached to such a container stays on the detached node and never fires again. Elements that
VivArcDi keeps in the interface are therefore watched from a node that outlives the layout (the
document or `#browser`), and their place is looked up again on every check: see `KeptElement` and
`TabBarAnchor`, and the [incident of 2026-11-11](incidents/2026-11-11-sidebar-sections-lost.md).
`TabBarAnchor` keeps two hosts in the column of a vertical tab bar: the Favorites go to the top host,
`[data-vivarcdi-anchor="top"]`, which stays fixed at the top of the sidebar, and the other sections to
the list host right above the tab list, which scrolls with it
([spec 105](../specs/105-fixed-sidebar-ends/spec.md)).

Modules are registered in `src/modules/index.ts` and enabled in `config.json` under their id.

| Module | Folder | Role | Spec |
|---|---|---|---|
| `activation-marker` | `ActivationMarker.ts` | Marks `#browser` with `data-vivarcdi-active`, so stylesheets apply only when VivArcDi runs | [000](../specs/000-foundations/spec.md) |
| `favorites-grid` | `favorites/` | Favorites grid of the workspace, tile drag, unloading | [001](../specs/001-favorites-grid/spec.md), [020](../specs/020-drag-tab-to-favorites/spec.md) |
| `unread-dot` | `unreaddot/` | Dot on a Favorite or pinned tile whose tab title carries an unread count; off by default | [116](../specs/116-unread-dot/spec.md) |
| `drag-split` | `dragsplit/` | A dragged link or tile dropped on an edge of the page opens beside it: `DropAreaOverlay` covers the page during the drag, `SplitDrop` tiles the tabs; follows the drags that `folders/` and `favorites/` announce (`RowDragEvents`) | [022](../specs/022-split-from-drag/spec.md) |
| `peek` | `peek/` | Opens links in a floating panel and turns it into a tab | [002](../specs/002-peek/spec.md), [015](../specs/015-peek-new-tab-links/spec.md) |
| `pinned-tabs` | `pinned/` | Pinned tabs: reset button, unloading on close, tab bar marks | [003](../specs/003-pinned-tabs-and-folders/spec.md) |
| `reopen-pinned` | `reopen/` | Reopens a pinned tab on its own page and dates its last opening | [007](../specs/007-reopen-pinned-tabs/spec.md) |
| `bookmark-folders` | `folders/` | Bookmark folders of the workspace in the tab bar, editable; nested folders from the folder menu and a symbol for each folder, kept as a label (`LinkLabels`) and drawn on the front of the folder icon; the icon picker (`IconPicker`, built from `PickerHeader` and `SymbolGrid`) is shared with the link picker | [009](../specs/009-bookmark-folders-in-tab-bar/spec.md), [010](../specs/010-folders-per-workspace/spec.md), [012](../specs/012-editable-folders/spec.md), [094](../specs/094-nested-folders/spec.md) |
| `live-folders` | `livefolders/` | Folders filled from GitHub | [026](../specs/026-live-folders/spec.md) |
| `column-scroll` | `columnscroll/` | The column of the vertical tab bar scrolls as one list (`ColumnMark`, `StripOverflow`); `FixedEnds` marks Vivaldi's toolbars above and below the list and writes the heights of both ends, so the top and the bottom of the sidebar stay fixed and only the list between them scrolls | [053](../specs/053-single-scroll/spec.md), [105](../specs/105-fixed-sidebar-ends/spec.md) |
| `folder-preview` | `folderpreview/` | Preview of a folder's links on hover | [008](../specs/008-folder-hover-preview/spec.md) |
| `today-archive` | `today/` | Today tabs, archiving after a delay, the archive panel | [004](../specs/004-today-tabs-and-keyboard/spec.md) |
| `copy-url` | `copyurl/` | Copies the address of the active tab | [014](../specs/014-arc-shortcuts/spec.md) |
| `address-actions` | `addressactions/` | Copy link, site controls and one button per pinned extension at the right of the address field in the tab bar, with Translate first while Vivaldi offers it (lit as Show original on a translated tab, option `translate`); the tab-bar field hides Vivaldi's own bookmark button and marked native Translate item while their popups still work; while the address is open the group shows Translate and Copy link beside the site information icon; Vivaldi's own page buttons of that field are hidden and their actions live in the site controls panel (`panel/`), a `PopupWindow` of 081 with the site and its connection state, the page actions, the extension grid (pinned first, turned off folded; run, pin, turn off, options), the site settings and a footer over the still water of `styles/_water.scss`, whose Cookies and site data opens Vivaldi's dialog or, on Linux, VivArcDi's own `SiteDataDialog` over the panel; with the `addressEdit` option on, the address field itself becomes the edit panel over the pill, with Vivaldi's own suggestions: `AddressFieldPanel` places it from the bottom edge and lets it grow upward when the pill is in the lower half of the window, `AddressEditSearchIcon` starts its row, and `styles/address-actions.scss` draws the surface and the same water at its bottom | [078](../specs/078-url-pill-actions/spec.md), [081](../specs/081-popup-window/spec.md), [082](../specs/082-address-edit-popup/spec.md), [093](../specs/093-site-controls-focus/spec.md), [096](../specs/096-site-controls-panel/spec.md), [119](../specs/119-address-bar-icons/spec.md) |
| `space-header` | `spaceheader/` | Header of the space: icon, name, collapse | [011](../specs/011-space-header/spec.md) |
| `incognito` | `incognito/` | Arc-like private windows | [013](../specs/013-incognito-mode/spec.md) |
| `little-arc` | `littlearc/` | Small window for quick links and the command bar | [005](../specs/005-little-arc/spec.md), [023](../specs/023-command-panel/spec.md) |
| `sidebar-look` | `sidebarlook/` | Arc look and palettes of the sidebar; `VivaldiInk` keeps the secondary text readable on a Vivaldi theme and `SkinChoice` stores the skin, which the settings page reads and the sidebar follows | [028](../specs/028-arc-sidebar-look/spec.md), [029](../specs/029-arc-light-theme/spec.md), [120](../specs/120-vivaldi-skin/spec.md) |
| `space-theme` | `spacetheme/` | The color of each workspace: `ThemeEditor` and `ThemePanel` choose it, `SpacePalette` computes the colors and the ink, `ColorFade` fades between two workspaces; it paints through `src/shared/look/SidebarColors.ts`, the one writer of the window's colors, which `sidebar-look` uses for its palette | [019](../specs/019-space-theme-color/spec.md) |
| `workspace-sync` | `workspacesync/` | Syncs workspaces and their pinned tabs between computers; `LabelSync` carries the names of saved rows and `IconSync` the icons of folders (`icon:uuid:<uuid>`, `{ v: 1, symbol }`), both placing a bookmark in its workspace through `LabelPlaces`; `ColorSync` carries the color of a workspace | [030](../specs/030-workspace-sync/spec.md) |
| `toolbar-waves` | `toolbarwaves/` | Four toolbar layouts (Still water, Ripple, Swell, Breaking wave) written to Vivaldi's toolbar lists; publishes the service for the settings page | [074](../specs/074-toolbar-waves/spec.md) |
| `settings-page` | `settingspage/` | Opens the VivArcDi Settings page in a tab with a shortcut (default `Mod+Alt+,`), from the boot notice, from its button at the end of the panel bar and from the VivArcDi Settings item of Library; the button, drawn in a normal window wherever the bar shows, and the item show the icon of the current wave, and each caret opens a list of the four waves, read from the service of `toolbar-waves` through `globalThis[Symbol.for('vivarcdi.waves')]`; hosts the window side of the page's bridges; keeps the page script `settings-keys` in the tab pages, which forwards the shortcut with the token of the window (not forwarded without `Mod` or `Alt`) | [075](../specs/075-settings-page/spec.md), [085](../specs/085-settings-button/spec.md), [097](../specs/097-single-column-sidebar/spec.md), [124](../specs/124-settings-gallery/spec.md) |
| `single-column` | `singlecolumn/` | One column at the side of the window: marks `#browser` with `data-vivarcdi-single-column`, and `styles/single-column.css` hides Vivaldi's panel bar and gives back its room while the tab bar holds the Library button; in place of the Archive icon it puts the Library button and its menu (Archive, the Vivaldi and web panels, VivArcDi Settings, through `LibraryEntries` and `PanelBar`), and it takes over Vivaldi's visible `NewTab` for the "+" menu (New tab, New folder, New space) and makes the button reachable with Tab | [097](../specs/097-single-column-sidebar/spec.md) |
| `workspace-label` | `workspacelabel/` | Marks `body` with `data-vivarcdi-workspace-name="hidden"` while `vivaldi.workspaces.button.show_name` is `false`; `styles/workspace-label.css` hides the name of the workspace button under that mark | [075](../specs/075-settings-page/spec.md) |

`address-actions` reads the selectors `addressFieldBox`, `siteInfoButton`, `extensionButtons`,
`addressFieldItems`, `nativePageButtons`, `captureButton` and `pageLoadTicker`, which only the live checks use; the
copy logic of `copy-url` moved to `src/shared/clipboard/UrlCopier.ts`, which both modules use. The pinned
extensions of the site controls panel are VivArcDi's own list of ids in `chrome.storage.sync`, which
Vivaldi does not promise to carry to another computer.

`toolbar-waves` publishes its service on `globalThis[Symbol.for('vivarcdi.waves')]`, with the waves, the
current wave, `choose` and `onChange`; the settings page of [075](../specs/075-settings-page/spec.md)
reads it and builds no logic of its own. It marks the body with `data-vivarcdi-wave`, which stylesheets
use.

Two stylesheets complete the wave work without a module of their own. `styles/compact-breaking-wave.css`
([076](../specs/076-compact-breaking-wave/spec.md)) shows the Breaking wave as one row of the archive,
workspace and new tab icons, and switches off with any other wave. The archive button of `today-archive`
is a square icon button at every width of the tab bar, styled in `styles/today.css`
([077](../specs/077-archive-icon/spec.md)).

### Settings page

The page of [075](../specs/075-settings-page/spec.md) and [124](../specs/124-settings-gallery/spec.md) is a document of VivArcDi's own, not a module of
`window.html`. `src/settings/` is built into `dist/settings/` and opens as a normal tab at
`chrome-extension://<id>/vivarcdi/settings.html`; the `.html` shell is a static file that the build
copies next to the scripts. A page script of the folder (`main.ts`) draws `SettingsApp`, which asks
`SettingsRegistry` for its sections and renders each in its own `try`, so one broken section never takes
the page down. A section names its tab, and one that names none goes to Features. `SettingsTabs` draws the
four tabs and opens the one that holds the section in the address (`PageAddress`), and `SettingsSearch`
hides what does not match, in every tab at once. Sections and widgets are plain classes
over services passed in, so tests drive them with fakes. The page imports `src/core/` and
`src/shared/` only, like a module.

Every on/off choice is a `SwitchRow` (`role="switch"`), rows of a group sit in one `SettingsCard`, and
a Features row carries a `FeatureIcon` whose shape follows the group of its module (`FeatureGroups`).
`WindowDrawing` draws the small window of the cards of the Look tab.
DOM marks are `data-vivarcdi-*` attributes, never classes. The widgets know no command: they take an
`onChange` or `onChoose` callback. What a user action does is a Command (GoF) in `src/settings/commands/`
(`ToggleModuleCommand`, `WriteWindowPrefCommand`, `ChooseWaveCommand`, `ApplyThemeCommand`,
`CopyTextCommand`); a `CommandRunner`, the invoker, runs it, calls `undo` when it fails, puts the widget
back and shows the outcome message in one place. There is no command registry: nothing looks commands
up by name. The App icon section only shows the application icons and the command that applies one
(`AppIcons.ts`); applying is the installer's job, spec [079](../specs/079-app-icon/spec.md).

The page keeps its choices in `chrome.storage.local` under one versioned key, `vivarcdi.settings`
(`{ waves, modules }`, read and written through `StoredFormat`, spec 037). The window reads it at boot
(`SettingsOverrides` replaces each `enabled` of `config.json`, so a module switch applies at the next
start) and follows `chrome.storage.onChanged` for the wave layout. No choice is written in a private
window.

The page has no `window.opener`, so it talks to `window.html` over `chrome.runtime` only: messages and
one port, never `postMessage`. The window side is `settings-page`: a bridge for the waves service of
`toolbar-waves` and a bridge for **window preferences**, which accepts a key only if it is on an
allow-list (today `vivaldi.workspaces.button.show_name` and nothing else) and refuses writes in a
private window.

A third bridge, `WindowColorsBridge`, answers one read-only call with the colors the window wears (space,
ink, gradient, highlight) and sends them again when they change. It answers only the pages of its own
window, and watches only while one of them is open. In the page, `PageLook` waits at most 300 ms for them
with the body hidden, then takes a neutral set; `PageColors` turns them into the `--page-*` properties,
which are the only colors of `settings-page.scss`, and keeps the contrast of text and marks.

`workspace-label` exists because Vivaldi 8.3 ignores `show_name` for a workspace button inside a tab
bar toolbar while the tab bar is on the left or right. The preference stays Vivaldi's, so Vivaldi's
settings and the page agree; the module only reads it and marks `body`, and the stylesheet hides the
label under the mark, whatever the tab bar position.

### Module boundaries

The payload has three layers, and imports only go down: modules, then shared, then core
([spec 034](../specs/034-module-boundaries/spec.md), [spec 035](../specs/035-core-layout/spec.md)).
Modules never import each other. `src/modules/index.ts`, the registry, is the one file that sees
every module, and only `src/loader.ts` imports it.

| Folder | Holds | May import |
|---|---|---|
| `src/core/` | The boot, the services that `ModuleContext` injects, and generic helpers that name no feature | `src/core/` |
| `src/shared/` | Feature building blocks that two or more modules use, grouped by topic: `clipboard/`, `dragdrop/`, `links/`, `look/`, `messages/`, `newtab/`, `panels/`, `spaces/`, `tabs/` | `src/core/`, `src/shared/` |
| `src/modules/<name>/` | One module | `src/core/`, `src/shared/`, its own folder |

A file moves to `src/shared/` when a second module needs it, and back into its module when only one
module still uses it. A core file is used by the boot or another core file, or by two or more
modules; a core file that names a feature belongs in `src/shared/`. The local ESLint rule `local/module-boundaries` (`tools/eslint/`) fails the
lint on an import that crosses these lines, and `tests/structure/ModuleBoundaries.test.ts` checks
the real tree. Tests are not bound by the rule: an integration test may drive two modules together.

`src/core/` keeps no file at its top level:

| Folder | Responsibility |
|---|---|
| `boot/` | Starting the payload, the module system, and loading styles and resources |
| `browser/` | Promise wrappers of the Vivaldi and Chrome APIs, scripts injected into web views; `bookmarks/` reads and writes bookmarks |
| `tabs/` | The data Vivaldi keeps on a tab, the tab strip's slots, and the key of a tab's address |
| `workspaces/` | Which workspace is active, its name, and its tabs |
| `dom/` | Finding and keeping elements in Vivaldi's window, menus, toasts and keys |
| `support/` | The logger, the shared `Timers`, and running work once per frame or one at a time |

A large module splits its folder by responsibility. `folders/` keeps the module
(`BookmarkFolders.ts`) and the composition root of a section (`FolderSection.ts`) at its top level:

| Folder | Responsibility |
|---|---|
| `tree/` | Which folder each workspace shows, its bookmark tree, and the folders left open |
| `links/` | The link between a bookmark row and the tab that shows it |
| `favoritelinks/` | Adding tabs to a workspace's favorites and taking them back |
| `dragdrop/` | Where a drop lands and what a drop of a tab, a row or a panel bookmark does |
| `editing/` | Menus of the rows, renaming, deleting a folder, and wiring of the editing parts |
| `view/` | Turning the tree into rows and drawing them |

### Selectors

Vivaldi's interface changes between versions. Modules never hard-code its CSS selectors: they ask the
`SelectorCatalog` by name (`selectors.get('tabBar')`). Each supported Vivaldi version has a file in
`src/selectors/`, listed in `src/selectors/index.json`.

The catalog picks the newest file that is not newer than the running Vivaldi. When every file is
newer, VivArcDi stays inactive instead of guessing. Supporting a new Vivaldi version usually means
adding one selector file.

Stylesheets cannot read the catalog, so the Vivaldi names they use live in one partial,
`src/styles/_vivaldi.scss`, forwarded by `_tokens.scss`. `tests/styles/VivaldiNames.test.ts` holds
the mapping from each variable to its catalog selector and fails when a catalog drops or changes a
mirrored name, or when a stylesheet writes a Vivaldi name as a literal
([spec 070](../specs/070-vivaldi-coupling-guards/spec.md)).

### Shape probes

Some modules rely on Vivaldi internals that no selector describes, such as the React fiber behind the
workspace and folder editors. They register a probe on `context.shape` (`ShapeGuards` in
`src/core/boot/`), and after the modules start the boot runs every probe once. A failed probe adds one
`Vivaldi UI shape: <expects>` warning to the boot report and counts in its summary; a missing hook
found later, at first use, warns once the same way. The React probe lives in
`src/shared/spaces/ReactProbe.ts`.

## Live verification

`npm run live` ([spec 046](../specs/046-live-verification/spec.md)) checks the payload on a real
Vivaldi without touching the user's one. It is development tooling in `scripts/live/`, never shipped.

| Piece | Role |
|---|---|
| `lab.py` | Copies the installed Vivaldi into `~/.cache/vivarcdi/lab/<channel>-<version>/` once, removes any VivArcDi patch from the copy with the installer's own classes and, on macOS, verifies its code signature; only then its `deploy` command copies the built `dist/` into the copy's `vivarcdi/` folder with the installer's `PayloadDeployer`: the copy differs from what Vivaldi shipped by that folder alone, and the next run removes it before verifying again |
| `PayloadInjector`, `RestoredInterface` | Wait until the lab `window.html` shows `#browser`, then import the payload deployed at Vivaldi's extension origin (`vivarcdi/loader.js`) through CDP, with no reload, on the first launch and after a restart (spec 114); the settings page loads from the same deployed folder |
| `ProfileDirectory` | A temporary profile seeded from `tests/live/profile/Preferences.json`; refuses any existing profile |
| `VivaldiProcess` | Starts the copy with `--remote-debugging-port=0` on `127.0.0.1`, writes its standard output and standard error to `build/live/vivaldi.log`, tells `onExit` listeners when the browser exits on its own, on macOS adds `-SUEnableAutomaticChecks NO` so the lab copy never updates itself (from `LiveOptions.launchFlags`), and stops that process and, on Windows, its tree, on macOS and Debian every process left on the lab profile (spec 115) |
| `ProfileProcesses` | Lists the processes whose command line names the lab profile from the system's process table (PowerShell on Windows, `ps` elsewhere), for the stop, the wait before a relaunch and the failure messages (spec 115) |
| `CdpConnection`, `WindowTarget`, `Driver` | The Chrome DevTools Protocol over Node's WebSocket, attached to `window.html`, behind a small API for scenarios; `die` rejects every waiting command at once when the browser exits or the socket closes unasked |
| `CrashReports` | Before the lab profile is deleted, copies the browser's Crashpad dumps and, on macOS, its `.ips` diagnostic reports from the run's time window into `build/live/crashes/`; never symbolises them |
| `ExtensionPinner` | Before the first check, pins the extensions loaded with `--extension`, and no other, to the toolbar of the lab profile with `vivaldi.extensionActionUtils.setOnToolbar`; where Vivaldi has no such call, or the pin fails, logs it and lets the checks run |
| `BootCheck`, `SelectorCheck` | The active line and the module list; every selector of the matching catalog, in the state it needs (`tests/live/selector-states.json`) |
| `ScenarioCheck` | One `tests/live/scenarios/*.live.ts` file, named after the `live:` criterion it proves; one that throws `NotCheckedHere`, such as a drag with the pointer of the system outside Linux, is `not checked` |
| `RootCheck`, `GatedCheck`, `RootGate` | The check `extension popup opens` runs first; when it fails because the popup selector matched nothing or the popup did not attach, each scenario of `EXTENSION_POPUP_DEPENDENTS` is reported `skipped` and not run |
| `Report` | `build/live/report.json`, `report.md` (outcomes `pass`, `fail`, `not checked`, `skipped`, counted apart) and a screenshot per failed check; names `vivaldi.log` and, after a crash, the files in `crashes/` |

Scenarios end in `.live.ts`, so `npm test` and `make check` never need a Vivaldi.

### Snapshot watch

The `snapshot-watch` workflow ([spec 047](../specs/047-snapshot-watch/spec.md)) runs the live
verification every night against the newest `vivaldi-snapshot` and `vivaldi-stable` of the Vivaldi apt
index, on an Ubuntu runner under `xvfb`, in `scripts/watch/`:

| Piece | Role |
|---|---|
| `AptIndex`, `DebianVersion` | Reads the apt index and picks the newest package of a channel by Debian version order |
| `PackageFetcher` | Downloads the `.deb`, checks its SHA256 and unpacks it with `dpkg-deb -x`; Vivaldi is never installed |
| `WatchRun` | Runs `npm run live -- --vivaldi <root> --vivaldi-version <v> --no-sandbox` and classifies the result as pass, fail or infrastructure |
| `LiveHarness` | Empties `build/live/` and runs `npm run live` in its own process group; at the time limit, or on `SIGINT` or `SIGTERM`, stops the whole group with `SIGTERM`, then `SIGKILL` after 10 s |
| `IssueTracker` | One issue per broken channel and version, labelled `snapshot-watch` and `channel:<channel>`; comments on repeats, closes on a later pass |

One time limit of 30 minutes (`TIME_LIMIT_MINUTES` in `WatchRun`), shorter than the job timeout of
40, covers the apt index, the download and the live checks. A check that reaches it is stopped and
reported as an infrastructure failure naming the limit and the stage, whatever report was already
written; the files the harness saved in `build/live/` are kept. A process that leaves the group is not
stopped.

The artifact `live-<channel>-<version>` of each run holds the report, the screenshots and, on a
failure, the DOM of `window.html`.

### Live lab on demand

The `live-lab` workflow ([spec 106](../specs/106-live-lab-on-demand/spec.md)) runs the same lab for any
branch, tag or commit: by `gh workflow run live-lab.yml` with inputs, or on each push to a pull request
of this repository with the label `lab`. A `setup` job plans the runs, the lab jobs run in parallel
through the reusable `live-lab-job.yml` (the tooling at the root, the commit under test in `subject/`),
a `gate` job skips the `main` runs of a pull request whose `ref` runs are all green, and a `summary`
job writes the table, which the `comment` job keeps as one pull request comment. The code is in
`scripts/lab/`:

| Piece | Role |
|---|---|
| `LabInputs` | Checks the dispatch inputs and splits `only` at semicolons; one line per wrong input |
| `TouchedSpecs`, `ScenarioImports` | The specs a pull request touches: changed spec folders, changed scenarios, scenarios that import a changed helper |
| `LabPlanner` | Resolves the commits and the one Vivaldi build of the run, and plans the jobs of each side |
| `LabJob` | Downloads the planned build once and runs `npm run live` with the flags of the watch once per repeat, within 24 minutes of a 30-minute job; saves each run apart |
| `LabGate` | Whether the `main` runs of a pull request are needed |
| `LabTable` | Passes per side and per check, and the class of each row: broken, fixed, intermittent, failing, new, removed, pass or not finished |
| `PullRequestComment` | One comment per pull request, found by its mark and updated in place |
| `GitSources`, `LabCommands`, `cli.ts` | `git` and the apt index; the commands of `npm run lab` |

The workflow has no permission at its top; the lab jobs read the contents only, and only the comment
job may write to the pull request. It never writes to an issue.

## Installer

Plain Python 3.9+, standard library only. The main pieces:

| Class | Role |
|---|---|
| `PlatformFactory` | Chooses `MacOSPlatform` or `DebianPlatform` |
| `Platform` | Finds Vivaldi installations, knows the data folder and the update hook |
| `UpdateHook` | `LaunchAgentHook` on macOS, `AptHook` on Debian |
| `WindowHtmlPatcher` | Adds and removes the loader block in `window.html` |
| `PayloadDeployer` | Copies `dist/` and writes `build.json` with a fingerprint of the payload; fails with `InstallerError` when `dist/` was not built |
| `BackupStore` | Keeps the original `window.html` of each Vivaldi version |
| `InstallationPatcher` | Combines the three above for one installation |
| `SelfStager` | Copies `dist/` and the installer to the data folder for the update hook |
| `Command` | `install`, `reapply`, `uninstall`, `status` |

`reapply` compares each installation with what it should be: patched `window.html`, and a
`build.json` matching the current payload fingerprint and Vivaldi version. Only installations that
differ are touched, so running it often is cheap.

## Conventions

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the full guidelines. In short:

- English everywhere, readability first.
- No `//` comments (enforced by ESLint). Exposed functions and classes get JSDoc (TypeScript) or a
  docstring (Python) describing inputs, outputs and behavior.
- Workflow YAML may carry a `#` comment only for a structural constraint a step `name:` cannot carry;
  [CONTRIBUTING](../CONTRIBUTING.md) holds the rule.
- TypeScript is strict and has no `any`.
- Object-oriented design; dependencies are passed in, so every class can be tested with fakes.
- Commit messages are a single subject line of 50 to 80 characters.
