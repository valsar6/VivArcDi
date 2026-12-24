# 098 Public beta readiness

| | |
|---|---|
| Status | Approved |
| Phase | Tooling |
| Owner | Tore |
| Approved | Tore, 2026-12-08 (in chat) |
| Amended | Tore, 2026-12-08 (in chat): Q-7 to Q-10, FR-1, FR-3, FR-8, AC-4, AC-16, AC-18, AC-19 |
| Amended | Tore, 2026-12-09 (in chat): FR-2, FR-7, AC-14 (install by system) |
| Amended | Tore, 2026-12-09 (in chat): FR-10, AC-20, Q-11 (the before/after recording) |
| Amended | Tore, 2026-12-09 (in chat): FR-10, AC-20 (Library absorbs the panel bar in the recording) |
| Amended | Tore, 2026-12-10 (in chat): Q-1 (the mark) |
| Amended | Tore, 2026-12-10 (in chat): Q-1, FR-11, NFR-1, AC-21 to AC-24 (the mark on the app and the package) |
| Amended | Tore, 2026-12-24 (in chat): FR-10, AC-20, Q-11 (five README recordings instead of one, no cuts or color banding) |
| Related | [079](../079-app-icon/spec.md) (Vivaldi's own icon only; the mark of Q-1 ships here); [047](../047-snapshot-watch/spec.md) (the nightly live checks); [091](../091-spec-index-test/spec.md) (the model of a docs consistency test); [017](../017-package-managers/spec.md) (the manual checklists of the package managers) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

VivArcDi is presentable to the Arc community as a free, open-source way to get an Arc-like experience in
Vivaldi on macOS and Debian, but the repository was built for its author, not for a first-time visitor:
the README is 876 lines, the compatibility story is a sentence against one selector file, the "what comes
next" page disagrees with the spec index, there is no changelog, and nothing in a release's notes says
the project is a beta. This spec defines what "public beta ready" means as documentation, repository
hygiene, compatibility statements and an exit check: no feature changes, and no subjective opinion about
whether the project is good.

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
| Changelog | No `CHANGELOG.md`; release notes are generated from merged pull requests, then edited to add a Download section | `.github/workflows/tests.yml` lines 152, 171-192 |
| Release notes | No word "Beta" and no changelog link in a release's notes; releases keep their normal status (no pre-release flag); `v0.85.0` is the "Latest" | `.github/workflows/tests.yml` lines 152, 171-192, `gh release view v0.85.0` |
| "Latest" links | README, manual and the app read `/releases/latest`; they stay as they are (Q-6) | `README.md` line 59, `docs/manual/getting-started.md` line 18, `installer/vivarcdi/releases.py` line 11 |
| Repository | Description empty, no topics, wiki enabled; no issue templates, pull request template, `SECURITY.md` or `CODE_OF_CONDUCT.md` | `gh repo view valsar6/VivArcDi`, `.github/` |
| Live checks | #423 (snapshot 8.4.4250.3) and #424 (stable 8.3.4191.52) are open with 24 failing checks each; much of the text names a missing lab fixture | GitHub #423, #424 |
| macOS install | Ad-hoc signed app; the README documents Open Anyway, App Management and Homebrew's quarantine clearing | `README.md` lines 94-116, `packaging/homebrew/templates/vivarcdi.rb` lines 18-40 |
| App and package icon | Measured at `b44fd783`, 2026-12-10: a 256x256 placeholder, a purple square on a transparent ground, not the mark of Q-1. The `.app`, and so the `.dmg` that holds it, takes `icon.icns`; the `.deb` copies `icon.png` to the hicolor 256x256 theme | `packaging/assets/icon.png`, `icon.icns`, `build_icns.py` line 29, `packaging/macos/VivArcDi.spec` line 61, `packaging/debian/build_deb.py` lines 16, 96 |

### After

The repository answers a first-time visitor in this order: what VivArcDi is, one recording, three steps to
install it, what works, what is missing (a link), which Vivaldi and systems it supports (a link), the
disclaimers, and how to uninstall. Everything deeper is one link away. The same facts exist once; the test
of [091](../091-spec-index-test/spec.md) is extended to the pages that repeat them. The README image, the
repository avatar and the icon of VivArcDi's own application and package show the distinct VivArcDi
mark of Q-1 instead of the Arc symbol or a placeholder. [079](../079-app-icon/spec.md) stays about
Vivaldi's own icon only.

## Requirements

### Functional

- **FR-1. Compatibility.** `docs/compatibility.md` SHALL list each Vivaldi version of the beta, its
  channel, and the selector file it uses, plus the minimum macOS and Debian versions. A stable version
  SHALL be called supported when a selector file covers it (the newest file in
  `src/selectors/index.json` that is not newer than it) and no product failure of its nightly live checks
  touches a main flow (FR-8), with the other failures listed as known problems. A snapshot
  is best effort: tried, and it may break; its live checks do not block the beta. The page SHALL list the
  known problems of the beta, including the failures not yet classified, and say what a version outside
  the list gets: a Vivaldi newer than every file uses the newest file and may break, a Vivaldi older than
  every file leaves VivArcDi inactive (`docs/architecture.md` lines 227-235), and how to report the
  result.
- **FR-2. README.** `README.md` SHALL be under 200 lines and its first screen SHALL hold: one sentence on
  what VivArcDi is, the before/after GIF that exists, install in three steps (Vivaldi, VivArcDi, open it and
  click Install), where step 2 is split by system: macOS with Homebrew, macOS with the `.dmg`, Debian, a short "what works", a link to what is missing (FR-3) and to compatibility (FR-1), the
  disclaimers (FR-5), the per-system install notes (FR-7), and a one-line uninstall. The advanced command line
  installer, the commands and the `config.json` options SHALL move to `docs/commands.md` (new) and
  `docs/manual/settings.md`; the README keeps one line that links them. The "## Roadmap" table SHALL be
  replaced by a link to `docs/not-yet.md`.
- **FR-3. What is missing.** `docs/not-yet.md` SHALL list every missing Arc feature with how it works in
  Arc, its spec link, its status and the acceptance criteria that define it (`NNN/AC-n`, resolved against
  the spec). The status is the one of the spec index, or `In progress` for an `Approved` spec whose code
  is already in `main` and waits for the author's verification; the page SHALL define it. A spec that
  becomes `Implemented` leaves the page. It SHALL also list what will never come, with the reason: Arc Max AI (a Vivaldi-side service,
  not an interface), Easels (no Vivaldi host for it), shared spaces (no shared backend), a separate
  profile for each space (Vivaldi's workspaces share one profile, which a mod of the window cannot
  split), the two-finger swipe between spaces (no gesture event reaches the window, and the swipe already
  goes back and forward), and the mobile browsers (VivArcDi patches Vivaldi's desktop interface). It SHALL be the single source for unbuilt
  features: `docs/manual/roadmap.md` becomes a two-line page that links to it, so the manual chapter and
  the mockup links keep working. Every spec of Phase 1-5 in the index with status `Draft` or `Approved`
  SHALL have a row, except those the page lists as not an Arc feature (090 today, a token fix).
- **FR-4. Release hygiene.** `CHANGELOG.md` SHALL follow [Keep a Changelog](https://keepachangelog.com)
  and SemVer: one entry per released version, newest first, the newest entry equal to the version in
  `package.json`, and a "Before the beta" line that links the GitHub releases instead of backfilling them
  (Q-5). WHILE the version is below `1.0.0`, the notes of every GitHub release SHALL carry the word
  "Beta" and link the changelog entry of that version. The notes are generated by
  `gh release create … --generate-notes` (`.github/workflows/tests.yml` line 152) and then edited with a
  Download section by the upload step (lines 171-192); the word and the link go into that edit. Where a
  test of them is wanted, a small unit with its own test SHALL compose them, proved without `gh` or the
  network. The README SHALL say "Beta" in its first screen, and the announcement title SHALL say "Beta"
  (Q-4). Releases keep their normal status: no pre-release flag and no change to `/releases/latest`, to
  the update check or to the links that use it (Q-6).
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
- **FR-7. Install by system.** The README SHALL state, under step 2 of the install, what each way of
  installing does and why, in three short blocks:
  - macOS, Homebrew: `brew install --cask valsar6/vivarcdi/vivarcdi` adds the third-party tap
    `valsar6/homebrew-vivarcdi` by itself; the cask is not Apple-notarized because the project has no
    Apple Developer ID (a cost choice, not a known defect); Homebrew clears the quarantine flag and
    applies the updates.
  - macOS, `.dmg`: Open Anyway on the first launch, and App Management again after each VivArcDi update
    because the app has only a local signature.
  - Debian: the `.deb` installs `/etc/apt/sources.list.d/vivarcdi.sources` and the Ed25519 public key
    `/usr/share/keyrings/vivarcdi-archive-keyring.gpg` (`Signed-By`); the apt repository is signed; after
    the first `.deb`, `apt update` and `apt upgrade` keep VivArcDi current; `sudo apt purge vivarcdi`
    removes the source and the key. There is no unsigned step.
- **FR-8. Exit criteria.** The beta SHALL start when: (a) the manual checklists of the installer
  ([016](../016-plug-and-play-installer/spec.md)) and the package managers
  ([017](../017-package-managers/spec.md)) pass on macOS and Debian; (b) one smoke test of the main flow
  passes on Vivaldi 8.3 stable: Favorites, pinned tabs, Peek, Little Arc and Today; (c) Debian rests on
  Tore's statement that he uses it daily; (d) `make check` is green; and (e) no product failure of the
  stable live checks touches a main flow (Favorites, pinned tabs, Peek, Little Arc, Today, installation),
  and every failure not yet classified is listed as a known problem on the compatibility page. The
  `manual` criteria of every other Implemented spec do not block the beta: they are an objective for
  `1.0`.
- **FR-9. Consistency checks.** The checks of FR-1, FR-2, FR-3 and FR-4 SHALL live in `tests/structure/`
  as one test file with a parser in `tests/structure/support/`, and the parser SHALL have its own tests on
  fake text, so a wrong page is proved by a failing input. The checks SHALL read files only: no network,
  no `git`, no `gh`, in the same `node --test` command as [091](../091-spec-index-test/spec.md).
- **FR-10. The README recordings.** `README.md` SHALL show five recordings, stored in
  `docs/manual/images/vivarcdi/` as animated WebP and made on the stable build of the beta (8.3, with the
  build number read from `Info.plist` at recording time):
  - `before-after.webp`, 12 to 18 seconds: the same window with the same tabs, first in stock Vivaldi (no
    VivArcDi, the default look), then with VivArcDi, where a folder opens, a Favorite shows its page and a
    link opens in Peek;
  - `favorites.webp`, `peek.webp`, `little-arc.webp` and `split-view.webp`, at most 12 seconds each, one
    feature per file: the Favorites tiles, Peek with its page scrolled, Little Arc as a small window over
    the main one, and **Open in Split View** with the two pages side by side.

  Each recording SHALL show the whole window with a margin around it and no edge cut, a visible pointer
  and demo pages made for it (reserved `.example` addresses, invented content): no account, no real site,
  no personal data. Each file SHALL be at least 1200 px wide and at most 2 MiB (2,097,152 bytes). The
  caption of `before-after.webp` SHALL name the settings that differ from the default ones. The alt texts,
  the captions and the rows of `docs/manual/assets.md` SHALL describe the content. The manual uses the
  same files where it shows the same thing; its other recordings stay until they are made again.
- **FR-11. The mark on the app and the package.** `packaging/assets/icon.png` SHALL be the mark of
  Q-1, `docs/assets/vivarcdi-icon.png` (1024x1024), reduced to 256x256 RGBA, the size the ICNS entry
  `ic08` and the hicolor `256x256` folder of the `.deb` take. `packaging/assets/icon.icns` SHALL be
  rebuilt from it with `packaging/assets/build_icns.py`. The `.app`, the `.dmg` and the Debian menu
  entry then show the mark; the builders, the desktop entry and the icon name
  `io.github.valsar6.vivarcdi` do not change. A test SHALL prove that `icon.png` is the reduced mark,
  with a tolerance that admits any resampler and refuses another image.

### Non-functional

- **NFR-1.** No payload behavior changes: no module, selector, `config.json` or version bump in the
  documentation work. The only code changes are the release-notes unit of FR-4, if the notes step needs
  one, and the icon files of FR-11 with their test; the release flag, the update check and the
  `/releases/latest` links stay as they are.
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
| AC-4 | THE rows of `docs/not-yet.md` SHALL agree with the spec index: same folder, same status, where `In progress` stands for `Approved` | auto: `the missing features agree with the spec index` |
| AC-5 | IF a row of `docs/not-yet.md` disagrees with the index, THEN THE parser SHALL report the row | auto: `a feature row with a stale status is reported` |
| AC-6 | IF a Phase 1-5 spec is `Draft` or `Approved` and the page does not list it as not an Arc feature, THEN it SHALL have a row in `docs/not-yet.md` | auto: `every unbuilt feature spec is listed in the missing features page` |
| AC-7 | IF a row cites `NNN/AC-n`, THEN that criterion SHALL exist in the linked spec | auto: `the missing features cite criteria that exist` |
| AC-8 | THE `CHANGELOG.md` SHALL hold one entry per released version, newest first, and its first version SHALL equal the repository version | auto: `the changelog has one entry per released version` |
| AC-9 | IF two changelog entries are out of order or repeat a version, THEN THE parser SHALL report them | auto: `a changelog entry out of order is reported` |
| AC-10 | WHILE the version is below `1.0.0`, THE release notes SHALL carry the word "Beta" | auto: `a release below 1.0.0 says Beta in its notes` |
| AC-11 | THE release notes SHALL link the changelog entry of the released version | auto: `the release notes link the changelog entry` |
| AC-12 | THE bug report form SHALL ask for the Vivaldi version and the diagnosis | auto: `the bug report asks for the Vivaldi version and the diagnosis` |
| AC-13 | THE repository SHALL ship a security policy and a code of conduct | auto: `the repository ships a security policy and a code of conduct` |
| AC-14 | THE README first screen SHALL say what VivArcDi is, install it in three steps with step 2 split by system, link what is missing and compatibility, carry the disclaimers, say per system how it installs and why (FR-7), show the word "Beta" and how macOS and Debian were verified | manual: the first screen read on github.com, against FR-2, FR-4, FR-5 and FR-7 |
| AC-15 | `docs/compatibility.md` and `docs/not-yet.md` SHALL read as FR-1 and FR-3 describe: supported versions and what an unsupported one gets, each missing feature with its Arc behavior and criteria, the never list with reasons | manual: both pages read on github.com |
| AC-16 | NO product failure of the stable live checks SHALL touch a main flow (Favorites, pinned tabs, Peek, Little Arc, Today, installation), and every failure not yet classified SHALL be listed as a known problem | manual: the latest stable nightly read against `docs/compatibility.md` |
| AC-17 | THE repository SHALL carry the description and topics of FR-6 and have the wiki disabled | manual: Settings read on github.com |
| AC-18 | THE reduced exit check of FR-8 SHALL pass before the first beta release | manual: the checklists on macOS and Debian, the 8.3 smoke test, `make check` and AC-16 |
| AC-19 | IF a row of `docs/not-yet.md` says `In progress` and the index does not say `Approved`, THEN THE parser SHALL report the row | auto: `a feature in progress needs an approved spec` |
| AC-20 | THE README SHALL show the five recordings of FR-10: stock Vivaldi and then the same window with VivArcDi, Favorites, Peek, Little Arc over the main window and the split view, each with the whole window in the frame, a visible pointer and demo pages only, at least 1200 px wide and at most 2 MiB | manual: the five recordings viewed on github.com in the README, against FR-10 |
| AC-21 | THE `packaging/assets/icon.png` SHALL be the mark of `docs/assets/vivarcdi-icon.png` reduced to 256x256 | auto: `test_the_packaged_icon_is_the_vivarcdi_mark` |
| AC-22 | IF the packaged icon is not the reduced mark, THEN THE check SHALL report it | auto: `test_an_icon_that_is_not_the_mark_is_reported` |
| AC-23 | THE `packaging/assets/icon.icns` SHALL hold `icon.png` as `build_icns.py` writes it | auto: `test_the_committed_icon_is_the_png_in_an_icns_container` |
| AC-24 | WHEN VivArcDi is installed from the `.dmg` or the `.deb`, THE app in the Finder and the Dock and the Debian menu entry SHALL show the mark | manual: the `.dmg` app on macOS and the menu entry on Debian, against FR-11 |

## Out of scope

- Signing the macOS app with an Apple Developer ID: not for the beta (Q-3).
- Backfilling the changelog before the first beta version (Q-5).
- A project website beyond the README, the manual and the apt repository on GitHub Pages.
- Translating the documentation.
- Renaming the project. The mark of Q-1 is delivered here (the README, the avatar and FR-11).
- Replacing Vivaldi's own icon: [079](../079-app-icon/spec.md).
- More sizes in `icon.icns` (the 512 and 1024 Retina entries) or in the hicolor theme: one 256x256
  entry stays, as today.
- Posting the announcement: the order is in Q-4, and it starts after AC-18.
- New features or fixes; this spec ships documents, repository settings, the release-notes unit of
  FR-4, if any, and the icon files of FR-11.
- A full manual re-run of every other Implemented spec's `manual` criteria on both systems: an objective
  for `1.0`, not for the beta.
- Proving the wording of the disclaimers with a test: the parser checks structure, not prose.

## Open questions

- [x] **Q-1. The icon.** The repository icon is the Arc symbol stuck on the Vivaldi icon (`README.md`
  line 2), and [079](../079-app-icon/spec.md) is a Draft about the application icon. Recommendation: a
  distinct VivArcDi mark for the application, the README and the repository avatar, keep "Arc" only in
  text and in the description, and add the non-affiliation line of FR-5; the Arc symbol carries a
  trademark risk for a public project. Option: keep the symbol with a clear note. This blocks nothing
  but the avatar and the GIF that show the icon.
  Answered (Tore, 2026-12-08): as recommended: a distinct VivArcDi mark for the application, the README
  and the repository avatar, "Arc" only in text, plus the non-affiliation line.
  Amended (Tore, 2026-12-10, in chat): the mark is a band-aid over a white V on a red disc, with a
  sextant in the colours of Arc on its pad and two waves below; it carries no Arc symbol.
  Amended (Tore, 2026-12-10, in chat): the mark is delivered by this spec, not by
  [079](../079-app-icon/spec.md): the README and the avatar (#517, #518) and the icon of VivArcDi's own
  application and package (FR-11). 079 remains only for Vivaldi's own icon.
- [x] **Q-2. Supported Vivaldi versions at launch.** Recommendation: the stable and snapshot builds that
  have green live checks on the beta date, with 8.3 stable and 8.4 snapshot as the minimum once #423 and
  #424 are closed; the selector file is 8.1 on both, named on the compatibility page. If one channel is red
  for a product reason at the date, the beta ships for the green one and the page lists the other as not
  supported yet. Option: delay the beta until both are green.
  Answered (Tore, 2026-12-08): as proposed; the beta must work on the supported versions, which are the
  stable and snapshot builds with green live checks at the beta date, 8.3 stable and 8.4 snapshot as the
  minimum once #423 and #424 are closed.
- [x] **Q-3. Apple Developer ID.** Recommendation: not for the beta; keep the Open Anyway flow of FR-7 and
  revisit when downloads justify the yearly cost. Option: sign before the announcement, which removes the
  first-launch step but not App Management.
  Answered (Tore, 2026-12-08): no Apple Developer ID for the beta; revisit if there is interest.
- [x] **Q-4. Announcement order.** Recommendation: the Vivaldi forum (Modding section), then
  r/ArcBrowser, then r/Vivaldi, then Show HN, then Awesome-Vivaldi; each after AC-18, with the word
  "Beta" in the title, and each opened only while the latest nightly is green.
  Answered (Tore, 2026-12-08): the proposed order is good.
- [x] **Q-5. Where the changelog starts.** Recommendation: at the first beta version, with one "Before the
  beta" line linking the GitHub releases; the history from 0.3.0 to the beta is more than eighty versions
  and was not written for users. Option: backfill from 0.3.0, the first tagged release
  ([006](../006-versioning-and-releases/spec.md)).
  Answered (Tore, 2026-12-08): as proposed: the changelog starts at the first beta version with a "Before
  the beta" line.
- [x] **Q-6. A pre-release flag.** Retired: marking every `0.x` release pre-release would make
  `/releases/latest` return 404 (GitHub excludes pre-releases), so the in-app update check
  (`installer/vivarcdi/releases.py` line 11) and the links in `README.md` line 59 and
  `docs/manual/getting-started.md` line 18 would break, and it would cost an amendment to
  [006](../006-versioning-and-releases/spec.md) plus code to read `/releases`, all for a label.
  Answered (Tore, 2026-12-08): keep normal releases; the word "Beta" appears in the README, in the notes
  of every release and in the announcement title; `0.x` already says it is not `1.0`.

- [x] **Q-7. Two more items that will never come.** A separate profile for each space and the two-finger
  swipe between spaces.
  Answered (Tore, 2026-12-08): add both. The swipe was dropped after the probe of 2026-11-08; the profile
  reason is deduced from the architecture and is to be corrected if a way is found.
- [x] **Q-8. A status for what is built but not verified.**
  Answered (Tore, 2026-12-08): add `In progress`, defined on the page.
- [x] **Q-9. Snapshot builds.** This narrows Q-2.
  Answered (Tore, 2026-12-08): the stable build must have green live checks to be called supported; the
  snapshot is best effort. Unclassified failures do not block the beta (AC-16).

- [x] **Q-10. When the stable build is supported.** This replaces the green-checks rule of Q-2 and Q-9.
  Answered (Tore, 2026-12-09): it is supported when no product failure touches a main flow, with the
  known problems listed.

- [ ] **Q-11. How the recording is made and what is open.**
  - **Q-11a. The scene script.** Recommendation: it stays outside the repository (a scratch file run
    once with the lab); the repository keeps only the GIF and the steps of the design. A script under
    `scripts/live/` would be code with its own tests and an amendment of
    [046](../046-live-verification/spec.md).
  - **Q-11b. Does the PiP window appear in the screen capture?** Not known without trying: the
    recording is a macOS screen recording and a PiP window is a native always-on-top window. The first
    take of T12 decides. If it does not appear, the options are a second capture of that window or a
    shorter scene without it, which Tore would have to accept as an amendment of FR-10.
  - **Q-11c. Little Arc.** Not known without trying: whether the lab's Little Arc window opens with a
    link from the lab (it is a separate Vivaldi window, outside `window.html`). If it cannot be opened
    by CDP, the scene opens it with the shortcut by keyboard events and the take shows whether it
    appears.
  - **Q-11d. Size.** Recommendation: 1.5 MiB, about nine times today's file (175 KB) and four times the
    largest sibling (`peek.gif`, 342 KB), for roughly thirty seconds. Option: split the GIF in two
    shorter ones, which changes the scope of FR-10.
  - **Q-11e. Platform.** Recommendation: record on macOS only (Tore's machine, 8.3 stable); Debian is
    not needed for one image.

  - **Answered (Tore, 2026-12-24, in chat).** The recording of 2026-12-09 had banded colors, altered
    icons and a window cut at the bottom, so it is replaced. Q-11a stands: the scripts stay outside the
    repository. Q-11b no longer applies: Picture-in-Picture, Today and Library leave the README
    recordings. Q-11c: Little Arc opens with its shortcut and is captured over the main window. Q-11d: five
    short WebP files instead of one GIF. Q-11e: macOS, in a virtual machine made for the recordings.

## References

- [specs/README.md](../README.md): the index, the statuses and the format of the criteria.
- [CONTRIBUTING.md](../../CONTRIBUTING.md): the workflow, the branches and the release rules.
- [006 Versioning and releases](../006-versioning-and-releases/spec.md): the tag and release by CI.
- [091 A test that keeps the spec index true](../091-spec-index-test/spec.md): the model of the checks.
- [079 Application icon](../079-app-icon/spec.md): Vivaldi's own icon; not the mark of Q-1.
- [016 Plug-and-play installer](../016-plug-and-play-installer/spec.md): the app and the icon files of FR-11.
- [README.md](../../README.md) and [docs/manual/roadmap.md](../../docs/manual/roadmap.md): what moves and
  what is stale today.
- [docs/architecture.md](../../docs/architecture.md#selectors): how the catalog picks a selector file.
- [#423](https://github.com/valsar6/VivArcDi/issues/423) and
  [#424](https://github.com/valsar6/VivArcDi/issues/424): the live checks that must be green.
- [Keep a Changelog](https://keepachangelog.com) and [Semantic Versioning](https://semver.org): the changelog
  format.
- [Contributor Covenant](https://www.contributor-covenant.org): the code of conduct.
