import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SpecAudit } from './support/SpecAudit.js';
import type { SpecFolder } from './support/SpecFolder.js';

const header = (status: string, phase: string, approved: string): string =>
  `# Title\n\n| | |\n|---|---|\n| Status | ${status} |\n| Phase | ${phase} |\n| Owner | Tore |\n| Approved | ${approved} |\n`;

const folder = (name: string, specText: string, hasDesign = true, hasTasks = true): SpecFolder => ({
  name,
  specText,
  hasDesign,
  hasTasks,
});

const row = (name: string, phase: string, status: string): string =>
  `| [${name.slice(0, 3)} Title](${name}/spec.md) | ${phase} | ${status} |`;

const index = (...rows: string[]): string =>
  `# Specs\n\n| Spec | Phase | Status |\n|---|---|---|\n${rows.join('\n')}\n\nOther text.\n`;

const check = (indexText: string, folders: SpecFolder[]): string[] => new SpecAudit().check(indexText, folders);

test('a spec missing from the index is reported', () => {
  const problems = check(index(row('001-one', '1', 'Approved')), [
    folder('001-one', header('Approved', '1', '2026-01-01')),
    folder('002-two', header('Approved', '1', '2026-01-01')),
  ]);
  assert.deepEqual(problems, ['002-two: no row in the index']);
});

test('an index row without a spec is reported', () => {
  const problems = check(index(row('001-one', '1', 'Approved'), row('052-gone', '1', 'Draft')), [
    folder('001-one', header('Approved', '1', '2026-01-01')),
  ]);
  assert.deepEqual(problems, ['row for 052-gone: no spec.md']);
});

test('a status that differs from the index is reported', () => {
  const problems = check(index(row('001-one', '1', 'Approved')), [
    folder('001-one', header('Implemented', '1', '2026-01-01')),
  ]);
  assert.deepEqual(problems, ['001-one: header says Implemented, index says Approved']);
});

test('a phase that differs from the index is reported', () => {
  const problems = check(index(row('001-one', '2', 'Approved')), [
    folder('001-one', header('Approved', '3', '2026-01-01')),
  ]);
  assert.deepEqual(problems, ['001-one: header says phase 3, index says phase 2']);
});

test('an unknown status is reported', () => {
  const problems = check(index(row('001-one', '1', 'Done')), [folder('001-one', header('Done', '1', '2026-01-01'))]);
  assert.deepEqual(problems, ['001-one: unknown status Done']);
});

test('two specs with the same number are reported', () => {
  const problems = check(index(row('001-one', '1', 'Draft'), row('001-uno', '1', 'Draft')), [
    folder('001-one', header('Draft', '1', '–'), false, false),
    folder('001-uno', header('Draft', '1', '–'), false, false),
  ]);
  assert.deepEqual(problems, ['number 001 is used by 001-one and 001-uno']);
});

test('an approved spec without date, design or tasks is reported', () => {
  const problems = check(index(row('001-one', '1', 'Approved'), row('002-two', '1', 'Implemented')), [
    folder('001-one', header('Approved', '1', '–'), false, true),
    folder('002-two', header('Implemented', '1', '2026-01-01'), true, false),
  ]);
  assert.deepEqual(problems, [
    '001-one: Approved without approval date, design.md',
    '002-two: Implemented without tasks.md',
  ]);
});

test('a draft spec with design and tasks is accepted', () => {
  const problems = check(index(row('023-panel', '5', 'Draft')), [
    folder('023-panel', header('Draft', '5', '– (reopened)'), true, true),
  ]);
  assert.deepEqual(problems, []);
});

test('a header without a status is reported', () => {
  const problems = check(index(row('001-one', '1', 'Approved')), [
    folder('001-one', '# Title\n\n| | |\n|---|---|\n| Phase | 1 |\n'),
  ]);
  assert.deepEqual(problems, ['001-one: header has no Status row']);
});
