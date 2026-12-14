# 108 Windows support: tasks

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the files it touches, the acceptance
criteria it satisfies, what it depends on and when it is done. Branch `features/108-windows-support`
(minor version, read late from `main` before bumping), with one pull request per group of dependent
tasks. The `Check` column of the table says whether the criterion is `auto`, `live` or `manual`;
AC-1 to AC-7 describe the installed artifacts and the published packages, so they stay `manual` at
release time, while AC-8 is `auto` and runs in the Windows job of the tests workflow.

Tasks T1 to T3 are Python on any platform and are tested on Linux and macOS with Windows fixtures
(paths with `\`, CRLF in `window.html`). T4 to T8 build and publish the artifacts. T9 is absorbed into
T10: its checklist stays the release procedure, and T10 adds the Windows lab job that runs the whole
live catalog and AC-8. T10 brings the lab to a Windows runner before the first Windows release; it is
split into T10a to T10e, and T10a is the gate that decides whether the rest is feasible.

| Task | Depends on | Checks |
|---|---|---|
| T1 | none | auto |
| T2 | T1 | auto |
| T3 | T2 | auto, manual |
| T4 | T2 | manual |
| T5 | T4 | manual |
| T6 | T4 | manual |
| T7 | T4 | auto, manual |
| T8 | T3, T4 | manual |
| T9 | T1 to T8 | live, in T10 |
| T10a | T1 to T8 | live |
| T10b | T10a | auto, live |
| T10c | T10a | auto, live |
| T10d | T10a, T10b | auto, live |
| T10e | T10a to T10d | auto, live |

- [x] **T1. Platform abstraction: nothing Unix-only at import.** Files: `installer/vivarcdi/platforms.py`,
  `permissions.py`, `hooks.py`, `takeover.py`, `running.py`, the macOS and Debian platforms, and
  `tests/installer/`. Move `import pwd` and `pwd.getpwnam` out of module level into
  `Platform.invoking_user_home()`; replace `os.geteuid` in `is_root` by `Platform.is_elevated()`; keep
  `pwd.getpwuid` inside the Unix `PermissionAdvisor` modules; change the defaults `uid_provider=os.getuid`
  of `LaunchAgentHook` (`hooks.py:100`) and of the takeover class (`takeover.py:47`) to `None`, resolved
  to `os.getuid` when the macOS or Linux platform builds the object; give `ProcessGuard` the process
  check from the platform instead of the fixed `pgrep -x` (`running.py:15`). Unix behavior and its
  existing tests stay unchanged. Satisfies FR-7, AC-8. Check `auto`. Done when
  `test_installer_imports_on_windows_without_unix_only_modules` passes on Linux and macOS: it parses
  every module the package imports at import time and fails when one references `pwd`, `grp`,
  `os.getuid` or `os.geteuid` outside a function body; and the existing installer tests pass unchanged.
- [x] **T2. `WindowsPlatform` and the Windows branch of `PlatformFactory`.** Files:
  `installer/vivarcdi/platforms.py`, `tests/installer/`. Add `WindowsPlatform` with the members of the
  design (`data_dir` `%LOCALAPPDATA%\VivArcDi`, `requires_root` `False`, `modifier` `ctrl`,
  `profile_roots`, `process_names` `vivaldi.exe`, `is_elevated` through `ctypes.windll.shell32`,
  `invoking_user_home` `Path.home()`, the `tasklist` process check, `NoHandoff`), and a
  `platform.system() == "Windows"` branch in `PlatformFactory.create` before the
  `UnsupportedPlatformError`, whose message names Windows. Satisfies FR-1, FR-7, AC-8. Check `auto`.
  Done when `test_factory_returns_windows_platform_on_windows`, `test_windows_platform_never_requires_root`
  and `test_windows_platform_builds_without_unix_modules` pass on Linux with the system name patched.
- [x] **T3. Vivaldi detection and update hook.** Files: `installer/vivarcdi/platforms.py` (or a
  `windows` module next to it), `permissions.py`, `hooks.py`, `tests/installer/`. Implement
  `find_installations` over `%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi\window.html`
  and the `Vivaldi Snapshot` channel; find `%PROGRAMFILES%\Vivaldi\...` only to stop with a message that
  names the path (no elevation); when neither holds a `window.html`, stop before changing any file with
  "Vivaldi was not found", the two places looked at and the Vivaldi download link. Implement the
  update hook, a per-user Run key value that reapplies the payload at logon after a Vivaldi update
  (the decision is written in the design). Satisfies FR-3, AC-4. Check `auto` for detection and
  messages with fake folders and CRLF fixtures; the hook is `manual` until T10.
  Done when `test_windows_finds_per_user_vivaldi`, `test_windows_stops_when_vivaldi_is_missing_and_changes_nothing`
  and `test_windows_system_wide_vivaldi_is_reported_without_elevation` pass.
- [x] **T4. PyInstaller build and Inno Setup script.** Files: `packaging/windows/VivArcDi.spec`,
  `packaging/windows/VivArcDi.iss`, `packaging/windows/build_setup.py`, `packaging/windows/requirements.txt`.
  Build the installer entry point with PyInstaller (as `packaging/macos/VivArcDi.spec` does) and wrap
  it with Inno Setup: `PrivilegesRequired=lowest`, install folder `{localappdata}\Programs\VivArcDi`,
  uninstaller under `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall`, runs `install` at the
  end of the setup and `uninstall` at the start of the uninstall; silent switches `/VERYSILENT
  /SUPPRESSMSGBOXES /NORESTART`; a non-zero exit code on failure; output
  `VivArcDi-<version>-setup.exe`. The version is read from `installer/vivarcdi/__init__.py`. Satisfies
  FR-2, FR-4, NFR-1, NFR-2, AC-3, AC-5. Check `manual` (T9 steps 3 and 8); the build script has an
  `auto` test that the `.iss` has `PrivilegesRequired=lowest`: `test_setup_script_requires_no_elevation`.
  Done when the EXE builds on a Windows machine or VM and the test passes.
- [x] **T5. winget manifest.** Files: `packaging/windows/winget/` (renderer, template),
  `tests/packaging/`. Render the manifest with `PackageIdentifier` `valsar6.VivArcDi`, `InstallerType:
  inno`, `Scope: user`, the release URL and `InstallerSha256` of the final EXE. The first submission is
  by hand: `wingetcreate new`, then a pull request to `microsoft/winget-pkgs` (Q-4); automated from
  the second release. Satisfies FR-5, AC-1. Check `manual` (T9 step 5); the renderer has
  `test_winget_manifest_carries_the_exe_checksum`. Done when the test passes and the first submission
  is open; `winget install VivArcDi` is claimed only after that pull request is merged.
- [x] **T6. Chocolatey package.** Files: `packaging/windows/chocolatey/vivarcdi.nuspec`,
  `tools/chocolateyinstall.ps1`, `tools/chocolateyuninstall.ps1`, `tests/packaging/`. Install with
  `Install-ChocolateyPackage`, the URL, `-Checksum` and `-ChecksumType sha256`, and the silent
  arguments; uninstall runs the Inno uninstaller silently. The first push is by hand with `choco pack`
  and `choco push` (Q-4); automated from the second release. Satisfies FR-5, AC-2. Check `manual` (T9
  step 6); `test_chocolatey_script_passes_the_checksum_and_silent_arguments` is `auto`. Done when the
  test passes and the first version is pushed; `choco install vivarcdi` is claimed only after
  moderation approves it.
- [x] **T7. Portable ZIP.** Files: `packaging/windows/build_zip.py`, `packaging/windows/README.txt`,
  `tests/packaging/`. Build `VivArcDi-<version>-win.zip` with the same `dist/` payload, the `installer/`
  package and a `README.txt` with the steps to apply and undo by hand. Satisfies FR-6, AC-6. Check
  `auto` for the file list and `manual` on T9 step 9. Done when
  `test_portable_zip_holds_the_same_payload_as_dist` passes.
- [x] **T8. Uninstall leaves nothing.** Files: `installer/vivarcdi/` (uninstall path for Windows),
  `packaging/windows/VivArcDi.iss`, `tests/installer/`. The uninstall deletes the `vivarcdi` folder in
  every `Application\<version>\resources\vivaldi\` and restores `window.html` from the backup in
  `%LOCALAPPDATA%\VivArcDi`; a failed patch restores `window.html` and reports the error. Satisfies
  NFR-1, AC-7. Check `auto` on fake folders (`test_uninstall_removes_the_payload_from_every_version_folder`,
  `test_uninstall_restores_window_html_from_the_backup`) and `manual` on T9 step 4. Done when both
  tests pass.
- [x] **T9. Manual checklist, absorbed into T10.** The 10 steps of the
  [design](design.md#the-windows-test-the-lab-job-and-the-release-checklist) stay the statement of what
  a Windows release must do. The Windows lab job of T10 runs the whole `live` catalog on Windows, which
  proves the payload those steps install; the checklist itself stays the release procedure, because the
  installer and the packages are release artifacts and steps 5 and 6 are manual package publication.
  The executable checklist and the Windows sections of the README and `docs/compatibility.md` were
  delivered in 0.105.0 (PR #590). Satisfies AC-1 to AC-7 (`manual`, at release time). Depends on T1 to
  T8. Done when T10e runs the catalog green.
- [x] **T10a. A Windows job, one scenario.** Files: `.github/workflows/live-lab-job.yml`,
  `.github/workflows/live-lab.yml`. Add a `windows-latest` job (free on a public repository) that
  installs Node from `.nvmrc` and a Vivaldi build pinned to one exact version with Chocolatey
  (`choco install vivaldi --version=<x.y.z>`), with no Xvfb; only the reusable `live-lab-job.yml`
  changes, and the plan, gate, summary and comment jobs stay on Ubuntu. The job runs a single
  scenario, `extension popup opens`, as a smoke test. This task is the gate of T10: if the smoke test
  passes, the rest is feasible; if it fails, the cause is in the Windows infrastructure (Node,
  Vivaldi, the GUI session), not in the scenarios. Depends on T1 to T8. Check `live`. Done when the
  smoke scenario is green on a pull request on `windows-latest`. The pinned build is Vivaldi
  8.3.4191.57, the stable the Debian lab runs, installed with `choco install vivaldi
  --version=8.3.4191.57`; the job is wired and its first run is the gate.
- [x] **T10b. `lab.py` on Windows.** Files: `scripts/live/lab.py`. Add the Windows layout
  (`%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi`), replace `cp -a` and `cp -cR`
  with `shutil.copytree`, and align `LabBuilder(kind(root=...))` with `WindowsPlatform(environ,
  home)`, which takes no `root`. Depends on T10a. Check `auto` for the layout and `live` on the job.
  Done when `lab.py` prepares the lab copy on `windows-latest` and the T10a smoke scenario still
  passes.
- [x] **T10c. Process control on Windows.** Files: `scripts/watch/LiveHarness.ts`,
  `scripts/lab/cli.ts`. Start `npm.cmd` (or `npm` through the shell) on Windows, and replace
  `process.kill(-pid, signal)` with the Windows equivalent (`taskkill /T /F`). Depends on T10a.
  Check `auto` for the command built per platform and `live` on the job. Done when the harness starts
  and stops Vivaldi on `windows-latest` and the T10a smoke scenario still passes.
- [x] **T10d. Profile, crash and launcher paths.** Files: `scripts/live/ProfileDirectory.ts`,
  `scripts/live/CrashReports.ts`, `scripts/live/LabVivaldi.ts`. Add the Windows profile roots
  (`%LOCALAPPDATA%\Vivaldi\User Data` and `Vivaldi Snapshot`), use `Crashpad` as the crash folder on
  Windows, and launch the lab helper with `python` instead of the hardcoded `python3`. Depends on
  T10a and T10b. Check `auto` for the path functions with Windows fixtures and `live` on the job.
  Done when a scenario runs on `windows-latest` on a throwaway profile and finds its crash folder.
  **Not needed: verified on `windows-latest`.** The lab runs on a temporary `%TEMP%` profile, does not
  use Crashpad, and `python3` is present on the runner, so the existing paths work unchanged (wiring
  run 49281485185).
- [x] **T10e. The full catalog on Windows.** Files: `.github/workflows/live-lab.yml`,
  `.github/workflows/live-lab-job.yml`, `tests/live/scenarios/`,
  `specs/108-windows-support/spec.md`, `docs/compatibility.md`. Run the whole `live` catalog on the
  Windows job; AC-8 runs as the import check in the Windows job of the tests workflow
  (`InstallerImportsOnWindowsTest`). The 10 steps
  of the [design](design.md#the-windows-test-the-lab-job-and-the-release-checklist) stay the release
  checklist: they need the release artifacts and the published packages, so AC-1 to AC-7 stay
  `manual`, and steps 5 and 6 are manual package publication. `docs/compatibility.md` drops "not in
  the lab". Absorbs T9. Depends on T10a to T10d. Check `auto`, `live`. Done when the job is green on a
  full dispatch run, before the first Windows release; then the spec becomes `Implemented`.
