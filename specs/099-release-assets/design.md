# 099 Releases always carry their packages: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-10 (in chat) |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-10; Q-1 to Q-7 answered "as recommended") |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [098 design](../098-public-beta/design.md) (the notes unit and its workflow step), [006](../006-versioning-and-releases/spec.md) (tag and release), [017](../017-package-managers/spec.md) (tap and apt), [047](../047-snapshot-watch/spec.md) (a scheduled workflow) |

It says **how**; the spec says **what**. Line numbers are those of `origin/main` `8d93d00f` (version
`0.91.3`, 2026-12-10). No payload code changes: the work is in `scripts/release/`, `tests/release/` and
the workflows. The decisions are pure classes with no `gh`, `git` or network access (NFR-4); one thin
gateway calls `gh` and `git`, and tests replace it with a fake.

## Approach

```text
merge on main
  test ──> release ──> upload-packages ──> publish-tap
            │  │         ▲   ▲   │    └──> publish-apt
            │  │   package-deb  package-macos
            │  └─ state: run=true|false      (ReleaseState.shouldRun)
            └──── gh release create --latest=false
  upload-packages steps: upload what exists, refresh the notes (ReleaseNotes.refresh),
                         mark latest or not (LatestMark.decide), report dmg and deb
  release + upload-packages ──> asset-check (tag named, no grace)
daily 05:17 UTC: release-assets.yml ──> asset-check (all guarded releases, one hour of grace)
```

| Concern | Unit (new or changed) | File |
|---|---|---|
| Names of the two files | `PackageNames` | `scripts/release/PackageNames.ts` |
| Order of versions | `SemanticVersion.isNewerThan` | `scripts/release/SemanticVersion.ts` |
| Notes header and Download section | `ReleaseNotes.refresh` | `scripts/release/ReleaseNotes.ts` |
| Latest-mark decision (FR-5) | `LatestMark.decide` | `scripts/release/LatestMark.ts` |
| Should the jobs run (FR-6) | `ReleaseState.shouldRun` | `scripts/release/ReleaseState.ts` |
| Cask version guard (FR-7) | `CaskGuard` | `scripts/release/CaskGuard.ts` |
| Asset check (FR-8) | `AssetCheck.judge` | `scripts/release/AssetCheck.ts` |
| `gh` and `git` access | `ReleaseGateway`, `GhReleaseGateway` | `scripts/release/ReleaseGateway.ts` |
| The commands CI calls | `ReleaseCommands` | `scripts/release/ReleaseCommands.ts` |

`cli.ts` runs on import (line 116), so it stays a parser that builds `ReleaseCommands` and dispatches;
the logic lives in classes a test can construct.

## The units (FR-3, FR-5 to FR-8, NFR-2, NFR-4)

### PackageNames and SemanticVersion

```ts
export class PackageNames {
  public static of(version: SemanticVersion): { dmg: string; deb: string };
  public static missing(version: SemanticVersion, attached: readonly string[]): string[];
}
```

`of` returns `VivArcDi-<version>.dmg` and `vivarcdi_<version>_all.deb` (the names at
`tests.yml` lines 184-185). `missing` returns the names not in `attached`, dmg first. Names are
compared exactly, so a file of another version does not count.

`SemanticVersion` (line 56 area) gains `isNewerThan(other): boolean`, comparing major, minor, patch.

### ReleaseNotes.refresh (FR-3, AC-4)

```ts
public refresh(body: string, version: SemanticVersion, repo: string, attached: readonly string[]): string;
```

Returns the body the release should carry; equal to `body` when nothing changes (NFR-2).

1. If `body` has no `CHANGELOG.md#<version>`, prepend `compose(version, repo)` (the rule of
   `tests.yml` line 191, moved into the unit).
2. Remove the existing `## Download` section: from that heading to the next line starting `## ` or the
   end.
3. If `attached` holds the dmg or the deb of `version`, append `## Download` with one line per attached
   file, macOS first, in the text of `tests.yml` lines 200-201:
   `- [VivArcDi for macOS (<dmg>)](https://github.com/<repo>/releases/download/<tag>/<dmg>)` and
   `- [VivArcDi for Debian and Ubuntu (<deb>)](.../<deb>)`.
4. When no file is attached there is no Download section. The result ends with one newline.

Rebuilding the section from the attached list is what makes "gain the missing line when a later
attempt attaches it" and "a second run changes nothing" the same rule.

