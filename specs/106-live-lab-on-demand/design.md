# 106 Live lab on demand in GitHub Actions: design

| | |
|---|---|
| Status | Draft |
| Approved | – |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-11; Q-1 to Q-7 answered "as recommended"; revised by Tore's decision of 2026-12-11) |
| Revision | 2026-12-11, after Tore's review: `main` gated on the pull request trigger, repeat 5 on pull requests, static imports only, no forks, workflow comments, measured limits; pending Tore's approval |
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
lab-ref (matrix_ref, 30 min each, live-lab-job.yml) ── LabJob: download once, N x `npm run live`
   ref-selection   ref-full-1..                                       one artifact per run
lab-main-direct (dispatch with compare: next to lab-ref) ── the same on main
   main-selection   main-full-1..                                     one artifact per run
                              v
gate (pull request, 5 min, always) ── LabGate: ref outcomes ─> main-needed
                              v  only when main-needed is true
lab-main-gated (pull request) ── the same on main, after the gate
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
| Whether `main` runs (FR-6) | `LabGate` | `scripts/lab/LabGate.ts` |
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
- **`main` in parallel with `ref` on every trigger.** Revised by Tore on 2026-12-11: on a pull
  request whose `ref` runs are all green the `main` runs classify nothing, so they wait for the gate.
  On a dispatch they stay parallel with `ref`.
- **One `lab-main` job that needs the gate on both triggers.** `needs` cannot depend on the event, so
  a dispatch with `compare` would wait for `ref` and take up to twice the wall time. Two calling jobs
  with exclusive `if:` keep both paths.
- **The ten upload steps in each lab job.** Three calling jobs would carry them three times; the
  reusable workflow holds them once.
- **The gate inside the planner.** The plan is made before any run; whether `main` is needed is only
  known after the `ref` runs, so it is a separate unit and job (AC-7 stays true).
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
- `TouchedSpecs` follows static imports only. A dynamic `import(` or a `require(` in a scenario source
  would hide a dependency from the closure, so AC-25 keeps them out of `tests/live/scenarios/`
  (FR-9).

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
`stable`; `repeat` 5 (`PULL_REQUEST_REPEAT = 5`, exported by `LabPlanner.ts`); `full` true; `compare`
true. `repeat` applies to the selection job only: the full catalog is always the one job `full-1` with
runs `[1]`, also when the selection is empty (FR-4, FR-8). The selection is `TouchedSpecs.of(changedFiles(head),
scenarios(head), helpers(head))`, then kept only where a scenario of `ref` has that spec: a touched spec
with no scenario is dropped, not refused (AC-11). No `LabInputError` is possible after a valid event.

Job rules, for the `ref` side and, when `compare`, the same for `main` with `mainCommit`:

| Selection | `full` | Jobs per side |
|---|---|---|
| empty | any | on a dispatch `full-1` to `full-<repeat>`, one run each; on a pull request `full-1` only (FR-4) |
| not empty | false | `selection` with runs 1 to `repeat` |
| not empty | true | `selection` with runs 1 to `repeat`, and `full-1` |

A selection job holds its repeats one after the other (Q-5). A full run alone takes most of a 30-minute
job, so repeats of the full catalog (FR-4) are one job each: the only way `repeat` 3 on an empty
selection of a dispatch fits the limits of Q-6 and NFR-3. The `main` jobs get the same `only` list; entries that
match nothing on `main` (a scenario new on `ref`) just select less there and show as `new`.

#### Repeat 5 on a pull request (FR-8)

Probability of seeing at least one failure of a scenario that fails with probability `p` in each
run, over `n` runs: `1 - (1 - p)^n`.

| p per run | n=3 | n=5 | n=10 |
|---|---|---|---|
| 0.05 | 14% | 23% | 40% |
| 0.10 | 27% | 41% | 65% |
| 0.20 | 49% | 67% | 89% |
| 0.50 | 88% | 97% | 99.9% |

