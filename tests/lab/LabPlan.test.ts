import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runName, slug } from '../../scripts/lab/LabPlan.js';
import type { LabJobPlan } from '../../scripts/lab/LabPlan.js';
import { labPlan } from './fakes.js';

const job = (overrides: Partial<LabJobPlan>): LabJobPlan => ({
  id: 'ref-selection', side: 'ref', commit: 'a'.repeat(40), kind: 'selection', only: ['080'], runs: [1], ...overrides,
});

test('run names carry the side, the selection and the run', () => {
  const plan = labPlan({ selection: ['080'] });

  assert.equal(runName(plan, job({}), 2), 'lab-ref-080-2');
  assert.equal(runName(plan, job({ id: 'main-full-1', side: 'main', kind: 'full', only: [] }), 1), 'lab-main-full-1');
  assert.equal(runName(labPlan({ selection: ['080', '097'] }), job({ only: ['080', '097'] }), 3), 'lab-ref-080-097-3');
  assert.equal(runName(labPlan({ selection: ['a, b c'] }), job({ only: ['a, b c'] }), 1), 'lab-ref-selection-1');
  assert.equal(slug(['080', 'library opens a panel']), 'selection');
  assert.equal(slug(Array.from({ length: 11 }, (_, index) => String(100 + index))), 'selection');
  assert.equal(slug(['080', '097']), '080-097');
});