### LatestMark.decide (FR-5, AC-5)

```ts
export type MarkDecision = 'mark' | 'keep';
public static decide(version: SemanticVersion, attached: readonly string[], latest: SemanticVersion | null): MarkDecision;
```

`mark` only when `PackageNames.missing(version, attached)` is empty and (`latest` is null or `version`
is newer than `latest`). Otherwise `keep`: an incomplete release, an older version, and the release that
is already the latest (equal) all keep, which also makes a second run a no-op.

### ReleaseState.shouldRun (FR-6, AC-6)

```ts
export interface ReleaseState {
  tagCommit: string | null;
  attached: readonly string[];
  latest: SemanticVersion | null;
}
public static shouldRun(state: ReleaseState, version: SemanticVersion, commit: string): boolean;
```

`true` when `state.tagCommit === commit` and either a package is missing or
`LatestMark.decide(...)` is `mark`. A tag of another commit (any merge that does not change the version)
and a tag that does not exist give `false`; the `release` job creates the tag first, so after it the
state is never "no tag".

| Case | `tagCommit` | attached | Result |
|---|---|---|---|
| Just created | this commit | none | run |
| Both builds failed, run again | this commit | none | run |
| Only the deb, run again | this commit | deb | run |
| Complete and latest | this commit | both | no run |
| Complete, not latest, newer than latest | this commit | both | run (the mark) |
| Complete, not latest, older than latest | this commit | both | no run |
| Docs merge, version unchanged | an earlier commit | any | no run |

### CaskGuard (FR-7, AC-7)

```ts
public static versionOf(caskText: string): SemanticVersion | null;
public static allows(candidate: SemanticVersion, caskText: string | null): boolean;
```

`versionOf` reads the first `version "x.y.z"` line of `Casks/vivarcdi.rb` (the template
`packaging/homebrew/templates/vivarcdi.rb` line 2). `allows` is `true` when there is no cask or no
readable version, or when `candidate` is not older than the cask's. The same version is allowed: the
step then finds no diff and does not commit (`tests.yml` lines 296-299).

### AssetCheck.judge (FR-8, AC-8 to AC-10)

```ts
export interface ReleaseSummary { tag: string; publishedAt: Date; draft: boolean; assets: readonly string[]; }
export interface Verdict { ok: boolean; message: string; }
export const FIRST_GUARDED_VERSION = '<version of the implementation PR>';
public judge(releases: readonly ReleaseSummary[], now: Date, tag: string | null): Verdict;
```

- Considered: non-draft releases whose tag parses as `v<major.minor.patch>` and is not older than
  `FIRST_GUARDED_VERSION`. When `tag` is null, also only those published more than one hour before
  `now`. When `tag` is given, only that release is judged, with no grace (AC-10), and a tag that is
  older than the first guarded version or not found is reported as ok with a message, not an error.
- A considered release is a problem when `PackageNames.missing` is not empty. The message has one line
  per problem: `v0.93.0 misses VivArcDi-0.93.0.dmg` (several names separated by `, `), and ends with
  the count. `ok` is false when there is at least one problem.
- No considered release: `ok`, message `No release to check.` With all complete: `ok`,
  `N releases carry both packages.`

`FIRST_GUARDED_VERSION` is the version the implementation branch bumps to, read late (CONTRIBUTING):
`0.92.0` if nothing else bumps first. T9 sets it.

### ReleaseGateway and the commands

```ts
export interface ReleaseGateway {
  tagCommit(tag: string): string | null;
  attachedAssets(tag: string): string[];
  latestTag(): string | null;
  releases(): ReleaseSummary[];
  body(tag: string): string;
  editBody(tag: string, body: string): void;
  markLatest(tag: string): void;
}
```

`GhReleaseGateway` is the only class that spawns processes (`execFileSync`, as `cli.ts` line 112):

| Method | Calls |
|---|---|
| `tagCommit` | `git ls-remote origin refs/tags/<tag> refs/tags/<tag>^{}`, the peeled line when present |
| `attachedAssets` | `gh release view <tag> --json assets --jq '.assets[] \| select(.state=="uploaded") \| .name'` |
| `latestTag` | `gh api repos/<repo>/releases/latest --jq .tag_name`; a 404 gives `null` |
| `releases` | `gh release list --limit 200 --json tagName,publishedAt,isDraft`, then `gh release view <tag> --json assets` for the guarded tags only |
| `body`, `editBody` | `gh release view <tag> --json body --jq .body`, `gh release edit <tag> --notes-file -` |
| `markLatest` | `gh release edit <tag> --latest` |

