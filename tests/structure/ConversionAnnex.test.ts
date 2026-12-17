import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConversionAnnex } from './support/ConversionAnnex.js';

const annex = (...rows: string[]): string =>
  `# Title\n\n| Criterion | Group, size | Closest | Notes | State |\n|---|---|---|---|---|\n| [999/AC-1](../999-before/spec.md) | A S | before | | Planned |\n\n## Annex: wave 1\n\nIntro.\n\n| Criterion | Group, size | Closest existing (unverified) | Notes | State |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n## After\n\n| [998/AC-2](../998-after/spec.md) | A S | after | | Planned |\n`;

test('the annex reader takes the fields of a row', () => {
  const text = annex('| [001/AC-12](../001-favorites-grid/spec.md) | A M | tests/styles/Favorites.test.ts | split: a; b | Converted |');
  assert.deepEqual(ConversionAnnex.parse(text), [
    { spec: '001', ac: 'AC-12', closest: 'tests/styles/Favorites.test.ts', notes: 'split: a; b', state: 'Converted' },
  ]);
});

test('the annex reader keeps an empty notes cell empty', () => {
  const rows = ConversionAnnex.parse(annex('| [002/AC-7](../002-peek/spec.md) | A M | live a-scenario |  | Planned |'));
  assert.equal(rows[0]?.notes, '');
});

test('the annex reader keeps the order of the rows and reads a state with a comma', () => {
  const rows = ConversionAnnex.parse(
    annex(
      '| [000/AC-19](../000-foundations/spec.md) | B S | x | manual part: the restart | Converted, part manual |',
      '| [000/AC-21](../000-foundations/spec.md) | B S | y | z | Kept manual |',
    ),
  );
  assert.deepEqual(
    rows.map((row) => `${row.spec}/${row.ac} ${row.state}`),
    ['000/AC-19 Converted, part manual', '000/AC-21 Kept manual'],
  );
});

test('the annex reader ignores rows outside the annex section', () => {
  const rows = ConversionAnnex.parse(annex('| [001/AC-1](../001-a/spec.md) | A S | c | | Planned |'));
  assert.deepEqual(
    rows.map((row) => row.spec),
    ['001'],
  );
});

test('the annex reader returns nothing when the text has no annex', () => {
  assert.deepEqual(ConversionAnnex.parse('# Title\n\n| [001/AC-1](../001-a/spec.md) | A S | c | | Planned |\n'), []);
});
