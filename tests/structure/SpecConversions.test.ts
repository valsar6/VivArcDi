import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ScenarioCatalog } from '../../scripts/live/scenarios/ScenarioCatalog.js';
import { ConversionAnnex } from './support/ConversionAnnex.js';
import type { AnnexRow } from './support/ConversionAnnex.js';
import { ConversionAudit, WAVE_2 } from './support/ConversionAudit.js';
import { TestNames } from './support/TestNames.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPECS = join(ROOT, 'specs');
const ANNEX_SPEC = join(SPECS, '110-automate-manual', 'spec.md');
const WAVE_2_SPEC = join(SPECS, '112-restart-same-profile', 'spec.md');
const WAVE_2_HEADING = '## Annex: wave 2';

function readSpecs(): Map<string, string> {
  const specs = new Map<string, string>();
  for (const folder of readdirSync(SPECS).filter((name) => /^\d{3}-/.test(name))) {
    specs.set(folder.slice(0, 3), readFileSync(join(SPECS, folder, 'spec.md'), 'utf8'));
  }
  return specs;
}

function audit(): ConversionAudit {
  return new ConversionAudit(ConversionAnnex.parse(readFileSync(ANNEX_SPEC, 'utf8')), readSpecs());
}

function audit2(): ConversionAudit {
  return new ConversionAudit(ConversionAnnex.parse(readFileSync(WAVE_2_SPEC, 'utf8'), WAVE_2_HEADING), readSpecs(), WAVE_2);
}

test('every converted criterion names a test or scenario that exists', async () => {
  const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));
  const known = { auto: TestNames.read(join(ROOT, 'tests')), live: new Set(scenarios.map(({ name }) => name)) };
  assert.deepEqual(audit().missingNames(known), []);
});

test('a converted criterion keeps manual only for the part the annex names', () => {
  assert.deepEqual(audit().manualProblems(), []);
});

test('the annex lists the criteria of wave 1', () => {
  assert.deepEqual(audit().annexProblems(), []);
});

const SPEC = '# Spec\n\n| ID | Requirement | Check |\n|---|---|---|\n';
const row = (state: string, notes = ''): AnnexRow => ({ spec: '001', ac: 'AC-1', closest: 'x', notes, state });
const specs = (check: string): Map<string, string> => new Map([['001', `${SPEC}| AC-1 | THE a SHALL b. | ${check} |\n`]]);
const known = { auto: new Set(['a real test']), live: new Set(['a real scenario']) };
const missing = (state: string, check: string): string[] =>
  new ConversionAudit([row(state)], specs(check)).missingNames(known);
const manual = (state: string, check: string, notes = ''): string[] =>
  new ConversionAudit([row(state, notes)], specs(check)).manualProblems();

test('a converted row naming existing checks passes', () => {
  assert.deepEqual(missing('Converted', 'auto: `a real test`; live: `a real scenario`'), []);
});

test('a converted row naming a made-up test or scenario is reported', () => {
  assert.deepEqual(missing('Converted', 'auto: `made up`; live: `also made up`'), [
    '001/AC-1: auto: made up',
    '001/AC-1: live: also made up',
  ]);
});

test('a converted row whose check names nothing is reported', () => {
  assert.deepEqual(missing('Converted', 'manual'), ['001/AC-1: names no auto or live check']);
});

test('a row that is not converted is not looked at for names', () => {
  assert.deepEqual(missing('Planned', 'manual'), []);
  assert.deepEqual(missing('Kept manual', 'manual'), []);
});

test('a converted row with a missing criterion in its spec is reported', () => {
  const audit = new ConversionAudit([row('Converted')], new Map([['001', SPEC]]));
  assert.deepEqual(audit.missingNames(known), ['001/AC-1: the spec has no such criterion']);
});

test('a converted row whose check says manual is reported', () => {
  assert.deepEqual(manual('Converted', 'auto: `a real test`; manual: the look'), [
    '001/AC-1: converted but the check still says manual',
  ]);
});

test('a converted row with no manual part passes', () => {
  assert.deepEqual(manual('Converted', 'auto: `a real test`'), []);
});

test('a part-manual row passes when the annex names the part', () => {
  const problems = manual('Converted, part manual', 'auto: `a`; manual: the restart', 'manual part: The restart.');
  assert.deepEqual(problems, []);
});

test('a part-manual row without a manual part in its check is reported', () => {
  assert.deepEqual(manual('Converted, part manual', 'auto: `a`', 'manual part: the restart'), [
    '001/AC-1: part manual but the check has no manual: text',
  ]);
});

test('a part-manual row whose annex notes do not name the part is reported', () => {
  assert.deepEqual(manual('Converted, part manual', 'auto: `a`; manual: the restart', 'split: x'), [
    '001/AC-1: the annex notes do not say manual part: the restart',
  ]);
});

test('a kept manual or planned row is not checked for manual', () => {
  assert.deepEqual(manual('Kept manual', 'manual'), []);
  assert.deepEqual(manual('Planned', 'manual'), []);
});

