import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOKEN_URL } from '../../../src/modules/livefolders/GithubDeviceFlow.js';
import { RATE_LIMIT_REASON, UNREACHABLE_REASON } from '../../../src/modules/livefolders/GithubPullRequests.js';
import { GithubTokenRenewal, NOT_RENEWED_REASON } from '../../../src/modules/livefolders/GithubTokenRenewal.js';
import { FakeRenewalGithub } from './fakes.js';

const CLIENT_ID = 'Iv1.public-client-id';
const REFRESH = 'ghr_saved';
const NOW = 1_000_000;

const setup = (): { github: FakeRenewalGithub; renewal: GithubTokenRenewal } => {
  const github = new FakeRenewalGithub();
  return { github, renewal: new GithubTokenRenewal({ clientId: CLIENT_ID, send: github.send, now: (): number => NOW }) };
};

test('renews with the client id and the refresh token and no client secret', async () => {
  const { github, renewal } = setup();
  assert.deepEqual(await renewal.renew(REFRESH), {
    outcome: 'renewed',
    grant: { token: 'gho_renewed_1', refreshToken: 'ghr_renewed_1', expiresAt: NOW + 28_800_000, refreshExpiresAt: NOW + 15_897_600_000 },
  });
  assert.deepEqual(github.requests, [{ url: TOKEN_URL, fields: { client_id: CLIENT_ID, grant_type: 'refresh_token', refresh_token: REFRESH } }]);
});

test('takes only a bad refresh token for a refusal', async () => {
  const { github, renewal } = setup();
  github.answers.push({ error: 'bad_refresh_token' });
  assert.deepEqual(await renewal.renew(REFRESH), { outcome: 'refused' });
  github.answers.push({ error: 'incorrect_client_credentials' });
  assert.deepEqual(await renewal.renew(REFRESH), { outcome: 'unavailable', reason: NOT_RENEWED_REASON });
});

test('says why a renewal got no pair', async () => {
  const { github, renewal } = setup();
  for (const [status, reason] of [
    [429, RATE_LIMIT_REASON],
    [403, RATE_LIMIT_REASON],
    [500, 'GitHub answered 500'],
  ] as const) {
    github.status = status;
    assert.deepEqual(await renewal.renew(REFRESH), { outcome: 'unavailable', reason });
  }
  github.unreachable = true;
  assert.deepEqual(await renewal.renew(REFRESH), { outcome: 'unavailable', reason: UNREACHABLE_REASON });
});
