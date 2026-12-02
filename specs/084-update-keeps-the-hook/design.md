# 084 Updates keep the hook registered: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-02 |

Written only after the spec is `Approved`. It says **how**; the spec says **what**.

## Approach

Four changes, all in the installer and the cask:

1. **A launchd state query** in `LaunchAgentHook`, so "installed" and "loaded by launchd" become two
   different questions.
2. **A checked registration**: `install` reads the `launchctl bootstrap` result and raises instead of
   leaving a plist that launchd never loaded.
3. **A repair on every app start** that covers every VivArcDi install, including a command-line one
   with no `managed-by` marker.
4. **The cask moves removal to `zap`**, so an upgrade and a plain `brew uninstall` keep the agent.

The Debian side (`AptHook`, `PackageTriggerHook`, the dpkg trigger) is not touched: its `is_loaded`
defaults to `is_installed` and its `refresh` still returns `False`.

No `live:` check exists: the lab runs a throwaway Vivaldi copy and registers no launchd agent, so the
behavior is proved by unit tests against a fake runner and by one manual step (AC-12). The fake needs
no real `launchctl` (NFR-1).

### The launchd state query (`hooks.py`, `system.py`)

`UpdateHook` gains a default so Debian keeps working unchanged:

```python
def is_loaded(self) -> bool:
    """True when the system has the hook loaded. The file alone is not enough."""
    return self.is_installed()
```

`LaunchAgentHook` overrides it with `launchctl print`:

```python
LAUNCHCTL_TIMEOUT_SECONDS = 5

def is_loaded(self) -> bool:
    return self._launchctl("print", f"{self._domain}/{self.LABEL}").ok

def _launchctl(self, *arguments: str) -> CommandResult:
    return self._runner.run(["launchctl", *arguments], timeout=self.LAUNCHCTL_TIMEOUT_SECONDS)
```

**What counts as loaded.** Only the return code: 0 means launchd knows the label, anything else
(including 127 when `launchctl` is absent, and 124 on a timeout) means it does not. No output is
parsed, so the result does not depend on the macOS version or the locale. The executable launchd runs
is the plist's `ProgramArguments`, which is what `install` bootstrapped: the app always writes the
plist and bootstraps in the same call (016 design), and the cask deletes or keeps the plist whole.

**The repair**, in `refresh`:

```python
def refresh(self, command: list[str]) -> bool:
    if self._path.exists() and self._registered_command() == command and self.is_loaded():
        return False
    self.install(command)
    return True
```

| Plist | `launchctl print` | `ProgramArguments` | Action |
|---|---|---|---|
| missing | not called | – | `install` (AC-1) |
| present | non-zero | any | `install` (AC-2) |
| present | 0 | another command | `install` (FR-2, "runs another executable") |
| present | 0 | the app's command | leave alone (AC-3) |

`refresh` does not query launchd when the plist is missing: it goes straight to `install`, which asks
once whether a stale service is loaded before bootstrapping it (the `_unload` below).

**Unloading when the plist is already gone.** `_unload` boots out by service target instead of by
path:

```python
def _unload(self) -> None:
    if self._path.exists():
        self._launchctl("bootout", self._domain, str(self._path))
    elif self.is_loaded():
        self._launchctl("bootout", f"{self._domain}/{self.LABEL}")
```

`remove` then deletes the plist even when only launchd knows the label:

```python
def remove(self) -> None:
    self._unload()
    self._path.unlink(missing_ok=True)
```

A `bootout` that fails is ignored, as today: a service that is already gone is not an error. This
covers the case the cask produces, where the plist was removed by hand or by an older cask and the
loaded service is still in the domain.

**The timeout.** `CommandRunner.run` gains an optional `timeout` (a keyword, default `None`) and
returns `CommandResult(124, "", "timed out after <n> s")` on `subprocess.TimeoutExpired`. It still
never raises. The 5 s bound is what keeps NFR-4 true: a wedged `launchctl` delays the first window
by at most 5 s and is then reported like any other failure. The shared test fake accepts the keyword
and ignores it.

### A checked registration (`hooks.py`, `commands.py`, `errors.py`)

`install` keeps writing the plist and bootstrapping, then reads the result:

```python
result = self._launchctl("bootstrap", self._domain, str(self._path))
if not result.ok:
    raise HookRegistrationError(
        f"launchctl bootstrap failed (exit code {result.returncode}): {result.stderr.strip() or 'no error output'}"
    )
```

New error, a `VivArcDiError` so both front ends already know how to report it:

