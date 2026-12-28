import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import { SpaceColors } from '../../../src/shared/look/SpaceColor.js';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { ColorField } from '../../../src/modules/spacetheme/ColorField.js';
import { SpacePalette } from '../../../src/modules/spacetheme/SpacePalette.js';
import { SpacePresets } from '../../../src/modules/spacetheme/SpacePresets.js';
import type { Preset } from '../../../src/modules/spacetheme/SpacePresets.js';

const START: SpaceColor = { v: 1, scheme: 'dark', handles: [{ x: 0.5, y: 0.5 }], intensity: 60, grain: 20 };
const [arc = [], blue = [], themes = []] = SpacePresets.pages;
const named = (presets: readonly Preset[], label: string): Preset => presets.find((preset) => preset.label === label) as Preset;

test('a preset moves the handle and sets the colors', () => {
  const pink = SpacePresets.apply(START, named(arc, 'Pink'));
  assert.deepEqual(pink, { ...START, handles: [ColorField.handleOf('#ff0080')] });
  assert.notEqual(SpacePalette.from(pink, false).space, SpacePalette.from(START, false).space);
  const light = SpacePresets.apply(pink, named(themes, 'Arc Light'));
  assert.equal(light.handles.length, 3);
  assert.equal(light.preset, 'arclight');
  assert.deepEqual(SpacePalette.from(light, false).gradient, Palettes.byName('arclight').gradient);
  assert.equal(SpacePresets.apply(light, named(arc, 'Pink')).preset, undefined);
});

test('the pages are the nine colors of Arc, the six blue palettes and the five Arc themes', () => {
  assert.deepEqual(arc.map(({ label }) => label), ['White', 'Pink', 'Purple', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo']);
  assert.deepEqual([...blue, ...themes].map(({ palette }) => palette).sort(), Palettes.all.map(({ name }) => name).sort());
  assert.deepEqual(themes.map(({ handles }) => handles.length), [3, 3, 3, 3, 1]);
});

test('every preset is a color that can be stored', () => {
  for (const preset of SpacePresets.pages.flat()) {
    const applied = SpacePresets.apply(START, preset);
    assert.deepEqual(SpaceColors.parse(JSON.parse(JSON.stringify(applied))), applied, preset.label);
  }
});
