import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommandContext } from '../../scripts/watch/VerifyCommand.js';
import { VerifyCommand } from '../../scripts/watch/VerifyCommand.js';

let folder = '';

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'verify-command-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

function context(commands: string[][], env: NodeJS.ProcessEnv = {}): CommandContext {
  return {
    run: async (command: string, args: string[]): Promise<string> => {
      commands.push([command, ...args]);
      return '';
    },
    log: (): void => {},
    env: { XDG_CACHE_HOME: folder, ...env },
    home: '/home/nobody',
  };
}

test('reads the open watch issues of the repository under the lock of the cache', async () => {
  const commands: string[][] = [];

  assert.equal(await VerifyCommand.run(['--dry-run'], context(commands, { REPO: 'owner/name' })), 0);

  assert.equal(commands.length, 1);
  assert.ok(commands[0]?.includes('repos/owner/name/issues?state=open&labels=snapshot-watch&per_page=100'));
  assert.ok(existsSync(join(folder, 'vivarcdi-watch-verify')));
  assert.equal(existsSync(join(folder, 'vivarcdi-watch-verify', 'lock')), false);
});

test('refuses wrong options and a wrong repository without running gh', async () => {
  const commands: string[][] = [];

  for (const args of [['--unknown-option'], ['--limit', '0'], ['--issue', 'x']]) {
    assert.equal(await VerifyCommand.run(args, context(commands)), 2);
  }
  await assert.rejects(VerifyCommand.run([], context(commands, { REPO: 'a/b?c' })), /not a repository/);
  assert.deepEqual(commands, []);
});
