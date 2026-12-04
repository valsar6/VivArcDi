# 089 Website appearance and night wave artwork: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |

## Approach

Three independent changes.

1. **Artwork.** The two files in `art/` replace the placeholders `src/settings/icons/vivarcdi.svg` and
   `vivarcdi-dark.svg`, so `AppIcons.ts` and the build stay as they are. `settings.html` gets
   `<link rel="icon" type="image/svg+xml" href="icons/vivarcdi.svg">`.
2. **Website appearance.** A new settings section writes Vivaldi's own preference through the window
   preference bridge of 075, which already refuses private windows and unlisted keys.
3. **VivArcDi's surfaces.** The two `@media (prefers-color-scheme: dark)` blocks of
   `little-arc.scss` become rules on `#browser.theme-dark`, the class Vivaldi puts on `#browser` for a
   dark theme (read in the 8.3.4191.47 bundle; also noted in spec 019).

Rejected: writing the preference with the page's own `vivaldi.prefs`, as the Themes section does,
because 075 FR-13 sends window preferences through the bridge. Rejected: a switch row, because there
are three exclusive choices and the page already draws those as cards.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/modules/settingspage/bridge/WebsiteAppearancePref.ts` (new) | The key `vivaldi.PreferredColorScheme` and the choices: Light 1, Dark 2, Auto 0 | Constants shared by page and window |
| `src/settings/sections/WebsiteAppearanceSection.ts` (new) | Draws the three cards with `CardGroup`, marks the value read, writes with `WriteWindowPrefCommand`, disables with a reason, reads again when the page becomes visible | Section |
| `src/settings/PageStarter.ts` | Registers the section right after Themes, with a `WindowPrefsClient` or `null` | Composition root |
| `src/modules/settingspage/WindowPrefsBridge.ts` | Adds the key to `WINDOW_PREF_KEYS` | Adapter with a guard |
| `src/styles/settings-page.scss` | Card art, the half-and-half Auto preview (two images, the second clipped), disabled cards | Style |
| `src/styles/little-arc.scss`, `_vivaldi.scss` | Dark values under `$theme-dark: '.theme-dark'` | Style |
| `src/settings/settings.html`, `src/settings/icons/*.svg` | Favicon and artwork | Static assets |

Behavior of the section:

- Section id `website-appearance`; card ids `light`, `dark`, `auto`, in this order.
- The mark moves only after a successful write. A failed write shows the command's message.
- A value that is not 0, 1 or 2, a read that fails, or no bridge: the three buttons are disabled and
  the reason says the preference is not available here.
- Private window: the value is marked, the buttons are disabled, with its own reason.
- On `visibilitychange` to visible the value is read again, so a change made in Vivaldi's own setting
  shows. No timer and no polling.

## Vivaldi interface

- Preference `vivaldi.PreferredColorScheme` (integer; `auto: 0, light: 1, dark: 2`).
- Class `theme-dark` of `#browser`. It is a style hook; `tests/styles/VivaldiNames.test.ts` records it
  as `style only`.
- No new selector in `src/selectors/` and no new mark.

## Configuration

None.

## Tests

| Criterion | Check | File |
|---|---|---|
| AC-1 | auto: `declares the VivArcDi icon as favicon` | `tests/settings/Artwork.test.ts` (new) |
| AC-2 | auto: `shows the light and night wave images on the icon cards` | `tests/settings/Artwork.test.ts`: card sources, and each icon file equal to its `art/` file |
| AC-3 | auto: `marks the website appearance in effect` | `tests/settings/WebsiteAppearanceSection.test.ts` (new) |
| AC-4 | live: `websites follow the chosen appearance` | `tests/live/scenarios/` |
| AC-6 | live: `the website appearance leaves the theme alone` | `tests/live/scenarios/` |
| AC-7 | auto: `disables the website appearance when preferences cannot be set` | `tests/settings/WebsiteAppearanceSection.test.ts` |
| AC-9 | auto: `takes the dark colors of Little Arc and the command bar from the theme` | `tests/styles/LittleArc.test.ts` (new): compiled CSS has `.theme-dark` rules and no `prefers-color-scheme` |
| AC-5, AC-8, AC-10 | manual | Checklist in `tasks.md` |

The existing test `allows only listed window preferences` keeps its name and covers the new key.

## Risks

| Risk | Mitigation |
|---|---|
| The Little Arc window's `#browser` does not carry `theme-dark` | AC-10 checks it by hand; spec 005 AC-23 stays in the checklist |
| A future Vivaldi renames the preference | The read gives no 0, 1 or 2 and the control is disabled |
| `VivaldiFollowTheme` changes what Auto means | Stated in the spec; VivArcDi writes only the value |
| Auto with a dark system was not measured | AC-5, manual |
