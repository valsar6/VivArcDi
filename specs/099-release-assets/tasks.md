# 099 Releases always carry their packages: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-10 (in chat) |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/release-assets` from `origin/main` (minor version bump, T9). Each `auto:` test is
written and seen to fail before the code it proves, with the name verbatim. Every task ends green on its
own tests, `npx eslint scripts tests/release` and `npx tsc --noEmit`. One implementer per task, one
commit each, integrated with `git cherry-pick`. No test calls `gh`, `git` or the network.

## Order and parallel work

```text
T1 SemanticVersion and PackageNames (alone)
T1 -> T2 notes | T3 latest mark | T4 release state | T5 cask guard | T6 asset check
T2..T6 -> T7 gateway and commands (alone)
T7 -> T8 workflows and their tests (alone)
T8 -> T9 version and docs (lead) -> T10 manual checklist (lead, Tore)
```

- **In parallel (own worktree, same base commit):** T2 to T6. Their files are disjoint:
  `ReleaseNotes.ts` and its test (T2); `LatestMark.ts` (T3); `ReleaseState.ts` (T4); `CaskGuard.ts`
  (T5); `AssetCheck.ts` (T6), each with its own test file.
- **Alone:** T1 (T2 to T6 import it), T7 (it imports all units and edits `cli.ts`), T8 (it reads the
  command names of T7 and edits the workflows).
- **Lead:** T9 and T10.

## Tasks

