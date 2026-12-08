# Security policy

VivArcDi adds a payload to Vivaldi's `window.html` and an installer that writes it there. This page
says where to report a security problem and which versions it covers.

## Reporting a vulnerability

Do not open a public issue for a security problem. Report it privately through GitHub's
[Report a vulnerability](https://github.com/valsar6/VivArcDi/security/advisories/new) form, which
opens a draft security advisory visible only to you and the maintainer. Describe the problem, the
versions you run and the steps to reproduce it. You will get an answer as soon as possible, and a fix
is prepared before the advisory is published. Do not disclose the problem publicly until then.

## Supported versions

Only the Vivaldi versions listed as supported in [docs/compatibility.md](docs/compatibility.md) are
covered, and each of them has green nightly live checks on the beta date. A Vivaldi version outside
that list, or a build of VivArcDi taken from a source other than this repository, is not supported.

## What is in scope

- The payload in `src/`, which runs inside Vivaldi's `window.html` with the browser's own privileges.
- The installer in `installer/`, which patches `window.html`, copies the payload and installs the
  update hook.
- The packaging in `packaging/` and the update hook that reapplies the payload after a Vivaldi
  update.
- The settings page and the scripts VivArcDi injects into web pages.

## What is out of scope

- Vulnerabilities in Vivaldi itself: report them to Vivaldi.
- Vulnerabilities in third-party dependencies: report them to the project that ships them.
- The documented behavior of changing Vivaldi's own files, which the README and the manual state.
- Anything that needs physical access to the machine or an already compromised operating system.
