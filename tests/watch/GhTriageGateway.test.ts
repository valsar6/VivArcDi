import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommandRunner } from '../../scripts/watch/CommandRunner.js';
import { GhTriageGateway } from '../../scripts/watch/GhTriageGateway.js';

const FIELDS = 'number,title,state,labels,body,author,comments';
const SHA = 'b'.repeat(40);
const RAW = {
  number: 640,
  title: 'a title',
  state: 'OPEN',
  labels: [{ name: 'snapshot-watch' }],
  body: 'a body',
  author: { login: 'app/github-actions' },
  comments: [{ author: { login: 'valsar6' }, authorAssociation: 'OWNER', body: 'a comment', createdAt: '2026-12-02T00:00:00Z' }],
};
const ISSUE = {
  number: 640,
  title: 'a title',
  state: 'OPEN',
  labels: ['snapshot-watch'],
  body: 'a body',
  authorLogin: 'app/github-actions',
  comments: [{ authorLogin: 'valsar6', body: 'a comment', createdAt: '2026-12-02T00:00:00Z' }],
};

let folder = '';
let commands: Array<{ line: string[]; cwd: string | undefined; input: string | undefined }> = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'triage-gh-'));
  commands = [];
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

function gateway(reply: string | Error): GhTriageGateway {
  const run: CommandRunner = async (command, args, options) => {
    commands.push({ line: [command, ...args], cwd: options?.cwd, input: options?.input });
    if (reply instanceof Error) {
      throw reply;
    }
    return reply;
  };
  return new GhTriageGateway(run, '/repo');
}

test('lists the open watch issues', async () => {
  assert.deepEqual(await gateway(JSON.stringify([RAW])).open(), [ISSUE]);
  assert.deepEqual(commands[0]?.line, [
    'gh', 'issue', 'list', '--label', 'snapshot-watch', '--state', 'open', '--limit', '100', '--json', FIELDS,
  ]);
  assert.equal(commands[0]?.cwd, '/repo');
});

test('lists the watch issues of any state', async () => {
  assert.deepEqual(await gateway(JSON.stringify([RAW])).all(), [ISSUE]);
  assert.deepEqual(commands[0]?.line, [
    'gh', 'issue', 'list', '--label', 'snapshot-watch', '--state', 'all', '--limit', '100', '--json', FIELDS,
  ]);
});

test('drops the comments of people who are neither the watch nor members', async () => {
  const from = (login: string, authorAssociation: string): object => ({
    author: { login },
    authorAssociation,
    body: login,
    createdAt: '2026-12-02T00:00:00Z',
  });
  const comments = [from('github-actions', 'NONE'), from('stranger', 'NONE'), from('valsar6', 'OWNER'), from('passer-by', 'CONTRIBUTOR')];
  const issue = await gateway(JSON.stringify({ ...RAW, comments })).one(640);
  assert.deepEqual(issue?.comments.map((comment) => comment.body), ['github-actions', 'valsar6']);
});

test('views one issue, null when it does not exist', async () => {
  assert.equal((await gateway(JSON.stringify(RAW)).one(640))?.number, 640);
  assert.deepEqual(commands[0]?.line, ['gh', 'issue', 'view', '640', '--json', FIELDS]);
  assert.equal(await gateway(new Error('GraphQL: Could not resolve to an issue')).one(9), null);
  await assert.rejects(gateway(new Error('HTTP 401')).one(9), /401/);
});

test('posts a comment through standard input', async () => {
  await gateway('').comment(640, 'the `$body`');
  assert.deepEqual(commands[0]?.line, ['gh', 'issue', 'comment', '640', '--body-file', '-']);
  assert.equal(commands[0]?.input, 'the `$body`');
});

test('downloads an artifact into an emptied folder', async () => {
  const into = join(folder, '640-7');
  await mkdir(into);
  await writeFile(join(into, 'report.json'), 'old');
  await gateway('').download('7', 'live-stable-1', into);
  assert.deepEqual(commands[0]?.line, ['gh', 'run', 'download', '7', '--name', 'live-stable-1', '--dir', into]);
  assert.ok(!existsSync(join(into, 'report.json')));
});

test('reads the head commit of a run, null when it cannot', async () => {
  assert.equal(await gateway(JSON.stringify({ headSha: SHA })).headSha('7'), SHA);
  assert.deepEqual(commands[0]?.line, ['gh', 'run', 'view', '7', '--json', 'headSha']);
  assert.equal(await gateway(new Error('not found')).headSha('7'), null);
  assert.equal(await gateway('{"headSha":"--upload-pack=x"}').headSha('7'), null);
});
