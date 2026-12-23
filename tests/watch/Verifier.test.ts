import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TriageIssue } from '../../scripts/watch/TriageTypes.js';
import type { LabRequest, LabRunResult, VerificationGitHub, VerificationLab } from '../../scripts/watch/VerificationTypes.js';
import { Verifier } from '../../scripts/watch/Verifier.js';
import type { VerifyOptions } from '../../scripts/watch/Verifier.js';
import { comment, reportText, RUN_URL } from './fakes.js';
import { COMMIT, outcome, passing, triaged } from './verificationFakes.js';

const LAB_URL = 'https://github.com/valsar6/VivArcDi/actions/runs/900';
const PASSED: LabRunResult = { state: 'finished', url: LAB_URL, outcomes: passing(['first check']) };

class FakeGitHub implements VerificationGitHub {
  public calls: string[] = [];
  public writes: string[] = [];
  public commit: string | null = COMMIT;
  public later: TriageIssue | null | undefined;
  public failing: string | null = null;

  constructor(public issues: TriageIssue[]) {}

  public async openWatchIssues(): Promise<TriageIssue[]> {
    this.calls.push('open');
    return this.issues;
  }
  public async issue(number: number): Promise<TriageIssue | null> {
    this.calls.push(`issue ${number}`);
    const found = this.issues.find((item) => item.number === number) ?? null;
    return this.later === undefined ? found : this.later;
  }
  public async runCommit(runUrl: string): Promise<string | null> {
    this.calls.push(`commit ${runUrl}`);
    return this.commit;
  }
  public async comment(issue: number): Promise<void> {
    this.#write(`comment ${issue}`);
  }
  public async close(issue: number): Promise<void> {
    this.#write(`close ${issue}`);
  }
  #write(line: string): void {
    if (this.failing === line) {
      throw new Error('HTTP 502');
    }
    this.writes.push(line);
  }
}

class FakeLab implements VerificationLab {
  public requests: LabRequest[] = [];
  public results: LabRunResult[] = [];

  public async run(request: LabRequest): Promise<LabRunResult> {
    this.requests.push(request);
    return this.results.shift() ?? PASSED;
  }
}

function setUp(issues: TriageIssue[]): { github: FakeGitHub; lab: FakeLab; log: string[]; verifier: Verifier } {
  const github = new FakeGitHub(issues);
  const lab = new FakeLab();
  const log: string[] = [];
  return { github, lab, log, verifier: new Verifier({ github, lab }, (line) => log.push(line)) };
}

const OPTIONS: VerifyOptions = { limit: 3, dryRun: false };

test('comments and closes an issue whose checks pass', async () => {
  const { github, verifier } = setUp([triaged(7)]);

  const items = await verifier.run(OPTIONS);

  assert.deepEqual(items.map((item) => item.status), ['closed']);
  assert.deepEqual(github.writes, ['comment 7', 'close 7']);
  assert.equal(Verifier.exitCode(items), 0);
});

test('comments and keeps open an issue whose failure reproduces', async () => {
  const { github, lab, verifier } = setUp([triaged(7)]);
  lab.results = [{ state: 'finished', url: LAB_URL, outcomes: [1, 2, 3].map((run) => outcome(run, [['first check', 'fail']])) }];

  const items = await verifier.run(OPTIONS);

  assert.deepEqual(items.map((item) => item.status), ['reproduced']);
  assert.deepEqual(github.writes, ['comment 7']);
});

test('refuses to verify a check that names no scenario', async () => {
  const { github, lab, log, verifier } = setUp([triaged(7)]);
  lab.results = [{ state: 'refused', detail: 'the lab plan refused the request', url: LAB_URL }];

  const items = await verifier.run(OPTIONS);

  assert.deepEqual(items.map((item) => item.status), ['failed']);
  assert.deepEqual(github.writes, []);
  assert.ok(log[0]?.includes('the lab plan refused the request'));

  const unread = setUp([triaged(7)]);
  unread.github.commit = null;
  assert.deepEqual((await unread.verifier.run(OPTIONS)).map((item) => item.status), ['failed']);
  assert.deepEqual(unread.lab.requests, []);
  assert.deepEqual(unread.github.writes, []);
  assert.ok(unread.log[0]?.includes(RUN_URL));
});

