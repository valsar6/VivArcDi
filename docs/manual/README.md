# VivArcDi manual

VivArcDi makes [Vivaldi](https://vivaldi.com) behave like the late [Arc](https://arc.net) browser. It
does not only restyle Vivaldi: it reproduces how Arc works, with a grid of Favorites, pinned tabs that
remember their page, folders in the tab bar, Peek for links, a daily archive of old tabs and Little
Arc for quick lookups.

This manual is for people who use VivArcDi. It describes what each feature does and how to use it.
The [settings page](settings.md) has every option of `config.json`, and the
[specifications](../../specs/README.md) have the exact behavior.

## Before and after

![The same window with the same three tabs: first stock Vivaldi, with its tabs on top and its panel bar, then Vivaldi with VivArcDi, where a folder opens in the sidebar, a click on a Favorite shows its page and a link opens in Peek](images/vivarcdi/before-after.webp)

Stock Vivaldi, then the same window with VivArcDi. Recorded on Vivaldi 8.3 stable with demo pages, the tab bar
on the left, the address field in it, the `sky` palette and a Vivaldi theme of the same color.

![The tab bar at rest, then the pointer resting on a Favorite, a folder and a pinned tab](images/vivarcdi/tab-bar-tour.gif)

## Chapters

1. [Getting started](getting-started.md): install, check, update and remove VivArcDi.
2. [The tab bar](tab-bar.md): Favorites, the space header, folders, pinned tabs and the Arc look.
3. [Peek](peek.md): open a link over the page without leaving it.
4. [Today tabs, archive and keyboard](today-and-keyboard.md): the daily cleanup, copy URL and Arc's shortcuts.
5. [Little Arc](little-arc.md): a small window for a quick lookup.
6. [Incognito](incognito.md): the private window.
7. [Sync between computers](sync.md): the pinned tabs of each workspace on every computer.
8. [Live folders](live-folders.md): folders that fill themselves with your GitHub pull requests.
9. [The settings page](settings.md): the looks to choose from, the features, the import from Arc and a diagnostic.
10. [What comes next](roadmap.md): the Arc features that are designed but not built yet.
11. [Images and GIFs](assets.md): the graphic assets of this manual and the recordings still to make.

## Arc features in VivArcDi

![Feature map: available, in progress and proposed](images/diagrams/feature-map.svg)

| Arc feature | VivArcDi | Status | Spec |
|---|---|---|---|
| Favorites grid shared by every space | [Favorites](tab-bar.md#favorites) | Available | [001](../../specs/001-favorites-grid/spec.md), [003](../../specs/003-pinned-tabs-and-folders/spec.md) |
| Pinned tabs that reset to their page | [Pinned tabs](tab-bar.md#pinned-tabs) | Available | [003](../../specs/003-pinned-tabs-and-folders/spec.md) |
| Peek | [Peek](peek.md) | Available | [002](../../specs/002-peek/spec.md), [015](../../specs/015-peek-new-tab-links/spec.md) |
| "Switch to Tab" instead of a duplicate | [Reopen pinned tabs](tab-bar.md#no-duplicate-tabs) | Available | [007](../../specs/007-reopen-pinned-tabs/spec.md) |
| Folders in the sidebar, one set per space | [Folders](tab-bar.md#folders) | Available | [009](../../specs/009-bookmark-folders-in-tab-bar/spec.md), [010](../../specs/010-folders-per-workspace/spec.md), [012](../../specs/012-editable-folders/spec.md), [018](../../specs/018-copy-bookmarks-to-workspace/spec.md) |
| Folder preview on hover | [Folder panel](tab-bar.md#folder-panel) | Available | [008](../../specs/008-folder-hover-preview/spec.md) |
| Space name and icon in the sidebar | [Space header](tab-bar.md#space-header) | Available | [011](../../specs/011-space-header/spec.md) |
| Today tabs archived after 12 hours | [Today archive](today-and-keyboard.md#today-archive) | Available | [004](../../specs/004-today-tabs-and-keyboard/spec.md) |
| Copy URL (Cmd+Shift+C) | [Copy URL](today-and-keyboard.md#copy-url) | Available | [004](../../specs/004-today-tabs-and-keyboard/spec.md) |
| Arc keyboard shortcuts | [Shortcuts](today-and-keyboard.md#arc-keyboard-shortcuts) | Available | [014](../../specs/014-arc-shortcuts/spec.md) |
| Little Arc | [Little Arc](little-arc.md) | Available | [005](../../specs/005-little-arc/spec.md) |
| Incognito window | [Incognito](incognito.md) | Available | [013](../../specs/013-incognito-mode/spec.md) |
| Spaces and pinned tabs on every computer | [Sync](sync.md) | Available | [030](../../specs/030-workspace-sync/spec.md) |
| One-click install, automatic re-apply | [Getting started](getting-started.md) | Available | [016](../../specs/016-plug-and-play-installer/spec.md), [017](../../specs/017-package-managers/spec.md) |
| Arc's sidebar look | [Arc look](tab-bar.md#the-arc-look) | Available | [028](../../specs/028-arc-sidebar-look/spec.md) |
| Arc Light theme for all of Vivaldi | [Arc look](tab-bar.md#the-arc-look) | Available | [029](../../specs/029-arc-light-theme/spec.md) |
| Theme color per space | [Theme color](tab-bar.md#theme-color) | Available | [019](../../specs/019-space-theme-color/spec.md) |
| Sidebar in the colors of the Vivaldi theme | [Arc look](tab-bar.md#the-arc-look) | Available | [120](../../specs/120-vivaldi-skin/spec.md) |
| Drag a tab into the Favorites | [Favorites](tab-bar.md#favorites) | Available | [020](../../specs/020-drag-tab-to-favorites/spec.md) |
| Sidebar that hides and shows at the edge | [What is missing](../not-yet.md#auto-hide-tab-bar) | Planned | [021](../../specs/021-auto-hide-tab-bar/spec.md) |
| Split view by dragging a link or a tile | [Split view by drag](tab-bar.md#split-view-by-drag) | Available | [022](../../specs/022-split-from-drag/spec.md) |
| Command Bar with tab actions | [What is missing](../not-yet.md#command-panel) | Proposed | [023](../../specs/023-command-panel/spec.md) |
| Boosts and Zap | [What is missing](../not-yet.md#boosts-and-zap) | Planned | [024](../../specs/024-site-boosts-and-zap/spec.md) |
| Annotated screenshots | [What is missing](../not-yet.md#annotated-screenshots) | Planned | [025](../../specs/025-annotated-screenshots/spec.md) |
| Live folders | [Live folders](live-folders.md) | Available | [026](../../specs/026-live-folders/spec.md) |
| Rename and re-icon pinned tabs | [Names and icons](tab-bar.md#names-and-icons) | Available | [027](../../specs/027-rename-pinned-tabs/spec.md) |

Status meanings: **Available** ships in a release. **Planned** is approved and not started.
**Proposed** is a draft spec still open for discussion.

## How it works

VivArcDi is not a Vivaldi extension. Vivaldi draws its own interface with web technologies, and
VivArcDi adds its stylesheets and scripts to that interface. The installer puts them in place and
applies them again after every Vivaldi update.

![How VivArcDi gets into Vivaldi](images/diagrams/how-it-works.svg)

Everything VivArcDi saves, such as your folders and pinned pages, is an ordinary Vivaldi bookmark or
lives in Vivaldi's own storage. If you remove VivArcDi, your bookmarks stay and your pinned tabs
become ordinary pinned tabs.

The developer view of the same picture is in [architecture.md](../architecture.md).

## About the images

The pictures marked **Mockup** are drawn to explain a feature. They are not screenshots of Vivaldi.
Real recordings of VivArcDi will replace them: see [Images and GIFs](assets.md).
