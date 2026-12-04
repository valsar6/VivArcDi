# 090 GitHub token refresh: tasks

| | |
|---|---|
| Status | Approved |
| Approved | 2026-12-04 |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `fix/github-token-refresh`, with a patch version change in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py` (NFR-4). Each task ends green on its own
tests and `npm run typecheck`, and every existing test keeps its name.

Order and parallel work: T0 first. T1 and T2 touch different files and may run in parallel. T3 needs
T2, T4 needs T1 and T3, T5 needs T4.

- [x] **T0. Measure the lock.** With Tore's agreement, a temporary lab script (a `--probe` may not
  write) on two windows of the lab copy: while one holds `navigator.locks` for a name, the other
  waits for it, and a value saved in one is read by `chrome.storage.local.get` in the other. Done
  when the result is written in `design.md`.
- [x] **T1. Reload of a key.** `reload` in `SavingStorage`, `PersistentStorage`,
  `LocalSavingStorage`, `GuardedStorage`, `NoticedStorage` and in the storage fakes of the tests.
  Tests in `tests/core/browser/PersistentStorage.test.ts`. Serves AC-5.
- [x] **T2. Grant from the sign-in.** `GithubGrant.ts`, `GithubDeviceFlow.wait`, `ConnectFlow`,
  `GithubConnection.save` and the stored fields. Satisfies AC-1 (`keeps the refresh token of the
  sign in`).
- [x] **T3. Renewal request.** `GithubTokenRenewal.ts` with its fake GitHub: no client secret, only
  `bad_refresh_token` is a refusal. Serves AC-2, AC-6 and AC-7.
- [x] **T4. Connection.** `access`, `afterRefusal`, the lock, the write that yields to a disconnect.
  Satisfies AC-4 to AC-7, AC-9, AC-13 and AC-14: `replaces both tokens after a renewal`, `renews
  once across windows`, `forgets the connection when the refresh token is refused`, `keeps the
  connection when a renewal cannot reach GitHub`, `stores nothing after a disconnect during a
  renewal`, `discards an expired refresh token`, `uses a still valid token when a renewal fails`.
- [x] **T5. Refresher and wiring.** `LiveFolderRefresher.ts` and `LiveFolders.ts`. Satisfies AC-2,
  AC-3, AC-8 and AC-10: `renews an expiring token before the request`, `renews and retries once
  after a refusal`, `forgets the token when GitHub refuses it`, `never logs the refresh token`.
- [x] **T6. Review pass.** No token in a log or toast, the refresh token sent only to `TOKEN_URL`,
  the size and complexity limits, `make check`.
- [x] **T7. Docs and version.** The connection and access paragraphs of
  `docs/manual/live-folders.md`, the notes on 026 FR-5 and AC-16 and on 048, the patch version.
- [ ] **T8. Manual check.** Italian checklist for AC-11 and AC-12: sign in once, restart Vivaldi
  more than eight hours later, then repeat with two windows open. When Tore reports it green, the
  spec becomes `Implemented`.
