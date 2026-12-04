# 089 Website appearance and night wave artwork

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Decision | Tore, 2026-12-04: mockup "B, night wave"; a Light / Dark / Auto choice for websites |
| Approved | – |
| Related | [075 VivArcDi Settings](../075-settings-page/spec.md); [079 Application icon](../079-app-icon/spec.md); [051 More themes](../051-more-themes/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi Settings gets the project icon as its favicon and as the artwork of its two icon cards, with
a "night wave" version for the dark one. It also gets a **Light / Dark / Auto** choice for how the
websites open in the browser present themselves. The choice changes no VivArcDi or Vivaldi theme.

## User stories

- **US-1.** As a user, I want the settings tab and its icon cards to show the VivArcDi icon, so that I
  recognise them.
- **US-2.** As a user, I want to ask websites for their light or dark version without changing the
  theme of my browser.
- **US-3.** As that user, I want an Auto choice that follows the system, so that websites change with it.

## Expected behavior

### Artwork

| Where | Image |
|---|---|
| Favicon of VivArcDi Settings | `art/vivarcdi.svg` |
| Icon card "VivArcDi" | `art/vivarcdi.svg` |
| Icon card "VivArcDi Dark" | `art/vivarcdi-dark.svg` |

`vivarcdi.svg` is `docs/assets/vivarcdi-icon.svg` in a rounded square. `vivarcdi-dark.svg` is the
night wave: indigo sky, moon, curling wave, the Vivaldi V and the plaster with the Arc mark.

### Website appearance

A control with three exclusive choices, in this order:

| Choice | Websites are asked for | Card artwork |
|---|---|---|
| Light | their light version | the light icon |
| Dark | their dark version | the night wave |
| Auto | Vivaldi's own Auto: the version matching the system appearance | half of each |

The current choice is marked. Choosing applies it with no restart. Themes, colors of the browser and
of VivArcDi, and the application icon stay as they are. A website with no dark version looks the same:
VivArcDi never repaints a page.

VivArcDi uses Vivaldi's own website appearance preference, so the control and Vivaldi's own setting
always show the same choice. Until the user chooses, it writes nothing. If the user has turned on
Vivaldi's experimental feature `VivaldiFollowTheme`, Auto follows the theme, as Vivaldi decides.

## Requirements

### Functional

- **FR-1.** The settings page declares `art/vivarcdi.svg` as its favicon.
- **FR-2.** The two cards of the Icon section show the two images above.
- **FR-3.** The page offers Light, Dark and Auto, and marks the one in effect.
- **FR-4.** A choice changes only the color scheme websites are asked for.
- **FR-5.** Auto writes Vivaldi's own Auto value; VivArcDi does not watch the system itself.
- **FR-6.** In a private window, or when the preference cannot be read or written, the control is
  disabled and says why.
- **FR-7.** The favicon and the icon cards do not depend on the choice.

### Non-functional

- **NFR-1.** A failure costs one warning and never blocks Vivaldi or the rest of the page.
- **NFR-2.** No polling, and no script or style injected into websites.
- **NFR-3.** The control is operable by keyboard and has accessible names.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE settings page SHALL declare the VivArcDi icon as its favicon | auto: `declares the VivArcDi icon as favicon` |
| AC-2 | THE Icon section SHALL show the light image on "VivArcDi" and the night wave on "VivArcDi Dark" | auto: `shows the light and night wave images on the icon cards` |
| AC-3 | WHEN the page opens, THE section SHALL offer Light, Dark and Auto and mark the one in effect | auto: `marks the website appearance in effect` |
| AC-4 | WHEN the user chooses Light or Dark, THE open websites SHALL be asked for that scheme | live: `websites follow the chosen appearance` |
| AC-5 | WHILE Auto is chosen, WHEN the system appearance changes, THE websites SHALL follow it | manual |
| AC-6 | WHEN the choice changes, THE theme in use SHALL stay the same | live: `the website appearance leaves the theme alone` |
| AC-7 | IF the window is private or the preference is unavailable, THEN THE control SHALL be disabled with its reason | auto: `disables the website appearance when preferences cannot be set` |
| AC-8 | WHEN Tore opens the page on macOS and Debian, THE favicon, the cards and the control SHALL look as in the mockup | manual |

## Out of scope

- Forcing a dark look on websites that have none.
- Per-site choices.
- Changing a theme of Vivaldi or VivArcDi, or the application icon ([079](../079-app-icon/spec.md)).

## Measured

On 2026-12-04, lab Vivaldi (folder `8.3.4191.45`, an 8.3.4191.47 app), macOS in light appearance,
temporary scenario on a throwaway profile:

| `vivaldi.PreferredColorScheme` | Theme | Web tab prefers dark | `window.html` prefers dark |
|---|---|---|---|
| 0 (initial) | Vivaldi1 | no | no |
| 1 | Vivaldi1 | no | no |
| 2 | Vivaldi1 | yes | yes |
| 0 | Vivaldi1 | no | no |
| 0 | Vivaldi2 (dark) | no | not different |

- The window reads and writes the preference; a change applies with no restart.
- The theme stays the same when the preference changes.
- Vivaldi's bundle (8.3.4191.52) names the values `auto: 0, light: 1, dark: 2`; its Auto reads the
  system appearance unless `VivaldiFollowTheme` is on.
- Not measured: Auto with the system in dark appearance, the 8.3.4191.52 app, Debian.

## Open questions

- [x] **Q-1.** "Pages" are the websites open in the browser (Tore, 2026-12-04).
- [x] **Q-2.** A new section "Website appearance", after Themes (Tore, 2026-12-04).
- [x] **Q-3.** Use `vivaldi.PreferredColorScheme`; Auto is its value 0 (probe above).
- [x] **Q-4.** The favicon is always the light icon (Tore, 2026-12-04).
- [ ] **Q-5. VivArcDi's own surfaces.** The preference also changes `prefers-color-scheme` of
  `window.html`, and the Little Arc popup and the command bar style their dark colors from it
  (`src/styles/little-arc.scss`). Choosing Dark would darken them, against "no theme changes".
  Proposed: they take light or dark from the theme in use, as part of this spec.

## References

- Code: `src/settings/settings.html`, `src/settings/AppIcons.ts`, `src/settings/sections/IconSection.ts`,
  `src/modules/settingspage/WindowPrefsBridge.ts`.
