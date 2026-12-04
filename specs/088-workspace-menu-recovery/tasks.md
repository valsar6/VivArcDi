# 088 Workspace menu recovery: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `fix/workspace-menu-recovery`, with a patch version bump in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py` (0.80.4 to 0.80.5 at design time; read the
version on `main` right before bumping, as `CONTRIBUTING.md` says). Every code task ends green on
`make check`.

**TDD in every implementer task (T1 to T3).** First the failing tests, with the names exactly as the
`auto:` checks of the design's table; run them and see them fail for the right reason; then the code;
then `make check`. One commit per task, in its own worktree from the base commit.

## Order and parallelism

```text
T0 (red live scenario) ─┐
T1 (close, no latch) ──> T2 (backoff) ──┐
                                        ├──> T4 (docs, version, lead) ──> T5 (Italian checklist)
T3 (order with moves) ──────────────────┘
```

- **T0, T1 and T3** start at once from the same base commit, in their own worktrees. They touch
  disjoint files; T0 is written in this docs branch, because `tests/live/LiveChecks.test.ts` fails
  as soon as the approved spec declares a `live:` check with no scenario.
- **T2 starts after T1 is merged.** Both edit `src/modules/workspacesync/WorkspaceSync.ts` (T1 the
  menu parts, T2 the retry wiring), so they run one after the other. T3 could run in parallel with
  T2 (disjoint files; T3 only imports the `world` fake that T2 extends), but the shortest order is
  T1, T3 in parallel, then T2.
- **T4** runs alone after T1 to T3 are merged. It is the lead's: the manual, the version and the
  branch check.
- **T5** is the last task, after T4 is merged into the feature branch and built with
  `npm run install` on the Debian test machine: the Italian checklist Tore runs for AC-11.

## Files each task owns

| Task | Owns |
|---|---|
| T0 | `tests/live/scenarios/a-workspace-listed-elsewhere-appears-with-no-popup-left-open.live.ts` (new) |
| T1 | `src/shared/spaces/MenuWarnings.ts` (new), `MenuCommand.ts`, `WorkspaceMenu.ts`, `WorkspaceCreator.ts` (JSDoc); `src/modules/workspacesync/WorkspaceSync.ts` (`#menuParts` only); `src/modules/folders/editing/LinkRelocationFactory.ts`; `tests/shared/spaces/popup.ts`, `WorkspaceMenu.test.ts` |
| T2 | `src/modules/workspacesync/RetrySchedule.ts` (new), `SpaceSync.ts`, `Debounce.ts`, `WorkspaceSync.ts` (the retry wiring only); `tests/modules/workspacesync/fakes.ts`, `WorkspaceSync.test.ts` |
| T3 | `src/modules/workspacesync/SpaceList.ts`; `tests/modules/workspacesync/SpaceList.test.ts` (new) |
| T4 | `docs/manual/sync.md`, `package.json`, `package-lock.json`, `installer/vivarcdi/__init__.py` |
| T5 | This file (the checklist); `specs/088-workspace-menu-recovery/spec.md` (status) |

`src/modules/workspacesync/WorkspaceSync.ts` is shared: T1 owns `#menuParts`, T2 owns `#retry` and
the `retry` callback. Because T2 starts after T1, there is one editor at a time.

## Tasks

- [x] **T0. The red live scenario for AC-1.** Written in this docs branch:
  `tests/live/scenarios/a-workspace-listed-elsewhere-appears-with-no-popup-left-open.live.ts`,
  `name: 'a workspace listed elsewhere appears with no popup left open'`, `spec: '088'`, following
  the design's section "Live scenario for AC-1" (toolbar list write, seeded `VivArcDi Sync/Spaces`
  link, 25 s wait for `Lab Three`, popup absent, then the window driven and a tab opened and closed).
  It is red at runtime until T1 and T2 land; `npm run live -- --spec 088` proves it after T2.
  Done when `tests/live/LiveChecks.test.ts` is green, the file typechecks and lints.

- [x] **T1. A verified close and no latch.** Add `MenuWarnings` (`failed` and `stuck`, each once per
  session) and pass one instance to `MenuTools` and `MenuParts` in `WorkspaceSync.#menuParts` and
  `LinkRelocationFactory.create`. Remove `MenuCommand.#failed`; on a failed step warn through
  `warnings.failed(what, error)` and keep the result `failed`; always `await menu.close()` in the
  `finally`. Rewrite `WorkspaceMenu.close(): Promise<void>` with the four steps of the design
  (`CLOSE_WAIT_MS = 1000`, no Escape when no popup, the button press when Escape leaves it, the
  `warnings.stuck()` when both fail). Extend the fake with `escapeCloses`, `stuck` and the button
  toggle. Satisfies AC-2 to AC-5. The existing test `stops after a failed step, closes the menu and
  does not try again` becomes AC-2; `creates a workspace missing here` keeps its name and loses its
  Escape assertion (design, "Changes to existing tests"); `gives up renaming when no hook opens the
  editor` keeps its name and check.
  Done when `closes the popup and tries again after a failed step`, `checks the popup before pressing
  Escape`, `closes the popup with the workspace button when Escape does not` and `warns once when the
  popup stays open` pass, the two existing menu tests above are green, and `make check` is green.

