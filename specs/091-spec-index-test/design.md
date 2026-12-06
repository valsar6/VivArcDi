# 091 A test that keeps the spec index true: design

| | |
|---|---|
| Status | Implemented |
| Spec | [spec.md](spec.md) |
| Approved | Tore, 2026-12-06 (in chat) |
| Covers | The whole spec: FR-1 to FR-6 and AC-1 to AC-10, with the four answers Q-1 to Q-4 |

## Approach

A small parser reads two texts, the index of `specs/README.md` and the header table of each `spec.md`,
and a check compares them. The parser takes text and file facts as arguments and does no I/O, so
its tests (AC-2 to AC-10) feed it made-up spec texts that fail on purpose; one more class reads the
real folder, and one test runs the check on it (AC-1).

The check returns a list of sentences, one per problem, and the test asserts the list is empty. A
failing run therefore prints every drift at once, not the first.

Rejected:

- **A script in `scripts/`** that `npm test` calls: nothing else reads the specs today, and a test
  support folder keeps the parser out of the build and the release CLI (answer to Q-2).
- **Regular expressions over the whole README per spec**: a header that has no `Status` row would be
  skipped silently. The header parser throws a sentence naming the folder instead (AC-10).
- **One test per spec folder**: 89 generated tests make the report long and give nothing a single list
  of problems does not.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `tests/structure/support/SpecHeader.ts` | Reads the header table of one `spec.md`: status, phase, approval date; fails with the folder name when the status or the phase row is missing | Value object with a static `parse(folder, text)` |
| `tests/structure/support/SpecIndexRows.ts` | Reads the rows of the index (`[title](NNN-name/spec.md) \| phase \| status`) into a map from folder to phase and status | Value object with a static `parse(text)` |
| `tests/structure/support/SpecFolder.ts` | The facts about one folder: name, the text of `spec.md`, whether `design.md` and `tasks.md` exist | Plain type |
| `tests/structure/support/SpecAudit.ts` | Compares the rows and the folders and returns the problems: FR-1 to FR-5 | Class with `check(indexText, folders)` |
| `tests/structure/support/SpecFolders.ts` | Reads `specs/` from disk into `SpecFolder[]` (the only file system access) | Reader |
| `tests/structure/SpecAudit.test.ts` | AC-2 to AC-10 on fake texts | Test |
| `tests/structure/SpecIndex.test.ts` | AC-1: the real folders and the real index | Test |

Rules the classes follow, from `CONTRIBUTING.md` and the code style: one class per file, a doc comment
on every public method, no line comments, no `any`, English names. The classes sit in test support, so
`module-boundaries` and the payload build never see them.

## What each check does

- **FR-1.** Folder names from the disk against the keys of the index map, both directions; the message
  names the folder (`052-...: no row in the index`, `row for X: no spec.md`).
- **FR-2.** Status and phase of the row against the `SpecHeader`; the message is
  `<folder>: header says <status>, index says <status>` (and the same for the phase).
- **FR-3.** The status of the header against `Draft`, `Approved`, `Implemented`, `Superseded`.
- **FR-4.** The first three digits of every folder name, counted; a number used twice names both
  folders.
- **FR-5.** For `Approved` and `Implemented` only: the approval date is not empty and not `–` or `-`,
  and `design.md` and `tasks.md` exist; one sentence names what is missing.

The row regular expression reads the index as written today: a link `](NNN-name/spec.md)`, then the
phase and the status between pipes. A row that does not match is not a spec row (the layout block and
the tables of statuses have none), so the parser ignores it; a folder without a row is reported by FR-1.

## Vivaldi interface

None. The test reads files only (NFR-1, NFR-3).

## Configuration

None. No option in `config.json`, no change in `src/`.

## Risks

| Risk | Mitigation |
|---|---|
| A new spec uses a header table the parser cannot read, and the test blocks the pull request | The message names the folder and the missing row (AC-10); the template already has the table |
| The index layout changes and every row stops matching | FR-1 then reports every folder as missing, which is loud, and the first AC-1 run in the pull request catches it |
| A spec marked `Approved` before its design exists (the order of the workflow: approve, then design) | The pull request that approves a spec carries its design and tasks, as the workflow already does; the check does not run on branches that are not yet merged |
| The test slows `npm test` | It reads about 270 small files once; no measurable cost |
