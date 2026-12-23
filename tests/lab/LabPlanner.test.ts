import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LabInputError, LabInputs } from '../../scripts/lab/LabInputs.js';
import type { RawInputs } from '../../scripts/lab/LabInputs.js';
import type { LabJobPlan, LabPlan } from '../../scripts/lab/LabPlan.js';
import { LabPlanner, PULL_REQUEST_REPEAT } from '../../scripts/lab/LabPlanner.js';
import type { LabSources } from '../../scripts/lab/LabPlanner.js';
import type { ScenarioSource } from '../../scripts/lab/TouchedSpecs.js';
import type { PackageEntry } from '../../scripts/watch/AptIndex.js';
import type { Channel } from '../../scripts/watch/IssueText.js';
import { MAIN_COMMIT, REF_COMMIT, VIVALDI } from './fakes.js';

const SNAPSHOT: PackageEntry = { ...VIVALDI, package: 'vivaldi-snapshot', version: '7.9.3950.3-1' };

class FakeSources implements LabSources {
  public changed: string[] = [];
  public vivaldiCalls: Channel[] = [];
  public resolved: string[] = [];
  public scenarioList: ScenarioSource[] = [
    { file: 'address.live.ts', name: 'address buttons keep the field size', spec: '080', text: '' },
    { file: 'library.live.ts', name: 'library opens a panel with the panel bar hidden', spec: '097', text: '' },
  ];

  public resolve(ref: string): string | null {
    this.resolved.push(ref);
    return ref === 'fix/x' ? REF_COMMIT : null;
  }
  public mainCommit(): string {
    return MAIN_COMMIT;
  }
  public changedFiles(): string[] {
    return this.changed;
  }
  public async scenarios(): Promise<ScenarioSource[]> {
    return this.scenarioList;
  }
  public async helpers(): Promise<Map<string, string>> {
    return new Map();
  }
  public pinned: Array<string | null> = [];
  public async vivaldi(channel: Channel, version: string | null): Promise<PackageEntry> {
    this.vivaldiCalls.push(channel);
    this.pinned.push(version);
    if (version !== null) {
      return { ...VIVALDI, version: `${version}-1` };
    }
    return channel === 'snapshot' ? SNAPSHOT : VIVALDI;
  }
}

function dispatch(raw: RawInputs): { sources: FakeSources; planned: Promise<LabPlan> } {
  const sources = new FakeSources();
  const planner = new LabPlanner(sources);
  return { sources, planned: (async (): Promise<LabPlan> => planner.forDispatch(LabInputs.parse(raw)))() };
}

const shape = (jobs: LabJobPlan[]): Array<[string, number[], string[]]> => jobs.map((job) => [job.id, job.runs, job.only]);

test('the dispatch inputs become a lab plan', async () => {
  const { planned } = dispatch({ ref: 'fix/x', channel: 'snapshot', only: '080', repeat: '3', full: 'true', compare: 'true' });
  const plan = await planned;

  assert.equal(plan.trigger, 'dispatch');
  assert.equal(plan.ref, 'fix/x');
  assert.equal(plan.refCommit, REF_COMMIT);
  assert.equal(plan.channel, 'snapshot');
  assert.deepEqual(plan.selection, ['080']);
  assert.equal(plan.repeat, 3);
  assert.equal(plan.full, true);
  assert.equal(plan.compare, true);
  assert.equal(plan.pullRequest, null);
  assert.deepEqual(shape(plan.jobs), [
    ['ref-selection', [1, 2, 3], ['080']],
    ['ref-full-1', [1], []],
    ['main-selection', [1, 2, 3], ['080']],
    ['main-full-1', [1], []],
  ]);
  assert.deepEqual(plan.jobs.map((job) => job.side), ['ref', 'ref', 'main', 'main']);
  assert.deepEqual(plan.jobs.map((job) => job.kind), ['selection', 'full', 'selection', 'full']);
});

test('invalid inputs stop the run before the lab starts', async () => {
  for (const [raw, input] of [
    [{ ref: 'fix/x', channel: 'beta' }, 'channel'],
    [{ ref: 'fix/x', repeat: '0' }, 'repeat'],
    [{ ref: 'fix/x', repeat: '11' }, 'repeat'],
    [{ ref: 'fix/x', repeat: 'two' }, 'repeat'],
    [{ ref: 'no/such-branch' }, 'ref'],
  ] as Array<[RawInputs, string]>) {
    const { sources, planned } = dispatch(raw);

    await assert.rejects(planned, (error) => error instanceof LabInputError && error.message.includes(`Input "${input}"`));
    assert.deepEqual(sources.vivaldiCalls, []);
  }
});

