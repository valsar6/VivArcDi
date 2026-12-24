# 098 Public beta: design

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-08 (in chat) |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-08) |
| Tasks | [tasks.md](tasks.md) |
| Builds on | [091 design](../091-spec-index-test/design.md) (the docs test), [006](../006-versioning-and-releases/spec.md) (tags and releases), [047](../047-snapshot-watch/spec.md) (the nightly checks), [017](../017-package-managers/spec.md) (the manual checklists) |

It says **how**; the spec says **what**. Every page is measured on `origin/main` `cadc535d`
(2026-12-08, version `0.86.0`) and the numbers it carries are the ones of that day. This is a
documentation spec: no module, selector, `config.json` or payload behavior changes. The only code is
the release-notes unit of FR-4, which composes two lines of a release body and nothing that runs in
Vivaldi.

## Approach

```text
README.md (under 200 lines) ──> first screen: what, Beta, GIF, three steps, links, disclaimers, uninstall
  one line ──> docs/commands.md        the command line installer, the commands, its options
  one line ──> docs/manual/settings.md the config.json options
  one line ──> docs/not-yet.md (FR-3)  docs/compatibility.md (FR-1)  the manual
docs/manual/roadmap.md -> two lines -> docs/not-yet.md

tests/structure/PublicBeta.test.ts
  reads README.md, docs/compatibility.md, docs/not-yet.md, CHANGELOG.md,
        src/selectors/index.json, package.json, specs/, .github/ISSUE_TEMPLATE/bug-report.yml,
        SECURITY.md, CODE_OF_CONDUCT.md
  parser in tests/structure/support/, fake text for AC-3, AC-5, AC-6, AC-7, AC-9
  uses SelectorCatalog.bestMatch (src/core/dom/SelectorCatalog.ts:48) as the coverage rule of AC-2

CHANGELOG.md ──> scripts/release/ReleaseNotes.ts ──> .github/workflows/tests.yml
                 compose(version, repo)               upload-packages: checkout, npm ci,
                                                      prepend the block to notes.md, one gh release edit
```

The test never calls the network, `git` or `gh` (AC-8 to AC-11 are file-based, NFR-1 of 091 applies).
Only the workflow step calls `gh`, and it calls the unit, not the test.

## The files (new, rewritten or gaining a section)

| File | Holds | FR | Task |
|---|---|---|---|
| `README.md` (rewritten) | Under 200 lines: the first screen of FR-2 | FR-2, FR-5, FR-7 | T1 |
| `docs/commands.md` | The command line installer, the commands table, `--mode`, updates, detail from the README | FR-2 | T5 |
| `docs/manual/settings.md` (gains `## Options in config.json`) | The `config.json` options that left the README | FR-2 | T5 |
| `docs/compatibility.md` | The supported Vivaldi versions, their selector file, the systems, what an unsupported version gets | FR-1 | T2 |
| `docs/not-yet.md` | Every unbuilt Arc feature with its spec and criteria, the never list, the exceptions | FR-3 | T2 |
| `docs/manual/roadmap.md` (reduced) | Two lines that link `docs/not-yet.md` | FR-3 | T2 |
| `CHANGELOG.md` | Keep a Changelog, newest first, from `0.87.0` | FR-4 | T3 |
| `.github/ISSUE_TEMPLATE/bug-report.yml` | The bug form of FR-6, Vivaldi version and diagnosis required | FR-6 | T4 |
| `.github/ISSUE_TEMPLATE/feature-request.yml` | Points at `docs/not-yet.md` and the spec flow | FR-6 | T4 |
| `.github/PULL_REQUEST_TEMPLATE.md` | The spec link, the task ticks, `make check` | FR-6 | T4 |
| `SECURITY.md` | A private reporting channel and the supported versions | FR-6 | T4 |
| `CODE_OF_CONDUCT.md` | Contributor Covenant 2.1 with a contact channel | FR-6 | T4 |
| `scripts/release/ReleaseNotes.ts` | Composes the notes block of a version | FR-4 | T6 |
| `tests/release/ReleaseNotes.test.ts` | The unit's own test | FR-4 | T6 |
| `tests/structure/PublicBeta.test.ts` | AC-1 to AC-13 | FR-9 | T8 |
| `tests/structure/support/PublicBetaInput.ts` | The texts and facts the checks read | FR-9 | T8 |
| `tests/structure/support/PublicBetaInputReader.ts` | The only file-system access of the checks | FR-9 | T8 |
| `tests/structure/support/Compatibility.ts` | Parses the version table, reports AC-2 and AC-3 | FR-1 | T8 |
| `tests/structure/support/MissingFeatures.ts` | Parses `docs/not-yet.md`, reports AC-4 to AC-7 | FR-3 | T8 |
| `tests/structure/support/Changelog.ts` | Parses the changelog, reports AC-8 and AC-9 | FR-4 | T8 |
| `tests/structure/support/Repository.ts` | Checks the bug form, `SECURITY.md`, `CODE_OF_CONDUCT.md` | FR-6 | T8 |

Changed: `docs/manual/getting-started.md` (the disclaimers of FR-5, T1), `docs/manual/README.md`,
`docs/manual/assets.md`, `docs/manual/tab-bar.md` (the links that pointed at the old roadmap anchors,
T2), `scripts/release/cli.ts` (the `notes` command, T6), `.github/workflows/tests.yml` (the upload
step, T6), `package.json`, `package-lock.json`, `installer/vivarcdi/__init__.py` (the minor bump,
T7).

## The README (FR-2, FR-5, FR-7, AC-1, AC-14)

The page keeps this order and nothing else; every deeper fact lives on the page it links.

