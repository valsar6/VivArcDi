# 111 Agent triage of the snapshot watch issues

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | 2026-12-18 |
| Builds on | [047 Snapshot watch](../047-snapshot-watch/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

The nightly snapshot watch of 047 opens one issue per channel and broken Vivaldi version, comments
on it while it stays broken and closes it when a later run passes. Each issue carries the failing
checks, the run and the artifact, but reading it is still manual: Tore downloads the artifact, reads
the report, the screenshots and `window.html`, and works out whether the failure is an infrastructure
fault, a check that passed on another night, a scenario defect, a break of Vivaldi's interface or a
defect of VivArcDi. On 2026-12-18 the watch opened #640 (stable 8.3.4191.59) and #642 (snapshot
8.4.4255.4) with three failing checks each, the same two Vivaldi versions whose issues a passing run
had closed the day before.

This spec adds a local triage command for the operator's machine: after the watch, it finds each
open watch issue whose latest failing report has not been triaged, downloads the artifact of that
run, has one read-only agent pass trace every failing check to its scenario, spec, selector and code,
and posts one comment on the issue with the classification, the evidence and the next step. It fixes
nothing and decides no spec: the spec-driven flow of
[CONTRIBUTING.md](../../CONTRIBUTING.md#spec-driven-workflow) stays as it is.

## User stories

- **US-1.** As Tore, I want the first reading of every watch issue done by an agent with the artifact
  and the code in front of it, so that I start from a classified failure and a `file:line` trail
  instead of the raw report.
- **US-2.** As Tore, I want a check that fails on one run and passes on another to be named as
  intermittent before a spec is started, so that I do not spend a spec on a flake.
- **US-3.** As Tore, I want the triage on the issue as one comment, so that the reasoning is next to
  the report and any later session can continue from it.
- **US-4.** As a contributor, I want the triage read-only apart from its one comment, so that no
  unapproved change enters the repository or the state of the issue.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Watch issue | One issue per channel and broken version, labelled `snapshot-watch` and `channel:<channel>`; a repeat comments on it, a passing run closes it, an infrastructure fault adds the label `infrastructure` | `scripts/watch/IssueTracker.ts`, [047](../047-snapshot-watch/spec.md) |
| Report in the issue | Failing and skipped checks with their detail, the count of passes, the run link and the artifact name | `scripts/watch/IssueText.ts` |
| First reading | Manual: Tore downloads the artifact and reads the report, screenshots, DOM, scenario and spec | — |
| Triage state | No record of which reports were triaged; the issue holds only the watch reports | — |
| Local automation | None: the watch runs only in GitHub Actions and never writes to the repository | `snapshot-watch.yml`, 047 NFR-4 |

### After

| Case | What happens |
|---|---|
| Command | `npm run watch -- triage` on the operator's machine, by hand or on a timer after the watch |
| Finds | Open issues labelled `snapshot-watch` whose latest watch report fails; newest first |
| Skips | Closed issues, issues without the label, a latest report that `could not be checked`, and a set of failing checks already triaged |
| Investigates | Downloads the artifact of the report's run and runs one read-only agent pass over the issue, the artifact, the scenarios, the specs and the code at the run's commit |
| Comments | One triage comment on the issue, in English: classification and evidence for every failing check, and the next step |
| Does not | Edit the repository, open a branch or pull request, edit a spec, add or remove a label or assignee, close the issue or run the lab |
| Dry run | `--dry-run` prints the comment and writes nothing to GitHub |
| Exit | Zero when every issue considered was triaged or skipped; non-zero when a GitHub call, the download, the agent or the comment failed |

A triage comment classifies each failing check as `infrastructure`, `intermittent`, `scenario defect`,
`product defect`, `selector break` or `unexplained`, names the scenario or test of the check and the
spec that owns it (or says there is none), gives the cause with its evidence, and recommends one next
step: rerun, fix the scenario, amend a spec, write a new spec, add a selector file, or run a probe or a
manual check. Claims are marked verified, hypothesis or unexplained, as the repository's analyzer
rules require; the comment is a report, not a verdict on a fix.

## Requirements

### Functional

- **FR-1.** The command SHALL be `npm run watch -- triage`, with the options `--issue <n>`,
  `--limit <n>` (default 3) and `--dry-run`. It SHALL run on the operator's machine, Debian or macOS,
  with the local `gh` and Claude Code credentials; it SHALL NOT run in GitHub Actions and SHALL add
  no secret to the repository.
- **FR-2.** The command SHALL consider only open issues labelled `snapshot-watch`. For each issue it
  SHALL read the latest watch report: the newest of the issue body and the comments authored by the
  GitHub Actions bot whose first line is a `Vivaldi <channel> <version> ...` report of
  [047](../047-snapshot-watch/spec.md).
- **FR-3.** WHEN the latest report fails the live checks, THE command SHALL compute a fingerprint of
  the set of failing check names, independent of their order, detail, run and date. WHEN the issue
  already has a triage comment with that fingerprint, THE command SHALL skip the issue without
  downloading the artifact or running the agent.
- **FR-4.** WHEN the latest report of an issue could not be checked (infrastructure failure), or when
  it passes, THE command SHALL skip the issue without running the agent. A later report of the same
  issue that fails with a different set of failing checks SHALL be triaged again.
- **FR-5.** The command SHALL download the artifact named in the latest report of the run it links,
  with `gh run download`, into a cache directory outside the repository, before running the agent. IF
  the download fails, THEN the command SHALL NOT comment on the issue, SHALL report that issue as
  failed and SHALL continue with the others.
- **FR-6.** The command SHALL run one agent pass per issue with the repository at the commit the run
  used, the issue number, the latest report, the artifact path and the run link. The agent SHALL be
  read-only: no edit to the repository or a spec, no branch, no pull request, no GitHub write, no
  lab run. The only GitHub write of the command SHALL be the triage comment. The agent SHALL read
  related issues for the same Vivaldi version when checking for an intermittent check.
- **FR-7.** The triage comment SHALL carry an HTML marker naming the fingerprint, so a later run
  finds the triage comments of an issue without local state.
- **FR-8.** The agent SHALL reply in English with, for every failing check, the classification, the
  scenario or test and the spec that owns it, the cause with `file:line` or the evidence of an
  intermittent check, and the recommended next step, followed by what it could not verify and the
  probe or manual check that would decide it.
- **FR-9.** WITH `--issue <n>`, THE command SHALL consider only that issue and SHALL skip it when it
  is closed or lacks the label. WITHOUT it, THE command SHALL consider at most `--limit` issues whose
  latest report needs a triage, newest first.
- **FR-10.** IF the agent or the comment fails for one issue, THEN THE command SHALL continue with
  the next issue, name the failed issue in its output and exit non-zero at the end.
- **FR-11.** WITH `--dry-run`, THE command SHALL download the artifact, run the agent and print the
  comment without writing to GitHub.

### Non-functional

- **NFR-1.** No local or private data SHALL enter the comment: only repository paths, public issue and
  run links and the artifact's contents.
- **NFR-2.** The command SHALL be idempotent and safe on a timer: a second run with the same reports
  SHALL make no GitHub write, and two runs SHALL NOT run at once (a lock in the cache directory).
- **NFR-3.** Cost and time SHALL be bounded: skipped issues make no agent call, each agent pass has a
  time limit and a spend limit and read-only tools only, its instruction limits the tool calls and
  tells it to answer `unexplained` when it cannot decide, and one invocation handles at most
  `--limit` issues.
- **NFR-4.** The decisions that do not need GitHub, the disk or the agent (latest report, outcome,
  failing checks, fingerprint, marker, selection, limit) SHALL live in tested units of `scripts/`
  with fakes, not in shell lines; the GitHub calls, the download and the agent call SHALL sit behind
  interfaces, as [106 NFR-4](../106-live-lab-on-demand/spec.md) requires.
- **NFR-5.** The command needs no Vivaldi and no lab; it runs the same on Debian and macOS.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the command finds an open watch issue whose latest report fails and that has no triage comment, THE command SHALL run one agent pass and post one comment on the issue | auto: `triages an open watch issue whose latest report fails` |
| AC-2 | WHEN the issue already has a triage comment with the fingerprint of its latest failing checks, THE command SHALL skip it without downloading the artifact or running the agent | auto: `skips an issue whose failing checks are already triaged` |
| AC-3 | WHEN a later report of the same issue has a different set of failing checks, THE command SHALL triage the issue again | auto: `triages an issue again when its failing checks change` |
| AC-4 | WHEN the latest report of an issue could not be checked, THE command SHALL skip it without downloading the artifact or running the agent | auto: `skips an issue whose latest report could not be checked` |
| AC-5 | THE command SHALL consider only open issues labelled `snapshot-watch` | auto: `ignores closed issues and issues without the watch label` |
| AC-6 | THE command SHALL download the artifact named in the latest report before running the agent; IF the download fails, THEN it SHALL not comment, SHALL report the issue as failed, SHALL continue with the others and exit non-zero | auto: `downloads the artifact of the latest report before the agent`, `reports a failed download without commenting` |
| AC-7 | THE command SHALL run the agent read-only with the issue number, latest report, artifact path and run commit, and SHALL make no GitHub write other than the comment | auto: `runs the agent read-only with the issue, report, artifact and commit`, `writes nothing to GitHub except the comment` |
| AC-8 | THE command SHALL write the fingerprint in an HTML marker of the comment and find the comment by that marker on a later run | auto: `finds an existing triage comment by its fingerprint marker` |
| AC-9 | WITH `--dry-run`, THE command SHALL print the comment and write nothing to GitHub | auto: `prints the comment and writes nothing in a dry run` |
| AC-10 | WITH `--issue <n>`, THE command SHALL consider only that issue; WITHOUT it, THE command SHALL consider at most the limit, newest first | auto: `considers only the issue given by number`, `takes at most the limit newest issues that need triage` |
| AC-11 | IF the agent or the comment fails for one issue, THEN THE command SHALL continue with the next issue and exit non-zero naming the failed issue | auto: `continues after a failed issue and exits non-zero` |
| AC-12 | THE instruction given to the agent SHALL ask for the classification, scenario, spec, cause with `file:line` or intermittent evidence, next step and unknowns of every failing check | auto: `asks the agent for a classification and evidence per failing check` |
| AC-13 | WHEN Tore runs the command on his Debian machine after a nightly watch, THE comment SHALL classify each failing check, name its scenario and spec, give the cause with evidence and one next step | manual |

## Out of scope

- Drafting a fix, changing a selector, writing a spec or opening a pull request from the triage: a
  later decision, after the triage has run on real watch issues (roadmap step 7).
- Running the lab (`npm run live`), probes or recordings: the triage names the probe or scenario that
  would decide a case; the lab stays with Tore's agreement ([046](../046-live-verification/spec.md)).
- Posting anything for an infrastructure report or a closed issue.
- A GitHub Actions job for the triage: it would need a model credential in the repository and is not
  part of this spec.
- Changing the watch workflow, its labels, issue text or closing behavior.
- Assigning the issue or triaging non-watch issues.

## Open questions

- [x] **Where and when the command runs.** Recommendation: on Tore's Debian mini-PC, by a systemd
  timer (or cron) after the watch settles, and on the Mac by hand; the interval is the operator's
  choice. Which machine, user and checkout is recorded when the timer is installed.
  Answered (Tore, 2026-12-18): as recommended, on Tore's Debian mini-PC by a timer after the watch, on the Mac by hand; the interval is the operator's choice.
- [x] **Which agent and credential.** Recommendation: one bounded Claude Code headless pass with
  the triage instruction in the command, not the deep `vivarcdi-issue-analyzer` subagent: that
  subagent traces root causes and, on a real issue, ran for 111 turns without finishing, while the
  bounded pass answered in about a minute. The Debian machine needs an existing non-interactive
  Claude Code credential (`ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` or the user settings).
  Answered (Tore, 2026-12-18): as recommended, one bounded Claude Code headless pass with the triage instruction in the command, not the `vivarcdi-issue-analyzer` subagent.
- [x] **Infrastructure issues.** Recommendation: skip them silently; the watch already labels them
  and a code change is not implied. Alternative: post one line saying it is infrastructure.
  Answered (Tore, 2026-12-18): as recommended, skipped silently, no comment.
- [x] **A changed failure on the same issue.** Recommendation: post a new triage comment, keeping
  the earlier one as history, as FR-3 and FR-4 say. Alternative: edit the earlier triage comment in
  place.
  Answered (Tore, 2026-12-18): as recommended, a new triage comment, the earlier one kept as history.
- [x] **The commit the agent reads.** Recommendation: the `headSha` of the run that produced the
  latest report, because that is the code that failed, falling back to `origin/main` when the run
  cannot be read; the agent reads `origin/main` too when the run's commit is old.
  Answered (Tore, 2026-12-18): as recommended, the `headSha` of the run of the latest report, falling back to `origin/main`; `origin/main` is readable too.

## References

- Automation roadmap, step 7: `.claude/plans/2026-11-18-automation-roadmap.md`
- [Working in parallel](../../CONTRIBUTING.md#working-in-parallel)
