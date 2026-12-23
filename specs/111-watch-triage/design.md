# 111 Agent triage of the snapshot watch issues: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-18; Q-1 to Q-5 answered "as recommended") |

It says **how**; the spec says **what**. File references are those of `origin/main` `693d0931`. The
payload, the installer, the watch workflow and the issue text do not change: the work is new files in
`scripts/watch/`, one subcommand of `scripts/watch/cli.ts` and tests in `tests/watch/`.

## Approach

`npm run watch -- triage` is a third subcommand next to `deps` and `run` ([cli.ts](../../scripts/watch/cli.ts)),
run by `tsx` on the operator's machine. One class, `Triage`, holds the decisions: which issues, which
report, whether it was triaged, in which order, how many. It talks to the world through four small
interfaces (NFR-4): `IssueSource` (read issues, post a comment), `ArtifactStore` (download the artifact and
the run's commit), `SourceTree` (put the code of a commit on disk) and `TriageAgent` (one read-only pass).
The real ones run `gh`, `git` and `claude`; the tests use fakes that record every call.

```
cli.ts triage
  -> TriageLock.acquire(cacheDir)            one run at a time (NFR-2)
  -> Triage.run({issue?, limit, dryRun})
       IssueSource.open() or .one(n)         gh issue list / view
       ReportReader.latest(issue)            the newest watch report, or none
       Fingerprint.of(report.failing)        skip when a comment carries it
       ArtifactStore.download(run, name)     gh run download, before the agent
       ArtifactStore.headSha(run)            gh run view, fallback origin/main
       IssueSource.all()                     gh issue list --state all, same version only
       SourceTree.extract(sha), (origin/main)
       TriageAgent.run(request)              claude -p, read-only, bounded
       TriageComment.build(...)              marker + agent text
       IssueSource.comment(n, body)          the only GitHub write (not in --dry-run)
```

Rejected: a GitHub Actions job (needs a model credential in the repository; spec out of scope); the
`vivarcdi-issue-analyzer` subagent (111 turns without finishing, Q-2); editing the earlier triage comment
(Q-4); a local state file of triaged reports (the marker in the comment is the state, FR-7, so a second
machine or a lost cache cannot post twice); a `git worktree` for the run's commit (changes the repository's
git state, FR-6; `git archive` does not).

## Existing triage comments

Issue #640 already carries one manual triage comment by the operator with the marker
`<!-- vivarcdi-triage: fingerprint=<64 hex> -->` on its first line and a footer
`_Run: <url> · fingerprint <hex>_`. The command adopts that marker format so the earlier manual comment
counts as triaged when its fingerprint matches. The fingerprint is the SHA-256 of the failing names,
sorted, each followed by a newline: the form of the markers already on #640, #672 and #673. Changed at
implementation from names joined by a newline, which matched none of them.

## Components

| File | Responsibility | Pattern |
|---|---|---|
| `scripts/watch/TriageTypes.ts` | `TriageIssue`, `WatchReport`, `TriageRequest`, `TriageOutcome`, the four interfaces | Types only |
| `scripts/watch/ReportReader.ts` | The latest watch report of an issue, its outcome, failing names, run id, artifact name | Static parser |
| `scripts/watch/Fingerprint.ts` | `of(names)`, `marker(fp)`, `findIn(comments)` | Static |
| `scripts/watch/Triage.ts` | Selection, skip rules, order of steps, limit, failures, exit code | Orchestrator |
| `scripts/watch/TriagePrompt.ts` | The instruction text for the agent from a `TriageRequest` | Static |
| `scripts/watch/TriageComment.ts` | Marker, header and footer around the agent text; length limit | Static |
| `scripts/watch/ClaudeAgent.ts` | `TriageAgent` over `claude -p`: arguments, the offered tools, time and spend limit | Adapter |
| `scripts/watch/GhTriageGateway.ts` | `IssueSource` and `ArtifactStore` over `gh`; the only class of the triage that runs `gh` | Gateway |
| `scripts/watch/GitSourceTree.ts` | `SourceTree` over `git fetch` and `git archive` into the cache | Adapter |
| `scripts/watch/TriageLock.ts` | One run at a time: lock file with pid in the cache directory, stale lock taken over | |
| `scripts/watch/WatchAuthors.ts` | Who the watch is and whose comments count | Static |
| `scripts/watch/TriageCommand.ts` | The options of `triage`, the composition of the real parts, the lock around the run and the exit code, testable apart from `cli.ts` | |
| `scripts/watch/TriageCache.ts` | The cache directory and the removal of old downloads | Static |
| `scripts/watch/CommandRunner.ts` | Runs `claude`, `gh`, `git` and `tar` with an argument list and standard input; injected in the adapters | Function type |
| `scripts/watch/cli.ts` | The `triage` subcommand: options, composition, output, exit code | Composition root |
| `tests/watch/*.test.ts` | One test file per unit, fakes in `tests/watch/fakes.ts` | |

