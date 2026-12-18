# 110 Automate the manual acceptance criteria: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) (Approved, Tore, 2026-12-17; Q-1 to Q-6 answered "as recommended") |

It says **how**; the spec says **what**. File references are those of `origin/main` `c61134db`. No
product code changes: the work is structure tests, new tests and scenarios, and the check columns of
eight specs.

## Approach

A conversion is a small pull request per source spec. It adds tests or scenarios, shows them red, makes
them pass, then rewrites the check column of the criteria it converted and the state column of the annex
rows of that spec (Q-1). Two structure tests read the annex and the specs it names, so that a name in a
check column cannot point at nothing. Nothing is audited outside the `Converted` rows (Q-2).

Rejected: an amendment in every spec (Q-1); one audit of every `auto:` name in every spec (Q-2, the
count of names that would fail it is unknown); a mapping file outside the specs (a second source of truth).

## The rule of one conversion

1. Read the criterion and its "closest existing" check in the annex. **Open that test** and decide
   whether it asserts what the criterion says: the annex is unverified (spec, classification).
2. Choose the form. An `auto:` test when jsdom or a fake proves it (a class, a computed style from the
   built CSS); a `live:` scenario when only the lab Vivaldi can read the result (layout, the real
   popup, a real tab).
3. Name it. The name is the text of the check column, verbatim, lower case sentence without a final
   full stop. For a `live:` scenario the file name is the name with hyphens
   (`the-compact-workspace-button-shows-only-its-icon.live.ts`).
4. Red first (FR-6): run the new test or scenario before the code it checks, or with a stated mutation
   (a selector changed, a `data-vivarcdi-*` mark removed), and put the failing line in the pull
   request. A scenario that is red only in the lab is run through the lab (`npm run live -- <name>`)
   with Tore's agreement; otherwise the pull request says it was not seen red in the lab and stays Draft.
5. Edit the check column of the source spec, and only it (FR-2); set the annex rows to `Converted`.

### Where things live

| Kind | Where | Helpers |
|---|---|---|
| `auto:` module test | `tests/modules/<module>/<Class>.test.ts`, `test('<name>', ...)` | `fakes.ts` of the module |
| `auto:` style test | `tests/styles/<Name>.test.ts`, reads the built CSS | the existing style tests |
| `auto:` installer test | `tests/installer/test_<topic>.py`, a `unittest` method named in the check | `tests/installer/support.py` |
| `live:` scenario | `tests/live/scenarios/<name-with-hyphens>.live.ts`, `export default` a `Scenario` `{ name, spec, run(driver) }` | `Driver` (`scripts/live/Driver.ts`: `selector`, `exists`, `waitFor`, `waitForElement`, `centre`, `click`, `hover`, `drag`, `press`, `clickInTab`, `pressInTab`, `screenshot`); shared files beside it (`compactBar.ts`, `horizontalBar.ts`, `seededWorkspace.ts`, `fixturePages.ts`, `column.ts`, `waits.ts`); the 40-tab fixture `tests/live/fixtures/40-tabs.ts`; page fixtures `blank.html`, `blank-2.html` |

`scenario.spec` is the number of the source spec: `every live check has a scenario` fails when a
scenario proves no criterion of its spec. A shared fixture (NFR-1) is a sibling `.ts` file of the
scenarios, not a new scenario: several criteria of one spec reuse one helper (for example
`CompactBar.run` for 032). A press of a Vivaldi element in a scenario follows
[109](../109-settled-press/spec.md) (NFR-2).

### Python test names (Q-2)

A Python check is written as the **function name**, verbatim, of a `unittest` method, as spec 000 does
(`test_install_fails_without_vivaldi`). The structure test finds it by the line `def <name>(`. No
pytest id and no class prefix: two methods with the same name in two classes both match, which is
accepted; a conversion avoids it by choosing a unique name.

## The structure tests (AC-1, AC-2, AC-4)

New files, written in the first task:

| File | Responsibility |
|---|---|
| `tests/structure/support/ConversionAnnex.ts` | `ConversionAnnex.parse(text): AnnexRow[]`; reads the table under the heading `## Annex: wave 1` of the spec 110 text. A row is `{ spec: '001', ac: 'AC-12', closest: string, notes: string, state: string }`, taken from the first cell link `[001/AC-12](../001-favorites-grid/spec.md)` |
| `tests/structure/support/CheckColumn.ts` | `CheckColumn.of(specText, ac): string`; the last cell of the row `\| AC-12 \| ... \| <check> \|` of the acceptance table; `CheckColumn.names(check): { auto: string[]; live: string[]; manual: string[] }` takes the backticked names after `auto:` and `live:` (a list separated by commas) and the text after `manual:` |
| `tests/structure/support/TestNames.ts` | `TestNames.read(root): Set<string>`; the first quoted argument of `test(`, `it(` and `describe(` in every `tests/**/*.test.ts`, and `def (test_\w+)` in every `tests/**/*.py` |
| `tests/structure/support/ConversionAudit.ts` | Holds the logic of the three tests (names that exist, manual parts, the table of the annex) so that synthetic text can prove each fails; not named in the first design |
| `tests/structure/SpecConversions.test.ts` | The three tests below, and the unit tests of the three classes with synthetic text (as `SpecAudit.test.ts` does) |

