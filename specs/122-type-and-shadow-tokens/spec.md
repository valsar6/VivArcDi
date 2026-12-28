# 122 Text sizes and shadows in tokens

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-28 (in chat: "approvo la 122"): every open question as proposed |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi's stylesheets set text sizes and shadows in several ways: named tokens in `_tokens.scss`,
raw pixel values inside the rules of a component, and shadows written where they are used. Ten text
sizes are in use, two of them outside any scale (12.5px and 9px), and twenty shadow expressions are
written as fifteen tokens and five raw values. This spec brings text sizes onto one small scale of tokens and
surfaces onto a small set of elevation tokens, so that a size or a shadow is chosen once and the
same kind of surface looks the same everywhere. It follows finding F6 of the design critique of
2026-12-28 and comes after [120](../120-vivaldi-skin/spec.md), which touches the same styles.

## User stories

- **US-1.** As a user, I want surfaces that float at the same level to cast the same shadow, so that the interface looks made of one piece.
- **US-2.** As a contributor, I want to pick a text size or a shadow from a short named scale, so that a new rule does not add another value.

## Expected behavior

Nothing visible changes on purpose, apart from the two text sizes outside the scale: 12.5px becomes
13px and 9px becomes 10px (Q-1). Every stylesheet takes its text sizes and its shadows from the tokens
of `_tokens.scss`, and a test fails when a stylesheet writes a raw font size or a raw shadow outside
the scale. Sizes and shadows that do not come from the scale stay as they are: an inset ring used as
a highlight, `none`, and the glow of a highlighted tile built from `--colorHighlightBg`.

## Measured on 2026-12-28

Text sizes in `src/styles` (raw literals outside `_tokens.scss`, and the named tokens):

| Value | Raw rules | Named tokens |
|---|---|---|
| 9px | – | `$live-label-font-size` |
| 10px | – | `$folders-glyph-size`, `$chevron-size` (glyphs, not text) |
| 11px | 10 | `$bottom-menu-heading-size`, `$picker-heading-font-size`, `$subtitle-font-size`, `$site-controls-small-font-size` |
| 12px | 8 | `$little-arc-kbd-size`, `$connect-help-font-size`, `$connect-status-font-size`, `$site-controls-secondary-font-size`, `$toast-glyph-size`, `$space-arrow-size` |
| 12.5px | – | `$dialog-text-size`, `$toast-font-size` |
| 13px | 14 | `$header-font-size`, `$little-arc-font-size`, `$bottom-menu-font-size`, `$connect-header-font-size`, `$connect-button-font-size`, `$site-controls-font-size` |
| 14px | 3 | `$row-font-size` |
| 15px | – | `$command-bar-row-font`, `$dialog-title-size`, `$letter-size` |
| 16px | 1 | – (glyph of the add-space button) |
| 18px | 1 | `$connect-char-font-size` |
| 20px | 1 | `$command-bar-field-font`, `$picker-cell-font-size` |

Shadows in `src/styles`: fifteen named tokens in `_tokens.scss` (`$pill-shadow`,
`$little-arc-button-shadow`, `$arc-shadow-edge`, `$toast-shadow`, `$connect-panel-shadow`,
`$inline-editor-shadow`, `$drag-pill-shadow`, `$menu-shadow`, `$address-panel-shadow`,
`$preview-shadow`, `$picker-shadow`, `$dialog-shadow`, `$command-bar-shadow`, `$peek-shadow`,
`$site-controls-shadow`) and five raw `box-shadow` values in rules (`favorites.scss` lines 71 and
270, `settings-button.scss` line 168, `settings-page.scss` line 230, `space-theme.scss` line 124). Three
of the tokens repeat the same two layers with different numbers and two of them (`$preview-shadow`,
`$picker-shadow`) hold the same value.

## Requirements

### Functional

- **FR-1.** `_tokens.scss` SHALL define one scale of text-size tokens, one per step, and every
  `font-size` in `src/styles/*.scss` SHALL take its value from a token of that scale. Component
  tokens that name a size for one place MAY stay as aliases of a scale token.
- **FR-2.** THE scale SHALL cover every text size in use. The two sizes that fit no step SHALL move
  to the nearest step: 12.5px becomes 13px and 9px becomes 10px (Q-1).
- **FR-3.** `_tokens.scss` SHALL define one scale of shadows as named elevation levels, built from one
  edge layer and one ambient layer, and every `box-shadow` in `src/styles/*.scss` SHALL name a level,
  apart from `none` and an inset ring used as a highlight (Q-2).