test('a selection that matches no scenario is refused', async () => {
  const { sources, planned } = dispatch({ ref: 'fix/x', only: '080;no such scenario' });

  await assert.rejects(planned, (error) => {
    assert.ok(error instanceof LabInputError);
    assert.equal(error.message, 'Input "only": no scenario of fix/x is named or numbered "no such scenario".');
    return true;
  });
  assert.deepEqual(sources.vivaldiCalls, []);
});

test('an empty selection runs the full catalog', async () => {
  const { planned } = dispatch({ ref: 'fix/x', repeat: '2', full: 'false' });
  const plan = await planned;

  assert.deepEqual(shape(plan.jobs), [['ref-full-1', [1], []], ['ref-full-2', [2], []]]);
  assert.equal(plan.mainCommit, null);
});

test('main is compared on the same Vivaldi build', async () => {
  const { sources, planned } = dispatch({ ref: 'fix/x', only: '097', compare: 'true' });
  const plan = await planned;

  assert.equal(plan.mainCommit, MAIN_COMMIT);
  assert.deepEqual(plan.jobs.filter((job) => job.side === 'main').map((job) => job.commit), [MAIN_COMMIT]);
  assert.deepEqual(plan.jobs.filter((job) => job.side === 'ref').map((job) => job.commit), [REF_COMMIT]);
  assert.deepEqual(plan.vivaldi, VIVALDI);
  assert.equal(plan.vivaldiVersion, '7.8.3925.56');
  assert.deepEqual(sources.vivaldiCalls, ['stable']);
});

test('a pull request without live scenarios runs the full catalog only', async () => {
  for (const changed of [['src/modules/a.ts'], ['specs/104-no-scenarios/spec.md', 'src/b.ts']]) {
    const sources = new FakeSources();
    sources.changed = changed;

    const plan = await new LabPlanner(sources).forPullRequest({ number: 12, head: REF_COMMIT, headRef: 'features/x' });

    assert.deepEqual(plan.selection, []);
    assert.deepEqual(shape(plan.jobs), [['ref-full-1', [1], []], ['main-full-1', [1], []]]);
    assert.equal(plan.repeat, PULL_REQUEST_REPEAT);
  }
});

test('a pull request repeats its selection five times', async () => {
  const sources = new FakeSources();
  sources.changed = ['specs/080-address/design.md', 'tests/live/scenarios/library.live.ts', 'specs/104-x/spec.md'];

  const plan = await new LabPlanner(sources).forPullRequest({ number: 12, head: REF_COMMIT, headRef: 'features/x' });

  assert.equal(PULL_REQUEST_REPEAT, 5);
  assert.equal(plan.trigger, 'pull request');
  assert.equal(plan.ref, 'features/x');
  assert.equal(plan.refCommit, REF_COMMIT);
  assert.equal(plan.pullRequest, 12);
  assert.equal(plan.channel, 'stable');
  assert.deepEqual(plan.selection, ['080', '097']);
  assert.deepEqual(shape(plan.jobs), [
    ['ref-selection', [1, 2, 3, 4, 5], ['080', '097']],
    ['ref-full-1', [1], []],
    ['main-selection', [1, 2, 3, 4, 5], ['080', '097']],
    ['main-full-1', [1], []],
  ]);
  assert.deepEqual(sources.resolved, []);
});

test('uses the pinned Vivaldi version for a lab run', async () => {
  const { sources, planned } = dispatch({ ref: 'fix/x', only: '080', version: '7.8.3925.1' });
  const plan = await planned;

  assert.deepEqual(sources.pinned, ['7.8.3925.1']);
  assert.equal(plan.vivaldiVersion, '7.8.3925.1');
});

test('uses the newest Vivaldi version when none is pinned', async () => {
  const { sources, planned } = dispatch({ ref: 'fix/x', only: '080' });
  const plan = await planned;

  assert.deepEqual(sources.pinned, [null]);
  assert.equal(plan.vivaldiVersion, '7.8.3925.56');
});
