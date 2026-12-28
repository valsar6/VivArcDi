# 019 Space theme color: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/space-theme` from `origin/main`, **after Draft PR #698 (029 FR-6 to FR-8, 0.114.7) is merged** and
after the design is approved (a feature: minor bump). The checks are written red first. `npm run live` runs only
with Tore's agreement, and on GitHub (`live-lab.yml`), not on his Mac.

Order: **T1** has no code and can run at any time, but before T7 is merged, since it can change the design. **T2,
T3, T4 and T5** touch different files and run in parallel, each in its own worktree from the same commit. **T6**
needs the types of T3 and `SidebarColors` of T2. **T7** joins everything and runs alone. **T8**, **T9** and **T10**
follow T7; **T11** is last.

- [x] **T1.** (done 2026-12-27 in the macOS VM, except (b) and the 4K and paint part of (e), which need the new code
  and are in T8) Probe on a real Vivaldi 8.3: (a) `#browser` is a stacking context, so a
  `z-index: -1` child shows above its background and under the content, with and without `isolation: isolate`;
  (b) the fixed ends of 105 against a fading window; (c) `theme-light` and `theme-dark` on `#browser` change with a
  theme change and with the system appearance; (d) a `Settings` bookmark keeps a 2 KB description after a restart
  (the lab has no Vivaldi account, so the trip to another computer is the one 030 already makes); (e) a
  128 px grain tile has no seam on a 4K window. Done when the answers are in the design (the risks table) and it is
  corrected where they differ.
- [x] **T2.** Move `LookMarks.ts` and `Palettes.ts` to `src/shared/look/` (`grain?` on `Palette`, paint only what
  differs), add `SidebarColors.ts`, change `SidebarLook.ts` to call `setBase`, and move the tests of the two classes.
  Satisfies the ownership of FR-5 and NFR-2. Done when `SidebarColors.test.ts`, the moved tests and
  `tests/modules/sidebarlook/SidebarLook.test.ts` pass.
- [x] **T3.** `SpaceColor.ts`, `ColorMath.ts`, `ColorField.ts`, `SpacePalette.ts`, `SpacePresets.ts` with their
  tests. Satisfies AC-3, AC-7, AC-15 (the scheme argument) and FR-6, FR-7. Done when `SpacePalette.test.ts` and
  `SpacePresets.test.ts` pass, with a case for a single color, for three colors, for a stop with no readable ink and for the middle
  of a gradient.
- [x] **T4.** `SpaceColorStore.ts` and `ColorSync.ts`, with the start and apply calls in `WorkspaceSync.ts`.
  Satisfies AC-6, FR-3 and the carrying half of AC-13. Done when `SpaceColorStore.test.ts` and `ColorSync.test.ts`
  pass, with a case for a rename, for a value of another version and for a workspace not yet listed.
- [x] **T5.** `ThemeScheme.ts` with the `themeDark` selector in the three selector files, and `ColorFade.ts`.
  Satisfies AC-14 and the reading half of AC-15. Done when `ThemeScheme.test.ts` and `ColorFade.test.ts` pass.
- [x] **T6.** `BesideTabBar.ts` (extracted from `PreviewPanelView`, whose tests still pass), `ThemeEditor.ts`,
  `ThemePanel.ts` and `space-theme.scss`. Satisfies AC-10, AC-11, AC-12 (FR-2, NFR-1). Done when
  `ThemeEditor.test.ts` passes, with a case for the arrow keys and for Escape and a click outside.
- [x] **T7.** `SpaceTheme.ts`, the registration, `config.json`, `FeatureGroups.ts`, `FeatureTexts.ts`, and the two
  `background-image` changes (`sidebar-look.scss` and the `fixed-fill` mixin) with `--vivarcdi-grain: none` in the
  Automatically hide UI rule. Satisfies AC-8, AC-9, AC-13 (FR-1, FR-4, FR-5). Done when `SpaceTheme.test.ts` and
  the style tests pass and `make check` is clean.
- [ ] **T8.** The three live scenarios of AC-1, AC-2 and AC-4, and a check of 101 and 102 on the style benchmark.
  Also, in the macOS VM: the fixed ends of 105 during the fade, the menus and panels over the isolated `#browser`,
  and the grain on a 4K window with its paint cost.
  Done when the scenarios pass on Debian and Windows (the lab on GitHub has no macOS runner) and the numbers are
  written here.
- [x] **T9.** (118 is not merged on 2026-12-28, its pull request #697 is open: **118 owns it**) AC-19 of [118](../118-arc-import/spec.md): `gives a workspace the color of its Arc space`. It belongs
  to whichever of 118 and 019 is merged second: if 118's import is already in `main`, do it here, with the test in
  `tests/settings/arcimport/`; if not, 118 does it after this spec. Done when the test passes or this line says
  that 118 owns it.
- [x] **T10.** `docs/manual/tab-bar.md`, `docs/manual/README.md`, `docs/architecture.md`, `docs/not-yet.md`, the
  README and the version bump, owned by the lead. Done when `make check` passes.
- [ ] **T11.** The manual checklist for AC-2 (how the colors and the frame look) and AC-5 (after a restart), in
  Italian, on Tore's Mac. Done when Tore says that both match.
