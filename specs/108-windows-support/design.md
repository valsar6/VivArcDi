# 108 Windows support: design

| | |
|---|---|
| Status | Draft |
| Approved | – |
| Spec | [spec.md](spec.md) (Draft; Q-1 to Q-5 open) |
| Builds on | [016 design](../016-plug-and-play-installer/design.md), [017 design](../017-package-managers/design.md) |

It says **how**; the spec says **what**. This is a proposal for discussion: nothing here is decided
while the open questions of the spec are open, and no `tasks.md` exists until the spec is approved.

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
- What the setup EXE contains depends on Q-2: a PyInstaller build of the Python package (the macOS app
  already does this with `packaging/macos/VivArcDi.spec`), or a smaller native installer that
  re-implements the patch. The first keeps one code base for the patch logic.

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
| `update_hook` | A per-user scheduled task or a Run key entry that reapplies the payload after a Vivaldi update; the choice is made in the implementation design |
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

AC-8 is an automated test with two parts: a run of `python -c 'import installer.vivarcdi'` on a
`windows-latest` runner of the test workflow (a CI change for the implementation, not for this
pull request), and a test on every platform that parses the modules the package imports at import time
and fails when one references `pwd`, `grp`, `os.getuid` or `os.geteuid` outside a function body.

## Vivaldi path detection

For the first release the installer looks only for a per-user Vivaldi (FR-3, AC-4):

1. `%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, the default of the
   Vivaldi installer for the current user.
2. `%PROGRAMFILES%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, looked for so that
   the installer can say what it found.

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
- Publication: `wingetcreate new` (first release) or `wingetcreate update --urls <url> --version <v>
  --submit` opens a pull request to `microsoft/winget-pkgs`. That repository validates the manifest
  automatically (download, hash, install in a sandbox, SmartScreen check) and then a moderator
  reviews it; expect one to three days.
- With Q-4 answered "automate", the release workflow runs `wingetcreate update --submit` with a token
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
- With Q-4 answered "automate", the release workflow packs and pushes with an API key held in a
  repository secret.
- **`choco install vivarcdi` works only after moderation approves the version.** Until then it is
  listed as pending and does not install by default.

## Portable ZIP

`VivArcDi-<version>-win.zip` holds the same `dist/` payload as the setup (FR-6, AC-6), the
`installer/` package, and a `README.txt` with the steps to apply and to undo by hand. A test compares
the file list of the payload in the ZIP against `dist/`, as the macOS and Debian builds do for theirs.

## Code signing

Windows SmartScreen warns on unsigned EXEs, and the warning lasts until the file builds reputation.
Options:

| Option | Cost | Effect |
|---|---|---|
| Azure Trusted Signing (now Artifact Signing) | A paid Azure subscription; the price is on [Microsoft's pricing page](https://azure.microsoft.com/pricing/details/artifact-signing/) and is not checked here | Signs from CI with no hardware token. **Eligibility:** the [quickstart](https://learn.microsoft.com/azure/artifact-signing/quickstart) says "Individual developers must be located in the United States or Canada", and organizations must be in the United States, Canada, the European Union, the United Kingdom, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway or Israel. Free and trial subscriptions are not supported. Community reports of 2026 describe individual onboarding as restricted during the preview; check before relying on it. |
| OV certificate | About 200 to 400 USD per year (to verify with the vendor) | Since 2023 the key must be on a hardware token or a cloud HSM, which makes CI signing a paid or awkward step. SmartScreen reputation builds slowly. |
| EV certificate | About 300 to 600 USD per year (to verify with the vendor) | Immediate SmartScreen trust at the price of a hardware token and an organization identity check. |
| Unsigned first release | 0 | SmartScreen warns; the note in `docs/compatibility.md` explains "More info, Run anyway". winget and chocolatey still work. |

Recommendation for Q-1: an unsigned first release with the note in `docs/compatibility.md`, and an OV
certificate from the second release. Trusted Signing becomes the better choice only if the maintainer
is an individual located in the United States or Canada, or an organization in the listed countries;
that is a fact only Tore can confirm, and the spec does not assume it.

## Manual test on a clean VM

Q-3 option (b) tests the first release by hand, on a clean Windows virtual machine, with this checklist.
Each line is a pass or a fail and is copied into the pull request of the release.

1. Take a snapshot of the clean VM; install Vivaldi stable for the current user; open it once and
   close it.
2. Signature: right-click the EXE, Properties, Digital Signatures: the signature is there and valid, or
   (unsigned release) SmartScreen shows the warning that `docs/compatibility.md` describes.
3. Run the EXE as a standard user: no elevation prompt (AC-3). Open Vivaldi: VivArcDi works.
4. Uninstall from Apps and features: Vivaldi opens without VivArcDi and the `vivarcdi` folder is gone
   from `resources\vivaldi` (AC-7).
5. Revert to the snapshot. Run `winget install VivArcDi` (from a local manifest before the package is
   merged), check Vivaldi, then `winget uninstall VivArcDi` (AC-1).
6. Revert to the snapshot. Run `choco install vivarcdi` (from the local `.nupkg` before moderation),
   check Vivaldi, then `choco uninstall vivarcdi` (AC-2).
7. Revert to the snapshot, rename the Vivaldi folder, run the EXE: it stops with the "Vivaldi was not
   found" message and changes no file (AC-4).
8. Revert to the snapshot. Run the EXE with `/VERYSILENT`: no window, exit code 0 (AC-5).
9. Unzip the portable ZIP and compare its payload with the installed one (AC-6).

## Risks

- **No Windows job in the lab (Q-3).** With option (b) the first EXE is tested only by the manual VM
  checklist, and "Windows supported" is not tested by CI: AC-1 to AC-7 are `manual` and the payload
  has never been run on a Windows Vivaldi in the lab. Mitigation: mark Windows "tested by hand, not in
  the lab" in `docs/compatibility.md` until a Windows job exists, and repeat the checklist before each
  release until then. With option (a) the release waits for the job.
- **The first Windows release has no package-manager install until moderation ends** (winget one to
  three days, chocolatey days). The release notes link the direct EXE and ZIP meanwhile.
- **SmartScreen and antivirus false positives** on a PyInstaller-built EXE, with or without signing.
  Mitigation: sign, submit the EXE to the vendors that flag it, keep the portable ZIP as a fallback.
- **Vivaldi updates on Windows replace the versioned `Application\<version>` folder**, so the hook must
  run after each update; the update hook of the Windows platform is the part with the least
  precedent in the code base and needs its own live check once Windows has a lab.
- **Moderation delay of the chocolatey community repository** can leave `choco install vivarcdi` behind
  the GitHub release by days.
- **Path and line-ending differences** in the installer's file handling (`\` separators, CRLF in
  `window.html`) are new ground for the patcher; the implementation design adds tests with Windows
  paths and CRLF fixtures that run on Linux.

## Docs and version

The implementation updates the README (install section), `docs/compatibility.md` (Windows row, the
signing note, "untested in the lab") and the spec index. The version is bumped by the implementation
pull requests on `features/` branches, not by this docs pull request.
