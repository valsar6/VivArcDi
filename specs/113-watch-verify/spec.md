# 113 Verify the snapshot watch issues after triage

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-18 (in chat: "hai la mia approvazione") |
| Builds on | [047 Snapshot watch](../047-snapshot-watch/spec.md), [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md), [111 Agent triage of the snapshot watch issues](../111-watch-triage/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The snapshot watch of [047](../047-snapshot-watch/spec.md) opens an issue when a Vivaldi build fails
the live checks and closes it when a later nightly run of the same channel passes. The triage of
[111](../111-watch-triage/spec.md) adds a read-only reading of the issue: it classifies each failing
check and names the next step, but it neither reruns the checks nor changes the issue state. An issue
whose failures are intermittent therefore stays open until a nightly run happens to pass, and a
failure that reproduces is not confirmed on the same build.

This spec adds a verification step after the triage: rerun only the failing checks of an issue, on
the same Vivaldi build and at the same commit as the reported run, each repeat in a fresh lab
profile. When every repeat passes every failing check, the verification comments on the issue with
the link to that run and closes it. When a check fails or is skipped in any repeat, it comments that
the failure reproduces and leaves the issue open. The verification never runs before the issue has a
triage comment, and never closes an issue on a triage classification alone.

## User stories

- **US-1.** As Tore, I want the failing checks of a watch issue rerun on the same Vivaldi build, so
  that an intermittent failure is closed from evidence instead of waiting for a nightly run.
- **US-2.** As Tore, I want a failure that reproduces to be confirmed on the same build and left
  open with the run that shows it, so that a real break is not closed because the triage guessed
  wrong.
- **US-3.** As Tore, I want the verification to be one comment and one run on GitHub Actions, so
  that my machine does not open Vivaldi windows and the issue keeps the evidence.
- **US-4.** As Tore, I want the verification to run on a timer after the triage, without repeating
  the same run every interval, so that the issue queue stays quiet and cheap.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Failing build | Nightly watch opens one issue per channel and Vivaldi version and comments on a repeat failure | `scripts/watch/IssueTracker.ts`, [047](../047-snapshot-watch/spec.md) |
| Passing run | A later nightly run of the channel comments and closes the open issue | `scripts/watch/IssueTracker.ts` `#closeAll`, 047 FR-6 |
| Triage | A local command reads the artifact, classifies every failing check and posts one comment | [111](../111-watch-triage/spec.md) |
| Rerun | None: the triage does not run the lab and does not close the issue | 111 FR-6, out of scope |
| Lab in CI | Runs the newest Vivaldi build of a channel; no input pins an older version; never writes to issues | [106](../106-live-lab-on-demand/spec.md) FR-1, FR-15 |

### After

| Case | What happens |
|---|---|
| Command | `npm run watch -- verify` on the operator's machine, by hand or on a timer after the triage |
| Finds | Open issues labelled `snapshot-watch` whose latest report fails, that have a triage comment for that report's fingerprint and no verification comment for it; newest first |
| Skips | Closed issues, issues whose latest report passes or could not be checked, issues not triaged for the failing set, and issues already verified for it |
| Verifies | Dispatches a lab run on GitHub Actions for the failing check names only, at the failing report's commit, channel and exact Vivaldi version, each repeat in a fresh profile |
| Closes | When every repeat passes every failing check: one comment with the run link, commit, version and repeats, then closes the issue as completed |
| Keeps open | When any failing check fails or is skipped in any repeat: one comment that the failure reproduces, naming the checks and the run link |
| Does not | Edit the repository or a spec, open a branch or pull request, change labels or assignees, run the full catalog or compare against `main` |
| Dry run | `--dry-run` prints the planned lab dispatch and writes nothing to GitHub and dispatches no run |
| Exit | Zero when every issue considered was verified or skipped; non-zero when a dispatch, the wait, the comment or the close failed |

The triage comment remains a report, not a verdict: the verification decides from the lab result
alone, whatever the triage classified.

## Requirements

### Functional

- **FR-1.** The command SHALL be `npm run watch -- verify`, with the options `--issue <n>`,
  `--limit <n>` (default 3) and `--dry-run`. It SHALL run on the operator's machine, Debian or
  macOS, with the local `gh` credentials; it SHALL NOT run in GitHub Actions and SHALL add no secret
  to the repository.
- **FR-2.** The command SHALL consider only open issues labelled `snapshot-watch`. For each issue it
  SHALL read the latest watch report as [111 FR-2](../111-watch-triage/spec.md#functional) defines
  it, and SHALL skip the issue when that report passes or could not be checked.
- **FR-3.** WHEN the latest report fails the live checks, THE command SHALL compute the fingerprint
  of the set of failing check names as [111 FR-3](../111-watch-triage/spec.md#functional) defines it.
  THE command SHALL skip the issue, without dispatching any lab run, when the issue has no triage
  comment with that fingerprint, or when it already has a verification comment with that fingerprint.
- **FR-4.** WHEN a later report of the same issue fails with a different set of failing checks, THE
  command SHALL verify the issue again, since the new set has a new fingerprint.
- **FR-5.** Before dispatching, the command SHALL read from the latest report's run its channel, its
  Vivaldi version and its `headSha`, and SHALL pass to the lab the failing check names as the only
  selection, on that commit, channel and version. Each repeat SHALL run in a fresh lab profile, as
  [106 FR-5](../106-live-lab-on-demand/spec.md#functional) requires.
- **FR-6.** IF a failing check name matches no live scenario at the run's commit, or the run or its
  `headSha` cannot be read, THEN THE command SHALL NOT start a lab job: the workflow plan refuses
  the selection before Vivaldi is downloaded ([106 FR-3](../106-live-lab-on-demand/spec.md#functional)),
  or the command does not dispatch. THE command SHALL NOT comment on or close the issue, SHALL report
  the issue as failed and SHALL continue with the others.
- **FR-7.** The `live-lab.yml` workflow of [106](../106-live-lab-on-demand/spec.md) SHALL accept an
  optional `version` input. WHEN it is given, THE plan SHALL download that exact Vivaldi version of
  the channel from the apt index, or stop before the lab when the index does not list it; WHEN it is
  absent, THE plan SHALL keep choosing the newest version of the channel. All other behavior and
  restrictions of 106, including FR-15 (no issue writes), stay as they are.
- **FR-8.** The command SHALL dispatch the `live-lab.yml` workflow with the failing check names,
  the report's commit, channel and exact Vivaldi version, the verification repeat count, `full=false`
  and `compare=false`, and SHALL wait for that workflow run to finish, bounded by a stated time
  limit. IF the workflow fails before the checks, does not finish within the limit, or its result
  cannot be read, THEN THE command SHALL leave the issue untouched, SHALL report the issue as failed
  and SHALL retry it on a later invocation.
- **FR-9.** WHEN every verification repeat reports `pass` for every selected check, THE command
  SHALL post one comment on the issue naming the verification run link, the commit, the Vivaldi
  channel and version, the check names and the number of passes, and SHALL close the issue with
  state reason `completed`. A check that is missing, `not checked`, `skipped` or `fail` in any repeat
  SHALL NOT count as a pass.
- **FR-10.** IF any selected check is `fail`, `not checked`, `skipped` or missing in any verification
  repeat, THEN THE command SHALL post one comment on the issue naming the verification run link, the
  commit, the Vivaldi version and which checks failed, were skipped or did not run, and SHALL keep
  the issue open.
- **FR-11.** BEFORE posting the verdict, the command SHALL re-read the latest report of the issue.
  IF its failing set has a different fingerprint, THEN THE command SHALL post nothing, SHALL NOT
  close the issue and SHALL report the issue as stale; a later invocation considers the new report.
- **FR-12.** A verification comment SHALL carry an HTML marker naming the fingerprint and the
  outcome, so a later run finds it without local state. A run that left the issue untouched (FR-6,
  FR-8, FR-11) SHALL NOT leave a marker.
- **FR-13.** WITH `--issue <n>`, THE command SHALL consider only that issue and SHALL skip it when it
  is closed or lacks the label. WITHOUT it, THE command SHALL consider at most `--limit` issues that
  need verification, newest first.
- **FR-14.** IF the dispatch, the verdict comment or the close fails for one issue, THEN THE command
  SHALL continue with the next issue, name the failed issue in its output and exit non-zero at the
  end.
- **FR-15.** WITH `--dry-run`, THE command SHALL print the planned lab dispatch and the issues it
  would consider, shall dispatch nothing and SHALL write nothing to GitHub.

### Non-functional

- **NFR-1.** No local or private data SHALL enter a comment: only repository paths, public issue and
  run links and the lab result.
- **NFR-2.** The command SHALL be idempotent and safe on a timer: a second run with the same reports
  and verification comments SHALL dispatch nothing and write nothing, and two runs SHALL NOT run at
  once (a lock in a cache directory outside the repository).
- **NFR-3.** Cost and time SHALL be bounded: skipped issues dispatch no lab run, each issue runs the
  failing checks only, the repeat count is fixed (Q-1), and waiting for a verification run has a
  time limit.
- **NFR-4.** The decisions that do not need GitHub, the lab or a clock (latest report, outcome,
  fingerprint, markers, selection, verdict, comment text) SHALL live in tested units of `scripts/`
  with fakes, not in shell lines; the GitHub calls and the workflow dispatch SHALL sit behind
  interfaces, as [106 NFR-4](../106-live-lab-on-demand/spec.md#non-functional) and
  [111 NFR-4](../111-watch-triage/spec.md#non-functional) require.
- **NFR-5.** The command SHALL need no local Vivaldi and no desktop session; the lab runs on the
  GitHub Actions runner of 106.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the latest report of an open watch issue fails, the issue has a triage comment for its fingerprint and no verification comment, THE command SHALL dispatch one lab run on the failing check names | auto: `dispatches a lab run on the failing checks of a triaged issue` |
| AC-2 | WHEN the issue has no triage comment with the fingerprint of its latest failing checks, THE command SHALL skip it without dispatching a lab run | auto: `skips an issue whose failing report has no triage` |
| AC-3 | WHEN the issue already has a verification comment with the fingerprint of its latest failing checks, THE command SHALL skip it without dispatching a lab run | auto: `skips an issue already verified for its failing checks` |
| AC-4 | WHEN a later report of the same issue fails with a different set of failing checks, THE command SHALL verify the issue again | auto: `verifies an issue again when its failing checks change` |
| AC-5 | WHEN the latest report of an issue passes or could not be checked, THE command SHALL skip it without dispatching a lab run | auto: `skips an issue whose latest report does not fail the checks` |
| AC-6 | IF a failing check name matches no scenario at the run commit, or the run cannot be read, THEN THE command SHALL not start a lab job, comment or close, and SHALL report the issue as failed | auto: `refuses to verify a check that names no scenario` |
| AC-7 | WHEN every verification repeat passes every selected check, THE command SHALL post one comment with the run link, commit, version and checks, and close the issue as completed | auto: `closes the issue when every verification run passes` |
| AC-8 | IF any selected check fails, is skipped or does not run in any verification repeat, THEN THE command SHALL post one comment naming the reproducing checks and keep the issue open | auto: `keeps the issue open when a verification run fails or skips a check` |
| AC-9 | IF the verification run fails before the checks, does not finish in time or cannot be read, THEN THE command SHALL leave the issue untouched, report it as failed and retry it later | auto: `leaves the issue untouched when a verification run does not finish` |
| AC-10 | BEFORE posting the verdict, THE command SHALL re-read the latest report and SHALL post nothing when its failing set differs from the verified fingerprint | auto: `does not close when a newer report changed the failing checks` |
| AC-11 | THE command SHALL find an existing verification comment by its fingerprint marker on a later run | auto: `finds a verification comment by its fingerprint marker` |
| AC-12 | THE command SHALL dispatch the verification on the report's commit, channel and exact Vivaldi version, with the failing check names only, the repeat count, no full catalog and no comparison | auto: `dispatches the verification on the report commit, channel and Vivaldi version` |
| AC-13 | WHEN `version` is given to `live-lab.yml`, THE plan SHALL use that exact version of the channel; WHEN it is absent, THE plan SHALL use the newest version | auto: `uses the pinned Vivaldi version for a lab run`, `uses the newest Vivaldi version when none is pinned` |
| AC-14 | WITH `--issue <n>`, THE command SHALL consider only that issue; WITHOUT it, THE command SHALL consider at most the limit newest issues that need verification | auto: `considers only the issue given by number`, `takes at most the limit newest issues that need verification` |
| AC-15 | WITH `--dry-run`, THE command SHALL print the plan and dispatch nothing and write nothing to GitHub | auto: `prints the plan and dispatches nothing in a dry run` |
| AC-16 | IF the dispatch, comment or close fails for one issue, THEN THE command SHALL continue with the next issue and exit non-zero naming the failed issue | auto: `continues after a failed issue and exits non-zero` |
| AC-17 | WHEN Tore runs the command on his Debian machine after a triage, a watch issue whose checks pass is closed with the run link and one whose check keeps failing stays open with the reproducing check named | manual |

## Out of scope

- Fixing the failing check, the spec, the selector or the product: the verification reports and
  closes, it does not draft a change or open a pull request.
- Running the full catalog, comparing against `main` or repeating a check for benchmarking: the
  verification runs the failing checks only.
- Changing [047](../047-snapshot-watch/spec.md): the watch still opens issues, comments on failures
  and closes the channel issue on a passing nightly run; the verification is an additional path.
- The triage itself and its classification: [111](../111-watch-triage/spec.md) stays as it is.
- Verifying workflow runs without Vivaldi, or retrying a reproduced failure daily for the same
  failing set (Q-4).
- Changing labels, assignees, milestones or the closed state reason of anything other than the
  verified issue.

## Open questions

- [x] **Q-1. How many verification repeats.** Recommendation: 3, each in a fresh lab profile, all
  must pass to close. Alternative: 1, which is faster but closes on a single lucky pass of an
  intermittent check; or 5, the compromise [106](../106-live-lab-on-demand/spec.md) uses on pull
  requests, which takes longer per issue.
  Answered (Tore, 2026-12-18): as recommended.
- [x] **Q-2. Where the lab runs.** Recommendation: on GitHub Actions through `live-lab.yml` with the
  optional pinned `version` input (FR-7); the local command only dispatches, waits, comments and
  closes. Alternative: `npm run live` locally, which needs Vivaldi and a desktop session on the
  operator's machine and cannot be a quiet timer.
  Answered (Tore, 2026-12-18): as recommended.
- [x] **Q-3. Entry point.** Recommendation: a separate `npm run watch -- verify` invoked by the same
  timer right after `triage`; alternative: a flag of the triage command, which would mix two
  permissions (the triage is read-only apart from its comment, the verification closes issues).
  Answered (Tore, 2026-12-18): as recommended.
- [x] **Q-4. A reproduced failure on the same set.** Recommendation: record the outcome in the
  verification comment and skip that fingerprint on later timer runs; the nightly watch still closes
  the issue when a passing run finally happens. Alternative: re-verify the same fingerprint every
  night or every few days.
  Answered (Tore, 2026-12-18): as recommended.

## References

- [047 Snapshot watch](../047-snapshot-watch/spec.md)
- [106 Live lab on demand in GitHub Actions](../106-live-lab-on-demand/spec.md)
- [111 Agent triage of the snapshot watch issues](../111-watch-triage/spec.md)
- [Working in parallel](../../CONTRIBUTING.md#working-in-parallel)
