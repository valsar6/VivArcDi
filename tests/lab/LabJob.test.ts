import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { CheckResult } from '../../scripts/live/Report.js';
import { LAB_TIME_LIMIT_MINUTES, LabJob } from '../../scripts/lab/LabJob.js';
import type { LabJobParts } from '../../scripts/lab/LabJob.js';
import type { LabPlan, RunOutcome } from '../../scripts/lab/LabPlan.js';
import { FIXTURE_EXTENSION, watchLiveArgs } from '../../scripts/watch/LiveArgs.js';
import { labPlan, REF_COMMIT } from './fakes.js';

const LIMIT_MS = LAB_TIME_LIMIT_MINUTES * 60_000;
const ROOT = '/work/vivaldi/root';

interface Seen {
  fetched: number;
  live: string[][];
  reads: number;
  saved: Array<[number, RunOutcome]>;
  outputs: Array<[string, string]>;
}

function plan(): LabPlan {
  return labPlan({
    selection: ['080'], repeat: 3,
    jobs: [
      { id: 'ref-selection', side: 'ref', commit: REF_COMMIT, kind: 'selection', only: ['080'], runs: [1, 2, 3] },
      { id: 'ref-full-2', side: 'ref', commit: REF_COMMIT, kind: 'full', only: [], runs: [2] },
    ],
  });
}

function lab(overrides: Partial<LabJobParts> = {}, reports: Array<{ results: CheckResult[] } | null> = []): { job: LabJob; seen: Seen; clock: { now: number } } {
  const seen: Seen = { fetched: 0, live: [], reads: 0, saved: [], outputs: [] };
  const clock = { now: 0 };
  const parts: LabJobParts = {
    fetchPackage: async (_entry, folder) => {
      seen.fetched++;
      return join(folder, 'root');
    },
    runLive: async (args) => void seen.live.push(args),
    readReport: async () => {
      const index = seen.reads++;
      return index < reports.length ? (reports[index] ?? null) : { results: [{ name: 'vivaldi starts', outcome: 'pass', detail: '' }] };
    },
    saveRun: async (position, outcome) => void seen.saved.push([position, outcome]),
    output: async (key, value) => void seen.outputs.push([key, value]),
    workDir: '/work',
    ...overrides,
  };
  return { job: new LabJob(parts, () => clock.now), seen, clock };
}

test('each repeat runs in its own lab with its own report', async () => {
  const { job, seen } = lab({}, [null, { results: [{ name: 'live run', outcome: 'fail', detail: 'Vivaldi did not start' }] }]);

  const outcomes = await job.run(plan(), 'ref-selection');

  assert.equal(seen.fetched, 1);
  assert.equal(seen.live.length, 3);
  assert.equal(seen.reads, 3);
  assert.deepEqual(seen.saved.map(([position, outcome]) => [position, outcome.name]), [
    [1, 'lab-ref-080-1'], [2, 'lab-ref-080-2'], [3, 'lab-ref-080-3'],
  ]);
  assert.deepEqual(seen.outputs, [['name1', 'lab-ref-080-1'], ['name2', 'lab-ref-080-2'], ['name3', 'lab-ref-080-3']]);
  assert.deepEqual(outcomes.map(({ finished, stage, detail }) => [finished, stage, detail]), [
    [false, 'live run', 'no report was written'],
    [false, 'live run', 'Vivaldi did not start'],
    [true, null, ''],
  ]);
  assert.deepEqual(outcomes[2]?.results, [{ name: 'vivaldi starts', outcome: 'pass', detail: '' }]);
  assert.deepEqual(outcomes.map(({ side, kind, run, commit }) => [side, kind, run, commit]), [
    ['ref', 'selection', 1, REF_COMMIT], ['ref', 'selection', 2, REF_COMMIT], ['ref', 'selection', 3, REF_COMMIT],
  ]);
  await assert.rejects(job.run(plan(), 'main-selection'), /main-selection/);
});

test('the lab runs with the flags of the snapshot watch', async () => {
  const { job, seen } = lab();

  await job.run(plan(), 'ref-selection');
  await job.run(plan(), 'ref-full-2');

  const watch = watchLiveArgs('stable', ROOT, '7.8.3925.56');
  assert.deepEqual(seen.live[0], [...watch, '--only', '080']);
  assert.deepEqual(seen.live[3], watch);
  assert.ok(watch.includes('--no-sandbox'));
  assert.deepEqual(watch.slice(-2), ['--extension', FIXTURE_EXTENSION]);
  assert.equal(seen.saved[3]?.[1].name, 'lab-ref-full-2');
});

test('a run that reaches the time limit leaves the later runs not started', async () => {
  const signals: AbortSignal[] = [];
  const { job, seen, clock } = lab({
    runLive: async (args, signal) => {
      signals.push(signal);
      seen.live.push(args);
      clock.now += seen.live.length === 2 ? LIMIT_MS : 1;
    },
  });

  const outcomes = await job.run(plan(), 'ref-selection');

  assert.equal(seen.live.length, 2);
  const limit = `stopped at the time limit of ${LAB_TIME_LIMIT_MINUTES} min`;
  assert.deepEqual(outcomes.map(({ finished, stage, detail }) => [finished, stage, detail]), [
    [true, null, ''],
    [false, 'time limit', limit],
    [false, 'not started', limit],
  ]);
  assert.deepEqual(seen.saved.map(([position]) => position), [1, 2, 3]);
  assert.ok(signals.every((signal) => !signal.aborted));
});

test('a download error marks every run of the job', async () => {
  const { job, seen } = lab({ fetchPackage: async () => Promise.reject(new Error('Cannot download x.deb: HTTP 404')) });

  const outcomes = await job.run(plan(), 'ref-selection');

  assert.equal(seen.live.length, 0);
  assert.deepEqual(outcomes.map(({ finished, stage, detail }) => [finished, stage, detail]), [
    [false, 'download', 'Cannot download x.deb: HTTP 404'],
    [false, 'download', 'Cannot download x.deb: HTTP 404'],
    [false, 'download', 'Cannot download x.deb: HTTP 404'],
  ]);
  assert.deepEqual(seen.outputs.map(([key]) => key), ['name1', 'name2', 'name3']);
});
