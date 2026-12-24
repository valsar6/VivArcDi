# 098 Public beta: tasks

| | |
|---|---|
| Status | Approved |
| Approved | Tore, 2026-12-08 (in chat) |
| Amended | Tore, 2026-12-09 (in chat): T11 |
| Amended | Tore, 2026-12-09 (in chat): T12 |
| Amended | Tore, 2026-12-09 (in chat): T12 (a Library scene) |
| Amended | Tore, 2026-12-10 (in chat): T13 to T15 (the mark on the app and the package) |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/public-beta` from `origin/main` (minor version bump, T7). Each `auto:` test is written
and seen to fail before the check it proves, with the name verbatim. Every task ends green on its own
tests, lint and type check. One implementer per task, one commit each, integrated with
`git cherry-pick`.

## Order and parallel work

```text
T1 README | T2 compatibility and not-yet | T3 CHANGELOG | T4 repository files | T5 command line docs
T6 release-notes unit (alone: scripts/ and the workflow)
T1..T6 -> T7 version and docs (lead) -> T8 structure test and parser -> T9 manual checklist (lead, Tore)
T11 README install by system (after T1 and T8, alone; amendment of 2026-12-09)
T12 before/after recording (lead and Tore at the Mac, alone; amendment of 2026-12-09)
T13 app and package icon (alone) -> T14 version and changelog (lead) -> T15 manual checklist (lead, Tore)
```

- **In parallel (own worktree, same base commit `cadc535d`):** T1 to T6. Their files are disjoint:
  `README.md` and `docs/manual/getting-started.md` (T1); `docs/compatibility.md`, `docs/not-yet.md`,
  `docs/manual/roadmap.md`, `docs/manual/README.md`, `docs/manual/assets.md`,
  `docs/manual/tab-bar.md` (T2); `CHANGELOG.md` (T3); `.github/ISSUE_TEMPLATE/`,
  `.github/PULL_REQUEST_TEMPLATE.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` (T4);
  `docs/commands.md` and `docs/manual/settings.md` (T5); `scripts/release/`,
  `tests/release/ReleaseNotes.test.ts`, `.github/workflows/tests.yml` (T6).
- **Alone (nothing else at the same time):** T8, which reads every file the others write and may
  correct a small drift in one of them, and T9, the last. `gh` and the network are not run by any
  test.
- **Lead:** T7, T8's integration and T9.
- T8 runs after T7 because AC-8 compares the first changelog entry with `package.json`.

## Tasks

- [x] **T1. README and the disclaimers (AC-1, AC-14; FR-2, FR-5, FR-7).** Rewrite `README.md` in the
  order of [The README](design.md#the-readme-fr-2-fr-5-fr-7-ac-1-ac-14): the head with **Beta** in the
  tagline, the one paragraph, the existing GIF, install in three steps, what works as six links to the
  manual, the two links (missing and compatibility), the disclaimer paragraph word for word, the
  unsigned macOS block, one uninstall line, the Docs block, a shortened Credits and the License, one
  development line. Drop the per-feature sections; replace the "## Roadmap" table with the link to
  `docs/not-yet.md`; drop the command line installer, the commands and the `config.json` options,
  keeping one line to `docs/commands.md` and one to `docs/manual/settings.md`. Write the same
  disclaimer paragraph under `## Before you install` in `docs/manual/getting-started.md`. Under 200
  lines (`wc -l`). "What works" names a feature only while its spec is `Implemented`.