- [x] **T2. A capped backoff and a later creation.** Add `RetrySchedule` and move `QUIET_RETRY_MS`
  there. In `SpaceSync`, keep `#schedule` and `#missing`; reset the schedule when the names of
  `plan.create` change; on a failed step ask `next()` and `retry(delay)`, announce the remaining names
  when it is `null` and stop when `spent`; reset on a successful creation. Change
  `SpaceSyncParts.retry` to `(delayMs: number) => void`; make `Debounce.request` take an optional
  delay; wire `retry: (delayMs) => this.#retry?.request(delayMs)` in `WorkspaceSync.start`. The
  `fakes.ts` `retry` pushes the delay. Satisfies AC-6 to AC-8. The existing test `names a workspace
  it cannot create` (030/AC-20) becomes AC-7; `asks for another pass when it is not a quiet moment`
  keeps its name and check.
  Done when `tries a failed step again after a backoff`, `names a workspace once the attempts are
  exhausted` and `creates the workspace when the menu works again` pass, and `make check` is green.

- [x] **T3. A non-destructive workspace-list order.** `SpaceList.write` moves the kept entries to
  their final index from left to right (`BookmarkDestination` counts the position before the move),
  creates only the missing ones and refreshes titles and descriptions; the writer type gains `move`.
  New `tests/modules/workspacesync/SpaceList.test.ts` with the pass and the fake, no edit to
  `fakes.ts`. Satisfies AC-9 and AC-10.
  Done when `reorders the workspace list without new ids` and `keeps the list ids after creating a
  workspace` pass, every existing workspace-sync test keeps its name and passes, and `make check` is
  green.

- [x] **T4. Manual and version (lead).** In `docs/manual/sync.md`, replace the paragraph "If the menu
  cannot be driven (a future Vivaldi changed it) ... their pinned tabs arrive." with: "If the menu
  cannot be driven (a future Vivaldi changed it), VivArcDi leaves the workspace menu closed and
  waits for a quiet moment to try again, three times over about a minute. When the attempts are spent
  it names the missing workspaces once. A new workspace from your other computer, a workspace you
  change here, or a restart tries again; you do not need to create them by hand, although you still
  can, with the same name, and their pinned tabs arrive." Patch version bump in `package.json`,
  `package-lock.json` and `installer/vivarcdi/__init__.py`, checked with
  `npm run release -- check --base origin/main --branch fix/workspace-menu-recovery`.
  Done when the manual says the new behaviour and the branch check passes.

- [x] **T5. Italian manual check (AC-11).** Dopo il merge di T1–T4 e l'installazione del payload da
  `fix/workspace-menu-recovery` sul profilo di prova Debian 13. Cartella
  `~/Desktop/sonde-vivarci/088-workspace-menu-recovery/`. Passi:
  1. Su Debian 13, Vivaldi 8.3.4191.35, profilo di prova con due workspace, aggiungi a
     `VivArcDi Sync/Spaces` un segnalibro `Prova 088` con indirizzo
     `https://vivarcdi.invalid/space/prova-088` e descrizione `{"icon":null,"iconId":null}` (oppure
     crea `Prova 088` sull'altro computer e attendi Vivaldi Sync).
  2. Lascia la finestra in primo piano e non digitare. Entro circa un minuto il workspace
     `Prova 088` compare in fondo alla lista, con le sue schede fissate che arrivano dallo store.
  3. Controlla che il popup dei workspace non resti aperto sopra la barra laterale.
  4. Apri e chiudi il menu dei workspace con il pulsante e con Escape: la finestra risponde subito.
  5. Aggiungi una seconda scheda fissata allo store di `Prova 088` mentre il workspace è già
     arrivato: la nuova scheda compare nello stesso workspace senza riavviare Vivaldi, l'ordine della
     lista non cambia e non compaiono segnalibri doppi in `VivArcDi Sync/Spaces`.
  Done quando Tore riporta il check verde su macOS e Debian; poi la spec 088 passa a `Implemented`.
  Verificato il 2026-12-04: Debian 13 (Vivaldi 8.3.4191.35) e macOS verdi con il payload 0.80.5;
  il comportamento su Debian è stato misurato anche in un container contro la 0.78.2 e la 0.80.5.
