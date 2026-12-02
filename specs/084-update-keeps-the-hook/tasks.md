# 084 Updates keep the hook registered: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, test first, small and independently reviewable. Write the named tests before the code of
each task, and call the task done when they pass. Branch `fix/update-keeps-the-hook`, next patch
version, `make check` green before the pull request (NFR-5). The spec and this pair of documents are
already on `docs/084-update-keeps-the-hook`; the implementation branch starts from the commit that
contains them.

**Parallelism.** T1 runs alone first: T2 and T3 build on the API it adds (`is_loaded`,
`HookRegistrationError`, the fake runner keys). After T1, T2 and T3 run in parallel, each in its own
`vivarcdi-implementer` worktree from T1's commit: T2 owns `commands.py` and `test_commands.py`, T3
owns `presenter.py` and `test_window.py`, and the files are disjoint. T4 does not depend on T1 or on
either of them (it touches only `packaging/homebrew/templates/vivarcdi.rb` and
`tests/packaging/test_cask.py`) and runs in parallel with T2 and T3 from the same base commit. T5
(docs and version, lead) runs once T2, T3 and T4 are integrated. T6 is last.

- [ ] **T1. Add the launchd state query and the checked registration.** Files: `installer/vivarcdi/hooks.py`
  (`UpdateHook.is_loaded`, `LaunchAgentHook.is_loaded`, `_launchctl`, `refresh`, `_unload`,
  `remove`, `install`), `installer/vivarcdi/errors.py` (`HookRegistrationError`),
  `installer/vivarcdi/system.py` (`CommandRunner.run(timeout=None)`, timeout as
  `CommandResult(124, …)`), `tests/installer/support.py` (`FakeRunner` two-word keys and the
  `timeout` keyword), `tests/installer/test_hooks.py`. Satisfies FR-1, FR-2, FR-4, NFR-1, NFR-4;
  prepares AC-1 to AC-5 and AC-10. Done when these tests pass:
  - `test_install_raises_when_launchctl_does_not_load_the_agent`: a non-zero `launchctl bootstrap`
    raises `HookRegistrationError` naming the exit code and the output, and the plist stays.
  - `test_refresh_registers_an_agent_that_runs_another_executable`: a loaded plist whose
    `ProgramArguments` differ is rewritten and bootstrapped.
  - `test_refresh_registers_a_missing_agent` and `test_refresh_registers_an_agent_launchd_forgot`:
    a missing plist and a failing `launchctl print` both bootstrap.
  - `test_refresh_leaves_a_loaded_agent_alone`: a loaded plist with the same command does nothing.
  - `test_remove_boots_out_a_loaded_agent_without_a_plist`: `bootout gui/<uid>/<label>` runs when
    only launchd knows the label, and `remove` succeeds.
  - `test_a_wedged_launchctl_times_out_and_is_not_loaded`: with `subprocess.run` patched to raise
    `TimeoutExpired`, `CommandRunner.run(..., timeout=5)` returns `CommandResult(124, …)`; a fake
    result of 124 makes `is_loaded` `False`, and nothing raises.
  - The existing `test_install_writes_plist_and_bootstraps` and
    `test_remove_unloads_and_deletes` still pass, with `LaunchAgentHookTest.setUp` setting
    `launchctl print` to a non-zero result; `test_reinstall_unloads_the_previous_agent_first` now
    expects the leading `launchctl print` and then `bootstrap, bootout, bootstrap`.

- [ ] **T2. Report a failed install and name the three status states.** Files:
  `installer/vivarcdi/commands.py` (`InstallCommand.execute`, `StatusCommand._hook_status`),
  `tests/installer/test_commands.py` (a macOS command case with `make_macos_vivaldi` and a fake
  runner). Depends on T1 and runs after it. Satisfies FR-4, FR-5; AC-4 to AC-8. Done when these
  tests pass:
  - `test_install_registers_the_agent_with_launchd`: exits 0, calls
    `["launchctl", "bootstrap", "gui/<uid>", <plist>]`, prints `Registered launchd agent`.
  - `test_install_reports_a_failed_agent_registration`: exits 1, prints the `launchctl bootstrap
    failed` error, and prints no `Registered`.
  - `test_status_reports_an_agent_launchd_loaded`: plist plus a successful `print` gives
    `Update hook: active`, exit 0.
  - `test_status_reports_an_agent_launchd_does_not_know`: plist plus a failed `print` gives
    `Update hook: present but not loaded`, not `active`, exit 0.
  - `test_status_reports_no_agent`: no plist gives `Update hook: not installed`, exit 0, and no
    `launchctl` call.
  - The existing Debian `test_status_reports_each_state` still prints `Update hook: active`.

