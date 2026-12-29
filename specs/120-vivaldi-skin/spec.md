# 120 Vivaldi theme skin and a readable sidebar

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-28 (in chat: "approviamo"): every open question as proposed |
| Amendment | 2026-12-29: the Live Folder subtitle in the sidebar look gets a live check (AC-8): Approved 2026-12-29 (in chat: "crea un live scenario, te lo chiederebbe sempre per la spec"), [amendment](#amendment-of-2026-12-29-the-live-folder-subtitle-in-the-sidebar-look). |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The sidebar gets a skin made only of the colors of the active Vivaldi theme, and it is always
available. The same change makes the grey text readable and gives the active row one style.

Today the sidebar of [028](../028-arc-sidebar-look/spec.md) takes a fixed palette: a VivArcDi theme
selects its own, and every other Vivaldi theme gets `arclight`. A user with another theme never sees
their colors in the sidebar.

## User stories

- **US-1.** As a Vivaldi user, I want the sidebar in the colors of my theme, so that VivArcDi does not replace a choice I made.
- **US-2.** As a user, I want to read headings and secondary labels on every skin.
- **US-3.** As a user, I want the tab I am on to look the same wherever it sits.

## Expected behavior

A skin named **Vivaldi** joins the palettes of 028. With it the tab bar, its rows, tiles, pill and text
come from the variables of the active Vivaldi theme, and follow a change of theme without a restart.
No color of the skin is written in VivArcDi, apart from the fallback used when Vivaldi gives none.
Arc's layout, sizes and behavior stay the same as with every other skin.

The skin is chosen in VivArcDi Settings. The palettes and themes of 028, 029 and 051 stay. A workspace
with its own color ([019](../019-space-theme-color/spec.md)) keeps it; a workspace without one shows
the chosen skin.

On every skin, the headings, "New Tab", the bottom buttons and the other grey text keep a contrast of
at least 4.5:1 with their background. On a recorded frame of 2026-12-28 the "Tabs" heading measured
about 3.9:1 (approximate: the source is an animated picture).

The active row is the pill of 028 both for Today tabs and for rows inside folders. Today a row inside a
folder is a grey tint.

## Requirements

### Functional

- **FR-1.** `sidebar-look` offers the palette `vivaldi`, whose space, pill and ink are read from the
  variables of the active Vivaldi theme.
- **FR-2.** While `vivaldi` is chosen, no VivArcDi theme replaces it with its own palette.
- **FR-3.** VivArcDi Settings offers the skin, and the choice survives a restart.
- **FR-4.** Secondary text has a contrast of at least 4.5:1 on the space color, in every skin.
- **FR-5.** A row of a folder that shows the active tab has the same fill and shadow as an active Today row.

### Non-functional

- **NFR-1.** The skin adds no work per frame: it is styles, plus the repaint on a change of theme that exists today.
- **NFR-2.** Works on macOS, Debian and Windows, light and dark, with the tab bar on either side.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHERE the skin is `vivaldi`, THE tab bar, the pill and the text SHALL take the colors of the active Vivaldi theme. | live: `the vivaldi skin takes the colors of the theme` |
| AC-2 | WHEN the Vivaldi theme changes while the skin is `vivaldi`, THE sidebar SHALL follow without a restart. | live: `the vivaldi skin follows a change of theme` |
| AC-3 | WHILE the skin is `vivaldi` and a VivArcDi theme is selected, THE sidebar SHALL keep the `vivaldi` skin. | auto: `the vivaldi skin wins over the palette of a theme` |
| AC-4 | WHEN the skin is chosen in VivArcDi Settings, THE choice SHALL be stored and applied. | live: `the skin chosen in settings reaches the sidebar` |
| AC-5 | THE secondary text SHALL have a contrast of at least 4.5:1 on every color of every palette. | auto: `secondary text is readable on every palette` |
| AC-6 | WHERE the skin is `vivaldi`, THE secondary text SHALL have a contrast of at least 4.5:1 on the light and dark themes of the lab. | live: `secondary text is readable with the vivaldi skin` |
| AC-7 | WHEN the active tab is inside a folder, THE row SHALL look like an active Today row. | live: `the active folder row looks like an active today row` |

## Out of scope

- The fixed colors of the Little Arc command bar ([005](../005-little-arc/spec.md)): a change of their own, if wanted.
- Editing or adding Vivaldi themes.
- The sea marks of spec 121.

## Open questions

- [x] Q-1. Which skin does a new installation use? `arclight` as today; `vivaldi` is a choice.
- [x] Q-2. Which theme variables? Space `--colorBg`, pill `--colorBgIntense`, ink `--colorFg`, focus and
  drop marks `--colorHighlightBg`, checked with a probe on light and dark themes during the design.
- [x] Q-3. Where in Settings? A switch "Colors from the Vivaldi theme" at the top of the Themes section of [075](../075-settings-page/spec.md).
- [x] Q-4. Where a theme's own colors cannot reach 4.5:1, may VivArcDi strengthen the text color, as 019 FR-6 does? Yes, the text only.

## Amendment of 2026-12-29: the Live Folder subtitle in the sidebar look

Approved 2026-12-29 (in chat: "crea un live scenario, te lo chiederebbe sempre per la spec"). The
fix of #723 gave the subtitle of a Live Folder row the sidebar muted color under the look (AC-5);
the 65% opacity of the ink before it measured 3.78:1 (first stop of `arcgreen`) to 4.40:1 (`ice`) on the
light palettes. AC-5 already covers the subtitle and its automated check asserts the rule. This
amendment adds the live check of the same rule on the window.

### Measured

Rendered in Vivaldi 8.3.4191.64 headless on the compiled styles of #723: the subtitle of a Live
Folder row (`.vivarcdi-folders-subtitle`) computes `color(srgb 0.129 0.129 0.129 / 0.75)` at
`opacity: 1`. On the space color and every gradient stop of the palettes the muted ink measures from
4.81:1 (first stop of `arcgreen`) to 9.49:1 (`arcdarkpure`); on the active pill from 5.64:1 (`arcdark`)
to 7.20:1 (`arcdarkpure`).

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-8 | WHERE the sidebar look is on and a Live Folder row shows its subtitle, THE subtitle SHALL have a contrast of at least 4.5:1 on the space color, on every stop of the gradient of the palette and on the active pill. | live: `the Live Folder subtitle is readable in the sidebar look` |

The lab reaches no GitHub connection, so the scenario draws in the tab bar the rows that the folders
section draws for a live folder (`FolderRowElement`): a folder row and two link rows with a subtitle,
one resting and one active. It reads their computed colors on the five palettes the VivArcDi themes of
`theme.json` select: `arclight`, `arcpink`, `arcgreen`, `arcdark` and `arcdarkpure`.
