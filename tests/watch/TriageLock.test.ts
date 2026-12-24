import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TriageLock } from '../../scripts/watch/TriageLock.js';

let folder = '';

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'triage-lock-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

test('writes the pid into a lock in a new cache directory', async () => {
  const cache = join(folder, 'cache');
  const lock = await TriageLock.acquire(cache);
  assert.equal(await readFile(join(cache, 'lock'), 'utf8'), String(process.pid));
  await lock.release();
  assert.ok(!existsSync(join(cache, 'lock')));
});

test('refuses a second run and names the pid of the first', async () => {
  const lock = await TriageLock.acquire(folder);
  await assert.rejects(TriageLock.acquire(folder), new RegExp(`another triage is running \\(pid ${process.pid}\\)`));
  await lock.release();
});

test('takes over the lock of a process that is gone', async () => {
  await writeFile(join(folder, 'lock'), '4242');
  const lock = await TriageLock.acquire(folder, (pid) => pid !== 4242);
  assert.equal(await readFile(join(folder, 'lock'), 'utf8'), String(process.pid));
  await lock.release();
});

test('takes over a lock without a pid', async () => {
  await writeFile(join(folder, 'lock'), '');
  await (await TriageLock.acquire(folder, () => true)).release();
});

test('releases the lock after a failed run', async () => {
  await assert.rejects(TriageLock.hold(folder, () => Promise.reject(new Error('boom'))), /boom/);
  assert.equal(await TriageLock.hold(folder, () => Promise.resolve('again')), 'again');
});
