# Advanced: command line installer

This is the way to install before 0.15.0, and it still works. It needs Python 3.9 or newer.
`install` stops with a message when the app or the package manages VivArcDi: use the app or the
package instead, or uninstall it first.

## Install

1. Install Vivaldi and make sure `python3 --version` works. On macOS, accept the offer to install the
   command line developer tools if it appears. On Debian run `sudo apt install git python3`.
2. Download VivArcDi (the `dist` branch holds the ready-to-install build, see
   [Release builds](#release-builds)):

   ```sh
   git clone -b dist https://github.com/valsar6/VivArcDi.git
   cd VivArcDi
   ```

3. Quit Vivaldi, then install:

   ```sh
   python3 installer install
   ```

   On Debian use `sudo python3 installer install`. On macOS do not use `sudo`: it does not help,
   and the update hook must be able to change Vivaldi as your user. If the installer stops with a
   permission error on macOS, it prints the steps:

   - **App Management.** macOS stops any program, even with `sudo`, from changing a signed app.
     Open System Settings > Privacy & Security > App Management, turn your terminal app on, quit
     it with Cmd+Q, reopen it and install again.
   - **Vivaldi belongs to another user**, often `root`. Only after allowing App Management, give it
     back to your user, then install again:

     ```sh
     sudo chown -R "$(whoami)" /Applications/Vivaldi.app
     ```

4. Open Vivaldi.

Check it with `python3 installer status`: it should list your Vivaldi as `patched, up to date` with
the VivArcDi version, the staged copy with the same version, and the update hook as `active` (or
`present but not loaded` when launchd has not loaded it, for example after an update).

## Update

From the `VivArcDi` folder (cloned from the `dist` branch):

```sh
git pull
python3 installer install
```

(with `sudo` on Debian), then restart Vivaldi.

## Uninstall

To remove VivArcDi, run `python3 installer uninstall` (with `sudo` on Debian) and restart Vivaldi.

## Release builds

VivArcDi is written in TypeScript and SCSS and compiled to plain JavaScript and CSS. You do not need
Node to install it: on every push to `main`, the CI workflow builds the project and commits a
release-ready tree on top of the `dist` branch, which holds only what users need:

```text
installer/   the Python installer
dist/        the compiled payload that is copied into Vivaldi
docs/
README.md
LICENSE
```

`git clone -b dist` gives you that tree, and `git pull` brings it up to date. Each commit on `dist`
names the version it holds, and the first build of every version is tagged `dist-v<version>`
(`git checkout dist-v0.4.4` goes back to that release). Checkouts made before 0.4.4, when `dist`
was rewritten by every publish, need `git fetch origin && git reset --hard origin/dist` once. If
you clone `main` instead, the
installer stops and tells you to download a release build or to run `make build` (it needs Node 24).

## Commands

| Command | What it does |
|---|---|
| `install` | Backs up `window.html`, copies the payload, patches `window.html`, registers the update hook. Refuses when the app or the package manages VivArcDi, and when a newer VivArcDi is already installed (`--allow-downgrade` installs it anyway) |
| `reapply` | Patches again any Vivaldi build that an update reset; run automatically by the hook. Never replaces a newer VivArcDi |
| `uninstall` | Removes the patch, the payload and the hook; keeps the backups |
| `status` | Shows which builds are patched, with their VivArcDi version, the version of the staged copy, and whether the hook is active |
| `shortcuts apply\|restore\|status` | Sets Arc's keyboard shortcuts and Quick Commands "Open Links In New Tab" in the Vivaldi profile, backs it up first and restores it on request |
| `theme apply\|list\|restore\|status` | `apply` adds the five VivArcDi themes (Light, Pink, Green, Dark, Pure Dark) to the Vivaldi profile and selects one, turns Vivaldi's theme schedule off (while it is on, Vivaldi ignores the chosen theme), backs it up first; `apply --theme vivarcdi-pink` picks the one to start with (default: Light); `list` prints the themes with their credit; `restore` selects the previous theme and schedule again and removes the VivArcDi ones; `apply --dry-run` lists the changes; `status --keys` prints the theme key names and ids |
| `window` | Opens the VivArcDi window, the same one as in the app and the package |

Add `--quiet` to print only warnings and errors. On Debian, every command but `status`, `shortcuts` and `theme` needs `sudo`; `shortcuts` and `theme` refuse it.

`--mode cli|app|deb` says who manages VivArcDi. The default is `cli`. The app and the package pass
`app` and `deb` themselves, so you do not need it. `window` needs a desktop and Tkinter.

At the end of `install` the five VivArcDi themes are added to Vivaldi and you are asked "Which theme should Vivaldi start with?" (a number, Enter for Light; Vivaldi must be closed, otherwise run `theme apply` later). `install --yes` starts with Light without asking, `install --theme vivarcdi-dark` answers for you, `install --no-theme` adds nothing. The question is never asked by the update hook, the window or under `sudo`. The others stay in Vivaldi's Settings > Themes, and the tab bar follows the one you select.

An update of VivArcDi does not rewrite the themes already in Vivaldi: run `theme apply --theme <id>` again to get their new values.

`shortcuts` is never part of `install`: quit Vivaldi, run `python3 installer shortcuts apply --dry-run` to see the differences, then `python3 installer shortcuts apply`. `shortcuts apply` also frees Cmd+Opt+N (Ctrl+Alt+N on Debian) for [Little Arc](manual/little-arc.md), taking it away from Vivaldi's Notes panel. `python3 installer shortcuts restore` puts the saved settings back, and `uninstall --restore-shortcuts` does the same while uninstalling.

## How updates are handled

Vivaldi overwrites `window.html` when it updates, which removes VivArcDi. The app and the package
handle this as described in [Install](manual/getting-started.md#install). For the command line installer:

- **macOS:** a launchd agent (`~/Library/LaunchAgents/io.github.valsar6.vivarcdi.reapply.plist`)
  watches the Vivaldi app bundles and runs `reapply` when they change, plus every six hours.
- **Debian:** an apt hook (`/etc/apt/apt.conf.d/99vivarcdi`) runs `reapply` after every apt operation.

The hook runs a copy of the installer kept in `~/Library/Application Support/VivArcDi` on macOS and
`/usr/local/share/vivarcdi` on Debian, so you can move or delete the cloned repository.
After an update, restart Vivaldi once more to load the reapplied modules.

An older copy of VivArcDi (an old clone, an old app) never replaces a newer one by mistake: `install`
refuses and says which versions it found, and `reapply` keeps the newer payload. To go back to an
older version on purpose, run `python3 installer install --allow-downgrade` from it.

On macOS, App Management lets only the apps you allowed change Vivaldi, and the launchd agent is not
one of them. So after an update the agent opens a Terminal window that applies VivArcDi again; when
it says so, restart Vivaldi and close the window. If you installed a version older than 0.5.2, run
`python3 installer install` once more to update the agent.
