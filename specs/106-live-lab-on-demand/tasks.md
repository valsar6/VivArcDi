# 106 Live lab on demand in GitHub Actions: tasks

| | |
|---|---|
| Status | Draft |
| Approved | – |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/live-lab` from `origin/main` (minor version bump, T10). Each `auto:` test is written
and seen to fail before the code it proves, with the name verbatim. Every task ends green on its own
tests, `npx eslint scripts tests/lab` and `npx tsc --noEmit`. One implementer per task, one commit
each, integrated with `git cherry-pick`. No test calls `git`, `gh`, the network or Vivaldi.

## Order and parallel work

```text
T1 shared pieces (alone)
T1 -> T2 inputs | T3 touched specs | T4 table | T5 comment | T7 lab job
T2, T3 -> T6 planner
T2..T7 -> T8 adapters and commands (alone)
T8 -> T9 workflow and its tests (alone)
T9 -> T10 version and docs (lead) -> T11 manual checklist (lead, with Tore)
```

- **In parallel (own worktree, same base commit after T1):** T2, T3, T4, T5 and T7. Their files are
  disjoint: `LabInputs.ts` (T2), `TouchedSpecs.ts` (T3), `LabTable.ts` (T4),
  `PullRequestComment.ts` (T5), `LabJob.ts` (T7), each with its own test file in `tests/lab/`.
- **After T2 and T3, in parallel with T4, T5 and T7:** T6 (`LabPlanner.ts`).
- **Alone:** T1 (every unit imports its types), T8 (it imports all units and adds the `lab` script to
  `package.json`), T9 (it reads the command names of T8 and adds the workflow).
- **Lead:** T10 and T11.

## Tasks

- [ ] **T1. Shared pieces (FR-2, FR-7, FR-12).** `scripts/lab/LabPlan.ts` (types, `runName`, `slug`)
  as in [LabPlan.ts](design.md#labplants-types-and-names); `scripts/watch/LiveArgs.ts` with
  `FIXTURE_EXTENSION` and `watchLiveArgs`, called by `WatchRun` line 85;
  `ScenarioCatalog.loadFiles` and `ScenarioCatalog.unmatched`, `load` built on `loadFiles`. Tests,
  own names: `the watch keeps its live arguments` in `tests/watch/WatchRun.test.ts`,
  `unmatched lists the entries that select no scenario` and `loadFiles keeps the order of load` in
  `tests/live/LiveChecks.test.ts`, `run names carry the side, the selection and the run` in
  `tests/lab/LabPlan.test.ts`. Done when they pass and `tests/watch` and `tests/live` are green
  unchanged.
- [ ] **T2. Inputs (AC-2; FR-1 to FR-3).** `scripts/lab/LabInputs.ts` with `LabInputs`,
  `LabInputError` and `parse`, by the table of
  [LabInputs.parse](design.md#labinputsparse-fr-1-to-fr-3-q-1). Tests in `tests/lab/LabInputs.test.ts`:
  `the selection is split at semicolons` and the supporting `the inputs name the field that is wrong`
  (each rule, defaults, all problems in one error). Done when they pass.
- [ ] **T3. Specs a pull request touches (AC-9, AC-10; FR-9).** `scripts/lab/TouchedSpecs.ts` with
  `ScenarioSource`, `ScenarioImports.of` and `TouchedSpecs.of`. Tests in
  `tests/lab/TouchedSpecs.test.ts`: `a pull request selects the specs of its spec folders and scenarios`,
  `a scenario helper selects the scenarios that import it` (a helper reached through another helper,
  a multi-line import), and the supporting
  `scenario imports include multi-line and side-effect imports`. Done when they pass.
- [ ] **T4. Table and classes (AC-12 to AC-15; FR-10, FR-11, FR-14).** `scripts/lab/LabTable.ts`
  with `classify` and `render` as in [LabTable](design.md#labtable-fr-10-fr-11-fr-14-ac-12-to-ac-15).
  Tests in `tests/lab/LabTable.test.ts`: `the summary lists each scenario with its passes per side`,
  `the difference versus main classifies each scenario`,
  `a scenario that passes and fails in the repeats is intermittent`,
  `a lab run that stops early is shown as not finished`. Done when they pass.
- [ ] **T5. Pull request comment (AC-16; FR-13, FR-15).** `scripts/lab/PullRequestComment.ts` with
  `COMMENT_MARK` and `write`, an injected `fetch` as `IssueTracker`. Test in
  `tests/lab/PullRequestComment.test.ts`: `the pull request comment is written once and then updated`
  (create, update, pages of 100, a marked comment of another author left alone, a refused request
  throws). Done when it passes.
- [ ] **T6. Planner (AC-1, AC-3, AC-4, AC-5, AC-7, AC-11; FR-3 to FR-9).** `scripts/lab/LabPlanner.ts`
  with `LabSources`, `PullRequestEvent`, `forDispatch` and `forPullRequest`, the order of steps and the
  job rules of [LabPlanner](design.md#labplanner-fr-3-to-fr-9-ac-1-ac-3-to-ac-5-ac-7-ac-11). Tests in
  `tests/lab/LabPlanner.test.ts` with a fake `LabSources`: `the dispatch inputs become a lab plan`,
  `invalid inputs stop the run before the lab starts`, `a selection that matches no scenario is refused`,
  `an empty selection runs the full catalog`, `main is compared on the same Vivaldi build`,
  `a pull request without live scenarios runs the full catalog only`. Needs T2 and T3 in the base.
  Done when they pass.
- [ ] **T7. Lab job (AC-6, AC-8; FR-5, FR-7, FR-12, FR-14).** `scripts/lab/LabJob.ts` with
  `LabJobParts`, `LAB_TIME_LIMIT_MINUTES` and `run` as in
  [LabJob](design.md#labjob-fr-5-fr-7-fr-12-fr-14-ac-6-ac-8), with an injected clock. Tests in
  `tests/lab/LabJob.test.ts` with fake parts: `each repeat runs in its own lab with its own report`,
  `the lab runs with the flags of the snapshot watch`, and the supporting
  `a run that reaches the time limit leaves the later runs not started` and
  `a download error marks every run of the job`. Done when they pass.
- [ ] **T8. Adapters and commands (FR-1, FR-8, NFR-4).** `scripts/lab/GitSources.ts` (the table of
  [GitSources](design.md#gitsources-the-only-adapter-that-runs-git)), `scripts/lab/LabCommands.ts`,
  `scripts/lab/cli.ts` with `plan`, `run`, `summary` and `comment` and the usage line, and
  `"lab": "tsx scripts/lab/cli.ts"` in `package.json`. Tests in `tests/lab/LabCommands.test.ts` with
  fake units, own names: `plan writes the plan, the matrix and the dependencies`,
  `an input error is printed as a workflow error and exits 1`,
  `summary reads every outcome file of the runs folder`. Done when they pass and
  `npm run -s lab` without arguments prints the usage and exits 2.
- [ ] **T9. Workflow (AC-17 to AC-21; FR-1, FR-8, FR-12, FR-15, NFR-2, NFR-3, NFR-5).**
  `.github/workflows/live-lab.yml` job by job as in
  [The workflow](design.md#the-workflow-githubworkflowslive-labyml). Tests in
  `tests/lab/LabWorkflow.test.ts`, reading the file with `tests/release/support/WorkflowFile.ts`:
  `the lab label starts a run when added and on each push`,
  `the label run only starts for branches of this repository`,
  `only the comment job may write to the pull request`, `the lab workflow never writes to an issue`,
  `every lab run uploads its report as an artifact`, and the supporting
  `the workflow inputs reach the scripts through the environment only` and
  `the full runs of main and ref are separate jobs`. Done when they pass,
  `git diff --stat origin/main -- .github/workflows/snapshot-watch.yml .github/workflows/tests.yml` is
  empty, and the YAML is read once by eye for indentation (no parser in the repository).
- [ ] **T10. Version and docs (lead).** Read the version on `main` late and bump the minor in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`. `CHANGELOG.md` `Added`
  entry; the `CONTRIBUTING.md` Tooling row and sentence; the `docs/architecture.md` section, as in
  [Docs and version](design.md#docs-and-version). Create the label `lab` (`gh label create lab`).
  Done when `npm run release -- check --base origin/main --branch features/live-lab` and `make check`
  are green.
- [ ] **T11. Manual checklist in Italian (lead, with Tore), last.** After the merge on `main`, for
  AC-22 and AC-23:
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
  - [ ] GitHub (FR-15): nessuna issue e' stata aperta o commentata dai due run (le issue di
    `snapshot-watch` sono invariate).

  When Tore reports it green, set the spec, the design and this file to `Implemented` with the README
  row.