- [x] **T2. Compatibility, missing features, roadmap stub (AC-2 to AC-7 pages; FR-1, FR-3, NFR-4).**
  `docs/compatibility.md` with the exact three-column table of
  [docs/compatibility.md](design.md#docscompatibilitymd-fr-1-ac-2-ac-3-ac-15-nfr-4), the supported
  versions of the beta date (stable and snapshot, both on selector file `8.1`), the "Not supported
  yet" section with its issue link, the "A version outside this list" text, the systems and the
  report line. `docs/not-yet.md` with the two tables, the never list and the anchors of the old
  roadmap, one row per unbuilt spec of the index (the list in
  [docs/not-yet.md](design.md#docsnot-yetmd-fr-3-ac-4-to-ac-7-ac-15)), 090 as the exception.
  `docs/manual/roadmap.md` becomes two lines. Retarget the links of `docs/manual/README.md`,
  `docs/manual/assets.md` and `docs/manual/tab-bar.md` to the new anchors, make the status table of
  `docs/manual/README.md` agree with the index by hand, and point its `config.json` sentence at
  `settings.md`. Re-read the index and the version numbers when writing; nothing here is checked by a
  test until T8.
- [x] **T3. CHANGELOG (AC-8, AC-9 page; FR-4, Q-5).** `CHANGELOG.md` with the intro, the "Before the
  beta" line to the GitHub releases and the `0.87.0` entry in the format of
  [CHANGELOG.md](design.md#changelogmd-fr-4-ac-8-ac-9-q-5): anchor, heading, `### Added` with the
  documentation of this spec. Newest first; no backfill.
- [x] **T4. Issue forms and repository files (AC-12, AC-13; FR-6).**
  `.github/ISSUE_TEMPLATE/bug-report.yml` with the fields of
  [Issue forms](design.md#issue-forms-and-repository-files-fr-6-ac-12-ac-13),
  `.github/ISSUE_TEMPLATE/feature-request.yml` (the link to `docs/not-yet.md` and the spec flow),
  `.github/PULL_REQUEST_TEMPLATE.md` (spec link, task ticks, `make check`), `SECURITY.md` (the
  advisory form, the supported versions, what is in scope) and `CODE_OF_CONDUCT.md` (Contributor
  Covenant 2.1, the contact). No emojis.
- [x] **T5. Command line docs (FR-2).** `docs/commands.md` takes the "Advanced: command line
  installer" block of the README: install, update and uninstall, release builds, the commands table,
  `--quiet`, `--mode`, updates. It gains an `## Uninstall` anchor that the README links. The
  `config.json` options block moves to a `## Options in config.json` section of
  `docs/manual/settings.md`, with the warning rules of the README. Relative links only.
- [x] **T6. Release-notes unit and the workflow step (AC-10, AC-11; FR-4, NFR-1).** Alone: this is
  the only task that touches code. Write `tests/release/ReleaseNotes.test.ts` first and see it fail.
  Then `scripts/release/ReleaseNotes.ts` (`compose(version, repo)` with the two blocks of
  [Release notes](design.md#release-notes-the-unit-and-the-workflow-fr-4-ac-10-ac-11-nfr-1)), the
  `notes --tag <tag> [--repo <owner/name>]` command in `scripts/release/cli.ts` and its usage line,
  and the `upload-packages` step of `.github/workflows/tests.yml` with checkout, setup-node,
  `npm ci`, the prepend guard and the single `gh release edit`. The `release` job, the tag, the title,
  `--generate-notes`, the release status, the update check and `/releases/latest` stay as they are.
  A unit test covers 0.87.0, 1.0.0 and the URL.
- [x] **T7. Version and docs (lead).** Read the version on `origin/main` right before; bump the minor
  in `package.json`, `package-lock.json` and `installer/vivarcdi/__init__.py` (`0.86.0` to `0.87.0`);
  renumber the first changelog entry and its anchor if the bump is not what T3 wrote;
  `npm run release -- check --base origin/main --branch features/public-beta`; `make check` green;
  set the spec to `Implemented` when its last task is merged, as 096 and 097 did. NFR-1 is read as no
  payload version change, per the design.
- [x] **T8. Structure test and parser (AC-1 to AC-13; FR-9).** Alone, after T1 to T7.
  `tests/structure/support/PublicBetaInput.ts`, `PublicBetaInputReader.ts`, `Compatibility.ts`,
  `MissingFeatures.ts`, `Changelog.ts`, `Repository.ts`, then `tests/structure/PublicBeta.test.ts`
  with the thirteen tests named as in [Acceptance criteria and tests](design.md#acceptance-criteria-and-tests).
  Each fake-input check (AC-3, AC-5, AC-6, AC-7, AC-9) is written against a failing input first; AC-6
  and AC-7 also run the real files. Import `SelectorCatalog.bestMatch`, `SpecIndexRows` and
  `SpecFolders` instead of copying their rules. No network, no `git`, no `gh`. If a real page fails,
  correct the page here and name the fix in the commit; a contradiction with the design stops for the
  lead.
- [ ] **T9. Manual checklist in Italian (lead), last.** Before the checks, the lead runs the
  `gh api -X PATCH` command of
  [Repository settings](design.md#repository-settings-fr-6-ac-17) and closes #423 and #424 with each
  failure classified. Then, from AC-14 to AC-18:
  - [ ] GitHub (AC-14): la prima schermata di README.md dice cos'e' VivArcDi, installa in tre passi,
    linka cosa manca e la compatibilita', riporta i disclaimer, la nota macOS non firmata, la parola
    "Beta" e come sono stati verificati macOS e Debian.
  - [ ] GitHub (AC-15): docs/compatibility.md e docs/not-yet.md si leggono come FR-1 e FR-3
    descrivono: versioni supportate e cosa ottiene una versione fuori elenco; ogni funzione mancante
    con il comportamento in Arc e i criteri; l'elenco di cio' che non arrivera' mai con i motivi; i
    link ai mockup funzionano.
  - [ ] GitHub (AC-16): nessun difetto di prodotto delle live stable tocca Preferiti, schede fissate,
    Peek, Little Arc, Oggi o l'installazione, e ogni fallimento non ancora classificato e' elencato tra
    i problemi noti di docs/compatibility.md.
  - [ ] GitHub (AC-17): la pagina Settings del repository mostra la descrizione, gli argomenti
    vivaldi, arc, browser-mod, macos e debian, e la wiki disabilitata.
  - [ ] macOS (AC-18): passano le checklist manuali di 016 e 017; lo smoke test su Vivaldi 8.3 stable
    apre Preferiti, schede fissate, Peek, Little Arc e Oggi.
  - [ ] Debian (AC-18): passano le stesse checklist e lo stesso smoke test; `make check` e' verde e AC-16
    e' soddisfatto.

  When Tore reports it green, the beta starts and the announcement follows (Q-4, out of scope here).

- [x] **T10. Amendment of 2026-12-08.** `In progress`, the two items of the never list, snapshot best
  effort and the known problems. Satisfies FR-1, FR-3, AC-4, AC-19.

- [x] **T11. Amendment of 2026-12-09: install by system.** Satisfies FR-2, FR-7, AC-1, AC-14. Alone,
  after T1 and T8.
  - [x] Rewrite step 2 of "Install in three steps" in `README.md` as three sub-items (macOS Homebrew,
    macOS `.dmg`, Debian `.deb`) and replace the "macOS: the unsigned app" section with the install notes
    by system of [The README](design.md#the-readme-fr-2-fr-5-fr-7-ac-1-ac-14), block 8. Verify each
    Debian and Homebrew fact against `packaging/debian/templates/` and
    [017](../017-package-managers/spec.md) when writing it. Keep the README under 200 lines. The word
    **Beta** is already in the tagline and stays. Mirror the text in `docs/manual/getting-started.md`.
  - [x] Run `tests/structure/PublicBeta.test.ts` (AC-1, `the README stays under two hundred lines`, and
    the other twelve names, identical to the `auto:` checks); extend it only if a check breaks, never
    rename a test. Then T9's AC-14 item is read against the new text.

- [x] **T12. Amendment of 2026-12-09: the before/after recording.** Satisfies FR-10, AC-20. Alone,
  after T1 and T2; it needs Tore's Mac with Vivaldi 8.3 stable, a desktop session and the Screen
  Recording permission, so it is run by the lead with Tore, not by an implementer. Steps in
  [the recording](design.md#amendment-of-2026-12-09-the-beforeafter-recording).
  - [x] Answer Q-11b and Q-11c with a first take: does the PiP window appear in the capture, and does
    Little Arc open? Report the answer to Tore before the final take.
  - [x] Read the version of the lab copy from `Info.plist` (8.3.x) and build `dist/`.
  - [x] Make the fake Meet page and the test video outside the repository; neutral tabs only.
  - [x] Record the stock take, then the VivArcDi take, following the scene table; join, convert and
    measure: at most 1,572,864 bytes (`stat -f%z`), 800 to 900 px wide.
  - [x] Replace `docs/manual/images/vivarcdi/before-after.gif`; change the alt text and caption in
    `README.md` and `docs/manual/README.md` and the row in `docs/manual/assets.md` as the design says.
    The README line count does not change; run `tests/structure/PublicBeta.test.ts`.
  - [x] Second take: add the Library scene (the stock part shows the panel bar, VivArcDi hides it and
    Library opens Bookmarks, Downloads, History, Notes), then redo the conversion and the checks above.
  - [x] Manual (AC-20), for Tore, in Italian: su github.com, nel README e nel manuale, la GIF parte da
    un Vivaldi pulito e aggiornato senza VivArcDi, poi mostra Preferiti, schede fissate, cartelle,
    intestazione dello spazio, Peek, Little Arc, Oggi con l'archivio e una finestra
    Picture-in-Picture di una pagina simile a Meet che resta visibile; le schede sono neutre, senza
    dati personali; il file pesa al massimo 1,5 MiB; didascalie e testo alternativo descrivono il
    nuovo contenuto.

- [x] **T13. Amendment of 2026-12-10: the mark on the app and the package.** Satisfies FR-11, AC-21,
  AC-22, AC-23. Alone, on branch `fix/098-app-icon` from `origin/main`; one implementer. Steps in
  [the amendment](design.md#amendment-of-2026-12-10-the-mark-on-the-app-and-the-package).
  - [x] Write `tests/packaging/png_image.py` (`PngImage.decode`, `reduced`, `difference`) and the two
    new tests of `IcnsTest`, `test_the_packaged_icon_is_the_vivarcdi_mark` and
    `test_an_icon_that_is_not_the_mark_is_reported`, names verbatim. Run
    `python3 -m unittest tests.packaging.test_icns` and see the first fail on today's placeholder
    (difference about 90) and the second pass.
  - [x] Regenerate `packaging/assets/icon.png` from `docs/assets/vivarcdi-icon.png` with
    `sips -z 256 256`; check `file` says 256 x 256, 8-bit RGBA, non-interlaced.
  - [x] Rebuild `packaging/assets/icon.icns` with `python3 packaging/assets/build_icns.py`.
  - [x] Run `python3 -m unittest discover -s tests/packaging`: the six tests of `test_icns.py` and
    `test_tree_holds_the_program_launcher_desktop_entry_and_icon` pass. No builder, template or
    desktop entry changes.

- [x] **T14. Version and changelog of the icon (lead).** After T13, on the same branch. Read the
  version on `origin/main` right before; bump the patch in `package.json`, `package-lock.json` and
  `installer/vivarcdi/__init__.py` (`0.92.4` to `0.92.5` today); add the `CHANGELOG.md` entry of that
  version with its anchor under `### Changed`, as in the design; run
  `tests/structure/PublicBeta.test.ts` (AC-8) and
  `npm run release -- check --base origin/main --branch fix/098-app-icon`.

- [ ] **T15. Manual checklist of the icon in Italian (lead, Tore), last.** Satisfies AC-24. Build the
  `.dmg` and the `.deb` of the branch (or take them from its CI run), then:
  - [ ] macOS (AC-24): dopo l'installazione dal `.dmg`, l'app VivArcDi nel Finder, nel Dock e nella
    finestra del `.dmg` mostra il cerotto sulla V bianca nel disco rosso con il sestante, non il
    quadrato viola. Se appare ancora il quadrato, ripetere dopo `touch` sull'app o un nuovo login e
    annotarlo.
  - [ ] Debian (AC-24): dopo `sudo apt install ./vivarcdi_<versione>_all.deb` e un nuovo login, la
    voce VivArcDi nel menu delle applicazioni mostra lo stesso marchio.

- [x] **T16. Amendment of 2026-12-24: the README recordings.** Satisfies FR-10, AC-20. Steps in
  [the amendment](design.md#amendment-of-2026-12-24-the-readme-recordings).
  - [x] Record the six takes on the virtual machine and look at their frames: whole window, pointer
    visible, demo pages only.
  - [x] Convert to WebP; check width and size against FR-10.
  - [x] Update `README.md`, `docs/manual/` and `docs/manual/assets.md`; remove `before-after.gif` and
    `peek.gif`; run `tests/structure/PublicBeta.test.ts`.
  - [x] AC-20: the five recordings viewed on github.com in the README of the branch (Firefox,
    2026-12-24): all load at 1400 px and play.