| # | Block | Content |
|---|---|---|
| 1 | Head | The existing icon at 96 px, the title, the tagline, and **Beta** in the tagline line |
| 2 | One paragraph | What VivArcDi is and that it runs on macOS and Debian |
| 3 | Before and after | The existing GIF, `docs/manual/images/vivarcdi/before-after.gif`, with its one-line caption |
| 4 | Install in three steps | 1. Install Vivaldi. 2. Install VivArcDi, split by system into three sub-items: macOS with Homebrew (the command), macOS with the `.dmg` from the Releases page, Debian with the `.deb` from the Releases page. 3. Open VivArcDi and click **Install**, then restart Vivaldi |
| 5 | What works | Six bullets, one per manual page, each a link: Favorites, pinned tabs, folders and Library (`docs/manual/tab-bar.md`), Peek (`peek.md`), Little Arc (`little-arc.md`), Today (`today-and-keyboard.md`), sync (`sync.md`), incognito (`incognito.md`) |
| 6 | Missing and supported | One line to `docs/not-yet.md` and one to `docs/compatibility.md` |
| 7 | Disclaimers | The paragraph below, word for word with the manual |
| 8 | Install notes by system | Three short blocks, one per system, under a heading such as `## How it installs`. macOS, Homebrew: the command adds the third-party tap `valsar6/homebrew-vivarcdi` by itself; the cask is not Apple-notarized because the project has no Apple Developer ID (a cost choice, not a known defect); Homebrew clears the quarantine flag and applies updates. macOS, `.dmg`: Open Anyway on the first launch; App Management again after each VivArcDi update because the signature is local. Debian: the `.deb` installs `/etc/apt/sources.list.d/vivarcdi.sources` and the Ed25519 public key `/usr/share/keyrings/vivarcdi-archive-keyring.gpg` (`Signed-By`); the repository is signed; after the first `.deb`, `apt update` and `apt upgrade` keep VivArcDi current; `sudo apt purge vivarcdi` removes the source and the key |
| 9 | Uninstall | The uninstall sentence below, the same words as in the manual, with the link to `docs/commands.md#uninstall` |
| 10 | Docs | The manual, commands, settings, contributing, specs, license; then the Credits section and the theme table, shortened |
| 11 | Development | One line to `CONTRIBUTING.md` |

The disclaimer paragraph, copied into `docs/manual/getting-started.md` under a `## Before you install`
heading with the uninstall sentence of block 9 (only the relative link targets differ):

> VivArcDi modifies Vivaldi's own files. It is not made or supported by Vivaldi and may break when
> Vivaldi updates. It is not affiliated with or endorsed by Arc, The Browser Company, Atlassian or
> Vivaldi. macOS support was verified by the author; Debian is used daily by the author.

The uninstall sentence:

> To remove VivArcDi, uninstall it from the VivArcDi app or the package you installed it with; with the
> command line installer, run `python3 installer uninstall`.

- Each per-feature section of the old README (Favorites, Pinned tabs, Peek, Little Arc, the space
  header, the folder panel, the Today archive, Copy URL, Incognito, the sidebar look, Library and the
  "+" menu, workspace sync) is dropped: the manual page already holds it, with pictures. Credits and
  the License stay, shortened, because nothing else carries them.
- The "## Roadmap" table is replaced by the line to `docs/not-yet.md`.
- AC-1 counts the lines of the file: `wc -l`, that is the number of `\n` characters. The rewrite keeps
  it below 200 with room to spare; the target is 130 to 170.
- The image is `docs/assets/vivarcdi-icon.png`, the mark that Q-1 decides; the application icon
  inside Vivaldi stays with [079](../079-app-icon/spec.md) (Draft). The non-affiliation line of the paragraph says
  "Arc" in text only.
- "What works" names a feature only while its spec is `Implemented` in the index (NFR-2): 097 is left
  out until its row flips, and the list is re-read when it is written.

## docs/compatibility.md (FR-1, AC-2, AC-3, AC-15, NFR-4)

The page keeps one table with exactly these three columns and this order; the parser reads it and no
other:

```markdown
## Supported Vivaldi versions

| Vivaldi | Channel | Selector file |
|---|---|---|
| 8.3.4191.52 | stable | 8.1 |
| 8.4.4250.3 | snapshot | 8.1 |
```

- A row is read when the first cell is a four-part version (`\d+\.\d+\.\d+\.\d+`), the second is
  `stable` or `snapshot`, and the third is a catalog name (`\d+\.\d+`). Rows of other tables are
  ignored, so the systems table below the version table may have any shape.
