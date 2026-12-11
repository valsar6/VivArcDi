# 106 Live lab on demand in GitHub Actions: tasks

| | |
|---|---|
| Status | Draft |
| Approved | – |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |
| Revision | 2026-12-11, after Tore's review: gate task T8 added, later tasks renumbered |

Branch `features/live-lab` from `origin/main` (minor version bump, T11). Each `auto:` test is written
and seen to fail before the code it proves, with the name verbatim. Every task ends green on its own
tests, `npx eslint scripts tests/lab` and `npx tsc --noEmit`. One implementer per task, one commit
each, integrated with `git cherry-pick`. No test calls `git`, `gh`, the network or Vivaldi.

## Order and parallel work

```text
T1 shared pieces (alone)
T1 -> T2 inputs | T3 touched specs | T4 table | T5 comment | T7 lab job | T8 gate
T2, T3 -> T6 planner
T2..T8 -> T9 adapters and commands (alone)
T9 -> T10 workflow and its tests (alone)
T10 -> T11 version and docs (lead) -> T12 manual checklist and measures (lead, with Tore)
```

- **In parallel (own worktree, same base commit after T1):** T2, T3, T4, T5, T7 and T8. Their files
  are disjoint: `LabInputs.ts` (T2), `TouchedSpecs.ts` and the AC-25 test in
  `tests/live/LiveChecks.test.ts` (T3), `LabTable.ts` (T4), `PullRequestComment.ts` (T5), `LabJob.ts`
  (T7), `LabGate.ts` (T8), each with its own test file in `tests/lab/`.
- **After T2 and T3, in parallel with T4, T5, T7 and T8:** T6 (`LabPlanner.ts`).
- **Alone:** T1 (every unit imports its types), T9 (it imports all units and adds the `lab` script to
  `package.json`), T10 (it reads the command names of T9 and adds the workflow).
- **Lead:** T11 and T12.

## Tasks

