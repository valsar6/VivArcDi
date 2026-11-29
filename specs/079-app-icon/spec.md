# 079 Application icon

| | |
|---|---|
| Status | Draft |
| Phase | 3 |
| Owner | Tore |
| Decision | Tore, 2026-11-29 |
| Approved | – |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Arc lets the user pick the icon of the application (its Icon pane: several variants, one current).
VivArcDi should let the user replace the icon of Vivaldi with one of several VivArcDi icons. A web page
cannot change the icon of the application, so the installer does it, on the command of the user:
`vivarcdi icon apply --icon <id>` sets the icon, `vivarcdi icon restore` puts Vivaldi's own icon back,
and `vivarcdi icon status` says which one is current. The command is standard library only, like the rest
of the installer.

[075](../075-settings-page/spec.md) plans an Icon section on the settings page that only shows the icon
cards and the command to run. This spec makes the command real and defines the icon ids that the cards
show. The page still never runs the command (Q-7).

The two systems differ. On macOS the icon of the bundle is part of a signed application that Vivaldi's
updater replaces (Q-1, Q-2). On Debian a per-user `.desktop` file and hicolor icons are enough and survive
updates (Q-3).

## User stories

- **US-1.** As a user, I want to choose among several icons for Vivaldi, so that the application in the
  Dock, the launcher and the Finder looks like it belongs to my Arc-like setup.
- **US-2.** As that user, I want one command to go back to Vivaldi's own icon, so that the change is
  never a one-way step.
- **US-3.** As that user, I want to choose the icon once and not redo it after every Vivaldi update.
- **US-4.** As a user who cares about the integrity of my applications, I want nothing to change until I
  run the command, and nothing outside the icon to change when I do.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| Commands | `install`, `reapply`, `uninstall`, `status`, `shortcuts`, `theme`, `window`; no command touches an icon | `installer/vivarcdi/cli.py` lines 89-125, `installer/vivarcdi/commands.py` |
| macOS bundles | `Applications/Vivaldi.app` and `Applications/Vivaldi Snapshot.app` | `installer/vivarcdi/platforms.py` lines 78-82 |
| Debian packages | `opt/vivaldi` and `opt/vivaldi-snapshot` | `installer/vivarcdi/platforms.py` lines 153-156 |
| Update hook | A launchd agent (macOS) and an apt hook (Debian) run `reapply` after Vivaldi changes | `installer/vivarcdi/hooks.py` |
| Settings page | No Icon section yet; 075 plans one, display only | [075](../075-settings-page/spec.md) |

### After

| Case | What happens |
|---|---|
| `vivarcdi icon apply --icon <id>` | Sets the chosen VivArcDi icon on the Vivaldi of the channel found, remembers the id, prints what it did and how to undo it |
| `vivarcdi icon restore` | Puts Vivaldi's icon back, removes what `apply` added and forgets the id |
| `vivarcdi icon status` | Prints the current id (or "Vivaldi's own icon"), the channel and whether the icon is still in place |
| `vivarcdi icon list` | Prints the ids and names of the icons the package ships |
| `--dry-run` | On `apply` and `restore`: prints the changes and writes nothing, as `theme` and `shortcuts` do |
| After a Vivaldi update | The existing update hook runs `reapply`, which puts the remembered icon back if the update removed it. With no remembered icon it does nothing about icons |
| Not run | `install` and `reapply` never choose or apply an icon on their own, and `uninstall` restores one that `apply` set |
| macOS method | Proposed in Q-1: a custom Finder icon on the bundle, nothing inside the signed bundle changed |
| Debian method | A user `.desktop` override plus hicolor icons in the user's data folder; nothing under `opt/` changed |

### The icon set

Each icon has an `id` (lowercase letters and hyphens), a display name and one source image. Ids and
names are listed in `installer/vivarcdi/icons/index.json` with the images beside it. The first release
ships a placeholder set, drawn by us, to prove the mechanism; Tore replaces it with the real artwork
without code changes (Q-4).

| Id | Name | Note |
|---|---|---|
| `default` | VivArcDi | The main icon |
| `light` | Light | Light background variant |
| `dark` | Dark | Dark background variant |

The set is open to more variants (Q-4).

## Requirements

### Functional

- **FR-1.** The installer SHALL have an `icon` command with the actions `apply`, `restore`, `status`
  and `list`, built like `theme` and `shortcuts` (an `action` argument, `--dry-run`, `--quiet`).
