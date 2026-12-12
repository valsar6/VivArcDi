import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Report } from '../../scripts/live/Report.js';
import type { CheckResult, RunFacts } from '../../scripts/live/Report.js';
import { tempDir } from './fakes.js';

const FACTS: RunFacts = { vivaldiVersion: '8.4', payloadVersion: '0.95.0', catalogVersion: '8.4', browserLog: 'log', crashReports: [] };

const RESULTS: CheckResult[] = [
  { name: 'a', outcome: 'pass', detail: 'ok' },
  { name: 'b', outcome: 'pass', detail: 'ok' },
  { name: 'c', outcome: 'skipped', detail: 'skipped: extensionPopup unmatched' },
  { name: 'd', outcome: 'not checked', detail: 'none' },
];

async function summaryOf(results: CheckResult[]): Promise<{ report: Report; summary: string }> {
  const dir = tempDir();
  const report = new Report(dir);
  report.add(results);
  await report.write(FACTS);
  return { report, summary: readFileSync(join(dir, 'report.md'), 'utf8') };
}

test('the report has a skipped outcome that is not a pass or a failure', async () => {
  const { report, summary } = await summaryOf([{ name: 'c', outcome: 'skipped', detail: 'skipped: extensionPopup unmatched' }]);
  assert.equal(report.failed, false);
  assert.match(summary, /\| c \| skipped \| skipped: extensionPopup unmatched \|/);
  assert.doesNotMatch(summary, /\| c \| pass \|/);
});

test('the summary counts skipped apart from pass', async () => {
  const { summary } = await summaryOf(RESULTS);
  assert.match(summary, /Checks: 2 pass, 0 fail, 1 not checked, 1 skipped\./);
});
