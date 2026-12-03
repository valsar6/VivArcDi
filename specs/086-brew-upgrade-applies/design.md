# 086 brew upgrade applies the new payload: design

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-03 |

Written only after the spec is `Approved`. It says **how**; the spec says **what**.

## Approach

Two pieces, in two places:

1. **The cask** (`packaging/homebrew/templates/vivarcdi.rb`): an `installer` step runs the new
   bundle's installer from the staged copy, and a `postflight_steps` step removes the quarantine
   attribute from the installed bundle. `cask.py`, the renderer, is unchanged.
2. **The installer** (`installer/vivarcdi/`): a new `--if-installed` flag on `install` that returns
   before touching anything when no Vivaldi build carries VivArcDi.

The spec first named a Ruby `postflight` block. Homebrew 7 changed two things that make that block
unusable, measured on 7.0.18 and its current `main`:

- `brew style` rejects it. `Library/Homebrew/rubocops/cask/install_steps.rb` (present since 7.0.0,
  enabled in `Library/Homebrew/.rubocop.yml`) reports `Cask/InstallSteps: Casks must use
  postflight_steps instead of postflight` for any `postflight do` block. Suppressing the cop is not
  allowed: `Style/DisableCopsWithinSourceCodeDirective` rejects `# rubocop:disable`.
- `postflight_steps` runs its commands in the cask sandbox. The child starts with a temporary `HOME`
  (`Library/Homebrew/cask/artifact/abstract_artifact.rb:233-264`) and the profile denies
  `file-write-mode` (`Library/Homebrew/extend/os/mac/sandbox.rb`, `SEATBELT_ERB`), so
  `shutil.copytree` — which `PayloadDeployer.deploy` uses (`installer/vivarcdi/payload.py:29-44`) —
  fails with `PermissionError`. The installer cannot run there.

The `installer` artifact is the one mechanism that passes `brew style` and runs outside the sandbox:
`Cask::Artifact::Installer#install_phase` calls `command.run!` in the Homebrew parent
(`Library/Homebrew/cask/artifact/installer.rb:28-48`), with the real `HOME` and launchd available.
The spec was amended on 2026-12-03 for this (FR-1, FR-2, AC-1 to AC-3, and the amendment to 017).

### The cask (`packaging/homebrew/templates/vivarcdi.rb`)

The template keeps `@VERSION@`, `@SHA256@` and `@LAUNCHD_LABEL@`; no renderer change is needed. The
new stanzas, in this order, render to valid Ruby and pass `brew style` with zero offenses:

```ruby
  app "VivArcDi.app"
  installer script: {
    executable:   "#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi",
    args:         ["install", "--if-installed", "--no-theme", "--quiet"],
    must_succeed: false,
  }

  preflight_steps do
    run "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "{{staged_path}}/VivArcDi.app"], must_succeed: false
  end

  postflight_steps do
    run "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "{{appdir}}/VivArcDi.app"], must_succeed: false
  end
```

**Why `staged_path` and not `appdir`.** Artifacts run in `sort_order`, not in file order
(`Library/Homebrew/cask/artifact/abstract_artifact.rb:80-134`): `Installer` is index 5, `App` index 7,
`PostflightSteps` index 12. On an upgrade the old bundle is uninstalled first, so `/Applications` holds
no `VivArcDi.app` while the `installer` step runs. The new bundle exists only in the cask's
`staged_path` at that moment. `staged_path_join_executable` accepts an absolute path
(`abstract_artifact.rb:60-75`), so `"#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi"` runs.

**Why the hook still finds the app.** `Cask::Artifact::Moved#move` renames the bundle to
`appdir/VivArcDi.app`, then `post_move` runs `FileUtils.ln_sf target, source`
(`Library/Homebrew/cask/artifact/moved.rb:177-178`): the staged path becomes a symlink to the installed
bundle. The launchd agent the installer registers with `sys.executable` (the staged path, because
`MacAppMode` uses `Path(sys.executable)`) therefore resolves to `appdir` after the move. The next cask
run registers the agent with the next staged path; 084's repair at app start replaces it with the
running app's executable when the app is opened.

