import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CheckResult } from '../../scripts/live/Report.js';
import { LabGate } from '../../scripts/lab/LabGate.js';
import { runName } from '../../scripts/lab/LabPlan.js';
import type { LabJobPlan, LabPlan, RunOutcome } from '../../scripts/lab/LabPlan.js';
import { labPlan, MAIN_COMMIT, REF_COMMIT } from './fakes.js';

const GREEN: CheckResult[] = [
  { name: 'vivaldi starts', outcome: 'pass', detail: '' },
  { name: 'selector panel', outcome: 'not checked', detail: '' },
];

function job(id: string, runs: number[]): LabJobPlan {
  const [side, kind] = id.split('-') as ['ref' | 'main', 'selection' | 'full'];
  return { id, side, commit: side === 'ref' ? REF_COMMIT : MAIN_COMMIT, kind, only: kind === 'selection' ? ['080'] : [], runs };
}

const pullRequestPlan = (overrides: Partial<LabPlan> = {}): LabPlan => labPlan({
  trigger: 'pull request', pullRequest: 12, selection: ['080'], repeat: 2, full: true, compare: true, mainCommit: MAIN_COMMIT,
  jobs: [job('ref-selection', [1, 2]), job('ref-full-1', [1]), job('main-selection', [1, 2]), job('main-full-1', [1])],
  ...overrides,
});

function greenRuns(plan: LabPlan): RunOutcome[] {
  return plan.jobs.filter((planned) => planned.side === 'ref').flatMap((planned) => planned.runs.map((run) => ({
    name: runName(plan, planned, run), side: planned.side, kind: planned.kind, run, commit: planned.commit,
    finished: true, stage: null, detail: '', results: GREEN,
  })));
}

function changed(outcomes: RunOutcome[], index: number, change: Partial<RunOutcome>): RunOutcome[] {
  return outcomes.map((outcome, position) => (position === index ? { ...outcome, ...change } : outcome));
}

test('all main runs are skipped when the ref side is green', () => {
  const plan = pullRequestPlan();
  const green = greenRuns(plan);
  const fail: CheckResult[] = [...GREEN, { name: 'library opens a panel', outcome: 'fail', detail: '' }];

  assert.equal(LabGate.mainNeeded(plan, green), false);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 1, { results: fail })), true);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 2, { results: fail })), true);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 0, { finished: false, stage: 'live run', results: [] })), true);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 1, { finished: false, stage: 'not started', results: [] })), true);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 2, { results: [] })), true);
  assert.equal(LabGate.mainNeeded(plan, green.slice(1)), true);
  assert.equal(LabGate.mainNeeded(pullRequestPlan({ trigger: 'dispatch', pullRequest: null }), green), true);
  const alone = pullRequestPlan({ compare: false, mainCommit: null, jobs: [job('ref-selection', [1, 2]), job('ref-full-1', [1])] });
  assert.equal(LabGate.mainNeeded(alone, changed(green, 0, { results: fail })), false);
});

test('a ref run with a skipped check is not green for the gate', () => {
  const plan = pullRequestPlan();
  const green = greenRuns(plan);
  const skipped: CheckResult[] = [...GREEN, { name: 'popup window keeps the sidebar still', outcome: 'skipped', detail: 'skipped: extension popup opens failed, extensionPopup unmatched' }];

  assert.equal(LabGate.mainNeeded(plan, green), false);
  assert.equal(LabGate.mainNeeded(plan, changed(green, 1, { results: skipped })), true);
});
