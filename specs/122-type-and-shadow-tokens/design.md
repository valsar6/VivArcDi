# 122 Text sizes and shadows in tokens: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-28 (in chat: "approvo tutte, procedi con le implementazioni mancanti") |

It says **how**; the spec says **what**. File references are those of `f21ebe06` (0.119.0).

## Approach

`_tokens.scss` gains two scales at its top, below `@forward 'vivaldi'`: the **type scale** of
`$text-*` tokens, and the **elevation scale** of `$elevation-1` to `$elevation-6`, produced by one
`elevation($level, $color: null)` function from the shared `$arc-shadow-edge` layer and one ambient
layer. Existing component tokens keep their names and become aliases of a scale token (Q-3), so the
stylesheets that already name a token do not change; a stylesheet that repeats a raw size or shadow
takes the scale token instead. No module, option, runtime code, config or user-visible text changes
(NFR-1).

The six levels are the values approved in Q-2. The surface-to-level mapping follows FR-4, with the
one merge six ordered levels force: the connect panel and site controls share `$elevation-4` with the
preview and the picker (the spec's Q-2 lists the same four surfaces at that level, and a seven-tier
FR-4 needs seven levels). The inline editor sits at `$elevation-3` with the menu, address panel and
toast, as FR-4 places it above the tooltip group; this differs from the parenthetical under
`$elevation-2` in Q-2, which is reported as a contradiction in the delivery report. The raw shadows of
the little-arc button, the settings popover and the theme handle are not named in Q-2; the mapping
assigns each the nearest level by its role.

## Scales

### Type scale

| Token | Value | Used by |
|---|---|---|
| `$text-hidden` | `0` | hidden label of the compact new-tab row (`compact-tab-bar.scss` line 38) |
| `$text-3xs` | `10px` | Live label (was 9px), glyphs that are text |
| `$text-2xs` | `11px` | headings, captions, subtitles |
| `$text-xs` | `12px` | buttons, kbd, small status text |
| `$text-base` | `13px` | body text, dialog text and toast (were 12.5px) |
| `$text-md` | `14px` | rows, space icons, Peek buttons |
| `$text-lg` | `15px` | tile letters, dialog title, command-bar rows |
| `$text-xl` | `16px` | the add-space glyph |
| `$text-2xl` | `17px` | Settings page heading |
| `$text-3xl` | `18px` | tile icon glyph, connect glyph, address-action close glyph |
| `$text-4xl` | `20px` | command-bar field, picker cells |

`$text-hidden: 0` is a scale token so that no stylesheet writes a raw `font-size`; it hides a label
without removing it from the layout or the accessibility tree, as today.

`$folders-icon-glyph-size: 12.8px` is an **icon dimension**, not a text size: it replaces the
`font-size: $folders-icon-size * 0.8` that only sizes the SVG in `.vivarcdi-folders-icon`
(`folders.scss` lines 95-105). The stylesheet sizes `> svg` directly with `width` and `height` and
writes no `font-size`; an emoji icon in the same slot inherits the row's `$text-base` (13px) instead
of 12.8px, a 0.2px change.

### Component font tokens in `_tokens.scss`

Each component token keeps its name and its line, and its value becomes an alias:

| Token | Today | After |
|---|---|---|
| `$letter-size` | `15px` | `$text-lg` |
| `$row-font-size` | `14px` | `$text-md` |
| `$header-font-size` | `13px` | `$text-base` |
| `$little-arc-font-size` | `13px` | `$text-base` |
| `$little-arc-kbd-size` | `12px` | `$text-xs` |
| `$command-bar-field-font` | `20px` | `$text-4xl` |
| `$command-bar-row-font` | `15px` | `$text-lg` |
| `$bottom-menu-font-size` | `13px` | `$text-base` |
| `$bottom-menu-heading-size` | `11px` | `$text-2xs` |
| `$dialog-title-size` | `15px` | `$text-lg` |
| `$dialog-text-size` | `12.5px` | `$text-base` (AC-4) |
| `$picker-cell-font-size` | `20px` | `$text-4xl` |
| `$picker-heading-font-size` | `11px` | `$text-2xs` |
| `$live-label-font-size` | `9px` | `$text-3xs` (AC-4) |
| `$connect-header-font-size` | `13px` | `$text-base` |
| `$connect-help-font-size` | `12px` | `$text-xs` |
| `$connect-char-font-size` | `18px` | `$text-3xl` |
| `$connect-status-font-size` | `12px` | `$text-xs` |
| `$connect-button-font-size` | `13px` | `$text-base` |
| `$toast-font-size` | `12.5px` | `$text-base` (AC-4) |
| `$subtitle-font-size` | `11px` | `$text-2xs` |
| `$site-controls-font-size` | `13px` | `$text-base` |
| `$site-controls-secondary-font-size` | `12px` | `$text-xs` |
| `$site-controls-small-font-size` | `11px` | `$text-2xs` |

