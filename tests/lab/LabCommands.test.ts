import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LabCommands } from '../../scripts/lab/LabCommands.js';
import type { LabIo } from '../../scripts/lab/LabCommands.js';
import { runName } from '../../scripts/lab/LabPlan.js';
import type { LabJobPlan, LabPlan, RunOutcome } from '../../scripts/lab/LabPlan.js';
import type { LabSources } from '../../scripts/lab/LabPlanner.js';
import type { ScenarioSource } from '../../scripts/lab/TouchedSpecs.js';
import type { PackageEntry } from '../../scripts/watch/AptIndex.js';
import type { Channel } from '../../scripts/watch/IssueText.js';
import { labPlan, MAIN_COMMIT, REF_COMMIT, VIVALDI } from './fakes.js';

const folder = mkdtempSync(join(tmpdir(), 'vivarcdi-lab-commands-'));
after(() => rmSync(folder, { recursive: true, force: true }));

class FakeSources implements LabSources {
  public resolve(ref: string): string | null {
    return ref === 'fix/x' ? REF_COMMIT : null;
  }
  public mainCommit(): string {
    return MAIN_COMMIT;
  }
  public changedFiles(): string[] {
    return ['specs/080-x/spec.md'];
  }
  public async scenarios(): Promise<ScenarioSource[]> {
    return [{ file: 'a.live.ts', name: 'address buttons keep the field size', spec: '080', text: '' }];
  }
  public async helpers(): Promise<Map<string, string>> {
    return new Map();
  }
  public pinned: Array<string | null> = [];
  public async vivaldi(_channel: Channel, version: string | null): Promise<PackageEntry> {
    this.pinned.push(version);
    return VIVALDI;
  }
}

class FakeIo implements LabIo {
  public outputs: Array<[string, string]> = [];
  public summaries: string[] = [];
  public errors: string[] = [];
  public async output(key: string, value: string): Promise<void> {
    this.outputs.push([key, value]);
  }
  public async summary(markdown: string): Promise<void> {
    this.summaries.push(markdown);
  }
  public error(line: string): void {
    this.errors.push(line);
  }
}

function setUp(): { io: FakeIo; commands: LabCommands } {
  const io = new FakeIo();
  return { io, commands: new LabCommands(new FakeSources(), io) };
}

const DISPATCH = { LAB_EVENT: 'workflow_dispatch', LAB_REF: 'fix/x', LAB_ONLY: '080', LAB_REPEAT: '2', LAB_COMPARE: 'true' };

test('plan writes the plan, the matrix and the dependencies', async () => {
  const { io, commands } = setUp();

  assert.equal(await commands.plan(DISPATCH), 0);

  const outputs = new Map(io.outputs);
  assert.deepEqual([...outputs.keys()], ['plan', 'matrix_ref', 'matrix_main', 'depends', 'compare']);
  const plan = JSON.parse(outputs.get('plan') ?? '') as LabPlan;
  assert.deepEqual(plan.selection, ['080']);
  assert.equal(plan.refCommit, REF_COMMIT);
  assert.deepEqual(JSON.parse(outputs.get('matrix_ref') ?? ''), { include: [{ id: 'ref-selection', side: 'ref', commit: REF_COMMIT }] });
  assert.deepEqual(JSON.parse(outputs.get('matrix_main') ?? ''), { include: [{ id: 'main-selection', side: 'main', commit: MAIN_COMMIT }] });
  assert.equal(outputs.get('depends'), VIVALDI.depends);
  assert.equal(outputs.get('compare'), 'true');
  assert.match(io.summaries[0] ?? '', /ref-selection/);

  const alone = setUp();
  assert.equal(await alone.commands.plan({ ...DISPATCH, LAB_COMPARE: 'false' }), 0);
  assert.deepEqual(new Map(alone.io.outputs).get('matrix_main'), '{"include":[]}');
  assert.equal(new Map(alone.io.outputs).get('compare'), 'false');

  const pull = setUp();
  const event = { LAB_EVENT: 'pull_request', LAB_PR: '12', LAB_HEAD: REF_COMMIT, LAB_HEAD_REF: 'features/x', LAB_REF: 'ignored' };
  assert.equal(await pull.commands.plan(event), 0);
  const pulled = JSON.parse(new Map(pull.io.outputs).get('plan') ?? '') as LabPlan;
  assert.deepEqual([pulled.trigger, pulled.ref, pulled.pullRequest, pulled.selection], ['pull request', 'features/x', 12, ['080']]);
});

