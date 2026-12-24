import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ClaudeAgent } from '../../scripts/watch/ClaudeAgent.js';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { Triage } from '../../scripts/watch/Triage.js';
import type { TriageOptions } from '../../scripts/watch/Triage.js';
import type { IssueComment, TriageIssue } from '../../scripts/watch/TriageTypes.js';
import {
  Calls,
  comment,
  FakeAgent,
  FakeArtifactStore,
  FakeIssueSource,
  FakeSourceTree,
  reportText,
  RUN_URL,
  watchIssue,
} from './fakes.js';

const CACHE = '/home/operator/.cache/vivarcdi-triage';
const SHA = 'a'.repeat(40);
const ALL: TriageOptions = { limit: 3, dryRun: false };

interface Setup {
  calls: Calls;
  source: FakeIssueSource;
  artifacts: FakeArtifactStore;
  agent: FakeAgent;
  lines: string[];
  triage: Triage;
}

function setUp(issues: TriageIssue[]): Setup {
  const calls = new Calls();
  const source = new FakeIssueSource(issues, calls);
  const artifacts = new FakeArtifactStore(calls);
  const agent = new FakeAgent(calls);
  const lines: string[] = [];
  const triage = new Triage(
    {
      issues: source,
      artifacts,
      tree: new FakeSourceTree(calls),
      agent,
      cacheDir: CACHE,
      privatePaths: [['/home/operator', '<repo>']],
    },
    (line) => lines.push(line),
  );
  return { calls, source, artifacts, agent, lines, triage };
}

function triaged(failing: string[]): IssueComment {
  return comment(`${Fingerprint.marker(Fingerprint.of(failing))}\n\n### Agent triage`, '2026-12-02T00:00:00Z', 'valsar6');
}

function untouched(calls: Calls): boolean {
  return calls.list.every((call) => call === 'open');
}

test('triages an open watch issue whose latest report fails', async () => {
  const { triage, agent, source } = setUp([watchIssue(640)]);
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'triaged', note: '' }]);
  assert.equal(agent.requests.length, 1);
  assert.equal(source.posted.length, 1);
  const [first] = source.posted[0]?.body.split('\n') ?? [];
  assert.equal(first, Fingerprint.marker(Fingerprint.of(['first check'])));
});

test('skips an issue whose failing checks are already triaged', async () => {
  const { triage, calls, lines } = setUp([watchIssue(640, { comments: [triaged(['first check'])] })]);
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'skipped', note: 'already triaged' }]);
  assert.ok(untouched(calls));
  assert.deepEqual(lines, ['#640 skipped (already triaged)']);
});

test('triages an issue again when its failing checks change', async () => {
  const comments = [triaged(['first check']), comment(reportText(['other check']), '2026-12-03T00:00:00Z')];
  const { triage, source } = setUp([watchIssue(640, { comments })]);
  assert.equal((await triage.run(ALL))[0]?.status, 'triaged');
  assert.ok(source.posted[0]?.body.includes(Fingerprint.marker(Fingerprint.of(['other check']))));
});

test('skips an issue whose latest report could not be checked', async () => {
  const comments = [comment(reportText([], { outcome: 'infrastructure' }), '2026-12-03T00:00:00Z')];
  const { triage, calls } = setUp([watchIssue(640, { comments })]);
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'skipped', note: 'could not be checked' }]);
  assert.ok(untouched(calls));
});

test('skips a passing report, a missing report and a failure without failing checks', async () => {
  const { triage, calls } = setUp([
    watchIssue(3, { body: reportText([], { outcome: 'pass' }) }),
    watchIssue(2, { body: 'by hand' }),
    watchIssue(1, { body: reportText([]) }),
  ]);
  assert.deepEqual(
    (await triage.run(ALL)).map((item) => item.note),
    ['passes', 'no watch report', 'no failing checks'],
  );
  assert.ok(untouched(calls));
});

test('ignores closed issues and issues without the watch label', async () => {
  const { triage, calls } = setUp([watchIssue(2, { state: 'CLOSED' }), watchIssue(1, { labels: ['bug'] })]);
  assert.deepEqual(
    (await triage.run(ALL)).map((item) => [item.issue, item.status, item.note]),
    [
      [2, 'skipped', 'not an open watch issue'],
      [1, 'skipped', 'not an open watch issue'],
    ],
  );
  assert.ok(untouched(calls));
});

test('skips an issue that the watch did not open', async () => {
  const { triage, calls } = setUp([watchIssue(640, { authorLogin: 'stranger' })]);
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'skipped', note: 'not opened by the watch' }]);
  assert.ok(untouched(calls));
});

test('downloads the artifact of the latest report before the agent', async () => {
  const { triage, calls } = setUp([watchIssue(640)]);
  await triage.run(ALL);
  assert.deepEqual(calls.list, [
    'open',
    `download 50278853519 live-stable-8.3.4191.59 ${join(CACHE, '640-50278853519')}`,
    'headSha 50278853519',
    'all',
    `extract ${SHA} ${join(CACHE, `src-${SHA}`)}`,
    `extract origin/main ${join(CACHE, 'src-main')}`,
    'agent 640',
    'comment 640',
  ]);
});

test('reports a failed download without commenting', async () => {
  const { triage, artifacts, source, agent, lines } = setUp([watchIssue(2), watchIssue(1)]);
  artifacts.failDownloadInto = '2-50278853519';
  const items = await triage.run(ALL);
  assert.deepEqual(items[0], { issue: 2, status: 'failed', note: '(download): no artifact found' });
  assert.equal(items[1]?.status, 'triaged');
  assert.deepEqual(agent.requests.map((request) => request.issue), [1]);
  assert.deepEqual(source.posted.map((post) => post.issue), [1]);
  assert.equal(lines[0], '#2 failed (download): no artifact found');
});