Five is a compromise between that probability and the time of a job, not a guarantee: a scenario that
fails one run in ten passes all five runs more often than not, and a missed intermittent failure is
expected. With repeat 5 a wide selection can reach the 24-minute deadline of `LabJob` and lose its
last repetitions as `not started` (FR-14); that is accepted, and the table shows those runs as
`not finished`. The gate counts a `not started` run as not green (see [LabGate](#labgate-fr-6-ac-24)),
so `main` then runs even when every completed `ref` run was green: conservative, and it makes the
saving of the gate less reliable on wide selections.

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

1. A deadline of `LAB_TIME_LIMIT_MINUTES` from the start, as `WatchRun` keeps its own limit below its
   job timeout (`TIME_LIMIT_MINUTES` in `WatchRun.ts`; 30 inside 40 since PR #548): 6 minutes stay for checkout, two `npm ci`, `apt` and the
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
export interface Comparison { compare: boolean; mainNeeded: boolean; mainFinishedRuns: number; }
export class LabTable {
  public static classify(ref: Tally | null, main: Tally | null, comparison: Comparison): RowClass;
  public static render(plan: LabPlan, outcomes: readonly RunOutcome[], runUrl: string, mainNeeded: boolean): string;
}
```

`render` first completes the outcomes: every run the plan holds (by `runName`) that has no outcome
becomes `not finished`, stage `no result`, detail `the lab job left no result` (a job that failed before
`LabJob` ran, or was cancelled). When `mainNeeded` is false (the gate skipped `lab-main-gated`), the `main`
runs of the plan are not completed: they were never meant to run.

Tallies are per check name and per side, over the finished runs of that side, selection and full runs
together. A result counts when its outcome is `pass` or `fail`; `not checked` counts in neither, and a
name with no counted result is not listed. Every check of the report is a row (the boot check, each
`selector …` result and each scenario), so a broken selector shows as well.

`classify` decides itself whether the comparison was made, `compare && mainNeeded && mainFinishedRuns >
0`, so no caller can pass `plan.compare` alone and turn a `ref`-only row into `new` when `main` was
skipped. `render` builds the `Comparison` from the plan, its `mainNeeded` argument and the finished
`main` outcomes. Applied top to bottom:

| Case | Class |
|---|---|
| Present only on `ref` and the comparison was made | `new` |
| Present only on `main` | `removed` |
| Passes and fails on one side | `intermittent` |
| Both sides present, `main` passes every run, `ref` fails every run | `broken` |
| Both sides present, `main` fails every run, `ref` passes every run | `fixed` |
| Fails every run on every side present | `failing` |
| Otherwise (passes every run) | `pass` |

The comparison is made when `compare` is true, `mainNeeded` is true and the `main` side has at least
one finished run; otherwise the classes come from `ref` alone (`pass`, `intermittent` or `failing`)
and the header says why (`main: not compared`, `main: not run, every ref run passed` or
`main: no finished run`). The gated `main` of FR-6 therefore needs no new class: a skipped `main` is
the absent `main` this table already handles. `intermittent` comes before `broken` and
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

### LabGate (FR-6, AC-24)

```ts
export class LabGate {
  public static mainNeeded(plan: LabPlan, refOutcomes: readonly RunOutcome[]): boolean;
}
```

Applied top to bottom:

| Case | `main-needed` |
|---|---|
| The plan holds no `main` job (`compare` false) | `false` |
| `plan.trigger` is `dispatch` | `true` |
| A `ref` run of the plan has no outcome, is not finished, holds a `fail` result, or is finished with no result at all | `true` |
| Otherwise (every `ref` run finished and green) | `false` |

A `ref` run with no outcome, not finished (`not started` included), or finished with zero results
counts as not green: the gate cannot tell it passed, so `main` runs as planned. `not checked` results count as neither.

Main runs are conditional on the pull request trigger only. When the ref side is green in every run
(selection and full), the gate job leaves main-needed false and the lab-main job is skipped: there is
nothing to classify. When any ref run fails, both main-selection and main-full run as planned. The
planner is unchanged (AC-7): compare=true still produces main jobs; the skip is an execution-time
decision of the workflow, not of the plan. A consequence, stated for the reader: fixed cannot be
detected on an all-green pull request run; it remains available on manual dispatch with compare=true.

In the workflow the gated job is `lab-main-gated`; on a dispatch `lab-main-direct` runs the `main`
jobs next to `ref`, without the gate.

### PullRequestComment (FR-13, AC-16)

```ts
export const COMMENT_MARK = '<!-- vivarcdi-live-lab -->';
export class PullRequestComment {
  constructor(repository: string, token: string, fetchImpl?: GitHubFetch);
  public async write(pullRequest: number, markdown: string): Promise<string>;
  public commentsPath(number: number): string;
}
```

- `commentsPath(n)` returns `` `/repos/${repo}/issues/${n}/comments` ``; the list and the POST below
  build their path only through it. The method name says why the path holds `issues/`, so the code
  carries no comment; the supporting test `the comment path goes through the issues endpoint` asserts
  it.
- Lists `GET <commentsPath(n)>?per_page=100&page=<p>` until a page holds fewer than
  100, and takes the first comment whose body starts with `COMMENT_MARK` and whose author is
  `github-actions[bot]`.
- Found: `PATCH /repos/<repo>/issues/comments/<id>` with `COMMENT_MARK\n` plus the markdown; returns
  `updated <id>`. Not found: `POST <commentsPath(n)>`; returns `created <id>`.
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
| `plan` | `LAB_EVENT`, `LAB_REF`, `LAB_CHANNEL`, `LAB_ONLY`, `LAB_REPEAT`, `LAB_FULL`, `LAB_COMPARE`, `LAB_PR`, `LAB_HEAD`, `LAB_HEAD_REF` | `LabInputs.parse` and `forDispatch`, or `forPullRequest` | `GITHUB_OUTPUT`: `plan=<json>`, `matrix_ref=<json>`, `matrix_main=<json>`, `depends=<Depends>`, `compare=true` or `false` (the plan's `compare`); the plan in the job summary |
| `run --job <id> --subject <dir> --out <dir>` | `LAB_PLAN` | `LabJob.run` with `LiveHarness` (`npm run -s live --`, cwd `<subject>`, report `<subject>/build/live`) | `runs/<n>/`, `GITHUB_OUTPUT` names |
| `gate --runs <dir>` | `LAB_PLAN` | reads every `<dir>/*/outcome.json`, `LabGate.mainNeeded` | `GITHUB_OUTPUT`: `main-needed=true` or `false` |
| `summary --runs <dir> --out <file>` | `LAB_PLAN`, `LAB_MAIN_NEEDED`, `GITHUB_*` for the run URL | reads every `<dir>/*/outcome.json`, `LabTable.render` with `mainNeeded` (`LAB_MAIN_NEEDED` is `false` only when it says `false`) | `<file>` and `GITHUB_STEP_SUMMARY` |
| `comment --pr <n> --body <file>` | `GITHUB_TOKEN`, `GITHUB_REPOSITORY` | `PullRequestComment.write` | one line, `created <id>` or `updated <id>` |

A `LabInputError` prints `::error title=live-lab::<line>` for each line and exits 1; a usage error
exits 2. `matrix_ref` is `{"include":[{"id":"ref-selection","side":"ref","commit":"<sha>"},…]}` with
the `ref` jobs; `matrix_main` holds the `main` jobs the same way, `{"include":[]}` without `compare`
(`lab-main-direct` checks `compare` and the gate says `false`, so neither `main` job reads it).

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
  # A labeled event for another label gets a group of its own (run_id), so it never cancels the lab
  # run of the same pull request; every other event shares the group of its pull request or ref.
  group: >-
    ${{ github.event.action == 'labeled' && github.event.label.name != 'lab'
        && format('live-lab-other-{0}', github.run_id)
        || format('live-lab-{0}', github.event.pull_request.number || inputs.ref) }}
  cancel-in-progress: true
```

`repeat` is a string input so that `LabInputs` gives the message of FR-3; a `choice` would be checked
by GitHub with its own text. Workflow-level `permissions: {}` leaves each job only what it declares.

The `#` comments shown in this section are mandatory (CONTRIBUTING, Style: workflow YAML may explain a
structural constraint a step `name:` cannot carry): the one on the concurrency group in `live-lab.yml`
and the one before the ten upload steps in `live-lab-job.yml`. No other line carries a comment.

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
    matrix_ref: ${{ steps.plan.outputs.matrix_ref }}
    matrix_main: ${{ steps.plan.outputs.matrix_main }}
    depends: ${{ steps.plan.outputs.depends }}
    compare: ${{ steps.plan.outputs.compare }}
```

Steps: `actions/checkout@v7` with `fetch-depth: 0`, `actions/setup-node@v7` (`.nvmrc`, npm cache),
`npm ci`, then `npm run -s lab -- plan` with `id: plan` and the `LAB_*` variables in `env`, each from
`inputs.*` or `github.event.pull_request.*` (`LAB_EVENT: ${{ github.event_name }}`). No `run:` line
holds a `${{ inputs.* }}` or `${{ github.event.* }}` expression.

### The lab job: reusable workflow `live-lab-job.yml`

The body of a lab job lives once, in `.github/workflows/live-lab-job.yml`, and `live-lab.yml` calls it
three times (`lab-ref`, `lab-main-direct`, `lab-main-gated`). This keeps the dispatch path parallel
and the pull request path gated without writing the ten upload steps twice.

```yaml
name: live-lab-job

on:
  workflow_call:
    inputs:
      job: { type: string, required: true }
      commit: { type: string, required: true }
      plan: { type: string, required: true }
      depends: { type: string, required: true }

permissions: {}

jobs:
  run:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    permissions: { contents: read }
```

1. `actions/checkout@v7` (the tooling, the workflow's commit).
2. `actions/checkout@v7` with `ref: ${{ inputs.commit }}` and `path: subject`.
3. `actions/setup-node@v7`; `npm ci`; `npm ci` with `working-directory: subject`.
4. `sudo apt-get update` and `sudo apt-get satisfy -y --no-install-recommends "xvfb, ${DEPENDS}"`
   with `DEPENDS: ${{ inputs.depends }}` (the watch's step, `snapshot-watch.yml` lines 46-51, on the
   planned build).
5. `id: lab`: `xvfb-run -a -s "-screen 0 1920x1200x24" npm run -s lab -- run --job "${JOB}" --subject
   subject --out runs` with `JOB: ${{ inputs.job }}` and `LAB_PLAN: ${{ inputs.plan }}`. The screen is
   the watch's (line 57); `LabWindow` pins the lab window to 1260x1004 inside it, as in every live run
   (`scripts/live/LabWindow.ts` line 23).
6. Ten steps `actions/upload-artifact@v7`, one per position 1 to 10 (`repeat` is at most 10):
   `if: always() && steps.lab.outputs.name<n> != ''`, `name: ${{ steps.lab.outputs.name<n> }}`,
   `path: runs/<n>/`, `if-no-files-found: warn`. The block starts with the mandatory comment:

   ```yaml
   # Ten fixed upload steps, one per run position: a step cannot loop over the names LabJob writes,
   # and repeat is at most 10.
   ```

Rules of `workflow_call` this relies on: the caller's matrix is set on the calling job and reaches the
called workflow as inputs; `timeout-minutes` is not allowed on a calling job, so it sits on `run`; the
calling job's `permissions` cap those of the called job; the called workflow sees the caller's
`github.event`. It uses no secret, so no `secrets:` is passed. Artifact names are unique per workflow
run, so the summary finds them as before.

### lab-ref, lab-main-direct and lab-main-gated

```yaml
lab-ref:
  needs: setup
  permissions: { contents: read }
  strategy:
    fail-fast: false
    matrix: ${{ fromJSON(needs.setup.outputs.matrix_ref) }}
  uses: ./.github/workflows/live-lab-job.yml
  with:
    job: ${{ matrix.id }}
    commit: ${{ matrix.commit }}
    plan: ${{ needs.setup.outputs.plan }}
    depends: ${{ needs.setup.outputs.depends }}

lab-main-direct:
  needs: setup
  if: github.event_name == 'workflow_dispatch' && needs.setup.outputs.compare == 'true'
  strategy:
    matrix: ${{ fromJSON(needs.setup.outputs.matrix_main) }}

lab-main-gated:
  needs: [setup, gate]
  if: github.event_name == 'pull_request' && needs.gate.outputs.main-needed == 'true'
  strategy:
    matrix: ${{ fromJSON(needs.setup.outputs.matrix_main) }}
```

`lab-main-direct` and `lab-main-gated` hold the same `permissions`, `fail-fast: false`, `uses` and
`with` as `lab-ref`; only `needs`, `if` and the matrix differ. On a dispatch with `compare` the `main` jobs start with the `ref` jobs;
on a pull request they wait for the gate. At most one of the two runs in a workflow run. The `if` of
`lab-main-direct` compares the string output `compare` and never parses the plan: after a failed
setup the outputs are empty and the job is skipped instead of failing on `fromJSON('')`.

### gate

```yaml
gate:
  needs: [setup, lab-ref]
  if: always() && github.event_name == 'pull_request' && needs.setup.result == 'success'
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions: { contents: read }
  outputs:
    main-needed: ${{ steps.gate.outputs.main-needed }}
```

Steps: checkout, setup-node, `npm ci`; `actions/download-artifact@v7` with `pattern: lab-ref-*` and
`path: runs`; `id: gate`: `npm run -s lab -- gate --runs runs` with `LAB_PLAN`. It reads only the
`outcome.json` of each folder. A failed `lab-ref` leg leaves no artifact, and `LabGate` counts its runs
as not green. The gate runs on the pull request trigger only; on a dispatch it is skipped and its
output is empty, which `summary` reads as "needed".

### summary

```yaml
summary:
  needs: [setup, lab-ref, gate, lab-main-direct, lab-main-gated]
  if: always() && needs.setup.result == 'success'
  runs-on: ubuntu-latest
  timeout-minutes: 5
  permissions: { contents: read }
```

Steps: checkout, setup-node, `npm ci`; `actions/download-artifact@v7` with `pattern: lab-*-*` and
`path: runs` (one folder per artifact); `npm run -s lab -- summary --runs runs --out
build/lab-summary.md` with `LAB_PLAN` and `LAB_MAIN_NEEDED: ${{ needs.gate.outputs.main-needed }}`
(empty when the gate failed or was skipped on a dispatch, which counts as needed); `actions/upload-artifact@v7` of `build/lab-summary.md` as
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

`snapshot-watch.yml`, its issues, its schedule and its own time limits (Q-7; spec 047 sets them, PR #548 raised them to 30 and 40 minutes); `WatchRun` apart from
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
| AC-24 | auto: `all main runs are skipped when the ref side is green` | `tests/lab/LabGate.test.ts` |
| AC-25 | auto: `live scenarios contain no dynamic imports` | `tests/live/LiveChecks.test.ts` |

FR-16 is checked by AC-18: its test asserts the `if:` of `setup` that every lab job needs.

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
  scenario: jobs `ref-full-1` and `main-full-1` only, each with runs `[1]` although the pull request
  repeat is 5. (A pull request with a selection gets
  `ref-selection` with runs 1 to 5, asserted in the supporting test `a pull request repeats its
  selection five times`.)
- **AC-12.** `render` with three `ref` runs and three `main` runs lists every check name once with
  `2/3` and `3/3` style cells and the class column; the title names both commits, the channel and the
  Vivaldi version.
- **AC-13.** `classify` table: broken, fixed, failing, new, removed and pass from the two tallies;
  a `ref`-only row with `compare` true but `mainNeeded` false, or with no finished `main` run, is
  `pass`, never `new`.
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
  `github.event.pull_request.head.repo.full_name` with `github.repository`; `lab-ref`, `gate`,
  `lab-main-direct` and `lab-main-gated` need `setup`.
- **AC-19.** Both files set `permissions: {}` at the top; `setup`, `lab-ref`, `gate`,
  `lab-main-direct`, `lab-main-gated`, `summary` and the `run` job of `live-lab-job.yml` declare
  `contents: read` and no `write`; only `comment` holds `pull-requests: write`.
- **AC-20.** Neither file holds an `issues:` permission, a `gh issue`, an `npm run -s watch -- run` or an
  `/issues` path; `PullRequestComment.ts` writes only through `issues/<n>/comments` of the event's
  number (asserted in AC-16).
- **AC-21.** `live-lab-job.yml` holds ten `actions/upload-artifact@v7` steps with `always()`, names
  from `steps.lab.outputs.name<n>` and paths `runs/<n>/`; `lab-ref`, `lab-main-direct` and
  `lab-main-gated` use `./.github/workflows/live-lab-job.yml`.
- **AC-24.** `LabGate.mainNeeded` of a pull request plan with `compare`: every `ref` run finished with
  `pass` and `not checked` results gives `false`; one `fail` result in any `ref` run (selection or
  full), one `ref` run not finished, one `ref` run `not started` at the deadline, one `ref` run finished
  with zero results, and one planned `ref` run with no outcome each give `true`; a
  dispatch plan with `compare` gives `true` with green outcomes; a plan without `main` jobs gives
  `false`. The workflow side is the supporting test `the main runs wait for the gate`.
- **AC-25.** Reads every `.ts` file under `tests/live/scenarios/`, removes the comments, and asserts
  that no file matches `\bimport\s*\(` or `\brequire\s*\(`; the message names the file. Comments
  are removed by one scan that skips string and template literals (`'…'`, `"…"`, `` `…` ``, with
  escapes) and drops `/* … */` and `// …` to the end of the line outside them, so the JSDoc
  `{@link import('./addressPopups.js').popupGrid}` of `addressEdit.ts` line 140 and a commented
  `// import(` do not count, while `'https://x'` stays a string and does not start a comment. The
  stripper is a small function of the test file, checked by the same test on three inline
  texts: a `// import('./a.js')` line passes, `'https://x'; import('./a.js')` fails, a JSDoc
  `{@link import('./a.js')}` passes.

The workflow tests read `live-lab.yml` and `live-lab-job.yml` as text with `tests/release/support/WorkflowFile.ts` (no YAML parser,
as in 099) and assert on one job block at a time.

Supporting tests with no AC (they name their own behavior): `the inputs name the field that is wrong`
(`LabInputs`), `scenario imports include multi-line and side-effect imports` (`ScenarioImports`),
`unmatched lists the entries that select no scenario` and `loadFiles keeps the order of load`
(`tests/live/LiveChecks.test.ts`), `the watch keeps its live arguments` (`tests/watch/WatchRun.test.ts`),
`a run that reaches the time limit leaves the later runs not started` and `a download error marks every
run of the job` (`LabJob`), `a pull request repeats its selection five times` (`LabPlanner`),
`a skipped main side leaves the classes to ref` (`LabTable`), `the comment path goes through the
issues endpoint` (`PullRequestComment`), `gate writes whether main is needed` (`LabCommands`),
`the workflow inputs reach the scripts through the environment only`,
`the full runs of main and ref are separate jobs`, `the main runs wait for the gate` (on a pull
request: `lab-main-gated` needs `setup` and `gate`, its `if` tests `pull_request` and
`needs.gate.outputs.main-needed == 'true'`, `gate` has `timeout-minutes: 5`; on a dispatch:
`lab-main-direct` needs `setup` only, not `gate` nor `lab-ref`, and its `if` tests
`workflow_dispatch` and `needs.setup.outputs.compare == 'true'`; no `if` of the file holds
`fromJSON(needs.setup.outputs.plan)`) and `the repeated upload steps and the concurrency group carry a comment`
(`LabWorkflow`).

## Manual checks of AC-22 and AC-23

Once the workflow is on `main` (a `workflow_dispatch` workflow can only be dispatched from the default
branch's file):

- AC-22: `gh workflow run live-lab.yml -f ref=<branch> -f only=080 -f repeat=3 -f compare=true`, then
  `gh run watch`; the run page shows the summary table with both commits, the channel and the Vivaldi
  version, and six artifacts `lab-ref-080-1..3` and `lab-main-080-1..3`, each with `report.md`,
  `report.json`, `vivaldi.log` and `outcome.json`.
- AC-23: add the label `lab` to an open pull request of this repository; when the run ends, the pull
  request holds one comment that starts with the table; push one commit; after the second run the same
  comment shows the new commit and no second comment exists. When every `ref` run passed, the run page
  shows `lab-main-gated` skipped and the comment says `main: not run, every ref run passed`.

### Measured

To be filled by the manual task after the first real runs (AC-22, AC-23): the duration on
`ubuntu-latest` of one full catalog run, of a selection job with 5 runs, and of the `setup`, `gate`
and `summary` jobs. If a full run leaves less than 6 minutes of the 30-minute job, or reaches the
24-minute deadline, `LAB_TIME_LIMIT_MINUTES` and `timeout-minutes` are retuned together here and in the
code.

## Docs and version

Branch `features/live-lab` from `origin/main`: minor bump read late (`0.93.4` to `0.94.0` today) in
`package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`. `CHANGELOG.md` gets an
`Added` entry. `CONTRIBUTING.md` gets a Tooling row for `npm run lab -- plan|run|summary|comment` (what
`live-lab.yml` runs) and one sentence on `gh workflow run live-lab.yml`; `docs/architecture.md` gets a
`Live lab on demand` section after `Snapshot watch` (line 277) with the unit table. The label `lab` is
created once in the repository (`gh label create lab`) by the lead, which needs no workflow permission.
The exception for workflow YAML comments in the Style section of `CONTRIBUTING.md` lands with this
revision of the spec, so the implementation pull request only uses it.

## Risks

| Risk | Mitigation |
|---|---|
| A full run takes more than 24 minutes on `ubuntu-latest` | Q-6: the manual task records the durations under [Measured](#measured); the constant and `timeout-minutes` change together |
| Ten repeats, or 5 on a pull request, of a large selection do not fit one job | Late runs become `not finished`, stage `not started`, never failures (FR-14); accepted |
| On a pull request `main` waits for `ref`, so a compared run takes up to twice the wall time | Accepted by the revision of 2026-12-11; on a green pull request `main` does not run at all; a dispatch stays parallel |
| A matrix on a calling job of a reusable workflow behaves differently than expected | AC-22 and AC-23 read the real run; the fallback is three plain jobs with the ten steps each |
| An intermittent failure passes all five runs | Expected (see the table of [Repeat 5](#repeat-5-on-a-pull-request-fr-8)); a dispatch with `repeat` 10 looks closer |
| Another label on a labelled pull request cancels its lab run | The concurrency group of a `labeled` event for another label is unique to its run |
| Two dispatches on the same ref cancel each other | Intended by NFR-5; a different ref (a tag or a sha) runs in parallel |
| The apt index drops the planned build before a lab job downloads it | That job's runs show `not finished`, stage `download`; a new dispatch plans the new build |
| Loading `ref`'s scenarios in setup runs `ref`'s module code | Only for this repository's branches (NFR-2); setup has `contents: read` and no secret |
| `issues/<n>/comments` refused with `pull-requests: write` | AC-23 reads the real result; the comment job is the only one affected |
| An output too large for `GITHUB_OUTPUT` | The plan holds commits, names and one package entry, a few kilobytes; far below 1 MB |

## Implementation notes

Differences from the text above, recorded while implementing:

- `LabInputs.ts`: the interface of the checked inputs is `LabInputValues`, because a class and an
  interface of the same name `LabInputs` merge unsafely (`@typescript-eslint/no-unsafe-declaration-merging`);
  the class keeps `LabInputs.parse`. An empty input takes its default, as a missing one does.
- `ScenarioSource` also holds the scenario `name`, and `ScenarioCatalog.unmatched` takes the name and
  spec of each scenario (`Pick<Scenario, 'name' | 'spec'>`), so the planner checks a selection against
  the sources `LabSources.scenarios` returns.
- `live-lab.yml`: the three input descriptions that hold a comma are quoted; unquoted, the comma of a
  YAML flow mapping splits them into a second key.
- `lab-main-gated`: its `if:` also holds `!cancelled() && needs.gate.result == 'success'`, because a job
  without a status function is skipped when any job it depends on through `gate` failed, which is the
  case of a failed `lab-ref` leg that needs `main`.
- `live-lab-job.yml` sets up Node without `cache: npm`. The job installs the dependencies of the tested
  commit in `subject/`, so a shared npm cache written there could be read by a later run of the default
  branch (CodeQL "cache poisoning", PR #549). The supporting test
  `the lab job that checks out the tested commit shares no cache` keeps it out.
- `live-lab-job.yml` installs the tooling before it checks out the tested commit, and installs the
  tested commit with `npm ci --ignore-scripts` (the only install scripts are the project's own
  `install`, which exits under `npm ci`, and `prepare`, which installs git hooks; the build works
  without them). A `#` comment in the workflow keeps the order. CodeQL still reports the subject
  `npm ci` (`actions/cache-poisoning/poisonable-step`); Tore accepted that risk on 2026-12-11: same
  repository branches only (FR-16), no secret, `contents: read`. The supporting test
  `the tested commit is checked out after the tooling install and installed without scripts` keeps it.

## Amendment of 2026-12-11: the outcome skipped

- `Tally` gains `skipped`; `passes` counts only passes, `runs` every run. `cell` shows `skipped` when every
  run was skipped and `P/R (S skipped)` when some were.
- `classify` returns `skipped` first, when every `ref` run skipped the check, whatever `main` did; the row
  keeps the `main` cell. A `main` that only skipped the check is ignored and the class comes from `ref`
  alone. `CLASS_ORDER` puts `skipped` after `intermittent` and before `failing`, so the counts line reads
  `broken, intermittent, skipped, pass`.
- `LabGate.green` also refuses a result with the outcome `skipped`, so `main` runs.

| AC | Test | File |
|---|---|---|
| AC-26 | `the table shows skipped as its own cell and not as a pass` | `tests/lab/LabTable.test.ts` |
| AC-27 | `a scenario that is only skipped gets the class skipped` | `tests/lab/LabTable.test.ts` |
| AC-28 | `a ref run with a skipped check is not green for the gate` | `tests/lab/LabGate.test.ts` |

## Amendment of 2026-12-12: the duration of each check in the report

- `CheckResult` (`scripts/live/Report.ts`) gains the optional `durationMs`, in milliseconds. `LiveRun.#runCheck`
  reads the clock before and after `check.run` and sets the same `durationMs` on every result that check
  returns. A scenario returns one result, so for a scenario it is the duration of that scenario; the boot
  check and the selector check return several results, which then share the duration of their check.
  For a check that returns several results, `durationMs` is the duration of the whole check and is repeated
  on every one of its results; it is not split between them.
- `report.json` keeps its fields and names and adds `durationMs` to each result. `report.md` gets a fourth
  column `Time`, in seconds with one decimal; a result with no duration has an empty cell. The first three
  columns are unchanged.
- Nothing reads the field yet: it exists to localize where a long run spends its time (PR #561, AC-33).
  No check behaves differently.