```python
class HookRegistrationError(VivArcDiError):
    """launchd did not load the update agent, so it will not reapply VivArcDi after a Vivaldi update."""
```

`InstallCommand.execute` wraps the two lines (`commands.py:104-106`):

```python
try:
    context.hook.install(context.reapply_command)
except HookRegistrationError as error:
    report.error(str(error))
    return 1
context.ownership.claim()
report.info(f"Registered {context.hook.describe()}")
```

So a failed registration exits 1 and never prints `Registered launchd agent …` (AC-5). In the app
mode, where `install` writes the `managed-by` marker, it returns before `ownership.claim()`, so the
app does not claim an install whose agent it could not register; the repair at the next app start
tries again (and Q-2 says it does not need the marker). The plist stays on disk on purpose: `status`
then reports `present but not loaded`, and the window can repair it, instead of hiding the problem as
a clean "not installed".

`AptHook.install` and `PackageTriggerHook.install` return normally, so Debian is unchanged.

### The repair on every app start (`presenter.py`, `ownership.py`)

`WindowPresenter._register_hook_again` (`presenter.py:173-179`) drops the ownership guard:

```python
def _register_hook_again(self) -> None:
    try:
        self._context.hook.refresh(self._context.reapply_command)
    except Exception as error:
        self._error_log.record(error)
        self._notice = Notice(AGENT_NOT_REGISTERED)
```

- `ownership.py` is not changed. `PackageOwnership.is_registered()` still answers "the `managed-by`
  marker says the app manages VivArcDi" and `StatusModel` still uses it for `needs_reapply`
  (`model.py:63`); it simply no longer gates the repair. Q-2 asks for the repair to cover an install
  the marker does not know, so the marker cannot be the gate.
- The app runs `MacAppMode`, whose hook is `LaunchAgentHook`. A command-line install writes the same
  `~/Library/LaunchAgents/<label>.plist`, so the same `refresh` covers it (AC-10) and replaces its
  staged-Python command with the app's executable.
- A first open with nothing installed also registers the agent (AC-1 is unconditional). `reapply` is
  a no-op when no build is patched (`commands.py:152-157`), and the Install button re-registers it, so
  this is harmless. It is recorded as a risk below.
- On Debian the mode's hook is `PackageTriggerHook`; `refresh` inherits the `False` of
  `UpdateHook.refresh`, so `prepare` changes nothing (NFR-2).
- `prepare` calls `_register_hook_again` before the first state. If `needs_reapply` is also set,
  `_explain_denied_reapply` replaces the notice; the registration failure stays in the log.
- `errorlog.py` is not changed: `record` still appends `[YYYY-MM-DD HH:MM:SS]<newline><traceback>` to
  `<data folder>/logs/vivarcdi.log`, and the **Show log** control of 016 opens it.

Window text, shown until the next action:

```text
VivArcDi could not register its background agent, so it will not reapply itself after a Vivaldi
update. Press Show log for the details.
```

The traceback of the `HookRegistrationError` (with the `launchctl` exit code and its output) is the
detail the message leaves out.

### `installer status` (`commands.py`)

`StatusCommand.execute` (`commands.py:211-227`) asks the hook, not the file:

```python
@staticmethod
def _hook_status(hook: UpdateHook) -> str:
    if not hook.is_installed():
        return "not installed"
    return "active" if hook.is_loaded() else "present but not loaded"
```

The line stays `Update hook: <status>`, and the command returns 0 in all three cases (Q-3). On
Debian `is_loaded` defaults to `is_installed`, so `AptHook` reports `active` when the apt hook file
exists and `not installed` otherwise, and `PackageTriggerHook` always reports `active`: the existing
Debian output is unchanged.

| Plist | launchd knows the label | Line | Exit | AC |
|---|---|---|---|---|
| present | yes | `Update hook: active` | 0 | 6 |
| present | no | `Update hook: present but not loaded` | 0 | 7 |
| missing | not asked | `Update hook: not installed` | 0 | 8 |

`is_loaded` is only called after `is_installed()`, so `status` never runs `launchctl` on a machine
with no plist.

### The cask (`packaging/homebrew/`)

The two removal keys move from `uninstall` to `zap`, and the now-empty `uninstall` block goes away:

```ruby
  zap launchctl: "@LAUNCHD_LABEL@",
      delete:    "~/Library/LaunchAgents/@LAUNCHD_LABEL@.plist",
      trash: [
        "~/Library/Application Support/VivArcDi/logs",
        "~/Library/Application Support/VivArcDi/managed-by",
        "~/Library/Application Support/VivArcDi/release-check.json",
      ]
```

