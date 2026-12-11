# 106 Live lab on demand in GitHub Actions

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-11 (in chat: "approvo la spec 106"); design in [design.md](design.md), tasks in [tasks.md](tasks.md) |
| Revised | Tore, 2026-12-11, after a review; the spec stays Approved: on a pull request `main` runs only when a `ref` run fails (FR-6, FR-8, NFR-3, AC-24), repeat 5 on a pull request (FR-8), static scenario imports only (FR-9, AC-25), no forks (FR-16, NFR-2) |
| Amendment | 2026-12-11: `skipped` is its own outcome, cell and class `skipped`, and a ref run with a skipped check is not green for the gate (FR-17 to FR-19, AC-26 to AC-28). Follows the amendment of [046](../046-live-verification/spec.md#amendment-of-2026-12-11-skipped-dependents-and-shorter-waits). Approved by Tore, 2026-12-11; not yet implemented. |
| Builds on | [046 Live verification](../046-live-verification/spec.md), [047 Snapshot watch](../047-snapshot-watch/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The live lab of [046](../046-live-verification/spec.md) runs in GitHub Actions only inside the nightly
snapshot watch of [047](../047-snapshot-watch/spec.md): the newest Vivaldi, the full catalog, the
code of `main`, and a report on the tracking issues. This spec adds a workflow, `live-lab.yml`, that
runs the lab on demand for any branch, tag or commit: started by hand with inputs, or by the label
`lab` on a pull request. It runs chosen scenarios several times, the full catalog if asked, the same
runs on `main` for comparison, and reports in the job summary, in an artifact and, for a pull
request, in one comment. Decided by Tore on 2026-12-11.

## User stories

- **US-1.** As Tore, I want to run the lab of one branch on a chosen Vivaldi channel with one
  command, so that a change is checked on Linux without a local lab.
- **US-2.** As Tore, I want to run the scenarios of one spec several times, so that an intermittent
  failure shows as such and not as a broken change.
- **US-3.** As Tore, I want the same runs on `main` next to the runs of my branch, so that I see
  which failures the branch brings and which `main` already has.
- **US-4.** As Tore, I want to add the label `lab` to a pull request and get one comment with the
  result, so that the lab is part of the review without leaving the pull request.
- **US-5.** As Tore, I want these runs never to write to the tracking issues of the snapshot watch,
  so that those issues keep reporting only new Vivaldi versions.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Lab in CI | Only the snapshot watch runs it: nightly or by hand | `snapshot-watch.yml` lines 3-12 |
| Inputs | `channel` only; the code is the checked-out `main` | same, lines 7-12 |
| Scenario choice | None: the watch always passes the same flags | `scripts/watch/WatchRun.ts` line 85 |
| Outcome | Opens or comments the tracking issue | `snapshot-watch.yml` lines 14-16, 55-57 |
| Time limit | 13 min inside the run, 20 min for the job | `WatchRun.ts` line 9, `snapshot-watch.yml` line 21 |
| Artifact | `build/live/` of the one run | `snapshot-watch.yml` lines 58-63 |
| `--only` | Names or spec numbers, one per flag | `scripts/live/LiveOptions.ts` line 26 |
| Unknown `--only` entry | Selects nothing, no message | `scripts/live/scenarios/ScenarioCatalog.ts` line 65 |
| Repeats | No option; every run writes `build/live/` | `scripts/live/cli.ts` line 63 |
| Pull requests | `tests.yml` runs no lab | `.github/workflows/tests.yml` |
| Benchmark | Outside the repository | `.claude/bench/scripts/bench.ts` |

On 2026-12-11 the CI lab failed `library opens a panel with the panel bar hidden` and `the separator
and the minus work on the pinned group` in runs where the code under test did not change them.

### After

| Case | What happens |
|---|---|
| `gh workflow run live-lab.yml -f ref=… -f only=080 -f repeat=3` | The scenarios of 080 run three times on `ref` |
| `full=true` | The full catalog runs once more on `ref` |
| `compare=true` | The same runs happen on `main`, on the same Vivaldi build |
| Label `lab` on a pull request | Touched scenarios five times, the full run once; `main` only if one fails |
| End of a run | Job summary table, one artifact per run |
| Pull request run | One comment on the pull request, updated by later runs |
| Tracking issues | Never written |

Example: `gh workflow run live-lab.yml -f ref=fix/xyz -f only=080 -f repeat=3 -f compare=true`.

## Requirements

### Functional

- **FR-1.** `live-lab.yml` SHALL start by `workflow_dispatch` with the inputs `ref`, `channel`
  (`stable` or `snapshot`), `only`, `repeat`, `full` and `compare` (defaults in Q-1).
- **FR-2.** `only` SHALL hold scenario names or three-digit spec numbers separated by semicolons,
  because scenario names contain commas and spaces. Each entry becomes one `--only` of `npm run live`.
- **FR-3.** Before Vivaldi is downloaded, the inputs SHALL be checked: an unknown channel, a
  `repeat` outside 1 to 10, an `only` entry that matches no scenario of `ref`, or a `ref` that does
  not resolve stops the workflow with a message naming the input.
- **FR-4.** WHEN `only` is empty on a dispatch, the run SHALL be the full catalog once, whatever
  `full` says, and `repeat` SHALL apply to it. On a pull request the full catalog SHALL run once even
  with an empty selection; `repeat` applies only to the selection (FR-8).
- **FR-5.** Each repeat SHALL be a separate `npm run live` with a new lab profile and its own report
  folder, so that one run's failure does not carry into the next.
- **FR-6.** WHEN `compare` is true, THE workflow SHALL make the same runs on `main` (its own
  payload and its own scenarios), with the same Vivaldi build as `ref`. On the pull request trigger
  the `main` runs SHALL happen only when at least one run of the `ref` side failed or did not finish;
  when every `ref` run is green they are skipped and the classes come from `ref` alone. The plan
  still holds them (AC-7): the skip is decided when the workflow runs, not when it plans.
- **FR-7.** Both sides SHALL run the lab with the flags of the snapshot watch (`--no-sandbox`, the
  fixture extension, the channel and the Vivaldi version of the downloaded package) under `xvfb`.
- **FR-8.** The workflow SHALL start on a pull request when the label `lab` is added and on each
  push to a labelled pull request (Q-2). It then runs the scenarios of the specs the pull request
  touches (FR-9) with `repeat` 5, the full catalog once (never repeated, FR-4), and the same on `main` under the condition
  of FR-6. Five runs are a compromise, not a guarantee: an intermittent failure can still pass all
  five.
- **FR-9.** The specs a pull request touches SHALL be the numbers of its changed `specs/NNN-*/`
  folders, plus the `spec` of each changed `tests/live/scenarios/*.live.ts`, plus the `spec` of each
  scenario that imports a changed helper in `tests/live/scenarios/` (Q-4). Changes under `src/` add
  no spec; the full run covers them. Only static imports are followed, so the scenario sources SHALL
  hold no dynamic `import(` and no `require(`.
- **FR-10.** The job summary SHALL hold one table: one row per scenario, with the passes out of the
  runs on `ref` and, when compared, on `main`, and a column that classifies the row.
- **FR-11.** The classes SHALL be: `broken` (passes on `main` in every run, fails on `ref` in at
  least one), `fixed` (the opposite), `intermittent` (passes and fails on the same side), `failing`
  (fails in every run on both sides), `new` (only on `ref`), `removed` (only on `main`) and `pass`.
  The summary also names the commits, the channel and the Vivaldi version.
- **FR-12.** Each run SHALL upload one artifact with its `report.md`, `report.json`, screenshots, DOM
  and `vivaldi.log`, named after the side, the selection and the repeat.
- **FR-13.** A pull request run SHALL write one comment on the pull request with the table of FR-10,
  and update that comment on the next run instead of adding one.
- **FR-14.** A run that stops before its report (download error, Vivaldi does not start, time limit)
  SHALL appear in the table as `not finished` with the stage, not as a failed scenario.
- **FR-15.** The workflow SHALL NOT open, comment or close any issue.
- **FR-16.** The workflow SHALL run the lab only for pull requests whose head repository is this
  repository; it SHALL NOT be extended to forks without a new decision.

### Non-functional

- **NFR-1.** Linux only, on `ubuntu-latest`. The macOS lab stays local: macOS runners were not
  acquired twice in recent runs (`package-macos` cancelled for `v0.92.4` and on PR #531), and the Mac
  lab needs keychain, signing and Sparkle handling.
- **NFR-2.** Security: the label trigger uses `pull_request`, never `pull_request_target`; the lab
  jobs run only when the head repository is this repository, and the workflow is never extended to
  forks (FR-16); the workflow uses no secret; the lab jobs have `contents: read` only, and only the
  comment job has `pull-requests: write`.
- **NFR-3.** Each job has a time limit (Q-6); the full run, the repeats and `main` run as parallel
  jobs, so no job needs the time of all of them: on dispatch, `ref` and `main` run in parallel; on a
  pull request, `main` waits for the gate (FR-6).
- **NFR-4.** The decisions (input parsing, touched specs, plan of runs, table, classes, comment
  text) live in tested units of `scripts/`, not in shell lines of the workflow.
- **NFR-5.** The repository is public, so the Linux minutes cost nothing; a new push to the same pull
  request or ref cancels the run still going.
- **NFR-6.** `npm run live` keeps its behavior when the new options are not given.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the workflow is dispatched, THE plan SHALL hold the ref, channel, selection, repeats, full run and comparison of the inputs. | auto: `the dispatch inputs become a lab plan` |
| AC-2 | THE `only` input SHALL be split at semicolons into trimmed entries, each passed as one `--only`. | auto: `the selection is split at semicolons` |
| AC-3 | IF a channel, a repeat count or a ref is invalid, THEN THE workflow SHALL stop before the download and name the input. | auto: `invalid inputs stop the run before the lab starts` |
| AC-4 | IF an `only` entry matches no scenario, THEN THE workflow SHALL stop and name the entry. | auto: `a selection that matches no scenario is refused` |
| AC-5 | WHEN `only` is empty, THE plan SHALL be the full catalog, repeated as asked. | auto: `an empty selection runs the full catalog` |
| AC-6 | WHEN `repeat` is N, THE plan SHALL hold N runs, each with its own report folder. | auto: `each repeat runs in its own lab with its own report` |
| AC-7 | WHEN `compare` is true, THE plan SHALL hold the same runs on `main` with the Vivaldi version of `ref`. | auto: `main is compared on the same Vivaldi build` |
| AC-8 | THE lab runs SHALL use the flags of the snapshot watch. | auto: `the lab runs with the flags of the snapshot watch` |
| AC-9 | WHEN a pull request changes spec folders or scenario files, THE plan SHALL select their spec numbers. | auto: `a pull request selects the specs of its spec folders and scenarios` |
| AC-10 | WHEN a pull request changes a scenario helper, THE plan SHALL select the specs of the scenarios that import it. | auto: `a scenario helper selects the scenarios that import it` |
| AC-11 | IF a pull request touches no spec with scenarios, THEN THE plan SHALL hold the full runs only. | auto: `a pull request without live scenarios runs the full catalog only` |
| AC-12 | THE summary SHALL list every scenario with its passes per side and its class. | auto: `the summary lists each scenario with its passes per side` |
| AC-13 | THE summary SHALL classify a row as broken, fixed, failing, new, removed or pass from the two sides. | auto: `the difference versus main classifies each scenario` |
| AC-14 | IF a scenario passes and fails across the runs of one side, THEN THE summary SHALL mark it intermittent. | auto: `a scenario that passes and fails in the repeats is intermittent` |
| AC-15 | IF a run stops before its report, THEN THE summary SHALL show it as not finished with its stage. | auto: `a lab run that stops early is shown as not finished` |
| AC-16 | WHEN a pull request is run again, THE workflow SHALL update its comment and add none. | auto: `the pull request comment is written once and then updated` |
| AC-17 | THE workflow SHALL start on the label `lab` and on pushes to a labelled pull request. | auto: `the lab label starts a run when added and on each push` |
| AC-18 | THE label run SHALL start only for pull requests whose head is this repository (FR-16), and use no `pull_request_target`. | auto: `the label run only starts for branches of this repository` |
| AC-19 | THE lab jobs SHALL have `contents: read` only, and only the comment job `pull-requests: write`. | auto: `only the comment job may write to the pull request` |
| AC-20 | THE workflow SHALL hold no permission and no step that writes to an issue. | auto: `the lab workflow never writes to an issue` |
| AC-21 | WHEN a run ends, THE workflow SHALL upload its report, screenshots, DOM and log as one artifact. | auto: `every lab run uploads its report as an artifact` |
| AC-22 | WHEN Tore dispatches the example command, THE run SHALL end with the summary table and the artifacts. | manual: `gh workflow run live-lab.yml -f ref=<branch> -f only=080 -f repeat=3 -f compare=true`, then read the summary |
| AC-23 | WHEN Tore adds `lab` to a pull request of this repository, THE pull request SHALL get one comment with PASS/FAIL and the difference versus `main`. | manual: add the label, push once more, check one comment changed |
| AC-24 | WHEN every `ref` run of a pull request run is green, THE workflow SHALL skip all `main` runs. | auto: `all main runs are skipped when the ref side is green` |
| AC-25 | THE live scenario sources SHALL hold no dynamic `import(` and no `require(`. | auto: `live scenarios contain no dynamic imports` |

## Out of scope

- A macOS lab in CI (NFR-1).
- Pull requests from forks (FR-16, NFR-2): they get no lab run, and extending the lab to them needs a
  new decision.
- Changes to the snapshot watch, its issues and its schedule; its 20-minute job limit stays (Q-7).
- Retrying a failed scenario automatically, and marking scenarios as known intermittent.
- Making the lab a required check of `tests.yml`.
- The benchmark, if Q-3 is answered as recommended.

## Open questions

- [x] **Q-1. Inputs and defaults.** Recommended: `ref` required; `channel` `stable`; `only` empty;
  `repeat` 1, at most 10; `full` false; `compare` false. With `only` empty the run is the full
  catalog (FR-4). The pull request run uses fixed values (FR-8) and no inputs.
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-2. Label trigger and its events.** Recommended: yes, on `labeled` (only when the label is
  `lab`) and `synchronize` of a pull request that has it. Option: `labeled` only, and Tore removes
  and adds the label again to run once more.
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-3. Benchmark in this spec.** The style recalculation benchmark of
  [101](../101-fewer-style-recalcs/spec.md) and [102](../102-whole-window-invalidations/spec.md)
  (interleaved runs of `main` and a ref, medians of recalculations, elements and time over 30
  cycles, 1.4% limit on elements) lives in `.claude/bench/scripts/`, outside the repository.
  Recommended: a follow-up spec that moves it into `scripts/` and adds a `bench` input or a sibling
  workflow with the same structure. It is not needed by FR-1 to FR-15.
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-4. Which specs a pull request touches.** Recommended: FR-9 (changed spec folders, changed
  scenario files, and the importers of changed helpers), with the full run covering `src/`. Options:
  map `src/modules/<name>/` and `src/styles/<name>.scss` to specs; no automatic choice and a list in
  the pull request body. Neither option has a mapping in the repository today.
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-5. One job or a matrix.** Recommended: a matrix, one job per side and per kind of run
  (selection, full), after a setup job that checks the inputs, resolves the commits and the Vivaldi
  version, and before a summary job that reads the artifacts and writes the table and the comment.
  Repeats run one after the other inside their job. Option: one job that runs everything in turn.
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-6. Time limit.** Recommended: 30 minutes for each lab job and 5 for the setup and summary
  jobs, to be checked against the duration of a full run on `ubuntu-latest` in the first runs. The
  run limit inside the job follows the job limit, as in [047](../047-snapshot-watch/spec.md).
  Answer (Tore, 2026-12-11): as recommended.
- [x] **Q-7. Reuse by the snapshot watch.** Recommended: the new workflow reuses the download of
  `scripts/watch/` (apt index, package, dependencies); the snapshot watch keeps its flow and its
  issues in this spec. Moving it onto the new summary and limits is a follow-up.
  Answer (Tore, 2026-12-11): as recommended.

## References

- [046 Live verification](../046-live-verification/spec.md): `npm run live`, `--only`, the report.
- [047 Snapshot watch](../047-snapshot-watch/spec.md): the Linux lab in CI, the download of Vivaldi,
  the fixture extension, the tracking issues this spec leaves alone.
- [099 Releases always carry their packages](../099-release-assets/spec.md): the macOS runners that
  were not acquired; decisions kept in tested units of `scripts/`.
- [101 Fewer style recalculations](../101-fewer-style-recalcs/spec.md) and
  [102 Fewer whole-window style invalidations](../102-whole-window-invalidations/spec.md): the
  benchmark of Q-3.
- `.github/workflows/snapshot-watch.yml`, `scripts/live/cli.ts`, `scripts/watch/WatchRun.ts`.

## Amendment of 2026-12-11: the outcome skipped

Approved by Tore, 2026-12-11; not yet implemented. The code of 106 is in main (PR #549) and the spec stays `Approved` in the header (the index test accepts only the four statuses of the README; `In progress` is the word of the missing-features list, spec 098): Implemented follows T12, with AC-22 and AC-23, still open. The outcome `skipped` of
[046](../046-live-verification/spec.md#amendment-of-2026-12-11-skipped-dependents-and-shorter-waits) is a
check that was not run because its root check failed for a recognised cause. It is neither a pass nor a
failure, and the table and the gate of this spec have to say so.

### What changes

| | Today | After |
|---|---|---|
| Result of a run | `pass`, `fail`, `not checked` | Also `skipped` (046 FR-18) |
| Table cell | Passes out of runs | A scenario that was skipped in a run counts in no pass; the cell shows `skipped` |
| Class | `broken`, `not finished`, `intermittent`, `failing`, `new`, `removed`, `fixed`, `pass` | Also `skipped` |
| Gate | `main` is needed when a ref run has a `fail`, no outcome, or no result | Also when a ref run holds a `skipped` result |

### Requirements

- **FR-17.** THE `Tally` of a scenario SHALL count a `skipped` result in no pass and in no failure, and
  keep it in a count of its own; `LabTable` SHALL show it as the cell `skipped` (not `0/3`, not `-`).
- **FR-18.** `classify` SHALL have a class `skipped`, which is never `broken` and never `pass`. A scenario
  skipped in every run of `ref` has the class `skipped` whatever `main` did, and the row keeps the `main`
  side for context: `ref` skipped with `main` passing shows `main` 3/3, `ref` skipped with `main` failing shows
  `main` 0/3, both sides skipped shows `skipped` on both. A scenario skipped in some runs and passed in the
  others is `intermittent`. In the sort order `skipped` comes after `intermittent` and before `failing`.
- **FR-19.** `LabGate.mainNeeded` SHALL treat a `ref` run that holds a `skipped` result as not green, so `main`
  runs as planned: the gate cannot tell that the skipped checks pass, and the comparison on `main` shows
  whether the root also fails there.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-26 | THE table SHALL show a scenario skipped in a run as the cell `skipped` and count it in no pass | auto: `the table shows skipped as its own cell and not as a pass` |
| AC-27 | THE `classify` function SHALL give the class `skipped` to a scenario skipped in every run, and never `pass` | auto: `a scenario that is only skipped gets the class skipped` |
| AC-28 | WHEN a `ref` run holds a skipped result, THE gate SHALL report that `main` is needed | auto: `a ref run with a skipped check is not green for the gate` |

### Open questions of this amendment

- [x] **Q-B1. Class on the comparison.** Answer (Tore, 2026-12-11): `skipped` is a dedicated class on the
  comparison, never `broken` and never `pass`; the row keeps the `main` side for context (FR-18).
- [x] **Q-B2. The summary header.** Answer (Tore, 2026-12-11): the counts line orders
  `broken, intermittent, skipped, pass`, `skipped` before `pass`, shown only when above zero.
