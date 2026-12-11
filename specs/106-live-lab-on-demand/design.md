# 106 Live lab on demand in GitHub Actions: design

| | |
|---|---|
| Status | Draft |
| Approved | – |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-11; Q-1 to Q-7 answered "as recommended") |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [046 design](../046-live-verification/design.md) (`npm run live`, the report), [047 design](../047-snapshot-watch/design.md) (apt index, package, `xvfb`), [099 design](../099-release-assets/design.md) (pure units, one gateway, workflow read as text) |

It says **how**; the spec says **what**. Line numbers are those of `origin/main` `4ffb5352` (version
`0.93.4`, 2026-12-11). No payload code changes: the work is a new `scripts/lab/`, its tests in
`tests/lab/`, one new workflow and two small extractions in `scripts/live/` and `scripts/watch/`. The
decisions are classes with no `git`, network or process access (NFR-4); two thin adapters do that
access, and tests replace them with fakes.

## Approach

```text
workflow_dispatch (6 inputs) ─┐
pull_request labeled|synchronize, label lab, same repository ─┐
                              v
setup (5 min) ── LabInputs ─> LabPlanner ─> plan, matrix, depends
                              │  GitSources: resolve ref, main, changed files, ref's scenarios
                              │  AptIndex: the one Vivaldi build of the run
                              v
lab (matrix, 30 min each) ── LabJob: download once, N x `npm run live` of the side's commit
   ref-selection   ref-full-1..   main-selection   main-full-1..      one artifact per run
                              v
summary (5 min, always) ── LabTable ─> job summary, artifact lab-summary
                              v
comment (5 min, pull request only) ── PullRequestComment ─> one comment, updated in place
```

| Concern | Unit (new or changed) | File |
|---|---|---|
| Plan types and names | `LabPlan`, `LabJobPlan`, `RunOutcome`, `runName` | `scripts/lab/LabPlan.ts` |
| Input parsing (FR-1 to FR-3) | `LabInputs.parse` | `scripts/lab/LabInputs.ts` |
| Specs a pull request touches (FR-9) | `TouchedSpecs.of`, `ScenarioImports.of` | `scripts/lab/TouchedSpecs.ts` |
| Plan of runs (FR-3 to FR-8) | `LabPlanner` | `scripts/lab/LabPlanner.ts` |
| One lab job (FR-5, FR-7, FR-12, FR-14) | `LabJob` | `scripts/lab/LabJob.ts` |
| Table and classes (FR-10, FR-11, FR-14) | `LabTable` | `scripts/lab/LabTable.ts` |
| Pull request comment (FR-13) | `PullRequestComment` | `scripts/lab/PullRequestComment.ts` |
| `git` and scenario files | `LabSources`, `GitSources` | `scripts/lab/GitSources.ts` |
| Commands CI calls | `LabCommands`, `cli.ts` | `scripts/lab/LabCommands.ts`, `scripts/lab/cli.ts` |
| Flags of the watch (FR-7) | `watchLiveArgs` (extracted) | `scripts/watch/LiveArgs.ts` |
| Scenario files and unmatched entries | `ScenarioCatalog.loadFiles`, `ScenarioCatalog.unmatched` | `scripts/live/scenarios/ScenarioCatalog.ts` |
| The workflow | `live-lab.yml` | `.github/workflows/live-lab.yml` |

`package.json` gains `"lab": "tsx scripts/lab/cli.ts"` next to `watch` (line 20).

### Two checkouts per job, no new option for `npm run live`

The plan names two commits: `ref` and, when compared, `main`. Each lab job checks out the workflow's
own commit (the tooling, `github.sha`) at the workspace root and the commit under test in `subject/`,
and the tooling runs `npm run -s live -- …` with `subject/` as working directory. `npm run live`
therefore gets no repeat and no report-folder option: the `main` side, and any `ref` older than this
spec, run their own `npm run live`, which would not know a new option. Repeats are separate processes
(FR-5) and the report folder of each is moved aside by `LabJob` after the run, as `LiveHarness`
already empties `build/live/` before each start (`scripts/watch/LiveHarness.ts` line 41). NFR-6 holds
because `scripts/live/cli.ts` and `LiveOptions` do not change.

`subject/` lies inside the workspace, so a module the subject cannot resolve in its own `node_modules`
falls back to the tooling's; in the lab jobs the subject also gets its own `npm ci` (it builds with its
own esbuild and Sass).

### Rejected alternatives

- **One job that runs everything in turn.** Answered by Q-5: a full run takes about 13 minutes on
  `ubuntu-latest` (`WatchRun.ts` line 9), so a full run on `ref` and on `main` already exceeds one
  30-minute job.
