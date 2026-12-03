# 086 brew upgrade applies the new payload: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, test first, small and independently reviewable. Write the named tests before the code of
each task, and call the task done when they pass. The implementation branch is a `fix/` branch from
the commit that contains this document ([006](../006-versioning-and-releases/spec.md)). The patch
version bump and the `Implemented` status are the lead's, outside these tasks. Run `make check`
before the pull request.

**Parallelism.** T1 and T2 touch disjoint files and run in parallel, each in its own
`vivarcdi-implementer` worktree from the same base commit: T1 owns `installer/vivarcdi/cli.py`,
`installer/vivarcdi/commands.py` and `tests/installer/test_commands.py`; T2 owns
`packaging/homebrew/templates/vivarcdi.rb` and `tests/packaging/test_cask.py`. T3 (docs, lead) runs
once T2 is merged, because it describes the new cask behavior. T4 is last.

- [x] **T1. Add the `--if-installed` option to `install`.** Files:
  `installer/vivarcdi/cli.py` (`parse_arguments` install subparser, `main` sets
  `context.if_installed`), `installer/vivarcdi/commands.py` (`InstallerContext.if_installed`,
  `InstallCommand._carries_vivarcdi`, the early return in `execute` before the conflict,
  no-Vivaldi and downgrade checks), `tests/installer/test_commands.py` (`deploy_version` helper in
  `MacOSCommandsTest`, the two AC tests and the app-mode supporting test). Satisfies FR-3, FR-4,
  FR-7; AC-4 and AC-5. Done when these tests pass:
  - `test_if_installed_changes_nothing_on_a_fresh_machine`: an unpatched Vivaldi and a machine with
    no Vivaldi both return 0, leave `window.html` unchanged, create no `vivarcdi/` payload and no
    staged `installer/`, and print nothing.
  - `test_if_installed_updates_an_installed_vivaldi`: after a first install and an old payload
    version, the flag re-applies the running version and calls `launchctl bootstrap`.
  - `test_if_installed_registers_the_app_executable_in_app_mode` (supporting, not an AC):
    `MacAppMode(Path("/Applications/VivArcDi.app/Contents/MacOS/VivArcDi"))` writes that path as
    the plist's `ProgramArguments[0]`.
  - The existing `test_install_*` tests keep passing; without the flag the flow is unchanged.

- [x] **T2. Render the cask with the `installer` step and `postflight_steps`.** Files:
  `packaging/homebrew/templates/vivarcdi.rb` (the `installer` stanza, the `postflight_steps` block,
  the caveats), `tests/packaging/test_cask.py` (`_installer_block`, `_postflight_steps_block`, the
  three cask tests, replacing the old caveat test). Satisfies FR-1, FR-2, FR-5, FR-6, NFR-4; AC-1,
  AC-2, AC-3, AC-6. Done when these tests pass:
  - `test_cask_postflight_clears_the_quarantine`: the `postflight_steps` block runs
    `/usr/bin/xattr` with `-dr`, `com.apple.quarantine`, `{{appdir}}/VivArcDi.app` and
    `must_succeed: false`.
  - `test_cask_installer_applies_the_update_when_installed`: the `installer` step runs
    `#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi` with
    `["install", "--if-installed", "--no-theme", "--quiet"]` and `must_succeed: false`, and never
    `#{appdir}`.
  - `test_cask_steps_cannot_fail_the_upgrade`: every `must_succeed:` is `false`, and the cask has no
    `must_succeed: true`, `system_command`, `raise` or `abort`.
  - `test_cask_caveats_explain_the_automatic_update`: the caveats name `brew upgrade`, the payload
    applied without opening the app, `App Management` and `after each update`, keep the Uninstall
    text and `--zap`, and no longer say `Open Anyway`.
  - `test_rendered_cask_is_valid_ruby` still passes; `ruby -c` and `brew style` on the rendered file
    report no problem.

- [x] **T3. Update the user-facing Homebrew text, owned by the lead.** Files: `README.md` (the
  macOS first-open step 4 and the "Good to know" bullet that says Homebrew keeps the quarantine, the
  Homebrew section and the update section), `docs/manual/getting-started.md` (the Open Anyway step).
  Remove the Homebrew Open Anyway step, say that `brew upgrade` applies the new payload by itself,
  and keep App Management after each update. Runs after T2. Done when the text matches the caveats
  and `make check` passes.

- [x] **T4. Write the manual verification checklist for Tore, in Italian, from AC-7**
  (`brew-upgrade-applies/verifica-aggiornamento-brew.md` in the project files): with an older
  VivArcDi installed and Vivaldi running the old payload, run `brew upgrade --cask vivarcdi`, restart
  Vivaldi and confirm the new version is installed without opening the app, then open the app and
  confirm it starts and asks for App Management. Restore Vivaldi afterwards. Written on 2026-12-03
  in `~/Desktop/sonde-vivarci/086-brew-upgrade/verifica-aggiornamento-brew.md`.

## Amendment of 2026-12-03 (issue #375)

The 0.80.1 cask cleared the quarantine in `postflight_steps` only. Homebrew runs the `installer`
artifact first, the staged bundle is quarantined, macOS kills it at launch, and `must_succeed: false`
hides the kill: a real `brew upgrade` installed the app and left the payload at the old version. T5
adds the preflight step; T6 is the lead's release and verification.

- [x] **T5. Clear the quarantine on the staged bundle before the installer runs.** Red first in
  `tests/packaging/test_cask.py`:
  `test_cask_preflight_clears_the_staged_quarantine` (the `preflight_steps` block runs `/usr/bin/xattr`
  with `-dr`, `com.apple.quarantine`, `{{staged_path}}/VivArcDi.app` and `must_succeed: false`), plus
  `test_cask_steps_cannot_fail_the_upgrade` extended to the three steps. Then
  `packaging/homebrew/templates/vivarcdi.rb` gains the `preflight_steps` block and keeps
  `postflight_steps`, and `tests/packaging/test_cask.py` gains `_preflight_steps_block()`. Satisfies
  FR-8; AC-3, AC-8. Done when the cask tests pass, `ruby -c` and `brew style` on the rendered file
  report no problem, and `package.json` and `installer/vivarcdi/__init__.py` say 0.80.2. Done on
  2026-12-03 (PR #377, merge `439602fd`): 10 cask tests pass, `ruby -c` and `brew style` on Homebrew
  7.0.19 report no problem, the version is 0.80.2.
- [x] **T6. Release and verify (lead).** After the merge, let the release workflow publish 0.80.2,
  then run `brew upgrade --cask vivarcdi` from 0.80.1 on a Mac whose app was never approved in
  Gatekeeper: the payload is the new version without opening the app and the app opens (AC-7). Then
  close #371 and #375 and tick T5 and T6. Done on 2026-12-03 with 0.80.2 on macOS 27.0.1 (26A434),
  Homebrew 7.0.19: the upgrade moved the cask and the app from 0.80.1 to 0.80.2 and Vivaldi's
  `build.json` from 0.80.1 to 0.80.2 without opening the app, the installed app has no
  `com.apple.quarantine`, `VivArcDi status` reports `patched, up to date (0.80.2)`, and the agent runs
  `/opt/homebrew/Caskroom/vivarcdi/0.80.2/VivArcDi.app/Contents/MacOS/VivArcDi`, a symlink to
  `/Applications`. AC-7 passes.