### Elevation levels

The shared edge layer keeps its name and value and moves to the top of `_tokens.scss`:

```scss
$arc-shadow-edge: 0 0 0 1px rgb(0 0 0 / 6%), 0 1px 2px rgb(0 0 0 / 10%);
```

The function takes a level and an optional ambient color. Without a color it uses the shade of the
level; any tinted shadow (`color-mix` in `--colorFg` or `$soft`) passes its color so the color stays
the same as today while the geometry comes from the scale. No deprecated Sass `if()` is used.

```scss
@function elevation($level, $color: null) {
  $shade: $color;
  @if $shade == null {
    @if $level == 1 {
      $shade: rgb(0 0 0 / 12%);
    } @else if $level >= 2 and $level <= 4 {
      $shade: rgb(40 30 60 / 12%);
    } @else if $level == 5 {
      $shade: rgb(0 0 0 / 35%);
    } @else if $level == 6 {
      $shade: rgb(0 0 0 / 45%);
    } @else {
      @error 'Unknown elevation level: #{$level}';
    }
  }
  @if $level == 1 {
    @return 0 1px 2px $shade;
  } @else if $level == 2 {
    @return #{$arc-shadow-edge}, 0 4px 12px $shade;
  } @else if $level == 3 {
    @return #{$arc-shadow-edge}, 0 8px 20px $shade;
  } @else if $level == 4 {
    @return #{$arc-shadow-edge}, 0 12px 32px $shade;
  } @else if $level == 5 {
    @return 0 16px 40px $shade;
  } @else if $level == 6 {
    @return 0 24px 64px $shade;
  }
  @error 'Unknown elevation level: #{$level}';
}

$elevation-1: elevation(1);
$elevation-2: elevation(2);
$elevation-3: elevation(3);
$elevation-4: elevation(4);
$elevation-5: elevation(5);
$elevation-6: elevation(6);
```

| Level | Value | Compiled ambient |
|---|---|---|
| `$elevation-1` | `0 1px 2px rgb(0 0 0 / 12%)` | `rgba(0, 0, 0, 0.12)` |
| `$elevation-2` | `$arc-shadow-edge, 0 4px 12px rgb(40 30 60 / 12%)` | `rgba(40, 30, 60, 0.12)` |
| `$elevation-3` | `$arc-shadow-edge, 0 8px 20px rgb(40 30 60 / 12%)` | `rgba(40, 30, 60, 0.12)` |
| `$elevation-4` | `$arc-shadow-edge, 0 12px 32px rgb(40 30 60 / 12%)` | `rgba(40, 30, 60, 0.12)` |
| `$elevation-5` | `0 16px 40px rgb(0 0 0 / 35%)` | `rgba(0, 0, 0, 0.35)` |
| `$elevation-6` | `0 24px 64px rgb(0 0 0 / 45%)` | `rgba(0, 0, 0, 0.45)` |

FR-3 describes a level as an edge layer and an ambient layer; levels 1, 5 and 6 are the single
ambient layers Q-2 approved, and levels 2, 3 and 4 carry the shared edge. The Q-2 values are
implemented exactly.

### Component shadow tokens in `_tokens.scss`