- **`npm run watch -- run --no-issues` for each run.** It always takes the newest build, so `main`
  could get another Vivaldi than `ref` (FR-6), and it runs the issue code that this workflow must not
  reach (FR-15).
- **`pull_request_target`.** It would give fork code a write token (NFR-2).
- **The `gh` CLI for the comment.** An injected `fetch` is the pattern of `IssueTracker` (047) and is
  faked in tests without a process.

## Shared pieces (T1)

### LabPlan.ts: types and names

```ts
export type Side = 'ref' | 'main';
export type RunKind = 'selection' | 'full';

export interface LabJobPlan {
  id: string;
  side: Side;
  commit: string;
  kind: RunKind;
  only: string[];
  runs: number[];
}

export interface LabPlan {
  trigger: 'dispatch' | 'pull request';
  ref: string;
  refCommit: string;
  mainCommit: string | null;
  channel: Channel;
  vivaldi: PackageEntry;
  vivaldiVersion: string;
  selection: string[];
  repeat: number;
  full: boolean;
  compare: boolean;
  pullRequest: number | null;
  jobs: LabJobPlan[];
}

export type Stage = 'download' | 'live run' | 'time limit' | 'not started' | 'no result';

export interface RunOutcome {
  name: string;
  side: Side;
  kind: RunKind;
  run: number;
  commit: string;
  finished: boolean;
  stage: Stage | null;
  detail: string;
  results: CheckResult[];
}

export function runName(plan: LabPlan, job: LabJobPlan, run: number): string;
export function slug(selection: readonly string[]): string;
```

- `runName` is `lab-<side>-<slug>-<run>` for a selection job and `lab-<side>-full-<run>` for a full
  job, e.g. `lab-ref-080-2`, `lab-main-full-1`. It is the artifact name (FR-12) and the folder name
  the summary job reads back.
- `slug` joins the entries with `-` when every entry is a three-digit spec number and the result is at
  most 40 characters (`080-097`); otherwise it is `selection`. Scenario names hold spaces and commas,
  which artifact names do not take.
- Job ids: `ref-selection`, `ref-full-<n>`, `main-selection`, `main-full-<n>`.
- `PackageEntry` comes from `scripts/watch/AptIndex.ts` line 6, `Channel` from
  `scripts/watch/IssueText.ts`, `CheckResult` from `scripts/live/Report.ts` line 7.

### watchLiveArgs (FR-7)

```ts
export const FIXTURE_EXTENSION = 'tests/live/fixtures/extension';
export function watchLiveArgs(channel: Channel, root: string, version: string): string[];
```

Moved out of `WatchRun.ts` lines 12 and 85 into `scripts/watch/LiveArgs.ts`; `WatchRun` calls it, so
the flags of the watch and of the lab are one list: `--channel <c> --vivaldi <root> --vivaldi-version
<v> --no-sandbox --extension tests/live/fixtures/extension`. The watch's behavior does not change
(Q-7) and its tests stay green unchanged.

### ScenarioCatalog (two additions)

```ts
export interface ScenarioFile { file: string; scenario: Scenario; }
public static async loadFiles(folder: string): Promise<ScenarioFile[]>;
public static unmatched(scenarios: Scenario[], only: string[]): string[];
```

`load` becomes `loadFiles(...).map(({ scenario }) => scenario)` (same order, line 52). `unmatched`
returns, in input order, the entries that are neither a scenario name nor a scenario spec. `select`
(line 64) is unchanged, so an unknown `--only` of `npm run live` still selects nothing silently
(NFR-6, and the `nothing` assertion of `tests/live/LiveChecks.test.ts`).

## The units

### LabInputs.parse (FR-1 to FR-3, Q-1)

```ts
export interface LabInputs {
  ref: string;
  channel: Channel;
  only: string[];
  repeat: number;
  full: boolean;
  compare: boolean;
}
export class LabInputError extends Error {}
public static parse(raw: Readonly<Record<string, string | undefined>>): LabInputs;
```

`raw` holds the six inputs as strings, as the workflow passes them through the environment.

| Input | Rule | Default |
|---|---|---|
| `ref` | Required; `^[A-Za-z0-9][A-Za-z0-9._/-]*$`, no `..` | none |
| `channel` | `stable` or `snapshot` | `stable` |
| `only` | Split at `;`, each entry trimmed, empty entries dropped, duplicates dropped | empty |
| `repeat` | `^\d+$`, from 1 to 10 | `1` |
| `full`, `compare` | `true` or `false` | `false` |

Every problem is collected and thrown in one `LabInputError`, one line each, naming the input, e.g.
`Input "repeat" must be a whole number from 1 to 10, got "12".` and `Input "channel" must be stable
or snapshot, got "beta".` The ref pattern also keeps a ref out of `git` options (no leading `-`).

