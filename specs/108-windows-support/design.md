# 108 Windows support: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-13 |
| Spec | [spec.md](spec.md) (Approved; Q-1 to Q-5 decided, see spec.md) |
| Builds on | [016 design](../016-plug-and-play-installer/design.md), [017 design](../017-package-managers/design.md) |

It says **how**; the spec says **what**. Q-1 to Q-5 of the spec are decided, and the work is split in [tasks.md](tasks.md).

## Approach

```text
GitHub release
  ├─ VivArcDi-<version>-setup.exe   Inno Setup, per user       <- winget, chocolatey, direct download
  └─ VivArcDi-<version>-win.zip     portable payload + apply script
```

The payload in `dist/` is the same on every platform. Windows adds a `Platform` implementation to the
installer, an Inno Setup script that wraps it, and two package manifests.

## Installer builder: Inno Setup

- Inno Setup builds `VivArcDi-<version>-setup.exe` from a script in `packaging/windows/`, next to
  `packaging/macos/` and `packaging/debian/`.
- `PrivilegesRequired=lowest` installs per user without elevation (FR-2, AC-3); the install folder is
  `{localappdata}\Programs\VivArcDi`, and the uninstaller registers under
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall`.
- Silent switches are the ones Inno provides: `/VERYSILENT`, `/SUPPRESSMSGBOXES`, `/NORESTART` (FR-4,
  AC-5). A failure returns a non-zero exit code.
- The setup runs the installer's `install` command at the end of the install and `uninstall` at the
  start of the uninstall, so Vivaldi's `window.html` is patched and restored by the same Python code as
  on the other platforms (NFR-1, AC-7).
- Decided in Q-2: the setup EXE wraps a PyInstaller build of the Python package (the macOS app
  already does this with `packaging/macos/VivArcDi.spec`), which keeps one code base for the patch logic.
- The engine entry point is `packaging/windows/app_main.py`: it runs the installer CLI and, through
  `--setup-exit-code`, writes the exit code that `GetCustomSetupExitCode` returns from the setup. The
  command line mode runs the frozen engine itself for `reapply`, so the Run key command needs no staged
  Python files.

## Installer code: a `WindowsPlatform` behind the platform abstraction

FR-7 and AC-8 ask that the installer import and run on Windows. Today it does not: the import fails on
`pwd`, and two default arguments read `os.getuid` when the module loads. The platform abstraction
already exists (`Platform` in `installer/vivarcdi/platforms.py`, one subclass per operating system, and
`PlatformFactory`); the port moves what is Unix-only behind it instead of spreading `if windows` checks.

Unix-only code found in `installer/vivarcdi/` on `origin/main`:

| Where | What | Fails on Windows | Moves to |
|---|---|---|---|
| `platforms.py:5`, `:254` | `import pwd`; `pwd.getpwnam(sudo_user)` in `invoking_user_home` | At import | `Platform.invoking_user_home()`; `SUDO_USER` is a Unix idea, Windows returns `Path.home()` |
| `platforms.py:262` | `os.geteuid()` in `is_root` | At call | `Platform.is_elevated()`; Windows asks `ctypes.windll.shell32.IsUserAnAdmin()` inside `WindowsPlatform` only |
| `permissions.py:5`, `:14` | `import pwd`; `pwd.getpwuid(uid)` in `owner_of` | At import | The `PermissionAdvisor` of each platform; the Unix advisors keep `pwd`, imported inside the Unix module that uses it |
| `hooks.py:100` | `uid_provider=os.getuid` as a default argument of `LaunchAgentHook` | At import (attribute missing) | The default becomes `None` and the macOS platform passes `os.getuid` |
| `takeover.py:47` | `uid_provider=os.getuid` as a default argument | At import | Same |
| `running.py:15` | `pgrep -x` | At call | `ProcessGuard` receives the check from the platform: `tasklist` on Windows |
| `quitter.py:37`, `handoff.py:71`, `notifier.py` | `osascript`, `open -a` | At call, macOS only | Already macOS-only; no Windows change, the Windows platform returns `NoHandoff` |
| `update_advice.py:9`, `platforms.py:221` | `/opt/homebrew`, `/usr/local`, `/etc/os-release` as default `Path` values | No (a `Path` is built, never read) | Unchanged; only the Unix platforms read them |

`grp` and `fcntl` are not imported anywhere; AC-8 forbids them so that nobody adds them at module level
later.

`WindowsPlatform` fills the `Platform` members:

| Member | Windows |
|---|---|
| `find_installations` | Vivaldi path detection below |
| `data_dir` | `%LOCALAPPDATA%\VivArcDi` |
| `requires_root` | `False` |
| `update_hook` | A per-user Run key value `VivArcDi` under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` that runs `reapply` at every logon (decided on 2026-12-13); Task Scheduler is deferred to a separate task if a periodic check is ever needed |
| `permission_advisor` | Explains that a Vivaldi in `%PROGRAMFILES%` is not writable without elevation |
| `modifier` | `ctrl` |
| `profile_roots` | `%LOCALAPPDATA%\Vivaldi\User Data` |
| `process_names` | `vivaldi.exe` |

