import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommandRunner } from '../../scripts/watch/CommandRunner.js';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { TriageCommand } from '../../scripts/watch/TriageCommand.js';
import type { CommandContext } from '../../scripts/watch/TriageCommand.js';
import { reportText } from './fakes.js';

const RAW_ISSUE = {
  number: 640,
  title: 'a title',
  state: 'OPEN',
  labels: [{ name: 'snapshot-watch' }],
  body: reportText(['first check']),
  author: { login: 'app/github-actions' },
  comments: [],
};

let folder = '';
let lines: string[] = [];
let commands: string[][] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'triage-command-'));
  lines = [];
  commands = [];
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

function context(replies: Record<string, string | Error>): CommandContext {
  const run: CommandRunner = async (command, args) => {
    commands.push([command, ...args]);
    const reply = replies[[command, ...args].slice(0, 3).join(' ')] ?? '';
    if (reply instanceof Error) {
      throw reply;
    }
    return reply;
  };
  const log = (line: string): void => void lines.push(line);
  return { run, log, env: { XDG_CACHE_HOME: folder }, home: '/home/op', root: join(folder, 'repo') };
}

test('reads the options of the triage with a limit of 3 by default', () => {
  assert.deepEqual(TriageCommand.options([]), { limit: 3, dryRun: false });
  assert.deepEqual(TriageCommand.options(['--issue', '640', '--limit', '1', '--dry-run']), { issue: 640, limit: 1, dryRun: true });
});

test('refuses unknown options and numbers that are not positive integers', () => {
  for (const args of [['--issue', 'x'], ['--limit', '0'], ['--limit', '1.5'], ['--issue'], ['--force'], ['640']]) {
    assert.equal(TriageCommand.options(args), null, args.join(' '));
  }
});

test('exits 2 on a usage error before any command', async () => {
  assert.equal(await TriageCommand.run(['--limit', 'x'], context({})), 2);
  assert.equal(await TriageCommand.run([], { ...context({}), env: { TRIAGE_BUDGET_USD: 'free' } }), 2);
  assert.deepEqual(commands, []);
});

test('exits 0 when every issue was triaged or skipped and releases the lock', async () => {
  assert.equal(await TriageCommand.run([], context({ 'gh issue list': '[]' })), 0);
  assert.ok(!existsSync(join(folder, 'vivarcdi-triage', 'lock')));
});

test('exits 1 when an issue failed', async () => {
  const replies = { 'gh issue list': JSON.stringify([RAW_ISSUE]), 'gh run download': new Error('no artifact') };
  assert.equal(await TriageCommand.run([], context(replies)), 1);
  assert.deepEqual(lines, ['#640 failed (download): no artifact']);
});

test('runs the whole pass on an issue and prints it in a dry run', async () => {
  const replies = { 'gh issue list': JSON.stringify([RAW_ISSUE]), 'claude -p --model': `see ${folder}/repo/a.ts` };
  assert.equal(await TriageCommand.run(['--dry-run'], context(replies)), 0);
  assert.ok(lines.join('\n').includes('see <repo>/a.ts'));
  assert.deepEqual(commands.map(([name]) => name), ['gh', 'gh', 'gh', 'gh', 'git', 'git', 'tar', 'claude']);
});

test('lets the marker of a member silence a triage, not that of a stranger', async () => {
  const marker = Fingerprint.marker(Fingerprint.of(['first check']));
  for (const [authorAssociation, expected] of [['OWNER', 'skipped (already triaged)'], ['NONE', 'triaged']] as const) {
    const comments = [{ author: { login: 'someone' }, authorAssociation, body: marker, createdAt: '2026-12-02T00:00:00Z' }];
    const replies = { 'gh issue list': JSON.stringify([{ ...RAW_ISSUE, comments }]), 'claude -p --model': 'a reading' };
    lines = [];
    await TriageCommand.run(['--dry-run'], context(replies));
    assert.equal(lines[0], `#640 ${expected}`);
  }
});

test('makes no GitHub call while another triage runs', async () => {
  await mkdir(join(folder, 'vivarcdi-triage'));
  await writeFile(join(folder, 'vivarcdi-triage', 'lock'), String(process.pid));
  await assert.rejects(TriageCommand.run([], context({})), /another triage is running/);
  assert.deepEqual(commands, []);
});

test('the watch script exits 2 on a wrong triage option', () => {
  const done = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/watch/cli.ts', 'triage', '--nope'], { encoding: 'utf8' });
  assert.equal(done.status, 2);
  assert.match(done.stderr, /Usage: watch triage/);
});