test('leaves the issue untouched when a verification run does not finish', async () => {
  const unfinished: LabRunResult[] = [
    { state: 'timeout', detail: 'the run did not finish in 45 min', url: LAB_URL },
    { state: 'failed', detail: 'the workflow ended with failure' },
    { state: 'no result', detail: 'the run saved no readable outcome' },
    { state: 'finished', url: LAB_URL, outcomes: passing(['first check']).slice(1) },
  ];
  for (const result of unfinished) {
    const { github, lab, verifier } = setUp([triaged(7)]);
    lab.results = [result];

    const items = await verifier.run(OPTIONS);

    assert.deepEqual(items.map((item) => item.status), ['failed']);
    assert.deepEqual(github.writes, []);
  }
});

test('writes nothing when a newer report changed the failing checks during the run', async () => {
  const { github, verifier } = setUp([triaged(7)]);
  github.later = triaged(7, ['first check'], [comment(reportText(['third check']), '2026-12-05T00:00:00Z')]);

  const items = await verifier.run(OPTIONS);

  assert.deepEqual(items.map((item) => item.status), ['stale']);
  assert.deepEqual(github.writes, []);
  assert.equal(Verifier.exitCode(items), 0);
});

test('considers only the issue given by number', async () => {
  const { github, lab, verifier } = setUp([triaged(9), triaged(7)]);

  const items = await verifier.run({ ...OPTIONS, issue: 7 });

  assert.deepEqual(items.map((item) => item.issue), [7]);
  assert.equal(lab.requests.length, 1);
  assert.ok(!github.calls.includes('open'));

  const closed = setUp([{ ...triaged(7), state: 'CLOSED' }]);
  assert.deepEqual((await closed.verifier.run({ ...OPTIONS, issue: 7 })).map((item) => item.status), ['skipped']);
  assert.deepEqual((await closed.verifier.run({ ...OPTIONS, issue: 8 })).map((item) => [item.issue, item.status]), [[8, 'skipped']]);
  assert.deepEqual(closed.lab.requests, []);
});

test('takes at most the limit newest issues that need verification', async () => {
  const skipped = { ...triaged(12), comments: [] };
  const { github, lab, verifier } = setUp([triaged(5), skipped, triaged(11), triaged(9)]);

  const items = await verifier.run({ limit: 2, dryRun: false });

  assert.deepEqual(items.map((item) => [item.issue, item.status]), [[12, 'skipped'], [11, 'closed'], [9, 'closed']]);
  assert.equal(lab.requests.length, 2);
  assert.ok(!github.calls.includes('issue 12') && !github.calls.includes('issue 5'));
});

test('prints the plan and dispatches nothing in a dry run', async () => {
  const { github, lab, log, verifier } = setUp([triaged(7)]);

  const items = await verifier.run({ ...OPTIONS, dryRun: true });

  assert.deepEqual(items.map((item) => item.status), ['planned']);
  assert.deepEqual(lab.requests, []);
  assert.deepEqual(github.writes, []);
  const output = log.join('\n');
  for (const part of ['#7', COMMIT, 'stable 8.3.4191.59', 'repeat 3', '`first check`']) {
    assert.ok(output.includes(part), part);
  }
});

test('continues after a failed issue and exits non-zero', async () => {
  for (const failing of ['comment 9', 'close 9', 'dispatch']) {
    const { github, lab, log, verifier } = setUp([triaged(9), triaged(7)]);
    github.failing = failing;
    if (failing === 'dispatch') {
      lab.results = [{ state: 'failed', detail: 'HTTP 403' }];
    }

    const items = await verifier.run(OPTIONS);

    assert.deepEqual(items.map((item) => [item.issue, item.status]), [[9, 'failed'], [7, 'closed']]);
    assert.ok(log.some((line) => line.startsWith('#9 failed')));
    assert.equal(Verifier.exitCode(items), 1);
  }
});
