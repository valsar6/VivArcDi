# 086 brew upgrade applies the new payload

| | |
|---|---|
| Status | Implemented |
| Phase | 0 |
| Owner | Tore |
| Approved | Tore, 2026-12-03 |
| Amended | Tore, 2026-12-03 (the preflight step, [issue #375](https://github.com/valsar6/VivArcDi/issues/375)) |
| Related | [issue #371](https://github.com/valsar6/VivArcDi/issues/371); [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md); [017 Package managers](../017-package-managers/spec.md); [084 Updates keep the hook registered](../084-update-keeps-the-hook/spec.md); [006 Versioning and releases](../006-versioning-and-releases/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

`brew upgrade --cask vivarcdi` replaces the app bundle but leaves the installed payload at the version
it had before. The new app is supposed to offer the Update action that applies the new payload, but
on macOS 27 the app does not start: the new bundle carries `com.apple.quarantine`, and launching it
through LaunchServices leaves the process suspended at `_dyld_start` instead of showing an answerable
Gatekeeper prompt ([issue #371](https://github.com/valsar6/VivArcDi/issues/371)). A Homebrew user who
upgrades therefore keeps the old features until they open the app on a machine where it starts, click
Update, or run the command-line installer from a `dist` clone. This spec makes the cask finish the
upgrade itself: during the install it runs the new bundle's installer from the staged copy, so the
payload becomes the new version during `brew upgrade` itself, and it removes the quarantine attribute
so the new app starts afterwards.

## User stories

- **US-1.** As a Homebrew user, I want `brew upgrade --cask vivarcdi` to leave me with the new
  version of VivArcDi, so that the features of the release are there without a second step.
- **US-2.** As a Homebrew user, I want the upgraded app to open, so that I can use it when macOS asks
  for the App Management permission again.
- **US-3.** As the maintainer, I want a fresh install to keep today's flow (open the app, click
  Install), so that the first install still explains App Management and stays under the user's
  control.
- **US-4.** As a user whose VivArcDi was installed from the command line, I want a `brew upgrade` to
  bring that installation to the new version as well, instead of leaving two versions on the machine.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| `brew upgrade --cask vivarcdi` replaces the app | Homebrew installs the new bundle with `com.apple.quarantine` and runs no installer. The payload, the staged copy and the patched `window.html` keep the old version. | `packaging/homebrew/templates/vivarcdi.rb` |
| The user opens the new app | LaunchServices leaves the quarantined process suspended at `_dyld_start` on macOS 27 (measured on 26A434); no window appears and no Update runs. | [issue #371](https://github.com/valsar6/VivArcDi/issues/371) |
| The app starts (quarantine removed) | The window shows Update, which the user must click; only then is the new payload written. | `installer/vivarcdi/window/model.py`, `installer/vivarcdi/window/tk_view.py` |
| A command-line installation | `brew upgrade` never touches it: the staged copy stays at the old version and the update hook only reapplies that copy. | `installer/vivarcdi/modes.py`, `installer/vivarcdi/commands.py` |
| A fresh `brew install` | The cask installs the app only; the window offers Install and the user clicks it. | `packaging/homebrew/templates/vivarcdi.rb` |

### After

The cask completes an upgrade, and only an upgrade:

- **Fixing the quarantine before anything runs.** The cask's `preflight_steps` removes
  `com.apple.quarantine` from the staged `VivArcDi.app` bundle before the `installer` step runs: the
  bundle is quarantined while it is staged, and macOS kills a quarantined ad-hoc signed binary at
  launch, so without this step the installer never starts (amendment of 2026-12-03, issue #375). Its
  `postflight_steps` removes the attribute again from the installed bundle, so the app starts through
  LaunchServices after every `brew upgrade`. This reverses the decision of 017 Q2, which kept the flag
  and relied on the Gatekeeper prompt.
- **Applying the payload.** The cask's `installer` step runs the new bundle's installer from the
  staged copy, before Homebrew moves the bundle into place, as
  `VivArcDi.app/Contents/MacOS/VivArcDi install --if-installed --no-theme --quiet`. With
  `--if-installed` the installer changes nothing and exits 0 when no Vivaldi build carries VivArcDi
  (a fresh install, where the window keeps offering Install); when a build does carry it, the
  installer behaves as `install` and writes the new payload, the theme question is never asked, and
  the update hook is registered with the new executable.
- **Taking over a command-line installation.** A `python3 installer install` that left no
  `managed-by` marker is updated by the same run and becomes managed by the app, as 084 Q-2 already
  chose for the app's repairs.
- **Never failing the upgrade.** Every cask step runs with `must_succeed: false`: a denied App
  Management write or a missing executable prints a warning and the brew upgrade still succeeds; the
  app's window keeps the Try again path of 016.
- **Caveats.** The cask no longer promises an "Open Anyway" step. It says that an upgrade applies the
  new version by itself, and that macOS asks for the App Management permission again after each
  update because the app is ad-hoc signed.

On Debian the package manager and its trigger keep working as 016/FR-9 and 017 describe; nothing in
this spec changes them.

## Requirements

### Functional

- **FR-1.** WHEN the cask is installed or upgraded, ITS `postflight_steps` SHALL remove the
  `com.apple.quarantine` attribute from the installed `VivArcDi.app` bundle.
- **FR-2.** THE cask `installer` step SHALL run the new bundle's installer from the staged copy with
  `install --if-installed --no-theme --quiet`, before Homebrew moves the bundle into place.
- **FR-3.** WHEN `install --if-installed` runs and no Vivaldi build carries VivArcDi, THE installer
  SHALL change nothing and SHALL exit with code 0.
- **FR-4.** WHEN `install --if-installed` runs and a Vivaldi build carries VivArcDi, THE installer
  SHALL behave as `install`: apply the running version, register the update hook and exit 0.
- **FR-5.** IF a cask step fails, THEN `brew upgrade` SHALL still succeed; the failure SHALL be
  visible in the command's output and SHALL NOT be reported as success by the installer.
- **FR-6.** THE cask caveats SHALL describe the automatic update on upgrade and the App Management
  grant after each update, and SHALL NOT promise an "Open Anyway" step.
- **FR-7.** THE `install --if-installed` option SHALL be available on every platform, with the same
  meaning, even though only the macOS cask uses it.
- **FR-8.** WHEN the cask is installed or upgraded, ITS `preflight_steps` SHALL remove the
  `com.apple.quarantine` attribute from the staged `VivArcDi.app` bundle before the `installer` step
  runs. Added on 2026-12-03: Homebrew runs the `installer` artifact before every steps block, the
  staged bundle is quarantined, and macOS kills it at launch, so the quarantine has to go first.

### Non-functional

- **NFR-1.** `make check` stays offline: the cask renderer, the cask text and the `--if-installed`
  behavior are unit tested without Homebrew, without macOS and without a real Vivaldi.
- **NFR-2.** The behavior is macOS only; the Debian package, its trigger and the apt repository keep
  working unchanged.
- **NFR-3.** No new runtime dependency, no new permission and no root: `xattr` ships with macOS and
  the installer runs as the invoking user.
- **NFR-4.** The rendered cask stays valid Ruby and passes `brew style` (CI validates both).
- **NFR-5.** Each implementation ships on a `fix/` branch with a patch version bump (0.80.0 to 0.80.1,
  then 0.80.1 to 0.80.2 for the amendment of 2026-12-03), and this spec on a `docs/` branch with no
  version change ([006](../006-versioning-and-releases/spec.md)).

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `manual` is a step Tore performs on a real Mac.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the cask is installed or upgraded, ITS `postflight_steps` SHALL remove `com.apple.quarantine` from the installed `VivArcDi.app` | auto: `test_cask_postflight_clears_the_quarantine` |
| AC-2 | THE cask `installer` step SHALL run the new bundle's installer with `install --if-installed --no-theme --quiet` | auto: `test_cask_installer_applies_the_update_when_installed` |
| AC-3 | IF a cask step fails, THEN `brew upgrade` SHALL still succeed and the failure SHALL NOT be reported as success | auto: `test_cask_steps_cannot_fail_the_upgrade` |
| AC-4 | WHEN `install --if-installed` runs and no Vivaldi build carries VivArcDi, THE installer SHALL change nothing and SHALL exit with code 0 | auto: `test_if_installed_changes_nothing_on_a_fresh_machine` |
| AC-5 | WHEN `install --if-installed` runs and a Vivaldi build carries VivArcDi, THE installer SHALL apply the running version and register the update hook | auto: `test_if_installed_updates_an_installed_vivaldi` |
| AC-6 | THE cask caveats SHALL describe the update applied by the upgrade and the App Management grant after each update, and SHALL NOT promise an "Open Anyway" step | auto: `test_cask_caveats_explain_the_automatic_update` |
| AC-7 | WHEN Tore runs `brew upgrade --cask vivarcdi` on macOS and restarts Vivaldi, the new version SHALL be installed without opening the app, and the app SHALL open afterwards | manual |
| AC-8 | WHEN the cask is installed or upgraded, ITS `preflight_steps` SHALL remove `com.apple.quarantine` from the staged `VivArcDi.app` before the `installer` step runs | auto: `test_cask_preflight_clears_the_staged_quarantine` |

AC-1 to AC-3 and AC-6 to AC-8 are the cask contract; AC-4 and AC-5 are the installer option the cask
runs. AC-8 is the `preflight_steps` step, which Homebrew runs before every other artifact, AC-2 the
`installer` step and AC-1 the `postflight_steps` step. The order matters: the `installer` step
executes the staged bundle, which is quarantined until AC-8's step clears it, and macOS kills a
quarantined ad-hoc signed binary at launch. AC-6 amends 017/AC-3: the caveats no longer mention an
"Open Anyway" step because the cask removes the quarantine attribute before the app first starts.

## Amendment to 017

- 017 Q2 ("Keep the quarantine flag") is reversed on 2026-12-03: the cask removes the attribute in
  its `postflight_steps`, because on macOS 27 the Gatekeeper prompt does not complete (issue #371).
- 017/AC-3 is amended: its caveat test is renamed `test_cask_caveats_explain_the_automatic_update`
  and no longer asks for "Open Anyway".
- On 2026-12-03 the mechanism moved from a `postflight` block to an `installer` step plus
  `postflight_steps`: Homebrew 7 rejects a `postflight` block in `brew style` and runs
  `postflight_steps` inside a sandbox with a temporary home, so the installer runs from the
  `installer` step and only `xattr` runs in `postflight_steps`.
- Also on 2026-12-03, after 0.80.1 did not update the payload in a real `brew upgrade`, the
  quarantine step moved partly to `preflight_steps`: the staged bundle is quarantined, the `installer`
  artifact runs before `postflight_steps`, and macOS killed the installer at launch (issue #375).

## Out of scope

- Notarizing or signing the app with an Apple Developer ID; the app stays ad-hoc signed.
- An in-app updater, a release check or any update that starts without the package manager
  (016 Q5, 017/FR-11).
- Opening the app window or a notification after `brew upgrade`.
- Changing the Debian package, the apt repository, the update hooks or `reapply`.
- The payload in `src/` and the settings page.

## Open questions

Answered by Tore on 2026-12-03.

- [x] **Q-1. What `brew upgrade` does to an installed VivArcDi.** Answered (Tore, 2026-12-03, in
  chat): the cask applies the new payload itself, so the new version is there without opening the
  app. The alternative (only remove the quarantine and let the user click Update) was rejected
  because it leaves the update to a manual step after the package manager already replaced the app.

## References

- [Issue #371: brew upgrade leaves the payload at the old version](https://github.com/valsar6/VivArcDi/issues/371)
- [Issue #375: the quarantined bundle never reaches the installer step](https://github.com/valsar6/VivArcDi/issues/375)
- [017 Package managers](../017-package-managers/spec.md): the cask, its caveats and Q2, amended here.
- [084 Updates keep the hook registered](../084-update-keeps-the-hook/spec.md): the launchd agent
  across upgrades; the app's repair covers the first hop from an old cask.
- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md): the window, App Management
  and the Try again path.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): fix branch and patch
  version.
- Code: `packaging/homebrew/templates/vivarcdi.rb`, `packaging/homebrew/cask.py`,
  `installer/vivarcdi/cli.py`, `installer/vivarcdi/commands.py`, `packaging/macos/app_main.py`.
