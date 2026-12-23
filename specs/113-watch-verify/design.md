# 113 Verify the snapshot watch issues after triage: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-18; Q-1 to Q-4 answered "as recommended") |

It says **how**; the spec says **what**. File references are those of `origin/main` `d085a608`.
The product code does not change: the work is the watch tooling (`scripts/watch/`), the lab tooling
(`scripts/lab/`), the `live-lab.yml` workflow and their tests.

## Approach

The local `verify` command is the orchestrator: it chooses issues by the same report, fingerprint and
marker rules as the triage of [111 Agent triage of the snapshot watch issues](../111-watch-triage/spec.md),
dispatches the lab workflow of [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md)
on GitHub Actions, reads the run's artifacts, posts the verdict comment and closes the issue when every
repeat passed. The lab runs on the Actions runner, not on the operator's machine (Q-2), so the timer
needs no desktop session and no local Vivaldi (NFR-5).

`live-lab.yml` gains an optional `version` input. With it, the plan picks that exact Vivaldi upstream
version from the apt index instead of the newest; without it, the lab behaves as in 106. The empty
verification selection rules of 106 stay: `only` carries the failing check names, `repeat` is 3 (Q-1),
`full` and `compare` are false, and `ref` is the `headSha` of the failing watch run. The workflow still
writes no issue (106 FR-15): the local command makes the one comment and the close.

Rejected:

- `npm run live` locally: needs Vivaldi and a desktop session on Tore's machine on every timer tick
  (Q-2), and would run the checks outside the lab that already knows how to download and unpack a
  Vivaldi version.
- A new workflow that both runs the lab and writes the issue: duplicates 106 and needs `issues: write`
  in Actions, against its NFR and FR-15. The operator's `gh` credentials already can dispatch, comment
  and close.
- Deciding the verdict from the triage classification: the spec says the lab result decides, whatever
  the triage wrote (FR-9, FR-10).
- Re-running the whole catalog: the issue already names the failing checks; only they are selected.

The report reading and the fingerprint are those of the
[111 design](../111-watch-triage/design.md): `ReportReader`, `Fingerprint` and the types of
`TriageTypes.ts` in `scripts/watch/`. This design reuses them as they are and adds only the
verification marker, so the two commands cannot drift.

## Components

| Class or file | Responsibility |
|---|---|
| `scripts/watch/AptIndex.ts` (`exact(name, version)`) | Returns the entry whose package matches and whose upstream version equals `version`; throws naming the package and version when absent |
| `scripts/lab/LabInputs.ts`, `LabPlanner.ts`, `LabCommands.ts`, `GitSources.ts` | Optional `version` input: parse and validate, pass to `LabSources.vivaldi(channel, version)`, use `AptIndex.exact` or `AptIndex.newest`, plan records the resulting `vivaldiVersion` |
| `.github/workflows/live-lab.yml` | New optional `version` input, passed as `LAB_VERSION` through the environment like `LAB_CHANNEL`; no other workflow behavior changes |
| `scripts/watch/ReportReader.ts`, `Fingerprint.ts`, `TriageTypes.ts` (from 111, unchanged) | `ReportReader.latest` gives the latest watch report of a `TriageIssue`; `Fingerprint.of` the fingerprint of its failing checks; `Fingerprint.findIn` finds the triage marker |
| `scripts/watch/VerificationMarker.ts` | Formats and finds the verification marker `<!-- vivarcdi-verify: fingerprint=<fp> outcome=<pass\|reproduced> -->` and returns which verification outcomes a comment set holds for a fingerprint |
| `scripts/watch/Verification.ts` | Pure decisions: skip reasons, the lab request (`ref`, `channel`, `version`, `only`, `repeat`, `full`, `compare`), the verdict from the run outcomes, and whether a re-read report makes the result stale |
| `scripts/watch/VerificationText.ts` | The pass and reproduced comments, with their markers, and the dry-run plan text |
| `scripts/watch/Verifier.ts` | The orchestration of one invocation over the selected issues: read, gate, dispatch, wait, verdict, re-read, comment, close, collect failures and exit status |
| `scripts/watch/GhVerification.ts` | The `gh` implementations of the Verifier's gateways: issue reads and writes, run `headSha`, workflow dispatch, wait and artifact download |
| `scripts/watch/LockDirectory.ts` | The cache-directory lock that stops two timer runs at once (NFR-2), with a stale-pid check like the current triage script |
| `scripts/watch/VerificationTypes.ts`, `GhApi.ts`, `GhVerificationLab.ts`, `VerifyCommand.ts` | Added by the implementation: the lab request and gateway interfaces, the `gh api` calls with JSON on standard input, the `VerificationLab` side of the gateways, and the wiring of the `verify` subcommand |
| `tests/watch/GhVerification.test.ts`, `VerifyCommand.test.ts`, `verificationFakes.ts` | Added by the implementation: gateway, lock and command tests and their shared values |
| `scripts/watch/cli.ts` | The `verify` subcommand and its options `--issue`, `--limit`, `--dry-run`; the existing `deps` and `run` stay unchanged |
| `tests/lab/LabInputs.test.ts`, `LabPlanner.test.ts`, `LabWorkflow.test.ts`, `tests/watch/AptIndex.test.ts` | Updated for the pinned version input and lookup |
| `tests/watch/Verification.test.ts`, `Verifier.test.ts`, `VerificationMarker.test.ts` | The automated checks of the acceptance criteria, named verbatim |