const COUNTS: Record<string, number> = { '000': 5, '001': 8, '002': 10, '009': 10, '012': 11, '015': 5, '028': 8, '032': 7 };
const idsOf = (spec: string): string[] => {
  const splits = ConversionAudit.SPLIT.filter((id) => id.startsWith(`${spec}/`)).map((id) => id.slice(4));
  const fillers = Array.from({ length: COUNTS[spec] ?? 0 }, (_, index) => `AC-${index + 1}`).filter((id) => !splits.includes(id));
  return [...splits, ...fillers].slice(0, COUNTS[spec]);
};
const wave = (): AnnexRow[] =>
  Object.keys(COUNTS).flatMap((spec) => idsOf(spec).map((ac) => ({ ...row('Planned'), spec, ac })));
const everySpec = (): Map<string, string> =>
  new Map(
    Object.keys(COUNTS).map((spec) => [
      spec,
      `${SPEC}${Array.from({ length: 40 }, (_, i) => `| AC-${i + 1} | x | manual |`).join('\n')}\n`,
    ]),
  );
const withSplits = (rowsOfWave: AnnexRow[]): AnnexRow[] =>
  rowsOfWave.map((each) => (ConversionAudit.SPLIT.includes(`${each.spec}/${each.ac}`) ? { ...each, notes: 'split: a' } : each));
const problemsOf = (rowsOfWave: AnnexRow[]): string[] => new ConversionAudit(rowsOfWave, everySpec()).annexProblems();

test('a complete synthetic annex has no problem', () => {
  assert.deepEqual(problemsOf(withSplits(wave())), []);
});

test('an annex with a row less is reported', () => {
  const problems = problemsOf(withSplits(wave()).slice(1));
  assert.ok(problems.includes('the annex has 63 rows, not 64'), problems.join('\n'));
  assert.ok(problems.includes('spec 000 has 4 rows, not 5'), problems.join('\n'));
});

test('a repeated row is reported', () => {
  const all = withSplits(wave());
  const first = all[0] as AnnexRow;
  const problems = problemsOf([...all.slice(0, -1), first]);
  assert.ok(problems.includes(`${first.spec}/${first.ac} repeats`), problems.join('\n'));
});

test('a row whose criterion is not in its spec is reported', () => {
  const all = withSplits(wave());
  const problems = problemsOf(all.map((each, index) => (index === 0 ? { ...each, ac: 'AC-99' } : each)));
  assert.ok(problems.includes('000/AC-99: the spec has no such criterion'), problems.join('\n'));
});

test('a row with an empty closest column or an unknown state is reported', () => {
  const all = withSplits(wave());
  const problems = problemsOf(all.map((each, index) => (index === 0 ? { ...each, closest: '', state: 'Done' } : each)));
  assert.ok(problems.includes('000/AC-1: the closest column is empty'), problems.join('\n'));
  assert.ok(problems.includes('000/AC-1: unknown state Done'), problems.join('\n'));
});

test('a split criterion without split in its notes is reported', () => {
  const problems = problemsOf(wave());
  assert.ok(problems.includes('001/AC-18: the notes have no split:'), problems.join('\n'));
});

describe('wave 2', () => {
  test('the annex lists the criteria of wave 2', () => {
    assert.deepEqual(audit2().annexProblems(), []);
  });

  test('every converted criterion of wave 2 names a test or scenario that exists', async () => {
    const scenarios = await ScenarioCatalog.load(join(ROOT, 'tests', 'live', 'scenarios'));
    const known = { auto: TestNames.read(join(ROOT, 'tests')), live: new Set(scenarios.map(({ name }) => name)) };
    assert.deepEqual(audit2().missingNames(known), []);
    assert.deepEqual(audit2().manualProblems(), []);
  });

  test('a deferred row of wave 2 stays manual until its capability exists', () => {
    assert.deepEqual(audit2().deferredProblems(), []);
  });
});

const deferred = (check: string): string[] => new ConversionAudit([row('Deferred')], specs(check), WAVE_2).deferredProblems();

test('a deferred row whose check still says manual passes', () => {
  assert.deepEqual(deferred('manual'), []);
});

test('a deferred row with a made-up auto name is reported', () => {
  assert.deepEqual(deferred('auto: `made up`'), ['001/AC-1: deferred but the check no longer says manual']);
});

test('a deferred row with a missing criterion in its spec is reported', () => {
  const audit = new ConversionAudit([row('Deferred')], new Map([['001', SPEC]]), WAVE_2);
  assert.deepEqual(audit.deferredProblems(), ['001/AC-1: the spec has no such criterion']);
});

test('a wave 2 annex with the wrong row count is reported', () => {
  const problems = new ConversionAudit([row('Planned')], specs('manual'), WAVE_2).annexProblems();
  assert.ok(problems.includes('the annex has 1 rows, not 17'), problems.join('\n'));
});

test('a wave 2 row in the state Deferred is known and one in the state Done is not', () => {
  const problems = (state: string): string[] => new ConversionAudit([row(state)], specs('manual'), WAVE_2).annexProblems();
  assert.ok(!problems('Deferred').includes('001/AC-1: unknown state Deferred'));
  assert.ok(problems('Done').includes('001/AC-1: unknown state Done'));
});

test('a converted row of wave 2 naming a missing test is reported', () => {
  const audit = new ConversionAudit([row('Converted')], specs('live: `made up`'), WAVE_2);
  assert.deepEqual(audit.missingNames(known), ['001/AC-1: live: made up']);
});
