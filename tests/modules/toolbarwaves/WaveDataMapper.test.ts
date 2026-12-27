import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PreviewRow } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import { WaveDataMapper } from '../../../src/modules/toolbarwaves/WaveDataMapper.js';
import { WaveFactory } from '../../../src/modules/toolbarwaves/WaveFactory.js';
import { VIVALDI_DEFAULTS } from './fakes.js';

const row = (items: number): PreviewRow => ({ kind: 'row', width: 'full', items });
const group = (items: number): PreviewRow => ({ kind: 'group', width: 'fit', items });
const spacer: PreviewRow = { kind: 'spacer', width: 'full', items: 1 };

const EXPECTED = [
  { id: 'still-water', name: 'Still water', italianName: "Specchio d'acqua", preview: { before: [row(1)], after: [row(1), group(2)] } },
  { id: 'ripple', name: 'Ripple', italianName: 'Increspatura', preview: { before: [row(1), group(3)], after: [] } },
  { id: 'swell', name: 'Swell', italianName: 'Flutto', preview: { before: [row(1), group(2)], after: [group(3), row(1)] } },
  { id: 'breaking-wave', name: 'Breaking wave', italianName: 'Cavallone', preview: { before: [group(1)], after: [spacer, row(1), spacer, row(1)] } },
];

test('serves the waves with a JSON-safe preview', () => {
  const mapper = new WaveDataMapper();
  const data = new WaveFactory(VIVALDI_DEFAULTS).all().map((wave) => mapper.toData(wave));
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
  assert.deepEqual(
    data.map(({ id, name, italianName, preview }) => ({ id, name, italianName, preview })),
    EXPECTED,
  );
  for (const wave of data) {
    assert.deepEqual(Object.keys(wave).sort(), ['icon', 'id', 'italianName', 'keepsCopy', 'name', 'preview']);
    assert.equal(wave.keepsCopy, wave.id !== 'still-water');
    assert.match(wave.icon, /^<svg/);
  }
});

test('serves the icon of the wave it maps', () => {
  const mapper = new WaveDataMapper();
  for (const wave of new WaveFactory(VIVALDI_DEFAULTS).all()) {
    assert.equal(mapper.toData(wave).icon, wave.icon);
  }
});