- **Coverage** is the rule of [docs/architecture.md](../../docs/architecture.md#selectors) lines
  227-235, called as `SelectorCatalog.bestMatch(versions, version)` of
  `src/core/dom/SelectorCatalog.ts:48`: the newest catalog not newer than the running Vivaldi. The
  test imports that method, so the page and the payload can never disagree about the rule.
- The rest of the page, in this order: a sentence that "supported" means the versions below with green
  nightly checks on the beta date; `## Not supported yet` with a channel and its issue link when FR-1
  leaves one out; `## A version outside this list` (a newer Vivaldi uses the newest file and may
  break; an older one leaves VivArcDi inactive, per `docs/architecture.md` lines 233-235; how to
  report it, linking the bug form); `## Systems` with macOS 12.0
  (`packaging/macos/VivArcDi.spec` line 69) and Debian 13 with `python3` 3.9 or newer and
  `python3-tk` (`packaging/debian/templates/control` lines 3-5).
- The version numbers are re-read on the beta date, when #423 and #424 are closed (AC-16). The
  selector file is `8.1` while `src/selectors/index.json` holds `["8.1"]`.
- The reminders are not measured in the lab: `docs/architecture.md` is the source of the two
  outcomes, and FR-1 names it.

## docs/not-yet.md (FR-3, AC-4 to AC-7, AC-15)

The page is the single source for unbuilt features. It keeps two tables, each under its own heading,
and prose the parser ignores.

```markdown
## Missing features

| Feature | In Arc | Spec | Status | Criteria |
|---|---|---|---|---|
| Arc Light theme | One command gives all of Vivaldi a light Arc look. | [029](../specs/029-arc-light-theme/spec.md) | Draft | 029/AC-1, 029/AC-4 |

## Not an Arc feature

| Spec | Why |
|---|---|
| [090 GitHub token refresh](../specs/090-github-token-refresh/spec.md) | A fix to the GitHub token, not a behavior Arc has. |
```

- **Row format, exact.** Five columns in that order. `Feature` is plain text; `In Arc` is one
  sentence; `Spec` is exactly one relative link to `../specs/NNN-name/spec.md`; `Status` is the status
  of the index (`Draft` or `Approved`, since the page lists what is missing); `Criteria` is a
  comma-separated list of `NNN/AC-n` of that same spec, or `–`.
- **Exceptions, exact.** The second table has two columns, `Spec` holding one link per row and `Why`
  one sentence. Only 090 is listed today, as FR-3 says.
- **Never list.** `## What will never come` holds four bullets: Arc Max AI (a Vivaldi-side service,
  not an interface), Easels (no Vivaldi host), shared spaces (no shared backend), the mobile browsers
  (VivArcDi patches the desktop interface). Prose, not a table, and the parser does not read it.
- **Anchors the manual links to.** FR-3 keeps the manual chapter and the mockup links working, so the
  headings the old `roadmap.md` gave keep their anchor text in the new page: `## Arc Light theme`,
  `## Theme color per space`, `## Auto-hide tab bar`, `## Split view by drag`, `## Command panel`,
  `## Boosts and Zap`, `## Annotated screenshots`. They hold the Arc behavior and the mockup of the
  row (`images/mockups/theme-color.gif` for 019); the table above links its `Feature` cell to them
  when a section exists. `docs/manual/assets.md` and `docs/manual/README.md` retarget their links to
  `../not-yet.md#<anchor>`; the pinned-and-space-menus mockup of the built 027 points at
  `tab-bar.md#pinned-tabs`, since 027 left the page.
- **The rows of the beta.** Measured on the index at `cadc535d`: 019, 021, 022, 023, 024, 025, 033,
  072, 074, 076, 077, 078, 079, 080, 081, 094, 096, 097, and 090 as the exception. The list is
  re-read when the page is written; the test is what keeps it true afterwards.
- `docs/manual/roadmap.md` keeps its title and becomes two lines: the link to `docs/not-yet.md` and
  the sentence that the mockups live there. The chapter stays in the manual index.

## CHANGELOG.md (FR-4, AC-8, AC-9, Q-5)

[Keep a Changelog](https://keepachangelog.com) with SemVer, newest first, starting at the first beta
version. Before the first entry, a paragraph that links the GitHub releases instead of backfilling
(Q-5):

```markdown
# Changelog

All notable changes to VivArcDi are recorded here. The format is
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and VivArcDi follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions before 0.87.0 are not listed here; their notes are in the
[GitHub releases](https://github.com/valsar6/VivArcDi/releases).

<a id="0.87.0"></a>
## [0.87.0] - 2026-12-08

### Added
- A README, a compatibility page and a missing-features page for a first-time visitor.
```

- **Entry format, exact.** An anchor line `<a id="<version>"></a>`, then a level-2 heading
  `## [<version>] - <YYYY-MM-DD>` with the same version, then at least one `### Added`, `### Changed`,
  `### Fixed` or `### Removed` section with at least one `- ` item. The explicit anchor is what the
  release notes link to: GitHub's own heading slugs drop the dots of a version, and a link computed
  from those slugs would break the day a heading changes. Whether github.com follows an explicit
  `<a id>` fragment is not measured (Risks).
- **"Before the beta" line.** A paragraph before the first anchor that links
  `https://github.com/valsar6/VivArcDi/releases`. The parser requires it.
- **Parser rules** (`support/Changelog.ts`, AC-8 and AC-9):
  - every level-2 heading is a version entry, or the message `## <heading> is not a version entry`;
  - the versions are unique (`0.87.0 is listed twice`) and strictly descending
    (`0.86.0 comes after 0.87.0`);
  - the first version equals `package.json` (`the first entry is 0.86.0, package.json says 0.87.0`);
  - every anchor names the version of its heading, and every entry has its section and item;
  - the "Before the beta" line exists.
- T3 writes the 0.87.0 entry; T7 reads the version late and renumbers the entry and its anchor if the
  bump is not 0.87.0, in the same commit as the bump.

## Release notes: the unit and the workflow (FR-4, AC-10, AC-11, NFR-1)

The notes are generated by `gh release create … --generate-notes`
(`.github/workflows/tests.yml` line 152) and edited with a Download section by `upload-packages`
(lines 171-192). The word "Beta" and the changelog link go into that edit, composed by a unit so a
test can prove them without `gh` or the network.

```ts
export class ReleaseNotes {
  /**
   * @param version The released version.
   * @param repo The GitHub repository as `owner/name`.
   * @returns The markdown block to put before the generated notes.
   */
  public compose(version: SemanticVersion, repo: string): string;
}
```

| Version | Block |
|---|---|
| `0.x.y` | `## Beta` then a line: "VivArcDi is in beta: behavior and interface can still change. What changed in 0.87.0: [changelog entry 0.87.0](https://github.com/<repo>/blob/main/CHANGELOG.md#0.87.0)." |
| `1.0.0` and later | `## What changed` then the same line without "in beta" |

The block ends with a blank line. The URL is `https://github.com/{repo}/blob/main/CHANGELOG.md#{version}`,
the fragment of the entry's `<a id>` (AC-11); the `## Beta` heading is the word of AC-10.

- `scripts/release/cli.ts` gains the command `notes --tag <tag> [--repo <owner/name>]`, default repo
  `valsar6/VivArcDi`, which prints the block and nothing else; a tag that is not `v<major.minor.patch>`
  exits with the usage line and code 2, as today.
- `.github/workflows/tests.yml`, `upload-packages`: the job gains `actions/checkout@v7`,
  `actions/setup-node@v7` (`node-version-file: .nvmrc`, `cache: npm`) and `npm ci`, because the step
  now runs `npm run release`. The step becomes:

```sh
gh release view "${TAG}" --json body --jq .body > notes.md
edited=false
if ! grep -qF "CHANGELOG.md#${version}" notes.md; then
  npm run -s release -- notes --tag "${TAG}" --repo "${GITHUB_REPOSITORY}" > header.md
  cat header.md notes.md > combined.md && mv combined.md notes.md
  edited=true
fi
if ! grep -q '^## Download' notes.md; then
  # the Download section, as today
  edited=true
fi
if [ "${edited}" = true ]; then gh release edit "${TAG}" --notes-file notes.md; fi
```

- Untouched (Q-6, NFR-1): the `release` job, its tag, `--title`, `--generate-notes` and the release
  status; no pre-release flag; `/releases/latest`, the update check of
  `installer/vivarcdi/releases.py` line 11 and the links of `README.md` and
  `docs/manual/getting-started.md` that use it.
- `tests/release/ReleaseNotes.test.ts` proves the unit alone: the beta block below 1.0.0, its absence
  at 1.0.0, and the URL. The AC-10 and AC-11 tests in `PublicBeta.test.ts` prove the same against the
  real `package.json` version and the real changelog, as FR-9 groups the checks of FR-4.

## Issue forms and repository files (FR-6, AC-12, AC-13)

`.github/ISSUE_TEMPLATE/bug-report.yml` is a GitHub issue form whose fields are fixed, because the
check reads them by label:

| id | Type | Label | Required | Content |
|---|---|---|---|---|
| `vivaldi-version` | input | Vivaldi version | yes | "Vivaldi menu > Help > About" |
| `os` | input | System and version | yes | macOS or Debian and the version |
| `install-method` | dropdown | How VivArcDi was installed | yes | macOS app, Homebrew, Debian package, apt repository, command line installer, from source |
| `diagnosis` | textarea | Diagnosis | yes | "Copy it from VivArcDi Settings, or run `python3 installer status` and paste the output." |
| `steps` | textarea | Steps to reproduce | yes | |
| `expected` | textarea | What you expected | yes | |
| `searched` | checkboxes | | yes | "I searched the open and closed issues" |

`feature-request.yml` asks for the Arc behavior, the link to `docs/not-yet.md` (the page it should
check first) and the spec flow of `CONTRIBUTING.md`. `PULL_REQUEST_TEMPLATE.md` asks for the spec
link, the tasks ticked and `make check`. `SECURITY.md` names the private channel (GitHub's "Report a
vulnerability", `https://github.com/valsar6/VivArcDi/security/advisories/new`), the supported
versions (`docs/compatibility.md`) and what is in scope. `CODE_OF_CONDUCT.md` is the Contributor
Covenant 2.1 with a contact channel (the same advisory form for sensitive reports).

`support/Repository.ts` reads them without a YAML library: the form is checked for a field with
`label: Vivaldi version` and `required: true`, and a field with `label: Diagnosis` whose description
names both `VivArcDi Settings` and `installer status`. The messages: `the bug report has no Vivaldi
version field`, `the bug report has no diagnosis field that names VivArcDi Settings and installer
status`, `SECURITY.md is missing`, `CODE_OF_CONDUCT.md is missing`, `SECURITY.md names no private
reporting channel`, `CODE_OF_CONDUCT.md is not the Contributor Covenant`.

## Repository settings (FR-6, AC-17)

Not a file: the lead runs this once, when the beta work merges, and Tore reads the Settings page:

```sh
gh api -X PATCH repos/valsar6/VivArcDi \
  -f 'description=Make Vivaldi behave like Arc, on macOS and Debian' \
  -F has_wiki=false
gh api -X PUT repos/valsar6/VivArcDi/topics \
  -f 'names[]=vivaldi' -f 'names[]=arc' -f 'names[]=browser-mod' \
  -f 'names[]=macos' -f 'names[]=debian'
```

The repository PATCH ignores `topics`; they have their own endpoint, the `PUT` above (applied that
way on 2026-12-08).

`gh repo edit` is not used: its wiki flags changed across `gh` versions, while the API fields are
stable. The description is the one of the README; the topics are the five of FR-6.

## The structure test and its parser (FR-9, AC-1 to AC-13)

One test file, `tests/structure/PublicBeta.test.ts`, in the `npm test` run with 091. The parser sits in
`tests/structure/support/`, takes text and facts as arguments and does no I/O; the checks return one
sentence per problem and the test asserts the list is empty, so a failing run prints every drift at
once.

| Class | Responsibility | Fake input |
|---|---|---|
| `PublicBetaInput` | Plain type: the texts, `packageVersion`, `selectorVersions`, the spec folders and the index text | – |
| `PublicBetaInputReader` | Reads the repository root into a `PublicBetaInput`; the only file-system access | – |
| `Compatibility` | `parse(text)` reads the version table; `problems(available)` reports a version with no covering file (AC-3) and a row that names another file than the covering one | AC-3 |
| `MissingFeatures` | `parse(text)` reads the two tables; `problems(indexText, folders)` reports a status that disagrees (AC-5), a row whose feature is not missing, a folder that does not exist, an unbuilt spec without a row (AC-6) and a criterion that does not exist (AC-7) | AC-5, AC-6, AC-7 |
| `Changelog` | `parse(text)`; `problems(packageVersion)` reports order, duplicates, the first entry and the "Before the beta" line (AC-8, AC-9) | AC-9 |
| `Repository` | `problems(bugReport, security, conduct)` of AC-12 and AC-13 | AC-12, AC-13 |

```ts
export interface SupportedVersion { version: string; channel: string; selector: string }

export class Compatibility {
  static parse(text: string): Compatibility;
  rows(): readonly SupportedVersion[];
  problems(available: readonly string[]): string[];
}

export class MissingFeatures {
  static parse(text: string): MissingFeatures;
  problems(indexText: string, folders: readonly SpecFolder[]): string[];
}

export class Changelog {
  static parse(text: string): Changelog;
  versions(): readonly string[];
  problems(packageVersion: string): string[];
}

export class Repository {
  problems(bugReport: string, security: string | undefined, conduct: string | undefined): string[];
}
```

- AC-2 and AC-4 read the real files only (no fake input): their names say the real pages agree.
  AC-3, AC-5, AC-6, AC-7 and AC-9 each run a made-up input that fails on purpose, and AC-6 and AC-7
  also run the real input, so the page and the parser are both proved.
- `SelectorCatalog.bestMatch` is imported from `src/core/dom/SelectorCatalog.ts`, so the coverage
  rule of the page is the rule of the payload.
- `MissingFeatures.problems` takes the index text and calls `SpecIndexRows.parse` and the folder
  facts of `SpecFolders` (both of 091), so phases, statuses and criteria are read the same way.
- The criteria of a spec are read with `^\|\s*(AC-\d+[a-z]?)\s*\|` over its `spec.md`.
- Messages, one per problem: `<version>: no selector file in src/selectors/index.json covers it`,
  `<version>: the row names <file>, but the covering file is <file>`, `<folder>: the page says
  <status>, the index says <status>`, `<folder>: a status that is not missing`, `<folder>: no such
  spec folder`, `<folder>: <NNN>/AC-n does not exist`, `<folder>: <status> and not in the missing
  features page`, `<version> is listed twice`, `<version> comes after <version>`, `the first entry is
  <version>, package.json says <version>`, `## <heading> is not a version entry`, `the "Before the
  beta" line is missing`, and the six of the repository files above.
- Not checked: the prose of the disclaimers, the never list and the Arc behavior of each row (manual
  AC-15); the status table of `docs/manual/README.md` (T2 makes it agree by hand); the mockup images.
- AC-1 counts `README.md` with `wc -l` (the `\n` characters) and fails at 200 or more.

## Acceptance criteria and tests

Test names are the `auto:` texts, verbatim. The test files are in `tests/structure/` and
`tests/release/`.

| AC | Check | File |
|---|---|---|
| AC-1 | auto: `the README stays under two hundred lines` | `tests/structure/PublicBeta.test.ts` |
| AC-2 | auto: `every supported Vivaldi version has a selector file` | same |
| AC-3 | auto: `a supported version without a selector file is reported` | same (fake input) |
| AC-4 | auto: `the missing features agree with the spec index` | same |
| AC-5 | auto: `a feature row with a stale status is reported` | same (fake input) |
| AC-6 | auto: `every unbuilt feature spec is listed in the missing features page` | same (fake and real) |
| AC-7 | auto: `the missing features cite criteria that exist` | same (fake and real) |
| AC-8 | auto: `the changelog has one entry per released version` | same |
| AC-9 | auto: `a changelog entry out of order is reported` | same (fake input) |
| AC-10 | auto: `a release below 1.0.0 says Beta in its notes` | same (composes for `package.json`) |
| AC-11 | auto: `the release notes link the changelog entry` | same (composes and reads `CHANGELOG.md`) |
| AC-12 | auto: `the bug report asks for the Vivaldi version and the diagnosis` | same |
| AC-13 | auto: `the repository ships a security policy and a code of conduct` | same |
| AC-14 to AC-18 | manual | the checklist of T9 |

The unit's own test, in `tests/release/ReleaseNotes.test.ts`, has its own names
(`release notes carry the beta line below 1.0.0`, `release notes link the changelog entry`,
`release notes drop the beta line at 1.0.0`).

AC-10 and AC-11 are the composition of the notes, not a page: they read the real `package.json` and
`CHANGELOG.md` and assert the block the workflow will publish. The unit test proves the same
composition on made-up versions, since FR-4 asks for the unit's own test; FR-9's one-file rule is
kept for the checks.

## Docs and version (branch, T7)

The implementation branch is `features/public-beta` from `origin/main`, so CONTRIBUTING's branch
table and spec 006 ask for a minor bump, read late: `0.86.0` to `0.87.0` today, in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py`. `npm run release -- check --base origin/main
--branch features/public-beta` and `make check` are green before the pull request. NFR-1's "no
version bump" is read as "no payload version change": the repository's own branch policy requires the
bump, and the [public beta spec](spec.md) was itself merged from a `features/` branch that bumped
`0.85.0` to `0.86.0`. This design follows CONTRIBUTING.

## Risks

| Risk | Mitigation |
|---|---|
| The pages contradict each other: a version, a file or a status written twice | Each fact has one home: versions only in `docs/compatibility.md`, statuses only in `specs/README.md` (mirrored by the test), the selector file only in the compatibility row; the README and the manual link, they do not repeat |
| The parser calls the network, `git` or `gh` | It reads files and text; AC-8 to AC-11 are file-based; only the workflow calls `gh` and it calls the unit |
| The explicit `<a id>` fragment is not followed by github.com | Not measured; the first release's notes are read by hand (T9); the fallback is a link to `CHANGELOG.md` without a fragment, which amends AC-11 with Tore |
| A heading written slightly differently stops the changelog check | The message names the heading; the format is in this design and in the changelog's own intro |
| The issue form is reflowed and the label check misses it | The check names the missing label; the form is exercised on the first issue |
| A version of the page comes from a red channel at the beta date | FR-1 requires the issue links and the "Not supported yet" section; AC-16 is the manual check |
| AC-6's rule that an `Implemented` row is stale goes beyond AC-5's wording | AC-4 says a row agrees with the index; FR-3 and NFR-2 say the page lists what is missing, so a row that matches an `Implemented` spec is reported as not missing. The fake input of AC-5 proves it |
| `npm ci` in the upload job fails and the Download section is never added | The step is the one that already edits the notes; a failure is loud in the workflow and the packages stay uploaded |
| The README drops a fact that only it carried | The pages that take each block are listed above; T9 reads the README against FR-2, FR-4, FR-5 and FR-7 |
| The claims of the design are measured today and the beta is later | The version numbers and the index rows are re-read when the pages are written; the test keeps them true afterwards |
| The image of Q-1 is not the one the spec's After describes | The mark is delivered here: the README and the avatar (#517, #518) and the app and package icon ([amendment of 2026-12-10](#amendment-of-2026-12-10-the-mark-on-the-app-and-the-package)); 079 is only Vivaldi's own icon |

## Amendment of 2026-12-08 (Q-7 to Q-9)

- `docs/not-yet.md` takes the status `In progress` and defines it. `MissingFeatures` accepts it only
  where the index says `Approved` (AC-19). Whether the code is in `main` is not checked by a test.
- The never list holds six bullets.
- `docs/compatibility.md` keeps its version table, calls a stable build supported when no
  product failure touches a main flow (Q-10), calls the
  snapshot best effort, and replaces "Not supported yet" with "Known problems" (FR-1, AC-16).

## Amendment of 2026-12-09 (install by system)

- README blocks 4 and 8 change (FR-2, FR-7, AC-14): step 2 is split by system and the unsigned and
  sources explanation is stated per system. The three steps stay.
- The Debian facts are those of `packaging/debian/templates/vivarcdi.sources` (`Signed-By`),
  `postinst` (keyring copied to `/usr/share/keyrings/`), `postrm` (purge deletes the sources file and
  the keyring) and [017](../017-package-managers/design.md) (Ed25519 key). Homebrew facts are those of
  [017](../017-package-managers/spec.md) and [086](../086-brew-upgrade-applies/spec.md).
- The README stays under 200 lines (AC-1 unchanged, 101 lines today); the target of 130 to 170 holds.
- `docs/manual/getting-started.md` carries the same install-by-system text, with its own relative links.
- AC-1 to AC-13 and their test names do not change; AC-14 stays `manual`.

## Amendment of 2026-12-09 (the before/after recording)

Satisfies FR-10 and AC-20. It changes one image and the text around it; no code, test, selector or
version is touched (NFR-1). `README.md`, `docs/manual/README.md` and `docs/manual/assets.md` change in
the words named in T12 only.

### What the lab can and cannot do

Measured on `main` (`scripts/live/`):

- `npm run live` copies an installed Vivaldi to `~/.cache/vivarcdi/lab/<channel>-<version>`, deploys
  `dist/` into it, starts it on a throwaway profile and attaches the CDP `Driver` to `window.html`
  (`LiveRun.ts`, `lab.py`). `--probe <file>` runs a read-only script (`ProbeGuard` refuses storage,
  bookmark and prefs writes) and closes the lab (`LiveRun.with`). `--vivaldi <root>` and
  `--vivaldi-version` choose the build.
- The lab closes Vivaldi and deletes the profile when a run ends; there is no "keep it open" mode.
  A recording needs one: Vivaldi must stay open while the screen is recorded.
- The `Driver` clicks, hovers, drags, presses keys and evaluates in `window.html` (and in a tab with
  `evaluateInTab`). Peek, Favorites, folders, the space header and Today live in `window.html` and
  are within its reach. Little Arc and the PiP are separate native windows, outside `window.html`,
  and the `Driver` is attached to the one window target.
- The lab flags keep the interface animating while unfocused
  (`--disable-backgrounding-occluded-windows` and two others, `LiveOptions.ts`).

### How it is recorded

A recording session is made by hand with a scratch script, outside the repository (Q-11a), that
reuses what the lab already does and adds a screen recorder:

1. **Build and prepare.** `npm run build`, then prepare the lab copy of the 8.3 stable
   (`~/.cache/vivarcdi/lab/stable-8.3.4191.52` exists today). Two launches of the same copy: the first
   with its `vivarcdi/` folder removed (stock look, the state `lab.py prepare` leaves before
   `deploy`), the second after `deploy` (VivArcDi). Both use a fresh temporary profile built from
   `tests/live/profile/Preferences.json`, so nothing personal is on screen.
2. **Pin and check the version.** Lab copies update by Sparkle and a version label pins nothing. Before
   each take the script reads `Contents/Info.plist` of the lab app (`CFBundleShortVersionString`) and
   stops if it is not `8.3.x`; the number read is written in the `assets.md` row. The stable build
   installed today is `8.3.4191.52`; a newer `8.3.x` is accepted, `8.4` is not.
3. **Window and screen.** The lab window is set to a fixed rectangle at the top left (CDP
   `Browser.setWindowBounds`, or `osascript`), with the Dock and menu bar outside the crop.
4. **Capture.** `screencapture -v -R<x>,<y>,<w>,<h> take.mov` or `ffmpeg -f avfoundation -framerate 30
   -i "<screen index>:none" take.mov`, with Screen Recording allowed for the terminal in System
   Settings. A region of the screen is captured, not one window, so the PiP and Little Arc windows,
   which are separate windows, can land in the picture (Q-11b, Q-11c).
5. **Drive.** The scratch script starts the lab the way `LiveRun.with` does, then uses `Driver` calls
   for the `window.html` actions and `osascript` for the native ones. Nothing is done by hand during
   the take, so the timings repeat.
6. **Convert.** `ffmpeg -i take.mov -vf "fps=8,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse" before-after.gif`.
   `docs/manual/assets.md` says 800 px; the files in the repository are 900 x 516, and this one is 900
   wide to match them. The current `before-after.gif` is 6 frames of 2 s, not 8 fps. If the file is
   over 1.5 MiB, lower the colors to 96 or 64, drop to 6 fps, or cut seconds from the quiet scenes;
   never below 800 px wide.

### The fake Meet page

A local `index.html` served by `python3 -m http.server` on `127.0.0.1` (not committed): a dark grid
with three participant tiles and a bottom bar, titled `Standup (demo)`, with one `<video>` playing a
generated test pattern (`ffmpeg -f lavfi -i testsrc2=size=640x360:rate=24 -t 10 -pix_fmt yuv420p
demo.mp4`, looped, muted). Picture-in-Picture is entered from the video's overlay button, or with
`video.requestPictureInPicture()` after a click, which a CDP click satisfies. No network, account or
real call is involved, and no personal data is on the page.

### The scene script

About thirty seconds. Times are from the start of the GIF; the first part has no VivArcDi.

| s | Part | Action | How |
|---|---|---|---|
| 0-4 | Stock | Stock Vivaldi: default tab strip, three neutral tabs, standard toolbar | screen only |
| 4-5 | Cut | Hard cut to the VivArcDi launch, already open and settled | two takes joined with ffmpeg `concat` |
| 5-8 | Favorites | The Favorites grid; hover a tile, click one to open its page | `Driver.hover`, `click` |
| 8-11 | Pinned | A pinned tab shows its tile; click it | `Driver.click` |
| 11-14 | Folders and header | Open a folder (rows and a link); click the space header: folders collapse, then expand | `Driver.click` |
| 14-17 | Peek | Shift+click a link: Peek opens, scroll inside it, Expand | `Driver.press`, `click` |
| 17-21 | Little Arc | The command bar shortcut opens Little Arc with a short address, then it closes | keyboard events or `osascript` |
| 21-24 | Today | The clear bar archives a tab; the archive list shows the day group | `Driver.click` |
| Library | Library | The stock part shows the panel bar; with VivArcDi it is gone and the Library button at the bottom left opens Bookmarks, Downloads, History and Notes in the one column (097); about four seconds, taken from the quiet scenes | `Driver.click` |
| 24-30 | PiP | Open the fake Meet tab, enter PiP, switch to another tab: the PiP window stays on top for four seconds | `Driver.click`, `Driver.press` |

If the PiP window or Little Arc does not appear in the capture, Tore decides (Q-11b, Q-11c); the
scene is not changed without that answer.

### What goes in the repository

- `docs/manual/images/vivarcdi/before-after.gif`, at most 1.5 MiB (1,572,864 bytes), 800 to 900 px wide.
- Nothing else: not the `.mov`, not the scratch script (Q-11a), not the fake page or the test video.
  Their steps are written above. If Tore later wants the script, it goes under `scripts/live/` with
  tests and an amendment of [046](../046-live-verification/spec.md).

### Text that changes (T12)

- The alt text, `README.md` line 17 and `docs/manual/README.md` line 14: a current stock Vivaldi, then
  VivArcDi with Favorites, pinned tabs, folders, the space header, Peek, Little Arc, Today and a
  Picture-in-Picture window.
- The caption under each (`README.md` line 19, `docs/manual/README.md` line 16): the same in one
  sentence, with "Recorded on Vivaldi 8.3 stable."
- The `before-after.gif` row of `docs/manual/assets.md` (line 17): "Shows" lists the same features;
  "Used in" does not change. The tips line that says `scale=800` is corrected to `scale=900` only
  if the other recordings were measured that way (they are: 900 x 516).

### Acceptance criterion

| AC | Check | File |
|---|---|---|
| AC-20 | manual | the checklist of T12 |

AC-1 to AC-13 and their test names do not change. The only file a test reads that changes is
`README.md`, and its line count stays the same.

## Amendment of 2026-12-10 (the mark on the app and the package)

Satisfies FR-11 and AC-21 to AC-24. Measured on `origin/main` `b44fd783` (version `0.92.4`). It
changes two binary files and adds one test helper; no builder, template, payload file or selector is
touched (NFR-1).

### Today

| File | What it is | Who reads it |
|---|---|---|
| `packaging/assets/icon.png` | 256x256 RGBA, 1,061 bytes: a purple square on a transparent ground | `packaging/debian/build_deb.py` line 16 (`ICON_PATH`), copied at line 96 to `usr/share/icons/hicolor/256x256/apps/io.github.valsar6.vivarcdi.png` |
| `packaging/assets/icon.icns` | `icon.png` in one `ic08` entry, 1,077 bytes | `packaging/macos/VivArcDi.spec` line 61 (`BUNDLE(icon=...)`), so the `.app` and the `.dmg` that holds it |
| `packaging/assets/build_icns.py` | `IcnsWriter.convert(png)`; run as a script it rewrites `icon.icns` from `icon.png` (line 29) | the lead, by hand |
| `docs/assets/vivarcdi-icon.png` | The mark, 1024x1024 RGBA, 98,430 bytes, from `vivarcdi-icon.svg` (#518) | `README.md` line 2 |
| `tests/packaging/test_icns.py` | `IcnsTest`: the container equals `IcnsWriter().convert(icon.png)` (lines 13-16), the sizes (lines 18-25), 256 px square (lines 27-29), non-PNG refused (lines 31-33) | `make test-py` (`Makefile` line 22) |

### The files

| File | Change | Task |
|---|---|---|
| `packaging/assets/icon.png` | Replaced by `docs/assets/vivarcdi-icon.png` reduced to 256x256 RGBA, 8 bit, non-interlaced | T13 |
| `packaging/assets/icon.icns` | Rewritten by `python3 packaging/assets/build_icns.py` | T13 |
| `tests/packaging/png_image.py` (new) | `PngImage`, a standard-library PNG reader for the test | T13 |
| `tests/packaging/test_icns.py` | Two tests added to `IcnsTest`; the four existing tests stay | T13 |

The 256 size is fixed by the consumers: `ic08` is the 256x256 ICNS type, the `.deb` copies to the
`256x256` hicolor folder, and `test_the_source_icon_is_256_pixels_square` already asserts it. The
`.svg` is not rendered in the build: the 1024 PNG of #518 is the source.

### Making the icon (T13, by hand, once)

```sh
sips -z 256 256 docs/assets/vivarcdi-icon.png --out packaging/assets/icon.png
python3 packaging/assets/build_icns.py
```

`sips` is on every Mac; on Debian any resampler that keeps RGBA works (the test has a tolerance).
The output SHALL be 8-bit RGBA and non-interlaced (`file packaging/assets/icon.png`), which is what
`sips` writes from this source (measured in a scratch copy). No new script enters the repository:
the icon changes when the mark does, and the test catches a stale copy.

### PngImage (`tests/packaging/png_image.py`)

Standard library only (`zlib`, `struct`), like the installer and the other packaging tests.

```python
class PngImage:
    """An 8-bit RGB or RGBA, non-interlaced PNG decoded to RGBA rows."""

    def __init__(self, width: int, height: int, rgba: bytes) -> None: ...

    @classmethod
    def decode(cls, data: bytes) -> "PngImage":
        """Raises ValueError for a non-PNG, another bit depth or colour type, or an interlaced file."""

    def reduced(self, size: int) -> "PngImage":
        """A size x size copy, each pixel the alpha-weighted mean of its square block.
        Raises ValueError when size does not divide the width and the height."""

    def difference(self, other: "PngImage") -> float:
        """Mean absolute difference per channel on premultiplied colour and on alpha, 0 to 255.
        Raises ValueError when the sizes differ."""
```

- `decode` reads `IHDR`, joins every `IDAT`, inflates and undoes the five filter types (None, Sub,
  Up, Average, Paeth); an RGB file gets alpha 255.
- `reduced(256)` on the 1024 source averages 4x4 blocks; colour is weighted by alpha so the
  transparent corners do not darken the disc's edge.
- `difference` compares `colour * alpha / 255` per channel and alpha itself, averaged over the four
  channels of every pixel.

### The tests (`tests/packaging/test_icns.py`)

```python
MARK = Path(__file__).resolve().parents[2] / "docs" / "assets" / "vivarcdi-icon.png"
MARK_TOLERANCE = 4.0
```

| Test | What it does |
|---|---|
| `test_the_packaged_icon_is_the_vivarcdi_mark` | Decodes `MARK` and `icon.png`; asserts `icon.png` is 256x256 and `mark.reduced(256).difference(icon) <= MARK_TOLERANCE`; the message names both files and the measured difference |
| `test_an_icon_that_is_not_the_mark_is_reported` | Builds a 256x256 `PngImage` of one opaque colour and asserts its difference from `mark.reduced(256)` is above `MARK_TOLERANCE`; no file is written |
| `test_the_committed_icon_is_the_png_in_an_icns_container` | Unchanged (lines 13-16); it now proves the rebuilt `icon.icns` |

The tolerance is measured, not guessed: `sips -z 256 256` of the mark differs from the 4x4 mean by
1.12; today's placeholder differs by 90.01. 4.0 admits any reasonable resampler and refuses another
picture. The decode of the 1024 source takes about one second in pure Python, which the packaging
suite can afford.

### Acceptance criteria and tests

Test names are the `auto:` texts, verbatim.

| AC | Check | File |
|---|---|---|
| AC-21 | auto: `test_the_packaged_icon_is_the_vivarcdi_mark` | `tests/packaging/test_icns.py` |
| AC-22 | auto: `test_an_icon_that_is_not_the_mark_is_reported` | same (fake input) |
| AC-23 | auto: `test_the_committed_icon_is_the_png_in_an_icns_container` | same (existing test) |
| AC-24 | manual | the checklist of T15 |

`test_the_source_icon_is_256_pixels_square` and `test_tree_holds_the_program_launcher_desktop_entry_and_icon`
(`tests/packaging/test_deb.py` lines 84-95) keep passing unchanged. AC-1 to AC-20 and their test names
do not change.

### Version and changelog (T14)

The code branch is `fix/098-app-icon` from `origin/main`: CONTRIBUTING's branch table asks for a
patch bump, read late (`0.92.4` to `0.92.5` today), in `package.json`, `package-lock.json` and
`installer/vivarcdi/__init__.py`, with a `CHANGELOG.md` entry of that version under `### Changed`
("The VivArcDi app on macOS and the Debian menu entry show the VivArcDi mark instead of a purple
square."), so AC-8 stays green. `npm run release -- check --base origin/main --branch fix/098-app-icon`
before the pull request.

### Risks

| Risk | Mitigation |
|---|---|
| macOS keeps showing the old icon from its icon cache after an update | The manual check of AC-24 installs from the `.dmg` built on the branch; if the Dock or the Finder shows the old square, `touch` the `.app` or log out once, and note it in the checklist |
| A Debian desktop keeps the old icon until its icon cache is refreshed | The `.deb` declares no icon trigger of its own (`packaging/debian/templates/triggers`, `postinst`); the check of AC-24 is read after a new login, and a stale icon is reported, not fixed here |
| A single 256 entry looks soft in a Retina Dock at large sizes | Out of scope (the spec); a later change can add `ic09` and `ic10` to `IcnsWriter` |
| `sips` writes a 16-bit or indexed PNG for another source | `PngImage.decode` refuses it with a message, and `file` is read before the commit |

## Amendment of 2026-12-24 (the README recordings)

Satisfies FR-10 and AC-20 as amended, and replaces the scene table, the conversion command and the texts
of [the amendment of 2026-12-09](#amendment-of-2026-12-09-the-beforeafter-recording). It changes images and
Markdown only; no code, test, selector or version is touched (NFR-1).

### What was wrong

`before-after.gif` was 800 x 498 at 5 frames a second. One palette of 128 colors, shared with the test
bars of the fake Meet page, covered 32 seconds: backgrounds showed bands and icons changed color. The frame
cut the status bar in half, the pointer was missing and Little Arc touched the edge.

### How the recordings are made

1. **Machine.** A macOS virtual machine made for this (Tart), screen 1440 x 900 at 2x, with nothing
   personal on it. The stock part runs the official Vivaldi as downloaded; the other part a lab copy with
   `dist/` deployed and `window.html` patched by the installer's `WindowHtmlPatcher`.
2. **Profile.** A new temporary profile for each launch, from `tests/live/profile/Preferences.json`, and demo
   pages on `.example` addresses served inside the machine.
3. **Settings of the VivArcDi part.** Tab bar on the left, 264 px; `AddressField` in the tab bar and the
   navigation buttons in the row above; status bar off; one workspace, `Travel`; `palette` `sky`; a Vivaldi
   theme with the same color, `#a3cee0`. The stock part keeps the defaults.
4. **Palette.** `sky` is a plain color. With a gradient palette, `arclight` included, the fixed top and
   bottom of the sidebar are painted with the plain color of the space (`$fixed-fill` in
   `src/styles/_tokens.scss`), so an edge shows against the gradient; that is a defect of its own, not
   changed here.
5. **Actions.** Real pointer and keyboard events sent to the machine; CDP only reads where things are and
   prepares the profile. Pages are loaded once before the take, so no blank page shows; Little Arc loads
   its page during the take.
6. **Capture.** ScreenCaptureKit, with the pointer, on a region 30 px larger than the window on the sides:
   1160 x 760 points, 2320 x 1520 pixels. `screencapture -v` is not used: it takes the focus from
   Vivaldi, so the window looks inactive and the shortcuts are lost.
7. **Conversion.** Frames at 15 a second, 1400 px wide (`ffmpeg`, `lanczos`), then
   `img2webp -loop 0 -lossy -q 82 -m 6 -d 66` (`-q 78` for Peek).

### The scenes

| File | Actions |
|---|---|
| `before-after.webp` | Stock window, 3 s; cut; the folder `Lisbon` opens, the Calendar tile, back to the article, Shift+click on a link, close Peek |
| `favorites.webp` | The tiles Mail, Calendar, Music and Design, one after the other |
| `peek.webp` | Shift+click on a link, scroll down and up in the panel, close |
| `little-arc.webp` | Cmd+Opt+N, `weather.example`, Enter; the small window stays over the main one |
| `split-view.webp` | Right click on `Map` in the folder, **Open in Split View** |