`ReleaseCommands` (constructor: a gateway, a clock, an output writer) holds one method per command, and
`cli.ts` gets these new commands next to `version`, `tag`, `notes` and `check`:

| Command | Does | Output |
|---|---|---|
| `state --tag <tag> --commit <sha>` | `ReleaseState.shouldRun` on the gateway's state | `run=true\|false`, `dmg=true\|false`, `deb=true\|false` (GITHUB_OUTPUT lines) |
| `refresh-notes --tag <tag> --repo <r>` | `ReleaseNotes.refresh`; `editBody` only when the text changed | one line, `edited` or `unchanged` |
| `mark-latest --tag <tag>` | `LatestMark.decide`; `markLatest` on `mark` | `mark` or `keep` |
| `cask-guard --version <v> --cask <path>` | `CaskGuard.allows` | `allow` or `refuse`; exit 0 both ways |
| `assets [--tag <tag>] [--repo <r>]` | `AssetCheck.judge` on `releases()` | the verdict message; exit 1 when not ok |

The usage line (line 13) lists them. A missing or malformed argument exits 2, as today.

## The workflow (`.github/workflows/tests.yml`, FR-1 to FR-6, FR-9)

### release (lines 122-154)

- Keep `needs: test`, `permissions`, `concurrency`, checkout, setup-node and `npm ci`.
- `outputs`: `run` (from the step) and `tag`; `created` goes away, nobody else reads it.
- The step, in this order:

```sh
tag="$(npm run -s release tag)"
echo "tag=${tag}" >> "${GITHUB_OUTPUT}"
if ! git ls-remote --exit-code --tags origin "refs/tags/${tag}" > /dev/null; then
  gh release create "${tag}" --target "${GITHUB_SHA}" --title "VivArcDi ${tag}" --generate-notes --latest=false
fi
npm run -s release -- state --tag "${tag}" --commit "${GITHUB_SHA}" >> "${GITHUB_OUTPUT}"
```

with `GH_TOKEN` and `GH_REPO` in `env`. The `state` lines also write `dmg` and `deb`; the `run` output is
the one the later jobs read.

### upload-packages (lines 156-205)

```yaml
upload-packages:
  if: >-
    always() && github.event_name == 'push' && github.ref == 'refs/heads/main'
    && needs.release.result == 'success' && needs.release.outputs.run == 'true'
    && (needs.package-deb.result == 'success' || needs.package-macos.result == 'success')
  needs: [release, package-deb, package-macos]
  concurrency: { group: release-assets, cancel-in-progress: false }
  outputs:
    dmg: ${{ steps.attached.outputs.dmg }}
    deb: ${{ steps.attached.outputs.deb }}
```

- Both `download-artifact` steps gain `if: needs.package-deb.result == 'success'` (resp. macos).
- The upload step attaches the files that exist:

```sh
files=(packages/*.deb packages/*.dmg)
gh release upload "${TAG}" "${files[@]}" --clobber
```

  with `shopt -s nullglob` and a stop when the list is empty (cannot happen: the `if` needs one build).
  The two `test -f` lines (186-187) go.
- Next steps, each `GH_TOKEN`, `GH_REPO`, `TAG`: `npm run -s release -- refresh-notes --tag "${TAG}"
  --repo "${GITHUB_REPOSITORY}"`, then `npm run -s release -- mark-latest --tag "${TAG}"`, then, with
  `id: attached` and `if: always()`, `npm run -s release -- state --tag "${TAG}" --commit "${GITHUB_SHA}"
  >> "${GITHUB_OUTPUT}"` (it needs `fetch-depth` 1 only).
- The job is red when a build is red because `package-*` already failed the run (FR-2): no extra
  `exit 1`. The `concurrency` group keeps two versions from marking the latest in a swapped order.
- The shell block of lines 189-205 is deleted; `edited`, `grep` and `printf` are in the unit now.

### publish-tap and publish-apt (lines 261-354)

```yaml
publish-tap:
  if: >-
    always() && github.event_name == 'push' && github.ref == 'refs/heads/main'
    && needs.release.outputs.run == 'true' && needs.upload-packages.outputs.dmg == 'true'
  needs: [release, upload-packages]
```