- **FR-2.** `apply` SHALL take `--icon <id>`, where the id is one listed in the icon index, and SHALL
  fail with a `VivArcDiError` that names the valid ids when the id is unknown or missing.
- **FR-3.** `apply` SHALL work on the Vivaldi installations the platform finds (stable and snapshot),
  and SHALL change only what the platform method below names.
- **FR-4.** On macOS, `apply` SHALL set the icon with the method chosen in Q-1, and SHALL NOT edit any
  file inside `Vivaldi.app` unless Q-1 is answered otherwise.
- **FR-5.** On Debian, `apply` SHALL write, under the invoking user's data folder
  (`~/.local/share`), a copy of the `.desktop` file of Vivaldi with `Icon=` pointing at the chosen
  icon, and the icon images under `icons/hicolor/<size>/apps/`. It SHALL NOT write under `/opt` or
  `/usr`, and SHALL NOT need root.
- **FR-6.** `apply` SHALL remember the chosen id, the channel and what it wrote, in the installer's own
  data folder (not in Vivaldi's profile), so that `restore`, `status` and `reapply` know them.
- **FR-7.** `restore` SHALL remove exactly what `apply` recorded and leave Vivaldi as it was before the
  first `apply`. When nothing was applied, it SHALL print that and succeed.
- **FR-8.** `reapply` (the update hook) SHALL, when an icon is remembered and the update has removed it,
  put it back, and SHALL leave everything alone when it is still in place or none is remembered.
- **FR-9.** `uninstall` SHALL run `restore` for a remembered icon, so that removing VivArcDi leaves no
  icon of ours behind.
- **FR-10.** The installer SHALL read and write no file of the user's real Vivaldi profile for icons,
  and SHALL change no icon unless the user ran `icon apply` (US-4).
- **FR-11.** Before writing, `apply` SHALL check that Vivaldi is the application it expects (bundle
  or package present) and SHALL fail without any change when the target cannot be written, saying what
  the user can do (for example, allow the terminal under App Management on macOS, see
  [handoff](../../installer/vivarcdi/handoff.py)).
- **FR-12.** The icon images SHALL ship in the installer package, and the installer SHALL need no
  library beyond the standard library; any helper it calls (`osascript`, `sips`, `iconutil`,
  `codesign`, `update-desktop-database`, `gtk-update-icon-cache`) SHALL be one that the system
  provides, and a missing optional helper SHALL be a warning, not a failure.
- **FR-13.** `status` SHALL report whether the remembered icon is still in place, so that a user who
  sees Vivaldi's icon again after an update knows to run `reapply` or `apply`.

### Non-functional

- **NFR-1.** All writes are atomic or reversible: a failure in the middle leaves the state recorded in
  FR-6 matching what is on disk.
- **NFR-2.** The command is idempotent: `apply` with the same id twice, or `restore` twice, changes
  nothing the second time.
- **NFR-3.** The command never needs Vivaldi to be closed and never closes it. The new icon may show in the
  Dock or the launcher only after Vivaldi restarts; the message says so (Q-6).
- **NFR-4.** Tests use fakes of the platform and of the command runner, in a temporary folder; no test
  touches a real application bundle, the real `~/.local/share` or the real profile.
- **NFR-5.** Ships on a `features/` branch with a minor version change.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria). `auto` names a test, `live` a scenario of
[046](../046-live-verification/spec.md), `manual` a step Tore performs. A live scenario cannot see the
icon of the application, so the effect on the real system is a `manual` step.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE installer SHALL accept `icon apply`, `icon restore`, `icon status` and `icon list`, with `--icon`, `--dry-run` and `--quiet` | auto: `icon command parses its actions and options` |
| AC-2 | WHEN `icon list` runs, THE installer SHALL print every id and name of the icon index | auto: `icon list prints the shipped icons` |
| AC-3 | IF the id given to `icon apply` is missing or unknown, THEN THE installer SHALL fail naming the valid ids and change nothing | auto: `icon apply rejects an unknown icon id` |
| AC-4 | WHEN `icon apply` runs on Debian, THE installer SHALL write the user `.desktop` override with `Icon=` set and the hicolor images under the user data folder, and nothing else | auto: `icon apply writes the user desktop override on Debian` |
| AC-5 | WHEN `icon apply` runs on Debian, THE installer SHALL NOT write under the fake `/opt` or `/usr` | auto: `icon apply leaves the Debian package files alone` |
| AC-6 | WHEN `icon apply` runs on macOS, THE installer SHALL set the icon with the chosen method and SHALL NOT change any file inside the fake bundle | auto: `icon apply leaves the signed bundle alone on macOS` |
| AC-7 | WHEN `icon apply` succeeds, THE installer SHALL record the id, the channel and the written paths in its data folder | auto: `icon apply records what it did` |
| AC-8 | WHEN `icon restore` runs after `icon apply`, THE installer SHALL remove exactly the recorded changes and the record | auto: `icon restore undoes apply` |
| AC-9 | WHEN `icon restore` runs with nothing applied, THE installer SHALL succeed and change nothing | auto: `icon restore with nothing applied does nothing` |
| AC-10 | WHEN `icon apply` runs twice with the same id, THE second run SHALL change no file | auto: `icon apply is idempotent` |
| AC-11 | WHEN `reapply` runs and the update has removed the remembered icon, THE installer SHALL apply it again | auto: `reapply puts the remembered icon back` |
| AC-12 | WHEN `reapply` runs and no icon is remembered, THE installer SHALL NOT apply any icon | auto: `reapply never chooses an icon` |
| AC-13 | WHEN `install` runs, THE installer SHALL NOT apply any icon | auto: `install does not change the icon` |
| AC-14 | WHEN `uninstall` runs with a remembered icon, THE installer SHALL restore it | auto: `uninstall restores the icon` |
| AC-15 | WHEN `icon apply --dry-run` or `icon restore --dry-run` runs, THE installer SHALL print the changes and write nothing | auto: `icon dry run writes nothing` |
| AC-16 | IF the target cannot be written, THEN THE installer SHALL fail before any change with a message that says what the user can do | auto: `icon apply fails cleanly when the target is read-only` |
| AC-17 | WHEN `icon status` runs, THE installer SHALL print the remembered id and whether the icon is still in place | auto: `icon status reports the current icon` |
| AC-18 | WHEN any icon action runs, THE installer SHALL NOT read or write any file of the Vivaldi profile | auto: `icon actions never touch the profile` |
| AC-19 | THE icon index SHALL list for each id a name and an existing image, and every image SHALL be a valid PNG of at least 1024 x 1024 | auto: `icon index lists valid images` |
| AC-20 | WHEN Tore runs `vivarcdi icon apply --icon dark` on macOS and on Debian and restarts Vivaldi, THE Dock or launcher and the Finder or application menu SHALL show the chosen icon, and `vivarcdi icon restore` SHALL bring back Vivaldi's own | manual |
| AC-21 | WHEN Vivaldi is updated after `icon apply`, THE chosen icon SHALL be back after the update hook has run, and `vivarcdi icon status` SHALL say so | manual |