Minimum change to `platforms.py`: remove `import pwd` and `os.geteuid` from module level, add
`WindowsPlatform`, and add a branch to `PlatformFactory.create` for `platform.system() == "Windows"`
before the `UnsupportedPlatformError`, whose message now names Windows. `invoking_user_home` and
`is_root` become members of `Platform` (Unix implementation unchanged, Windows implementation as above)
so no caller imports a Unix module. The Unix classes keep their behavior; their existing tests stay as
they are.

Two of these are easy to miss because they fail at import, not at call. The defaults `uid_provider=os.getuid` of `LaunchAgentHook` (`hooks.py:100`) and of the takeover class (`takeover.py:47`) are
evaluated when the module loads, and `os.getuid` does not exist on Windows. They move inside the
function: the parameter defaults to `None` and is resolved to `os.getuid` when the object is built, on
the macOS and Linux platforms only. `running.py` uses `pgrep -x`; on Windows the check is `tasklist`
(or `Get-Process`), passed to `ProcessGuard` by `WindowsPlatform` behind `Platform`.

AC-8 is an automated test, pending the Windows runner of Q-3(a) (T10); the manual checklist has no
step for it, because a clean Windows VM has no Python and the ZIP no longer carries the installer
sources. It has two parts: a run of `python -c 'import installer.vivarcdi'` on a
`windows-latest` runner of the test workflow (a CI change for the implementation, not for this
pull request), and a test on every platform that parses the modules the package imports at import time
and fails when one references `pwd`, `grp`, `os.getuid` or `os.geteuid` outside a function body.

## Vivaldi path detection

For the first release the installer looks only for a per-user Vivaldi (FR-3, AC-4):

1. `%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, the default of the
   Vivaldi installer for the current user.
2. `%PROGRAMFILES%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, read only so
   that the installer can say what it found.

System-wide Vivaldi installations under %PROGRAMFILES% are not written to: VivArcDi is per-user and
never elevates. The "not found" message names the system-wide path when present and says administrator
rights would be needed; VivArcDi does not elevate.

A system-wide Vivaldi in `%PROGRAMFILES%` is writable only with administrator rights. Because the spec
forbids elevation and puts system-wide installs out of scope, the installer finds it and stops with a
message that names the path, instead of failing later on a write error. When neither path holds a
`window.html`, it stops with: Vivaldi was not found, the two places it looked, and a link to the
Vivaldi download.

The payload folder is `PAYLOAD_DIR_NAME` (`vivarcdi`) next to `window.html`, as on the other platforms:
`%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi\vivarcdi\`. Uninstalling deletes that
folder in every Vivaldi version folder and restores `window.html` from the backup in
`%LOCALAPPDATA%\VivArcDi` (AC-7). A Vivaldi update creates a new `<version>` folder without the payload,
which is why the update hook exists.

Snapshot builds live in a `Vivaldi Snapshot` folder; the detection lists both channels, as the macOS and
Linux platforms do.

## winget

- The manifest has `InstallerType: inno`, `Scope: user`, the URL of the EXE on GitHub Releases and its
  `InstallerSha256`, the SHA-256 of that exact file (FR-5, AC-1). winget refuses an installer whose
  hash differs, so the manifest is written after the release asset is final. winget derives the silent
  switches from the installer type.
- `PackageIdentifier` is `valsar6.VivArcDi`; the command in the spec, `winget install VivArcDi`, works
  through the package name.
- The three manifest files are rendered by `packaging/windows/winget/render_manifest.py` from the
  version, the release URL and the SHA-256 of the EXE; the first submission stays manual (Q-4).
- Publication: `wingetcreate new` (first release) or `wingetcreate update --urls <url> --version <v>
  --submit` opens a pull request to `microsoft/winget-pkgs`. That repository validates the manifest
  automatically (download, hash, install in a sandbox, SmartScreen check) and then a moderator
  reviews it; expect one to three days.
- From the second release (Q-4), the release workflow runs `wingetcreate update --submit` with a token
  of a dedicated account.
- **`winget install VivArcDi` works only after that pull request is merged.** Until then the release
  has the EXE and the ZIP but not the package-manager install. The README says so for each release.

## Chocolatey

- `packaging/windows/chocolatey/vivarcdi.nuspec` and `tools/chocolateyinstall.ps1` (FR-5, AC-2).
  The script calls `Install-ChocolateyPackage` with the URL, `-Checksum` and `-ChecksumType sha256`,
  and the silent arguments `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`; `chocolateyuninstall.ps1` runs
  the Inno uninstaller silently.
- `choco pack` builds the `.nupkg`; `choco push --source https://push.chocolatey.org/` sends it to the
  community repository. Every version goes through automated checks (virus scan, install and
  uninstall test) and then a human moderator; the first version can take days and a rejection asks for a
  fix and a new push.