**Why a `preflight_steps` step and not only `postflight_steps`.** Homebrew quarantines what it
downloads: the `.dmg` carries `com.apple.quarantine`, and `Cask::Quarantine#inherit_user_approval!`
(`Library/Homebrew/cask/quarantine.rb`) carries the attribute onto the staged copy. macOS kills a
quarantined ad-hoc signed binary at launch, and `PreflightSteps` is the first artifact in
`sort_order` (`abstract_artifact.rb:80-90`), before `Installer`. Measured with the released 0.80.1
bundle: extracted from the dmg with the attribute present it exits 137 (SIGKILL) and prints nothing;
the same copy after `xattr -dr com.apple.quarantine` exits 0 and patches Vivaldi. `syspolicyd` logs
`Prompt shown` and `Adding Gatekeeper denial breadcrumb (open)` for the bundle id at that moment. The
0.80.1 cask had only `postflight_steps`, so the `installer` step ran on the quarantined bundle and
`must_succeed: false` hid the kill (issue #375). The steps sandbox allows writes under
`caskroom_path` (`install_steps.rb:52`), so the preflight step can clear the staged bundle; the
`postflight_steps` step stays, because it guarantees the installed app is never left quarantined.

**Why `postflight_steps` is sandboxed and only `{{appdir}}` works there.** `PostflightSteps` runs after
`App` (index 12 against 7), so `{{appdir}}/VivArcDi.app` is the installed bundle. `run_steps`
(`Library/Homebrew/cask/artifact/install_steps.rb:40-99`) creates the sandbox, allows writes to
`cask.config.appdir` (`/Applications`) and expands the `{{appdir}}` content token at install time
(`Library/Homebrew/install_steps.rb:63-66,1449-1480`). `xattr` needs no `HOME` and writes only under
`/Applications`, so the step is permitted; `#{}` Ruby interpolation is not accepted inside a steps
block, and `{{appdir}}` is. `xattr -dr com.apple.quarantine` exits 0 and prints nothing when the
attribute is absent, measured on macOS 27.

**Why the installer is not in the steps block.** The temporary `HOME` would put `data_dir` and the
launchd plist in a directory Homebrew deletes, and the profile's `file-write-mode` denial breaks the
payload copy. The `installer` step has neither problem.

**Non-fatal.** `read_script_arguments` accepts `must_succeed`
(`abstract_artifact.rb:159-194`). `SystemCommand#run!` with `must_succeed: false` returns a failed
result instead of raising (`Library/Homebrew/system_command.rb:272-301`), and a missing executable
exits 127 through `exec3` (`system_command.rb:538-583`) and is non-fatal too. `print_stdout: true` is
forced for `installer` scripts and `print_stderr` defaults to true, so the installer's `error:` lines
reach the user; FR-5 holds.

**Caveats.** The block becomes:

```text
The first time, open VivArcDi from Applications and click Install.

brew upgrade applies the new VivArcDi by itself, so the features are there without opening the
app. macOS asks for the App Management permission again after each update, because the app is
ad-hoc signed. If VivArcDi says macOS did not let it change Vivaldi, turn VivArcDi on in System
Settings > Privacy & Security > App Management and click Try again.

Before you run brew uninstall, click Uninstall in the VivArcDi app, so that Vivaldi is restored and
the background agent is removed. brew uninstall removes only the app; add --zap to remove the agent
and the logs too.
```

The `zap` block and `depends_on :macos` are unchanged. The old caveat test is replaced by
`test_cask_caveats_explain_the_automatic_update` (017/AC-3 as amended).

### The `--if-installed` option (`cli.py`, `commands.py`)

`parse_arguments` adds the flag to the `install` subparser, so every platform accepts it (FR-7):

```python
subparser.add_argument(
    "--if-installed", action="store_true", help="do nothing when no Vivaldi build carries VivArcDi"
)
```

`InstallerContext` gains `if_installed: bool = False`, and `main` sets
`context.if_installed = getattr(arguments, "if_installed", False)`.

`InstallCommand.execute` finds the builds once, decides before any side effect, then runs today's
flow unchanged:

```python
def execute(self, context: InstallerContext) -> int:
    report = context.reporter
    found = context.platform.find_installations()
    if context.if_installed and not self._carries_vivarcdi(context, found):
        return 0
    conflict = context.ownership.conflict()
    if conflict:
        report.error(conflict)
        return 1
    if not found:
        report.error(f"No Vivaldi installation found on {context.platform.name}")
        return 1
    refusal = self._downgrade(context, found)
    if refusal:
        report.error(refusal)
        return 1
    if context.takeover.run():
        report.info("Took over the command line installation")
    context.stager.stage()
    for installation in found:
        context.installations.apply(installation)
        report.info(f"Patched {installation.label}")
    try:
        context.hook.install(context.reapply_command)
    except HookRegistrationError as error:
        report.error(str(error))
        return 1
    context.ownership.claim()
    report.info(f"Registered {context.hook.describe()}")
    self._offer_theme(context)
    report.info("Restart Vivaldi to load VivArcDi.")
    return 0

@staticmethod
def _carries_vivarcdi(context: InstallerContext, found: list) -> bool:
    return any(
        context.installations.state(installation).patched
        or context.installations.deployed_version(installation) is not None
        for installation in found
    )
```

`state(...).patched` reads the `window.html` marker and `deployed_version(...)` reads the payload's
`build.json` (`installer/vivarcdi/patching.py:51-62`, `installer/vivarcdi/payload.py:56-62`). Either
one means the build carries VivArcDi, which covers a Vivaldi update that replaced `window.html` but
left the payload directory behind. The only change to the existing order is that `find_installations`
runs before the conflict check; with `--if-installed` off, the behavior is identical.

**Exit codes and output.** No carrying build: nothing is written and the code is 0 (FR-3); nothing is
printed, even without `--quiet`. A carrying build follows the install flow: 0 on success, 1 on a
conflict, no Vivaldi, a refused downgrade or a failed hook registration (FR-4, FR-5). Failures go
through `Reporter.error`/`warn` (`installer/vivarcdi/reporter.py:20-26`), which `--quiet` keeps.

**Interactions.**

- `--allow-downgrade`: unchanged. The cask never passes it. If another channel installed a newer
  VivArcDi, `_downgrade` refuses, `MacAppMode.offers_downgrade` is `False`, the installer prints the
  refusal and exits 1, and the cask still succeeds (045 no downgrade).
- Ownership and takeover: app mode uses `PackageOwnership` with owner `app`, whose `conflict()` is
  `None`; `claim()` writes `app` into the `managed-by` marker in
  `~/Library/Application Support/VivArcDi`. `MacOSTakeover` removes a launchd agent that runs another
  executable, the Terminal handoff script and the staged `dist`/`installer` copy
  (`installer/vivarcdi/takeover.py:33-81`), so a command-line install becomes app-managed (084 Q-2,
  spec US-4).
- Hook install: `LaunchAgentHook.install` writes the plist and `launchctl bootstrap`s it
  (`installer/vivarcdi/hooks.py:109-126`); a failure exits 1. The plist runs the app executable in
  `reapply` mode, as 084 describes.
- `reapply`: untouched.
- Debian: the flag is parsed on every platform; on Debian a carrying build is patched by the install
  flow and `AptHook` registers the hook, and a fresh machine returns 0. The package manager and
  trigger are not changed (NFR-2).

**App mode and the window.** `packaging/macos/app_main.py:25-37` maps
`install --if-installed --no-theme --quiet` to `--mode app install ...`; `InstallCommand` never opens
the window (`WindowCommand` does), so the cask run needs no display. `--no-theme` gives
`THEME_NEVER` (`installer/vivarcdi/cli.py:127-132`), so the theme question is never asked; the theme
service is not touched.

## Components

| Class or file | Responsibility | Change |
|---|---|---|
| `packaging/homebrew/templates/vivarcdi.rb` | The cask text | `installer` step, `preflight_steps`, `postflight_steps`, caveats |
| `packaging/homebrew/cask.py` | Renders the placeholders | Unchanged |
| `installer/vivarcdi/cli.py` | `--if-installed` flag, `context.if_installed` | Changed |
| `installer/vivarcdi/commands.py` | `InstallerContext.if_installed`, `InstallCommand` detection | Changed |
| `tests/packaging/test_cask.py` | Cask tests | Changed |
| `tests/installer/test_commands.py` | `--if-installed` tests | Changed |
| `README.md`, `docs/manual/getting-started.md` | Homebrew Open Anyway and update text | Lead task |

No new file in the payload, the installer package or `packaging/`.

## Tests

Every `auto:` test keeps the name of its criterion verbatim.

| AC | Test | File | Asserts |
|---|---|---|---|
| 1 | `test_cask_postflight_clears_the_quarantine` | `tests/packaging/test_cask.py` | The `postflight_steps` block runs `/usr/bin/xattr` with `-dr`, `com.apple.quarantine` and `{{appdir}}/VivArcDi.app`, and `must_succeed: false` |
| 2 | `test_cask_installer_applies_the_update_when_installed` | `tests/packaging/test_cask.py` | The `installer` step runs `#{staged_path}/VivArcDi.app/Contents/MacOS/VivArcDi` with `["install", "--if-installed", "--no-theme", "--quiet"]` and `must_succeed: false`; it does not use `#{appdir}` |
| 3 | `test_cask_steps_cannot_fail_the_upgrade` | `tests/packaging/test_cask.py` | Every `must_succeed:` is `false` across the three steps; no `must_succeed: true`, no `system_command`, no `raise`/`abort` |
| 8 | `test_cask_preflight_clears_the_staged_quarantine` | `tests/packaging/test_cask.py` | The `preflight_steps` block runs `/usr/bin/xattr` with `-dr`, `com.apple.quarantine`, `{{staged_path}}/VivArcDi.app` and `must_succeed: false` |
| 4 | `test_if_installed_changes_nothing_on_a_fresh_machine` | `tests/installer/test_commands.py` | An unpatched build and a machine with no Vivaldi both exit 0, patch nothing, stage nothing and print nothing |
| 5 | `test_if_installed_updates_an_installed_vivaldi` | `tests/installer/test_commands.py` | A patched build with an old payload gets the running version and a `launchctl bootstrap` |
| 6 | `test_cask_caveats_explain_the_automatic_update` | `tests/packaging/test_cask.py` | The caveats name `brew upgrade`, the payload applied without opening the app, `App Management` and `after each update`, and keep the Uninstall text; no `Open Anyway` |
| 7 | manual | – | Tore: `brew upgrade --cask vivarcdi`, restart Vivaldi, the new version is installed without opening the app, and the app opens |

`tests/packaging/test_cask.py` keeps `CaskCase`, `_zap_block` and `test_rendered_cask_is_valid_ruby`.
It gains three region helpers, `_installer_block()` (`"installer script: {"` up to the closing `}`),
`_preflight_steps_block()` (`preflight_steps do` up to the closing `end`) and
`_postflight_steps_block()` (`postflight_steps do` up to the closing `end` before `zap`), and compares
with `" ".join(region.split())` so the alignment spaces do not matter. The old caveat test
is replaced, not kept.

`tests/installer/test_commands.py` adds to `MacOSCommandsTest` a `deploy_version(version)` helper
(the one `CommandsTest` already has) and the two AC tests. For AC-5, install once, set the payload to
an old version with a non-zero `launchctl print`, then run with `context.if_installed = True` and
assert `deployed_version() == __version__`, a `bootstrap` call and the plist's `ProgramArguments[0]`.
A supporting test, not tied to an AC, builds an app-mode context with
`MacAppMode(Path("/Applications/VivArcDi.app/Contents/MacOS/VivArcDi"))` and asserts the plist runs
that executable; 084 already proves the app-mode repair.

## Vivaldi interface

Not touched: no selector, no payload change and no loader change.

## Configuration

None in `config.json`. No new secret, no new dependency and no new permission (NFR-3). `xattr` ships
with macOS; the installer runs as the invoking user and needs no root.

## Risks

- **The installer runs before the app is moved.** The hook records the staged path; `Moved#post_move`
  turns that path into a symlink to `appdir`, so it resolves after the move. If `brew cleanup` removes
  the current Caskroom version, or an upgrade is interrupted between the two artifacts, the agent
  dangles until the app is opened and 084's repair rewrites it. Accepted.
- **App Management is granted again after each update.** The cask-run installer is the new ad-hoc
  signed binary; if macOS denies the write, it prints `error: ...`, exits 1, the cask still succeeds,
  and the app's Try again path of 016 remains. The manual check covers this.
- **The `installer` stanza is not a `postflight`.** Homebrew may change that artifact; it is the only
  style-clean way to run outside the cask sandbox today. `brew audit` is not run in CI (017 design).
- **A quarantine failure is silent, and the tests cannot see it.** 0.80.1 shipped without the
  preflight step: Gatekeeper killed the installer at launch, `must_succeed: false` hid it, and `brew
  upgrade` reported success while the payload stayed old (issue #375). The `auto:` tests only read the
  rendered cask text, so a real `brew upgrade` on a machine whose app was never approved in Gatekeeper
  is the only proof, and it has to be repeated after every cask change (AC-7).
- **A sandboxed step failure is non-fatal.** A `preflight_steps` or `postflight_steps` failure prints
  a warning and `brew upgrade` still succeeds by design, so a denial there leaves the bundle
  quarantined and the `installer` step dead; the manual check catches it.
- **A fresh machine still needs the app.** `--if-installed` returns 0, so the user opens the app and
  clicks Install as US-3 describes.
