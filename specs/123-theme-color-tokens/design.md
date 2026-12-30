# 123 Theme colors and shared surfaces in tokens: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-30 (in chat: "si, puoi continuare", to the design with the proposal of Q-3) |

It says **how**; the spec says **what**. File references are those of `089b4700` (0.122.1). The design
follows the answer to [Q-3](spec.md#open-questions).

## Approach

`_tokens.scss` gets three values and two functions at its top, above the scales of
[122](../122-type-and-shadow-tokens/design.md). The focus ring and the floating surface are mixins in
partials of their own, like `_minus.scss` and `_bottom-button.scss`, because `_tokens.scss` holds only
variables and functions. The stylesheets replace each hand-written color with the name.

Rejected:

- **CSS custom properties** (`--vivarcdi-ink-8`). They add names at runtime and must be set on an
  element, while the theme variables are already there. Sass names leave the compiled CSS as it is.
- **One `tint($color, $percent)` function.** Every use would still have to name the color with its
  fallback, which is the repetition to remove.

## Definitions

In `_tokens.scss`, before `$arc-shadow-edge`. The three fallback tokens move up from lines 387 to 390
with their names and values.

```scss
$ink-fallback: #212121;
$surface-fallback: #fff;
$accent-fallback: #3159ab;
$ink: var(--colorFg, #{$ink-fallback});
$surface: var(--colorBg, #{$surface-fallback});
$highlight: var(--colorHighlightBg, #{$accent-fallback});
$focus-ring-width: 2px;

@function ink($tint) {
  @return color-mix(in srgb, $ink $tint, transparent);
}

@function highlight($tint) {
  @return color-mix(in srgb, $highlight $tint, transparent);
}
```

`_focus-ring.scss`:

```scss
@use 'tokens' as *;

@mixin focus-ring($offset, $color: $highlight) {
  outline: $focus-ring-width solid $color;
  outline-offset: $offset;
}
```

`$color` exists for the Settings page only (Q-3).

`_floating-surface.scss`:

```scss
@use 'tokens' as *;

@mixin floating-surface($radius, $shadow) {
  position: fixed;
  box-sizing: border-box;
  border-radius: $radius;
  background-color: $surface;
  box-shadow: $shadow;
  color: $ink;
}
```

`-webkit-app-region: no-drag` stays in the stylesheets: the folder preview does not have it, and the
Archive sets it in another rule.

## Rules for the replacements

| Today | After |
|---|---|
| `color-mix(in srgb, var(--colorFg, …) T, transparent)` | `ink(T)` |
| `color-mix(in srgb, var(--colorHighlightBg, …) T, transparent)` | `highlight(T)` |
| `var(--colorFg, …)`, `var(--colorBg, …)`, `var(--colorHighlightBg, …)` anywhere else | `$ink`, `$surface`, `$highlight` |

**Inside a CSS custom property the name must be interpolated**, as in
`--vivarcdi-folders-hover: #{ink($folders-tint-hover)}`. Sass does not evaluate a plain name there: it
copies the text into the CSS, and the color is lost without an error. The places are
`favorites.scss:5`, `folder-preview.scss:4-5`, `folders.scss:5`, `incognito.scss:4`,
`site-controls.scss:30-32`, `space-header.scss:4`, `space-theme.scss:33-34` and `today.scss:19-20`. AC-2
also looks for a name left in the compiled CSS.

Mixes that do not end in transparent, or that mix the surface, keep their `color-mix` and take only the
name of the color: `_minus.scss:34`, `sidebar-look.scss:168`, `live-folders.scss:141` and `249`,
`toast.scss:25`.

### Tokens

| Token | Today | After |
|---|---|---|
| `$fixed-fill` | `var(--vivarcdi-space, var(--colorBg))` | `var(--vivarcdi-space, $surface)` |
| `$bottom-menu-ring-width` | `2px` | `$focus-ring-width` |
| `$address-panel-shadow` | `elevation(3, color-mix(…) 24% …)` | `elevation(3, ink(24%))` |
| `$paper-fallback` | `#fff` | removed: the same value as `$surface-fallback` |
| `$address-outline-width` | `2px` | removed: the shared ring was its only use |

NFR-3 keeps the names of the tokens in use. The last two would be left without any use.
`settings-button.scss` keeps its local `$ring-width`, now `$focus-ring-width`, because its offsets
read it.

### Focus rings

| Rule | Offset |
|---|---|
| `_bottom-button.scss:40` (compiled twice: Library footer and Archive footer) | `-2px` |
| `address-actions.scss:32`, `207` | `0` |
| `settings-button.scss:123`, `202`, `332` | `-$ring-width` |
| `settings-button.scss:307` | `$ring-width` |
| `settings-page.scss:77` | `2px`, with the color `$highlight` of the page |
| `single-column.scss:139` | `-$bottom-menu-ring-width` |
| `space-theme.scss:73` | `2px` |

Ten rules, eleven in the compiled CSS. These are not focus rings in the highlight color and stay as
they are: `site-controls.scss:92` (color of its panel), `favorites.scss:236` (drop target),
`space-theme.scss:181` (`currentcolor`), and the 1px outlines of `folders.scss:46` and
`space-header.scss:27`. The drop target takes `highlight()` and the two 1px outlines take `$highlight`,
as any other use.

### Floating surfaces

| Rule | Call |
|---|---|
| `base.scss`, `$menu` | `floating-surface($menu-radius, $menu-shadow)` |
| `live-folders.scss`, `$repository-editor` | `floating-surface($menu-radius, $menu-shadow)` |
| `today.scss`, `$archive` | `floating-surface($preview-radius, $preview-shadow)` |
| `folder-preview.scss`, `$preview` | `floating-surface($preview-radius, $preview-shadow)` |
| `space-theme.scss`, `$theme-panel` | `floating-surface($preview-radius, $preview-shadow)` |
| `icon-picker.scss`, `$picker` | `floating-surface($picker-radius, $picker-shadow)` |

The call comes first in the rule, after its custom properties, so the six declarations move up. No
other declaration of these rules sets one of the six properties or a shorthand of them.

### Settings page

`settings-page.scss` keeps its own names, which since [124](../124-settings-gallery/design.md) read the
`--page-*` properties of the page. Only its `:focus-visible` ring changes, line 77. Its compiled CSS must
be identical to the one before.

## Tests

New file `tests/styles/ThemeColors.test.ts`, with the four checks:

| Criterion | Test | How |
|---|---|---|
| AC-1 | `only the tokens name the theme colors` | Reads every `.scss`, partials included, except `_tokens.scss` and `settings-page.scss` |
| AC-2 | `each theme color has one fallback` | Compiles every stylesheet except `settings-page.scss`; compares the fallback of each use, a missing one included; refuses an `ink(`, `highlight(`, `$ink`, `$surface` or `$highlight` left in the CSS |
| AC-3 | `every highlight focus ring comes from the shared ring` | No stylesheet but `_focus-ring.scss` writes a 2px highlight outline; the compiled rings are the eleven of the table, each with its offset |
| AC-4 | `the floating panels share one surface` | The six sources call the mixin; the compiled rules have the theme background and ink, the radius (8px for the menu and the repository editor, 12px for the others) and the shadow of today |

Tests that change because they read the text that changes:

| Test | Change |
|---|---|
| `tests/styles/Tokens.test.ts`, `shadowValues` | Also reads the second argument of `floating-surface(…)`, or the shadows of the six surfaces escape the checks of 122 |
| `tests/styles/Tokens.test.ts`, `isExemptShadow` | Recognizes the glow of the favorites by `highlight(` instead of `var(--colorHighlightBg` |
| `tests/styles/FavoriteTiles.test.ts:14` | Expects the fallback `#212121` instead of `#fff` |
| `tests/styles/ColumnScroll.test.ts:174` | Expects `var(--colorBg, #fff)` instead of `var(--colorBg)` |

In the trial the four new tests failed on the stylesheets of today and passed after the change, and all
152 tests of `tests/styles` passed.

There is no `live:` check: the colors painted in the window do not change, and the comparison of the
compiled CSS proves it for every rule.

## Comparison of the compiled CSS

NFR-2 asks the pull request to report it. Compile every stylesheet before and after, remove the
fallbacks of the three variables from both, and compare. Expected, from the trial: 29 stylesheets, 15
changed, 9 equal without the fallbacks, 6 with the same declarations in another order, in the six
floating surfaces only.

## Risks

| Risk | Mitigation |
|---|---|
| A name without `#{}` in a custom property loses the color without an error | AC-2 looks for the names in the compiled CSS |
| Marea ([082](../082-address-edit-popup/spec.md), [119](../119-address-bar-icons/spec.md)) changes `address-actions.scss` too | Q-2, as changed on 2026-12-30: this one is merged first, and Marea uses the new names |
| Another branch adds a color by hand meanwhile | AC-1 fails on it |
| A theme color is missing in the window, and a panel of today with a dark fallback becomes light | Accepted with Q-1: background and ink now change together, so the text stays readable |
