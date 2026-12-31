# 019 Space theme color: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-27 (in chat: "approvati"), with the proposals under Doubts |

It says **how**; the spec says **what**. File references are those of `005226d2` (0.114.6) unless a line says
that it comes from Draft PR #698 (0.114.7, branch `fix/themes-on-vivaldi-8-3`, 029 FR-6 to FR-8). **The code
of this feature starts after #698 is in `main`**: it makes the frame, the address bar and the status bar show
`--vivarcdi-gradient`, and makes the fixed ends of the sidebar (105) paint it (`fixed-fill` in
`src/styles/column-scroll.scss`).

## Approach

```text
panel / sync ─▶ SpaceColorStore ─▶ SpaceTheme ─▶ SpacePalette ─▶ SidebarColors ─▶ LookMarks ─▶ #browser
 (local, per   (shared, per        (module,      (pure math:     (shared, one    (writes the
  workspace)    window storage)     shown          colors, ink,    owner of the    variables)
                                    workspace)     contrast)       variables)
                      ▲
        ColorSync (workspace-sync) carries the store to and from the sync store of 030
```

**1. Who owns the color variables.** Today `LookMarks` (`src/modules/sidebarlook/LookMarks.ts`) writes
`--vivarcdi-space`, `--vivarcdi-pill`, `--vivarcdi-ink`, `--vivarcdi-gradient` and the marks
`data-vivarcdi-look`, `data-vivarcdi-palette` and `data-vivarcdi-gradient` as inline style of `#browser`, and its
`MutationObserver` repaints its own palette whenever `#intact` fails (`LookMarks.ts:54-68`). A second writer of
the same variables would be undone by it at once, and two observers would fight. The choice:

- **`SidebarColors`, a shared service with one writer.** `LookMarks`, `Palettes` and the `Palette` type move to
  `src/shared/look/` (`shared` may import `core` and `shared` only). `SidebarColors.of(document, browser)` is a
  registry per document, like `SpaceMenuItems.of(document)` (`src/shared/spaces/SpaceMenuItems.ts:17`). It holds
  two inputs and paints one result: `setBase(palette | null)` from `sidebar-look` (the palette of the theme in
  use or of the `palette` option) and `setOverride(palette | null)` from `space-theme`. It paints
  `override ?? base`, and **nothing while there is no base**, which is how "off when `sidebar-look` is off"
  (NFR-2) holds at run time. `sidebar-look` keeps choosing the base and follows the theme as before; `space-theme`
  never writes a variable itself. Turning `space-theme` off sets the override to null, so the user's look comes back
  (FR-5). Little Arc keeps reading the inline variables (`DestinationPalette.read`,
  `src/modules/littlearc/DestinationPalette.ts:15`), so a Little Arc window takes the color of the shown space with
  no change to 005; it takes the three flat colors `space`, `pill` and `ink`, not the gradient, as today.

Rejected:

- **A stylesheet with `!important` mapping `--vivarcdi-space-color` to `--vivarcdi-space`** (the older idea of the
  spec). Variables would not collide, but `data-vivarcdi-gradient`, which `LookMarks` removes when a palette has no
  gradient, would still need a second owner, `DestinationPalette.read` would have to read computed style, and
  `sidebar-look.scss` would carry two ways to color the same things.
- **`space-theme` writing the inline style beside `LookMarks`.** The observer above repaints the palette over it.
- **`space-theme` importing `sidebar-look`.** Forbidden: `src/modules/*` never import each other.

