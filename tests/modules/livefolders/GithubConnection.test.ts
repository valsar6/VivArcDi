import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONNECTION_STORAGE_KEY, USER_URL } from '../../../src/modules/livefolders/GithubConnection.js';
import { GithubPullRequests } from '../../../src/modules/livefolders/GithubPullRequests.js';
import type { GithubConnection } from '../../../src/modules/livefolders/GithubConnection.js';
import { GithubTokenRenewal } from '../../../src/modules/livefolders/GithubTokenRenewal.js';
import { lockFor } from '../../../src/modules/livefolders/RenewalLock.js';
import type { Lock } from '../../../src/modules/livefolders/RenewalLock.js';
import { settle } from '../reopen/fakes.js';
import { LiveEntries, CONNECT_TITLE } from '../../../src/modules/livefolders/LiveEntries.js';
import { LiveFolderStore } from '../../../src/modules/livefolders/LiveFolderStore.js';
import { PullRequestFilters } from '../../../src/modules/livefolders/PullRequestFilters.js';
import { connectionFor, FakeDeviceGithub, FakeGithub, FakeRenewalGithub, MemoryStorage, ME, pullRequest, recordingLogger, WindowStorage } from './fakes.js';
import { GithubDeviceFlow } from '../../../src/modules/livefolders/GithubDeviceFlow.js';
import { ManualTimers } from './fakes.js';

const TOKEN = 'gho_connection_token';

const setup = (): { github: FakeGithub; storage: MemoryStorage; connection: GithubConnection } => {
  const github = new FakeGithub([pullRequest(1)]);
  const storage = new MemoryStorage();
  return { github, storage, connection: connectionFor({ storage, send: github.fetch }) };
};

test('saves the token with the login of its owner', async () => {
  const { connection, storage, github } = setup();
  assert.equal(connection.connected, false);
  assert.equal(await connection.save({ token: TOKEN }), ME);
  assert.deepEqual([connection.token, connection.login, connection.connected], [TOKEN, ME, true]);
  assert.equal(github.requests[0]?.url, USER_URL);
  assert.ok(storage.getItem(CONNECTION_STORAGE_KEY)?.includes(TOKEN));
});

test('keeps the token when the login cannot be read', async () => {
  const { connection, github } = setup();
  github.status = 500;
  assert.equal(await connection.save({ token: TOKEN }), '');
  assert.deepEqual([connection.token, connection.login], [TOKEN, '']);
  github.unreachable = true;
  assert.equal(await connection.save({ token: 'gho_other' }), '');
  assert.equal(connection.token, 'gho_other');
});

test('forgets the token on disconnect', async () => {
  const { connection, storage } = setup();
  let changes = 0;
  connection.onChange(() => void (changes += 1));
  await connection.save({ token: TOKEN });
  connection.forget();
  assert.deepEqual([connection.token, connection.login, connection.connected], [null, null, false]);
  assert.ok(![...storage.items.values()].some((value) => value.includes(TOKEN)));
  assert.equal(changes, 2);
  const store = new LiveFolderStore(storage, recordingLogger().logger, () => 'f1');
  store.add('5');
  const folder = store.find('f1');
  assert.ok(folder !== undefined);
  const entry = LiveEntries.folder({ ...folder, rows: [{ id: '1', title: 'Old row', url: 'https://github.com/a/b/pull/1', subtitle: 'x', updatedAt: '' }] }, { configured: true, connected: connection.connected });
  assert.deepEqual(entry.children.map((child) => child.title), [CONNECT_TITLE]);
});

test('sees a connection that another window stored, and a stopped listener hears nothing', async () => {
  const { connection, storage } = setup();
  storage.setItem(CONNECTION_STORAGE_KEY, JSON.stringify({ token: TOKEN, login: 'ada' }));
  assert.deepEqual([connection.token, connection.login], [TOKEN, 'ada']);
  storage.setItem(CONNECTION_STORAGE_KEY, '{broken');
  assert.equal(connection.token, null);
  let heard = 0;
  const stop = connection.onChange(() => void (heard += 1));
  stop();
  connection.forget();
  assert.equal(heard, 0);
});

