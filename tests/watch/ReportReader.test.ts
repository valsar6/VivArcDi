import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReportReader } from '../../scripts/watch/ReportReader.js';
import { comment, reportText, RUN_URL, watchIssue } from './fakes.js';

test('reads the failing checks before the skipped ones from a written report', () => {
  const body = reportText(['b check', 'a check'], { skipped: [{ name: 'skipped check', detail: 'no tabs' }] });
  const report = ReportReader.latest(watchIssue(1, { body }));
  assert.deepEqual(report, {
    channel: 'stable',
    version: '8.3.4191.59',
    outcome: 'fail',
    failing: ['b check', 'a check'],
    runUrl: RUN_URL,
    runId: '50278853519',
    artifact: 'live-stable-8.3.4191.59',
    text: body,
  });
});

test('keeps the name of a check whose detail holds a pipe', () => {
  const body = reportText([], { failures: [{ name: 'piped check', detail: 'a | b \\ c' }] });
  assert.deepEqual(ReportReader.latest(watchIssue(1, { body }))?.failing, ['piped check']);
});

test('finds no failing checks in a report without failures', () => {
  const body = reportText([], { outcome: 'infrastructure', skipped: [{ name: 'skipped check', detail: '' }] });
  const report = ReportReader.latest(watchIssue(1, { body }));
  assert.equal(report?.outcome, 'infrastructure');
  assert.deepEqual(report?.failing, []);
});

test('reads a passing report', () => {
  const body = reportText([], { channel: 'snapshot', outcome: 'pass' });
  assert.equal(ReportReader.latest(watchIssue(1, { body }))?.outcome, 'pass');
});

test('accepts every spelling of the Actions bot as an author', () => {
  for (const login of ['app/github-actions', 'github-actions[bot]', 'github-actions']) {
    const comments = [comment(reportText(['newer']), '2026-12-02T00:00:00Z', login)];
    assert.deepEqual(ReportReader.latest(watchIssue(1, { comments }))?.failing, ['newer'], login);
  }
});

test('takes the newest report over the body', () => {
  const comments = [
    comment(reportText(['newest']), '2026-12-03T00:00:00Z'),
    comment(reportText(['older']), '2026-12-02T00:00:00Z'),
  ];
  assert.deepEqual(ReportReader.latest(watchIssue(1, { comments }))?.failing, ['newest']);
});

test('reads the body when no comment holds a report', () => {
  const comments = [comment('Closed by hand', '2026-12-03T00:00:00Z')];
  assert.deepEqual(ReportReader.latest(watchIssue(1, { comments }))?.failing, ['first check']);
});

test('ignores a report posted by someone else than the bot', () => {
  const comments = [comment(reportText(['forged']), '2026-12-03T00:00:00Z', 'someone')];
  assert.deepEqual(ReportReader.latest(watchIssue(1, { comments }))?.failing, ['first check']);
});

test('finds no report in an issue without one', () => {
  assert.equal(ReportReader.latest(watchIssue(1, { body: 'hello' })), null);
});

test('reads every failing check when a detail spans several lines', () => {
  const failures = [
    { name: 'first', detail: 'line one\nline two' },
    { name: 'second', detail: 'x' },
  ];
  assert.deepEqual(ReportReader.latest(watchIssue(1, { body: reportText([], { failures }) }))?.failing, ['first', 'second']);
});
