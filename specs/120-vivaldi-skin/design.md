# 120 Vivaldi theme skin and a readable sidebar: design

| | |
|---|---|
| Status | Approved |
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
keeps `$muted-ink`, it is out of scope.

With the `vivaldi` skin a theme may not reach 4.5:1. `VivaldiInk` then reads the computed colors and
writes black or white as the ink, on each change of theme (FR-4, Q-4).

Build after the pull request of 019 (#703): it moves `LookMarks` and `Palettes` to `src/shared/look/`
and makes `SidebarColors` the one writer of the window's colors.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/shared/look/Palettes.ts` | The `vivaldi` palette beside `all` | — |
| `src/shared/look/SkinChoice.ts` | Read, write and follow the stored choice | Repository |
| `src/modules/sidebarlook/SidebarLook.ts` | The skin wins over the palette of a theme and over the `palette` option | — |
| `src/modules/sidebarlook/VivaldiInk.ts` | A readable ink when the theme's is not | — |
| `src/settings/sections/ThemesSection.ts` | The switch "Colors from the Vivaldi theme" above the cards | — |
| `src/core/browser/PersistentStorage.ts`, `StoredFormat.ts` | Tell a follower that a key changed in another document | Observer |
| `src/styles/sidebar-look.scss`, `_tokens.scss` | The muted mix; the active folder row as the pill | — |

## Vivaldi interface

Theme variables `--colorBg`, `--colorBgIntense`, `--colorFg`, `--colorHighlightBg` on `#browser`, each
with a fallback. T1 checks them on the lab, light and dark. No new selector.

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
