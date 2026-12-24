import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { Verification } from '../../scripts/watch/Verification.js';
import type { Need } from '../../scripts/watch/Verification.js';
import { VerificationText } from '../../scripts/watch/VerificationText.js';
import { comment, reportText, RUN_URL, watchIssue } from './fakes.js';
import { COMMIT, outcome, passing, REQUEST, triaged, triageComment, verificationComment } from './verificationFakes.js';

const NAMES = ['first check', 'second check'];

function needOf(issue: Parameters<typeof Verification.need>[0]): Need {
  const need = Verification.need(issue);
  assert.ok(typeof need !== 'string', JSON.stringify(need));
  return need;
}

function laterReport(names: string[], changes: Parameters<typeof reportText>[1] = {}): ReturnType<typeof comment> {
  return comment(reportText(names, changes), '2026-12-05T00:00:00Z');
}

test('dispatches a lab run on the failing checks of a triaged issue', () => {
  const need = needOf(triaged(7, NAMES));

  assert.equal(need.fingerprint, Fingerprint.of(NAMES));
  assert.deepEqual(Verification.request(need.report, COMMIT).only, NAMES);
});

test('skips an issue whose failing report has no triage', () => {
  const stale = watchIssue(7, { body: reportText(NAMES), comments: [triageComment(['another check'])] });

  assert.equal(Verification.need(watchIssue(7)), 'not triaged');
  assert.equal(Verification.need(stale), 'not triaged');
});

test('skips an issue already verified for its failing checks', () => {
  for (const result of ['pass', 'reproduced'] as const) {
    const issue = { ...triaged(7, NAMES, [verificationComment(NAMES, result)]), reopened: true };
    assert.equal(Verification.step(issue, needOf(issue), COMMIT), 'already verified');
  }
});

test('verifies an issue again when its failing checks change', () => {
  const changed = ['third check'];
  const issue = triaged(7, NAMES, [verificationComment(NAMES, 'reproduced'), laterReport(changed), triageComment(changed)]);

  assert.equal(needOf(issue).fingerprint, Fingerprint.of(changed));
  assert.equal(Verification.step(issue, needOf(issue), COMMIT), 'verify');
});

test('retries only the close of an issue whose pass comment is posted', () => {
  const passed = triaged(7, NAMES, [verificationComment(NAMES, 'pass')]);
  const again = triaged(7, NAMES, [verificationComment(NAMES, 'pass'), laterReport(NAMES)]);
  const kept = triaged(7, NAMES, [verificationComment(NAMES, 'reproduced')]);

  assert.equal(Verification.step(passed, needOf(passed), COMMIT), 'close');
  assert.equal(Verification.step({ ...passed, reopened: true }, needOf(passed), COMMIT), 'already verified');
  assert.equal(Verification.step(again, needOf(again), COMMIT), 'already verified');
  assert.equal(Verification.step(kept, needOf(kept), COMMIT), 'already verified');
});

test('verifies again a newer report of the same checks on another commit', () => {
  const other = 'e'.repeat(40);
  for (const result of ['pass', 'reproduced'] as const) {
    const issue = triaged(7, NAMES, [verificationComment(NAMES, result), laterReport(NAMES)]);

    assert.equal(Verification.step(issue, needOf(issue), other), 'verify');
  }
});

test('asks for the full catalog when a failing check is not a scenario', () => {
  const boot = 'boot check finds the active line';
  const { report } = needOf(triaged(7, [boot, 'selector tabStrip']));
  const bootOnly = Verification.request(report, COMMIT);
  const mixed = Verification.request({ ...report, failing: ['first check', boot] }, COMMIT);

  assert.deepEqual([bootOnly.only, bootOnly.full, bootOnly.repeat], [[], true, 3]);
  assert.deepEqual([mixed.only, mixed.checks, mixed.full], [['first check'], ['first check', boot], true]);
  assert.equal(Verification.request(needOf(triaged(7)).report, COMMIT).full, false);
});

test('passes a boot or selector check only when every full catalog run shows it passing', () => {
  const names = ['boot check finds the active line', 'selector tabStrip'];
  const request = { ...REQUEST, checks: names, only: [], full: true };
  const runs = passing(names).map((run) => ({ ...run, kind: 'full' as const }));
  const absent = runs.map((run) => (run.run === 2 ? { ...run, results: run.results.slice(0, 1) } : run));

  assert.deepEqual(Verification.verdict(request, runs), { state: 'pass' });
  assert.deepEqual(Verification.verdict(request, absent), {
    state: 'reproduced',
    problems: [{ name: 'selector tabStrip', runs: [{ run: 2, result: 'did not run' }] }],
  });
  assert.equal(Verification.verdict(request, passing(names)).state, 'unfinished');
});

test('requires a mixed set to pass in the selection runs and in the full catalog run', () => {
  const names = ['first check', 'selector tabStrip'];
  const request = { ...REQUEST, checks: names, only: ['first check'], full: true };
  const catalog = outcome(1, names.map((name) => [name, 'pass']), { kind: 'full' });
  const broken = { ...catalog, results: [] };

  assert.deepEqual(Verification.verdict(request, [...passing(names), catalog]), { state: 'pass' });
  assert.equal(Verification.verdict(request, passing(names)).state, 'unfinished');
  const verdict = Verification.verdict(request, [...passing(names), broken]);
  assert.ok(verdict.state === 'reproduced');
  const body = VerificationText.comment({ request, runUrl: RUN_URL, fingerprint: Fingerprint.of(names), verdict });
  assert.ok(body.includes('- `selector tabStrip`: did not run in the full catalog run'));
});

