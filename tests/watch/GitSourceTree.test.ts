import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommandRunner } from '../../scripts/watch/CommandRunner.js';
import { GitSourceTree } from '../../scripts/watch/GitSourceTree.js';

const SHA = 'c'.repeat(40);

let folder = '';
let lines: string[][] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'triage-git-'));
  lines = [];
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

const recording: CommandRunner = async (command, args, options) => {
  assert.equal(options?.cwd, '/repo');
  lines.push([command, ...args]);
  return '';
};

test('fetches a commit and unpacks its archive into the cache', async () => {
  const into = join(folder, 'cache', `src-${SHA}`);
  await mkdir(into, { recursive: true });
  await writeFile(join(into, 'stale'), '');
  await new GitSourceTree(recording, '/repo').extract(SHA, into);
  assert.deepEqual(lines, [
    ['git', 'fetch', '--quiet', 'origin', SHA],
    ['git', 'archive', '--format=tar', `--output=${into}.tar`, SHA],
    ['tar', '-x', '-f', `${into}.tar`, '-C', into],
  ]);
  assert.ok(existsSync(into) && !existsSync(join(into, 'stale')));
});

test('fetches main before archiving origin/main', async () => {
  await new GitSourceTree(recording, '/repo').extract('origin/main', join(folder, 'src-main'));
  assert.deepEqual(lines[0], ['git', 'fetch', '--quiet', 'origin', 'main']);
  assert.equal(lines[1]?.at(-1), 'origin/main');
});

test('leaves no archive behind when unpacking fails', async () => {
  const into = join(folder, 'src-main');
  const failing: CommandRunner = async (command) => {
    if (command === 'tar') {
      throw new Error('broken archive');
    }
    await writeFile(`${into}.tar`, '');
    return '';
  };
  await assert.rejects(new GitSourceTree(failing, '/repo').extract('origin/main', into), /broken archive/);
  assert.ok(!existsSync(`${into}.tar`));
});
