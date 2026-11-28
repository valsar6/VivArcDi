import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAVE_ICONS } from '../../../src/modules/toolbarwaves/WaveIcons.js';
import { WaveFactory } from '../../../src/modules/toolbarwaves/WaveFactory.js';
import { VIVALDI_DEFAULTS } from './fakes.js';

const IDS = ['still-water', 'ripple', 'swell', 'breaking-wave'] as const;

test('draws the four wave icons with currentColor', () => {
  const icons = IDS.map((id) => WAVE_ICONS[id]);
  assert.equal(new Set(icons).size, 4);
  for (const icon of icons) {
    assert.match(icon, /^<svg[^>]*\sviewBox="0 0 16 16"/);
    assert.match(icon, /<svg[^>]*\sfill="none"/);
    assert.match(icon, /stroke="currentColor"/);
    assert.deepEqual([...icon.matchAll(/\sstroke="([^"]*)"/g)].map(([, value]) => value).filter((value) => value !== 'currentColor'), []);
    assert.deepEqual([...icon.matchAll(/\sfill="([^"]*)"/g)].map(([, value]) => value).filter((value) => value !== 'none' && value !== 'currentColor'), []);
    assert.doesNotMatch(icon, /#[0-9a-f]{3,8}\b|rgb|hsl/i);
    assert.match(icon, /<\/svg>\s*$/);
  }
});

test('gives each wave its own icon', () => {
  for (const wave of new WaveFactory(VIVALDI_DEFAULTS).all()) {
    assert.equal(wave.icon, WAVE_ICONS[wave.id]);
  }
});