test('sends the token only in GET requests to api.github.com', async () => {
  const { github, connection } = setup();
  const device = new FakeDeviceGithub();
  const timers = new ManualTimers();
  const flow = new GithubDeviceFlow({ clientId: 'id', send: device.send, timers });
  device.answers.push({ access_token: TOKEN });
  const waiting = flow.wait(await flow.start());
  await timers.fire();
  await connection.save(await waiting);
  await new GithubPullRequests(github.fetch).list(PullRequestFilters.defaults(), TOKEN);
  const carrying = github.requests.filter((request) => request.headers['Authorization'] === `Bearer ${TOKEN}`);
  assert.ok(carrying.length >= 3);
  assert.ok(carrying.every((request) => request.method === 'GET' && request.url.startsWith('https://api.github.com/')));
  assert.ok(device.requests.every((request) => request.url.startsWith('https://github.com/login/') && !JSON.stringify(request.fields).includes(TOKEN)));
});

test('forgets only the token it is given', async () => {
  const { connection, storage } = setup();
  let changes = 0;
  connection.onChange(() => void (changes += 1));
  assert.equal(connection.forgetIf(TOKEN), false);
  await connection.save({ token: TOKEN });
  changes = 0;
  const stored = storage.getItem(CONNECTION_STORAGE_KEY);
  assert.equal(connection.forgetIf('gho_other'), false);
  assert.deepEqual([connection.token, storage.getItem(CONNECTION_STORAGE_KEY), changes], [TOKEN, stored, 0]);
  assert.equal(connection.forgetIf(TOKEN), true);
  assert.deepEqual([connection.token, connection.connected, changes], [null, false, 1]);
  assert.equal(connection.forgetIf(TOKEN), false);
  assert.equal(changes, 1);
});

const NOW = 1_000_000_000;
const HOUR = 3_600_000;
const SIGNED_IN = { token: 'gho_old', refreshToken: 'ghr_old', expiresAt: NOW + 60_000, refreshExpiresAt: NOW + 1000 * HOUR, login: ME };
const RENEWED = { token: 'gho_renewed_1', refreshToken: 'ghr_renewed_1', expiresAt: NOW + 8 * HOUR, refreshExpiresAt: NOW + 15_897_600_000, login: ME };

interface Window {
  storage: WindowStorage;
  connection: GithubConnection;
  changes: () => number;
}

const profile = (saved: Record<string, unknown> = SIGNED_IN): { renewals: FakeRenewalGithub; window: () => Window; saved: () => unknown } => {
  const medium = new Map([[CONNECTION_STORAGE_KEY, JSON.stringify(saved)]]);
  const renewals = new FakeRenewalGithub();
  const lock: Lock = lockFor(undefined);
  const now = (): number => NOW;
  const window = (): Window => {
    const storage = new WindowStorage(medium);
    const renewal = new GithubTokenRenewal({ clientId: 'id', send: renewals.send, now });
    const connection = connectionFor({ storage, send: new FakeGithub([]).fetch, renewal, lock, now });
    let changes = 0;
    connection.onChange(() => void (changes += 1));
    return { storage, connection, changes: (): number => changes };
  };
  return { renewals, window, saved: (): unknown => JSON.parse(medium.get(CONNECTION_STORAGE_KEY) ?? 'null') };
};

const tokenAnswer = (token: string): { answer: 'token'; token: string } => ({ answer: 'token', token });

test('replaces both tokens after a renewal', async () => {
  const { renewals, window, saved } = profile();
  const { connection, changes } = window();
  assert.deepEqual(await connection.access(), tokenAnswer('gho_renewed_1'));
  assert.deepEqual(saved(), RENEWED);
  assert.deepEqual(await connection.access(), tokenAnswer('gho_renewed_1'));
  assert.deepEqual([renewals.requests.length, changes()], [1, 0]);
});

test('renews once across windows', async () => {
  const { renewals, window, saved } = profile();
  const [first, second, late] = [window(), window(), window()];
  renewals.hold();
  const answers = Promise.all([first.connection.access(), second.connection.access()]);
  await settle();
  assert.equal(renewals.requests.length, 1);
  renewals.release();
  assert.deepEqual(await answers, [tokenAnswer('gho_renewed_1'), tokenAnswer('gho_renewed_1')]);
  assert.deepEqual(await late.connection.afterRefusal(SIGNED_IN.token), tokenAnswer('gho_renewed_1'));
  assert.equal(renewals.requests.length, 1);
  assert.deepEqual(saved(), RENEWED);
});

