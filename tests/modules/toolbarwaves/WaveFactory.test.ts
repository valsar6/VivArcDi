import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BreakingWave } from '../../../src/modules/toolbarwaves/BreakingWave.js';
import { RippleWave } from '../../../src/modules/toolbarwaves/RippleWave.js';
import { StillWaterWave } from '../../../src/modules/toolbarwaves/StillWaterWave.js';
import { SwellWave } from '../../../src/modules/toolbarwaves/SwellWave.js';
import { WaveFactory } from '../../../src/modules/toolbarwaves/WaveFactory.js';
import { BREAKING, CUSTOM, RIPPLE, SWELL, VIVALDI_DEFAULTS } from './fakes.js';

test('builds the four waves in order', () => {
  const waves = new WaveFactory(VIVALDI_DEFAULTS).all();
  assert.deepEqual(
    waves.map((wave) => wave.id),
    ['still-water', 'ripple', 'swell', 'breaking-wave'],
  );
  assert.ok(waves[0] instanceof StillWaterWave);
  assert.ok(waves[1] instanceof RippleWave);
  assert.ok(waves[2] instanceof SwellWave);
  assert.ok(waves[3] instanceof BreakingWave);
});

test('finds a wave by id', () => {
  const factory = new WaveFactory(VIVALDI_DEFAULTS);
  for (const wave of factory.all()) {
    assert.equal(factory.byId(wave.id), wave);
  }
});

test('finds the preset that matches a pair of lists', () => {
  const factory = new WaveFactory(VIVALDI_DEFAULTS);
  assert.equal(factory.matching(RIPPLE)?.id, 'ripple');
  assert.equal(factory.matching(SWELL)?.id, 'swell');
  assert.equal(factory.matching(BREAKING)?.id, 'breaking-wave');
  assert.equal(factory.matching(CUSTOM), null);
  assert.equal(factory.matching(VIVALDI_DEFAULTS), null);
});

test('hands the defaults it was given to the waves', () => {
  assert.deepEqual(new WaveFactory(VIVALDI_DEFAULTS).context.defaults, VIVALDI_DEFAULTS);
});
