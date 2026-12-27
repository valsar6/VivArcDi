# 019 Space theme color

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-27 (in chat: "approvo tutto"): every open question as proposed, and Q-4 as proposed ("accetto il consiglio") |
| Revised | 2026-12-27: brought up to date with 028, 029, 030 and 051, checks made automatic |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Each Arc space has its own color: the tab bar, the bottom bar and the frame around the page take it, so
the user sees which space is active without reading its name. Tore wants the same choice in Vivaldi: a
color picker per workspace, as in Arc's "Edit Theme Color" (Tore's recording
`Registrazione schermo 2026-11-08 alle 16.39.23.mov` and screenshot of the same day). This spec
replaces the "Color per space, chosen from a menu" item that [011](../011-space-header/spec.md) left out of scope.

## User stories

- **US-1.** As a user, I want to choose a color for each workspace, so that I know where I am at a glance.
- **US-2.** As a user, I want the color to change as I switch workspace, so that I do not have to apply it by hand.
- **US-3.** As a user, I want to pick the color with a picker like Arc's, not by editing `config.json`.

## Expected behavior

Seen in the recording (26 seconds): with the pointer on the tab bar of the space "Riposino", a right
click opens a menu with these items: Change Space Icon…, Rename Space…, **Edit Theme Color…**, Set
Profile, New Folder, Live Folders, Share Space…, Export "Riposino" into Folder, Manage Spaces…, Delete
Space. "Edit Theme Color…" opens a small panel beside the tab bar, with:

1. Three mode buttons on top: automatic (sparkles), light (sun) and dark (moon). They set whether the
   tab bar and the panel itself use a light or a dark variant of the color.
2. A square area with a round handle. Dragging the handle changes the color live; the tab bar, the
   frame around the page and the bottom bar change while the handle moves. Two buttons, "−" and "+",
   sit at the bottom of the area.
3. A row of nine preset swatches (white, pink, purple, red, orange, yellow, green, blue, indigo), with
   arrows for more.
4. A slider drawn as a wave and a round dial with a notch, both at the bottom. The slider sets the
   intensity of the color and the dial sets the grain (Tore, 2026-11-08).

Closing the panel (click outside) keeps the color. Each space keeps its own color: switching to
another space shows its color at once. A space that never got a color keeps Vivaldi's theme.

In VivArcDi:

- **Where it opens.** "Edit Theme Color…" is in the menu that a right click on the space header (011)
  opens. The panel opens beside the tab bar, on the side of the page.
- **Presets.** The arrows of the swatches move between three pages: Arc's nine colors, the six blue
  palettes of [028](../028-arc-sidebar-look/spec.md), and the Arc themes of
  [029](../029-arc-light-theme/spec.md) and [051](../051-more-themes/spec.md). A preset with a gradient
  keeps it.
- **One color or a gradient.** "+" adds a second and a third handle, and the colors of the handles make
  a gradient; "−" removes the last one. With one handle the space has a single color.
- **Light, dark, automatic.** Light and dark fix the variant of this space. Automatic follows the theme
  in use, as the other surfaces of VivArcDi do (089).
- **What changes color.** The tab bar with its top and bottom, the frame around the page where the
  Vivaldi theme has one and leaves it transparent (see Q-4), and the Little Arc windows that open
  into the space (005). Websites, Vivaldi's menus and its settings keep the theme of the browser.
- **Switching.** The colors fade from one space to the next in 200 ms. With the system set to reduce
  motion they change at once.
- **No color.** A space without a color of its own keeps the look chosen in VivArcDi Settings. "Reset
  color", at the bottom of the panel, goes back to it.
- **Two computers.** The color belongs to the workspace, so it follows it through Vivaldi Sync, as the
  other settings of a workspace do (030 FR-5).

Escape closes the panel like a click outside, and both keep the color. The handles and the two controls
also move with the arrow keys.

## Requirements

### Functional

- **FR-1.** A `space-theme` module adds "Edit Theme Color…" to the context menu of the space header, also
  for the tabs outside any workspace.
- **FR-2.** The panel offers the three modes, the color area with "−" and "+" for one to three colors,
  the preset pages, intensity, grain and "Reset color", and applies each change live.
- **FR-3.** The color is kept with the settings of the workspace of 030, under a key of its own: it
  survives restarts and renames and reaches the other computers of the same Vivaldi account.
