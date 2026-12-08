# Compatibility

VivArcDi runs inside Vivaldi's own interface, so each Vivaldi version it supports needs a selector file
that names the elements of that version. This page says which Vivaldi versions are supported, on which
systems, and what a version outside the list gets. What VivArcDi adds once it runs is in the
[manual](manual/README.md).

## Supported Vivaldi versions

| Vivaldi | Channel | Selector file |
|---|---|---|
| 8.3.4191.52 | stable | 8.1 |
| 8.4.4250.3 | snapshot | 8.1 |

Supported means the versions above, with green nightly live checks on the beta date. The selector file
is the newest file in [`src/selectors/index.json`](../src/selectors/index.json) that is not newer than
the running Vivaldi; `8.1` is the only one today. The rule is the one of
[the selectors](architecture.md#selectors).

## Not supported yet

None: both channels above are supported.

A channel whose failures cannot be fixed is listed here, with the issue that tracks them, so that a
reader knows what to expect before installing. The two channels were checked for the beta in
[#423](https://github.com/valsar6/VivArcDi/issues/423) (snapshot) and
[#424](https://github.com/valsar6/VivArcDi/issues/424) (stable).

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
