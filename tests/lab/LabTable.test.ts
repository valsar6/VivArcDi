import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CheckResult, Outcome } from '../../scripts/live/Report.js';
import { runName } from '../../scripts/lab/LabPlan.js';
import type { LabJobPlan, LabPlan, RunOutcome, Side } from '../../scripts/lab/LabPlan.js';
import { LabTable } from '../../scripts/lab/LabTable.js';
import type { Comparison, Tally } from '../../scripts/lab/LabTable.js';
import { labPlan, MAIN_COMMIT, REF_COMMIT } from './fakes.js';

const RUN_URL = 'https://github.com/valsar6/VivArcDi/actions/runs/7';
const SELECTION = 'library opens a panel with the panel bar hidden';

function job(side: Side, kind: 'selection' | 'full', runs: number[]): LabJobPlan {
  const commit = side === 'ref' ? REF_COMMIT : MAIN_COMMIT;
  return { id: kind === 'full' ? `${side}-full-${runs[0] ?? 1}` : `${side}-selection`, side, commit, kind, only: kind === 'full' ? [] : ['080'], runs };
}

function comparedPlan(overrides: Partial<LabPlan> = {}): LabPlan {
  return labPlan({
    mainCommit: MAIN_COMMIT, selection: ['080'], repeat: 3, compare: true,
    jobs: [job('ref', 'selection', [1, 2, 3]), job('main', 'selection', [1, 2, 3])],
    ...overrides,
  });
}

const result = (name: string, outcome: Outcome): CheckResult => ({ name, outcome, detail: '' });

function finished(plan: LabPlan, planned: LabJobPlan, run: number, results: CheckResult[]): RunOutcome {
  const { side, kind, commit } = planned;
  return { name: runName(plan, planned, run), side, kind, run, commit, finished: true, stage: null, detail: '', results };
}

function lines(text: string): string[] {
  return text.split('\n');
}

test('the summary lists each scenario with its passes per side', () => {
  const plan = comparedPlan();
  const [refJob, mainJob] = plan.jobs as [LabJobPlan, LabJobPlan];
  const outcomes = [1, 2, 3].flatMap((run) => [
    finished(plan, refJob, run, [result('vivaldi starts', 'pass'), result(SELECTION, run === 2 ? 'fail' : 'pass'), result('skipped', 'not checked')]),
    finished(plan, mainJob, run, [result('vivaldi starts', 'pass'), result(SELECTION, 'pass')]),
  ]);

  const text = LabTable.render(plan, outcomes, RUN_URL, true);

  assert.equal(lines(text)[0], `## Live lab: fix/x (${REF_COMMIT.slice(0, 8)}) vs main (${MAIN_COMMIT.slice(0, 8)})`);
  assert.ok(text.includes(`Vivaldi stable 7.8.3925.56. Selection: 080 x3. [Run](${RUN_URL})`));
  assert.ok(text.includes('intermittent 1, pass 1'));
  assert.ok(text.includes('| Check | ref | main | Class |\n|---|---|---|---|'));
  assert.ok(text.includes(`| ${SELECTION} | 2/3 | 3/3 | intermittent |\n| vivaldi starts | 3/3 | 3/3 | pass |`));
  assert.ok(!text.includes('skipped'));
  assert.ok(text.endsWith('|\n') && !text.endsWith('\n\n'));
});

test('the difference versus main classifies each scenario', () => {
  const both: Comparison = { compare: true, mainNeeded: true, mainFinishedRuns: 3 };
  const all = (runs: number): Tally => ({ passes: runs, runs, skipped: 0 });
  const none = (runs: number): Tally => ({ passes: 0, runs, skipped: 0 });

  assert.equal(LabTable.classify(none(3), all(3), both), 'broken');
  assert.equal(LabTable.classify(all(3), none(3), both), 'fixed');
  assert.equal(LabTable.classify(none(3), none(3), both), 'failing');
  assert.equal(LabTable.classify(all(3), null, both), 'new');
  assert.equal(LabTable.classify(null, all(3), both), 'removed');
  assert.equal(LabTable.classify(all(3), all(3), both), 'pass');
  assert.equal(LabTable.classify(all(3), null, { compare: true, mainNeeded: false, mainFinishedRuns: 0 }), 'pass');
  assert.equal(LabTable.classify(all(3), null, { compare: true, mainNeeded: true, mainFinishedRuns: 0 }), 'pass');
  assert.equal(LabTable.classify(none(1), null, { compare: false, mainNeeded: true, mainFinishedRuns: 0 }), 'failing');
  const plan = comparedPlan();
  const [refJob, mainJob] = plan.jobs as [LabJobPlan, LabJobPlan];
  const text = LabTable.render(plan, [1, 2, 3].flatMap((run) => [
    finished(plan, refJob, run, [result('a broken one', 'fail'), result('a new one', 'pass')]),
    finished(plan, mainJob, run, [result('a broken one', 'pass'), result('a removed one', 'pass')]),
  ]), RUN_URL, true);
  assert.ok(text.includes('| a broken one | 0/3 | 3/3 | broken |\n| a new one | 3/3 | – | new |\n| a removed one | – | 3/3 | removed |'));
});