### The Verifier and its gateways

The Verifier takes its dependencies through the constructor, as 106 NFR-4 and 111 NFR-4 require:

```ts
export interface VerificationGitHub {
  openWatchIssues(): Promise<TriageIssue[]>;
  issue(number: number): Promise<TriageIssue | null>;
  runCommit(runUrl: string): Promise<string | null>;
  comment(issue: number, body: string): Promise<void>;
  close(issue: number): Promise<void>;
}

export interface VerificationLab {
  run(request: LabRequest): Promise<LabRunResult>;
}

export type LabRunResult =
  | { state: 'finished'; url: string; outcomes: RunOutcome[] }
  | { state: 'refused' | 'failed' | 'timeout' | 'no result'; detail: string; url?: string };
```

A clock and a sleep function are injected for the wait limit and its polling, so tests never wait.

One issue goes through these steps; a skip returns without any GitHub or lab write:

1. Read the latest watch report. Skip when it passes, could not be checked, has no failing checks, or
   names no run.
2. Compute the fingerprint. Skip when no triage marker has this fingerprint (AC-2), or when a
   verification marker has it (AC-3). A report with a different failing set has a different
   fingerprint and is not skipped (AC-4).
3. Read the failing run's `headSha` through `runCommit`. When it cannot be read, report the issue as
   failed without a write (FR-6).
4. Build the lab request: `ref` is the commit, `channel` and `version` come from the report,
   `only` is the list of failing check names, `repeat` is 3, `full` and `compare` are false.
   `--dry-run` prints the request and stops here (AC-15).
5. Ask the lab. The `live-lab.yml` plan validates the selection against the scenarios of the commit
   before downloading Vivaldi (106 FR-3); a refused plan comes back as `state: 'refused'` and is
   handled like a failed issue (AC-6). A non-finished, timed-out or unreadable run leaves the issue
   untouched and marks the issue failed for this invocation (AC-9).
6. Classify the outcomes (below).
7. Re-read the issue and its latest report. When the latest report's fingerprint differs from the
   verified one, print that the issue is stale and stop without writing (AC-10).
8. Post the verdict comment, then close the issue as `completed` when the verdict is `pass`. One
   failure of the comment or the close is collected for this issue; the invocation continues with
   the others and exits non-zero (AC-16).

### The verdict

`lab-ref-selection-*` artifacts of a verification run hold one `outcome.json` per repeat (the
`RunOutcome` of `scripts/lab/LabPlan.ts`). A verification expects exactly `repeat` finished outcomes;
a missing outcome, a `finished: false` outcome, or a run with no result is `unfinished`, not a verdict
(FR-8).

