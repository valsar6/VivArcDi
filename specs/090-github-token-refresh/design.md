# 090 GitHub token refresh: design

| | |
|---|---|
| Status | Approved |
| Approved | 2026-12-04 |
| Spec | [spec.md](spec.md) |

## Approach

The sign-in returns a **grant**: the access token and, when the app expires tokens, the refresh token
and the two expiry times. `GithubConnection` stores the grant under the key it has today and becomes
the only place that decides which access token a request uses. The refresher asks it before a
request, and again after a 401. It never sees the refresh token.

A renewal runs inside a lock shared by all windows of the profile (`navigator.locks`, name
`vivarcdi.liveFolders.github`). Inside the lock the connection reads the key from the medium again,
because the memory copy of a window follows the others only when `chrome.storage.onChanged` has
arrived. If the stored refresh token is no longer the one the window saw, another window renewed:
its pair is used. Otherwise the window renews and waits for the write to be confirmed before it
leaves the lock.

Rejected:

- **A timer that renews.** Every window would have one, and a renewal with no request due has no use.
- **Relying on `onChanged` alone.** The event may arrive after the lock is granted, and the window
  would send a refresh token already used, which disconnects the user.
- **A lock kept in storage.** `chrome.storage.local` has no atomic test and set.

## Components

| Class or file | Responsibility | Pattern |
|---|---|---|
| `src/core/browser/SavingStorage.ts` | New `reload(key): Promise<void>`: take the value of one key from the medium into memory. Never rejects; on a failed read memory stays | interface |
| `src/core/browser/PersistentStorage.ts` | `reload` reads the area; in memory mode it does nothing | |
| `LocalSavingStorage.ts`, `GuardedStorage.ts`, `NoticedStorage.ts` | `reload` does nothing, or delegates | decorator |
| `src/modules/livefolders/GithubGrant.ts` (new) | `GithubGrant { token, refreshToken?, expiresAt?, refreshExpiresAt? }` and its reading from a token answer (`expires_in` and `refresh_token_expires_in` become times in ms) | value |
| `src/modules/livefolders/GithubDeviceFlow.ts` | `wait` returns the grant instead of the token | |
| `src/modules/livefolders/ConnectFlow.ts` | Hands the grant to `connection.save` | |
| `src/modules/livefolders/GithubTokenRenewal.ts` (new) | One `POST` to `TOKEN_URL` with `client_id`, `grant_type=refresh_token`, `refresh_token`. Answers `renewed` with the grant, `refused` for `bad_refresh_token`, `unavailable` with a reason otherwise | gateway |
| `src/modules/livefolders/RenewalLock.ts` (new) | `Lock` and `lockFor`: `navigator.locks`, or a queue of this window | |
| `src/modules/livefolders/GithubConnection.ts` | Stores the grant; `access()` and `afterRefusal(token)` | facade |
| `src/modules/livefolders/LiveFolderRefresher.ts` | Uses `access()`, retries once after `afterRefusal`, shows the notice of 048 when the answer is `refused` | |
| `src/modules/livefolders/LiveFolders.ts` | Builds the renewal and the lock and passes them in; the renewal sender aborts after 30 s | wiring |

### The answers of the connection

`access()` and `afterRefusal(token)` return one of:

| Answer | Meaning | The refresher |
|---|---|---|
| `token` | Use this access token | Sends the request |
| `none` | Not connected | Empties the folder |
| `refused` | This call discarded the connection | Empties the folder and shows the notice |
| `unavailable` | No usable token now, with a reason | Keeps the rows, sets the warning |

`access()`:

1. Nothing stored: `none`.
2. The refresh token has expired: forget, `refused` (FR-9).
3. No refresh token, or the access token lasts more than one hour: `token`.
4. Renew. `renewed`: `token`. `refused`: forget, `refused`. `unavailable`: `token` if the access
   token has not expired, else `unavailable`.

`afterRefusal(token)`:

1. The stored access token differs: `token` with the stored one, or `none`.
2. No refresh token: forget, `refused` (048).
3. Renew as in step 4 above, except that `unavailable` stays `unavailable`.

A second 401, on the repeated request, goes to `forgetIf` and shows the notice, as in 048.

### Under the lock

Reload the key. Nothing stored: `none`. Stored refresh token different from the one seen: use the
stored access token. Else send the renewal, reload again, and write the answer only if the stored
refresh token is still the one sent, so that a disconnect or a new sign-in wins (FR-8). A forget
that follows a refusal also happens under the lock, so only one window shows the notice.

A renewal saves without calling the change listeners: the connection did not change for the folders,
and a call would refresh them all again. `save` after a sign-in and `forget` call them as today.

The lock is injected as `<T>(name: string, run: () => Promise<T>) => Promise<T>`. Without
`navigator.locks` the module queues the renewals of its own window.

### Stored value

`{ token, login, refreshToken?, expiresAt?, refreshExpiresAt? }`, additive, no format version
(NFR-2). A value without the new fields reads as a connection without a refresh token (FR-7).

## Vivaldi interface

No selector and no mark. New browser APIs: `navigator.locks` in `window.html`, and one more read of
`chrome.storage.local`. Task T0 measured on 2026-12-04, on two
windows of a lab Vivaldi 8.3.4191.52 on macOS:

| Measure | Result |
|---|---|
| Origin of both `window.html` | the same `chrome-extension://` origin |
| Second window asks the lock while the first holds it (`ifAvailable`) | not available, in both directions |
| A queued request of the second window | granted only after the release |
| Value written under the lock, read by the other window once granted, with `chrome.storage.local.get` | fresh 50 times out of 50 |
| Window that holds the lock is closed | the lock is free again |

Not measured: Linux, and a private window, where this module does not run.

## Configuration

None. The client id is the `githubClientId` option that exists.

## Risks

| Risk | Mitigation |
|---|---|
| `navigator.locks` is not shared across windows on another platform or version | Measured shared on macOS (T0); AC-12 checks two windows by hand |
| GitHub answers the renewal but the answer or the write is lost: the saved refresh token is used up | The next renewal is `refused` and the user signs in again. The storage notice of [041](../041-write-outcome/spec.md) already tells of a failed write |
| A hung request holds the lock | The sender aborts after 30 s, which is `unavailable` |
| A disconnect in another window between the last reload and the write | The gap is one synchronous step; accepted |
| An older VivArcDi on the same profile drops the new fields at its next sign-in | It then behaves as today |
