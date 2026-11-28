import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BreakingWave } from '../../../src/modules/toolbarwaves/BreakingWave.js';
import { RippleWave } from '../../../src/modules/toolbarwaves/RippleWave.js';
import { StillWaterWave } from '../../../src/modules/toolbarwaves/StillWaterWave.js';
import { SwellWave } from '../../../src/modules/toolbarwaves/SwellWave.js';
import type { WaveStrategy } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import { BREAKING, CUSTOM, RIPPLE, SWELL, VIVALDI_DEFAULTS } from './fakes.js';

const NO_BACKUP = { backup: null, defaults: VIVALDI_DEFAULTS };
const WITH_BACKUP = { backup: CUSTOM, defaults: VIVALDI_DEFAULTS };

test('each wave gives the lists of its table', () => {
  assert.deepEqual(new StillWaterWave().lists(WITH_BACKUP), CUSTOM);
  assert.deepEqual(new StillWaterWave().lists(NO_BACKUP), VIVALDI_DEFAULTS);
  assert.deepEqual(new RippleWave().lists(NO_BACKUP), RIPPLE);
  assert.deepEqual(new RippleWave().lists(WITH_BACKUP), RIPPLE);
  assert.deepEqual(new SwellWave().lists(NO_BACKUP), SWELL);
  assert.deepEqual(new SwellWave().lists(WITH_BACKUP), SWELL);
  assert.deepEqual(new BreakingWave().lists(NO_BACKUP), BREAKING);
  assert.deepEqual(new BreakingWave().lists(WITH_BACKUP), BREAKING);
});

test('gives each wave its id', () => {
  assert.deepEqual(
    [new StillWaterWave(), new RippleWave(), new SwellWave(), new BreakingWave()].map((wave) => wave.id),
    ['still-water', 'ripple', 'swell', 'breaking-wave'],
  );
});

test('a preset replaces the user lists and still water does not', () => {
  assert.equal(new StillWaterWave().replacesUserLists, false);
  assert.equal(new RippleWave().replacesUserLists, true);
  assert.equal(new SwellWave().replacesUserLists, true);
  assert.equal(new BreakingWave().replacesUserLists, true);
});

test('a preset matches its own lists in order and nothing else', () => {
  const presets: Array<[WaveStrategy, typeof RIPPLE]> = [
    [new RippleWave(), RIPPLE],
    [new SwellWave(), SWELL],
    [new BreakingWave(), BREAKING],
  ];
  for (const [wave, lists] of presets) {
    assert.equal(wave.matches(lists), true, wave.id);
    assert.equal(wave.matches({ before: [...lists.before, 'Divider'], after: lists.after }), false, wave.id);
    assert.equal(wave.matches({ before: lists.after, after: lists.before }), false, wave.id);
    assert.equal(wave.matches(CUSTOM), false, wave.id);
  }
  assert.equal(new RippleWave().matches(SWELL), false);
});

test('still water never matches a pair of lists', () => {
  const wave = new StillWaterWave();
  assert.equal(wave.matches(VIVALDI_DEFAULTS), false);
  assert.equal(wave.matches(CUSTOM), false);
});