### TouchedSpecs and ScenarioImports (FR-9, Q-4)

```ts
export interface ScenarioSource { file: string; spec: string; text: string; }
export class ScenarioImports {
  public static of(text: string): string[];
}
export class TouchedSpecs {
  public static of(changed: readonly string[], scenarios: readonly ScenarioSource[], helpers: ReadonlyMap<string, string>): string[];
}
```

- `ScenarioImports.of` returns the sibling files a source imports: every `from './<name>.js'` and
  `import './<name>.js'` in the text, multi-line imports included (`/(?:from|import)\s+'\.\/([\w.-]+)\.js'/g`),
  mapped to `<name>.ts`. Imports of `../../../scripts/…` and `../../../src/…` are not helpers.
- `TouchedSpecs.of` takes the changed paths of the pull request, the `.live.ts` files of `ref` with
  their spec and text, and the text of each helper of `tests/live/scenarios/` (file name to text). It
  returns, sorted and without duplicates:
  1. `NNN` of every changed path `specs/NNN-<name>/…`;
  2. the spec of every changed `tests/live/scenarios/<file>.live.ts` that exists on `ref`;
  3. the spec of every scenario whose imports reach a changed helper `tests/live/scenarios/<file>.ts`
     directly or through other helpers (a breadth-first closure over `ScenarioImports.of`).
- Changes under `src/`, deleted scenario files and paths elsewhere add nothing: the full run covers
  them, and a deleted scenario shows as `removed`.

### LabPlanner (FR-3 to FR-9, AC-1, AC-3 to AC-5, AC-7, AC-11)

```ts
export interface LabSources {
  resolve(ref: string): string | null;
  mainCommit(): string;
  changedFiles(head: string): string[];
  scenarios(commit: string): Promise<ScenarioSource[]>;
  helpers(commit: string): Promise<Map<string, string>>;
  vivaldi(channel: Channel): Promise<PackageEntry>;
}
export interface PullRequestEvent { number: number; head: string; headRef: string; }
export class LabPlanner {
  constructor(sources: LabSources);
  public async forDispatch(inputs: LabInputs): Promise<LabPlan>;
  public async forPullRequest(event: PullRequestEvent): Promise<LabPlan>;
}
```

`forDispatch`, in this order, so nothing is downloaded before the inputs are known good (FR-3):

1. `resolve(inputs.ref)`; `null` throws `LabInputError('Input "ref" does not name a branch, tag or
   commit of this repository: "<ref>".')`.
2. When `only` is not empty: `scenarios(refCommit)` and `ScenarioCatalog.unmatched`; a non-empty
   result throws `Input "only": no scenario of <ref> is named or numbered "<entry>".`, one line per
   entry.
3. `mainCommit()` when `compare`, else `null`.
4. `vivaldi(channel)`: the newest entry of the channel in the apt index, once for the whole run, so
   both sides get the same build (FR-6); `vivaldiVersion` is `upstreamVersion(entry.version)`.
5. The jobs, from the rules below.

`forPullRequest` uses Q-1's fixed values: `ref` is the head sha, shown as `headRef`; `channel`
`stable`; `repeat` 3; `full` true; `compare` true. The selection is `TouchedSpecs.of(changedFiles(head),
scenarios(head), helpers(head))`, then kept only where a scenario of `ref` has that spec: a touched spec
with no scenario is dropped, not refused (AC-11). No `LabInputError` is possible after a valid event.

Job rules, for the `ref` side and, when `compare`, the same for `main` with `mainCommit`:

| Selection | `full` | Jobs per side |
|---|---|---|
| empty | any | `full-1` to `full-<repeat>`, one run each (FR-4) |
| not empty | false | `selection` with runs 1 to `repeat` |
| not empty | true | `selection` with runs 1 to `repeat`, and `full-1` |

A selection job holds its repeats one after the other (Q-5). A full run alone takes most of a 30-minute
job, so repeats of the full catalog (FR-4) are one job each: the only way `repeat` 3 on an empty
selection fits the limits of Q-6 and NFR-3. The `main` jobs get the same `only` list; entries that
match nothing on `main` (a scenario new on `ref`) just select less there and show as `new`.

### LabJob (FR-5, FR-7, FR-12, FR-14, AC-6, AC-8)

```ts
export interface LabJobParts {
  fetchPackage(entry: PackageEntry, folder: string, signal: AbortSignal): Promise<string>;
  runLive(args: string[], signal: AbortSignal): Promise<void>;
  readReport(): Promise<{ results: CheckResult[] } | null>;
  saveRun(position: number, outcome: RunOutcome): Promise<void>;
  output(key: string, value: string): Promise<void>;
  workDir: string;
}
export const LAB_TIME_LIMIT_MINUTES = 24;
export class LabJob {
  constructor(parts: LabJobParts, now?: () => number);
  public async run(plan: LabPlan, jobId: string): Promise<RunOutcome[]>;
}
```

