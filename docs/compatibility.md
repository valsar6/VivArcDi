# Compatibility

VivArcDi runs inside Vivaldi's own interface, so each Vivaldi version it supports needs a selector file
that names the elements of that version. This page says which Vivaldi versions are supported, on which
systems, and what a version outside the list gets. What VivArcDi adds once it runs is in the
[manual](manual/README.md).

## Vivaldi versions of the beta

| Vivaldi | Channel | Selector file |
|---|---|---|
| 8.3.4191.52 | stable | 8.1 |
| 8.4.4250.3 | snapshot | 8.1 |

A version is supported when its nightly live checks are green. The selector file is the newest file in
[`src/selectors/index.json`](../src/selectors/index.json) that is not newer than the running Vivaldi;
`8.1` is the only one today. The rule is the one of [the selectors](architecture.md#selectors).

## Not supported yet

Neither version above is supported yet: some nightly live checks still fail on both. VivArcDi runs on
them, but the popups of the address field, the buttons around it and a few controls of the tab bar can
misbehave, mostly with the tab bar at the right, at the bottom or at the top.

| Problem | Channel | Issue |
|---|---|---|
| Extension popups do not open on a second click or with the bar at the bottom | both | [#480](https://github.com/valsar6/VivArcDi/issues/480) |
| The extension shortcut of the address field is hidden with the bar at the top or bottom | both | [#468](https://github.com/valsar6/VivArcDi/issues/468) |
| The back, forward and reload buttons above the address field can be covered | both | [#488](https://github.com/valsar6/VivArcDi/issues/488) |
| The minus of the pinned group can be covered by a tab header | both | [#489](https://github.com/valsar6/VivArcDi/issues/489) |
| The site info popup does not open in one live check | stable | [#490](https://github.com/valsar6/VivArcDi/issues/490) |
| The info icon of the address panel falls outside the window with the bar on the right | snapshot | [#487](https://github.com/valsar6/VivArcDi/issues/487) |

The snapshot also fails checks on popup placement and on the Library menu that have no issue of their
own yet.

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

The macOS minimum is `LSMinimumSystemVersion` in `packaging/macos/VivArcDi.spec`; the Debian packages
depend on `python3 (>= 3.9)` and `python3-tk` in `packaging/debian/templates/control`.