- From the second release (Q-4), the release workflow packs and pushes with an API key held in a
  repository secret.
- **`choco install vivarcdi` works only after moderation approves the version.** Until then it is
  listed as pending and does not install by default.

## Portable ZIP

`VivArcDi-<version>-win.zip` holds the same `dist/` payload as the setup (FR-6, AC-6), the frozen
engine, the `install.cmd` and `uninstall.cmd` wrappers around it, and a `README.txt` with the steps to
apply and to undo by hand. The installer sources are not copied: the engine carries them frozen, and a
second copy in the archive could drift from the one that runs. A test compares
the file list of the payload in the ZIP against `dist/`, as the macOS and Debian builds do for theirs.
The ZIP also carries `install.cmd` and `uninstall.cmd`, which call the engine's `install` and
`uninstall`; their templates and `README.txt` live in `packaging/windows/zip/`.

## Uninstall and the install folder

The engine never removes the folder it runs from. Inno Setup deletes `{app}`, its own folder, after
`[UninstallRun]`, so the setup needs nothing more. The portable ZIP has no uninstaller, so
`uninstall.cmd` copies itself to `%TEMP%` and removes its own folder once the engine exits 0.

## Code signing

Decided in Q-1: the first Windows release is unsigned and the macOS build is not notarized, so there is
no recurring cost. SmartScreen warns on the Windows EXE and Gatekeeper warns on the macOS app. The
row of `docs/compatibility.md` that says so is written by the pull request of the release that changes
that file, not by this one. Signing is a future decision and is not on the roadmap.

If signing is ever wanted, the options are:

| Option | Cost | Effect |
|---|---|---|
| Azure Trusted Signing (now Artifact Signing) | A paid Azure subscription; the price is on [Microsoft's pricing page](https://azure.microsoft.com/pricing/details/artifact-signing/) | Signs from CI with no hardware token. The [quickstart](https://learn.microsoft.com/azure/artifact-signing/quickstart) says "Individual developers must be located in the United States or Canada"; organizations must be in the United States, Canada, the European Union, the United Kingdom, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway or Israel. Free and trial subscriptions are not supported. |
| OV certificate | About 200 to 400 USD per year (to verify with the vendor) | Since 2023 the key must be on a hardware token or a cloud HSM. SmartScreen reputation builds slowly. |
| EV certificate | About 300 to 600 USD per year (to verify with the vendor) | Immediate SmartScreen trust, at the price of a hardware token and an organization identity check. |
| Apple Developer notarization (macOS) | 99 USD per year | Removes the Gatekeeper warning; spec 086 already removes the quarantine attribute for Homebrew. |

## The Windows test: the lab job and the release checklist

Q-3 option (b), task T10. Two halves, kept separate because the lab cannot publish packages.

The Windows lab job (`windows-latest`, free on a public repository) is dispatched with
`runner=windows-latest` and `only` empty: it runs the whole `live` catalog against a lab copy of the
Vivaldi 8.3.4191.57 that Chocolatey installs. That is the payload half: the behavior every step below
installs, on a Windows Vivaldi. The `auto` check AC-8 (`tests/installer/test_windows_imports.py`,
class `InstallerImportsOnWindowsTest`) runs in the Windows job of the tests workflow, so every pull
request checks the import on Windows too.

The ten steps are the release half: they need the release artifacts (the EXE, the ZIP, the rendered
winget manifest, the Chocolatey package) and, for steps 2 and 3, packages that are already published.
Steps 5 and 6 are manual package publication by nature. So the steps stay the checklist of each Windows
release, run on a clean Windows virtual machine. Commands run in PowerShell as a standard user, in the
folder that holds the release files (`VivArcDi-<version>-setup.exe`, `VivArcDi-<version>-win.zip`, the
rendered winget manifests and the Chocolatey package). Each step is a pass or a fail and is copied into
the pull request of the release. A fail stops the release: fix, rebuild and restart from step 1 with a
new snapshot.

The snapshot is taken after step 1 installs Vivaldi and records the hash of its `window.html`: every
"The snapshot" below starts from a clean Windows with Vivaldi installed and no VivArcDi. AC-8 has no
step here: the VM has no Python, and the ZIP no longer carries the installer sources; AC-8 is the
`auto` check of the tests workflow on Windows.

| # | Do | Expected | If it fails |
|---|---|---|---|
| 1 | Windows 10/11 x64, no Vivaldi, no Python, no Node. Install Vivaldi stable for the current user, open it once, close it. `Test-Path "$env:LOCALAPPDATA\Vivaldi\Application"`; `(Get-FileHash "$env:LOCALAPPDATA\Vivaldi\Application\<version>\resources\vivaldi\window.html" -Algorithm SHA256).Hash`; record the hash and take the VM snapshot | `True`; a 64-character hash | Reinstall Vivaldi for the current user, not for all users |
| 2 | `winget install valsar6.VivArcDi` (after the manifest is merged in `microsoft/winget-pkgs`); `$LASTEXITCODE`; `Test-Path "$env:LOCALAPPDATA\Programs\VivArcDi\vivarcdi-setup-engine.exe"`; `(Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run").VivArcDi` | `0`; `True`; the value ends with `vivarcdi-setup-engine.exe reapply --quiet --background` (AC-1); no elevation prompt (AC-3) | `winget --version`; `winget source list`; read the logs in `%LOCALAPPDATA%\Packages\Microsoft.DesktopAppInstaller_8wekyb3d8bbwe\LocalState\DiagOutputDir\` |
| 3 | Revert to the snapshot. Install Chocolatey itself (the command on `chocolatey.org/install`). `choco install vivarcdi -y`; `$LASTEXITCODE`, then the two checks of step 2 | `0`; as step 2 (AC-2) | `choco install vivarcdi -y --verbose`; check the moderation status on `community.chocolatey.org` |
| 4 | After step 2: `winget uninstall valsar6.VivArcDi`. After step 3: `choco uninstall vivarcdi -y`. Then: `Get-ChildItem "$env:LOCALAPPDATA\Vivaldi\Application\*\resources\vivaldi\vivarcdi"`; `(Get-FileHash "$env:LOCALAPPDATA\Vivaldi\Application\<version>\resources\vivaldi\window.html" -Algorithm SHA256).Hash`; `(Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run").VivArcDi`; `Test-Path "$env:LOCALAPPDATA\Programs\VivArcDi"` | Nothing; the step 1 hash, byte for byte, line endings included (AC-7); no value; `False`, Inno Setup removes `{app}` after `[UninstallRun]`. For the ZIP (step 9): `.\uninstall.cmd`, exit `0`, then `Test-Path <extracted folder>` is `False`, including after the copied script has run from `%TEMP%` | Inspect `...\resources\vivaldi\vivarcdi`, the Run key, `Get-ChildItem "$env:LOCALAPPDATA\Programs\VivArcDi" -Recurse`; keep the VM and file a defect |
| 5 | On the release machine, with Python: `python packaging/windows/winget/render_manifest.py --exe VivArcDi-<version>-setup.exe --version <version> --out manifests`; copy `manifests` to the VM. On the VM: `winget install Microsoft.WingetCreate`; `wingetcreate validate .\manifests` | The three manifests validate; `InstallerSha256` in upper case is accepted; `ManifestVersion 1.6.0` passes, or the renderer and the manifests drop to `1.4.0` and validate | `wingetcreate validate --help`; compare against the schema in `microsoft/winget-pkgs`; a hash mismatch means the manifest was rendered before the asset was final |
| 6 | `choco pack`; `choco push vivarcdi.<version>.nupkg --source https://push.chocolatey.org/`; wait for moderation; then `choco install vivarcdi -y` on the VM | The push is accepted, moderation approves, and the install runs as step 3 (AC-2) | Read `VERIFICATION.txt` and the moderator comments on `community.chocolatey.org`; fix and push a new version |
| 7 | Revert to the snapshot. `Rename-Item "$env:LOCALAPPDATA\Vivaldi" Vivaldi-off`; `.\VivArcDi-<version>-setup.exe`; `$LASTEXITCODE`; `Get-ChildItem -Recurse "$env:LOCALAPPDATA\Programs"`; then `Rename-Item "$env:LOCALAPPDATA\Vivaldi-off" Vivaldi` | Stops with "Vivaldi was not found", the two places it looked and the download link; non-zero exit; nothing new under `%LOCALAPPDATA%\Programs` or `%PROGRAMFILES%` (AC-4) | The message is `missing_installation_message()` in `installer/vivarcdi/commands.py`; a silent exit or a partial change is a defect of FR-3 and NFR-1 |
| 8 | Revert to the snapshot. Download the EXE in the browser: Properties have no Digital Signatures tab, and the first run shows "Windows protected your PC" with "More info, Run anyway" working (Q-1). Then `.\VivArcDi-<version>-setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART; $LASTEXITCODE` | No signature; SmartScreen as above; no window; `0` (AC-5) | Read `%TEMP%\Setup Log*.txt` and `GetCustomSetupExitCode` in `VivArcDi.iss`; run without `/VERYSILENT` to read the message; if SmartScreen offers no "Run anyway", record it in the release notes and `compatibility.md` |
| 9 | Revert to the snapshot. `Expand-Archive .\VivArcDi-<version>-win.zip zip`; `.\zip\VivArcDi\install.cmd`; `$LASTEXITCODE`; `Compare-Object (Get-ChildItem -Recurse zip\VivArcDi\payload -Name) (Get-ChildItem -Recurse "$env:LOCALAPPDATA\Vivaldi\Application\*\resources\vivaldi\vivarcdi" -Name)`; check the Run key as step 2 | `0`; no output; the value as step 2; no elevation (AC-6) | Read the `install.cmd` output and `engine\vivarcdi-setup-engine.exe install` exit code; the differences name the missing file, rebuild the ZIP from the same `dist/` |
| 10 | On two VMs, one installed with the setup EXE (step 8) and one with the ZIP (step 9): `Get-ChildItem -Recurse "$env:LOCALAPPDATA\Vivaldi\Application\<version>\resources\vivaldi\vivarcdi" -File \| ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName).Hash)" } \| Sort-Object` | The two outputs are identical (AC-6) | `packaging/windows/build_zip.py` must freeze the same `packaging/windows/VivArcDi.spec` as T4; rebuild both from the same `dist/` |

## Risks

- **The packaging steps are outside the lab (Q-3).** The Windows lab job proves the payload on a
  Windows Vivaldi and runs AC-8; the installer and package steps above need the release artifacts and
  the published packages, so they stay `manual` at release time and steps 5 and 6 are manual package
  publication. `docs/compatibility.md` drops "tested by hand, not in the lab" when the Windows lab job
  lands (T10e), and the checklist stays the release procedure.
- **The first Windows release has no package-manager install until moderation ends** (winget one to
  three days, chocolatey days). The release notes link the direct EXE and ZIP meanwhile.
- **SmartScreen and antivirus false positives** on a PyInstaller-built EXE, with or without signing.
  The release is unsigned by decision (Q-1), so SmartScreen warns on every download. Mitigation: submit
  the EXE to the vendors that flag it and keep the portable ZIP as a fallback.
- **Vivaldi updates on Windows replace the versioned `Application\<version>` folder**, so the hook must
  run after each update; the update hook of the Windows platform is the part with the least
  precedent in the code base and has no live check yet: its `auto` tests and the install steps of the
  release checklist cover it. The hook is a Run key
  value under HKCU (decided on 2026-12-13): it runs at logon only, so a Vivaldi update applied during a
  session is covered at the next logon; the implementation is minimal and removal is one value. The
  tradeoffs are that antivirus may flag a Run key entry and that it shows in Task Manager > Startup.
  Task Scheduler is deferred to a separate task if a periodic check is ever needed.
- **Moderation delay of the chocolatey community repository** can leave `choco install vivarcdi` behind
  the GitHub release by days.
- **Path and line-ending differences** in the installer's file handling (`\` separators, CRLF in
  `window.html`) are new ground for the patcher; the implementation design adds tests with Windows
  paths and CRLF fixtures that run on Linux.

## Docs and version

The implementation updates the README (install section), `docs/compatibility.md` (Windows row, the
note that the installer is unsigned and the macOS build is not notarized; T10e removes "tested by hand,
not in the lab") and the spec index. The version is bumped by the implementation
pull requests on `features/` branches, not by this docs pull request.