| Token | Today | After |
|---|---|---|
| `$pill-shadow` | `0 1px 2px rgb(0 0 0 / 12%)` | `$elevation-1` |
| `$little-arc-button-shadow` | `0 0 0 0.5px rgb(0 0 0 / 8%)` | `$elevation-1` |
| `$drag-pill-shadow` | `0 6px 18px rgb(0 0 0 / 22%)` | `$elevation-2` |
| `$menu-shadow` | `0 8px 24px rgb(0 0 0 / 30%)` | `$elevation-3` |
| `$address-panel-shadow` | `0 8px 24px color-mix(in srgb, var(--colorFg, #{$ink-fallback}) 24%, transparent)` | `elevation(3, color-mix(in srgb, var(--colorFg, #{$ink-fallback}) 24%, transparent))` |
| `$inline-editor-shadow` | `#{$arc-shadow-edge}, 0 4px 12px rgb(40 30 60 / 12%)` | `$elevation-3` |
| `$toast-shadow` | `#{$arc-shadow-edge}, 0 8px 20px rgb(40 30 60 / 12%)` | `$elevation-3` |
| `$connect-panel-shadow` | `#{$arc-shadow-edge}, 0 12px 32px rgb(40 30 60 / 12%)` | `$elevation-4` |
| `$site-controls-shadow` | `0 1px 2px rgb(20 24 30 / 10%), 0 12px 32px rgb(20 24 30 / 28%)` | `$elevation-4` |
| `$preview-shadow` | `0 12px 32px rgb(0 0 0 / 35%)` | `$elevation-4` |
| `$picker-shadow` | `0 12px 32px rgb(0 0 0 / 35%)` | `$elevation-4` |
| `$dialog-shadow` | `0 16px 40px rgb(0 0 0 / 35%)` | `$elevation-5` |
| `$command-bar-shadow` | `0 18px 50px rgb(0 0 0 / 28%), 0 0 0 0.5px rgb(0 0 0 / 25%)` | `$elevation-6` |
| `$peek-shadow` | `0 24px 64px rgb(0 0 0 / 45%)` | `$elevation-6` |
| `$arc-shadow-edge` | `0 0 0 1px rgb(0 0 0 / 6%), 0 1px 2px rgb(0 0 0 / 10%)` | kept, moved to the top, read only by `elevation()` |

## Components

Only stylesheets change; no TypeScript or config file changes.

| File | Responsibility | Change |
|---|---|---|
| `src/styles/_tokens.scss` | The two scales, the `elevation()` function, component aliases, `$folders-icon-glyph-size`, `$arc-shadow-edge` moved to the top | Changed |
| `src/styles/address-actions.scss` | Raw 18px close glyph at line 195 | Changed |
| `src/styles/compact-tab-bar.scss` | Raw `font-size: 0` at line 38 | Changed |
| `src/styles/favorites.scss` | Raw tile-glyph size and tooltip size; raw highlighted-tile and tooltip shadows; local `$tile-symbol-scale` removed | Changed |
| `src/styles/folder-preview.scss` | Raw 13px and 11px text at lines 20 and 85 | Changed |
| `src/styles/folders.scss` | Raw 13px and 11px text; SVG glyph sized with `$folders-icon-glyph-size` instead of a computed `font-size` | Changed |
| `src/styles/incognito.scss` | Raw 13px and 12px text | Changed |
| `src/styles/peek.scss` | Raw 14px text at line 50 | Changed |
| `src/styles/settings-button.scss` | Local `$popover-status-size` alias, raw 13px text, local `$popover-shadow` at level 3 | Changed |
| `src/styles/settings-page.scss` | Local `$heading-size` alias, two `font:` shorthands, raw 11px and 12px text, switch knob at level 1 with `$soft` | Changed |
| `src/styles/site-controls.scss` | Drop the `--vivarcdi-panel-shadow` custom property and use `$site-controls-shadow` in the rule | Changed |
| `src/styles/space-header.scss` | Raw 13px, 14px, 11px and 16px text | Changed |
| `src/styles/space-theme.scss` | Raw 13px text; raw theme-handle shadow at level 1 | Changed |
| `src/styles/today.scss` | Raw 13px, 12px and 11px text | Changed |
| `tests/styles/Tokens.test.ts` | The four AC tests of both scales | New |
| `tests/styles/SidebarLook.test.ts` | Expected `$pill-shadow` value is the alias | Changed |
| `tests/styles/SiteControls.test.ts` | The literal-color check ignores `box-shadow` declarations, whose neutral edge comes from the elevation scale | Added during T2 |
| `tests/styles/settings-button.test.ts` | The literal-color check ignores `box-shadow` declarations, whose neutral edge comes from the elevation scale | Added during T2 |

`dialog.scss`, `toast.scss`, `live-folders.scss`, `base.scss`, `little-arc.scss`, `sidebar-look.scss`,
`single-column.scss`, `icon-picker.scss`, `inline-editor.scss`, `drag-split.scss`,
`workspace-label.scss` and the other stylesheets already name a token and do not change.

## Rules

### The type scale (FR-1, FR-2, AC-1, AC-4)

- `_tokens.scss` defines the scale at the top, in the order `$text-hidden`, `$text-3xs` to
  `$text-4xl`; the scale is the only place where a text size in px is written for text.