- **FR-4.** THE replacement of shadows SHALL keep the depth order: the pill and a switch knob the
  lowest level; tooltips, the drag pill and a highlighted tile above it; the menu, the address panel,
  the inline editor and the toast above those; the connect panel and site controls above those; the
  preview and the picker above those; the dialog above them; the command bar and Peek the highest.

### Non-functional

- **NFR-1.** The change is styles and tokens only: no module, option, runtime code or behaviour
  changes.
- **NFR-2.** Apart from the two text sizes of FR-2, the painted text sizes stay the same in px, so no
  layout moves.
- **NFR-3.** Works on macOS, Debian and Windows, light and dark, with every theme and skin.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | EVERY `font-size` in `src/styles/*.scss` SHALL take its value from a token of the text-size scale, and the scale SHALL have no value of 12.5px or 9px. | auto: `every text size comes from the type scale` |
| AC-2 | EVERY `box-shadow` in `src/styles/*.scss` SHALL name an elevation token, apart from `none` and an inset highlight ring. | auto: `every shadow comes from the elevation scale` |
| AC-3 | THE elevation tokens SHALL keep the depth order of FR-4. | auto: `the elevation scale keeps the depth order of the surfaces` |
| AC-4 | THE text of the dialog and the toast SHALL be 13px and the Live label SHALL be 10px. | auto: `the dialog, the toast and the live label take the scale steps` |

## Out of scope

- Other dimensions: spacing, radii, icon sizes and border widths. They stay as they are.
- The colors of the shadows and a light or dark pair of shadow tokens; shadows keep their color
  through `color-mix` where they already use it.
- The small style changes of [005](../005-little-arc/spec.md) and the selection of the command bar.

## Open questions

- [x] **Q-1. The two sizes outside the scale.** Proposal: 12.5px (dialog text and toast) becomes
  13px (`$text-base`), and 9px (the Live label) becomes 10px (`$text-3xs`). Alternative: 12.5px to
  12px and 9px to 11px. The first keeps the dialog and the toast where they are within half a pixel.
  Answered (Tore, 2026-12-28): 12.5px becomes 13px (`$text-base`) and 9px becomes 10px (`$text-3xs`).
- [x] **Q-2. The elevation levels.** Proposal, from the tokens of today: `$elevation-1`
  `0 1px 2px rgb(0 0 0 / 12%)` (pill, switch knob); `$elevation-2` `$arc-shadow-edge, 0 4px 12px
  rgb(40 30 60 / 12%)` (inline editor, tooltip, drag pill, highlighted tile); `$elevation-3`
  `$arc-shadow-edge, 0 8px 20px rgb(40 30 60 / 12%)` (menu, address panel, toast); `$elevation-4`
  `$arc-shadow-edge, 0 12px 32px rgb(40 30 60 / 12%)` (connect panel, site controls, preview,
  picker); `$elevation-5` `0 16px 40px rgb(0 0 0 / 35%)` (dialog); `$elevation-6`
  `0 24px 64px rgb(0 0 0 / 45%)` (command bar, Peek). The mapping of the surfaces to the levels is
  the proposal of FR-4; the numbers follow the tokens already in use, so most surfaces keep their
  shadow.
  Answered (Tore, 2026-12-28): the six levels `$elevation-1` to `$elevation-6` as proposed; the
  mapping of the surfaces to the levels follows FR-4, as proposed.
- [x] **Q-3. Component tokens.** Proposal: the component tokens keep their names as aliases of the
  scale (`$row-font-size: $text-md`, `$dialog-text-size: $text-base`), so the styles that name them
  do not change; the scale is the only place where a number is written.
  Answered (Tore, 2026-12-28): component tokens keep their names as aliases of the scale tokens.

## References

- Design critique of 2026-12-28, finding F6: 12.5px and 9px sizes and many shadow values.
- [028 Arc sidebar look](../028-arc-sidebar-look/spec.md), [029 Arc Light theme](../029-arc-light-theme/spec.md),
  [075 Settings page](../075-settings-page/spec.md), [096 Site controls panel](../096-site-controls-panel/spec.md):
  the styles that `_tokens.scss` serves.
- [120 Vivaldi theme skin and a readable sidebar](../120-vivaldi-skin/spec.md): the other style change of the same day.
