# 098 Public beta readiness

| | |
|---|---|
| Status | Draft |
| Phase | Tooling |
| Owner | Tore |
| Approved | – |
| Amends | [006](../006-versioning-and-releases/spec.md): FR-5 and AC-8 mark the GitHub release pre-release while the version is below `1.0.0`; the out-of-scope entries "Changelog files in the repository" and "Pre-release versions" change (Q-6) |
| Related | [079](../079-app-icon/spec.md) (the icon, Q-1); [047](../047-snapshot-watch/spec.md) (the nightly live checks); [091](../091-spec-index-test/spec.md) (the model of a docs consistency test); [017](../017-package-managers/spec.md) (the manual checklists of the package managers) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi is presentable to the Arc community as a free, open-source way to get an Arc-like experience in
Vivaldi on macOS and Debian, but the repository was built for its author, not for a first-time visitor:
the README is 876 lines, the compatibility story is a sentence against one selector file, the "what comes
next" page disagrees with the spec index, there is no changelog, and every `0.x` release is published as
if it were final. This spec defines what "public beta ready" means as documentation, repository hygiene,
compatibility statements and an exit check: no feature changes, and no subjective opinion about whether
the project is good.

## User stories

- **US-1.** As a Vivaldi user coming from Arc, I want to know in one screen whether VivArcDi supports my
  Vivaldi, my macOS or Debian version and what is missing, so that I can decide before installing.
- **US-2.** As that user, I want to know that VivArcDi is unofficial, changes Vivaldi's files and can be
  removed, so that I install it informed.
- **US-3.** As a contributor, I want every missing Arc feature to name its spec, status and acceptance
  criteria in one place, so that "not yet" means the same thing in the docs and in `specs/`.
- **US-4.** As a user, I want each version to say what changed and to be marked as a beta while the
  project is one.
- **US-5.** As someone reporting a problem, I want the issue form to ask for what the maintainers need,
  so that the first reply is not a question.
- **US-6.** As Tore, I want a defined exit check, so that "beta ready" is a fact, not a judgment.

## Expected behavior

### Today

Measured on `main` at `fa8c08e4`, 2026-12-08.

| Case | What happens | Where |
|---|---|---|
| README | 876 lines: install, the command line installer, the configuration and every feature in one page; a phase 0-5 table under "## Roadmap" | `README.md` lines 26-48, 203-345, 833-842 |
| Top of the README | No non-affiliation line and no statement of which platform was verified how | `README.md` lines 1-49 |
| Compatibility | No page. The only selector file is 8.1; the README says "tested against 8.1" and "other versions stay untouched" | `README.md` lines 46-48, `src/selectors/index.json`, `docs/architecture.md` lines 227-235 |
| What is missing | `docs/manual/roadmap.md` (79 lines), stale: 029 and 027 are `Implemented` in the index but listed Planned and Proposed; the manual shows 028 "In progress" though `Implemented` | `docs/manual/roadmap.md` lines 9-11, 67-79, `docs/manual/README.md` lines 54-64, `specs/README.md` lines 38-40 |
| Changelog | No `CHANGELOG.md`; release notes are generated from merged pull requests | `.github/workflows/tests.yml` line 152 |
| Release flag | CI runs `gh release create … --generate-notes` with no `--prerelease`; `v0.85.0` is the non-pre-release "Latest" | `.github/workflows/tests.yml` line 152, `gh release view v0.85.0` |
| "Latest" links | README, manual and the app read `/releases/latest` | `README.md` line 59, `docs/manual/getting-started.md` line 18, `installer/vivarcdi/releases.py` line 11 |
| Repository | Description empty, no topics, wiki enabled; no issue templates, pull request template, `SECURITY.md` or `CODE_OF_CONDUCT.md` | `gh repo view valsar6/VivArcDi`, `.github/` |
| Live checks | #423 (snapshot 8.4.4250.3) and #424 (stable 8.3.4191.52) are open with 24 failing checks each; much of the text names a missing lab fixture | GitHub #423, #424 |
| macOS install | Ad-hoc signed app; the README documents Open Anyway, App Management and Homebrew's quarantine clearing | `README.md` lines 94-116, `packaging/homebrew/templates/vivarcdi.rb` lines 18-40 |

### After

The repository answers a first-time visitor in this order: what VivArcDi is, one recording, three steps to
install it, what works, what is missing (a link), which Vivaldi and systems it supports (a link), the
disclaimers, and how to uninstall. Everything deeper is one link away. The same facts exist once; the test
of [091](../091-spec-index-test/spec.md) is extended to the pages that repeat them.

## Requirements

### Functional

