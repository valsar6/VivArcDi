# 103 Horizontal tab bars keep their tabs: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-10 (in chat) |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `fix/103-horizontal-tab-bars` (patch bump to 0.91.5 is already in the pull request). One agent, one
chain, one commit per task. Each `auto:` test is written and seen to fail before the code it proves, with
its name verbatim; scenario names are the `live:` checks verbatim. Every task ends green on its own tests,
`npm run lint` and `npm run typecheck`.

```text
T1 TabBarPosition -> T2 TabBarAnchor and call sites -> T3 base.scss -> T4 scenarios -> T5 lab -> T6 docs -> T7 checklist
```

- [x] **T1. Where the bar is (FR-5, AC-6).** `src/core/dom/TabBarPosition.ts` as in
  [TabBarPosition](design.md#tabbarposition-fr-5-nfr-2-ac-6). Test
  `a bar is vertical only when Vivaldi marks the window left or right` in
  `tests/core/dom/TabBarPosition.test.ts`: left, right, top, bottom, hidden, no `#browser`. `DomNode` of
  `tests/core/dom.ts` gets `classList.contains`. Done when it passes.
- [x] **T2. The anchor follows the bar (FR-2, FR-3, FR-4, AC-3, AC-4, AC-6).** `TabBarAnchor` gate,
  class watcher and options object as in [TabBarAnchor](design.md#tabbaranchor-fr-2-fr-3-fr-4-q-2); the seven
  call sites and `FirstTileArea`'s dependency. Tests in `tests/core/dom/TabBarAnchor.test.ts`:
  `the anchor takes no space in a horizontal bar`, `the sidebar sections stay out of a horizontal bar`,
  `an unreadable bar position keeps the sections out`, `the sections follow a move of the bar`; the
  existing anchor tests run in a vertical bar. Done when those and the tests of the seven modules pass.
- [x] **T3. Column rules only in a vertical bar (FR-6, AC-3, AC-7).** The host rule of `base.scss` as in
  [base.scss](design.md#basescss-fr-6-ac-3-ac-7). Test
  `the anchor keeps its column rules in a vertical bar` in `tests/styles/BaseAnchor.test.ts`, which also
  asserts that no rule of `base.css` gives the host `width: 100%` outside a vertical bar. Done when it
  passes and `WholeWindowInvalidations` is green.
- [x] **T4. Live scenarios (AC-1, AC-2, AC-5).** `a top tab bar keeps its tabs`,
  `a bottom tab bar keeps its tabs` and `moving the tab bar between a side and the top keeps the tabs`
  in `tests/live/scenarios/`, one `.live.ts` file each, with a shared helper `horizontalBar.ts` (strip
  width above 0 and one `.tab-header` for each of three tabs). Done when `npm test` is green (the catalog
  test loads them).
- [ ] **T5. Lab (AC-1, AC-2, AC-5, AC-8, FR-6).** On the Mac lab, Vivaldi 8.3.4191.57: the classes of
  `#browser` at each position (Risks of the design), the three new scenarios, `site window at the bottom
  bar stays on a click inside and closes in each way` (081 AC-49) and a Favorites scenario in a vertical
  bar. Done when each ran and the result is in the pull request.
- [ ] **T6. Documentation and changelog (AC-9).** The manual says where the tab bar may be and what
  VivArcDi draws in a horizontal bar; the 0.91.5 entry of `CHANGELOG.md` describes the fix. Done when
  `npm test` (the docs tests) is green.
- [ ] **T7. Manual verification checklist for Tore (AC-9).** Italian checklist for macOS and Debian with
  the bar at the top and at the bottom. Tore runs it; the spec stays `Approved` until then.
