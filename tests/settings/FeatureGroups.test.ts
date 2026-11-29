import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUP_IDS, GROUP_STYLES, groupOf } from '../../src/settings/FeatureGroups.js';

test('gives a known module its group and any other module the neutral one', () => {
  assert.equal(groupOf('sidebar-look'), 'sidebar');
  assert.equal(groupOf('copy-url'), 'address-bar');
  assert.equal(groupOf('peek'), 'tabs');
  assert.equal(groupOf('today-archive'), 'pages');
  assert.equal(groupOf('settings-page'), 'system');
  assert.equal(groupOf('a-module-nobody-listed'), 'neutral');
  assert.deepEqual([...GROUP_IDS], ['sidebar', 'address-bar', 'tabs', 'pages', 'system', 'neutral']);
  assert.equal(new Set(GROUP_IDS.map((id) => GROUP_STYLES[id].glyph)).size, GROUP_IDS.length, 'each group has its own glyph');
});