States of an annex row: `Planned`, `Converted`, `Converted, part manual`, `Kept manual`. `Kept manual`
is for a criterion whose conversion is blocked by a lab limit (below); it is neither checked by AC-1 nor
by AC-2.

| Test (name identical to the spec) | What it parses and asserts |
|---|---|
| `every converted criterion names a test or scenario that exists` (AC-1) | For every annex row whose state starts with `Converted`: the check column of that AC in the source spec names at least one `auto:` or `live:` name; every `live:` name is in `ScenarioCatalog.load('tests/live/scenarios')` names; every `auto:` name is in `TestNames.read`. The message lists `spec/AC: name` for each miss |
| `a converted criterion keeps manual only for the part the annex names` (AC-2) | State `Converted`: the check column has no `manual`. State `Converted, part manual`: it has `manual:` with text, and the annex notes of that row contain `manual part:` followed by the same words (compared as a case-folded substring of the notes) |
| `the annex lists the criteria of wave 1` (AC-4) | The annex has 64 rows, the per-spec counts 000: 5, 001: 8, 002: 10, 009: 10, 012: 11, 015: 5, 028: 8, 032: 7; no row repeats; every `spec/AC` exists as an `| AC-n |` row in its spec; every row has a non-empty closest column and a state of the four; every row that the annex marks as split (001/AC-18, 002/AC-5, 002/AC-6, 009/AC-14, 009/AC-32, 012/AC-39, 012/AC-27, 032/AC-11) has `split:` in its notes |

Limits of these tests, stated: they prove a name exists, not that the test asserts the criterion (that
is the review, AC-6); `TestNames` reads literal names only, so a test whose name is built from a
template literal is not found and the conversion writes a literal name; the Python match is by function
name only. AC-3 and AC-5 stay `every live check has a scenario` in `tests/live/LiveChecks.test.ts` and
`the spec folders and the index agree` in `tests/structure/SpecIndex.test.ts`; both exist.

## Lab limits that keep a part `manual` (FR-5)

| Limit | Criteria | Handling |
|---|---|---|
| CDP keys do not reach Vivaldi's own handlers (081 S-3: `Cmd/Ctrl+W`, `Cmd/Ctrl+O`, `Cmd/Ctrl+D`) | 002/AC-5 (the key closers), 002/AC-6 (`Cmd/Ctrl+O`), 012/AC-27 (first `Cmd/Ctrl+D`, if it is Vivaldi's own) | The mouse part is converted; the check column says `manual: Cmd/Ctrl+W` (and so on); state `Converted, part manual`. Esc goes through the page and may be converted; the task tries it with `Driver.press` and records the result |
| Publication on GitHub | 000/AC-21, AC-22, AC-23, AC-24 | A scenario or test cannot publish. State `Kept manual`; the check column does not change. If Tore wants a proxy (a test that reads `.github/workflows/tests.yml`), it is a new criterion, not a conversion |
| Restart of a real Vivaldi | 000/AC-19 | The file part (`window.html` restored) is the existing `test_uninstall_restores_window_html_from_the_backup`; the restart stays `manual: the restart of Vivaldi`; `Converted, part manual` |
| Reduced motion needs media emulation | 009/AC-32 | The icon change and about 200 ms by computed style are converted; `manual: reduced motion`; `Converted, part manual` |
| macOS click effect of `app-region` | 009/AC-17 | The computed `app-region` is converted; `manual: the click on macOS`; `Converted, part manual` |
| A look is a judgement | 028/AC-4 | The computed background and shadow are converted; the check column keeps `manual: the look` for the judgement |

## Acceptance criteria to checks

| AC | Check |
|---|---|
| AC-1 | auto: `every converted criterion names a test or scenario that exists` in `tests/structure/SpecConversions.test.ts` |
| AC-2 | auto: `a converted criterion keeps manual only for the part the annex names` in `tests/structure/SpecConversions.test.ts` |
| AC-3 | auto: `every live check has a scenario` in `tests/live/LiveChecks.test.ts` (exists) |
| AC-4 | auto: `the annex lists the criteria of wave 1` in `tests/structure/SpecConversions.test.ts` |
| AC-5 | auto: `the spec folders and the index agree` in `tests/structure/SpecIndex.test.ts` (exists) |
| AC-6 | manual: the review of each conversion pull request shows the failing run or the stated mutation |
| AC-7 | manual: review of the documentation pull request (last task) |

## Merging the annex

The annex table is a shared file. Each conversion pull request edits **only the state column of its own
rows** (and the notes when it adds `manual part:`). The rows of one spec are contiguous, so two
conversions conflict only at the border between two specs, where the last row of one and the first
row of the next are adjacent lines. The lead merges the conversion pull requests one at a time; when
git reports a conflict at a border, keep both lines. No conversion reorders, renames or reformats rows
(the AC-4 test fails on a changed row count).

## Risks

| Risk | Mitigation |
|---|---|
| A "closest existing" test does not assert the criterion | Step 1 of the rule: open it; the pull request says what it asserted |
| A scenario passes on a stale fixture | Red first; mutation stated in the pull request |
| Lab runs are slow with 64 criteria | NFR-1: shared helpers per spec; a scenario that is a few DOM reads reuses the helper |
| A lab limit is met late | The table above lists the known ones; a new one is added to the check column as `manual: <part>` |