- Every component token in the table above becomes an alias of one `$text-*` token, at its line.
  `$dialog-text-size` and `$toast-font-size` alias `$text-base` (13px), and `$live-label-font-size`
  aliases `$text-3xs` (10px), which makes AC-4.
- Raw text sizes in the stylesheets become scale tokens:

| File and line | Today | After |
|---|---|---|
| `address-actions.scss:195` | `font-size: 18px;` | `font-size: $text-3xl;` |
| `compact-tab-bar.scss:38` | `font-size: 0;` | `font-size: $text-hidden;` |
| `favorites.scss:250` | `font-size: $tile-icon-size * $tile-symbol-scale;` | `font-size: $text-3xl;` (remove `$tile-symbol-scale` at line 240) |
| `favorites.scss:272` | `font-size: 12px;` | `font-size: $text-xs;` |
| `folders.scss:13` | `font-size: 13px;` | `font-size: $text-base;` |
| `folders.scss:98` | `font-size: $folders-icon-size * 0.8;` | remove; size `> svg` at lines 102-103 with `width: $folders-icon-glyph-size; height: $folders-icon-glyph-size;` |
| `folders.scss:111` | `font-size: 11px;` | `font-size: $text-2xs;` |
| `folder-preview.scss:20` | `font-size: 13px;` | `font-size: $text-base;` |
| `folder-preview.scss:85` | `font-size: 11px;` | `font-size: $text-2xs;` |
| `incognito.scss:25` | `font-size: 13px;` | `font-size: $text-base;` |
| `incognito.scss:43` | `font-size: 12px;` | `font-size: $text-xs;` |
| `incognito.scss:73` | `font-size: 13px;` | `font-size: $text-base;` |
| `peek.scss:50` | `font-size: 14px;` | `font-size: $text-md;` |
| `settings-button.scss:32` | `$popover-status-size: 12px;` | `$popover-status-size: $text-xs;` |
| `settings-button.scss:170` | `font-size: 13px;` | `font-size: $text-base;` |
| `settings-page.scss:33` | `$heading-size: 17px;` | `$heading-size: tokens.$text-2xl;` |
| `settings-page.scss:53` | `font: 13px/1.5 system-ui, sans-serif;` | `font: #{tokens.$text-base}/1.5 system-ui, sans-serif;` |
| `settings-page.scss:109` | `font-size: 11px;` | `font-size: tokens.$text-2xs;` |
| `settings-page.scss:142` | `font-size: 12px;` | `font-size: tokens.$text-xs;` |
| `settings-page.scss:305` | `font-size: 12px;` | `font-size: tokens.$text-xs;` |
| `settings-page.scss:409` | `font: 12px/1.5 ui-monospace, monospace;` | `font: #{tokens.$text-xs}/1.5 ui-monospace, monospace;` |
| `space-header.scss:16` | `font-size: 13px;` | `font-size: $text-base;` |
| `space-header.scss:56` | `font-size: 14px;` | `font-size: $text-md;` |
| `space-header.scss:62` | `font-size: 11px;` | `font-size: $text-2xs;` |
| `space-header.scss:83` | `font-size: 16px;` | `font-size: $text-xl;` |
| `space-theme.scss:48` | `font-size: 13px;` | `font-size: $text-base;` |
| `today.scss:35` | `font-size: 13px;` | `font-size: $text-base;` |
| `today.scss:56` | `font-size: 12px;` | `font-size: $text-xs;` |
| `today.scss:83` | `font-size: 11px;` | `font-size: $text-2xs;` |
| `today.scss:135` | `font-size: 11px;` | `font-size: $text-2xs;` |
| `today.scss:196` | `font-size: 11px;` | `font-size: $text-2xs;` |

`settings-page.scss` imports the module with `@use 'tokens';` and writes `tokens.$text-*`,
`tokens.$text-2xl`, `tokens.elevation(...)`; every other stylesheet imports `@use 'tokens' as *;` and
writes the bare names.

### The elevation scale (FR-3, FR-4, AC-2, AC-3)

- `_tokens.scss` defines `$arc-shadow-edge`, `elevation()`, and `$elevation-1` to `$elevation-6` at
  the top, in that order. The function returns one of the exact Q-2 values; the tinted call
  `elevation($level, $color)` replaces only the ambient shade and keeps the same geometry and edge.
- Every shadow token in `_tokens.scss` that is not `$elevation-*` or `$arc-shadow-edge` resolves to
  a level, directly or through `elevation(N, ...)`.