- [x] **T1. Shared pieces (FR-2, FR-7, FR-12).** `scripts/lab/LabPlan.ts` (types, `runName`, `slug`)
  as in [LabPlan.ts](design.md#labplants-types-and-names); `scripts/watch/LiveArgs.ts` with
  `FIXTURE_EXTENSION` and `watchLiveArgs`, called by `WatchRun` line 85;
  `ScenarioCatalog.loadFiles` and `ScenarioCatalog.unmatched`, `load` built on `loadFiles`. Tests,
  own names: `the watch keeps its live arguments` in `tests/watch/WatchRun.test.ts`,
  `unmatched lists the entries that select no scenario` and `loadFiles keeps the order of load` in
  `tests/live/LiveChecks.test.ts`, `run names carry the side, the selection and the run` in
  `tests/lab/LabPlan.test.ts`. Done when they pass and `tests/watch` and `tests/live` are green
  unchanged.
- [x] **T2. Inputs (AC-2; FR-1 to FR-3).** `scripts/lab/LabInputs.ts` with `LabInputs`,
  `LabInputError` and `parse`, by the table of
  [LabInputs.parse](design.md#labinputsparse-fr-1-to-fr-3-q-1). Tests in `tests/lab/LabInputs.test.ts`:
  `the selection is split at semicolons` and the supporting `the inputs name the field that is wrong`
  (each rule, defaults, all problems in one error). Done when they pass.
- [x] **T3. Specs a pull request touches (AC-9, AC-10; FR-9).** `scripts/lab/TouchedSpecs.ts` with
  `ScenarioSource`, `ScenarioImports.of` and `TouchedSpecs.of`. Tests in
  `tests/lab/TouchedSpecs.test.ts`: `a pull request selects the specs of its spec folders and scenarios`,
  `a scenario helper selects the scenarios that import it` (a helper reached through another helper,
  a multi-line import), and the supporting
  `scenario imports include multi-line and side-effect imports`; in `tests/live/LiveChecks.test.ts`,
  `live scenarios contain no dynamic imports` (AC-25; block and line comments removed outside strings,
  with the three inline cases of the design).
  Done when they pass.
- [x] **T4. Table and classes (AC-12 to AC-15; FR-10, FR-11, FR-14).** `scripts/lab/LabTable.ts`
  with `Comparison`, `classify` and `render` as in
  [LabTable](design.md#labtable-fr-10-fr-11-fr-14-ac-12-to-ac-15); `classify` decides itself whether
  the comparison was made, and its AC-13 test holds a `ref`-only row with `mainNeeded` false.
  Tests in `tests/lab/LabTable.test.ts`: `the summary lists each scenario with its passes per side`,
  `the difference versus main classifies each scenario`,
  `a scenario that passes and fails in the repeats is intermittent`,
  `a lab run that stops early is shown as not finished`, and the supporting
  `a skipped main side leaves the classes to ref` (`render` with `mainNeeded` false). Done when they
  pass.
- [x] **T5. Pull request comment (AC-16; FR-13, FR-15).** `scripts/lab/PullRequestComment.ts` with
  `COMMENT_MARK`, `write` and `commentsPath(number: number): string`, an injected `fetch` as
  `IssueTracker`, no code comment. Tests in `tests/lab/PullRequestComment.test.ts`:
  `the pull request comment is written once and then updated` (create, update, pages of 100, a marked
  comment of another author left alone, a refused request throws) and the supporting
  `the comment path goes through the issues endpoint`. Done when they pass.
- [x] **T6. Planner (AC-1, AC-3, AC-4, AC-5, AC-7, AC-11; FR-3 to FR-9).** `scripts/lab/LabPlanner.ts`
  with `LabSources`, `PullRequestEvent`, `forDispatch` and `forPullRequest`, the order of steps and the
  job rules of [LabPlanner](design.md#labplanner-fr-3-to-fr-9-ac-1-ac-3-to-ac-5-ac-7-ac-11). Tests in
  `tests/lab/LabPlanner.test.ts` with a fake `LabSources`: `the dispatch inputs become a lab plan`,
  `invalid inputs stop the run before the lab starts`, `a selection that matches no scenario is refused`,
  `an empty selection runs the full catalog`, `main is compared on the same Vivaldi build`,
  `a pull request without live scenarios runs the full catalog only`, and the supporting
  `a pull request repeats its selection five times` (`PULL_REQUEST_REPEAT = 5`; the full catalog stays
  `full-1` with runs `[1]`, also in `a pull request without live scenarios runs the full catalog only`). Needs T2 and T3 in
  the base.
  Done when they pass.
- [x] **T7. Lab job (AC-6, AC-8; FR-5, FR-7, FR-12, FR-14).** `scripts/lab/LabJob.ts` with
  `LabJobParts`, `LAB_TIME_LIMIT_MINUTES` and `run` as in
  [LabJob](design.md#labjob-fr-5-fr-7-fr-12-fr-14-ac-6-ac-8), with an injected clock. Tests in
  `tests/lab/LabJob.test.ts` with fake parts: `each repeat runs in its own lab with its own report`,
  `the lab runs with the flags of the snapshot watch`, and the supporting
  `a run that reaches the time limit leaves the later runs not started` and
  `a download error marks every run of the job`. Done when they pass.
- [x] **T8. Gate (AC-24; FR-6).** `scripts/lab/LabGate.ts` with `mainNeeded` by the table of
  [LabGate](design.md#labgate-fr-6-ac-24). Test in `tests/lab/LabGate.test.ts`:
  `all main runs are skipped when the ref side is green` (green, one fail in a selection or a full
  run, not finished, `not started`, finished with zero results, missing outcome, dispatch, no `main`
  jobs). Done when it passes.
- [x] **T9. Adapters and commands (FR-1, FR-6, FR-8, NFR-4).** `scripts/lab/GitSources.ts` (the table of
  [GitSources](design.md#gitsources-the-only-adapter-that-runs-git)), `scripts/lab/LabCommands.ts`,
  `scripts/lab/cli.ts` with `plan`, `run`, `gate`, `summary` and `comment` and the usage line, and
  `"lab": "tsx scripts/lab/cli.ts"` in `package.json`. Tests in `tests/lab/LabCommands.test.ts` with
  fake units, own names: `plan writes the plan, the matrix and the dependencies` (`matrix_ref`,
  `matrix_main` and `compare`), `an input error is printed as a workflow error and exits 1`,
  `gate writes whether main is needed`, `summary reads every outcome file of the runs folder`. Done when they pass and
  `npm run -s lab` without arguments prints the usage and exits 2.
- [x] **T10. Workflow (AC-17 to AC-21; FR-1, FR-6, FR-8, FR-12, FR-15, FR-16, NFR-2, NFR-3, NFR-5).**
  `.github/workflows/live-lab.yml` job by job (`setup`, `lab-ref`, `lab-main-direct`, `gate`,
  `lab-main-gated`, `summary`, `comment`) and the reusable `.github/workflows/live-lab-job.yml`, with
  the mandatory `#` comments on the concurrency group and before the ten upload steps, as in
  [The workflow](design.md#the-workflow-githubworkflowslive-labyml). Tests in
  `tests/lab/LabWorkflow.test.ts`, reading both files with `tests/release/support/WorkflowFile.ts`:
  `the lab label starts a run when added and on each push`,
  `the label run only starts for branches of this repository`,
  `only the comment job may write to the pull request`, `the lab workflow never writes to an issue`,
  `every lab run uploads its report as an artifact`, and the supporting
  `the workflow inputs reach the scripts through the environment only`,
  `the full runs of main and ref are separate jobs`, `the main runs wait for the gate` (the pull
  request path waits, the dispatch path does not and tests the `compare` output) and
  `the repeated upload steps and the concurrency group carry a comment`. Done when they pass,
  `git diff --stat origin/main -- .github/workflows/snapshot-watch.yml .github/workflows/tests.yml` is
  empty, and the YAML is read once by eye for indentation (no parser in the repository).
- [ ] **T11. Version and docs (lead).** Read the version on `main` late and bump the minor in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`. `CHANGELOG.md` `Added`
  entry; the `CONTRIBUTING.md` Tooling row and sentence; the `docs/architecture.md` section, as in
  [Docs and version](design.md#docs-and-version). Create the label `lab` (`gh label create lab`).
  Done when `npm run release -- check --base origin/main --branch features/live-lab` and `make check`
  are green.
- [ ] **T12. Manual checklist in Italian and measures (lead, with Tore), last.** After the merge on
  `main`, for AC-22 and AC-23. Then record the measured durations of these first real runs in the
  [Measured](design.md#measured) note of the design, and retune `LAB_TIME_LIMIT_MINUTES` (24) and
  `timeout-minutes` (30) together if the note asks for it (a `fix/` pull request when code changes):
  - [ ] GitHub (AC-22): `gh workflow run live-lab.yml -f ref=<branch> -f only=080 -f repeat=3 -f
    compare=true`, poi `gh run watch`; il riepilogo del run mostra una tabella con una riga per
    scenario, le colonne `ref` e `main` con i passaggi su 3 e la classe, e nomina i due commit, il
    canale e la versione di Vivaldi.
  - [ ] GitHub (AC-22): il run ha sei artifact, da `lab-ref-080-1` a `lab-ref-080-3` e da
    `lab-main-080-1` a `lab-main-080-3`; uno scaricato contiene `report.md`, `report.json`,
    `vivaldi.log` e `outcome.json`.
  - [ ] GitHub (AC-22): `gh workflow run live-lab.yml -f ref=<branch> -f only=nessuno` si ferma nel job
    `setup`, prima del download, con un errore che nomina `only` e `nessuno`.
  - [ ] GitHub (AC-23): aggiungere l'etichetta `lab` a una pull request aperta di questo repository;
    alla fine del run la pull request ha un commento con la tabella, PASS/FAIL e la differenza
    rispetto a `main`.
  - [ ] GitHub (AC-23): fare un push sulla stessa pull request; il run riparte, e alla fine lo stesso
    commento e' aggiornato con il nuovo commit, senza un secondo commento.
  - [ ] GitHub (AC-23, FR-6): su una pull request con tutti i run di `ref` verdi, il job `lab-main-gated`
    risulta saltato e il commento dice `main: not run, every ref run passed`.
  - [ ] GitHub (Q-6): le durate del run completo, del job di selezione con 5 run e dei job `setup`,
    `gate` e `summary` sono scritte nella nota [Measured](design.md#measured).
  - [ ] GitHub (FR-15): nessuna issue e' stata aperta o commentata dai due run (le issue di
    `snapshot-watch` sono invariate).

  When Tore reports it green, set the spec, the design and this file to `Implemented` with the README
  row.

## Amendment of 2026-12-11: the outcome skipped

Approved, Tore, 2026-12-11. FR-17 to FR-19, AC-26 to AC-28. Done with T31 of
[spec 046](../046-live-verification/tasks.md).

- [x] **T13. `skipped` in the table, the class and the gate (AC-26 to AC-28).** `scripts/lab/LabTable.ts`,
  `scripts/lab/LabGate.ts`, `tests/lab/LabTable.test.ts`, `tests/lab/LabGate.test.ts`.