test('forgets the connection when the refresh token is refused', async () => {
  const { renewals, window, saved } = profile();
  const [first, second] = [window(), window()];
  renewals.answers.push({ error: 'bad_refresh_token' });
  assert.deepEqual(await Promise.all([first.connection.access(), second.connection.access()]), [{ answer: 'refused' }, { answer: 'none' }]);
  assert.deepEqual(saved(), {});
  assert.deepEqual([first.connection.connected, first.changes(), second.changes(), renewals.requests.length], [false, 1, 0, 1]);
});

test('keeps the connection when a renewal cannot reach GitHub', async () => {
  const expired = { ...SIGNED_IN, expiresAt: NOW - 1 };
  const { renewals, window, saved } = profile(expired);
  const { connection, changes } = window();
  renewals.status = 429;
  assert.deepEqual(await connection.access(), { answer: 'unavailable', reason: "GitHub's rate limit, retrying later" });
  renewals.unreachable = true;
  assert.deepEqual(await connection.access(), { answer: 'unavailable', reason: 'GitHub cannot be reached' });
  assert.deepEqual(await connection.afterRefusal(SIGNED_IN.token), { answer: 'unavailable', reason: 'GitHub cannot be reached' });
  assert.deepEqual([saved(), changes()], [expired, 0]);
});

test('stores nothing after a disconnect during a renewal', async () => {
  for (const elsewhere of [false, true]) {
    const { renewals, window, saved } = profile();
    const renewing = window();
    const disconnecting = elsewhere ? window() : renewing;
    renewals.hold();
    const answer = renewing.connection.access();
    await settle();
    disconnecting.connection.forget();
    renewals.release();
    assert.deepEqual(await answer, { answer: 'none' });
    assert.deepEqual(saved(), {});
  }
});

test('keeps a sign in made while a renewal was refused', async () => {
  const { renewals, window } = profile();
  const [renewing, signingIn] = [window(), window()];
  renewals.answers.push({ error: 'bad_refresh_token' });
  renewals.hold();
  const answer = renewing.connection.access();
  await settle();
  await signingIn.connection.save({ token: 'gho_new_sign_in' });
  renewals.release();
  assert.deepEqual(await answer, tokenAnswer('gho_new_sign_in'));
  assert.deepEqual([renewing.connection.token, renewing.changes()], ['gho_new_sign_in', 0]);
});

test('discards an expired refresh token', async () => {
  const { renewals, window, saved } = profile({ ...SIGNED_IN, expiresAt: NOW + 5 * HOUR, refreshExpiresAt: NOW });
  const { connection, changes } = window();
  assert.deepEqual(await connection.access(), { answer: 'refused' });
  assert.deepEqual([saved(), changes(), renewals.requests], [{}, 1, []]);
});

test('uses a still valid token when a renewal fails', async () => {
  const { renewals, window, saved } = profile();
  renewals.unreachable = true;
  assert.deepEqual(await window().connection.access(), tokenAnswer(SIGNED_IN.token));
  assert.deepEqual([saved(), renewals.requests.length], [SIGNED_IN, 1]);
});

test('renews only a token that expires within one hour', async () => {
  const { renewals, window } = profile({ ...SIGNED_IN, expiresAt: NOW + HOUR + 1 });
  assert.deepEqual(await window().connection.access(), tokenAnswer(SIGNED_IN.token));
  assert.deepEqual(renewals.requests, []);
  const due = profile({ ...SIGNED_IN, expiresAt: NOW + HOUR });
  assert.deepEqual(await due.window().connection.access(), tokenAnswer('gho_renewed_1'));
});

test('discards a refused token that has no refresh token', async () => {
  const { renewals, window, saved } = profile({ token: TOKEN, login: ME });
  const { connection } = window();
  assert.deepEqual(await connection.access(), tokenAnswer(TOKEN));
  assert.deepEqual(await connection.afterRefusal(TOKEN), { answer: 'refused' });
  assert.deepEqual(await connection.access(), { answer: 'none' });
  assert.deepEqual([saved(), renewals.requests], [{}, []]);
});