- **FR-1. Compatibility.** `docs/compatibility.md` SHALL list each Vivaldi version supported at the beta
  date, its channel, and the selector file it uses, plus the minimum macOS and Debian versions. Supported
  SHALL mean: a selector file covers the version (the newest file in `src/selectors/index.json` that is not
  newer than it) and the nightly live checks are green on it on the beta date. The page SHALL say what a
  version outside that list gets: a Vivaldi newer than every file uses the newest file and may break, a
  Vivaldi older than every file leaves VivArcDi inactive (`docs/architecture.md` lines 227-235), and how
  to report the result. Issues [#423](https://github.com/valsar6/VivArcDi/issues/423) and
  [#424](https://github.com/valsar6/VivArcDi/issues/424) SHALL be closed before the beta, each failure
  classified as product, scenario or lab; a channel whose product failures cannot be fixed is listed as
  not supported yet, with its issue link.
- **FR-2. README.** `README.md` SHALL be under 200 lines and its first screen SHALL hold: one sentence on
  what VivArcDi is, the before/after GIF that exists, install in three steps (Vivaldi, VivArcDi, open it and
  click Install), a short "what works", a link to what is missing (FR-3) and to compatibility (FR-1), the
  disclaimers (FR-5), the unsigned macOS note (FR-7), and a one-line uninstall. The advanced command line
  installer, the commands and the `config.json` options SHALL move to `docs/commands.md` (new) and
  `docs/manual/settings.md`; the README keeps one line that links them. The "## Roadmap" table SHALL be
  replaced by a link to `docs/not-yet.md`.
- **FR-3. What is missing.** `docs/not-yet.md` SHALL list every missing Arc feature with how it works in
  Arc, its spec link, its status and the acceptance criteria that define it (`NNN/AC-n`, resolved against
  the spec). It SHALL also list what will never come, with the reason: Arc Max AI (a Vivaldi-side service,
  not an interface), Easels (no Vivaldi host for it), shared spaces (no shared backend), and the mobile
  browsers (VivArcDi patches Vivaldi's desktop interface). It SHALL be the single source for unbuilt
  features: `docs/manual/roadmap.md` becomes a two-line page that links to it, so the manual chapter and
  the mockup links keep working. Every spec of Phase 1-5 in the index with status `Draft` or `Approved`
  SHALL have a row, except those the page lists as not an Arc feature (090 today, a token fix).
- **FR-4. Release hygiene.** `CHANGELOG.md` SHALL follow [Keep a Changelog](https://keepachangelog.com)
  and SemVer: one entry per released version, newest first, the newest entry equal to the version in
  `package.json`, and a "Before the beta" line that links the GitHub releases instead of backfilling them
  (Q-5). WHILE the version is below `1.0.0`, the release job SHALL create each GitHub release with the
  pre-release flag and a body that links its changelog entry, and the Debian changelog SHALL link the same
  entry; the flags and body SHALL be built by a small unit with its own test, so they are proved without
  `gh` or the network. WHILE every release is pre-release, the in-app update check SHALL read the list of
  releases instead of `/releases/latest`, and README and manual SHALL link `/releases` (Q-6).
- **FR-5. Disclaimers.** The README and the manual SHALL state, in the same words, that VivArcDi modifies
  Vivaldi's own files, is not supported by Vivaldi, may break on a Vivaldi update, and how to uninstall;
  that it is not affiliated with or endorsed by Arc, The Browser Company, Atlassian or Vivaldi; and which
  platform was verified how (macOS by the author, Debian used daily by the author).
- **FR-6. Repository hygiene.** The GitHub repository SHALL have a description and topics
  (`vivaldi`, `arc`, `browser-mod`, `macos`, `debian`), and the wiki SHALL be disabled. The repository
  SHALL ship `.github/ISSUE_TEMPLATE/bug-report.yml` (Vivaldi version, OS, install method, the diagnostic
  copied from VivArcDi Settings or the `python3 installer status` output, steps), a feature request form
  that points at `docs/not-yet.md` and the spec flow, `.github/PULL_REQUEST_TEMPLATE.md`, `SECURITY.md`
  with a private reporting channel and the supported versions, and `CODE_OF_CONDUCT.md` (Contributor
  Covenant).
- **FR-7. Install friction.** The README SHALL explain the unsigned macOS app where the user meets it:
  Open Anyway on the first launch from the `.dmg`, App Management again after each VivArcDi update because
  the app has only a local signature, and that Homebrew clears quarantine and applies updates, so only the
  `.dmg` needs the first step. Debian has no unsigned step.
- **FR-8. Exit criteria.** The beta SHALL start only when: `make check` is green on `main`; the nightly
  live checks are green on every version listed in FR-1; the manual checklists of the installer
  ([016](../016-plug-and-play-installer/spec.md)), the package managers
  ([017](../017-package-managers/spec.md)) and the `manual` criteria of the Implemented specs of
  Phases 1-5 pass on macOS and Debian, run by Tore; and #423 and #424 are closed per FR-1.
- **FR-9. Consistency checks.** The checks of FR-1, FR-2, FR-3 and FR-4 SHALL live in `tests/structure/`
  as one test file with a parser in `tests/structure/support/`, and the parser SHALL have its own tests on
  fake text, so a wrong page is proved by a failing input. The checks SHALL read files only: no network,
  no `git`, no `gh`, in the same `node --test` command as [091](../091-spec-index-test/spec.md).

### Non-functional

- **NFR-1.** No payload behavior changes: no module, selector, `config.json` or version bump in the
  documentation work. The only code changes are the release arguments unit and the update check of FR-4,
  and both keep their current failure behavior (a failed check is silent).
- **NFR-2.** The documentation SHALL describe what ships, not plans: a feature marked available points at
  an `Implemented` spec.
- **NFR-3.** Every claim SHALL be measured against `main` with a file and line, links relative, and the
  documents in English with no emojis.
- **NFR-4.** The macOS minimum of the compatibility page SHALL be 12.0 (`packaging/macos/VivArcDi.spec`
  line 69), and the Debian one SHALL name the package dependencies (`python3` 3.9 or newer, `python3-tk`,
  `packaging/debian/templates/control` lines 3-5) and Debian 13 as the tested release.

## Acceptance criteria

| ID | Criterion | Check |
|---|---|---|
| AC-1 | THE `README.md` SHALL stay under 200 lines | auto: `the README stays under two hundred lines` |
| AC-2 | IF a version is listed as supported in `docs/compatibility.md`, THEN a selector file in `src/selectors/index.json` SHALL cover it | auto: `every supported Vivaldi version has a selector file` |
| AC-3 | IF a supported version has no covering selector file, THEN THE parser SHALL report the version | auto: `a supported version without a selector file is reported` |
| AC-4 | THE rows of `docs/not-yet.md` SHALL agree with the spec index: same folder, same status | auto: `the missing features agree with the spec index` |
| AC-5 | IF a row of `docs/not-yet.md` disagrees with the index, THEN THE parser SHALL report the row | auto: `a feature row with a stale status is reported` |
| AC-6 | IF a Phase 1-5 spec is `Draft` or `Approved` and the page does not list it as not an Arc feature, THEN it SHALL have a row in `docs/not-yet.md` | auto: `every unbuilt feature spec is listed in the missing features page` |
| AC-7 | IF a row cites `NNN/AC-n`, THEN that criterion SHALL exist in the linked spec | auto: `the missing features cite criteria that exist` |
| AC-8 | THE `CHANGELOG.md` SHALL hold one entry per released version, newest first, and its first version SHALL equal the repository version | auto: `the changelog has one entry per released version` |
| AC-9 | IF two changelog entries are out of order or repeat a version, THEN THE parser SHALL report them | auto: `a changelog entry out of order is reported` |
| AC-10 | WHILE the version is below `1.0.0`, THE release arguments SHALL mark the GitHub release pre-release | auto: `a release below 1.0.0 is marked pre-release` |
| AC-11 | THE release body SHALL link the changelog entry of the released version | auto: `the release notes link the changelog entry` |
| AC-12 | WHILE the newest release is pre-release, THE update check SHALL find a newer pre-release | auto: `the update check sees a pre-release as the newest` |
| AC-13 | THE bug report form SHALL ask for the Vivaldi version and the diagnosis | auto: `the bug report asks for the Vivaldi version and the diagnosis` |
| AC-14 | THE repository SHALL ship a security policy and a code of conduct | auto: `the repository ships a security policy and a code of conduct` |
| AC-15 | THE README first screen SHALL say what VivArcDi is, install it in three steps, link what is missing and compatibility, carry the disclaimers, the unsigned macOS note and how macOS and Debian were verified | manual: the first screen read on github.com, against FR-2, FR-5 and FR-7 |
| AC-16 | `docs/compatibility.md` and `docs/not-yet.md` SHALL read as FR-1 and FR-3 describe: supported versions and what an unsupported one gets, each missing feature with its Arc behavior and criteria, the never list with reasons | manual: both pages read on github.com |
| AC-17 | Issues #423 and #424 SHALL be closed, each failure classified, and every ungreen channel listed as not supported | manual: the two issues closed and the page checked against them |
| AC-18 | THE repository SHALL carry the description and topics of FR-6 and have the wiki disabled | manual: Settings read on github.com |
| AC-19 | THE exit criteria of FR-8 SHALL pass before the first beta release | manual: `make check`, the two nightly runs, and the checklists on macOS and Debian |

## Out of scope

- Signing the macOS app with an Apple Developer ID: not for the beta (Q-3).
- Backfilling the changelog before the first beta version (Q-5).
- A project website beyond the README, the manual and the apt repository on GitHub Pages.
- Translating the documentation.
- Renaming the project, the icon (Q-1) or the release channels.
- Posting the announcement: the order is in Q-4, and it starts after AC-19.
- New features or fixes; this spec ships documents, repository settings, the release arguments unit and
  the update check of FR-4.
- Proving the wording of the disclaimers with a test: the parser checks structure, not prose.

## Open questions

- [ ] **Q-1. The icon.** The repository icon is the Arc symbol stuck on the Vivaldi icon (`README.md`
  line 2), and [079](../079-app-icon/spec.md) is a Draft about the application icon. Recommendation: a
  distinct VivArcDi mark for the application, the README and the repository avatar, keep "Arc" only in
  text and in the description, and add the non-affiliation line of FR-5; the Arc symbol carries a
  trademark risk for a public project. Option: keep the symbol with a clear note. This blocks nothing
  but the avatar and the GIF that show the icon.
- [ ] **Q-2. Supported Vivaldi versions at launch.** Recommendation: the stable and snapshot builds that
  have green live checks on the beta date, with 8.3 stable and 8.4 snapshot as the minimum once #423 and
  #424 are closed; the selector file is 8.1 on both, named on the compatibility page. If one channel is red
  for a product reason at the date, the beta ships for the green one and the page lists the other as not
  supported yet. Option: delay the beta until both are green.
- [ ] **Q-3. Apple Developer ID.** Recommendation: not for the beta; keep the Open Anyway flow of FR-7 and
  revisit when downloads justify the yearly cost. Option: sign before the announcement, which removes the
  first-launch step but not App Management.
- [ ] **Q-4. Announcement order.** Recommendation: the Vivaldi forum (Modding section), then
  r/ArcBrowser, then r/Vivaldi, then Show HN, then Awesome-Vivaldi; each after AC-19, and each opened
  only while the latest nightly is green.
- [ ] **Q-5. Where the changelog starts.** Recommendation: at the first beta version, with one "Before the
  beta" line linking the GitHub releases; the history from 0.3.0 to the beta is more than eighty versions
  and was not written for users. Option: backfill from 0.3.0, the first tagged release
  ([006](../006-versioning-and-releases/spec.md)).
- [ ] **Q-6. Pre-release flag against `/releases/latest`.** FR-4 marks every release pre-release, but
  GitHub excludes pre-releases from `/releases/latest`, so that URL returns 404 while every release is
  pre-release. Three consumers depend on it: the in-app update check (`installer/vivarcdi/releases.py`
  line 11) would silently stop announcing updates, and the links in `README.md` line 59 and
  `docs/manual/getting-started.md` line 18 would break. Recommendation: mark pre-release and change the
  three consumers (the update check reads `/releases` and skips drafts; the two links point at
  `/releases`), amending [006](../006-versioning-and-releases/spec.md) as the header says. Option: keep
  the "Latest" flag on the current release and mark only older ones pre-release, which is not what
  pre-release means on GitHub.

## References

- [specs/README.md](../README.md): the index, the statuses and the format of the criteria.
- [CONTRIBUTING.md](../../CONTRIBUTING.md): the workflow, the branches and the release rules.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): the tag and release by CI, the
  out-of-scope changelog.
- [091 A test that keeps the spec index true](../091-spec-index-test/spec.md): the model of the checks.
- [079 Application icon](../079-app-icon/spec.md): the icon that Q-1 decides.
- [README.md](../../README.md) and [docs/manual/roadmap.md](../../docs/manual/roadmap.md): what moves and
  what is stale today.
- [docs/architecture.md](../../docs/architecture.md#selectors): how the catalog picks a selector file.
- [#423](https://github.com/valsar6/VivArcDi/issues/423) and
  [#424](https://github.com/valsar6/VivArcDi/issues/424): the live checks that must be green.
- [Keep a Changelog](https://keepachangelog.com) and [Semantic Versioning](https://semver.org): the changelog
  format.
- [Contributor Covenant](https://www.contributor-covenant.org): the code of conduct.
- [GitHub: about releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases):
  the pre-release flag and `/releases/latest`.