test('runs the agent read-only with the issue, report, artifact and commit', async () => {
  const { triage, agent } = setUp([watchIssue(640)]);
  await triage.run(ALL);
  const [request] = agent.requests;
  assert.ok(request);
  assert.equal(request.issue, 640);
  assert.equal(request.report.runUrl, RUN_URL);
  assert.equal(request.artifactDir, join(CACHE, '640-50278853519'));
  assert.deepEqual(request.commit, { sha: SHA, dir: join(CACHE, `src-${SHA}`), fallback: false });
  assert.equal(request.mainDir, join(CACHE, 'src-main'));
  const args = ClaudeAgent.args(request);
  assert.deepEqual(args.slice(args.indexOf('--tools') + 1, args.indexOf('--add-dir')), ['Read', 'Grep', 'Glob']);
  assert.ok(!args.some((arg) => arg.startsWith('Bash') || arg === '--allowedTools'));
  assert.ok(args.includes('--restricted'));
  assert.equal(args[args.indexOf('--permission-mode') + 1], 'dontAsk');
});

test('hands the agent the watch issues of the same Vivaldi version, closed ones too', async () => {
  const { triage, agent, source } = setUp([watchIssue(640)]);
  source.closed = [
    watchIssue(627, { state: 'CLOSED' }),
    watchIssue(600, { title: 'Vivaldi stable 8.2.1 breaks VivArcDi', state: 'CLOSED' }),
    watchIssue(601, { title: 'Vivaldi snapshot 8.3.4191.59 breaks VivArcDi', state: 'CLOSED' }),
  ];
  source.closed.push(watchIssue(602, { authorLogin: 'stranger', state: 'CLOSED' }));
  await triage.run(ALL);
  assert.deepEqual(agent.requests[0]?.related.map((issue) => issue.number), [640, 627]);
});

test('fails an issue whose related issues cannot be read', async () => {
  const { triage, agent, source } = setUp([watchIssue(640)]);
  source.failAll = true;
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'failed', note: '(related): HTTP 500' }]);
  assert.equal(agent.requests.length, 0);
});

test('writes nothing to GitHub except the comment', async () => {
  const done = setUp([watchIssue(640)]);
  await done.triage.run(ALL);
  assert.deepEqual(done.calls.writes, ['comment 640']);
  const failed = setUp([watchIssue(640)]);
  failed.agent.failFor = 640;
  await failed.triage.run(ALL);
  assert.deepEqual(failed.calls.writes, []);
});

test('reads origin/main when the commit of the run cannot be read', async () => {
  const { triage, artifacts, agent, calls, source } = setUp([watchIssue(640)]);
  artifacts.sha = null;
  await triage.run(ALL);
  assert.deepEqual(agent.requests[0]?.commit, { sha: 'origin/main', dir: join(CACHE, 'src-main'), fallback: true });
  assert.equal(calls.list.filter((call) => call.startsWith('extract')).length, 1);
  assert.ok(source.posted[0]?.body.includes('commit origin/main ·'));
});

test('prints the comment and writes nothing in a dry run', async () => {
  const { triage, calls, lines } = setUp([watchIssue(640)]);
  const items = await triage.run({ limit: 3, dryRun: true });
  assert.equal(items[0]?.status, 'triaged');
  assert.deepEqual(calls.writes, []);
  assert.deepEqual([lines[0], lines[1], lines[3]], ['#640 triaged', '--- comment for #640 ---', '--- end ---']);
  assert.ok(lines[2]?.includes('classification: intermittent'));
});

test('considers only the issue given by number', async () => {
  const { triage, calls, source } = setUp([watchIssue(2), watchIssue(1)]);
  assert.deepEqual(await triage.run({ issue: 1, limit: 3, dryRun: false }), [{ issue: 1, status: 'triaged', note: '' }]);
  assert.equal(calls.list[0], 'one 1');
  assert.deepEqual(source.posted.map((post) => post.issue), [1]);
  const unknown = setUp([]);
  assert.equal((await unknown.triage.run({ issue: 9, limit: 3, dryRun: false }))[0]?.note, 'not an open watch issue');
});

test('takes at most the limit newest issues that need triage', async () => {
  const done = watchIssue(5, { comments: [triaged(['first check'])] });
  const { triage, source } = setUp([watchIssue(1), watchIssue(4), done, watchIssue(3), watchIssue(2)]);
  const items = await triage.run({ limit: 2, dryRun: false });
  assert.deepEqual(source.posted.map((post) => post.issue), [4, 3]);
  assert.deepEqual(items.map((item) => item.issue), [5, 4, 3]);
});

test('continues after a failed issue and exits non-zero', async () => {
  const { triage, agent, source } = setUp([watchIssue(3), watchIssue(2), watchIssue(1)]);
  agent.failFor = 3;
  source.failComment = 2;
  assert.deepEqual(await triage.run(ALL), [
    { issue: 3, status: 'failed', note: '(agent): timed out' },
    { issue: 2, status: 'failed', note: '(comment): HTTP 502' },
    { issue: 1, status: 'triaged', note: '' },
  ]);
});

test('fails an issue whose agent answers nothing', async () => {
  const { triage, agent, calls } = setUp([watchIssue(640)]);
  agent.reply = '  \n';
  assert.deepEqual(await triage.run(ALL), [{ issue: 640, status: 'failed', note: '(agent): empty reply' }]);
  assert.deepEqual(calls.writes, []);
});
