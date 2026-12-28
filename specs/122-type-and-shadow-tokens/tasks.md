# 122 Text sizes and shadows in tokens: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/type-and-shadow-tokens` from `origin/main`, after the design is approved (a feature:
minor bump). The checks are written red first. All four criteria are `auto:` tests; there is no
`live:` scenario and no `manual` criterion, so there is no live-lab task and no manual checklist.

Order: **T1** runs alone from the base commit of this design. **T2** runs alone after T1, because it
adds to `_tokens.scss` and to the same new test file and touches four stylesheets T1 also changed.
**T3** (docs and version, owned by the lead) touches only docs, `specs/README.md`, `package.json` and
`installer/vivarcdi/__init__.py`, so it can run beside T1 or T2 from the same base commit.

- [x] **T1.** The type scale and the text-size replacements of [design.md](design.md#the-type-scale-fr-1-fr-2-ac-1-ac-4):
  add `$text-hidden`, `$text-3xs` to `$text-4xl` and `$folders-icon-glyph-size` to `_tokens.scss`
  and turn every component font token into an alias; replace every raw `font-size` and the two raw
  `font:` shorthands in the stylesheets of the design's table (including the direct SVG size in
  `folders.scss` and the local aliases in `settings-button.scss` and `settings-page.scss`); add
  `tests/styles/Tokens.test.ts` with the AC-1 and AC-4 tests. Satisfies AC-1 and AC-4 (FR-1, FR-2,
  NFR-1, NFR-2). Done when `every text size comes from the type scale` and
  `the dialog, the toast and the live label take the scale steps` pass, and the existing
  `tests/styles/Today.test.ts` and `tests/styles/Folders.test.ts` tests still pass.
- [x] **T2.** The elevation scale and the shadow replacements of
  [design.md](design.md#the-elevation-scale-fr-3-fr-4-ac-2-ac-3): move `$arc-shadow-edge` to the top
  of `_tokens.scss`, add the `elevation()` function and `$elevation-1` to `$elevation-6`, turn every
  component shadow token into an alias or `elevation(N, ...)` call, replace the raw `box-shadow`
  values in `favorites.scss`, `settings-button.scss`, `settings-page.scss` and `space-theme.scss`,
  make `site-controls.scss` use `$site-controls-shadow` without its custom property, update the
  `$pill-shadow` row of `tests/styles/SidebarLook.test.ts`, and add the AC-2 and AC-3 tests to
  `tests/styles/Tokens.test.ts`. Satisfies AC-2 and AC-3 (FR-3, FR-4, NFR-1, NFR-2). Done when
  `every shadow comes from the elevation scale`, `the elevation scale keeps the depth order of the
  surfaces` and `tests/styles/SidebarLook.test.ts` pass, with the color-mix shadows keeping their
  colors.
- [x] **T3.** The docs and version task, owned by the lead: remove the 122 row from
  `docs/not-yet.md`, update `specs/README.md` status to `Implemented`, the docs pages if the lead
  finds a line to change, and bump `package.json` and `installer/vivarcdi/__init__.py` by the branch
  type at the time. Done when `make check` passes. It can run beside T1 or T2 from the same base
  commit.