test('skips an issue whose latest report does not fail the checks', () => {
  const passed = triaged(7, NAMES, [laterReport([], { outcome: 'pass' })]);
  const unchecked = triaged(7, NAMES, [laterReport([], { outcome: 'infrastructure' })]);

  assert.equal(Verification.need(passed), 'passes');
  assert.equal(Verification.need(unchecked), 'could not be checked');
});

test('skips issues that are closed, unlabelled or not opened by the watch', () => {
  assert.equal(Verification.need({ ...triaged(7), state: 'CLOSED' }), 'not an open watch issue');
  assert.equal(Verification.need({ ...triaged(7), labels: [] }), 'not an open watch issue');
  assert.equal(Verification.need({ ...triaged(7), authorLogin: 'stranger' }), 'not opened by the watch');
  assert.equal(Verification.need({ ...triaged(7), body: 'a note' }), 'no watch report');
});

test('dispatches the verification on the report commit, channel and Vivaldi version', () => {
  const { report } = needOf(triaged(7, NAMES));

  assert.deepEqual(Verification.request(report, COMMIT), REQUEST);
});

test('refuses a lab request that would select something else than the failing checks', () => {
  const { report } = needOf(triaged(7));

  for (const failing of [['a;b'], [''], ['  '], [' padded']]) {
    assert.throws(() => Verification.request({ ...report, failing }, COMMIT), /cannot be selected/);
  }
  assert.throws(() => Verification.request({ ...report, version: '8.3;rm' }, COMMIT), /not a Vivaldi version/);
  assert.throws(() => Verification.request(report, 'main'), /not a commit/);
});

test('closes the issue when every verification run passes', () => {
  const verdict = Verification.verdict(REQUEST, [...passing()].reverse());
  const body = VerificationText.comment({ request: REQUEST, runUrl: RUN_URL, fingerprint: Fingerprint.of(NAMES), verdict: { state: 'pass' } });

  assert.deepEqual(verdict, { state: 'pass' });
  for (const part of [RUN_URL, 'ddddddd', COMMIT, 'stable 8.3.4191.59', '`first check`', '`second check`', '3 of 3']) {
    assert.ok(body.includes(part), part);
  }
  assert.ok(body.endsWith(`<!-- vivarcdi-verify: fingerprint=${Fingerprint.of(NAMES)} commit=${COMMIT} outcome=pass -->`));
});

test('keeps the issue open when a verification run fails or skips a check', () => {
  const [first, second, third] = passing();
  assert.ok(first && second && third);
  const runs = [
    outcome(1, [['first check', 'fail'], ['second check', 'pass']]),
    outcome(2, [['first check', 'pass'], ['second check', 'skipped']]),
    outcome(3, [['first check', 'not checked'], ['unselected', 'fail']]),
  ];
  const verdict = Verification.verdict(REQUEST, runs);

  assert.deepEqual(verdict, {
    state: 'reproduced',
    problems: [
      { name: 'first check', runs: [{ run: 1, result: 'failed' }, { run: 3, result: 'did not run' }] },
      { name: 'second check', runs: [{ run: 2, result: 'was skipped' }, { run: 3, result: 'did not run' }] },
    ],
  });
  assert.ok(verdict.state === 'reproduced');
  const body = VerificationText.comment({ request: REQUEST, runUrl: RUN_URL, fingerprint: Fingerprint.of(NAMES), verdict });
  assert.ok(body.includes('- `first check`: failed in run 1, did not run in run 3'));
  assert.ok(body.includes('- `second check`: was skipped in run 2, did not run in run 3'));
  assert.ok(body.endsWith(`<!-- vivarcdi-verify: fingerprint=${Fingerprint.of(NAMES)} commit=${COMMIT} outcome=reproduced -->`));
  assert.ok(!body.includes('Timed out'));
});

test('gives no verdict unless every repeat finished on the requested commit', () => {
  const [first, second, third] = passing();
  assert.ok(first && second && third);
  const broken = [
    [first, second],
    [first, second, second],
    [first, second, { ...third, finished: false }],
    [first, second, { ...third, commit: 'e'.repeat(40) }],
    [first, second, { ...third, side: 'main' as const }],
  ];

  for (const runs of broken) {
    assert.equal(Verification.verdict(REQUEST, runs).state, 'unfinished');
  }
});

test('does not close when a newer report changed the failing checks', () => {
  const fingerprint = Fingerprint.of(NAMES);
  const issue = triaged(7, NAMES);

  assert.equal(Verification.stale(issue, fingerprint), false);
  assert.equal(Verification.stale(triaged(7, NAMES, [laterReport(['third check'])]), fingerprint), true);
  assert.equal(Verification.stale(triaged(7, NAMES, [laterReport([], { outcome: 'pass' })]), fingerprint), true);
  assert.equal(Verification.stale({ ...issue, state: 'CLOSED' }, fingerprint), true);
  assert.equal(Verification.stale(null, fingerprint), true);
});