- [ ] **T3. Repair the agent on every app start.** Files:
  `installer/vivarcdi/window/presenter.py` (`_register_hook_again`, `AGENT_NOT_REGISTERED`),
  `tests/installer/test_window.py` (macOS app cases, and the `QuitConfirmationTest` runner
  replacement must accept the `timeout` keyword). Depends on T1 and runs in parallel with T2 and T4
  from T1's commit (disjoint files). Satisfies FR-2, FR-3, FR-7; AC-1 to AC-3, AC-9, AC-10. Done
  when these tests pass:
  - `test_opening_the_window_registers_a_missing_agent`: no plist; `prepare` writes it with the app
    executable first in `ProgramArguments` and bootstraps it.
  - `test_opening_the_window_registers_an_agent_launchd_forgot`: right plist, failing `print`;
    `prepare` bootstraps.
  - `test_opening_the_window_leaves_a_loaded_agent_alone`: loaded right plist; no `bootstrap` and no
    `bootout`.
  - `test_the_window_reports_a_failed_agent_registration`: a failing `bootstrap` leaves
    "could not register its background agent … Press Show log" in the first state, and the
    `HookRegistrationError` traceback in `logs/vivarcdi.log`.
  - `test_opening_the_window_repairs_a_command_line_install`: a command-line install (patched
    Vivaldi, no `managed-by` marker) whose plist the cask removed gets it back with the app
    executable and is bootstrapped.
  - The existing `test_a_package_build_with_no_patch_and_no_payload_needs_reapplying` and the
    Debian window tests still pass, because `PackageTriggerHook.refresh` returns `False`.

- [ ] **T4. Move the cask's agent removal to `zap`.** Files:
  `packaging/homebrew/templates/vivarcdi.rb`, `tests/packaging/test_cask.py`. Independent of T1 to
  T3 and runs in parallel with them from the same base (disjoint files). Satisfies FR-6; AC-11 and
  the amended 017/AC-2. Done when these tests pass:
  - `test_cask_keeps_the_agent_across_upgrades`: the cask has no `launchctl:` or `delete:` outside
    `zap`, and the label and `~/Library/LaunchAgents/<label>.plist` are under `zap`.
  - `test_cask_zap_removes_agent_and_keeps_backups` (renamed from
    `test_cask_uninstall_removes_agent_and_keeps_backups`): `zap` carries `launchctl: "<label>"`, the
    plist deletion, the logs and the marker; never the backups; `uninstall` carries none of them.
  - `test_cask_caveats_explain_gatekeeper_and_app_management` still passes, and the last caveat says
    `brew uninstall` leaves the agent and `--zap` removes it.

- [ ] **T5. Docs and version, owned by the lead.** Files: `README.md` (the Homebrew Uninstall row and
  section: click Uninstall in the app, then `brew uninstall --cask vivarcdi`, add `--zap` to remove
  the agent and the logs; the `installer status` line names `present but not loaded`),
  `docs/package-managers-setup.md` if it repeats the old cask behavior, `package.json`,
  `package-lock.json`, `installer/vivarcdi/__init__.py` (patch bump, read on `main` right before
  bumping). Runs after T2, T3 and T4 are integrated. Satisfies FR-6, NFR-5 for the user-facing text.
  Done when `make check` passes.

- [ ] **T6. Write the manual verification checklist for Tore, in Italian, from AC-12**
  (`update-keeps-the-hook/verifica-aggiornamento-hook.md` in the project files): upgrade with
  `brew upgrade --cask vivarcdi`, check `launchctl list | grep io.github.valsar6.vivarcdi.reapply`,
  open the app, run `installer status` and read `Update hook: active`, then restore Vivaldi.