- Raw shadows and the site-controls custom property become level references:

| File and line | Surface | Today | After |
|---|---|---|---|
| `favorites.scss:71` | highlighted tile wrapper | `box-shadow: 0 1px 3px rgb(0 0 0 / 18%);` | `box-shadow: $elevation-2;` |
| `favorites.scss:270` | tile-name tooltip | `box-shadow: 0 2px 8px rgb(0 0 0 / 35%);` | `box-shadow: $elevation-2;` |
| `settings-button.scss:168` | wave popover | `box-shadow: 0 8px 24px color-mix(in srgb, var(--colorFg, #{$ink-fallback}) $popover-shadow-tint, transparent);` | local `$popover-shadow: elevation(3, color-mix(in srgb, var(--colorFg, #{$ink-fallback}) $popover-shadow-tint, transparent));` below line 39, and `box-shadow: $popover-shadow;` |
| `settings-page.scss:230` | switch knob | `box-shadow: 0 1px 2px $soft;` | `box-shadow: tokens.elevation(1, $soft);` |
| `space-theme.scss:124` | theme handle | `box-shadow: 0 1px 4px rgb(0 0 0 / 45%);` | `box-shadow: $elevation-1;` |
| `site-controls.scss:22,38` | site controls panel | `--vivarcdi-panel-shadow: #{$site-controls-shadow};` and `box-shadow: var(--vivarcdi-panel-shadow);` | remove the custom property; `box-shadow: $site-controls-shadow;` |

- The color-mix expressions of `$address-panel-shadow`, the settings popover and the switch knob
  keep their percentages and variables; only the geometry and edge come from the level.
- Three kinds of `box-shadow` stay as they are, as the spec's Expected behavior says: `none`
  (`sidebar-look.scss:73`), an `inset` ring (`folders.scss:51,55`, `space-theme.scss:178`) and the
  highlighted-tile glow built from `--colorHighlightBg` (`favorites.scss:187-189`).

### Surface to level

| Level | Surfaces | Where |
|---|---|---|
| `$elevation-1` | pill | `$pill-shadow` (used at `sidebar-look.scss:82,188,207`) |
| | little-arc keep-pill button | `$little-arc-button-shadow` (`little-arc.scss:184`) |
| | switch knob | `tokens.elevation(1, $soft)` (`settings-page.scss:230`) |
| | theme handle | `$elevation-1` (`space-theme.scss:124`) |
| `$elevation-2` | tooltip | `$elevation-2` (`favorites.scss:270`) |
| | drag pill | `$drag-pill-shadow` (`base.scss:36`) |
| | highlighted tile | `$elevation-2` (`favorites.scss:71`) |
| `$elevation-3` | menu | `$menu-shadow` (`base.scss:72`, `live-folders.scss:83`, `single-column.scss:77`) |
| | address panel | `$address-panel-shadow` (`address-actions.scss:116`) |
| | inline editor | `$inline-editor-shadow` (`inline-editor.scss:13`) |
| | toast | `$toast-shadow` (`toast.scss:27`) |
| | wave popover | local `$popover-shadow` (`settings-button.scss:168`) |
| `$elevation-4` | connect panel | `$connect-panel-shadow` (`live-folders.scss:143`) |
| | site controls | `$site-controls-shadow` (`site-controls.scss:38`) |
| | folder preview, Today archive, theme panel | `$preview-shadow` (`folder-preview.scss:18`, `today.scss:33`, `space-theme.scss:46`) |
| | icon picker | `$picker-shadow` (`icon-picker.scss:15`) |
| `$elevation-5` | dialog | `$dialog-shadow` (`dialog.scss:23`) |
| `$elevation-6` | command bar | `$command-bar-shadow` (`little-arc.scss:230`) |
| | Peek | `$peek-shadow` (`peek.scss:27`) |

The order of the levels is the FR-4 order; where FR-4 has a level of its own, the surface is above
the previous group. The preview and picker share level 4 with the connect panel and site controls:
with six levels the next level, 5, is the dialog, and FR-4 requires the dialog above them.

### Tests

A new test file `tests/styles/Tokens.test.ts` holds the four `auto:` tests, one per acceptance
criterion. It reads `src/styles/_tokens.scss` and every `src/styles/*.scss` with `readFileSync`, and
uses `sass.compile` or `sass.compileString(..., { loadPaths: [STYLES] })` to check compiled values.