**2. One color needs a gradient.** `--vivarcdi-space` alone colors only the tab bar (spec, Q about the frame).
`SpacePalette` therefore always returns a `gradient`: for one handle `{ angle, stops: [c, c] }`, a valid
`linear-gradient` of one color, which also sets `data-vivarcdi-gradient` and so turns the tab bar and the panels
transparent over `#browser`'s background (`src/styles/sidebar-look.scss:21-31`). The flat `space` is the middle
color (`stops[(n - 1) >> 1]`). **With Automatically hide UI** the wrapper sets `--vivarcdi-gradient: none` on
purpose (`sidebar-look.scss:33-37`, #698): the revealed bars are flat and show `space`. That stays; the same rule
also sets `--vivarcdi-grain: none` (below), so the user sees a flat bar in the middle color of the space.

**3. Storage.** A local store, carried to the sync store by `workspace-sync`, as labels and icons are
(`LabelSync`, `IconSync`). Rejected: `space-theme` using `WorkspaceSettings` itself. It lives in
`src/modules/workspacesync/` and builds on `SyncStore` and the `folder` option of another module, so the color
would need `workspace-sync` on and a second writer to the store. With a local store the color works with sync off
(NFR-2: "the stored colors stay").

- `SpaceColorStore` (`src/shared/look/`): `SpaceColorStore.of(storage, logger)`, one instance for each
  `VersionedStorage` (as `LinkLabels.of`, `src/core/browser/LinkLabels.ts:131`). Key `vivarcdi.spaceColors`
  (`StoredFormat`): `Record<string, SpaceColor>`, keyed by Vivaldi's workspace id, or `none` for the area outside
  any workspace. Keying by id keeps the color through a rename (FR-3). A value that does not parse is skipped.
- `onChange(listener)` reports `{ workspace, fromSync }`; `set(workspace, color, { fromSync })`,
  `clear(workspace, { fromSync })`.
  A change with `fromSync: true` is applied but never written back.
- `ColorSync` (`src/modules/workspacesync/`, beside `LabelSync`, started and applied in `WorkspaceSync`
  next to `labelSync.start()` and `labelSync.apply()`, `WorkspaceSync.ts:73-77`): a local change is written with
  `WorkspaceSettings.set(area, 'themeColor', value)`, where `area` is `WorkspaceNames.nameOf(id)` (null for no
  workspace), and a value of the store is read with `WorkspaceSettings.all(area)` and set locally with
  `fromSync: true`; a `null` there clears the local color, and a missing key changes nothing. A workspace whose id is not yet listed waits for the next pass, as `LabelSync` does. The value
  is `{ "v": 1, ... }` or `null` for a removed color; a value of another version is ignored and never overwritten.
  It is under 300 bytes. It shares one JSON text with the names and icons of 030, so the size limit of the
  description of a bookmark matters: 2,038 characters were still there after a restart (T1, below).
- **AC-13.** The change from sync arrives in `SpaceColorStore.onChange` with `fromSync: true`; `space-theme`
  applies it when it is the shown workspace. The sync store is read after each pass, which a change of
  bookmarks triggers (`WorkspaceSync.#subscribe`).
- Private windows: `SpaceTheme.privateWindows` stays `'never'` (the default of `Module`): it stores data.

**4. The shown workspace.** `context.activeWorkspace` (`ActiveWorkspace`, `src/core/workspaces/ActiveWorkspace.ts`):
`current` and `onChange(listener)`. The listener runs in the call that reports the change and applies at once, so
the color is there within the 300 ms of FR-4. `space-theme` also listens to `SpaceColorStore.onChange`.

## Components

`src/modules/spacetheme/` unless a path is given.

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/shared/look/{LookMarks,Palettes}.ts` | Moved from `sidebarlook/`; `Palette` gains `grain?: string`; `LookMarks` writes only what differs | Moved |
| `src/shared/look/SidebarColors.ts` | The two inputs and the one writer, above | Registry |
| `src/shared/look/SpaceColorStore.ts` | Local colors by workspace, with events | Repository |
| `src/shared/panels/BesideTabBar.ts` | The placement of `PreviewPanelView.#place`, so 008 and this panel share it | Extracted |
| `SpaceTheme.ts` | The module: store, shown workspace, theme, menu entry, panel; `id = 'space-theme'` | `Module` |
| `src/shared/look/SpaceColor.ts` | The stored value and its parser; the store and the sync of 030 read it too | Data |
| `ColorMath.ts` | HSL and hex, mixing, `Palettes.contrast` reused | Pure functions |
| `SpacePalette.ts` | `SpaceColor` and a scheme to a `Palette` (colors, ink, pill, contrast, grain image) | Pure function |
| `ColorField.ts` | Position in the area to hue and saturation, and back | Pure function |
| `SpacePresets.ts` | The three pages of swatches and their handle positions | Data |
| `ThemeScheme.ts` | Whether the theme in use is light or dark, and a change of it | Observer |
| `ThemeEditor.ts` | The state while the panel is open: handles, mode, sliders, once-per-frame writes, store on release | Controller |
| `ThemePanel.ts` | The panel's DOM, its modes, sliders and closing; no color logic | View |
| `ColorArea.ts`, `PresetPages.ts`, `PanelDom.ts` | The area with its handles, pointer and arrow keys; the swatches; the elements they share | View |
| `Grain.ts` | The noise picture | Pure function |
| `ColorFade.ts` | The 200 ms fade between two spaces | Collaborator |
| `src/modules/workspacesync/ColorSync.ts` | Carries the store through the settings of 030 | Collaborator |
| `src/styles/space-theme.scss` | The panel, the swatches, the sliders; tokens of 008 | Style |

### Signatures

```ts
export type Scheme = 'auto' | 'light' | 'dark';

export interface Handle {
  readonly x: number; // 0..1 across the area
  readonly y: number; // 0..1 down the area
}

export interface SpaceColor {
  readonly v: 1;
  readonly scheme: Scheme;
  readonly handles: readonly Handle[]; // 1 to 3
  readonly intensity: number; // 0..100
  readonly grain: number; // 0..100
  readonly preset?: string; // a palette of 028, 029 or 051 kept as it is until a handle moves
}

export class SpacePalette {
  public static from(color: SpaceColor, dark: boolean): Palette;
}

export class SpaceColorStore {
  public static of(storage: VersionedStorage, logger: Logger): SpaceColorStore;
  public get(workspace: string | null): SpaceColor | undefined;
  public set(workspace: string | null, color: SpaceColor, options?: { fromSync?: boolean }): Promise<SaveOutcome>;
  public clear(workspace: string | null, options?: { fromSync?: boolean }): Promise<SaveOutcome>;
  public onChange(listener: (event: { workspace: string | null; fromSync: boolean }) => void): () => void;
}

export class SidebarColors {
  public static of(document: Document, browser: HTMLElement): SidebarColors;
  public setBase(palette: Palette | null): void;
  public setOverride(palette: Palette | null): void;
}
```

### Rules

**SpacePalette** (items 2 and 6 of the brief; the formulas are proposals, see Doubts).

- Area: `x` is the hue (0 to 360), `y` the saturation from 100% at the top to 0% at the bottom. The scheme sets the
  lightness band (light 82%, dark 24%). `intensity` mixes the neutral surface of the scheme (`#f2f2f2`, `#1c1c1c`)
  with the picked color, from 0% (neutral) to 100%.
- 1 to 3 handles give 1 to 3 stops, from the first handle to the last; `angle` is 180.
- Scheme `auto` is `dark` when `ThemeScheme` says the theme in use is dark, else `light` (AC-15).
- **Ink and contrast (FR-6, AC-7).** Ink is `#212121` or `#f2f2f2`, the one with the higher
  `Palettes.contrast` against the worst color of the gradient: the stops and nine points between each two, since the
  middle of a gradient can be darker than both its ends. If that is below 4.5, the stops are moved 4 points of lightness away
  from the ink until it is not; it ends, because the ink against white or black is above 4.5. The pill is `#ffffff`
  (light) or the ink at 14% over `space` (dark), and its contrast with the ink is checked the same way.
  `Palettes.contrast` (`src/modules/sidebarlook/Palettes.ts:111`) exists and is reused: there is no new helper.
- **Preset.** A palette of 028, 029 or 051 is used as it is, gradient included, and ignores scheme and intensity
  but not the contrast rule. The handles are put at the closest positions of its stops (1 or 3). Moving a handle or
  the intensity, or choosing a mode, "+" or "−", drops `preset` and computes from the handles, so that every control
  shows its effect at once (FR-2); the grain keeps it.
- **Grain.** `grain` is 0 to 100. The picture is a still `feTurbulence` SVG, 128 px, as a `data:` URL with its alpha
  taken from the noise, spread around its middle value (T8: with a plain alpha the grain was a flat veil) and
  scaled by the value, and `none` at 0. It is written as `--vivarcdi-grain` (a new variable, owned by `SidebarColors`
  with the others), **a layer of the background, not an element**: `#browser`'s rule in `sidebar-look.scss` and the
  `fixed-fill` mixin of `column-scroll.scss` become `background-image: var(--vivarcdi-grain, none),
  var(--vivarcdi-gradient, none)` with `background-size: 128px 128px, auto`. A background is under every text and
  icon and takes no pointer events (FR-7), and the fixed ends of 105 show the same grain as the window, with no
  band. The wrapper of Automatically hide UI also sets `--vivarcdi-grain: none`.

**SpaceTheme.** `start`:

1. Needs `sidebar-look` on (`context.modules['sidebar-look'].enabled`), `tabs.available` and `storage`; else it logs
   once and stays off (AC-8: with `enabled: false` it is not started and nothing is written).
2. Takes `SidebarColors.of(document, browser)`, `SpaceColorStore.of(storage, logger)`, `ThemeScheme`, and starts the
   shown-workspace listener.
3. `#show(workspace)`: the stored color gives `SpacePalette.from(color, scheme.dark)` as the override; no color
   gives `setOverride(null)`, so `sidebar-look`'s palette shows (AC-9). Calls are merged by a `FrameTask`.
4. Adds the entry through `SpaceMenuItems.of(document).add(() => [{ label: 'Edit Theme Color…', run }])`
   (`SpaceHeader.#openMenu`, `SpaceHeader.ts:98-103`, asks for the items at each right click; the header row also
   shows for the area outside any workspace, FR-1).
5. `stop` removes the listener, the entry, the fade and the panel and sets the override to null; the store stays.

**Ink on the window frame.** On 8.3 the text and icons of the window frame, the address bar and the status bar take
their color from Vivaldi's `--colorImage*Fg` variables, which know nothing of the space, so they stayed black on a dark
space color (seen in T8). With `data-vivarcdi-palette='space'`, `space-theme.scss` sets the top, right, bottom and left
ones to `--vivarcdi-ink` on the tab bar and the panels, and on the header, the address bar and the footer only when
Vivaldi paints them transparent (`.unified-ui-transparent`). `--colorImageCenterFg` is left alone: the Start Page
uses it on its own background.

**ThemeEditor and ThemePanel.**

- The panel is a `div[role=dialog][data-vivarcdi-theme-panel]` in `#browser`, placed by `BesideTabBar` on the side
  of the page. It reuses the surface of 008 (`$preview-radius`, `$preview-shadow`, `$preview-layer`,
  `src/styles/_tokens.scss:100-109`, `folder-preview.scss`); `space-theme.scss` adds the area, the swatches, and the
  two sliders.
- The area takes `pointerdown`, then `pointermove` and `pointerup` with `setPointerCapture`; the handle follows the
  pointer. Arrow keys move the focused handle by 1% (10% with Shift) and the sliders by 5. `keydown` stops at the
  panel, as in `PreviewPanelView.#key`, so Vivaldi's shortcuts do not see it. Escape and a `mousedown` outside
  close the panel and keep the color; both are capture listeners on the document, as in `ContextMenu.ts:76`. On the
  start page Vivaldi can give the keyboard to the page's search field just before Escape arrives, so a listener on
  the panel alone misses it (lab, 8.3.4191.69: 6 runs of 10).
- A move calls `ThemeEditor.change(...)`, which updates the state and `FrameTask.request()`; the frame writes
  `setOverride` once (NFR-1, AC-12). `pointerup`, a key release, a swatch, a mode button, "+", "−" and "Reset color"
  call `store.set` or `store.clear` once (AC-6, AC-10, AC-11). "+" is disabled at 3 handles, "−" at 1, and
  "Reset color" with no color. A new handle is placed at the middle of the area, away from the others.
- With no stored color the panel opens on the color of the palette in use, mapped to the closest hue and saturation.

**ColorFade.** A gradient cannot be transitioned in CSS, and a transition or animation of variables on `#browser`
would restyle the whole window each frame and break 101 FR-2 (transitions only for hover and focus). So:
when the shown workspace changes, the new palette is written at once, and a `div[data-vivarcdi-fade]` is added to
`#browser` first, `position: absolute; inset: 0; z-index: -1; pointer-events: none`, painted with the **old**
background (its gradient and grain, or its flat color), and `element.animate([{ opacity: 1 }, { opacity: 0 }],
{ duration: 200 })` runs on the compositor; the element is removed when it ends. The window is not restyled during
the fade. With `matchMedia('(prefers-reduced-motion: reduce)').matches` no element is made (AC-14). A new switch
during a fade removes the old element first. Dragging a handle never fades. Rejected: `@property` and a transition
on `#browser` (101, 102); `document.startViewTransition` (it freezes input while it runs); a canvas.
`#browser` is **not** a stacking context (T1): a `z-index: -1` child is hidden behind its background. So
`sidebar-look.scss` adds `isolation: isolate` to `#browser[data-vivarcdi-look]`, and the child then shows above the
background and under the content. The fixed ends (105) paint a background of their own, so they jumped to the new
color while the window faded (seen in T8): a second layer with the old background goes inside each fixed end, and all
of them fade together. A flat palette, on either side of the switch, has no gradient to hide and changes at once.

**ThemeScheme.** `#browser` has `theme-light` or `theme-dark` (spec, probe of 2026-11-09, Vivaldi 8.2; measured on
8.3 in T1: they follow a change of theme and the system appearance). A new selector `themeDark` (`.theme-dark`)
goes in `src/selectors/8.1.json`, `8.3.json` and `8.4.json`; `ThemeScheme` is
`browser.matches(selectors.get('themeDark'))`, followed by a `MutationObserver` of `class` on `#browser` that calls
a `FrameTask` and reports only a real change. Rejected: `vivaldi.themes.user` (it needs the luminance of `colorBg`
of each theme, and the system themes are not in the list).

**Performance (101, 102).** No `:has()` is added; the panel and the fade are children of `#browser` outside the
tab bar; no CSS transition is added, and the fade is a Web Animation of opacity only; the variables are written
with `style.setProperty` only when the value differs (`LookMarks` today clears and sets all of them at each paint,
`LookMarks.ts:70-91`; the moved class compares first). `tests/styles/StyleRecalcs.test.ts` and
`tests/styles/WholeWindowInvalidations.test.ts` must still pass with the new stylesheet.

## Vivaldi interface

- `#browser` classes `theme-light` and `theme-dark` (new selector `themeDark`); `.auto-hide-wrapper` (`autoHideWrapper`
  exists). A child of `#browser` for the panel and one for the fade.
- No Vivaldi element is pressed. Vivaldi's own menu of the space is not used: the entry is in VivArcDi's menu.

## Configuration

`"space-theme": { "enabled": true }` in `src/config.json`, no other option. Register `SpaceTheme` in
`src/modules/index.ts` (after `SidebarLook`), add it to the `sidebar` group in `src/settings/FeatureGroups.ts` and a
line in `src/settings/sections/FeatureTexts.ts`, and add `styles/space-theme.css` to `styles`.

## Error handling

A store that cannot be read or written leaves the color in memory and logs one warning; the color then does not
survive a restart. A stored value that does not parse is skipped and counted, as `LinkLabels` does. A failed
fade or an `animate` that does not exist changes the colors at once. The panel never throws into Vivaldi: a failure
in it closes it and logs.

## Acceptance criteria to checks

Tests in `tests/modules/spacetheme/` unless a path is given; `fakes.ts` there builds the shared fake document of
`tests/core/dom.ts` with a `#browser` that records its properties, as `tests/modules/sidebarlook/SidebarLook.test.ts`.

| AC | Test |
|---|---|
| AC-1 | `tests/live/scenarios/edit-theme-color-opens-its-panel-beside-the-tab-bar.live.ts` |
| AC-2 | `tests/live/scenarios/the-sidebar-follows-the-handle-of-the-color-area.live.ts`; manual |
| AC-3 | `SpacePresets.test.ts`: `a preset moves the handle and sets the colors` |
| AC-4 | `tests/live/scenarios/each-workspace-shows-its-own-color.live.ts` |
| AC-5 | Manual, on Tore's Mac |
| AC-6 | `tests/shared/look/SpaceColorStore.test.ts`: `stores one color per workspace` |
| AC-7 | `SpacePalette.test.ts`: `picks a readable text color` |
| AC-8 | `SpaceTheme.test.ts`: `disabled module changes nothing` |
| AC-9 | `SpaceTheme.test.ts`: `a workspace without a color shows the chosen palette` |
| AC-10 | `ThemeEditor.test.ts`: `reset removes the color of the workspace` |
| AC-11 | `ThemeEditor.test.ts`: `a space has from one to three colors` |
| AC-12 | `ThemeEditor.test.ts`: `writes once per frame and stores on release` |
| AC-13 | `SpaceTheme.test.ts`: `applies a color that arrives from another computer` |
| AC-14 | `ColorFade.test.ts`: `changes color with no fade when motion is reduced` |
| AC-15 | `SpaceTheme.test.ts`: `automatic mode follows the theme in use` |

Other tests that this design needs, not named by an AC: `tests/shared/look/SidebarColors.test.ts` (base and
override, nothing without a base, the override survives a change of base), `LookMarks.test.ts` moved with the
class, `tests/modules/workspacesync/ColorSync.test.ts` (carry both ways, no write-back of a sync change, a value of
another version kept), `SpaceTheme.test.ts` on the menu entry for a workspace and for none, `ThemeScheme.test.ts`,
and the style tests of the two changed `background-image` rules. `tests/modules/sidebarlook/*` change only their
import paths.

## Measured by T1

Vivaldi 8.3.4191.64 on macOS, a new profile **without** VivArcDi, 2026-12-27, window of 1440 by 2286 at scale 1.

| Item | Fact |
|---|---|
| (a) Stacking | `#browser` is `position: relative`, `z-index: auto`, `isolation: auto`. A `z-index: -1` child is hidden without `isolation: isolate` and shows between background and content with it |
| (b) Fixed ends against the fade | Without a layer of their own the ends jump to the new color; with one, window, frame and ends stay uniform (T8, photographs at opacity 0.75, 0.56, 0.38 and 0.20) |
| (c) Theme classes | They change with `vivaldi.themes.current` (schedule `off`) and with the system appearance (schedule `system`) |
| (d) Description | 2,038 characters, written with `chrome.bookmarks.update` on an ordinary bookmark, are the same length after a restart. 60,000 were accepted and read back, with no restart |
| (e) Grain | No seam seen at 128 px at scale 1; the tile uses `stitchTiles='stitch'`. At 4K (T8) no seam; a repaint at every frame takes a median of 33 ms with grain and 17 ms without, only while the color changes |

## Risks

| Risk | Mitigation |
|---|---|
| `isolation: isolate` on `#browser` changes what lies over what between its children and the elements outside it | T8: the menus, the workspace popup and the panel show correctly over it |
| The grain layer is drawn at 128 px with a seam, or costs paint time on a 4K window | No seam at scale 1 (T1) nor at 4K (T8); the tile is static, so at rest it costs nothing |
| A second window of the same profile does not see a change at once | As labels: it reads the store at its next start |
| Two writers appear again later | `SidebarColors` is the only code that touches the variables; a test greps the module for `--vivarcdi-space` |
| The 200 ms of fade shows a band at the fixed ends of 105 | It showed (T8), so the ends fade too; Tore confirms the look in T11 |

## Doubts

The spec does not give these; each has a recommendation, taken in this design:

1. **What the area and the sliders compute** (hue across, saturation down, lightness by scheme, intensity as the
   mix with a neutral surface). Recommend: as above, and look at it with Tore after T6 (AC-2 manual).
2. **Gradient direction**: 180 degrees. Recommend: keep, no setting.
3. **A palette preset and the scheme or intensity**: the preset ignores them. Recommend: keep.
4. **"+" and "−"** at the limits are disabled, not hidden; "Reset color" is disabled with no color.
5. **The fade runs on a change of space only**, not on reset, preset or mode (those apply at once).
6. **Auto-hide** shows the revealed bars flat, in the middle color of the space, with no gradient or grain.
