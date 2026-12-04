# 090 GitHub token refresh

| | |
|---|---|
| Status | Approved |
| Phase | 3 |
| Owner | Tore |
| Approved | 2026-12-04 |
| Amends | [026 Live folders](../026-live-folders/spec.md), [048 GitHub token refused](../048-github-token-refused/spec.md) |

Status is one of `Draft`, `Approved`, `Implemented`, `Superseded`. See [specs/README.md](../README.md).

## Summary

Issue #205: the live folders ask to sign in to GitHub again at almost every session. Since
2026-08-14 a new GitHub OAuth App issues by default an access token that lasts eight hours and a
refresh token that lasts six months. VivArcDi keeps only the access token, so GitHub refuses it
after eight hours. This spec keeps the refresh token and renews the access token without asking the
user.

## User stories

- **US-1.** As a user, I want to stay connected to GitHub across restarts and days, so that I sign
  in only once.
- **US-2.** As a user with several windows, I want one renewal to serve them all, so that one window
  does not disconnect another.
- **US-3.** As a user, I want to be asked to sign in again only when GitHub no longer accepts the
  connection.

## Expected behavior

**Keep.** When the sign-in answers with a refresh token, VivArcDi saves, next to the access token
and the login, the refresh token and when each of the two expires.

**Renew.** Before a request, if the access token has expired or expires within one hour, VivArcDi
renews it with the refresh token. While the access token is still valid, a renewal that gets no
answer does not stop the request, and the next one tries again. If GitHub answers 401 to an access token that was not expected to
expire, VivArcDi renews it once and repeats the request. The renewal sends the public client id and
the refresh token, and no client secret. The user sees nothing.

**Rotation.** Each renewal returns a new pair and makes the previous access and refresh tokens
useless. So only one window renews at a time, and a window that waited uses the pair the other one
saved instead of renewing again.

**End of the connection.** If GitHub refuses the refresh token, VivArcDi does what
[048](../048-github-token-refused/spec.md) does today: it forgets the connection, every live folder
shows `Connect GitHub` and one toast tells the user. If the saved pair changed meanwhile, nothing is
forgotten and the new pair is used. A refresh token past its six months is treated as refused:
VivArcDi discards the connection in the same way, without sending it.

**No answer.** If GitHub cannot be reached, or limits the rate, the connection is kept, the folders
keep their rows with the warning, and the next refresh tries again.

**Connections without a refresh token.** A token saved by an earlier version, or issued by an app
with expiration turned off, works as today: it is used until GitHub refuses it, then 048 applies.
After the update the user signs in once to get a refresh token.

**Disconnect.** `Disconnect GitHub` forgets both tokens. A renewal that ends after it saves nothing.

## Requirements

### Functional

- **FR-1.** The connection SHALL save the refresh token and both expiry times when the sign-in
  returns them.
- **FR-2.** The connection SHALL renew the access token before a request when it has expired or
  expires within one hour. If that renewal gets no
  answer while the access token is still valid, the request SHALL be sent with it.
- **FR-3.** A 401 on an access token with a saved refresh token SHALL cause one renewal and one
  repeat of the request.
- **FR-4.** Across all windows of the profile, one refresh token SHALL be used for one renewal only.
- **FR-5.** Before renewing, the connection SHALL read the pair as saved at that moment.
- **FR-6.** Only a refused refresh token SHALL end the connection; any other failure SHALL keep it.
- **FR-7.** A connection without a refresh token SHALL behave as in 048.
- **FR-8.** `Disconnect GitHub` SHALL forget both tokens, also while a renewal is running.
- **FR-9.** An expired refresh token SHALL end the connection as a refused one, without being sent.

### Non-functional

- **NFR-1.** Neither token is ever logged or shown. The access token is sent only to
  `api.github.com`; the refresh token only to `https://github.com/login/oauth/access_token`.
- **NFR-2.** No new storage key: the fields are added to `vivarcdi.liveFolders.github`, and an
  earlier version that reads it still finds the token.
- **NFR-3.** No new permission, scope or dependency.
- **NFR-4.** Ships on a `fix/` branch with a patch version change.

### Amends

