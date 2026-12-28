import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArcColorReader } from '../../../src/settings/arcimport/ArcColorReader.js';
import { arcGradient, arcTheme } from './fakes.js';

const RED = { red: 1, green: 0, blue: 0, alpha: 1, colorSpace: 'extendedSRGB' };
const GREEN = { ...RED, red: -0.2, green: 1.1 };
const BLUE = { ...RED, red: 0, blue: 1 };

test('reads one color with its intensity and grain', () => {
  const color = ArcColorReader.read(arcTheme({ single: { _0: { style: { color: { _0: { blendedSingleColor: { _0: { color: RED, modifiers: { intensityFactor: 0.8, noiseFactor: 0.25 } } } } } } } } }));
  assert.deepEqual(color, { v: 1, scheme: 'auto', handles: [{ x: 0, y: 0 }], intensity: 80, grain: 25 });
});

test('reads up to three colors of a gradient and brings wide values into range', () => {
  const color = ArcColorReader.read(arcTheme({ single: { _0: arcGradient([RED, GREEN, BLUE, RED], { intensityFactor: 1.4 }) } }));
  assert.deepEqual(color?.handles, [{ x: 0, y: 0 }, { x: 1 / 3, y: 0 }, { x: 2 / 3, y: 0 }]);
  assert.deepEqual([color?.intensity, color?.grain], [100, 0]);
});

test('reads the light half of a theme that follows the system, or else the dark one', () => {
  const both = ArcColorReader.read(arcTheme({ appearanceBased: { light: arcGradient([BLUE]), dark: arcGradient([RED]) } }));
  const dark = ArcColorReader.read(arcTheme({ appearanceBased: { dark: arcGradient([RED]) } }));
  assert.deepEqual([both?.handles, dark?.handles], [[{ x: 2 / 3, y: 0 }], [{ x: 0, y: 0 }]]);
});

test('gives no color for a space without a theme or with one it does not know', () => {
  const unknown = [undefined, null, 'red', {}, arcTheme(null), arcTheme({ single: { _0: { style: { image: {} } } } }), arcTheme({ single: { _0: arcGradient([{ red: 1 }, 'red']) } })];
  assert.deepEqual(unknown.map((info) => ArcColorReader.read(info)), unknown.map(() => null));
});
