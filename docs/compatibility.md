# Compatibility

VivArcDi runs inside Vivaldi's own interface, so each Vivaldi version it supports needs a selector file
that names the elements of that version. This page says which Vivaldi versions are supported, on which
systems, and what a version outside the list gets. What VivArcDi adds once it runs is in the
[manual](manual/README.md).

## Vivaldi versions of the beta

| Vivaldi | Channel | Selector file |
|---|---|---|
| 8.3.4191.52 | stable | 8.3 |
| 8.4.4250.3 | snapshot | 8.4 |

The selector file is the newest file in [`src/selectors/index.json`](../src/selectors/index.json) that
is not newer than the running Vivaldi: `8.1` serves 8.1 to 8.3 and `8.4` serves 8.4, where the extension
popup lost its `extension-popup` class. The rule is the one of
[the selectors](architecture.md#selectors).

- **Stable** 8.3 is supported. A stable version is supported when no fault of VivArcDi found by the
  nightly live checks touches Favorites, pinned tabs, Peek, Little Arc, Today or the installation; what
  does fail is listed below.
- **Snapshot** is best effort: it is tried every night and may break.

## Known problems

None of the failures below has been traced to Favorites, pinned tabs, Peek, Little Arc, Today or the
installation. Several are not yet classified: they may be faults of VivArcDi or of the test lab. Most
involve the popups around the address field, or the tab bar at the right, at the bottom or at the top.

| Problem | Channel | Issue |
|---|---|---|
| The extension shortcut of the address field is hidden with the bar at the top or bottom | both | [#468](https://github.com/valsar6/VivArcDi/issues/468) |
| An extension popup does not open on a second click | both | [#480](https://github.com/valsar6/VivArcDi/issues/480) |
| With the bar on the left, the bookmark popup can open with no size and ignore Escape | both | none yet |
| With the bar at the bottom, a click on the tab strip cannot be checked | both | none yet |
| The site info popup does not open in one check | stable | [#490](https://github.com/valsar6/VivArcDi/issues/490) |
| The Library menu does not open with the panel bar hidden | snapshot | none yet |
| In compact mode the toolbar shifts a few pixels when the address popup opens | snapshot | none yet |
| Moving the tab bar from the right to the left reloads the open tabs and leaves them without Peek and the page shortcuts of VivArcDi | stable | [#742](https://github.com/valsar6/VivArcDi/issues/742) |
| The Windows installer is unsigned: SmartScreen warns on first run | Windows (stable) | [#575](https://github.com/valsar6/VivArcDi/pull/575) |
| The macOS build is not notarized: Gatekeeper warns on first run | macOS (stable) | [#575](https://github.com/valsar6/VivArcDi/pull/575) |

The last two rows are properties of the builds, not failures of the live checks: spec 108 decided to
ship them unsigned (Q-1).

The row about moving the tab bar is a fault of Vivaldi, which does the same without VivArcDi. In those
tabs Vivaldi's site badge also keeps its last state, so "Not Secure" can be missing on a page over `http`.
Open the page again in a new tab: new tabs work. Moving the bar from the right to the top, then to the
bottom and then to the left avoids it.

Two more checks fail because of how they are written, not because of VivArcDi:
[#488](https://github.com/valsar6/VivArcDi/issues/488) and
[#489](https://github.com/valsar6/VivArcDi/issues/489).

## A version outside this list

A Vivaldi newer than every selector file uses the newest file and may break: the interface it patches
has changed and a selector may no longer match. A Vivaldi older than every file leaves VivArcDi
inactive instead of guessing, as [the selectors](architecture.md#selectors) describe.

To report what you see on a version outside this list, use the
[bug report form](https://github.com/valsar6/VivArcDi/issues/new?template=bug-report.yml): it asks for
the Vivaldi version and the diagnosis of VivArcDi, which is what a new selector file starts from.

## Systems

| System | Versions |
|---|---|
| macOS | 12.0 and later |
| Debian | 13, with `python3` 3.9 or later and `python3-tk` |
| Windows | 10 and 11, x64 |

The macOS minimum is `LSMinimumSystemVersion` in `packaging/macos/VivArcDi.spec`; the Debian packages
depend on `python3 (>= 3.9)` and `python3-tk` in `packaging/debian/templates/control`.

On Windows, VivArcDi installs for the current user only: it never elevates and does not write under
`%PROGRAMFILES%`, and the per-user Vivaldi installer is the supported layout. The payload runs on the
Windows lab job with the whole live catalog (spec 108, T10e); the installer and the packages are
checked at each release with the checklist of a clean VM (spec 108, T9).