test('a scenario that passes and fails in the repeats is intermittent', () => {
  const both: Comparison = { compare: true, mainNeeded: true, mainFinishedRuns: 3 };

  assert.equal(LabTable.classify({ passes: 2, runs: 3, skipped: 0 }, { passes: 3, runs: 3, skipped: 0 }, both), 'intermittent');
  assert.equal(LabTable.classify({ passes: 3, runs: 3, skipped: 0 }, { passes: 1, runs: 3, skipped: 0 }, both), 'intermittent');
  assert.equal(LabTable.classify({ passes: 1, runs: 2, skipped: 0 }, null, { compare: false, mainNeeded: true, mainFinishedRuns: 0 }), 'intermittent');
});

test('a lab run that stops early is shown as not finished', () => {
  const plan = comparedPlan({ full: true, jobs: [job('ref', 'selection', [1, 2]), job('main', 'selection', [1]), job('main', 'full', [1])] });
  const [refJob, mainJob, mainFull] = plan.jobs as [LabJobPlan, LabJobPlan, LabJobPlan];
  const download: RunOutcome = {
    ...finished(plan, mainFull, 1, [result('vivaldi starts', 'fail')]), finished: false, stage: 'download', detail: 'HTTP 404',
  };
  const outcomes = [finished(plan, refJob, 1, [result('vivaldi starts', 'pass')]), finished(plan, mainJob, 1, [result('vivaldi starts', 'pass')]), download];

  const text = LabTable.render(plan, outcomes, RUN_URL, true);

  assert.ok(text.includes('| run main full 1: download | – | – | not finished |'));
  assert.ok(text.includes('| run ref selection 2: no result | – | – | not finished |'));
  assert.ok(text.includes('- run main full 1: download: HTTP 404'));
  assert.ok(text.includes('- run ref selection 2: no result: the lab job left no result'));
  assert.ok(text.includes('| vivaldi starts | 1/1 | 1/1 | pass |'));
  assert.ok(text.indexOf('not finished |') < text.indexOf('| vivaldi starts'));
  assert.ok(text.includes('not finished 2, pass 1'));
});

test('a skipped main side leaves the classes to ref', () => {
  const plan = comparedPlan({ trigger: 'pull request', pullRequest: 12 });
  const [refJob] = plan.jobs as [LabJobPlan];
  const outcomes = [1, 2, 3].map((run) => finished(plan, refJob, run, [result('a | b', 'pass')]));

  const text = LabTable.render(plan, outcomes, RUN_URL, false);

  assert.equal(lines(text)[0], `## Live lab: fix/x (${REF_COMMIT.slice(0, 8)})`);
  assert.ok(text.includes('main: not run, every ref run passed'));
  assert.ok(text.includes('| Check | ref | Class |\n|---|---|---|\n| a \\| b | 3/3 | pass |'));
  assert.ok(!text.includes('not finished'));
  const alone = LabTable.render(labPlan({ jobs: [job('ref', 'full', [1])] }), [], RUN_URL, true);
  assert.ok(alone.includes('main: not compared'));
  assert.ok(alone.includes('Selection: full catalog x1.'));
  const unfinished = LabTable.render(comparedPlan(), outcomes, RUN_URL, true);
  assert.ok(unfinished.includes('main: no finished run'));
  assert.ok(unfinished.includes('| run main selection 3: no result | – | not finished |'));
});

test('the table shows skipped as its own cell and not as a pass', () => {
  const plan = comparedPlan();
  const [refJob, mainJob] = plan.jobs as [LabJobPlan, LabJobPlan];
  const outcomes = [1, 2, 3].flatMap((run) => [
    finished(plan, refJob, run, [result('vivaldi starts', 'pass'), result(SELECTION, 'skipped'), result('both sides', 'skipped'), result('main fails', 'skipped')]),
    finished(plan, mainJob, run, [result('vivaldi starts', 'pass'), result(SELECTION, 'pass'), result('both sides', 'skipped'), result('main fails', 'fail')]),
  ]);

  const text = LabTable.render(plan, outcomes, RUN_URL, true);

  assert.ok(text.includes(`| ${SELECTION} | skipped | 3/3 | skipped |`));
  assert.ok(text.includes('| both sides | skipped | skipped | skipped |'));
  assert.ok(text.includes('| main fails | skipped | 0/3 | skipped |'));
  assert.ok(text.includes('skipped 3, pass 1'));
  assert.ok(!text.includes('0/3 | 3/3'));
});

test('a scenario that is only skipped gets the class skipped', () => {
  const both: Comparison = { compare: true, mainNeeded: true, mainFinishedRuns: 3 };
  const alone: Comparison = { compare: false, mainNeeded: true, mainFinishedRuns: 0 };
  const skipped: Tally = { passes: 0, runs: 3, skipped: 3 };
  const passes: Tally = { passes: 3, runs: 3, skipped: 0 };
  const fails: Tally = { passes: 0, runs: 3, skipped: 0 };

  assert.equal(LabTable.classify(skipped, passes, both), 'skipped');
  assert.equal(LabTable.classify(skipped, fails, both), 'skipped');
  assert.equal(LabTable.classify(skipped, skipped, both), 'skipped');
  assert.equal(LabTable.classify(skipped, null, both), 'skipped');
  assert.equal(LabTable.classify(skipped, null, alone), 'skipped');
  assert.equal(LabTable.classify({ passes: 2, runs: 3, skipped: 1 }, passes, both), 'intermittent');
  assert.equal(LabTable.classify(passes, skipped, both), 'pass');
});