AC-20 and AC-21 are the two `manual` criteria: the appearance of the icon in the Dock, the launcher and the
Finder cannot be read from the DOM or from a test, and the effect of a real Vivaldi update cannot be faked.

## Out of scope

- Changing the icon from the settings page: 075 shows the cards and the command and does not run it (Q-7).
- Changing the icon of web apps, of Vivaldi's window frame, of the tab bar or of the toolbar buttons.
- Editing the signed contents of `Vivaldi.app` or anything under `/opt` or `/usr`, unless Q-1 is answered
  otherwise.
- Windows, and Linux distributions other than Debian and its derivatives.
- A runtime change of the Dock icon of a running Vivaldi from the payload: not possible from a web page.
- Drawing the final artwork (Q-4), a picker for the user's own image (Q-5), and a time-based or
  seasonal change of the icon.
- Any change of Vivaldi's profile or preferences.

## Open questions

Each question has a proposed answer. The spec stays `Draft` until Tore answers them.

- [ ] **Q-1. macOS: how to set the icon.** The icon of Vivaldi.app is `Contents/Resources/app.icns`
  and the bundle is code signed.
  - **A.** Replace `app.icns` and re-sign ad hoc (`codesign --force --deep --sign -`). Breaks the
    original signature (Gatekeeper, the keychain trust of Vivaldi, Sparkle-style updater checks), needs
    App Management permission, and Vivaldi's update replaces the bundle and so the icon.
  - **B.** Set a custom Finder icon on the bundle (what Finder's "Get Info, paste icon" does), with
    `osascript` calling `NSWorkspace setIcon:forFile:options:` from JavaScript for Automation. The
    signed contents are not edited; the icon lives in an `Icon\r` file and the `FinderInfo` attribute of
    the bundle folder. No change to `app.icns`. A Vivaldi update replaces the bundle, so the custom icon
    goes with it and the hook sets it again (FR-8). The Dock shows a custom Finder icon for the app in
    most cases; to be confirmed.
  - **C.** Only change the Dock icon at runtime: not possible, for a web page or for the installer.
  - **Proposed: B.** It is reversible with `NSWorkspace` too (`setIcon:nil`), keeps the signature valid
    in normal use, and fits the rule that VivArcDi never edits inside a signed app. Before the
    implementation, a spike on Tore's Mac confirms that the signature stays valid
    (`codesign --verify --deep --strict`), that the Dock and Cmd-Tab show the icon, and that it works under
    App Management. If the spike fails, fall back to A on explicit confirmation by Tore.
- [ ] **Q-2. macOS: what happens after a Vivaldi update.** The updater replaces the bundle, and the
  custom icon with it. **Proposed:** the launchd hook that already runs `reapply` after a change of the
  bundle puts the remembered icon back (FR-8); until then `status` says the icon is not in place (FR-13).
  No separate watcher.
- [ ] **Q-3. Debian: which method and which files.** **Proposed:** copy
  `/usr/share/applications/vivaldi-stable.desktop` (or `vivaldi-snapshot.desktop`) to
  `~/.local/share/applications/` with `Icon=` set to the absolute path of the chosen PNG, and install the
  PNG at 16, 32, 48, 64, 128, 256 px under `~/.local/share/icons/hicolor/<size>x<size>/apps/`. The user
  folder wins over `/usr/share`, so the override survives `apt upgrade`. Run `update-desktop-database`
  and `gtk-update-icon-cache` when present. The window icon of a running Vivaldi may stay Vivaldi's own on
  some desktops; to be confirmed in a spike, and written as a limit if so.
- [ ] **Q-4. Who provides the artwork and the variants.** **Proposed:** Tore designs the final set. The
  first release ships three placeholder icons (`default`, `light`, `dark`) generated by us from one
  source, listed in `installer/vivarcdi/icons/index.json`, so the mechanism and the settings cards work;
  Tore swaps the PNGs and the names later, with no code change. Source is a 1024 x 1024 PNG per icon; the
  installer makes the sizes it needs (`sips` and `iconutil` on macOS; Python writes the Debian sizes from
  PNGs prepared at build time, since the standard library has no image scaling).
- [ ] **Q-5. The user's own image.** **Proposed:** not in this spec; `apply --icon` takes only ids of the
  shipped set. A custom file can be a later spec.
- [ ] **Q-6. Restart.** **Proposed:** the command does not restart Vivaldi; it prints "Restart Vivaldi to
  see the new icon". On macOS it may also ask Finder to refresh the icon cache of that bundle.
- [ ] **Q-7. Who runs the command.** **Proposed:** only the user, in a terminal. The settings page of
  075 shows the command with a copy button and never runs it, since the page has no way to run the
  installer and the installer may need the user's permission on macOS. 075's Icon section lists the same
  ids as `icon list`; it needs its own change, in 075, to say "display only" with these ids.
- [ ] **Q-8. Channels.** **Proposed:** `apply` acts on every Vivaldi installation found (stable and
  snapshot), and takes `--channel stable|snapshot` to act on one, as the other commands do where they have it.
- [ ] **Q-9. Where the record lives.** **Proposed:** `icon.json` in the installer's data folder next to
  the other state of the installer, never in the Vivaldi profile.

## References

- Decision of Tore, 2026-11-29.
- [075 VivArcDi Settings](../075-settings-page/spec.md): the Icon section that shows the cards and the command.
- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md): install, reapply and the update hooks.
- [051 More themes](../051-more-themes/spec.md): the `theme` command, whose `action` and `--dry-run` pattern `icon` follows.
- Code: `installer/vivarcdi/cli.py`, `installer/vivarcdi/commands.py`, `installer/vivarcdi/platforms.py`,
  `installer/vivarcdi/hooks.py`, `installer/vivarcdi/handoff.py`.