`cask.py` and the `@LAUNCHD_LABEL@` replacement are unchanged. The last caveat paragraph becomes:

```text
Before you run brew uninstall, click Uninstall in the VivArcDi app, so that Vivaldi is restored and
the background agent is removed. brew uninstall removes only the app; add --zap to remove the agent
and the logs too.
```

The paragraph still contains "Before you run brew uninstall" and "click Uninstall in the VivArcDi
app", so 017/AC-3 keeps passing. `brew upgrade` and a plain `brew uninstall` no longer run any agent
removal. An upgrade runs the cask file already installed, so the first hop from a version with the old
`uninstall` block still removes the agent; the repair at the next app start restores it (AC-1/AC-2).

**Amendment of 017 (2026-12-02).** `spec.md` gets the "Amended by" header row, the new FR-3, the new
AC-2 with the renamed check `test_cask_zap_removes_agent_and_keeps_backups`, the Homebrew paragraph
and the Q3 answer. `design.md` gets the new cask snippet and the `zap` rule; `tasks.md` gets the
amendment note. No id is renumbered.

## Components

| Class or file | Responsibility | Change |
|---|---|---|
| `installer/vivarcdi/hooks.py` `UpdateHook.is_loaded` | Default "loaded" for Debian | New default |
| `installer/vivarcdi/hooks.py` `LaunchAgentHook` | `is_loaded`, `refresh`, `_unload`, `remove`, `install`, `_launchctl` | Query, repair, checked bootstrap, bootout by label |
| `installer/vivarcdi/system.py` `CommandRunner.run` | Optional `timeout`; timeout as `CommandResult(124, …)` | Extended, still never raises |
| `installer/vivarcdi/errors.py` `HookRegistrationError` | The failure the two front ends report | New |
| `installer/vivarcdi/commands.py` `InstallCommand.execute` | Report a failed registration, do not claim ownership | Changed |
| `installer/vivarcdi/commands.py` `StatusCommand` | Three hook states, exit 0 | Changed |
| `installer/vivarcdi/window/presenter.py` `WindowPresenter._register_hook_again` | Repair every install; show a failure | Changed |
| `installer/vivarcdi/ownership.py` `PackageOwnership` | Still the marker check; no longer gates the repair | Unchanged |
| `installer/vivarcdi/window/errorlog.py` `ErrorLog` | Tracebacks in `logs/vivarcdi.log` | Unchanged |
| `packaging/homebrew/templates/vivarcdi.rb` | Agent removal in `zap`, caveat text | Changed |
| `tests/installer/support.py` `FakeRunner` | Two-word keys (`launchctl print`, `launchctl bootstrap`) and the `timeout` keyword | Extended |

## Tests

Every `auto:` test keeps the name of its criterion verbatim.

| AC | Test | File | Asserts |
|---|---|---|---|
| 1 | `test_opening_the_window_registers_a_missing_agent` | `tests/installer/test_window.py` | With no plist, `prepare` writes it, `ProgramArguments` starts with the app executable, `launchctl bootstrap` is called |
| 2 | `test_opening_the_window_registers_an_agent_launchd_forgot` | `tests/installer/test_window.py` | A plist with the right command plus a failing `launchctl print` triggers `bootstrap` |
| 3 | `test_opening_the_window_leaves_a_loaded_agent_alone` | `tests/installer/test_window.py` | A loaded plist with the right command causes no `bootstrap` and no `bootout` |
| 4 | `test_install_registers_the_agent_with_launchd` | `tests/installer/test_commands.py` | `InstallCommand` exits 0, calls `bootstrap gui/<uid> <plist>` and prints `Registered launchd agent` |
| 5 | `test_install_reports_a_failed_agent_registration` | `tests/installer/test_commands.py` | A failing `bootstrap` exits 1, prints the `launchctl bootstrap failed` error, and prints no `Registered` |
| 6 | `test_status_reports_an_agent_launchd_loaded` | `tests/installer/test_commands.py` | Plist plus a successful `print` gives `Update hook: active`, exit 0 |
| 7 | `test_status_reports_an_agent_launchd_does_not_know` | `tests/installer/test_commands.py` | Plist plus a failing `print` gives `Update hook: present but not loaded`, not `active`, exit 0 |
| 8 | `test_status_reports_no_agent` | `tests/installer/test_commands.py` | No plist gives `Update hook: not installed`, exit 0, and no `launchctl` call |
| 9 | `test_the_window_reports_a_failed_agent_registration` | `tests/installer/test_window.py` | A failing `bootstrap` leaves the notice in the first state and the traceback in the log |
| 10 | `test_opening_the_window_repairs_a_command_line_install` | `tests/installer/test_window.py` | A command-line install with no `managed-by` marker and no plist (as after a cask upgrade) gets the plist back with the app executable and is bootstrapped |
| 11 | `test_cask_keeps_the_agent_across_upgrades` | `tests/packaging/test_cask.py` | No `launchctl:`/`delete:` on `uninstall`; the label and the plist are under `zap` |
| 12 | manual | – | Tore: `brew upgrade --cask vivarcdi`, open the app, `launchctl list \| grep io.github.valsar6.vivarcdi.reapply`, `installer status` says `active` |

