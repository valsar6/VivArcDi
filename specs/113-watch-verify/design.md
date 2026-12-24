# 113 Verify the snapshot watch issues after triage: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-18; amended and approved 2026-12-24) |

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
- Re-running the whole catalog for failing scenarios: the issue already names them; only they are
  selected. The full catalog is asked only for boot and selector checks, which `only` cannot name.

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
| `scripts/watch/VerificationMarker.ts` | Formats and finds `<!-- vivarcdi-verify: fingerprint=<fp> commit=<sha> outcome=<pass\|reproduced> -->` and `<!-- vivarcdi-verify: build=<channel>/<version> outcome=unavailable -->` |
| `scripts/watch/AptVivaldiIndex.ts` | The `VivaldiIndex` gateway: whether the apt index still lists a version; it throws when the index cannot be downloaded (60 s limit) or lists no build of the channel |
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
2. Compute the fingerprint. Skip when no triage marker has this fingerprint (AC-2), or when the issue
   already says that the Vivaldi build of the report is unavailable.
3. When a verdict marker has the fingerprint, read the report run's `headSha` through `runCommit`.
   No marker for that commit: verify (AC-4, AC-23). A `pass` marker for it, on an issue that was not
   reopened (`state_reason`) and has no watch comment newer than the marker: re-read, then only close
   (AC-22). Else skip (AC-3). Close retries make no lab run and do not count against `--limit`.
4. Ask the apt index for the version. Absent: post the unavailable comment and stop (AC-18). Index
   unreadable: the issue fails (AC-19). The lab workflow reads the same index, so a version that goes
   away between this read and the plan fails that run and is reported on the next invocation.
5. Read `headSha` if step 3 did not. When it cannot be read, report the issue as failed without a
   write (FR-6).
6. Build the lab request: `ref` is the commit, `channel` and `version` come from the report,
   `checks` is every failing name, `only` the ones that are not the boot check
   (`BOOT_CHECK_NAME`) or a selector check (`SELECTOR_CHECK_PREFIX`), `full` is true when `only` is
   shorter than `checks`, `repeat` is 3, `compare` is false. `--dry-run` prints it and stops (AC-15).
7. Ask the lab. The `live-lab.yml` plan validates `only` against the scenarios of the commit before
   downloading Vivaldi (106 FR-3); a refused plan comes back as `state: 'refused'` (AC-6). A
   non-finished, timed-out or unreadable run leaves the issue untouched and failed (AC-9).
8. Classify the outcomes (below).
9. Re-read the issue and its latest report. Stale when the fingerprint differs, or when a report of
   another run has another commit: write nothing (AC-10, AC-24).
10. Post the verdict comment, then close as `completed` when the verdict is `pass`. A failure of the
    comment or the close is collected for this issue; the invocation continues and exits non-zero
    (AC-16).

### The verdict

The artifacts `lab-ref-*` hold one `outcome.json` per run (the `RunOutcome` of
`scripts/lab/LabPlan.ts`). The runs expected are those `LabPlanner` plans for the request: with
failing scenarios, `repeat` runs of the selection, plus one full catalog run when `full`; with none,
`repeat` full catalog runs (`full` of `live-lab.yml` means "also run the full catalog once" and an
empty selection already runs it `repeat` times). A missing, extra or unfinished run is `unfinished`,
not a verdict (FR-8).

Every name of `checks` must have a result of that exact name with outcome `pass` in every expected
run, the full catalog run of a mixed set included. Any `fail`, `skipped`, `not checked` or absent
result makes the verdict `reproduced` (FR-9, FR-10). Boot and selector results are rows of the run
report like the scenarios, named `boot check finds the active line` and `selector <name>`. Other
results are ignored.

The comments name the workflow run link, the report commit (short and full SHA), the channel and
Vivaldi version, the failing checks and, for `reproduced`, per check which runs failed, skipped or
did not have it. They end with the marker of FR-12; a skipped, failed, timed-out, refused or stale
issue writes no marker, so a later invocation retries it.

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
| The pinned Vivaldi version is no longer in the apt index when verification runs | The Verifier reads the index first and says it once on the issue (FR-16); a download or index failure is a failed issue, retried |
| The same checks fail every night on a moving `main` | Each new commit is verified again (FR-4): at most one verification per issue per commit |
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
