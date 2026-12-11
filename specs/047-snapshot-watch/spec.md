# 047 Snapshot watch

| | |
|---|---|
| Status | Implemented |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-11-18; amendment (fixture extension, FR-8 and AC-12) approved by Tore, 2026-12-05 |
| Amendment | Q-5 (pin the loaded extensions), 2026-12-05: **approved by Tore, 2026-12-05**. See [Amendment Q-5](#amendment-q-5-the-loaded-extensions-are-pinned-to-the-toolbar). |
| Amendment | Q-6 (a run that does not finish is reported), 2026-12-05: **approved by Tore, 2026-12-05**. See [Amendment Q-6](#amendment-q-6-a-run-that-does-not-finish-is-reported). |
| Implemented | 2026-11-18 |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Vivaldi rewrites its interface between versions, and VivArcDi depends on that interface through the
selector catalog. Today a breaking Vivaldi release is found when Tore's sidebar breaks. This spec adds
a scheduled job that downloads the newest Vivaldi snapshot and stable builds every night, runs the
live verification of [spec 046](../046-live-verification/spec.md) against each one, and opens a GitHub
issue with the report and a DOM dump when something breaks, weeks before the snapshot becomes a stable
release.

It is the second step of the automation roadmap, after live verification and before running several
specs in parallel.

## User stories

- **US-1.** As Tore, I want to learn that a Vivaldi snapshot breaks VivArcDi from an issue, so that I
  fix the selectors before the version reaches my browser and the users'.
- **US-2.** As Tore, I want the issue to carry what is needed to fix it (which selectors and
  scenarios fail, a screenshot, the DOM of `window.html`), so that a fix can be drafted without
  installing the snapshot.
- **US-3.** As Tore, I want one issue per broken Vivaldi version, closed by itself when a later run
  passes, so that the job never floods my inbox.

## Expected behavior

Every night a GitHub Actions job reads the Vivaldi apt index, takes the newest `vivaldi-snapshot` and
`vivaldi-stable` packages, unpacks each into a folder without installing it, and runs `npm run live`
on it under a virtual display. Vivaldi itself is never installed on the runner: only the system
libraries its package depends on are installed from Ubuntu.

When a run fails, the job opens an issue titled `Vivaldi <channel> <version> breaks VivArcDi`, or
comments on it if it is already open, with the summary of `build/live/report.md`, and attaches the
report, the screenshots and a dump of `window.html` as a workflow artifact linked from the issue. When
a later run of the same channel passes, the job closes the open issue of that channel with a comment
naming the passing version. A run that fails for a reason outside VivArcDi (download, unpack, Vivaldi
does not start) is reported in the same issue, marked as an infrastructure failure, so it is not
mistaken for a broken selector.

The job can also be started by hand for any channel, and it never touches the selector catalog or
opens pull requests: drafting a fix is a later step.

## Requirements

### Functional

- **FR-1.** A scheduled workflow runs every night and on manual dispatch, for the channels `snapshot`
  and `stable`, each in its own job.
- **FR-2.** The newest version of each channel is read from the Vivaldi apt index
  (`repo.vivaldi.com/archive/deb`), and the downloaded package is checked against the SHA256 the
  index lists.
- **FR-3.** The package is unpacked with `dpkg-deb -x` into a root folder and handed to the harness
  with `--vivaldi <root>` and the version from the index, since an unpacked package has no dpkg
  record.
- **FR-4.** On failure, the harness also saves the `outerHTML` of `window.html` next to the report.
- **FR-5.** A failed run opens one issue per channel and Vivaldi version, or comments on the open one;
  the issue body has the failing checks, the run link and the artifact link.
- **FR-6.** A passing run closes the open issue of its channel with a comment naming the version.
- **FR-7.** An error before the checks run (download, checksum, unpack, start) is labelled
  `infrastructure` in the issue and in the job summary.
- **FR-8.** The checks run with the fixture extension (`tests/live/fixtures/extension`) loaded, which
  the extension shortcut scenarios need.

### Non-functional

- **NFR-1.** The job needs no secret beyond the workflow's own `GITHUB_TOKEN` with `issues: write`.
- **NFR-2.** One channel finishes within 40 minutes, download included.
- **NFR-3.** `make check` stays offline: the index reader, the issue logic and the DOM dump are unit
  tested with fakes.
- **NFR-4.** The workflow never writes to the repository, its branches or its releases.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the apt index lists several versions of a channel, THE watch SHALL pick the newest by Debian version order | auto: `picks the newest package of a channel from the apt index` |
| AC-2 | IF a downloaded package does not match the SHA256 of the index, THEN THE watch SHALL stop and report an infrastructure failure | auto: `refuses a package whose checksum differs` |
| AC-3 | WHEN given an unpacked build and its version, THE lab SHALL use that version instead of asking dpkg | auto: `test_lab_uses_the_given_version_for_an_unpacked_build` |
| AC-4 | IF a check fails, THEN THE harness SHALL save the outerHTML of window.html next to the report | auto: `harness saves a dom dump on a failed check` |
| AC-5 | WHEN a run fails and no issue of that channel and version is open, THE watch SHALL open one | auto: `a failed run opens one issue per channel and version` |
| AC-6 | WHEN a run fails and its issue is already open, THE watch SHALL comment on it instead | auto: `a failed run comments on the open issue` |
| AC-7 | WHEN a run passes, THE watch SHALL close the open issue of its channel naming the version | auto: `a passing run closes the open issue of its channel` |
| AC-8 | IF the run fails before the checks, THEN THE watch SHALL label the failure infrastructure | auto: `failures before the checks are labelled infrastructure` |
| AC-9 | WHEN Tore dispatches the workflow for snapshot and stable, BOTH jobs SHALL finish within 40 minutes with a result in the job summary | manual |
| AC-10 | WHEN Tore dispatches the workflow from a branch with one selector renamed, THE watch SHALL open an issue that names that selector and links the artifact | manual |
| AC-11 | WHEN the run of AC-10 is repeated from main, THE watch SHALL close that issue | manual |
| AC-12 | WHEN the watch runs the live checks, THE watch SHALL load the fixture extension | auto: `loads the fixture extension in the lab` |

## Amendment Q-5: the loaded extensions are pinned to the toolbar

Amendment of 2026-12-05, **approved by Tore, 2026-12-05**. It changes the live harness of [046](../046-live-verification/spec.md),
which the watch runs.

### The problem

With the fixture extension loaded (FR-8), the extension shortcut scenarios pass on stable 8.3.4191.52
and still fail on snapshot 8.4.4250.3
([run](https://github.com/valsar6/VivArcDi/actions/runs/47531638175)).

- Measured: the DOM of `window.html` has the button of the fixture on stable and only "Toggle
  extensions" on the snapshot.
- Read from the 8.4 package, not run: Vivaldi draws an extension button only when
  `isOnToolbar` is true, and `vivaldi.extensionActionUtils` gains `setOnToolbar(id, bool)`.
- Inferred: the fixture loads and is not pinned.

### Requirement

- **FR-9.** WHERE extensions are loaded with `--extension` and Vivaldi offers
  `vivaldi.extensionActionUtils.setOnToolbar`, THE harness SHALL pin each of them to the toolbar of
  the lab profile before the first check. It SHALL pin no other extension.
- **FR-10.** IF Vivaldi does not offer `setOnToolbar`, THEN THE harness SHALL run the checks without
  pinning. IF an extension cannot be pinned, THEN THE harness SHALL log it and run the checks.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-13 | WHEN extensions are loaded and Vivaldi offers `setOnToolbar`, THE harness SHALL pin those extensions and no other | auto: `pins the loaded extensions to the toolbar` |
| AC-14 | IF Vivaldi does not offer `setOnToolbar`, THEN THE harness SHALL run the checks without pinning | auto: `runs the checks when extensions cannot be pinned` |
| AC-15 | WHEN Tore dispatches the watch with this change, NO failure on snapshot or stable SHALL say that the address field has no extension shortcut | manual |

### Alternatives

- Seed `extensions.pinned_extensions` in the lab preferences: needs a fixed extension id (a manifest
  `key`) and is untested.

### Open questions of this amendment

- [x] **Q-5.** Approve the amendment? Recommendation: yes. The cause is inferred, and AC-15 is what
  confirms it.
  **Answered (Tore, 2026-12-05):** yes.

## Amendment Q-6: a run that does not finish is reported

Amendment of 2026-12-05, **approved by Tore, 2026-12-05**.

### The problem

A run that reaches the job's `timeout-minutes: 20` is cancelled and nothing is reported.

- Measured: seven scheduled runs in a row, 2026-11-27 to 2026-12-04
  ([first](https://github.com/valsar6/VivArcDi/actions/runs/46013780256),
  [last](https://github.com/valsar6/VivArcDi/actions/runs/47274271130)), ended `cancelled` in both
  jobs, in the step `Check the newest Vivaldi <channel>`. No issue was opened or commented. The
  runs of 2026-12-05 finished in about 8 minutes.
- Read from `scripts/watch/`, not run: `WatchRun` updates the issue only after the harness exits, and
  `cli.ts` waits for that exit with no limit.
- Read from the harness, not run: `report.json` and `report.md` are written at the end of a run;
  screenshots and `vivaldi.log` are written during it.
- Not known: why those runs hung.

### Requirement

- **FR-11.** IF the check of a channel (apt index, download, live checks) does not finish within the
  watch's time limit, shorter than the job timeout, THEN THE watch SHALL stop the harness and every
  process it started and report an `infrastructure` failure that names the limit, as FR-5 and FR-7
  describe, whatever a report already written says. A later passing run closes the issue (FR-6).
- **FR-12.** WHEN the watch stops a check at the limit, THE files the harness already saved in
  `build/live/` SHALL be kept and uploaded in the run's artifact.

NFR-2, NFR-3 and NFR-4 still hold.

### Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-16 | IF a check does not finish within the time limit, THEN THE watch SHALL report an infrastructure failure that names the limit | auto: `a check past the time limit is reported as infrastructure` |
| AC-17 | IF the time limit is reached, THEN THE watch SHALL stop the harness and every process it started | auto: `stops the harness and its processes at the time limit` |
| AC-18 | IF the time limit is reached, THEN THE watch SHALL keep the files the harness already saved | auto: `keeps the saved files at the time limit` |
| AC-19 | WHEN Tore dispatches the watch from a branch with a one minute limit, BOTH jobs SHALL end without being cancelled, with the infrastructure failure on the issue of the channel and the artifact uploaded | manual |

### Open questions of this amendment

- [x] **Q-6.** Approve the amendment? Recommendation: yes. It does not fix the hang, whose cause is
  not known; it makes the next one visible.
  **Answered (Tore, 2026-12-05):** yes.
- [x] **Q-7.** Which time limit? Recommendation: 13 minutes from the start of `watch run`. In the
  runs measured, the steps before it took under a minute and a finished check about 8 minutes, so 13
  stays within NFR-2 and leaves time to report and upload before the 20 minute job timeout. A hang
  in the steps before the check stays unreported.
  **Answered (Tore, 2026-12-05):** 13 minutes.
  **Raised (Tore, 2026-12-11):** 30 minutes, with a job timeout of 40 minutes and NFR-2 and AC-9 at
  40 minutes, the job timeout (30 minutes of checks plus about 6 minutes of checkout, install and
  upload do not fit 35). Up to 2026-12-10 a channel took 7 to 8 minutes; on 2026-12-11, after the live catalog
  grew, stable reached the 13 minute limit during the live checks and snapshot took 11 minutes.
- [x] **Q-8.** Should the harness also write its report after each check, so the issue says where a
  run stopped? Recommendation: not in this amendment. The artifact keeps the screenshots and
  `vivaldi.log`; if a timeout is reported and they do not explain it, amend again.
  **Answered (Tore, 2026-12-05):** not in this amendment.

## Out of scope

- Drafting selector fixes, by a person or by an agent, from the issue: a later spec, which can use the
  DOM dump this spec saves.
- macOS builds: the selector catalog is the same on both platforms and a macOS runner costs ten times
  more; a macOS-only break is still caught by `npm run live` on Tore's Mac.
- Vivaldi builds older than the newest of each channel.
- Running the watch on Tore's machine with launchd.

## Open questions

- [x] **Where the job runs.** Decided: GitHub Actions on `ubuntu-latest` with `xvfb-run`, so it runs
  without anyone's computer being on. Alternative: launchd on Tore's Mac, which also covers macOS but
  only runs when the Mac is awake.
- [x] **Sandbox on the runner.** Decided: start the lab with `--no-sandbox` on the runner. Ubuntu
  24.04 restricts unprivileged user namespaces, the unpacked `chrome-sandbox` has no setuid bit, and
  the runner is thrown away after the job. The harness already falls back to `--no-sandbox` on Linux.
- [x] **Schedule.** Decided: every night at 04:30 UTC. Vivaldi publishes snapshots a few times a
  week, so a nightly run finds a new build within a day.
- [x] **How Tore is told.** Decided: the GitHub issue, which GitHub mails to the repository owner.
  Alternative: also a Telegram message, which needs a bot token as a secret.

## References

- [Spec 046, live verification](../046-live-verification/spec.md)
- Vivaldi apt index: `https://repo.vivaldi.com/archive/deb/dists/stable/main/binary-amd64/Packages`,
  which on 2026-11-18 listed `vivaldi-snapshot 8.4.4226.3-1` and `vivaldi-stable 8.3.4191.44-1`.
