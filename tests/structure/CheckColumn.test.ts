import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckColumn } from './support/CheckColumn.js';

const spec = (...rows: string[]): string =>
  `# Spec\n\n| ID | Requirement | Check |\n|---|---|---|\n${rows.join('\n')}\n`;

test('the check column of a criterion is the last cell of its row', () => {
  const text = spec('| AC-1 | THE a SHALL b. | auto: `one` |', '| AC-12 | THE c SHALL d. | manual |');
  assert.equal(CheckColumn.of(text, 'AC-12'), 'manual');
  assert.equal(CheckColumn.of(text, 'AC-1'), 'auto: `one`');
});

test('the check column of a missing criterion is undefined', () => {
  assert.equal(CheckColumn.of(spec('| AC-2 | x | manual |'), 'AC-1'), undefined);
});

test('the check names are read by keyword and separated by commas', () => {
  const names = CheckColumn.names('auto: `a b`, `c`; live: `d e`; manual: look at the tile');
  assert.deepEqual(names, { auto: ['a b', 'c'], live: ['d e'], manual: ['look at the tile'] });
});

test('a bare manual check has an empty manual text', () => {
  assert.deepEqual(CheckColumn.names('manual'), { auto: [], live: [], manual: [''] });
});

test('a file named after in is not a check name', () => {
  assert.deepEqual(CheckColumn.names('auto: `a name` in `tests/x.test.ts`'), { auto: ['a name'], live: [], manual: [] });
});

test('code in the manual text is not a check name', () => {
  const names = CheckColumn.names('auto: `a`; manual: restore `window.html` first');
  assert.deepEqual(names, { auto: ['a'], live: [], manual: ['restore `window.html` first'] });
});
