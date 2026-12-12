import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IssueText } from '../../scripts/watch/IssueText.js';
import type { WatchResult } from '../../scripts/watch/IssueText.js';

const SKIPPED = 'skipped: extension popup opens failed, extensionPopup unmatched';

const result: WatchResult = {
  channel: 'snapshot',
  version: '8.4.4226.3',
  outcome: 'fail',
  failures: [{ name: 'extension popup opens', detail: 'the popup did not open' }],
  skipped: [{ name: 'popup window keeps the sidebar still', detail: SKIPPED }],
  passes: 40,
  runUrl: 'https://github.com/valsar6/VivArcDi/actions/runs/9',
};

test('the watch report lists skipped checks with their cause', () => {
  const text = IssueText.report(result);

  assert.ok(text.includes(`| popup window keeps the sidebar still | ${SKIPPED} |`));
  assert.ok(text.includes('| extension popup opens | the popup did not open |'));
  assert.ok(text.includes('Checks: fail 1, skipped 1, pass 40.'));
  assert.ok(text.indexOf('| extension popup opens |') < text.indexOf('| popup window keeps the sidebar still |'));
  assert.ok(!IssueText.report({ ...result, skipped: [], passes: 0 }).includes('skipped'));
});
