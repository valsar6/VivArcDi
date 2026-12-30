# 123 Theme colors and shared surfaces in tokens

| | |
|---|---|
| Status | Implemented |
| Phase | 3 |
| Owner | Tore |
| Approved | Tore, 2026-12-30 (in chat: "approvo la 123"): Q-1 and Q-2 as proposed. Q-3, opened after that by a measurement, as proposed on the same day, with the design |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

[122](../122-type-and-shadow-tokens/spec.md) gave text sizes and shadows one place each. The colors
of the Vivaldi theme do not have one yet: 24 stylesheets name the theme variables by hand, with
fallbacks that contradict each other, and repeat the same tint formula, focus ring and floating
surface. This spec gives each of them one definition in the design system, without changing how
VivArcDi looks.

## User stories

- **US-1.** As a user, I want every VivArcDi surface to take its colors from the same source, so that no panel looks different from the others when a theme leaves a color out.
- **US-2.** As a contributor, I want to write "ink at this tint", "focus ring" or "floating surface" by name, so that a new panel matches the others without copying them.

## Expected behavior

Nothing visible changes. Under any Vivaldi theme the colors, rings and surfaces are painted as
today. Only the fallback, the color used when the theme does not define a variable, becomes the same
everywhere. The Settings page is the exception: its fallbacks are the colors it paints, so it keeps
them ([Q-3](#open-questions)).

## Measured on 2026-12-30

On `origin/main` at `089b4700`, in `src/styles`:

| Pattern | Today |
|---|---|
| `--colorFg` | 84 uses, 4 fallbacks: `#212121` (46), `#fff` (26), `inherit` (11), `#1a1a1a` (1) |
| `--colorBg` | 17 uses, 4 fallbacks: `#fff`, by token or by hand (9), `#222` (6), `#f4f4f6` (1), none (1) |
| `--colorHighlightBg` | 39 uses, 4 fallbacks: `#3159ab` (21), `currentcolor` (11), `#4c8bf5` (6), `auto` (1) |
| A theme color mixed into transparent | 59 hand-written `color-mix` expressions of ink or highlight |
| 2px focus ring in the highlight color | 10 rules in 6 stylesheets, with 3 names for the 2px |
| Floating surface: fixed, theme background and ink, radius, shadow | 6 rules: menu, repository editor, Archive, folder preview, space theme panel, icon picker |

The fallbacks disagree in kind: `#222` with `#fff` is a dark panel, `#fff` with `#212121` a light one.
Vivaldi sets the variables on `#browser` ([120](../120-vivaldi-skin/design.md)), so in the window
they are only a safety net.

**The Settings page gets no theme variable.** It is a document of its own, without `#browser`. A probe
in the live lab (GitHub run 52741793939, Vivaldi 8.3.4191.69, payload 0.122.1) read all of
`--colorFg`, `--colorBg`, `--colorBgIntense`, `--colorHighlightBg` and `--colorBorder` as empty there,
while `#browser` had them. The page paints its fallbacks: text `#1a1a1a` on `#f4f4f6`. The light
fallbacks of Q-1 would turn its background white, the color of its cards.

A trial on a copy of the stylesheets made the whole change, with the Settings page as in Q-3. Of 29
compiled files 15 changed: 9 only in fallbacks, 6 also in the order of declarations that do not
override each other. The compiled Settings page was identical.

## Requirements

### Functional

- **FR-1.** `_tokens.scss` SHALL define the theme ink, surface and highlight once each, with one
  fallback each (Q-1), and no other stylesheet SHALL name `--colorFg`, `--colorBg` or
  `--colorHighlightBg`, except `settings-page.scss` (Q-3).
- **FR-2.** `_tokens.scss` SHALL define one function that mixes the ink into transparent and one that
  mixes the highlight into transparent, each taking the tint, and every such mix SHALL use them, except in
  `settings-page.scss` (Q-3).
- **FR-3.** THE design system SHALL define one focus ring, 2px in the highlight color, taking the
  offset, and every focus ring in the highlight color SHALL use it with the offset it has today.
- **FR-4.** THE design system SHALL define one floating surface, taking the radius and the shadow, and
  the six surfaces measured above SHALL use it.

### Non-functional

- **NFR-1.** The change is styles, tokens and their tests only: no module, option, runtime code or
  behavior changes.
- **NFR-2.** The compiled CSS SHALL differ from the one before only in the fallbacks of the three
  variables and in the order of declarations that do not override each other. The pull request reports
  the comparison.
- **NFR-3.** Component tokens keep their names, as in 122 (Q-3 of that spec).

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | NO stylesheet in `src/styles` apart from `_tokens.scss` and `settings-page.scss` SHALL name `--colorFg`, `--colorBg` or `--colorHighlightBg`. | auto: `only the tokens name the theme colors` |
| AC-2 | EVERY compiled use of `--colorFg`, `--colorBg` and `--colorHighlightBg` SHALL carry the one fallback of its color, except in `settings-page.css`. | auto: `each theme color has one fallback` |
| AC-3 | EVERY focus ring in the highlight color SHALL compile to a 2px solid ring and keep the offset it has today. | auto: `every highlight focus ring comes from the shared ring` |
| AC-4 | THE menu, the repository editor, the Archive, the folder preview, the space theme panel and the icon picker SHALL compile to the theme background and ink, with the radius and the elevation they have today. | auto: `the floating panels share one surface` |

## Out of scope

- **The tint values.** Sixteen percentages are in use and some are neighbors (6, 7 and 8%; 14, 15 and
  16%). Merging them changes what is painted, so it needs its own decision.
- **The search list of the Archive and the folder preview.** The two are almost the same stylesheet,
  but they are only two. Extract it when a third panel needs it.
- The site controls panel ring and tints, the sidebar palettes and the Little Arc bar: they use their
  own colors on purpose.
- The connect panel, the toast and the dialog as floating surfaces: two are translucent, one is modal.
- Spacing, radii, icon sizes and font weights.
- **Bringing the theme colors to the Settings page.** AC-7 of [075](../075-settings-page/spec.md) asks
  for Vivaldi's dark colors under a dark theme, and its test reads only the stylesheet. The
  measurement above means the page stays light. That is a defect of 075, for its own fix.

## Open questions

- [x] **Q-1. The fallbacks.** Proposal: the light ones most stylesheets already use, ink `#212121`,
  surface `#fff`, highlight `#3159ab`, for the Settings page too. Alternative: the dark ones, `#fff`
  on `#222`, which the older panels use.
  Answered (Tore, 2026-12-30): the light ones, as proposed. Q-3 reopens only the Settings page.
- [x] **Q-2. Order with the Marea address panel** (pull request #729, specs 082 and 119). Both touch
  `address-actions.scss`. Proposal: this one waits until the code of Marea is merged. Alternative:
  this one first, and Marea is written with the new names.
  Answered (Tore, 2026-12-30): after the code of Marea is merged, as proposed.
  Changed (Tore, 2026-12-30, in chat: "si, riparti"): this one first, because Marea has an approved spec
  and no design yet. Marea is written with the new names.
- [x] **Q-3. The Settings page.** Q-1 was answered before the measurement showed that this page paints
  its fallbacks. Proposal: the page keeps its own three colors and their tints, and takes only the
  shared focus ring, in its own highlight, so it looks exactly as today. Alternative: it takes the
  light fallbacks too; its background becomes white like its cards, its text a little lighter and its
  highlight a darker blue.
  Answered (Tore, 2026-12-30): the page keeps its own colors, as proposed.
  Note of 2026-12-30: [124](../124-settings-gallery/spec.md) has since given the page the colors of its
  window through its own `--page-*` properties. It names no theme color any more, so the exceptions for
  `settings-page.scss` have nothing left to except.

## References

- [120 Vivaldi theme skin and a readable sidebar](../120-vivaldi-skin/spec.md): the theme variables
  and where Vivaldi sets them.
- [122 Text sizes and shadows in tokens](../122-type-and-shadow-tokens/spec.md): the same step for
  text sizes and shadows.
