<p align="center">
  <img src="docs/assets/vivarcdi-preview.png" alt="VivArcDi. Arc castaways, meet your Vivaldi crew. The unofficial mod that brings Arc’s sidebar, spaces and Peek to Vivaldi. Watercolor of two castaways on a sinking browser window, one of them holding the line of two sailors in a boat with a red V on the sail" width="100%">
</p>

<h1 align="center">VivArcDi</h1>

<p align="center">Arc features, stuck on Vivaldi. Now in <strong>Beta</strong>.</p>

VivArcDi makes [Vivaldi](https://vivaldi.com) behave like [Arc](https://arc.net): a Favorites grid,
pinned tabs that keep their page, bookmark folders that show the tab inside, and a real Peek overlay for
links. It is not a Vivaldi extension and nothing comes from a store: an installer copies VivArcDi into
Vivaldi's own files and puts it back after every Vivaldi update. It runs on macOS and Debian, with an
app or a package, and it needs no terminal. The Windows build is not published yet: see
[Windows](#windows).

Coming from Arc? [Import from Arc](docs/manual/settings.md#import-from-arc) reads the sidebar file that Arc
left on your computer and brings its spaces, folders, pinned links and Favorites.

## Before and after

![The same window with the same three tabs: first stock Vivaldi, with its tabs on top and its panel bar, then Vivaldi with VivArcDi, where a folder opens in the sidebar, a click on a Favorite shows its page and a link opens in Peek](docs/manual/images/vivarcdi/before-after.webp)

Stock Vivaldi, then the same window with VivArcDi. Recorded on Vivaldi 8.3 stable with demo pages, the tab bar
on the left, the address field in it, the `sky` palette and a Vivaldi theme of the same color.

| Favorites | Peek |
|---|---|
| ![A click on the Favorites tiles at the top of the sidebar shows Mail, Calendar, Music and Design](docs/manual/images/vivarcdi/favorites.webp) | ![Shift+click on a link opens it in Peek over the article, the page scrolls inside the panel, then the close button returns to the article](docs/manual/images/vivarcdi/peek.webp) |
| Your sites as tiles at the top of the sidebar, one click away. | Shift+click opens a link over the page; close it and you are back. |

| Little Arc | Split view |
|---|---|
| ![Cmd+Opt+N opens the command bar, a typed address opens a small Little Arc window over the main window](docs/manual/images/vivarcdi/little-arc.webp) | ![A folder link opens beside the current page with Open in Split View in its menu](docs/manual/images/vivarcdi/split-view.webp) |
| A small window for a quick lookup, over the one you work in. | A link of a folder beside the page you are on. |

## Install

1. Install [Vivaldi](https://vivaldi.com) from the official `.dmg` on macOS or the official `.deb` on
   Debian.
2. Install VivArcDi, the way that fits your system:
   - macOS, Homebrew: `brew install --cask valsar6/vivarcdi/vivarcdi`.
   - macOS, `.dmg`: `VivArcDi-<version>.dmg` from the
     [Releases page](https://github.com/valsar6/VivArcDi/releases/latest).
   - Debian: `vivarcdi_<version>_all.deb` from the same page, with `sudo apt install ./<file>`.
3. Open VivArcDi and click **Install**, then restart Vivaldi.

Keep Vivaldi's tab bar on the left or the right: at the top, Vivaldi's default, VivArcDi draws no sections.

## What works

- [The tab bar](docs/manual/tab-bar.md): a Favorites grid, pinned tabs that keep their page, bookmark
  folders and the space header, drawn like Arc.
- [Peek](docs/manual/peek.md): a link opens over the page, and the tab behind it stays where it is.
- [Little Arc](docs/manual/little-arc.md): a small window for a quick lookup.
- [Today tabs and keyboard](docs/manual/today-and-keyboard.md): the daily cleanup with its archive,
  copy URL and Arc's shortcuts.
- [Sync between computers](docs/manual/sync.md): the pinned tabs and spaces of every computer with the
  same Vivaldi account.
- [Incognito](docs/manual/incognito.md): the private window, with the bare sidebar of Arc.
- [Import from Arc](docs/manual/settings.md#import-from-arc): the spaces with their colors, folders, pinned
  links and Favorites of Arc.

## What is missing, and what is supported

- [What is missing](docs/not-yet.md): every Arc feature that is not here yet, with its spec and its
  status.
- [Compatibility](docs/compatibility.md): the Vivaldi versions and the systems VivArcDi supports, and
  what a version outside the list gets.

## Before you install

VivArcDi modifies Vivaldi's own files. It is not made or supported by Vivaldi and may break when
Vivaldi updates. It is not affiliated with or endorsed by Arc, The Browser Company, Atlassian or
Vivaldi. macOS support was verified by the author; Debian is used daily by the author; Windows is
tested by hand on a clean VM, not in the lab.

## How it installs

**macOS, Homebrew.** The command adds the third-party tap `valsar6/homebrew-vivarcdi` by itself. The
cask is not notarized by Apple because the project has no Apple Developer ID: a choice of cost, not a
known defect. Homebrew clears the quarantine flag and applies the updates.

**macOS, `.dmg`.** macOS refuses the first launch: open System Settings > Privacy & Security and click
**Open Anyway**. After each VivArcDi update, macOS may ask for App Management again, because the
signature is local and every version looks like a new app: turn VivArcDi on in System Settings >
Privacy & Security > App Management, then click **Try again** in the VivArcDi window.

**Debian.** The `.deb` adds the apt source `/etc/apt/sources.list.d/vivarcdi.sources` and the public key
`/usr/share/keyrings/vivarcdi-archive-keyring.gpg` (`Signed-By`), and the repository is signed. After
the first `.deb`, `sudo apt update` and `sudo apt upgrade` keep VivArcDi current.
`sudo apt purge vivarcdi` removes the source and the key.

To start from the repository instead of a `.deb`, download its key and its source, and read them before you
install them:

```sh
cd "$(mktemp -d)"
base=https://raw.githubusercontent.com/valsar6/VivArcDi/main/packaging
wget "$base/apt/vivarcdi-archive-keyring.gpg" "$base/debian/templates/vivarcdi.sources"
gpg --show-keys --with-fingerprint vivarcdi-archive-keyring.gpg
cat vivarcdi.sources
```

The fingerprint must be `14F2 6498 A373 4D90 F764  A7BD 4BEB 68BE C7B4 1C8F`. Then:

```sh
sudo install -m 644 vivarcdi-archive-keyring.gpg /usr/share/keyrings/
sudo install -m 644 vivarcdi.sources /etc/apt/sources.list.d/
sudo apt update && sudo apt install vivarcdi
```

## Uninstall

To remove VivArcDi, uninstall it from the
[VivArcDi app or the package you installed it with](docs/commands.md#uninstall); with the command
line installer, run `python3 installer uninstall`.

## Windows

**Not published yet.** The code supports Windows 10 and 11 (x64), but the releases have no Windows
download and the winget and Chocolatey packages are not out. This section says what they will be.

### Install

- **Setup EXE**: `VivArcDi-<version>-setup.exe`; run it, then restart Vivaldi.
- **winget**: `winget install valsar6.VivArcDi`.
- **Chocolatey**: `choco install vivarcdi`.
- **Portable ZIP**: extract `VivArcDi-<version>-win.zip` and run `install.cmd`.

The installer is per-user: it does not require administrator rights and does not write under
`%PROGRAMFILES%`.

### Uninstall

- **Setup EXE, winget or Chocolatey**: VivArcDi in Apps and features, `winget uninstall valsar6.VivArcDi`
  or `choco uninstall vivarcdi`.
- **Portable ZIP**: run `uninstall.cmd` from the extracted folder; it removes the folder too.

### Notes

- The Windows installer is **unsigned**. SmartScreen may warn on first run; choose "More info" →
  "Run anyway". This is expected and documented in [docs/compatibility.md](docs/compatibility.md).
- VivArcDi registers a per-user startup entry
  (`HKCU\Software\Microsoft\Windows\CurrentVersion\Run\VivArcDi`) to repair the Vivaldi payload after
  Vivaldi updates. Remove it with the uninstaller or from Task Manager > Startup.
- Vivaldi must be installed per-user. System-wide Vivaldi installations under `%PROGRAMFILES%` are
  detected only to show a clear message; VivArcDi does not elevate.
- The Windows build is not yet tested in the lab (see [spec 108](specs/108-windows-support/spec.md));
  the manual checklist is the current verification.

## Docs

- [The manual](docs/manual/README.md): every feature, with pictures.
- [Commands](docs/commands.md): the command line installer, its commands, updates and uninstall.
- [Settings](docs/manual/settings.md): VivArcDi Settings and the options in `config.json`.
- [Contributing](CONTRIBUTING.md): the spec-driven workflow, the branches and the build.
- [Specifications](specs/README.md): what each feature must do.

## Credits

Inspired by [VivalArc](https://github.com/tovifun/VivalArc) by tovifun and by the mods collected in
[Awesome-Vivaldi](https://github.com/PaRr0tBoY/Awesome-Vivaldi). VivArcDi includes no code from either.

The five themes are drawn from scratch, with colors read from the public screenshots of VivalArc by
tovifun; none of its theme files or pictures is copied.

| VivArcDi theme | Id | Inspired by |
|---|---|---|
| VivArcDi Light | `vivarcdi-light` | ArcLight, VivalArc by tovifun |
| VivArcDi Pink | `vivarcdi-pink` | Reflect Pink, VivalArc by tovifun |
| VivArcDi Green | `vivarcdi-green` | Reflect Green, VivalArc by tovifun |
| VivArcDi Dark | `vivarcdi-dark` | ArcDark, VivalArc by tovifun |
| VivArcDi Pure Dark | `vivarcdi-pure-dark` | ArcDarkPure, VivalArc by tovifun |

## License

[MIT](LICENSE)

## Development

`npm ci` then `make check`, with Node 24 and Python 3.9+; the workflow, the branches and the version
rules are in [CONTRIBUTING.md](CONTRIBUTING.md).