- [x] **T1. Version order and package names (FR-5, FR-6, FR-8).** `SemanticVersion.isNewerThan` and
  `scripts/release/PackageNames.ts` (`of`, `missing`), as in
  [PackageNames and SemanticVersion](design.md#packagenames-and-semanticversion). Tests, own names:
  `SemanticVersion.isNewerThan orders by major, minor and patch` in
  `tests/release/SemanticVersion.test.ts`, `PackageNames lists the missing files in a fixed order` in
  `tests/release/PackageNames.test.ts`. Done when both pass and the existing release tests are green.
- [x] **T2. Notes header and Download section (AC-4; FR-3).** `ReleaseNotes.refresh` as in
  [ReleaseNotes.refresh](design.md#releasenotesrefresh-fr-3-ac-4); `compose` stays. Test
  `the download section lists only the attached packages` in `tests/release/ReleaseNotes.test.ts`, with
  the cases of the design (one file, the other file, both, none, a later attempt adds a line, an
  unchanged body is returned equal). Done when it passes and the three existing notes tests are
  unchanged and green.
- [x] **T3. Latest-mark decision (AC-5; FR-5).** `scripts/release/LatestMark.ts` with
  `decide`. Test `only a complete release newer than the latest one becomes latest` in
  `tests/release/LatestMark.test.ts`: complete and newer, complete and older, complete and equal, one
  file, no file, no latest at all. Done when it passes.
- [x] **T4. Should the jobs run (AC-6; FR-6).** `scripts/release/ReleaseState.ts` with `ReleaseState`
  and `shouldRun`, calling `LatestMark`. Test `a rerun finishes a release that misses packages` in
  `tests/release/ReleaseState.test.ts`, covering every row of the table in
  [ReleaseState.shouldRun](design.md#releasestateshouldrun-fr-6-ac-6). Done when it passes. Needs T3's
  `LatestMark`: if T3 is not yet in the base, stub the import and replace it when integrating.
- [x] **T5. Cask version guard (AC-7; FR-7).** `scripts/release/CaskGuard.ts` with `versionOf` and
  `allows`. Test `an older release never replaces a newer cask` in `tests/release/CaskGuard.test.ts`:
  older refused, newer, equal and missing cask allowed, a cask text with no version allowed. Done when
  it passes.
- [ ] **T6. Asset check (AC-8, AC-9, AC-10; FR-8).** `scripts/release/AssetCheck.ts` with
  `ReleaseSummary`, `Verdict`, `FIRST_GUARDED_VERSION` (a placeholder equal to the current project
  version until T9) and `judge`. Tests in `tests/release/AssetCheck.test.ts`:
  `the asset check names the release and its missing packages`,
  `releases with both packages pass the asset check`,
  `old and still building releases are not reported` (older than the first guarded version, a draft,
  59 and 61 minutes, a tag named with a fresh release), and the supporting
  `the first guarded version is not above the project version`. Done when they pass.
- [ ] **T7. Gateway and commands (FR-3, FR-5 to FR-9, NFR-4).** `ReleaseGateway.ts` (interface and
  `GhReleaseGateway`), `ReleaseCommands.ts` and the five commands of
  [the commands table](design.md#releasegateway-and-the-commands) in `cli.ts`, with the usage line.
  Tests with a fake gateway in `tests/release/ReleaseCommands.test.ts`:
  `ReleaseCommands edits the notes only when they change`,
  `ReleaseCommands marks the latest only on a mark decision`, and one per command for its output lines
  and exit code (`assets` exits 1 on a problem, `cask-guard` exits 0 on `refuse`). Done when they pass
  and `npm run -s release -- state` without arguments prints the usage and exits 2.
- [ ] **T8. Workflows (AC-1, AC-2, AC-3, AC-11; FR-1, FR-2, FR-4, FR-6, FR-9).** Edit
  `.github/workflows/tests.yml` job by job as in [The workflow](design.md#the-workflow-githubworkflowstestsyml-fr-1-to-fr-6-fr-9):
  `release` (`--latest=false`, `state`, output `run`), `upload-packages` (`always()` condition,
  conditional downloads, upload what exists, `refresh-notes`, `mark-latest`, `state` outputs,
  `concurrency`), `publish-tap` (condition on `dmg`, guard, `npm ci`), `publish-apt` (condition on
  `deb`), the new `asset-check` job. New `.github/workflows/release-assets.yml`. Add
  `tests/release/support/WorkflowFile.ts` and `tests/release/ReleaseWorkflow.test.ts` with
  `a new release is not created as latest`, `one failed package build does not block the other`,
  `each channel is published when its own package is attached` and
  `the asset check runs after a release and every day`; the AC-6 assertion that `release` calls `state`
  goes in `ReleaseState.test.ts`. Done when the tests pass, `git grep -n "outputs.created"
  .github` finds nothing, and the YAML is read once by eye for indentation (no parser in the repo).
- [ ] **T9. Version and docs (lead).** Read the version on `main` late and bump the minor in
  `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py`; set
  `FIRST_GUARDED_VERSION` to it. `CHANGELOG.md` entry in the format of 098. Check
  `docs/package-managers-setup.md` for a sentence that says tap or apt wait for both files and correct
  it. Tick this file, keep the spec at `Draft` until Tore approves, then set spec and design to
  `Implemented` with the README row when the last task is merged. Done when
  `npm run release -- check --base origin/main --branch features/release-assets` and `make check` are
  green.
- [ ] **T10. Manual checklist in Italian (lead), last.** After the merge on `main`, for AC-12:
  - [ ] GitHub (AC-12): al primo merge con questa spec, mentre `package-macos` e' ancora in corso,
    `gh api repos/valsar6/VivArcDi/releases/latest --jq .tag_name` restituisce il tag precedente.
  - [ ] GitHub (AC-12): quando `upload-packages` e' verde, lo stesso comando restituisce il tag nuovo e
    `gh release view <tag> --json assets --jq '.assets[].name'` elenca il `.dmg` e il `.deb`; le note
    hanno l'intestazione Beta e la sezione Download con due righe.
  - [ ] GitHub (AC-12): se `package-macos` non viene acquisito, il tag `latest` resta quello
    precedente con il `.deb` allegato, `publish-apt` e' verde, il job `asset-check` e' rosso e nomina
    il `.dmg`; dopo "Re-run failed jobs" il `.dmg` compare, la sezione Download ha la seconda riga,
    `publish-tap` pubblica e `latest` si sposta.
  - [ ] GitHub: il workflow `release-assets` si lancia a mano (`workflow_dispatch`) ed e' verde quando
    ogni release dalla prima protetta ha entrambi i pacchetti.

  When Tore reports it green, set the spec and the design to `Implemented`.
