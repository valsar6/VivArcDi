import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommandRunner } from '../../scripts/watch/CommandRunner.js';
import { GhApi } from '../../scripts/watch/GhApi.js';
import { GhVerification } from '../../scripts/watch/GhVerification.js';
import { GhVerificationLab } from '../../scripts/watch/GhVerificationLab.js';
import { LockDirectory } from '../../scripts/watch/LockDirectory.js';
import { COMMIT, outcome, REQUEST } from './verificationFakes.js';

const REPO = 'valsar6/VivArcDi';
const RUN_URL = `https://github.com/${REPO}/actions/runs/500`;
const WATCH_RUN = {
  path: '.github/workflows/snapshot-watch.yml',
  head_sha: COMMIT,
  head_repository: { full_name: REPO },
};

interface Command {
  args: string[];
  input: string | undefined;
}

let folder = '';
let commands: Command[] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'verify-gh-'));
  commands = [];
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

type Reply = (args: string[]) => Promise<string> | string;

function api(reply: Reply): { run: CommandRunner; api: GhApi } {
  const run: CommandRunner = async (command, args, options) => {
    assert.equal(command, 'gh');
    commands.push({ args, input: options?.input });
    return reply(args);
  };
  return { run, api: new GhApi(run, REPO) };
}

const lines = (...items: object[]): string => items.map((item) => JSON.stringify(item)).join('\n');

const rawIssue = (number: number, changes: object = {}): object => ({
  number,
  title: 'a title',
  state: 'open',
  labels: [{ name: 'snapshot-watch' }],
  body: null,
  user: { login: 'github-actions[bot]' },
  ...changes,
});

const rawComment = (login: string, association: string, body: string): object => ({
  user: { login },
  author_association: association,
  body,
  created_at: '2026-12-02T00:00:00Z',
});

test('reads the open watch issues and drops the comments of strangers', async () => {
  const gateway = new GhVerification(api((args) => {
    const path = args.find((arg) => arg.startsWith('repos/')) ?? '';
    return path.includes('/comments')
      ? lines(rawComment('github-actions[bot]', 'NONE', 'report'), rawComment('stranger', 'NONE', 'forged'), rawComment('valsar6', 'OWNER', 'triage'))
      : lines(rawIssue(640), rawIssue(641, { pull_request: {} }));
  }).api);

  const issues = await gateway.openWatchIssues();

  assert.deepEqual(issues.map((issue) => [issue.number, issue.state, issue.body, issue.authorLogin]), [[640, 'OPEN', '', 'github-actions[bot]']]);
  assert.deepEqual(issues[0]?.comments.map((comment) => comment.body), ['report', 'triage']);
  assert.deepEqual(commands[0]?.args, [
    'api', '--paginate', `repos/${REPO}/issues?state=open&labels=snapshot-watch&per_page=100`, '--jq', '.[] | @json',
  ]);
});

test('reads one issue, null when it does not exist', async () => {
  const found = new GhVerification(api((args) => (args.includes('--paginate') ? '' : JSON.stringify(rawIssue(640)))).api);
  const missing = new GhVerification(api(() => Promise.reject(new Error('gh: Not Found (HTTP 404)'))).api);
  const refused = new GhVerification(api(() => Promise.reject(new Error('gh: HTTP 401'))).api);

  assert.equal((await found.issue(640))?.number, 640);
  assert.equal(await missing.issue(9), null);
  await assert.rejects(refused.issue(9), /401/);
});

test('reads the commit of a watch run of this repository only', async () => {
  const commitOf = (run: object, url = RUN_URL): Promise<string | null> => new GhVerification(api(() => JSON.stringify(run)).api).runCommit(url);

  assert.equal(await commitOf(WATCH_RUN), COMMIT);
  assert.deepEqual(commands[0]?.args, ['api', `repos/${REPO}/actions/runs/500`]);
  assert.equal(await commitOf({ ...WATCH_RUN, path: '.github/workflows/tests.yml' }), null);
  assert.equal(await commitOf({ ...WATCH_RUN, head_repository: { full_name: 'fork/VivArcDi' } }), null);
  assert.equal(await commitOf({ ...WATCH_RUN, head_sha: 'main' }), null);
  commands = [];
  assert.equal(await commitOf(WATCH_RUN, 'https://github.com/other/repo/actions/runs/500'), null);
  assert.equal(await commitOf(WATCH_RUN, 'a local run'), null);
  assert.equal(commands.length, 0);
});

test('comments and closes through a JSON body on standard input', async () => {
  const gateway = new GhVerification(api(() => '{}').api);

  await gateway.comment(640, 'the `$body` @here');
  await gateway.close(640);

  assert.deepEqual(commands.map((command) => command.args), [
    ['api', '--method', 'POST', `repos/${REPO}/issues/640/comments`, '--input', '-'],
    ['api', '--method', 'PATCH', `repos/${REPO}/issues/640`, '--input', '-'],
  ]);
  assert.deepEqual(commands.map((command) => JSON.parse(command.input ?? '') as object), [
    { body: 'the `$body` @here' },
    { state: 'closed', state_reason: 'completed' },
  ]);
});

interface LabScript {
  statuses?: string[];
  conclusion?: string;
  jobs?: object[];
  outcomes?: object[];
}