1. A deadline of `LAB_TIME_LIMIT_MINUTES` from the start, as `WatchRun` keeps 13 minutes inside its
   20-minute job (`WatchRun.ts` line 9): 6 minutes stay for checkout, two `npm ci`, `apt` and the
   uploads, inside the 30 minutes of Q-6.
2. `fetchPackage(plan.vivaldi, <workDir>/vivaldi, signal)` once. An error marks every run of the job
   `not finished`, stage `download`, with the message as detail.
3. For each run, in order: `runLive([...watchLiveArgs(channel, root, vivaldiVersion), ...only.flatMap((e) =>
   ['--only', e])], signal)`, where the signal aborts at the deadline; then `readReport()`.
   - Report present with no `live run` result (`RUN_FAILURE`, `scripts/live/LiveRun.ts` line 54):
     `finished`, its results kept.
   - Report with a `live run` result, or no report: `not finished`, stage `live run`, the detail of
     that result or `no report was written`.
   - Deadline reached during the run: stage `time limit`; runs after it are not started and get stage
     `not started` with `stopped at the time limit of 24 min`.
4. `saveRun(position, outcome)` after each run: the adapter copies `subject/build/live/` to
   `runs/<position>/` and writes `outcome.json` there. Then `output('name<position>', runName(...))`,
   appended to `GITHUB_OUTPUT` at once, so the upload steps find the names even when the step fails
   later.

The job is green whatever the scenarios did, as the watch is (047 design, Approach): the verdict is in
the summary table. It is red only when the tooling itself fails.

### LabTable (FR-10, FR-11, FR-14, AC-12 to AC-15)

```ts
export type RowClass = 'broken' | 'fixed' | 'intermittent' | 'failing' | 'new' | 'removed' | 'pass' | 'not finished';
export interface Tally { passes: number; runs: number; }
export class LabTable {
  public static classify(ref: Tally | null, main: Tally | null, compared: boolean): RowClass;
  public static render(plan: LabPlan, outcomes: readonly RunOutcome[], runUrl: string): string;
}
```

`render` first completes the outcomes: every run the plan holds (by `runName`) that has no outcome
becomes `not finished`, stage `no result`, detail `the lab job left no result` (a job that failed before
`LabJob` ran, or was cancelled).

Tallies are per check name and per side, over the finished runs of that side, selection and full runs
together. A result counts when its outcome is `pass` or `fail`; `not checked` counts in neither, and a
name with no counted result is not listed. Every check of the report is a row (the boot check, each
`selector …` result and each scenario), so a broken selector shows as well.

`classify`, applied top to bottom:

| Case | Class |
|---|---|
| Present only on `ref` and the comparison was made | `new` |
| Present only on `main` | `removed` |
| Passes and fails on one side | `intermittent` |
| Both sides present, `main` passes every run, `ref` fails every run | `broken` |
| Both sides present, `main` fails every run, `ref` passes every run | `fixed` |
| Fails every run on every side present | `failing` |
| Otherwise (passes every run) | `pass` |

The comparison is made when `compare` is true and the `main` side has at least one finished run;
otherwise the classes come from `ref` alone (`pass`, `intermittent` or `failing`) and the header says
why (`main: not compared` or `main: no finished run`). `intermittent` comes before `broken` and
`fixed` (AC-14): `main` 3/3 with `ref` 2/3 is `intermittent`, and the counts show the difference.

Output, in this order, ending with one newline:

```text
## Live lab: <ref> (<refCommit 8>) vs main (<mainCommit 8>)

Vivaldi <channel> <vivaldiVersion>. Selection: <entries joined by "; "> x<repeat>[, full catalog x1]. [Run](<runUrl>)

broken 1, intermittent 2, pass 140

| Check | ref | main | Class |
|---|---|---|---|
| library opens a panel with the panel bar hidden | 2/3 | 3/3 | intermittent |
| run main full 1: download | – | – | not finished |
```

- Without comparison the title is `## Live lab: <ref> (<sha>)` and the `main` column is absent.
- Rows sort by class (`broken`, `not finished`, `intermittent`, `failing`, `new`, `removed`, `fixed`,
  `pass`), then by name. A `not finished` row is `run <side> <kind> <run>: <stage>`, one per run, and its
  detail follows the table as `- <row>: <detail>`.
- A `|` in a check name is written `\|`.

### PullRequestComment (FR-13, AC-16)

