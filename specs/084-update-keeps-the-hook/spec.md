# 084 Updates keep the hook registered

| | |
|---|---|
| Status | Implemented |
| Phase | 0 |
| Owner | Tore |
| Approved | Tore, 2026-12-02 |
| Implemented | 2026-12-05 (AC-12 confirmed by Tore) |
| Related | [issue #367](https://github.com/valsar6/VivArcDi/issues/367); [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md); [017 Package managers](../017-package-managers/spec.md); [046 Live verification](../046-live-verification/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Updating VivArcDi must never leave the macOS launchd agent unregistered, because that agent is what
reapplies VivArcDi after Vivaldi updates itself. Today a `brew upgrade --cask` runs the installed
cask's `uninstall` directives and removes the agent, while the app's launch-time repair only refreshes
an agent that still exists and never creates a missing one; the next Vivaldi update then leaves
Vivaldi unpatched ([issue #367](https://github.com/valsar6/VivArcDi/issues/367)). This spec makes the
agent survive every update path and makes a missing or unloaded agent visible instead of silent.

## User stories

- **US-1.** As a Homebrew user, I want `brew upgrade --cask vivarcdi` not to leave VivArcDi unable to
  reapply itself, so that a Vivaldi update right after does not strip the Arc look.
- **US-2.** As a user of the DMG or of the app, I want VivArcDi to repair its background agent when it
  is missing or not loaded, without a Terminal, `sudo` or any action of mine.
- **US-3.** As the maintainer, I want `installer status` and the app to tell me whether launchd
  actually loaded the agent, so that a silent failure is not mistaken for an active hook.
- **US-4.** As a user, I want a registration failure reported, so that I can see why VivArcDi will
  not come back after a Vivaldi update instead of discovering it later.

## Expected behavior

### Today

| Case | What happens | Where |
|---|---|---|
| `brew upgrade --cask vivarcdi` | Homebrew runs the installed cask's `uninstall` directives: `launchctl remove <label>` and the deletion of `~/Library/LaunchAgents/<label>.plist`. The agent is gone after every cask upgrade. | `packaging/homebrew/templates/vivarcdi.rb:14-15`; `packaging/homebrew/cask.py:37-43` |
| `installer install` | The only command that registers the agent: it writes the plist and runs `launchctl bootstrap`; the result of the bootstrap is ignored. | `installer/vivarcdi/commands.py:104`; `installer/vivarcdi/hooks.py:103-117`; `installer/vivarcdi/system.py:22-31` |
| `reapply` | Never touches the agent; it is the command the agent runs. | `installer/vivarcdi/commands.py:152-171` |
| Opening the app | `prepare` repairs the agent only when the `managed-by` marker says the app manages VivArcDi, and `refresh` returns at once when the plist is missing: a missing agent is never recreated. | `installer/vivarcdi/window/presenter.py:140-149,173-179`; `installer/vivarcdi/ownership.py:92-93`; `installer/vivarcdi/hooks.py:130-134` |
| A plist exists but launchd does not know it | `refresh` compares only the registered command and leaves the plist alone; `status` says active from the file's existence alone. | `installer/vivarcdi/hooks.py:130-134,124-125`; `installer/vivarcdi/commands.py:225` |
| `launchctl bootstrap` fails | The plist stays on disk, so the hook looks installed although launchd never loaded it; nothing is reported. | `installer/vivarcdi/hooks.py:103-117`; `installer/vivarcdi/system.py:22-31` |
| A Vivaldi update after a cask upgrade | No agent runs, `reapply` never starts, and Vivaldi stays unpatched. | [issue #367](https://github.com/valsar6/VivArcDi/issues/367) |

On Debian the update hook is the dpkg trigger declared by the package (016/FR-9), which launchd does
not touch; nothing in this spec changes it.

### After

The launchd agent is an invariant, not a side effect of the Install button: while VivArcDi is
installed on macOS, every update path leaves it registered and loaded once VivArcDi has run.

- **`installer install`** writes the plist, loads it with launchd and confirms the result. If
  `launchctl bootstrap` fails, the command reports an error and does not print that the hook is
  registered.
- **Opening the app** repairs the agent before the state is drawn: a missing plist, a plist launchd
  does not know, and a plist that runs another executable are all registered again with the running
  app's executable. A plist that launchd has loaded and that runs the same executable is left alone.
  The repair needs no Terminal, no `sudo` and no action from the user.
- **A DMG drag-install** replaces the app bundle but leaves the plist; the repaired or loaded agent
  keeps pointing at the app executable, and the app repairs it if the path changed.
- **`brew upgrade --cask`**: the cask no longer removes the agent. Its `uninstall` block is gone and
  `zap` owns the removal, so a cask upgrade leaves the agent loaded; the next app start repairs it
  when its executable or its plist changed.
- **`installer status`** names the real launchd state: `active` when launchd has loaded the label,
  `present but not loaded` when the plist exists but launchd does not know it, and `not installed`
  when the plist is missing. All three are a report and exit with code 0. It reads the label with the
  user's own launchd domain, never as root.
- **A failed repair** in the app is written to the log and said in the window, with the Show log
  button of 016, so the user is not left believing the hook is active.

The repair applies to every VivArcDi install on the user's account (Q-2), including a
`python3 installer install` that left no `managed-by` marker.

Two facts bound the fix. macOS leaves a plain LaunchAgent plist in place when an app bundle is
replaced, so the removal of issue #367 is Homebrew's and not the system's. And an upgrade runs the
cask file already installed, so a cask template change protects the upgrades that come after the
fixed version: the launch-time repair is what covers the first hop from 0.79.x.

## Requirements

### Functional

- **FR-1.** After every update path of VivArcDi on macOS (`brew upgrade --cask`, `installer install`,
  a DMG drag-install and the app being opened), the launchd agent SHALL be registered and loaded once
  VivArcDi has run.
- **FR-2.** WHEN the app opens, IT SHALL reconcile the agent: register it when its plist is missing,
  when launchd does not know its label, or when it runs another executable; leave it alone when
  launchd has loaded it and it runs the running app's executable.
- **FR-3.** THE repair SHALL use the running app's executable and SHALL need no Terminal, no `sudo`
  and no action from the user.
- **FR-4.** IF `launchctl bootstrap` fails, THEN THE installer SHALL report the failure and SHALL NOT
  report the hook as registered.
- **FR-5.** WHEN `installer status` runs on macOS, IT SHALL report whether launchd loaded the label
  (with `launchctl print gui/<uid>/<label>`), not only whether the plist exists, and SHALL exit with
  code 0 for a plist that launchd does not know; on Debian the existing report of the dpkg trigger
  stays.
- **FR-6.** THE cask SHALL keep the launchd agent out of its `uninstall` block, so `brew upgrade` and
  `brew uninstall` leave it registered; `brew uninstall --zap` or the app's Uninstall removes it
  (017/AC-2 as amended on 2026-12-02).
- **FR-7.** THE repair SHALL cover every VivArcDi install on the user's account, including a
  `python3 installer install` that left no `managed-by` marker.
- **FR-8.** `uninstall` SHALL keep removing the agent and the plist; this spec changes nothing about
  a normal removal.

### Non-functional

- **NFR-1.** `make check` stays offline and needs no real launchd: the state query, the repair and the
  failure case are unit tested against a fake command runner.
- **NFR-2.** The new behavior is macOS only; Debian, the apt hook and the dpkg trigger keep working
  unchanged.
- **NFR-3.** No new runtime dependency, no new permission and no root for the repair.
- **NFR-4.** A slow or failing `launchctl` never blocks the app: the failure is reported and the
  window still opens.
- **NFR-5.** The implementation ships on a `fix/` branch with a patch version bump, and this spec on
  a `docs/` branch with no version change ([006](../006-versioning-and-releases/spec.md)).

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria) and verifiable one by one. `Check` says how:
`auto` names the test that proves it, `live` names the scenario that proves it on a lab Vivaldi,
`manual` is a step Tore performs on a real Vivaldi.

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the app opens and the agent's plist is missing, THE app SHALL register the agent again with its own executable | auto: `test_opening_the_window_registers_a_missing_agent` |
| AC-2 | WHEN the app opens and the plist exists but launchd does not know the label, THE app SHALL register the agent again | auto: `test_opening_the_window_registers_an_agent_launchd_forgot` |
| AC-3 | WHEN the app opens and launchd has loaded the agent, which runs the app's executable, THE app SHALL leave it alone | auto: `test_opening_the_window_leaves_a_loaded_agent_alone` |
| AC-4 | WHEN `installer install` registers the agent, THE installer SHALL confirm that launchd loaded it | auto: `test_install_registers_the_agent_with_launchd` |
| AC-5 | IF `launchctl bootstrap` fails, THEN THE installer SHALL report an error and SHALL NOT report the hook as registered | auto: `test_install_reports_a_failed_agent_registration` |
| AC-6 | WHEN launchd has loaded the agent, `installer status` SHALL report the update hook as active | auto: `test_status_reports_an_agent_launchd_loaded` |
| AC-7 | WHEN the plist exists but launchd does not know the label, `installer status` SHALL report the hook as present but not loaded, not as active, and SHALL exit with code 0 | auto: `test_status_reports_an_agent_launchd_does_not_know` |
| AC-8 | WHEN the plist is missing, `installer status` SHALL report the update hook as not installed | auto: `test_status_reports_no_agent` |
| AC-9 | IF the app cannot register the agent at launch, THEN THE window SHALL say so and the details SHALL go to the log | auto: `test_the_window_reports_a_failed_agent_registration` |
| AC-10 | WHEN the app opens over a command-line install whose agent is missing, THE app SHALL register it again | auto: `test_opening_the_window_repairs_a_command_line_install` |
| AC-11 | THE cask SHALL keep the launchd agent out of its `uninstall` block and in its `zap` block, so `brew upgrade` and `brew uninstall` leave the agent registered and only `brew uninstall --zap` removes it | auto: `test_cask_keeps_the_agent_across_upgrades` |
| AC-12 | WHEN Tore runs `brew upgrade --cask vivarcdi` and then opens VivArcDi, launchd SHALL list the agent and `installer status` SHALL report it active | manual |

AC-6 to AC-8 are the three states of `installer status`; all three exit 0 (Q-3). AC-10 holds for
every install on the user's account (Q-2). AC-11 replaces the cask contract of 017/AC-2, amended on
2026-12-02; 017's test is renamed accordingly, and AC-11 is the test of this spec. The Vivaldi
reapply that follows a restored hook is proved by 016/AC-17 on Tore's Mac, not repeated here.

## Out of scope

- Detecting Vivaldi updates and reapplying VivArcDi: the launchd agent, the apt hook and the dpkg
  trigger stay as 016/FR-7 and 016/FR-9 describe them.
- The payload in `src/`, its modules, the installer's patching and backup code.
- Changing the Debian package, its trigger or its maintainer scripts.
- An in-app updater or a check for new VivArcDi releases (016 Q5, 017/FR-11).
- Login items, `SMAppService`, or replacing the LaunchAgent with another mechanism.
- A `live:` scenario: the lab runs a throwaway Vivaldi copy and registers no launchd agent, so the
  behavior is proved by unit tests and one manual step (see [046](../046-live-verification/spec.md)).

## Open questions

Answered by Tore on 2026-12-02.

- [x] **Q-1. Which cask stanza removes the agent.** Answered (Tore, 2026-12-02): move `launchctl:`
  and `delete:` from `uninstall` to `zap`. The upgrade never removes the agent and `brew uninstall`
  no longer removes it either; `brew uninstall --zap` or the app's Uninstall removes it. This amends
  017/AC-2 and 017/FR-3 (see [017](../017-package-managers/spec.md), amendment of 2026-12-02). The
  caveats say so. The launch-time repair of FR-2 covers the first hop from a cask that still has the
  old `uninstall` block.
- [x] **Q-2. Which installs the app repairs.** Answered (Tore, 2026-12-02): every install on the
  user's account, including a `python3 installer install` with no `managed-by` marker. The app is
  already allowed to change Vivaldi for that user, so the command-line install gets the same safety
  net.
- [x] **Q-3. What `status` does with a plist launchd does not know.** Answered (Tore, 2026-12-02):
  report it as a distinct state, `present but not loaded`, with exit code 0. `status` is a report,
  and a hook that a package or a user may be repairing is not an error in itself.

## References

- [Issue #367: brew upgrade --cask removes the update hook, so no reapply runs after a Vivaldi update](https://github.com/valsar6/VivArcDi/issues/367)
- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md): the app, the agent, the DMG
  and the Debian trigger (FR-7, FR-9, AC-10, AC-17).
- [017 Package managers](../017-package-managers/spec.md): the cask and its `uninstall`/`zap`
  stanzas (AC-2 and FR-3 as amended on 2026-12-02, Q3).
- [046 Live verification](../046-live-verification/spec.md): why this behavior has no `live:` check.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): fix branch and patch version.
- Code: `packaging/homebrew/templates/vivarcdi.rb`, `packaging/homebrew/cask.py`,
  `installer/vivarcdi/commands.py`, `installer/vivarcdi/hooks.py`, `installer/vivarcdi/ownership.py`,
  `installer/vivarcdi/system.py`, `installer/vivarcdi/window/presenter.py`.
- [Apple: Creating Launch Daemons and Agents](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatingLaunchdJobs.html)
  and `launchctl(1)` (`bootstrap`, `bootout`, `print`).
