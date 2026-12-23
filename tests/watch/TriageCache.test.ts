import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TriageCache } from '../../scripts/watch/TriageCache.js';

const NOW = new Date('2026-12-23T00:00:00Z');
const OLD = new Date('2026-12-01T00:00:00Z');
const RECENT = new Date('2026-12-20T00:00:00Z');

let folder = '';

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'triage-cache-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

test('lives under XDG_CACHE_HOME, else under .cache of the home', () => {
  assert.equal(TriageCache.directory({ XDG_CACHE_HOME: '/x' }, '/home/op'), '/x/vivarcdi-triage');
  assert.equal(TriageCache.directory({ XDG_CACHE_HOME: '' }, '/home/op'), '/home/op/.cache/vivarcdi-triage');
});

test('removes the directories older than 14 days and keeps the lock', async () => {
  for (const [name, time] of [['640-1', OLD], ['src-main', RECENT]] as const) {
    await mkdir(join(folder, name));
    await utimes(join(folder, name), time, time);
  }
  await writeFile(join(folder, 'lock'), '1');
  await utimes(join(folder, 'lock'), OLD, OLD);
  await TriageCache.clean(folder, NOW);
  assert.deepEqual(
    ['640-1', 'src-main', 'lock'].map((name) => existsSync(join(folder, name))),
    [false, true, true],
  );
});