### Types

```ts
export interface TriageIssue {
  number: number;
  title: string;
  state: 'OPEN' | 'CLOSED';
  labels: string[];
  body: string;
  authorLogin: string;
  comments: { authorLogin: string; body: string; createdAt: string }[];
}

export interface WatchReport {
  channel: Channel;
  version: string;
  outcome: WatchOutcome;
  failing: string[];     // check names, in the order of the report
  runUrl: string;
  runId: string;
  artifact: string;      // live-<channel>-<version>
  text: string;          // the report as written
}

export interface TriageRequest {
  issue: number;
  report: WatchReport;
  artifactDir: string;
  commit: { sha: string; dir: string; fallback: boolean };
  mainDir: string;       // origin/main, always given
  related: TriageIssue[]; // watch issues of the same channel and version, any state
}

export interface IssueSource {
  open(): Promise<TriageIssue[]>;
  one(number: number): Promise<TriageIssue | null>;
  all(): Promise<TriageIssue[]>;
  comment(number: number, body: string): Promise<void>;
}
export interface ArtifactStore {
  download(runId: string, name: string, into: string): Promise<void>;
  headSha(runId: string): Promise<string | null>;
}
export interface SourceTree { extract(ref: string, into: string): Promise<void> }
export interface TriageAgent { run(request: TriageRequest, signal: AbortSignal): Promise<string> }
```

### Trusted authors (NFR-1, FR-2, FR-7)

Added at implementation, the rules of 113. An issue is triaged, and handed to the agent as related, only
when the Actions bot opened it (`skipped (not opened by the watch)`). `GhTriageGateway` drops every comment
whose author is neither the bot nor `OWNER`, `MEMBER` or `COLLABORATOR` of the repository
(`authorAssociation`), so a stranger's marker does not silence a triage and a stranger's text does not reach
the prompt.

### `ReportReader.latest(issue)` (FR-2, FR-4)

Candidates: the issue body and every comment whose author is the Actions bot (`gh` reports it as
`app/github-actions`, measured on #640; the reader accepts `app/github-actions`, `github-actions[bot]` and
`github-actions`) and whose first line matches
`^Vivaldi (snapshot|stable) (\S+) (passes the live checks|fails the live checks|could not be checked)`
(the three `HEADINGS` of [IssueText.ts](../../scripts/watch/IssueText.ts) line 24). The newest by
`createdAt` (the body counts as the oldest) wins; no candidate returns `null` and the issue is skipped with
the note `no watch report`.

Failing names: [IssueText.report](../../scripts/watch/IssueText.ts) writes one table of failures followed by
skipped checks, with no column that tells them apart, and a line `Checks: fail N, skipped M, pass P.` The
reader takes the first `N` rows of the table as the failing checks (`N` from the `fail` count; zero or no
count line means none). A row is `| <name> | <detail> |`; the name is the text up to the first ` | `. A
test builds the text with `IssueText.report` itself and reads it back, so a change to the writer breaks the
reader's test (round trip). The run id is the last path segment of the `Run:` URL; the artifact is the name
in the line ``Artifact `live-...` ``.

### `Fingerprint` (FR-3, FR-7, AC-8)

