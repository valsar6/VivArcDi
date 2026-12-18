# 110 Automate the manual acceptance criteria: tasks

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `test/110-<spec>` from `origin/main`, one worktree per task, one commit per task (a conversion
that touches only tests, scenarios and `specs/` changes no version; a `docs/` branch changes none). The
lead owns the pull-request merges and the order at the borders of the annex
([merging the annex](design.md#merging-the-annex)). Each conversion task follows
[the rule of one conversion](design.md#the-rule-of-one-conversion): open the closest existing check,
red first, then green, then the check column of its spec and the state of its annex rows, nothing else
of that spec (FR-2). `npm run live` only with Tore's agreement; otherwise the pull request says so and
stays Draft. The lab runs only the scenario names of the task (`npm run live -- <name>`).

## Structure tests (run alone, first)

- [x] **T1.** `tests/structure/support/ConversionAnnex.ts`, `CheckColumn.ts`, `TestNames.ts`, with unit
  tests on synthetic text, red first. Satisfies the parsing of AC-1, AC-2, AC-4. Done when the unit tests
  of the three classes pass and each fails when its regular expression is broken.
- [x] **T2.** `tests/structure/SpecConversions.test.ts` with `the annex lists the criteria of wave 1`,
  `every converted criterion names a test or scenario that exists`, `a converted criterion keeps manual
  only for the part the annex names`. The state `Kept manual` is allowed by
  the tests (T3 sets it). Done when
  `npx tsx --test tests/structure/SpecConversions.test.ts` passes; the AC-1 test is shown red by setting one
  row to `Converted` with a made-up name, and the AC-2 test by a `Converted` row whose check says
  `manual`. T2 needs T1; both run before any conversion.

## Wave 1 (T3 to T10: parallel, one worktree per spec, all from the base commit after T2)

Every task below is independent. They edit different specs and different annex rows; the only shared
file is the annex of this spec, handled as in the design. Scenarios of one spec may share a helper
file added by that task only. Each task: convert the listed criteria, or split and keep a part
`manual` as the notes say.

- [x] **T3. Spec 000 (5 criteria).** 000/AC-19: the file part converted to
  `test_uninstall_restores_window_html_from_the_backup` (verify it covers the criterion, else add a
  method), `Converted, part manual: the restart of Vivaldi`. 000/AC-21 to AC-24: `Kept manual`
  (publication on GitHub, no conversion possible); their rows get the state, the spec 000 text is
  unchanged. Done when `python3 -m unittest tests.installer.test_uninstall` passes and the AC-1 and AC-2
  tests pass.
- [x] **T4. Spec 001 (8: AC-12 to AC-18, AC-20).** `auto:` tests of the favorites styles and module for
  AC-13, AC-18 (gap between tile rows; other tabs one gap below the grid; favicon 24 px centered; no
  loading bar), AC-20; `live:` scenarios reusing the preview scenario helpers for AC-12, AC-14, AC-15,
  AC-17 (the existing scenarios, if they assert it, are named in the check column instead of a new one).
  AC-16 and the audio badge corner of AC-18 need an audio fixture page: add it as one fixture shared by
  both (note in the annex), served like `blank.html`. Done when each of the eight criteria names its
  tests or scenarios, and the names are the check column.
- [x] **T5. Spec 002 (10: AC-1 to AC-8, AC-16, AC-17).** `auto:` tests of `LinkOpener`,
  `LinkClassifier`, `PeekPanel`, `PeekController` where the existing ones assert the criterion; live
  scenarios for what only a lab reads (AC-4 look of the panel by computed style, AC-7 split view). AC-5
  and AC-6: outside click, Expand and the index right after the current tab converted; `Cmd/Ctrl+W` and
  `Cmd/Ctrl+O` stay `manual` (081 S-3), try Esc with `Driver.press` and record whether it reaches the
  panel. State `Converted, part manual` with `manual part:` in the notes. Done when AC-2 test passes for
  both.
- [x] **T6. Spec 009 (10: AC-11 to AC-14, AC-16 to AC-18, AC-25, AC-26, AC-32).** Style criteria
  (AC-13, AC-17, AC-18, AC-32) by computed style in `tests/styles/Folders.test.ts`; live scenarios for
  AC-11, AC-14 (three scenarios: workspace switch, window resize, sidebar toggle), AC-16, AC-25 (a
  fixture redirect page), AC-26. AC-17 keeps `manual: the click on macOS`; AC-32 keeps
  `manual: reduced motion`. Done when every `split:` row names all its sub-checks.
- [x] **T7. Spec 012 (11: AC-11, AC-13 to AC-17, AC-27, AC-28, AC-39, AC-40, AC-42).** Mostly `auto:`
  tests in `tests/modules/folders` and `tests/modules/favorites`; live for AC-11, AC-28, AC-39 (line
  follows the pointer; placement on release; timing bound as three scenarios). AC-17 is a duplicate of
  011/AC-14: convert one, point the other at the same name (Q-6), both rows keep their id. AC-27: first
  `Cmd/Ctrl+D` stays `manual` if Vivaldi's own handler (081 S-3); the second press converted.
- [x] **T8. Spec 015 (5: AC-1 to AC-5).** Tests of `LinkClassifier`, `PeekController`, `PeekPanel`; a
  live scenario for AC-4 reusing the saved-tab scenario. Needs no helper from T5: do not import its
  files; copy the minimum or reuse an existing shared one.
- [x] **T9. Spec 028 (8: AC-1 to AC-6, AC-12, AC-13).** Computed styles in
  `tests/styles/SidebarLook.test.ts`; palettes in `Palettes.test.ts`; one live scenario of the real
  sidebar background and shadow for AC-4, which keeps `manual: the look`. Done when the style tests read
  the built CSS, not the source.
- [x] **T10. Spec 032 (7: AC-3, AC-6 to AC-11).** Live scenarios on the `CompactBar` helper, one per
  criterion; the "nearest" existing scenarios are opened and kept only if they assert it. AC-11 splits in
  three (space header; New Tab row; archive footer). Done when the seven rows are `Converted`.

## After wave 1 (run alone)

- [x] **T11.** The lead merges the conversion pull requests one at a time and resolves the borders of the
  annex. Done when `npx tsx --test tests/structure/SpecConversions.test.ts` passes on the merged
  branch and the annex has no `Planned` row except those the pull requests explain.
- [x] **T12.** Report the cost of wave 1 (time, lab runs, limits met) so that Tore chooses the next wave
  (Q-5). Done when the report is given to Tore; no spec is written by this task.
- [x] **T13.** Follow-up documentation pull request (Q-3), a `docs/` branch: in
  [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) say that a feature with no
  `manual` criterion gets no checklist and that the others still do (FR-7); step 4 of the workflow
  table of CONTRIBUTING.md. Satisfies AC-7. Done when the two files say it and a review
  agrees. Not before wave 1 shows the effect.
- [x] **T14.** Set the status of the spec, design and tasks to `Implemented` and the index row, when
  wave 1 and T13 are merged. Done when the index and the headers agree.

AC-6 and AC-7 are reviews, not tasks of their own (no `manual` checklist: they are rules of process).