- **026.** FR-5 and AC-16 also cover the refresh token, which goes to `github.com` as NFR-1 says.
- **048.** Its line "the device flow gives no refresh token" no longer holds. Its discard and notice
  now apply when no renewal is possible or the renewal is refused.

## Acceptance criteria

Written in [EARS](../README.md#acceptance-criteria).

| ID | Criterion | Check |
|---|---|---|
| AC-1 | WHEN the sign-in returns a refresh token, THE module SHALL save it with both expiry times | auto: `keeps the refresh token of the sign in` |
| AC-2 | WHEN a request is due and the access token expires within one hour, THE module SHALL renew it first, without a client secret | auto: `renews an expiring token before the request` |
| AC-3 | WHEN GitHub answers 401 and a refresh token is saved, THE module SHALL renew once and repeat the request | auto: `renews and retries once after a refusal` |
| AC-4 | WHEN a renewal succeeds, THE module SHALL replace both tokens and show no notice | auto: `replaces both tokens after a renewal` |
| AC-5 | WHILE one window renews, THE other windows SHALL wait and use the pair it saved | auto: `renews once across windows` |
| AC-6 | IF GitHub refuses the refresh token, THEN THE module SHALL forget the connection and show the notice of 048 | auto: `forgets the connection when the refresh token is refused` |
| AC-7 | IF the renewal gets no answer or a rate limit, THEN THE module SHALL keep both tokens | auto: `keeps the connection when a renewal cannot reach GitHub` |
| AC-8 | IF no refresh token is saved, THEN a 401 SHALL discard the token as in 048 | auto: `forgets the token when GitHub refuses it` |
| AC-9 | WHEN the user disconnects during a renewal, THE module SHALL save nothing | auto: `stores nothing after a disconnect during a renewal` |
| AC-10 | THE refresh token SHALL never appear in a log or a toast | auto: `never logs the refresh token` |
| AC-11 | WHEN Vivaldi is restarted more than eight hours after the sign-in, THE live folders SHALL refresh without asking to sign in | manual |
| AC-12 | WHILE two windows are open past the expiry of the access token, THE live folders SHALL stay connected in both | manual |
| AC-13 | IF the saved refresh token has expired, THEN THE module SHALL discard the connection without sending it and show the notice of 048 | auto: `discards an expired refresh token` |
| AC-14 | IF a renewal gets no answer while the access token is still valid, THEN THE module SHALL send the request with it | auto: `uses a still valid token when a renewal fails` |

AC-11 and AC-12 are manual: the lab Vivaldi has no GitHub login.

## Out of scope

- Turning off token expiration in the OAuth App.
- Narrowing the OAuth scope `repo`.
- Renewing on a timer while no request is due.
- Encrypting the tokens in the profile's storage.
- Removing `needsReconnect` and the `Reconnect GitHub` row.

## Open questions

- [x] **Q-1. Is expiration on for the `VivArcDi` app?** Proposal: Tore checks OAuth Apps,
  `VivArcDi`, Optional features before approval. Answered (Tore, 2026-12-04): yes, `Token
  expiration` is active (access tokens expire after eight hours, with a refresh token).
- [x] **Q-2. Keep expiration or turn it off?** Proposal: keep it and renew, since the scope `repo`
  can write and a short-lived access token limits the damage of a leak. Alternative: turn it off and
  change no code. Answered (Tore, 2026-12-04): keep it and renew.
- [x] **Q-3. Margin before the expiry.** Proposal: five minutes, fixed, with no option. Answered
  (Tore, 2026-12-04): five minutes is fine, one hour also possible; one hour is taken, so that a
  failed renewal can be tried again while the access token is still valid.
- [x] **Q-4. A refresh token unused for six months.** Proposal: treat it as refused (AC-6), with no
  warning in advance. Answered (Tore, 2026-12-04): treat it as invalid and discard it.

## References

- Issue #205, "Live folder disconnects and asks for GitHub login again".
- [GitHub changelog, token refresh for OAuth apps](https://github.blog/changelog/2026-08-14-multiple-redirect-uris-and-token-refresh-for-oauth-apps/).
- [GitHub docs, authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).
- [026 Live folders](../026-live-folders/spec.md), [048 GitHub token refused](../048-github-token-refused/spec.md).