function lab({ statuses = ['completed'], conclusion = 'success', jobs = [], outcomes = [] }: LabScript): { lab: GhVerificationLab; slept: number[] } {
  const slept: number[] = [];
  let now = 0;
  const clock = {
    now: (): number => now,
    sleep: async (milliseconds: number): Promise<void> => {
      slept.push(milliseconds);
      now += milliseconds;
    },
  };
  const remaining = [...statuses];
  const { run, api: client } = api(async (args) => {
    const path = args.find((arg) => arg.startsWith('repos/')) ?? '';
    if (path.endsWith('/dispatches')) {
      return JSON.stringify({ workflow_run_id: 900 });
    }
    if (path.endsWith('/jobs')) {
      return JSON.stringify({ jobs });
    }
    if (args[0] === 'run') {
      const into = args.at(-1) ?? '';
      for (const [index, saved] of outcomes.entries()) {
        await mkdir(join(into, `lab-ref-selection-${index + 1}`), { recursive: true });
        await writeFile(join(into, `lab-ref-selection-${index + 1}`, 'outcome.json'), JSON.stringify(saved));
      }
      return '';
    }
    return JSON.stringify({ status: remaining.length > 1 ? remaining.shift() : remaining[0], conclusion });
  });
  return { lab: new GhVerificationLab(client, run, folder, clock), slept };
}

const LAB_URL = `https://github.com/${REPO}/actions/runs/900`;

test('dispatches the lab workflow of main with the request and reads its outcomes', async () => {
  const saved = [outcome(1, [['first check', 'pass']]), outcome(2, [['first check', 'fail']])];
  const { lab: gateway, slept } = lab({ statuses: ['queued', 'in_progress', 'completed'], outcomes: saved });

  const result = await gateway.run(REQUEST);

  assert.deepEqual(commands[0]?.args, ['api', '--method', 'POST', `repos/${REPO}/actions/workflows/live-lab.yml/dispatches`, '--input', '-']);
  assert.deepEqual(JSON.parse(commands[0]?.input ?? '') as object, {
    ref: 'main',
    return_run_details: true,
    inputs: {
      ref: COMMIT, channel: 'stable', version: '8.3.4191.59', only: 'first check;second check',
      repeat: '3', full: 'false', compare: 'false',
    },
  });
  assert.deepEqual(slept, [30_000, 30_000]);
  assert.deepEqual(commands.at(-1)?.args, ['run', 'download', '900', '--repo', REPO, '--pattern', 'lab-ref-*', '--dir', join(folder, 'run-900')]);
  assert.deepEqual(result, { state: 'finished', url: LAB_URL, outcomes: saved });
  assert.equal(existsSync(join(folder, 'run-900')), false);
});

test('stops waiting at the time limit', async () => {
  const { lab: gateway, slept } = lab({ statuses: ['in_progress'] });

  const result = await gateway.run(REQUEST);

  assert.equal(result.state, 'timeout');
  assert.equal(slept.length, 90);
});

test('tells a refused plan from a failed workflow', async () => {
  const refused = await lab({ conclusion: 'failure', jobs: [{ name: 'setup', conclusion: 'failure' }] }).lab.run(REQUEST);
  const failed = await lab({ conclusion: 'cancelled', jobs: [{ name: 'setup', conclusion: 'success' }] }).lab.run(REQUEST);

  assert.deepEqual(refused, { state: 'refused', detail: 'the lab plan refused the request', url: LAB_URL });
  assert.deepEqual(failed, { state: 'failed', detail: 'the workflow ended with cancelled', url: LAB_URL });
});

test('has no result without readable outcomes', async () => {
  const none = await lab({}).lab.run(REQUEST);
  const broken = await lab({ outcomes: [{ finished: true }] }).lab.run(REQUEST);

  assert.equal(none.state, 'no result');
  assert.equal(broken.state, 'no result');
});

test('reports a dispatch GitHub refuses as failed', async () => {
  const { run, api: client } = api(() => Promise.reject(new Error('gh: HTTP 403')));

  const result = await new GhVerificationLab(client, run, folder).run(REQUEST);

  assert.deepEqual(result, { state: 'failed', detail: 'gh: HTTP 403' });
});

test('holds one lock per cache directory until the work ends', async () => {
  await LockDirectory.hold(folder, 'verification', async () => {
    await assert.rejects(LockDirectory.acquire(folder, 'verification'), /another verification is running \(pid \d+\)/);
  });

  await (await LockDirectory.acquire(folder, 'verification')).release();
});

test('takes over the lock of a process that is gone', async () => {
  await writeFile(join(folder, 'lock'), '12345');

  const lock = await LockDirectory.acquire(folder, 'verification', () => false);

  await lock.release();
  assert.equal(existsSync(join(folder, 'lock')), false);
});

test('tells a reopened issue from one that was never closed', async () => {
  const reopenedOf = async (reason: string | null): Promise<boolean | undefined> => {
    const gateway = new GhVerification(api((args) => (args.some((arg) => arg.includes('/comments')) ? '' : JSON.stringify(rawIssue(640, { state_reason: reason })))).api);
    return (await gateway.issue(640))?.reopened;
  };

  assert.equal(await reopenedOf('reopened'), true);
  assert.equal(await reopenedOf(null), false);
});