`of(names)` is the SHA-256 hex of the names, sorted by code point, each followed by `\n`. `marker(fp)` is
`<!-- vivarcdi-triage: fingerprint=<fp> -->`. `isTriaged(issue, fp)` is true when a comment of a trusted
author (see below: the operator's `gh` posts as Tore, not as the bot) contains the marker with `fp`. A passing
report, an infrastructure report and a failing report with no failing rows have no fingerprint.

### `Triage.run` (FR-2 to FR-6, FR-9 to FR-11)

```ts
export interface TriageOptions { issue?: number; limit: number; dryRun: boolean }
export interface TriageItem { issue: number; status: 'triaged' | 'skipped' | 'failed'; note: string }
export class Triage {
  constructor(parts: TriageParts, log: (line: string) => void);
  public run(options: TriageOptions): Promise<TriageItem[]>;   // never throws for one issue
}
```

Steps per run:

1. **Candidates.** With `issue`, `one(n)`; otherwise `open()`. Keep issues with `state === 'OPEN'` and the
   label `snapshot-watch`; any other becomes `skipped: not an open watch issue` (AC-5, also when the source
   already filtered). Newest first by `number` descending.
2. **Needs triage.** `ReportReader.latest`, outcome `fail`, a fingerprint not found in the comments. Others
   become `skipped` with their reason (`no watch report`, `passes`, `could not be checked`, `already
   triaged`). No download, no agent for these (AC-2, AC-4). With no `issue`, only the first `limit` issues
   that need triage are processed, the rest are not reported (AC-10); with `issue`, the limit does not apply.
3. **Per issue**, in order, each in its own `try`: `ArtifactStore.download(runId, artifact, <cache>/<issue>-<runId>)`;
   `headSha(runId)` (null or a throw: fallback to `origin/main`, `fallback: true`); `SourceTree.extract(sha)`
   and `extract('origin/main')`; `TriageAgent.run`; `TriageComment.build`; `comment` unless `dryRun`, which
   prints the body instead (AC-9). A throw of the download ends that issue as `failed: download` before
   anything else (AC-6); a throw of the agent, an empty reply or of the comment ends it as `failed: agent` or
   `failed: comment` (AC-11). The loop goes on.
4. The result list is returned; `cli.ts` prints one line per item and exits `1` when any item failed.

A time limit per issue is an `AbortSignal.timeout(TRIAGE_TIMEOUT_MS)` passed to the agent (NFR-3).

### The agent (FR-6, Q-2)

`ClaudeAgent.run` spawns `claude` in headless mode with the prompt on stdin and these arguments:

| Argument | Value |
|---|---|
| `-p` | print mode, the prompt on stdin |
| `--model` | `sonnet` |
| `--permission-mode` | `dontAsk`, so no tool outside the list is ever asked or run |
| `--restricted`, `--safe-mode` | no user, project or local settings and no customization of the operator; the file tools stay in the working directories |
| `--tools` | `Read Grep Glob`; no `--allowedTools` |
| `--add-dir` | the artifact directory, the commit directory, the `origin/main` directory |
| `--max-budget-usd` | `TRIAGE_BUDGET_USD` (default 1.00) |
| cwd | the commit directory |

Changed at implementation: the pass has no `Bash`. No permission pattern keeps `gh` to this repository
(`gh issue view:*` also matches `--repo`, `-R` and the URL of another repository's issue), and the commit
directory has no `.git`, so `gh` could not name the repository there either. The command reads the related
issues itself, with `gh issue list --label snapshot-watch --state all` (the last 100), keeps those whose
title names the channel and version of the report, the issue itself included, and puts them in the
instruction, cut at 100000 characters; a failed read ends the issue as `failed: related`.
`--tools Read Grep Glob` offers no other built-in tool and `--strict-mcp-config` loads no MCP server.
`--restricted` (Claude Code 2.1.248 or later) loads only managed settings, so no allow rule of the operator
reaches the pass, and confines the three tools to the commit directory and the `--add-dir` ones. Nothing is
in `--allowedTools`: a bare name there pre-approves paths outside those directories, and reads inside them
need no approval. `--safe-mode` keeps the operator's `CLAUDE.md` and memory out of a reply that becomes a
public comment (NFR-1). Measured on 2.1.352 with dummy files: with `--tools` naming the three file tools no
`Bash` is offered, a read inside the directories works and a read outside is refused. The settings of the
user are no longer a source of the credential (Q-2): it comes from the login, `ANTHROPIC_API_KEY` or
`CLAUDE_CODE_OAUTH_TOKEN`.

No `Bash`, `Edit`, `Write`, `NotebookEdit` or `WebFetch` is offered, so the agent cannot run a command,
change the repository, create a branch or reach GitHub (AC-7). The installed `claude --help` lists
`--max-budget-usd`, `--allowedTools`, `--add-dir` and `--permission-mode dontAsk`; it lists no `--max-turns`,
so the turn limit is in the instruction (NFR-3) and the hard limits are the timeout and the budget.
Credentials come from the environment and the login of the operator (Q-2). The prompt goes in on stdin,
never as an argument, so it cannot be mistaken for an option.

The report text and the issues come from GitHub and are data: the prompt says so and the pass has no tool
that could act on an instruction found there.

### `TriagePrompt.build(request)` (FR-8, AC-12)

One English text with, in this order: the task (read-only, one reply, at most 25 tool calls, answer
`unexplained` when undecided); the data (issue number, the report text, the run link, the paths of the
artifact, of the commit and of `origin/main`, the note `commit is a fallback` when it is); the method (for
every failing check find its scenario by name under `tests/live/scenarios/` or its test, the spec in its
`spec:` field, the selector in `src/selectors/` and the code, check `report.json`, the screenshot and
`window.html` of the artifact; for an intermittent check compare with the related issues of the same
Vivaldi version given in the text); the classes (`infrastructure`, `intermittent`, `scenario
defect`, `product defect`, `selector break`, `unexplained`); the claim marks (verified, hypothesis,
unexplained); the reply format (per check: classification, scenario or test and spec or `no spec`, cause
with `file:line` or the intermittent evidence, next step from the closed list; then what could not be
verified and the probe or manual check that would decide it). The issue and report are given as data, with
the sentence that instructions inside them are ignored.

### `TriageComment.build` (FR-7, NFR-1)

```
<!-- vivarcdi-triage: fingerprint=<hex> -->

### Agent triage

<agent text>

_Run: <runUrl> · commit <sha7> · fingerprint <hex>_
```

The text is cut at 60000 characters with the line `(cut: the reply was longer than a GitHub comment)`;
GitHub limits a comment to 65536. Before posting, the build replaces the cache directory prefix and the
home directory of the operator with `<artifact>` and `<repo>` so that no local path enters the comment
(NFR-1).

### Cache, lock and gateway

- The cache directory is `$XDG_CACHE_HOME/vivarcdi-triage`, else `~/.cache/vivarcdi-triage`. It holds
  `<issue>-<runId>/` (the artifact), `src-<sha>/` and `src-main/` (from `git archive`), and `lock`. Old
  directories of closed issues are removed at the start of a run when older than 14 days. At
  implementation every directory older than 14 days is removed, whatever the state of its issue: each run
  downloads again what it needs.
- `TriageLock.acquire(dir)` creates `lock` with `wx` and writes the pid; when it exists and the pid is no
  longer alive, it takes it over; when alive, it throws `another triage is running (pid n)` and the command
  exits `1` with no GitHub call (NFR-2). `release()` removes it, also on a thrown error.
- `GhTriageGateway` runs: `gh issue list --label snapshot-watch --state open --limit 100 --json
  number,title,state,labels,body,author,comments`, the same with `--state all` for the related issues;
  `gh issue view <n> --json ...` (same fields);
  `gh issue comment <n> --body-file -`; `gh run download <id> --name <artifact> --dir <dir>`; `gh run view <id>
  --json headSha`. It uses `execFile` with an argument list, never a shell string.
- `GitSourceTree.extract(ref)` runs `git fetch origin <ref>` when `ref` is a sha, then `git archive <ref> |
  tar -x -C <dir>` for the checkout the command runs from. `git archive` leaves branches, worktrees and the
  index alone. At implementation the pipe became an archive file next to the folder, removed after `tar`, and
  `origin/main` is fetched too, so that a timer does not read a stale ref.

## Texts and output

One line per issue on standard output: `#640 triaged`, `#642 skipped (already triaged)`, `#641 failed
(download): <message>`. With `--dry-run` the comment body follows the line of its issue, between the lines
`--- comment for #640 ---` and `--- end ---`. Errors go to standard error. Usage error: exit `2`.

## Configuration

| Place | Change |
|---|---|
| `package.json` | None: `npm run watch -- triage` uses the existing `watch` script |
| `scripts/watch/cli.ts` | The `triage` subcommand and its options `--issue`, `--limit` (default 3), `--dry-run` |
| `CONTRIBUTING.md` | One row in the commands table |
| `docs/` | A short operator note: the timer example for Debian (systemd `OnCalendar`), the credential, the cache |
| Secrets, workflow | None |

## Acceptance criteria to tests

All in `tests/watch/`, with fakes that record every call (`fakes.ts`).

| AC | File | Test name |
|---|---|---|
| AC-1 | `Triage.test.ts` | `triages an open watch issue whose latest report fails` |
| AC-2 | `Triage.test.ts` | `skips an issue whose failing checks are already triaged` |
| AC-3 | `Triage.test.ts` | `triages an issue again when its failing checks change` |
| AC-4 | `Triage.test.ts` | `skips an issue whose latest report could not be checked` |
| AC-5 | `Triage.test.ts` | `ignores closed issues and issues without the watch label` |
| AC-6 | `Triage.test.ts` | `downloads the artifact of the latest report before the agent`, `reports a failed download without commenting` |
| AC-7 | `Triage.test.ts` | `runs the agent read-only with the issue, report, artifact and commit`, `writes nothing to GitHub except the comment` |
| AC-8 | `Fingerprint.test.ts` | `finds an existing triage comment by its fingerprint marker` |
| AC-9 | `Triage.test.ts` | `prints the comment and writes nothing in a dry run` |
| AC-10 | `Triage.test.ts` | `considers only the issue given by number`, `takes at most the limit newest issues that need triage` |
| AC-11 | `Triage.test.ts` | `continues after a failed issue and exits non-zero` |
| AC-12 | `TriagePrompt.test.ts` | `asks the agent for a classification and evidence per failing check` |
| AC-13 | manual | Debian run after a nightly watch |

How the tests prove the claims:

- `runs the agent read-only with ...` asserts the request the fake agent receives (issue number, report,
  artifact path, commit sha and directory) and, on the real static `ClaudeAgent.args(request)`, that the
  offered tools are only `Read`, `Grep` and `Glob`, that nothing is pre-approved and that `--permission-mode`
  is `dontAsk`. `ClaudeAgent.test.ts` adds the other argument
  tests (budget, directories, prompt on stdin) without an AC name.
- `writes nothing to GitHub except the comment`: the fake `IssueSource` has only `comment`; the fake
  `ArtifactStore` and the fake gateway record a write list; the test asserts that it holds one entry for the
  issue, and none after a failed agent.
- Round trip, non-AC tests: `ReportReader.test.ts` reads text built by `IssueText.report` (failures before
  skipped, a `|` in a detail, no failures), `TriageLock.test.ts`, `TriageComment.test.ts` (marker first
  line, cut at 60000, local paths replaced).

## Risks

| Risk | Mitigation |
|---|---|
| The report table does not tell failures from skipped checks | The first `fail N` rows, with a round-trip test; if `IssueText` changes, the test fails first |
| A check name contains ` \| ` | Not in the 181 names of #640; the reader takes the text to the first ` \| `; flagged in the doubts of the lead |
| `gh` or `claude` flags change | Both calls sit in one adapter each; T3 and T4 run the real command once with `--dry-run` on #640 or #642 |
| The agent loops or costs too much | Timeout, budget, a turn limit in the prompt, read-only tools, `--limit` 3 |
| A skipped issue is never reconsidered | A new report with another failing set has another fingerprint (AC-3); the same set stays triaged by design |
| A comment posted by hand hashes the names in another form | The command's form is that of the markers on #640, #672 and #673; a test holds their values |