`publish-apt` is the same with `needs.upload-packages.outputs.deb == 'true'`. Neither mentions the other
package job, so one file attached is enough (FR-4). `publish-tap` also gets `actions/setup-node@v7` and
`npm ci` (both guarded by the token test as the checkout steps are), and its write step starts with:

```sh
version="${TAG#v}"
if [ "$(npm run -s release -- cask-guard --version "${version}" --cask tap/Casks/vivarcdi.rb)" = refuse ]; then
  echo "The tap holds a version higher than ${version}, nothing to publish"
  exit 0
fi
```

The apt repository needs no guard: `RetentionPolicy` and `PackageIndex.render` of
`packaging/apt/apt_repo.py` (lines 69-70, 100-102) order by version and keep the highest ones, so an
older `.deb` cannot become the newest.

### asset-check (new job in `tests.yml`, FR-9, AC-11)

```yaml
asset-check:
  if: >-
    always() && github.event_name == 'push' && github.ref == 'refs/heads/main'
    && needs.release.result == 'success' && needs.release.outputs.run == 'true'
  needs: [release, upload-packages]
  runs-on: ubuntu-latest
  permissions: { contents: read }
```

Steps: checkout, setup-node, `npm ci`, then `npm run -s release -- assets --tag "${TAG}"` with
`GH_TOKEN` and `GH_REPO`. It runs whatever `upload-packages` did, including when it was skipped
because both builds failed, and it is red when a file is missing. It does not need the publish jobs.

### release-assets.yml (new, FR-9, AC-11)

```yaml
name: release-assets
on:
  schedule: [{ cron: '17 5 * * *' }]
  workflow_dispatch:
permissions: { contents: read }
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 10
```

Steps: checkout, setup-node, `npm ci`, `npm run -s release -- assets` with `GH_TOKEN` and `GH_REPO`.
The hour is not the snapshot watch's `30 4`. A red run is mailed by GitHub (Q-4); no issue is opened.

### What does not change

`test`, `package-deb`, `package-macos`, `branch-policy`, `publish-dist`, the installer's update check,
the links to `/releases/latest` and the status of releases (NFR-3).

### Rerun matrix

| Action | `release` | `upload-packages` | Effect |
|---|---|---|---|
| First run, both builds green | creates, `run=true` | both files, notes, mark | complete and latest |
| macOS not acquired | creates, `run=true` | deb, notes with one line, no mark | latest stays; `publish-apt` runs; `asset-check` red |
| Re-run failed jobs | kept, `run=true` | dmg added, notes gain the line, mark | complete and latest; tap published |
| Re-run all jobs | `state` finds the commit and a missing file, `run=true` | same | as above |
| Re-run all jobs of a complete release | `run=false` | skipped | nothing changes (NFR-2) |
| Run of an old commit | tag on that commit, missing file or no mark | files, then `LatestMark` keeps; `CaskGuard` refuses | newer version untouched |

Outputs of a job that is not re-run keep the value of the first attempt, which is why a failed-jobs rerun
does not recompute `run`: it was `true` and stays so.

## Acceptance criteria and tests

Names are the `auto:` texts, verbatim.

| AC | Check | File |
|---|---|---|
| AC-1 | auto: `a new release is not created as latest` | `tests/release/ReleaseWorkflow.test.ts` |
| AC-2 | auto: `one failed package build does not block the other` | same |
| AC-3 | auto: `each channel is published when its own package is attached` | same |
| AC-4 | auto: `the download section lists only the attached packages` | `tests/release/ReleaseNotes.test.ts` |
| AC-5 | auto: `only a complete release newer than the latest one becomes latest` | `tests/release/LatestMark.test.ts` |
| AC-6 | auto: `a rerun finishes a release that misses packages` | `tests/release/ReleaseState.test.ts` |
| AC-7 | auto: `an older release never replaces a newer cask` | `tests/release/CaskGuard.test.ts` |
| AC-8 | auto: `the asset check names the release and its missing packages` | `tests/release/AssetCheck.test.ts` |
| AC-9 | auto: `releases with both packages pass the asset check` | same |
| AC-10 | auto: `old and still building releases are not reported` | same |
| AC-11 | auto: `the asset check runs after a release and every day` | `tests/release/ReleaseWorkflow.test.ts` |
| AC-12 | manual | the checklist of the last task, below |

What each test asserts:

- **AC-1.** The `release` job's `gh release create` line contains `--latest=false`, and it is still
  after `needs: test` alone.