For every selected check and every finished repeat, read the result named exactly after the check.
`pass` requires the result named after the check in every repeat to have outcome `pass`. Any `fail`,
`skipped`, `not checked` or absent result for a selected check makes the verdict `reproduced`
(FR-9, FR-10). A check result not named in the selection is ignored.

The comments name the workflow run link, the report commit (short and full SHA), the channel and
Vivaldi version, the selected checks and, for `reproduced`, per check which repeats failed, skipped or
did not run. Both comments end with the verification marker of FR-12; a skipped, failed, timed-out,
refused or stale issue writes no marker, so a later invocation retries it.

### The `gh` gateway

`GhVerification` runs the `gh` executable through `execFile` with argument arrays, never a shell, and
builds the REST paths from the validated repository, issue number and run id. It reads issues with
the REST API (`issues?state=open&labels=snapshot-watch` and the issue's comments), reads the failing
run's `head_sha`, dispatches `live-lab.yml` with `ref=main` and the inputs through the dispatch API
asking for the run details, then polls the run until it is completed or the wait limit passes. It
downloads the `lab-ref-*` artifacts into the cache directory, reads every `outcome.json`, adds the
issue comment, and closes with `state: closed`, `state_reason: completed`.

The repository is read from `REPO`, default `valsar6/VivArcDi`, as the current triage script does.
The cache directory is `${XDG_CACHE_HOME:-$HOME/.cache}/vivarcdi-watch-verify`; it holds only
downloaded artifacts and the lock. Nothing in it decides a skip: the markers in the issue comments
are the state (FR-12, NFR-2).

## Configuration

No option in `config.json` and no workflow secret. Constants in `scripts/watch/Verification.ts`:

| Constant | Value | Meaning |
|---|---|---|
| `VERIFY_REPEAT` | 3 | Repeats of the failing checks per verification (Q-1) |
| `DEFAULT_LIMIT` | 3 | Issues considered by one invocation without `--limit` |
| `VERIFY_POLL_SECONDS` | 30 | Interval between workflow run polls |
| `VERIFY_TIME_LIMIT_MINUTES` | 45 | Wait limit for the dispatched workflow, above the 40 min workflow limit of 106 |
| `LAB_WORKFLOW` | `live-lab.yml` | Dispatched workflow |

Options on the command line: `--issue <n>`, `--limit <n>`, `--dry-run`.

## Vivaldi interface

None: no selector, no `data-vivarcdi-*` mark and no Vivaldi DOM is read by this tooling. The lab
runs the existing live scenarios through the workflow of 106.

## Pressed Vivaldi elements

None.

## Risks

| Risk | Mitigation |
|---|---|
| The pinned Vivaldi version is no longer in the apt index when verification runs | `live-lab.yml` plan stops before the lab and the Verifier leaves the issue untouched; the issue is reported failed in the output and retried on the next invocation |
| An intermittent check passes all 3 repeats by luck and the issue is closed wrongly | The nightly watch of 047 opens a new issue when the same build fails again; raising the repeat count is a one-constant change (Q-1) |
| The nightly watch comments or closes the issue while the verification is running | The Verifier re-reads the latest report before writing and posts nothing when the failing set changed (FR-11); closing an already closed issue is harmless |
| A killed invocation leaves its dispatched workflow running and the next tick dispatches again | The lock stops two invocations; the duplicate run is one more lab run, and no marker is written until a verdict |
| Chained or unsupported failing check names | The plan refuses the selection before any Vivaldi download (106 FR-3); the issue is reported failed without a write |
| `gh` lacks workflow or issues write permission | The `gh` call fails for that issue, the invocation names it and exits non-zero; no partial comment or close is written |
| The triage implementation of 111 and this one read the report differently | Both use `ReportReader` and `Fingerprint` of 111; the tests of T2 cover the verification marker |
| The `only` separator `;` in a check name | Scenario names cannot contain `;` and the plan validation fails any unknown entry; a name with `;` is refused without a write |

## References

- [047 Snapshot watch](../047-snapshot-watch/spec.md)
- [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md)
- [111 Agent triage of the snapshot watch issues](../111-watch-triage/spec.md)
