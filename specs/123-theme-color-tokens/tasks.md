# 123 Theme colors and shared surfaces in tokens: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/theme-color-tokens` from `origin/main`, after the design is approved and before the code
of Marea (Q-2, as changed on 2026-12-30). It is a feature branch: minor bump. The checks are written red first. All four
criteria are `auto:` tests, so there is no live-lab task.

The tasks run in order: T2 uses the names of T1 and touches the same stylesheets.

- [x] **T1.** The colors and the tints of [design.md](design.md#definitions): read the line references
  again on the new base; add the three values, `$focus-ring-width`, `ink()` and `highlight()` to
  `_tokens.scss`; replace every use by the [rules](design.md#rules-for-the-replacements), with `#{}` in
  custom properties; leave `settings-page.scss` alone; remove `$paper-fallback`; add
  `tests/styles/ThemeColors.test.ts` with the tests of AC-1 and AC-2; update `isExemptShadow`,
  `FavoriteTiles.test.ts` and `ColumnScroll.test.ts`. Satisfies AC-1 and AC-2 (FR-1, FR-2, NFR-1,
  NFR-3). Done when `only the tokens name the theme colors`, `each theme color has one fallback` and
  all of `tests/styles` pass, and the compiled CSS differs only in fallbacks.
- [x] **T2.** The [focus ring](design.md#focus-rings) and the
  [floating surface](design.md#floating-surfaces): add `_focus-ring.scss` and `_floating-surface.scss`;
  use them in the ten rings and the six surfaces; remove `$address-outline-width`; update
  `shadowValues`; add the tests of AC-3 and AC-4. Satisfies AC-3 and AC-4 (FR-3, FR-4, NFR-1). Done when
  `every highlight focus ring comes from the shared ring`, `the floating panels share one surface` and
  all of `tests/styles` pass, and the compiled `settings-page.css` is identical to the one before.
- [x] **T3.** The [comparison](design.md#comparison-of-the-compiled-css) of the compiled CSS between
  the base and the branch, written in the pull request. Satisfies NFR-2. Done when every difference is a
  fallback or the order in one of the six floating surfaces.
- [x] **T4.** Docs and version: remove the 123 row from `docs/not-yet.md`, set the status to
  `Implemented` here, in the spec, in the design and in `specs/README.md`, add the `CHANGELOG.md` entry,
  bump `package.json` and `installer/vivarcdi/__init__.py`. Done when the pull request checks pass.