- **`every text size comes from the type scale`** (AC-1). Checks the eleven type-scale definitions
  and their values, and that neither `12.5px` nor `9px` remains in `_tokens.scss` or in any stylesheet
  as a `font-size`. It scans every stylesheet except `_tokens.scss` for `font-size:` declarations and
  for `font:` shorthands other than `inherit`; each value must be a `$text-*`/`tokens.$text-*`
  reference or a local alias that resolves to one. The aliases in `_tokens.scss` and the two local
  aliases (`$popover-status-size` and `$heading-size`) are checked by name; `$tile-symbol-scale` is
  removed; `font:` shorthands must interpolate a scale token and contain no raw px size.
- **`every shadow comes from the elevation scale`** (AC-2). Scans all `box-shadow:` declarations in
  `src/styles/*.scss` except `_tokens.scss` (the regex spans newlines, so the glow is matched once),
  allows `none`, a value starting with `inset`, or a value containing `var(--colorHighlightBg`, and
  requires every other value to resolve through `_tokens.scss` or a stylesheet-local alias to
  `$elevation-N` or `elevation(N, ...)` / `tokens.elevation(N, ...)`. It also asserts the six
  `$elevation-N` definitions compile to the Q-2 values and that `site-controls.scss` no longer uses
  `--vivarcdi-panel-shadow`.
- **`the elevation scale keeps the depth order of the surfaces`** (AC-3). Compiles the six levels
  through `sass.compileString` and checks their ambient blur values are strictly increasing
  (`2, 12, 20, 32, 40, 64`) and their values equal Q-2. Checks each component token and the surface
  rules of the table above sit at the mapped level: `$inline-editor-shadow` at 3, `$preview-shadow`
  and `$picker-shadow` at 4, `$little-arc-button-shadow` at 1, the raw highlighted tile and tooltip
  at 2, the popover at 3, the knob at 1 and the theme handle at 1. The FR-4 tiers map to non-decreasing
  levels 1, 2, 3, 4, 4, 5, 6.
- **`the dialog, the toast and the live label take the scale steps`** (AC-4). Checks
  `$dialog-text-size: $text-base;`, `$toast-font-size: $text-base;` and
  `$live-label-font-size: $text-3xs;` in `_tokens.scss`, compiles `dialog.scss`, `toast.scss` and
  `live-folders.scss`, and asserts the dialog text, toast and Live label rules compile to
  `font-size: 13px`, `font-size: 13px` and `font-size: 10px`, with no `12.5px` or `9px`.

Existing tests: `tests/styles/SidebarLook.test.ts` line 21 changes its expected value for
`$pill-shadow` from the raw shadow to `$elevation-1`; its compiled shadow assertions at lines 186
and 228-235 still see the same `0 1px 2px rgba(0, 0, 0, 0.12)` because `$elevation-1` compiles to
that value. `tests/styles/Today.test.ts` line 52 and `tests/styles/Folders.test.ts` line 63 still
pass because `$text-2xs` is 11px and `$folders-glyph-size` is unchanged.

## Acceptance criteria to checks

| AC | Test | Where |
|---|---|---|
| AC-1 | `every text size comes from the type scale` | `tests/styles/Tokens.test.ts` (new) |
| AC-2 | `every shadow comes from the elevation scale` | `tests/styles/Tokens.test.ts` (new) |
| AC-3 | `the elevation scale keeps the depth order of the surfaces` | `tests/styles/Tokens.test.ts` (new) |
| AC-4 | `the dialog, the toast and the live label take the scale steps` | `tests/styles/Tokens.test.ts` (new) |

All four criteria are `auto:`; no `live:` or `manual` check exists.

## Risks

| Risk | Mitigation |
|---|---|
| A raw `font-size` or `box-shadow` is missed in a stylesheet | The two whole-tree scans in `Tokens.test.ts` fail on any value outside the scales |
| A tinted shadow loses its `color-mix` color | `elevation(N, $color)` keeps the color; the address panel, popover and knob are asserted in AC-2 and AC-3 |
| Six levels cannot keep all seven FR-4 tiers distinct | Levels and mapping are the approved Q-2 values; the inline editor sits at 3 per FR-4 and the preview/picker share 4 with connect/site controls, recorded as a contradiction |
| The folder SVG glyph changes size | The SVG takes `$folders-icon-glyph-size: 12.8px` directly; only the emoji fallback moves 12.8px to 13px |
| A stylesheet uses `font:` shorthand and is missed by a `font-size` scan | AC-1 scans `font:` shorthands too and checks the two interpolated shorthands of `settings-page.scss` |
