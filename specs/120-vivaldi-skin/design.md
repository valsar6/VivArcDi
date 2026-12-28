# 120 Vivaldi theme skin and a readable sidebar: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |

## Approach

The `vivaldi` skin is a palette whose three colors are CSS `var()` references to the theme
(`var(--colorBg, …)`, `var(--colorBgIntense, …)`, `var(--colorFg, …)`, with the `arclight` values as
fallback). `LookMarks` writes them like any other palette, and the browser resolves them again when
Vivaldi changes theme: no new observer. It has no gradient.

It is kept apart from `Palettes.all`, whose entries are hex colors that the contrast checks and the
presets of 019 read. `Palettes.byName` and `Palettes.names` know it.

The choice of the switch is one stored value of its own, read by both sides: the settings page writes
it, `sidebar-look` reads and follows it, so the change is applied without a restart. Rejected: a field
of `vivarcdi.settings` laid over `config.json` at boot, which needs a restart.

Secondary text: the sidebar gets its own mix, `$sidebar-muted-ink: 75%`. The lowest ratio on the
palettes is then 4.81:1 (`arcgreen`); at 60% it is 3.35:1 and at 72% still 4.47:1. The command bar
keeps `$muted-ink`, it is out of scope. The subtitle of a Live Folder row takes the same mix under
the look mark: with `$subtitle-opacity` over the space color it measured 3.78:1 (`arcgreen` stop) to
4.40:1 (`ice`) on the light palettes.

With the `vivaldi` skin a theme may not reach 4.5:1. `VivaldiInk` then reads the computed colors and
writes black or white as the ink, on each change of theme (FR-4, Q-4).

Build after the pull request of 019 (#703): it moves `LookMarks` and `Palettes` to `src/shared/look/`
and makes `SidebarColors` the one writer of the window's colors.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/shared/look/Palettes.ts` | The `vivaldi` palette beside `all` | — |
| `src/modules/sidebarlook/SkinChoice.ts` | Read, write and follow the stored choice | Repository |
| `src/modules/sidebarlook/SidebarLook.ts` | The skin wins over the palette of a theme and over the `palette` option | — |
| `src/modules/sidebarlook/VivaldiInk.ts` | A readable ink when the theme's is not | — |
| `src/settings/sections/ThemesSection.ts` | The switch "Colors from the Vivaldi theme" above the cards | — |
| `src/core/browser/PersistentStorage.ts`, `StoredFormat.ts` | Tell a follower that a key changed in another document | Observer |
| `src/styles/sidebar-look.scss`, `_tokens.scss` | The muted mix; the active folder row as the pill | — |

## Vivaldi interface

Theme variables `--colorBg`, `--colorBgIntense`, `--colorFg`, `--colorHighlightBg` on `#browser`, each
with a fallback. T1 checks them on the lab, light and dark. No new selector.

Measured by the T1 probe on Vivaldi 8.3.4191.64 (Debian, payload 0.117.0): the theme variables are
inline on `#browser`, `:root` has none, and the computed values equal the inline ones.
`--colorWindowBg` is not set. The classes of `#browser` carry `theme-id-<theme>`.

| Theme | Classes | `--colorBg` | `--colorBgIntense` | `--colorFg` | `--colorHighlightBg` |
|---|---|---|---|---|---|
| Vivaldi1, stock light | `theme-id-Vivaldi1 theme-light color-accent-from-page` | `#f5f5f5` | `#ffffff` | `#383838` | `#5d7aee` |
| Vivaldi2, stock dark | `theme-id-Vivaldi2 theme-dark color-accent-from-page` | `#363536` | `#232223` | `#d3d9e3` | `#7aa0ff` |
| vivarcdi-light, unified | `theme-id-vivarcdi-light theme-light` | `#ffffff` | `#ffffff` | `#212121` | `#4c7fd9` |
| vivarcdi-dark, unified | `theme-id-vivarcdi-dark theme-dark` | `#1e1224` | `#0b0012` | `#f2f2f2` | `#b46ad0` |

The secondary text of the theme's ink (`$sidebar-muted-ink: 75%`) on the space color measures 5.17:1
on Vivaldi1, 5.61:1 on Vivaldi2, 7.06:1 on vivarcdi-light and 9.37:1 on vivarcdi-dark: `VivaldiInk`
keeps the theme ink on these four.

Storage: `window.html` and the settings page share the origin
`chrome-extension://mpognobbkildjkofajifpdfhcoklimli`; in both `localStorage` is null and
`chrome.storage.local` with `chrome.storage.onChanged` is present. A write made in the settings page
reached the window's `chrome.storage.onChanged` listener and `chrome.storage.local.get`; no `storage`
event fired. A change made in another document reaches a window storage through `chrome.storage.onChanged`.

## Pressed Vivaldi elements

None.

## Configuration

`sidebar-look.palette` accepts `vivaldi`; the default stays `arclight`. The stored switch, key
`vivarcdi.skin`, wins over the option.

## Risks

| Risk | Mitigation |
|---|---|
| A theme variable is missing or has another meaning on 8.3 | T1 probes before the code; fallbacks |
| A theme with a picture or transparent background gives a see-through pill | T1 includes a unified theme; the fallback is per variable |
| Storage of the settings page does not reach the window | T1 checks `chrome.storage.onChanged` between the two documents |
