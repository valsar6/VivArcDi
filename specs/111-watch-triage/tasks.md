# 111 Agent triage of the snapshot watch issues: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/111-<name>` from `origin/main`, one worktree per task, one commit per task. Tests first,
red then green, with the names of the `auto:` checks verbatim. Only targeted tests while working
(`node --import tsx --test tests/watch/<file>.test.ts`, `npx tsc --noEmit`, `npx eslint scripts/watch
tests/watch`); `make check` before the pull request. No test and no task runs the real `claude` or posts to
GitHub except T6, by hand. The watch workflow, `IssueText.ts` and the labels do not change. The docs and
the version task (T7) belong to the lead: the change is tooling only, so the lead sets the branch type and
the version rule of [CONTRIBUTING.md](../../CONTRIBUTING.md#branches-versions-and-releases).

## The base (run alone, first)

- [x] **T1.** `TriageTypes.ts`, `ReportReader.ts`, `Fingerprint.ts` and `tests/watch/fakes.ts` with
  `ReportReader.test.ts` (round trip through `IssueText.report`: failures before skipped, a pipe in a
  detail, no failures, bot author spellings, newest report wins, body only, non-bot comment ignored) and
  `Fingerprint.test.ts` with the AC-8 test. Also check that `Fingerprint.of` reproduces the fingerprint of
  the existing comment on #640 (`gh issue view 640`) and record the result in the commit's test, or in the
  pull request when it differs. Satisfies AC-8. Done when the tests pass and `npx tsc --noEmit` is clean.

## The pieces (T2 to T5: parallel, one worktree each, all from the commit of T1)

They write different files and share only `TriageTypes.ts` from T1, which they do not change.

- [x] **T2.** `Triage.ts` and `Triage.test.ts` with the tests of AC-1 to AC-7 (the Triage side), AC-9, AC-10
  and AC-11, with fake parts, red first. `TriageComment.ts` and its test (marker first line, footer, cut at
  60000, local paths replaced). Satisfies AC-1 to AC-7, AC-9 to AC-11. T2 imports `ClaudeAgent.args` for
  the AC-7 test: it uses a stub of `ClaudeAgent.ts` that T3 replaces; the lead merges T3 before T2 or
  resolves that one file. Done when the named tests pass.
- [x] **T3.** `TriagePrompt.ts` with `TriagePrompt.test.ts` (the AC-12 test), `ClaudeAgent.ts` with
  `ClaudeAgent.test.ts` (`args()`, stdin prompt, timeout abort, empty reply is an error, the spawn behind an
  injected runner so no `claude` runs). Satisfies AC-12 and the agent half of AC-7. Done when the tests
  pass.
- [x] **T4.** `GhTriageGateway.ts` (`IssueSource`, `ArtifactStore`) and `GitSourceTree.ts`, each behind an
  injected command runner, tested with a fake runner (the exact `gh` and `git` argument lists, no shell
  string, `null` head sha on error, the cache layout). Done when the tests pass.
- [ ] **T5.** `TriageLock.ts` and `TriageLock.test.ts` (second acquire fails with the pid, a stale pid is
  taken over, release also after an error), and the cache cleanup of directories older than 14 days. Done
  when the tests pass.

## Wiring (run alone, after T2 to T5)

- [ ] **T6.** The `triage` subcommand in `scripts/watch/cli.ts`: options `--issue`, `--limit` (default 3),
  `--dry-run`, composition of the real parts, output lines, exit codes (0, 1, 2), the lock around the run,
  the usage text. A test of the option parsing and of the exit code in `tests/watch/`. Then one real
  `npm run watch -- triage --dry-run --issue 640` on a machine with `gh` and Claude Code credentials, only
  with Tore's agreement, to check the real `gh` and `claude` argument lists (including `--max-budget-usd`
  and `dontAsk`); record the result in the pull request. Done when `npx tsc --noEmit` and eslint are clean
  and the test passes.

## Docs and version (owned by the lead)

- [ ] **T7.** The row in the commands table of `CONTRIBUTING.md`, the operator note (credential, cache,
  systemd timer example for Debian), the version in `package.json` and `installer/vivarcdi/__init__.py` per
  the branch type, and the status of the spec, design, tasks and index row to `Implemented` after T1 to T6
  and T8 are merged. Done when the index and the headers agree and `SpecIndex.test.ts` passes.

## Manual checklist (last)

- [ ] **T8.** Italian manual checklist for AC-13, in the pull request description, for Tore on the Debian
  machine after a nightly watch:
  1. Dopo un watch notturno con almeno una issue `snapshot-watch` aperta con controlli falliti, esegui
     `npm run watch -- triage --dry-run`: leggi il commento stampato.
  2. Verifica che ogni controllo fallito abbia una classificazione, lo scenario e la spec, la causa con
     prova (`file:line` o prova di intermittenza) e un solo passo successivo.
  3. Esegui `npm run watch -- triage`: la issue riceve un solo commento con il marcatore.
  4. Riesegui lo stesso comando: nessun nuovo commento e nessuna scrittura su GitHub.