```ts
export const COMMENT_MARK = '<!-- vivarcdi-live-lab -->';
export class PullRequestComment {
  constructor(repository: string, token: string, fetchImpl?: GitHubFetch);
  public async write(pullRequest: number, markdown: string): Promise<string>;
}
```

- Lists `GET /repos/<repo>/issues/<n>/comments?per_page=100&page=<p>` until a page holds fewer than
  100, and takes the first comment whose body starts with `COMMENT_MARK` and whose author is
  `github-actions[bot]`.
- Found: `PATCH /repos/<repo>/issues/comments/<id>` with `COMMENT_MARK\n` plus the markdown; returns
  `updated <id>`. Not found: `POST /repos/<repo>/issues/<n>/comments`; returns `created <id>`.
- GitHub serves the conversation comments of a pull request on the `issues/<n>/comments` path; the
  `pull-requests: write` permission covers it. Only the pull request number of the event reaches
  `write`, so no issue can be written (FR-15). `GitHubFetch` is the type of
  `scripts/watch/IssueTracker.ts` line 4. A refused request throws with the status.

### GitSources (the only adapter that runs `git`)

`GitSources implements LabSources`, constructed with the workspace root and a work folder
(`build/lab`). It uses `execFileSync('git', …)` as `GhReleaseGateway` does:

| Method | Calls |
|---|---|
| `resolve(ref)` | `git rev-parse --verify --quiet <x>^{commit}` for `refs/remotes/origin/<ref>`, `refs/tags/<ref>`, then `<ref>`; the first sha, else `null` |
| `mainCommit()` | `git rev-parse refs/remotes/origin/main` |
| `changedFiles(head)` | `git diff --name-only $(git merge-base refs/remotes/origin/main <head>) <head>` |
| `scenarios(commit)` | `git worktree add --detach build/lab/<commit> <commit>` once, then `ScenarioCatalog.loadFiles` on its `tests/live/scenarios` and the text of each file |
| `helpers(commit)` | the same worktree: every `tests/live/scenarios/*.ts` that is not `.live.ts`, by name |
| `vivaldi(channel)` | `AptIndex.download().newest('vivaldi-<channel>')` (Q-7: the watch's code, reused) |

The setup checkout has `fetch-depth: 0`, so branches, tags and the pull request head are local.

### LabCommands and cli.ts

`cli.ts` parses arguments and the environment, builds `LabCommands` and dispatches, as
`scripts/release/cli.ts` does. Inputs come only from the environment, never from the command line,
so no input text reaches a shell.

| Command | Reads | Does | Writes |
|---|---|---|---|
| `plan` | `LAB_EVENT`, `LAB_REF`, `LAB_CHANNEL`, `LAB_ONLY`, `LAB_REPEAT`, `LAB_FULL`, `LAB_COMPARE`, `LAB_PR`, `LAB_HEAD`, `LAB_HEAD_REF` | `LabInputs.parse` and `forDispatch`, or `forPullRequest` | `GITHUB_OUTPUT`: `plan=<json>`, `matrix=<json>`, `depends=<Depends>`; the plan in the job summary |
| `run --job <id> --subject <dir> --out <dir>` | `LAB_PLAN` | `LabJob.run` with `LiveHarness` (`npm run -s live --`, cwd `<subject>`, report `<subject>/build/live`) | `runs/<n>/`, `GITHUB_OUTPUT` names |
| `summary --runs <dir> --out <file>` | `LAB_PLAN`, `GITHUB_*` for the run URL | reads every `<dir>/*/outcome.json`, `LabTable.render` | `<file>` and `GITHUB_STEP_SUMMARY` |
| `comment --pr <n> --body <file>` | `GITHUB_TOKEN`, `GITHUB_REPOSITORY` | `PullRequestComment.write` | one line, `created <id>` or `updated <id>` |

A `LabInputError` prints `::error title=live-lab::<line>` for each line and exits 1; a usage error
exits 2. `matrix` is `{"include":[{"id":"ref-selection","side":"ref","commit":"<sha>"},…]}`.

## The workflow (`.github/workflows/live-lab.yml`)

```yaml
name: live-lab

on:
  workflow_dispatch:
    inputs:
      ref: { description: Branch, tag or commit to test, type: string, required: true }
      channel: { description: Vivaldi channel, type: choice, options: [stable, snapshot], default: stable }
      only: { description: Scenario names or spec numbers, separated by semicolons, type: string, default: '' }
      repeat: { description: Runs of the selection, 1 to 10, type: string, default: '1' }
      full: { description: Also run the full catalog once, type: boolean, default: false }
      compare: { description: Make the same runs on main, type: boolean, default: false }
  pull_request:
    types: [labeled, synchronize]

permissions: {}

concurrency:
  group: >-
    ${{ github.event.action == 'labeled' && github.event.label.name != 'lab'
        && format('live-lab-other-{0}', github.run_id)
        || format('live-lab-{0}', github.event.pull_request.number || inputs.ref) }}
  cancel-in-progress: true
```

`repeat` is a string input so that `LabInputs` gives the message of FR-3; a `choice` would be checked
by GitHub with its own text. Workflow-level `permissions: {}` leaves each job only what it declares.

### setup

```yaml
setup:
  if: >-
    github.event_name == 'workflow_dispatch'
    || (github.event.pull_request.head.repo.full_name == github.repository
        && ((github.event.action == 'labeled' && github.event.label.name == 'lab')
            || (github.event.action == 'synchronize'
                && contains(github.event.pull_request.labels.*.name, 'lab'))))
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions: { contents: read }
  outputs:
    plan: ${{ steps.plan.outputs.plan }}
    matrix: ${{ steps.plan.outputs.matrix }}
    depends: ${{ steps.plan.outputs.depends }}
```

Steps: `actions/checkout@v7` with `fetch-depth: 0`, `actions/setup-node@v7` (`.nvmrc`, npm cache),
`npm ci`, then `npm run -s lab -- plan` with `id: plan` and the `LAB_*` variables in `env`, each from
`inputs.*` or `github.event.pull_request.*` (`LAB_EVENT: ${{ github.event_name }}`). No `run:` line
holds a `${{ inputs.* }}` or `${{ github.event.* }}` expression.

### lab

```yaml
lab:
  needs: setup
  runs-on: ubuntu-latest
  timeout-minutes: 30
  permissions: { contents: read }
  strategy:
    fail-fast: false
    matrix: ${{ fromJSON(needs.setup.outputs.matrix) }}
```

1. `actions/checkout@v7` (the tooling, the workflow's commit).
2. `actions/checkout@v7` with `ref: ${{ matrix.commit }}` and `path: subject`.
3. `actions/setup-node@v7`; `npm ci`; `npm ci` with `working-directory: subject`.
4. `sudo apt-get update` and `sudo apt-get satisfy -y --no-install-recommends "xvfb, ${DEPENDS}"`
   with `DEPENDS: ${{ needs.setup.outputs.depends }}` (the watch's step, `snapshot-watch.yml` lines
   46-51, on the planned build).
5. `id: lab`: `xvfb-run -a -s "-screen 0 1920x1200x24" npm run -s lab -- run --job "${JOB}" --subject
   subject --out runs` with `JOB: ${{ matrix.id }}` and `LAB_PLAN: ${{ needs.setup.outputs.plan }}`.
   The screen is the watch's (line 57); `LabWindow` pins the lab window to 1260x1004 inside it, as in
   every live run (`scripts/live/LabWindow.ts` line 23).
6. Ten steps `actions/upload-artifact@v4`, one per position 1 to 10 (`repeat` is at most 10):
   `if: always() && steps.lab.outputs.name<n> != ''`, `name: ${{ steps.lab.outputs.name<n> }}`,
   `path: runs/<n>/`, `if-no-files-found: warn`.

### summary

```yaml
summary:
  needs: [setup, lab]
  if: always() && needs.setup.result == 'success'
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions: { contents: read }
```

Steps: checkout, setup-node, `npm ci`; `actions/download-artifact@v4` with `pattern: lab-*-*` and
`path: runs` (one folder per artifact); `npm run -s lab -- summary --runs runs --out
build/lab-summary.md` with `LAB_PLAN`; `actions/upload-artifact@v4` of `build/lab-summary.md` as
`lab-summary`. The pattern does not match `lab-summary`.

### comment

```yaml
comment:
  needs: [setup, summary]
  if: always() && github.event_name == 'pull_request' && needs.summary.result == 'success'
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions: { contents: read, pull-requests: write }
```

Steps: checkout, setup-node, `npm ci`, download `lab-summary`, then `npm run -s lab -- comment --pr
"${PR}" --body lab-summary.md` with `PR: ${{ github.event.pull_request.number }}` and `GITHUB_TOKEN:
${{ github.token }}`.

### What does not change

`snapshot-watch.yml`, its issues, its schedule and its 20-minute limit (Q-7); `WatchRun` apart from
calling `watchLiveArgs`; `tests.yml` (the lab is not a required check); `npm run live` and its options
(NFR-6).

## Acceptance criteria and tests

Names are the `auto:` texts, verbatim.

| AC | Check | File |
|---|---|---|
| AC-1 | auto: `the dispatch inputs become a lab plan` | `tests/lab/LabPlanner.test.ts` |
| AC-2 | auto: `the selection is split at semicolons` | `tests/lab/LabInputs.test.ts` |
| AC-3 | auto: `invalid inputs stop the run before the lab starts` | `tests/lab/LabPlanner.test.ts` |
| AC-4 | auto: `a selection that matches no scenario is refused` | same |
| AC-5 | auto: `an empty selection runs the full catalog` | same |
| AC-6 | auto: `each repeat runs in its own lab with its own report` | `tests/lab/LabJob.test.ts` |
| AC-7 | auto: `main is compared on the same Vivaldi build` | `tests/lab/LabPlanner.test.ts` |
| AC-8 | auto: `the lab runs with the flags of the snapshot watch` | `tests/lab/LabJob.test.ts` |
| AC-9 | auto: `a pull request selects the specs of its spec folders and scenarios` | `tests/lab/TouchedSpecs.test.ts` |
| AC-10 | auto: `a scenario helper selects the scenarios that import it` | same |
| AC-11 | auto: `a pull request without live scenarios runs the full catalog only` | `tests/lab/LabPlanner.test.ts` |
| AC-12 | auto: `the summary lists each scenario with its passes per side` | `tests/lab/LabTable.test.ts` |
| AC-13 | auto: `the difference versus main classifies each scenario` | same |
| AC-14 | auto: `a scenario that passes and fails in the repeats is intermittent` | same |
| AC-15 | auto: `a lab run that stops early is shown as not finished` | same |
| AC-16 | auto: `the pull request comment is written once and then updated` | `tests/lab/PullRequestComment.test.ts` |
| AC-17 | auto: `the lab label starts a run when added and on each push` | `tests/lab/LabWorkflow.test.ts` |
| AC-18 | auto: `the label run only starts for branches of this repository` | same |
| AC-19 | auto: `only the comment job may write to the pull request` | same |
| AC-20 | auto: `the lab workflow never writes to an issue` | same |
| AC-21 | auto: `every lab run uploads its report as an artifact` | same |
| AC-22 | manual | the checklist of the last task |
| AC-23 | manual | the checklist of the last task |

What each test asserts:

- **AC-1.** `forDispatch` with a fake `LabSources` and inputs `ref=fix/x`, `snapshot`, `080`, repeat 3,
  full, compare: the plan holds the resolved commit, the channel, the selection `['080']`, repeat 3,
  `full` and `compare` true, and the jobs `ref-selection` (runs 1 to 3), `ref-full-1`,
  `main-selection`, `main-full-1`.
- **AC-2.** `parse` of `only` `" 080 ; a, b c ;;097"` gives `['080', 'a, b c', '097']`; a name with
  a comma and spaces stays one entry. That each entry becomes one `--only` is asserted in AC-8.
- **AC-3.** A channel `beta`, a repeat `0`, `11` and `two`, and a ref the fake cannot resolve each throw
  a `LabInputError` whose message names `channel`, `repeat` or `ref`; the fake records that
  `vivaldi` was never called.
- **AC-4.** `only` `080;no such scenario` throws a message that names `no such scenario` and not `080`;
  `vivaldi` was never called.
- **AC-5.** Empty `only`, repeat 2, `full` false: jobs `ref-full-1` and `ref-full-2`, one run each, each
  with an empty `only`.
- **AC-6.** `LabJob.run` on a selection job with runs 1 to 3: `runLive` is called three times,
  `saveRun` gets positions 1, 2, 3 with the names `lab-ref-080-1` to `lab-ref-080-3`, the package is
  fetched once, and `readReport` is read after each run.
- **AC-7.** With `compare`, every `main` job has the `mainCommit` and the plan holds one `vivaldi`
  entry; `vivaldi` was called once.
- **AC-8.** The arguments of each `runLive` call equal `[...watchLiveArgs(channel, root, version),
  '--only', '080']` and contain `--no-sandbox` and `--extension tests/live/fixtures/extension`.
- **AC-9.** Changed `specs/080-…/spec.md`, `tests/live/scenarios/x.live.ts` (spec `097`) and
  `src/modules/a.ts` give `['080', '097']`.
- **AC-10.** A changed `column.ts`, imported by `fixedEnds.ts` (multi-line import) that one scenario of
  spec `105` imports, gives `['105']`; a scenario that imports only `scripts/live/…` is not selected.
- **AC-11.** `forPullRequest` with only `src/` changes, and with a changed spec folder that has no
  scenario: jobs `ref-full-1` and `main-full-1` only.
- **AC-12.** `render` with three `ref` runs and three `main` runs lists every check name once with
  `2/3` and `3/3` style cells and the class column; the title names both commits, the channel and the
  Vivaldi version.
- **AC-13.** `classify` table: broken, fixed, failing, new, removed and pass from the two tallies.
- **AC-14.** `ref` 2/3 with `main` 3/3, and `main` 1/3 with `ref` 3/3, are `intermittent`.
- **AC-15.** An outcome with stage `download`, and a planned run with no outcome, give rows
  `run main full 1: download` and `run ref selection 2: no result`, class `not finished`, and their
  results are not counted.
- **AC-16.** A fake `fetch` with no marked comment gets one POST; on the second `write` it lists the
  created comment and gets one PATCH to its id and no POST. A comment by another author with the
  mark is not touched.
- **AC-17.** The `on:` block holds `pull_request` with `types: [labeled, synchronize]`; the `setup`
  job's `if` tests `github.event.label.name == 'lab'` for `labeled` and the labels of the pull request
  for `synchronize`.
- **AC-18.** The file has no `pull_request_target`; the `setup` job's `if` compares
  `github.event.pull_request.head.repo.full_name` with `github.repository`; `lab` needs `setup`.
- **AC-19.** The file sets `permissions: {}` at the top; `setup`, `lab` and `summary` declare
  `contents: read` and no `write`; only `comment` holds `pull-requests: write`.
- **AC-20.** The file holds no `issues:` permission, no `gh issue`, no `npm run -s watch -- run` and no
  `/issues` path; `PullRequestComment.ts` writes only through `issues/<n>/comments` of the event's
  number (asserted in AC-16).
- **AC-21.** The `lab` job holds ten `actions/upload-artifact@v4` steps with `always()`, names from
  `steps.lab.outputs.name<n>` and paths `runs/<n>/`.

The workflow tests read the file as text with `tests/release/support/WorkflowFile.ts` (no YAML parser,
as in 099) and assert on one job block at a time.

Supporting tests with no AC (they name their own behavior): `the inputs name the field that is wrong`
(`LabInputs`), `scenario imports include multi-line and side-effect imports` (`ScenarioImports`),
`unmatched lists the entries that select no scenario` and `loadFiles keeps the order of load`
(`tests/live/LiveChecks.test.ts`), `the watch keeps its live arguments` (`tests/watch/WatchRun.test.ts`),
`a run that reaches the time limit leaves the later runs not started` and `a download error marks every
run of the job` (`LabJob`), `the workflow inputs reach the scripts through the environment only` and
`the full runs of main and ref are separate jobs` (`LabWorkflow`).

## Manual checks of AC-22 and AC-23

Once the workflow is on `main` (a `workflow_dispatch` workflow can only be dispatched from the default
branch's file):

- AC-22: `gh workflow run live-lab.yml -f ref=<branch> -f only=080 -f repeat=3 -f compare=true`, then
  `gh run watch`; the run page shows the summary table with both commits, the channel and the Vivaldi
  version, and six artifacts `lab-ref-080-1..3` and `lab-main-080-1..3`, each with `report.md`,
  `report.json`, `vivaldi.log` and `outcome.json`.
- AC-23: add the label `lab` to an open pull request of this repository; when the run ends, the pull
  request holds one comment that starts with the table; push one commit; after the second run the same
  comment shows the new commit and no second comment exists.

## Docs and version

Branch `features/live-lab` from `origin/main`: minor bump read late (`0.93.4` to `0.94.0` today) in
`package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`. `CHANGELOG.md` gets an
`Added` entry. `CONTRIBUTING.md` gets a Tooling row for `npm run lab -- plan|run|summary|comment` (what
`live-lab.yml` runs) and one sentence on `gh workflow run live-lab.yml`; `docs/architecture.md` gets a
`Live lab on demand` section after `Snapshot watch` (line 277) with the unit table. The label `lab` is
created once in the repository (`gh label create lab`) by the lead, which needs no workflow permission.

## Risks

| Risk | Mitigation |
|---|---|
| A full run takes more than 24 minutes on `ubuntu-latest` | Q-6: read the duration of the first runs; the constant and `timeout-minutes` change together |
| Ten repeats of a large selection do not fit one job | Late runs become `not finished`, stage `not started`, never failures (FR-14) |
| Another label on a labelled pull request cancels its lab run | The concurrency group of a `labeled` event for another label is unique to its run |
| Two dispatches on the same ref cancel each other | Intended by NFR-5; a different ref (a tag or a sha) runs in parallel |
| The apt index drops the planned build before a lab job downloads it | That job's runs show `not finished`, stage `download`; a new dispatch plans the new build |
| Loading `ref`'s scenarios in setup runs `ref`'s module code | Only for this repository's branches (NFR-2); setup has `contents: read` and no secret |
| `issues/<n>/comments` refused with `pull-requests: write` | AC-23 reads the real result; the comment job is the only one affected |
| An output too large for `GITHUB_OUTPUT` | The plan holds commits, names and one package entry, a few kilobytes; far below 1 MB |