- **FR-4.** When the shown workspace changes ([117](../117-shown-workspace/spec.md)), the module applies
  its color within 300 ms; a workspace without a color gets the palette chosen in VivArcDi Settings.
- **FR-5.** The module writes only the color variables that `sidebar-look` (028) already reads, and a
  noise layer: no Vivaldi theme is edited, so turning the module off restores the user's look.
- **FR-6.** The text color of the sidebar is picked for a contrast of at least 4.5:1 on every color of the
  gradient, in both modes. Where no text color reaches it, the space colors are lightened or darkened
  until one does.
- **FR-7.** Grain is a still noise picture drawn by VivArcDi over the color, from 0 (none) to 100. It never
  covers text or icons.

### Non-functional

- **NFR-1.** While a handle moves, the colors are written at most once per frame, and the stored color only
  when the handle is released.
- **NFR-2.** The module is off when `space-theme.enabled` is false in `config.json` or in the Features
  section of VivArcDi Settings, or when `sidebar-look` is off. The stored colors stay.
- **NFR-3.** Works on macOS, Debian and Windows, with the tab bar on the left or the right.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the user chooses "Edit Theme Color…", THE panel SHALL open beside the tab bar. | live: `edit theme color opens its panel beside the tab bar` |
| AC-2 | WHEN the handle moves, THE tab bar, its top and bottom and the page frame SHALL change color live. | live: `the sidebar follows the handle of the color area`; manual: the frame of the page and how the colors look |
| AC-3 | WHEN the user clicks a preset, THE handle SHALL jump to it and the colors SHALL follow. | auto: `a preset moves the handle and sets the colors` |
| AC-4 | WHEN the user switches workspace, THE module SHALL apply that workspace's color. | live: `each workspace shows its own color` |
| AC-5 | WHEN Vivaldi restarts, THE colors SHALL be as before. | manual |
| AC-6 | THE module SHALL store one color per workspace. | auto: `stores one color per workspace` |
| AC-7 | WHEN a color is chosen, THE text color SHALL be picked so that contrast is at least 4.5:1. | auto: `picks a readable text color` |
| AC-8 | WHERE `space-theme.enabled` is false, THE module SHALL change nothing. | auto: `disabled module changes nothing` |
| AC-9 | WHILE a workspace has no color, THE sidebar SHALL show the palette chosen in VivArcDi Settings. | auto: `a workspace without a color shows the chosen palette` |
| AC-10 | WHEN "Reset color" is pressed, THE module SHALL remove the color of the workspace. | auto: `reset removes the color of the workspace` |
| AC-11 | WHEN "+" or "−" is pressed, THE space SHALL gain or lose a color, between one and three. | auto: `a space has from one to three colors` |
| AC-12 | WHILE a handle moves, THE module SHALL write the colors at most once per frame and store them on release. | auto: `writes once per frame and stores on release` |
| AC-13 | WHEN the color of a workspace arrives through Vivaldi Sync, THE module SHALL apply it. | auto: `applies a color that arrives from another computer` |
| AC-14 | WHERE the system reduces motion, THE colors SHALL change with no fade. | auto: `changes color with no fade when motion is reduced` |
| AC-15 | WHILE the mode is automatic, THE module SHALL follow the light or dark theme in use. | auto: `automatic mode follows the theme in use` |

## Out of scope

- Per-space profiles ("Set Profile"), sharing a space and exporting it into a folder.
- Background images.
- A color for each Vivaldi profile, and tinting websites.

## Open questions

- [x] Wave slider = intensity, dial = grain, both from 0 to 100: yes (Tore, 2026-11-08).
- [x] Does the color also tint the page frame, or only the tab bar? It depends on the coloring mode of the Vivaldi
  theme. Measured on the lab Vivaldi 8.3.4191.64, macOS, on 2026-12-27, from the pixels of the window:
  - Themes with the unified mode (class `unified-ui-transparent` on `#browser`: Vivaldi, Dark and Sunset Forest were
    measured): the frame, the address bar and the bottom bar take `--vivarcdi-gradient`, like the tab bar.
  - Other themes (Soft Pink, Subtle, and, up to 0.114.6, VivArcDi Light and Dark): only the tab bar takes the color. The page
    reaches the edge of the window, so there is no frame.
  - `--vivarcdi-space` alone colors only the tab bar in every theme. A space with one color needs a gradient of that
    color to reach the frame.