test('an input error is printed as a workflow error and exits 1', async () => {
  const { io, commands } = setUp();

  assert.equal(await commands.plan({ ...DISPATCH, LAB_REPEAT: '12', LAB_CHANNEL: 'beta' }), 1);

  assert.deepEqual(io.errors, [
    '::error title=live-lab::Input "channel" must be stable or snapshot, got "beta".',
    '::error title=live-lab::Input "repeat" must be a whole number from 1 to 10, got "12".',
  ]);
  assert.deepEqual(io.outputs, []);
  const unknown = setUp();
  assert.equal(await unknown.commands.plan({ ...DISPATCH, LAB_ONLY: 'nessuno' }), 1);
  assert.deepEqual(unknown.io.errors, ['::error title=live-lab::Input "only": no scenario of fix/x is named or numbered "nessuno".']);
});

function plan(): LabPlan {
  const jobs: LabJobPlan[] = [
    { id: 'ref-full-1', side: 'ref', commit: REF_COMMIT, kind: 'full', only: [], runs: [1] },
    { id: 'main-full-1', side: 'main', commit: MAIN_COMMIT, kind: 'full', only: [], runs: [1] },
  ];
  return labPlan({ trigger: 'pull request', pullRequest: 12, compare: true, full: true, mainCommit: MAIN_COMMIT, jobs });
}

function save(runs: string, outcome: RunOutcome): void {
  mkdirSync(join(runs, outcome.name), { recursive: true });
  writeFileSync(join(runs, outcome.name, 'outcome.json'), JSON.stringify(outcome));
}

function outcomeOf(current: LabPlan, index: number, outcome: 'pass' | 'fail'): RunOutcome {
  const job = current.jobs[index] as LabJobPlan;
  return {
    name: runName(current, job, 1), side: job.side, kind: job.kind, run: 1, commit: job.commit,
    finished: true, stage: null, detail: '', results: [{ name: 'vivaldi starts', outcome, detail: '' }],
  };
}

test('gate writes whether main is needed', async () => {
  const current = plan();
  const green = join(folder, 'gate-green');
  save(green, outcomeOf(current, 0, 'pass'));
  const red = join(folder, 'gate-red');
  save(red, outcomeOf(current, 0, 'fail'));

  for (const [runs, needed] of [[green, 'false'], [red, 'true'], [join(folder, 'no-such-folder'), 'true']] as const) {
    const { io, commands } = setUp();
    assert.equal(await commands.gate(current, runs), 0);
    assert.deepEqual(io.outputs, [['main-needed', needed]]);
  }
});

test('summary reads every outcome file of the runs folder', async () => {
  const current = plan();
  const runs = join(folder, 'summary');
  save(runs, outcomeOf(current, 0, 'fail'));
  save(runs, outcomeOf(current, 1, 'pass'));
  mkdirSync(join(runs, 'lab-summary'), { recursive: true });
  const out = join(folder, 'summary-out', 'lab-summary.md');
  const { io, commands } = setUp();

  assert.equal(await commands.summary(current, { runs, out, mainNeeded: true, runUrl: 'https://run' }), 0);

  const text = readFileSync(out, 'utf8');
  assert.ok(text.includes('| vivaldi starts | 0/1 | 1/1 | broken |'));
  assert.deepEqual(io.summaries, [text]);
});

test('summary reads outcomes inside downloaded artifact folders', async () => {
  const current = plan();
  const runs = join(folder, 'nested-summary');
  const ref = join(runs, 'lab-ref-full-1');
  const main = join(runs, 'lab-main-full-1');
  mkdirSync(ref, { recursive: true });
  mkdirSync(main, { recursive: true });
  writeFileSync(join(ref, 'outcome.json'), JSON.stringify(outcomeOf(current, 0, 'fail')));
  writeFileSync(join(main, 'outcome.json'), JSON.stringify(outcomeOf(current, 1, 'pass')));
  const out = join(folder, 'nested-summary-out', 'lab-summary.md');
  const { io, commands } = setUp();

  assert.equal(await commands.summary(current, { runs, out, mainNeeded: true, runUrl: 'https://run' }), 0);

  const text = readFileSync(out, 'utf8');
  assert.ok(text.includes('| vivaldi starts | 0/1 | 1/1 | broken |'));
  assert.deepEqual(io.summaries, [text]);
});

test('passes the pinned version of a dispatch to the Vivaldi source', async () => {
  const sources = new FakeSources();

  await new LabCommands(sources, new FakeIo()).plan({ ...DISPATCH, LAB_VERSION: '7.8.3925.56' });

  assert.deepEqual(sources.pinned, ['7.8.3925.56']);
});
