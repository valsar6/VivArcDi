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

## Installer code: a `WindowsPlatform`

`installer/vivarcdi/platforms.py` imports `pwd`, which does not exist on Windows, and has one
`Platform` subclass per operating system. The Windows port adds `WindowsPlatform`:

| Member | Windows |
|---|---|
| `find_installations` | Vivaldi path detection below |
| `data_dir` | `%LOCALAPPDATA%\VivArcDi` |
| `requires_root` | `False` |
| `update_hook` | A per-user scheduled task or a Run key entry that reapplies the payload after a Vivaldi update; the choice is made in the implementation design |
| `permission_advisor` | Explains that Vivaldi is installed system-wide and the path is not writable; see below |
| `modifier` | `ctrl` |
| `profile_roots` | `%LOCALAPPDATA%\Vivaldi\User Data` |
| `process_names` | `vivaldi.exe` |

The `pwd` import moves behind the POSIX platforms so the module imports on Windows. This is the one
change to existing installer code and is a task of the implementation design.

## Vivaldi path detection

For the first release the installer looks only for a per-user Vivaldi (FR-3, AC-4):

1. `%LOCALAPPDATA%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, the default of the
   Vivaldi installer for the current user.
2. `%PROGRAMFILES%\Vivaldi\Application\<version>\resources\vivaldi\window.html`, found so that the
   installer can say what it found.

A system-wide Vivaldi in `%PROGRAMFILES%` is writable only with administrator rights. Because the
spec forbids elevation and puts system-wide installs out of scope, the installer finds it and stops
with a message that names the path, instead of failing later on a write error. When neither path
holds a `window.html`, it stops with: Vivaldi was not found, the two places it looked, and a link to
the Vivaldi download.

The snapshot and the stable channel live under different folder names (`Vivaldi` and
`Vivaldi Snapshot`); the detection lists both, as the macOS and Linux platforms do for their channels.

## winget

- The manifest has `InstallerType: inno`, `Scope: user`, the URL of the EXE on GitHub Releases and its
  SHA-256 (FR-5, AC-1). winget derives the silent switches from the installer type.
- `PackageIdentifier` is `valsar6.VivArcDi`; the command in the spec, `winget install VivArcDi`, works
  through the moniker and the package name.
- The first submission is a pull request to `microsoft/winget-pkgs`, made by hand with `wingetcreate`.
  With Q-4 answered "automate", the release workflow runs `wingetcreate update --submit` with a token
  of a dedicated account.
- Unsigned installers are accepted by the winget repository but trip SmartScreen; see Code signing.

## Chocolatey

- `packaging/windows/chocolatey/vivarcdi.nuspec` and `tools/chocolateyinstall.ps1` (FR-5, AC-2).
  The script calls `Install-ChocolateyPackage` with the URL, the SHA-256 and `/VERYSILENT
  /SUPPRESSMSGBOXES /NORESTART`; `chocolateyuninstall.ps1` runs the Inno uninstaller silently.
- `choco pack` builds the `.nupkg`; `choco push` sends it to the community repository, which moderates
  every version and runs its own virus scan and install test. The first version waits for moderation,
  so the release does not block on it.
- With Q-4 answered "automate", the release workflow packs and pushes with an API key held in a
  repository secret.

## Portable ZIP

`VivArcDi-<version>-win.zip` holds the same `dist/` payload as the setup (FR-6, AC-6), the
`installer/` package, and a `README.txt` with the steps to apply and to undo by hand. A test compares
the file list of the payload in the ZIP against `dist/`, as the macOS and Debian builds do for theirs.

## Code signing

Windows SmartScreen warns on unsigned EXEs, and the warning lasts until the file builds reputation.
Options, with approximate costs to verify before deciding:

| Option | Cost (approx.) | Effect |
|---|---|---|
| Azure Trusted Signing | about 10 USD per month | Short-lived certificates, signing from CI with no hardware token; reputation builds over time. Eligibility depends on the identity and the country of the publisher; to be verified for an individual maintainer. |
| OV certificate | about 200 to 400 USD per year | Since 2023 the key must be on a hardware token or a cloud HSM, which makes CI signing a paid or awkward step. SmartScreen reputation builds slowly. |
| EV certificate | about 300 to 600 USD per year | Immediate SmartScreen trust at the price of a hardware token and a company identity check. |
| Unsigned first release | 0 | SmartScreen warns; the note in `docs/compatibility.md` explains "More info, Run anyway", and the winget and chocolatey pipelines still work. |

Recommendation for Q-1: Azure Trusted Signing, because it signs from CI without a token and has the
lowest cost. If the publisher is not eligible, release the first version unsigned with the note, and
sign from the second release.

## Risks

- **No Windows job in the lab (Q-3).** Without it, "Windows supported" is not tested: every
  acceptance criterion is `manual` and the payload has never been run on a Windows Vivaldi in CI.
  Mitigation: mark Windows "untested in the lab" in `docs/compatibility.md` until a Windows job
  exists, and run the manual checklist on a real Windows machine before each release.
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