- [x] Does Vivaldi 8.2 tie a theme to a workspace natively? No. Probe on Vivaldi 8.2 macOS (Tore, 2026-11-08):
  editing a workspace offers only the name, a choice of icon or emoji (20 icons) and the Done button. The
  color is therefore kept entirely by VivArcDi (FR-3) and applied through CSS variables (FR-5).
- [x] Can VivArcDi read the colors of the active Vivaldi theme? Yes. Probe on Vivaldi 8.2 macOS (Tore,
  2026-11-08): `vivaldi.themes.current` is the id of the active theme and `vivaldi.themes.user` is a list of
  themes with `colorBg`, `colorFg`, `colorHighlightBg`, `colorAccentBg`, `colorWindowBg`, `alpha`, `blur`,
  `contrast`, `radius`, `transparencyTabBar` and `transparencyTabs`. Themes are global, and
  `vivaldi.workspaces.list` holds only the id, name and icon of a workspace. `vivaldi.prefs` offers `get`, `set`
  and `onChanged`, so a mod can read and write both prefs.
- [x] How is the color applied? Option (a), override the interface CSS variables. Probe on Vivaldi 8.2 macOS
  (Tore, 2026-11-09): Vivaldi writes the color variables (`--colorFg`, `--colorFgIntense`, `--colorFgFaded`,
  `--colorFgFadedMore`, `--colorFgFadedMost`, `--colorBg`, `--colorBgDark`, `--colorBgLight`, `--colorHighlightBg`,
  `--colorAccentBg`) as inline style on `div#browser`, inherited by `div#main` and everything below; they are empty on
  `html`, `body` and `div#app`. The active theme is also a class of `#browser` (`theme-id-<id>`, `theme-light` or
  `theme-dark`, `acc-dark`). Setting `--colorHighlightBg` on `#browser` from a mod changed the computed value, so an
  override works. Design decision: the module sets a mark on `#browser` and ships a stylesheet whose rules for that
  mark set the variables with `!important`, which wins over Vivaldi's inline values without rewriting them, so a
  theme or workspace change by Vivaldi does not undo it and the module only changes the variable values of its own
  rule. Option (b), a user theme per workspace, is dropped. Still to check in the design phase: that Vivaldi does not
  rewrite the inline style in a way that defeats `!important` (it cannot, by CSS rules). Which surfaces follow the
  variables is measured in the second open question.
- [x] Grain and intensity have no native equivalent in Vivaldi: VivArcDi draws the grain as a noise layer
  (FR-7) and computes the intensity in the color it writes.
- [x] **Q-1. Do "−" and "+" add colors to a gradient?** The recording shows the two buttons but not what they
  do. Accepted (Tore, 2026-12-27): yes, from one to three colors. It replaces "gradients between two colors", which was
  out of scope before 029 and 051 brought gradients.
- [x] **Q-2. Does the color follow the workspace to the other computers?** Accepted (Tore, 2026-12-27): yes, through the
  settings of 030, which already names this color. The older text kept it on each computer.
- [x] **Q-3. What does a space without a color show?** Accepted (Tore, 2026-12-27): the palette chosen in VivArcDi
  Settings, so nobody sees a change until they pick a color.
- [x] **Q-4. Do the VivArcDi themes get the unified mode?** Accepted (Tore, 2026-12-27): yes. Up to 0.114.6 they had
  no `colorPosition`, so on Vivaldi 8.3 they showed no frame around the page, and the address bar was black in VivArcDi
  Light and white in VivArcDi Dark. A copy of VivArcDi Light and Dark with `colorPosition: "unified"` and `alpha: 0`
  showed the frame and took the color on every surface. The fix is not part of this spec: it is 029 FR-6 to FR-8
  (unified `colorPosition` and alpha 0 on every VivArcDi theme, the theme schedule off, the fixed ends of the sidebar
  and the compact bar reading `--vivarcdi-gradient`), written and implemented in Draft PR #698 (0.114.7). The code of
  this spec starts after that fix is in `main`.

## References

- Project files: `spaces/analisi-spaces-arc.md` (B11, Q4) and `video-arc/gap-list-arc-consolidata.md` (G1).
- Specs [011](../011-space-header/spec.md), [012](../012-editable-folders/spec.md),
  [028](../028-arc-sidebar-look/spec.md), [029](../029-arc-light-theme/spec.md),
  [030](../030-workspace-sync/spec.md), [051](../051-more-themes/spec.md),
  [117](../117-shown-workspace/spec.md).