The amended 017/AC-2 is `test_cask_zap_removes_agent_and_keeps_backups` in
`tests/packaging/test_cask.py`: `zap` carries `launchctl: "<label>"`, the `delete:` of the plist and
the logs, never the backups; `uninstall` carries none of them. It replaces
`test_cask_uninstall_removes_agent_and_keeps_backups`.

Supporting unit tests, not tied to an AC id:

| Test | File | Asserts |
|---|---|---|
| `test_install_raises_when_launchctl_does_not_load_the_agent` | `tests/installer/test_hooks.py` | `install` raises `HookRegistrationError` with the exit code and the output; the plist stays |
| `test_refresh_registers_an_agent_that_runs_another_executable` | `tests/installer/test_hooks.py` | A loaded plist with another command is rewritten |
| `test_remove_boots_out_a_loaded_agent_without_a_plist` | `tests/installer/test_hooks.py` | `remove` with no plist but a loaded label calls `bootout gui/<uid>/<label>` and succeeds |
| `test_a_wedged_launchctl_times_out_and_is_not_loaded` | `tests/installer/test_hooks.py` | `subprocess.run` patched to raise `TimeoutExpired` makes `CommandRunner.run(..., timeout=5)` return `CommandResult(124, …)`; a fake result of 124 makes `is_loaded` `False` |

`tests/installer/support.py` `FakeRunner` looks a response up by `" ".join(args[:2])` first and by
`args[0]` second, so one fake serves both `launchctl print` and `launchctl bootstrap`; its `run`
accepts and ignores the `timeout` keyword. `LaunchAgentHookTest.setUp` sets
`runner.responses["launchctl print"]` to a non-zero result, so a fresh install fetches no bootout;
`test_reinstall_unloads_the_previous_agent_first` expects the leading `launchctl print` of the first
install and keeps `bootstrap, bootout, bootstrap` after it. `tests/installer/test_window.py`
`QuitConfirmationTest` replaces `runner.run`; its replacement must accept the `timeout` keyword too.

The Mac command tests need a macOS platform with a fake runner and a fake Vivaldi build
(`make_macos_vivaldi`). `MacOSPlatform.update_hook` builds the hook with the default uid provider, so
those tests compare `gui/<os.getuid()>`; the hook unit tests construct `LaunchAgentHook` directly
with `uid_provider=lambda: 501` and compare `gui/501`. The status tests use `CommandLineMode`, which
builds the same `LaunchAgentHook` on macOS.

## Vivaldi interface

Not touched: no selector, no payload change and no loader change.

## Configuration

None in `config.json`. No new secret, no new dependency and no new permission (NFR-3).

## Risks

- **First app open registers the agent before Install.** AC-1 is unconditional and `reapply` is a
  no-op without a patched build; the Install button re-registers it. Accepted for the simplicity of
  "the app repairs whatever it finds".
- **A wedged `launchctl` costs up to 5 s.** The timeout bounds the pause and turns it into a reported
  failure; the window still opens (NFR-4).
- **The plist says one executable while launchd runs another.** This can only happen when someone
  edits the plist without booting it out; the installer always bootstraps right after writing. Not
  detected; accepted.
- **`brew uninstall` without the app's Uninstall leaves a loaded agent pointing at a removed app.**
  The caveat asks to click Uninstall first, 017 Q3 says the same, and `brew uninstall --zap` removes
  the agent. This is the trade the decision of 2026-12-02 makes to stop `brew upgrade` from breaking
  the hook.
- **The first upgrade from an older cask still removes the agent.** The launch-time repair covers it;
  the cask fix protects the upgrades after this release.
- **`launchctl print` on a non-loaded label** prints to stderr and exits non-zero; only the exit code
  is read, so its wording does not matter.
