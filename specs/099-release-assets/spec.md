# 099 Releases always carry their packages

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-10 (in chat) |
| Amends | [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md), [017 Package managers](../017-package-managers/spec.md), [098 Public beta](../098-public-beta/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

CI publishes a GitHub release as soon as the tests pass, and attaches the `.dmg` and the `.deb` in a
later job that needs both package builds. When one build does not succeed, the release stays public,
marked as the latest one, with no file at all. This spec keeps such a release from becoming the
latest, attaches whatever was built, makes a re-run finish the work and reports a release that
misses a package.

## What was measured

Measured on 2026-12-08 with `gh` (releases, runs, jobs and annotations).

| Release | `package-macos` | `package-deb` | `upload-packages` |
|---|---|---|---|
| `v0.82.2` | not acquired | success | skipped |
| `v0.83.0` | not acquired | success | skipped |
| `v0.86.0` | not acquired | success | skipped |
| `v0.87.0` | not acquired | success | skipped |
| `v0.88.0` | not acquired | success | skipped |

- "Not acquired" is the annotation `The job was not acquired by Runner of type hosted even after
  multiple attempts` on a `macos-latest` job that GitHub cancels after 15 minutes with no step run.
  The same annotation adds a notice about capacity constraints on macOS arm64 runners.
- In the last 120 runs of the `tests` workflow (2026-12-06 to 2026-12-08, pull requests included),
  22 first attempts of `package-macos` were cancelled, all of them after about 15 minutes.
- `v0.84.0` failed the same way and got its files 82 minutes after publication, when the failed job
  was run again.
- No concurrency cancellation is involved: `release` succeeded in all five runs.
- The shape is older than the capacity problem. From `v0.15.0`, 77 of 136 releases have no package:
  all 69 from `v0.18.0` to `v0.59.7` (in the runs sampled, `package-deb` failed), `v0.60.0` (the
  cask check of `package-macos` failed), `v0.68.1` and `v0.79.1` (not acquired), and the five above.

## User stories

- **US-1.** As a visitor, I want the release that GitHub calls the latest to have the files I came
  for.
- **US-2.** As a Debian user, I want a problem on the macOS build machines not to keep my package
  from me, and the same for a macOS user.
- **US-3.** As the maintainer, I want to be told which release misses which file, and to repair it by
  running the failed jobs again.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| A version reaches `main` | `release` needs only `test` and publishes a normal release at once | `.github/workflows/tests.yml` lines 122-154 |
| A package build fails | `upload-packages` needs both builds and is skipped: no file, not even the one that was built | lines 156-158, 186-188 |
| Same failure | The notes get no Beta header, no changelog link and no Download section (`v0.88.0` has none) | lines 189-205 |
| Same failure | Tap and apt repository stay on the previous version | lines 261-263, 305-307 |
| Update check | Reads only `tag_name` and `html_url` of `/releases/latest`: it announces a release with no file and links to it | `installer/vivarcdi/releases.py` lines 11, 81 |
| README and manual | Send macOS users to `/releases/latest` for the `.dmg` | `README.md` line 26, `docs/manual/getting-started.md` line 28 |
| "Re-run all jobs" | `release` finds the tag, answers `created=false` and the upload is skipped | lines 147-150, 157 |
| An old run is run again | `publish-tap` writes the cask of that old version over a newer one | lines 289-303 |

From the publication times, the latest release had no file for about 25 hours in a row
(`v0.82.2`, 2026-12-07 17:39 UTC, until the files of `v0.84.0`, 2026-12-08 18:36 UTC) and for about
86 minutes from `v0.86.0` to `v0.88.1`. A healthy release is also empty for a while, from seconds to
more than ten minutes, until the upload ends.

### After

| Case | What happens |
|---|---|
| A version reaches `main` | The release and its tag are created as today, but not as the latest release |
| One build fails | The other file is attached and published to its channel; the latest release does not move |
| Both files are attached | The release becomes the latest, unless a newer version already is |
| The failed jobs, or all jobs, are run again | The missing files are attached and the rest follows |
| A release misses a file | A check fails and names the tag and the files |

The release list still shows the incomplete release at the top; its notes list only the files it has.

## Requirements

### Functional

- **FR-1.** `release` SHALL create the release as not latest. The tag and the release are still
  created after `test` alone ([006](../006-versioning-and-releases/spec.md) FR-5 and NFR-2).
- **FR-2.** `upload-packages` SHALL attach every package that was built, even when the other build
  failed or was cancelled. The run still ends as failed.
- **FR-3.** The release notes SHALL get the header of [098](../098-public-beta/spec.md) FR-4 whenever
  the upload runs, and the Download section SHALL list the attached files only, and gain the missing
  line when a later attempt attaches it.
- **FR-4.** `publish-tap` SHALL run when the `.dmg` is attached and `publish-apt` when the `.deb` is
  attached, each independent of the other file.
- **FR-5.** A release SHALL be marked as the latest only when it has both files and its version is
  higher than the one marked.
- **FR-6.** The jobs after `release` SHALL decide from the state of the release (its tag points at
  this commit and a file or the latest mark is missing), not from whether this attempt created it.
- **FR-7.** `publish-tap` SHALL NOT replace a cask of a higher version.
- **FR-8.** A `release` command of `scripts/release/` SHALL report each release that misses
  `VivArcDi-<version>.dmg` or `vivarcdi_<version>_all.deb`, and exit with an error. It looks only at
  releases from the first version built with this spec, and skips those published less than one hour
  ago when no release is named.
- **FR-9.** CI SHALL run that command for the released tag after the upload, whatever the upload's
  result, and once a day for all releases.

### Non-functional

- **NFR-1.** A release stays a merge on `main`, with no manual step when the builds succeed
  ([017](../017-package-managers/spec.md) NFR-1).
- **NFR-2.** Running any job of a release again changes nothing that is already right
  ([017](../017-package-managers/spec.md) NFR-2).
- **NFR-3.** The update check of the app, the links to `/releases/latest` and the normal (not
  pre-release) status of releases stay as they are.
- **NFR-4.** The decisions of FR-3, FR-5, FR-6, FR-7 and FR-8 live in tested units of
  `scripts/release/`, not in shell lines of the workflow.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE `release` job SHALL create a release that is not marked as the latest. | auto: `a new release is not created as latest` |
| AC-2 | IF one package build fails or is cancelled, THEN `upload-packages` SHALL still run and attach the other package. | auto: `one failed package build does not block the other` |
| AC-3 | WHEN a package is attached, THE CI SHALL publish its channel without waiting for the other package. | auto: `each channel is published when its own package is attached` |
| AC-4 | THE Download section SHALL list the attached packages only, and add a package attached later. | auto: `the download section lists only the attached packages` |
| AC-5 | WHEN a release has both packages and a version higher than the latest one, THE CI SHALL mark it as the latest, and otherwise leave the mark. | auto: `only a complete release newer than the latest one becomes latest` |
| AC-6 | WHEN the jobs of an incomplete release are run again on its commit, THE CI SHALL attach what is missing. | auto: `a rerun finishes a release that misses packages` |
| AC-7 | IF the tap holds a higher version, THEN `publish-tap` SHALL leave it. | auto: `an older release never replaces a newer cask` |
| AC-8 | IF a release misses a package, THEN THE asset check SHALL fail and name the tag and each missing file. | auto: `the asset check names the release and its missing packages` |
| AC-9 | WHEN every checked release has both packages, THE asset check SHALL succeed. | auto: `releases with both packages pass the asset check` |
| AC-10 | THE asset check SHALL ignore releases older than the first guarded version and, when no tag is named, those published less than one hour ago. | auto: `old and still building releases are not reported` |
| AC-11 | THE CI SHALL run the asset check after every release and once a day. | auto: `the asset check runs after a release and every day` |
| AC-12 | WHEN a version is released, `/releases/latest` SHALL keep returning the previous release until both packages are attached to the new one. | manual: after the first merge with this spec, `gh api repos/valsar6/VivArcDi/releases/latest --jq .tag_name` during the run and after it |

## Out of scope

- Making GitHub's macOS runners available, signing and notarizing.
- Attaching packages to the releases that are empty today (Q-3).
- Changes to the app's update check or to what the packages contain.
- Skipping the package builds for merges that change no code.

## Open questions

- [x] **Q-1. How to keep an empty release from being the latest.** Recommended: create it as not
  latest and mark it once both files are there (FR-1, FR-5). Smaller option: make `release` need both
  package builds and attach the files when it creates the release; no release is ever empty, but a
  macOS failure then holds back the Debian package and the tag, and a version overtaken by the next
  merge is never released. A draft release is not recommended: a draft creates no tag, which the
  `release` job uses to know that a version is done.
  Answered (Tore, 2026-12-09): as recommended.
- [x] **Q-2. Retrying the macOS build by itself.** Recommended: no; the check says what is missing and
  "Re-run failed jobs" repairs it, as it did for `v0.84.0`. Options: a second macOS job when the first
  is cancelled, or another runner label; neither was measured to help.
  Answered (Tore, 2026-12-09): as recommended.
- [x] **Q-3. The releases that are empty today.** Recommended: leave them, newer versions replace
  them. Do not run their old jobs again before FR-7 exists: `publish-tap` would move the cask back.
  Answered (Tore, 2026-12-09): as recommended.
- [x] **Q-4. Where a missing file is reported.** Recommended: a failed job, which GitHub already
  mails to the maintainer, in the run of the release and in a small daily workflow. Option: also open
  an issue, as the snapshot watch ([047](../047-snapshot-watch/spec.md)) does.
  Answered (Tore, 2026-12-09): as recommended.
- [x] **Q-5. Debian users while macOS is missing.** With FR-5 the app shows no update notice until
  both files exist, while apt already offers the new version. Recommended: accept it.
  Answered (Tore, 2026-12-09): as recommended.
- [x] **Q-6. A release that never gets its file.** The daily check stays red for a guarded release
  that misses a package for good. Recommended: repair it with "Re-run all jobs" on its commit, which
  is safe because of FR-7; no way to silence the check.
  Answered (Tore, 2026-12-10): as recommended.
- [x] **Q-7. The first guarded version.** Recommended: a constant in the asset check, equal to the
  version that the implementation pull request bumps to, read late.
  Answered (Tore, 2026-12-10): as recommended.

## References

- [006 Versioning and releases](../006-versioning-and-releases/spec.md): the tag and the release.
- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md): FR-1 and AC-1, both files on
  every release; the update notice (Q5).
- [017 Package managers](../017-package-managers/spec.md): tap and apt publication from the release.
- [098 Public beta](../098-public-beta/spec.md): the notes header added by the upload step; Q-6 keeps
  normal releases. Its "no change to `/releases/latest`" is amended here: which release the link
  returns now depends on the files.
