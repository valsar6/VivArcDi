# 108 Windows support

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Approved | – |
| Builds on | [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md), [017 Package managers](../017-package-managers/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi is available on Windows, installed with winget or chocolatey, as a per-user EXE. Today it runs
on Linux and macOS only; this spec adds Windows with the same functionality, a per-user installer that
needs no administrator rights, a portable ZIP for people who cannot run an installer, and the two
package managers Windows users already use.

## User stories

- **US-1.** As a Windows user of Vivaldi, I want to install VivArcDi with one `winget install` or one
  `choco install` command, so that I manage it like my other apps.
- **US-2.** As a Windows user on a managed computer, I want an installer that does not ask for
  administrator rights, so that I can use it without a ticket to the IT department.
- **US-3.** As a Windows user who cannot run installers, I want a portable ZIP, so that I can apply
  VivArcDi by hand.
- **US-4.** As a Windows user without Vivaldi, I want a clear message when the installer does not find
  Vivaldi, so that I know what to fix instead of facing a silent failure.
- **US-5.** As the maintainer, I want the silent switches of the installer, so that winget and
  chocolatey install it without a window.

## Expected behavior

VivArcDi behaves on Windows as it does on Linux and macOS: the payload is injected into Vivaldi's
`window.html`, every module works, and the update hook reapplies it after Vivaldi updates. Where
Windows differs, only the installer differs.

The installer is a single per-user EXE. It looks for a Vivaldi installation, copies and patches the
payload like the other platforms, and registers an uninstaller in the per-user list of installed apps.
It never asks for elevation and writes only in the user's own folders.

When no Vivaldi installation is found, the installer stops before changing anything and says that
Vivaldi was not found, where it looked, and what to do.

`winget install VivArcDi` and `choco install vivarcdi` download the EXE of the GitHub release, check
its checksum and install it silently. Each release also carries a portable ZIP with the same payload
and the instructions to apply it by hand. Uninstalling from any of the three removes what VivArcDi
added and restores Vivaldi's `window.html`.

## Requirements

### Functional

- **FR-1.** VivArcDi SHALL be available on Windows, with the same functionality as on Linux and macOS.
- **FR-2.** The Windows installer SHALL be a per-user EXE and SHALL NOT require administrator rights.
- **FR-3.** The Windows installer SHALL detect the Vivaldi installation and SHALL fail with a clear
  message if Vivaldi is not found.
- **FR-4.** The Windows installer SHALL support silent installation for package managers.
- **FR-5.** VivArcDi SHALL be installable with `winget install VivArcDi` and `choco install vivarcdi`.
- **FR-6.** A portable ZIP SHALL be provided for users who cannot run an installer.

### Non-functional

- **NFR-1.** Vivaldi is never blocked: if the patch fails, the installer restores `window.html` and
  reports the error, as on the other platforms.
- **NFR-2.** The Windows installer adds no dependency to the payload; the payload in `dist/` is the
  same on every platform.
- **NFR-3.** Whether the code of the release is signed, and how, is decided in Q-1; until then the
  [compatibility notes](../../docs/compatibility.md) say what the user sees.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN a user runs `winget install VivArcDi` and later `winget uninstall VivArcDi`, THE installer SHALL install VivArcDi into Vivaldi and then remove it, with exit code 0 each time | manual |
| AC-2 | WHEN a user runs `choco install vivarcdi` and later `choco uninstall vivarcdi`, THE installer SHALL install VivArcDi into Vivaldi and then remove it, with exit code 0 each time | manual |
| AC-3 | WHEN the Windows installer runs from a user without administrator rights, THE installer SHALL complete without requesting elevation | manual |
| AC-4 | IF the installer does not find a Vivaldi installation, THEN THE installer SHALL stop without changing any file and SHALL print a message that says Vivaldi was not found and where it looked | manual |
| AC-5 | WHEN the installer runs with `/VERYSILENT`, THE installer SHALL show no window and SHALL exit with code 0 | manual |
| AC-6 | THE portable ZIP SHALL contain the same payload as the installer | manual |
| AC-7 | WHEN VivArcDi is uninstalled, THE uninstaller SHALL leave no VivArcDi file in the Vivaldi folder and SHALL restore the original `window.html` | manual |

The checks are `manual` until Q-3 is answered: the lab has no Windows job, so no `live` scenario can
prove a criterion on Windows yet. A criterion whose result can be read by a script gets an `auto` or
`live` check as soon as Windows has a place to run it.

## Out of scope

- System-wide installation for every user of the computer.
- MSI, MSIX and the Microsoft Store.
- Windows on ARM, unless Q-5 puts it in scope.
- Windows versions older than the ones Vivaldi itself supports.

## Open questions

- [ ] **Q-1.** Code signing: Azure Trusted Signing, an OV certificate, or a first unsigned release with
  a note in `docs/compatibility.md`? Recommendation: Azure Trusted Signing; see the options and costs
  in the [design](design.md#code-signing).
- [ ] **Q-2.** Installer technology: a native Inno Setup installer, or a PyInstaller build of the
  Python package wrapped by the installer? Recommendation: Inno Setup around the PyInstaller build,
  which the macOS app already uses, so the installer logic stays in one Python code base.
- [ ] **Q-3.** A Windows job in the live lab: now, or after the first EXE? Recommendation: after the
  first EXE, in the same release cycle, and mark Windows as "untested in the lab" until then.
- [ ] **Q-4.** Automation of `wingetcreate` and `choco push` in CI: now, or by hand for the first
  release? Recommendation: by hand for the first release, automated from the second.
- [ ] **Q-5.** Windows on ARM: in scope or out? Recommendation: out for the first release; Vivaldi
  ships an ARM64 build, so ask again when the x64 release is stable.

## References

- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md)
- [017 Package managers](../017-package-managers/spec.md)
- [Inno Setup](https://jrsoftware.org/ishelp/)
- [winget manifest schema](https://learn.microsoft.com/windows/package-manager/package/manifest)
- [Chocolatey package creation](https://docs.chocolatey.org/en-us/create/create-packages/)