- **AC-2.** `upload-packages` has `always()` in its `if`, accepts either package job as `success`, and
  its artifact downloads are conditional on their own job; no `test -f` of both files remains.
- **AC-3.** `publish-tap` needs `upload-packages` and not a package job, has `always()`, and tests
  `outputs.dmg`; `publish-apt` the same with `outputs.deb`; neither names the other file.
- **AC-4.** `refresh` with only the deb lists one line, with only the dmg one line, with both two
  (macOS first), with none no section; a body that holds a one-line section gains the second line; a
  body that holds the full text is returned unchanged.
- **AC-5.** A table of `decide` calls: complete and newer gives `mark`; complete and older, complete and
  equal, one file only, none and no latest at all (`null`, complete) cover `keep` and `mark`.
- **AC-6.** `shouldRun` is `true` for the commit with only the deb, and `false` for a complete latest
  release and for a tag on another commit. A second assertion reads `tests.yml` and requires the
  `release` job to call `state`.
- **AC-7.** `allows` is `false` for `0.90.0` against a cask at `0.91.0`, `true` for a newer, an equal and
  a missing cask; `versionOf` reads the real template rendered by hand-made text.
- **AC-8 to AC-10.** `judge` on fake summaries and a fixed `now`: a missing dmg names the tag and the
  file, both missing names both; a complete list is ok; a release below `FIRST_GUARDED_VERSION`, a
  draft, one published 59 minutes ago are not reported, the one at 61 minutes is; with a tag named, a
  fresh release is judged.
- **AC-11.** `tests.yml` holds an `asset-check` job with `always()`, `needs` `upload-packages` and the
  `assets --tag` command; `release-assets.yml` has a `schedule` with a cron entry and runs `assets`
  without `--tag`.

The workflow tests read the files as text: the repository has no YAML parser, and a new dependency is not
worth three string checks. `tests/release/support/WorkflowFile.ts` cuts a job block (a two-space key to
the next one) and returns its lines; the tests assert on a block, never on the whole file, so a line in
another job cannot satisfy them.

Supporting tests with no AC (they name their own behavior): `SemanticVersion.isNewerThan orders by
major, minor and patch`, `PackageNames lists the missing files in a fixed order`, `ReleaseCommands
edits the notes only when they change`, `ReleaseCommands marks the latest only on a mark decision`,
`the first guarded version is not above the project version`.

## Manual check of AC-12

Once the implementation is on `main`, on the first merge that carries it: while `package-macos` is
still running, `gh api repos/valsar6/VivArcDi/releases/latest --jq .tag_name` returns the previous tag;
after `upload-packages` is green it returns the new one, and `gh release view <tag> --json assets
--jq '.assets[].name'` lists both files. If `package-macos` is not acquired, `latest` stays on the
previous tag with the deb attached, and after "Re-run failed jobs" it moves. This is a `manual` check
because it needs a real merge and the real runners; the units prove the decisions.

## Docs and version

Branch `features/release-assets` from `origin/main`: minor bump read late (`0.91.3` to `0.92.0` today)
in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`; `FIRST_GUARDED_VERSION` is
the same number. `CHANGELOG.md` gets the entry in the format of 098. `docs/package-managers-setup.md`
is checked for a sentence that says the tap or apt wait for both files; none is added otherwise.
`npm run release -- check --base origin/main --branch features/release-assets` and `make check` are
green before the pull request.

## Risks

| Risk | Mitigation |
|---|---|
| `gh release create --latest=false` is ignored by the installed `gh` | The `ubuntu-latest` image carries a current `gh`; AC-12 reads the real result on the first merge |
| `refresh-notes` rewrites a body a person edited by hand | It touches only the header and the `## Download` section; the rest is returned as it was |
| A guarded release never gets its file and the daily check stays red | It is the point of Q-4; the repair is "Re-run all jobs" on its commit (safe by FR-7), see Questions for Tore |
| `releases()` pages past 200 | Only tags from `FIRST_GUARDED_VERSION` are viewed, a few per week; the list limit is far above that |
| Two versions race for the latest mark | The `release-assets` concurrency group serializes `upload-packages`, and `decide` reads the latest at mark time |
| `state` after `gh release create` reads a stale tag | `git ls-remote` asks the remote directly, no local clone state |
| A failed-jobs rerun keeps `run` from attempt 1 | Intended: it was `true`, and every later step is idempotent |
