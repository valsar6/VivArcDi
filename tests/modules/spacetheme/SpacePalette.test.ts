import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import type { Palette } from '../../../src/shared/look/Palettes.js';
import type { Handle, SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { ColorField } from '../../../src/modules/spacetheme/ColorField.js';
import { ColorMath } from '../../../src/modules/spacetheme/ColorMath.js';
import { DARK_LIGHTNESS, LIGHT_LIGHTNESS, MIN_CONTRAST, SpacePalette } from '../../../src/modules/spacetheme/SpacePalette.js';

const color = (handles: Handle[], change: Partial<SpaceColor> = {}): SpaceColor => ({ v: 1, scheme: 'light', handles, intensity: 100, grain: 0, ...change });
const stopsOf = ({ gradient }: Palette): readonly string[] => gradient?.stops ?? [];
const worst = (palette: Palette): number => SpacePalette.worstContrast(palette.ink, [...SpacePalette.samples(stopsOf(palette)), palette.space, palette.pill]);
const YELLOW = { x: 1 / 6, y: 0 };
const BLUE = { x: 2 / 3, y: 0 };
const RED = { x: 0, y: 0 };

test('picks a readable text color', () => {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const handles = steps.flatMap((x) => steps.map((y) => ({ x, y })));
  const at = (index: number): Handle => handles[index % handles.length] ?? RED;
  const choices = handles.flatMap((handle, index) => [[handle], [handle, at(index + 7), at(index + 13)]]);
  const looks = (['light', 'dark'] as const).flatMap((scheme) => [0, 50, 100].map((intensity) => ({ scheme, intensity })));
  for (const chosen of looks.flatMap((look) => choices.map((picked) => color(picked, look)))) {
    const contrast = worst(SpacePalette.from(chosen, false));
    assert.ok(contrast >= MIN_CONTRAST, `${JSON.stringify(chosen)}: ${contrast}`);
  }
});

test('one color gives a gradient of that color, which the frame of the page needs', () => {
  const palette = SpacePalette.from(color([BLUE]), false);
  const expected = ColorField.colorAt(BLUE, LIGHT_LIGHTNESS);
  assert.equal(palette.space, expected);
  assert.deepEqual(palette.gradient, { angle: 180, stops: [expected, expected] });
  assert.equal(palette.ink, '#212121');
  assert.equal(palette.pill, '#ffffff');
});

test('three colors give three stops and the middle one is the flat color', () => {
  const palette = SpacePalette.from(color([RED, BLUE, YELLOW]), false);
  assert.deepEqual(stopsOf(palette), [RED, BLUE, YELLOW].map((handle) => ColorField.colorAt(handle, LIGHT_LIGHTNESS)));
  assert.equal(palette.space, stopsOf(palette)[1]);
});

test('a color with no readable text is moved until there is one', () => {
  const before = ColorField.colorAt(YELLOW, DARK_LIGHTNESS);
  assert.ok(Math.max(Palettes.contrast('#212121', before), Palettes.contrast('#f2f2f2', before)) < MIN_CONTRAST);
  const palette = SpacePalette.from(color([YELLOW], { scheme: 'dark' }), false);
  assert.equal(palette.ink, '#f2f2f2');
  assert.ok(ColorMath.hsl(palette.space).lightness < DARK_LIGHTNESS);
  assert.ok(worst(palette) >= MIN_CONTRAST);
});

test('the middle of a gradient counts, not only its ends', () => {
  const ends = ['#ff8080', '#00c8c8'];
  const samples = SpacePalette.samples(ends);
  assert.equal(samples.length, 11);
  assert.deepEqual([samples[0], samples[10]], ends);
  assert.ok(SpacePalette.worstContrast('#212121', samples) < SpacePalette.worstContrast('#212121', ends));
});

test('automatic takes the variant of the theme in use, and light and dark stay', () => {
  const lightnessOf = (scheme: SpaceColor['scheme'], dark: boolean): number => ColorMath.hsl(SpacePalette.from(color([BLUE], { scheme }), dark).space).lightness;
  assert.ok(lightnessOf('auto', true) < 0.5);
  assert.ok(lightnessOf('auto', false) > 0.5);
  assert.equal(lightnessOf('light', true), lightnessOf('light', false));
  assert.equal(lightnessOf('dark', true), lightnessOf('dark', false));
});

test('the intensity goes from the plain surface to the full color', () => {
  assert.equal(SpacePalette.from(color([BLUE], { intensity: 0 }), false).space, '#f2f2f2');
  assert.equal(SpacePalette.from(color([BLUE], { intensity: 0, scheme: 'dark' }), false).space, '#1c1c1c');
  const saturation = (intensity: number): number => ColorMath.hsl(SpacePalette.from(color([BLUE], { intensity, scheme: 'dark' }), false).space).saturation;
  assert.ok(saturation(50) < saturation(100));
});

test('a preset keeps its colors in every mode and can be read', () => {
  for (const preset of Palettes.all) {
    const palette = SpacePalette.from(color([RED], { preset: preset.name, scheme: 'dark', intensity: 10 }), true);
    assert.deepEqual([palette.space, palette.pill, palette.ink], [preset.space, preset.pill, preset.ink]);
    assert.deepEqual(stopsOf(palette), preset.gradient?.stops ?? [preset.space, preset.space]);
    assert.ok(worst(palette) >= MIN_CONTRAST, preset.name);
  }
});

test('a preset of another version falls back to the handles', () => {
  assert.equal(SpacePalette.from(color([BLUE], { preset: 'unknown' }), false).space, ColorField.colorAt(BLUE, LIGHT_LIGHTNESS));
});

test('the grain is a picture that grows with its value and is absent at zero', () => {
  assert.equal(SpacePalette.from(color([BLUE]), false).grain, undefined);
  const matrix = (grain: number, scheme: 'light' | 'dark'): string => /values="([^"]+)"/.exec(decodeURIComponent(SpacePalette.from(color([BLUE], { grain, scheme }), false).grain ?? ''))?.[1] ?? '';
  assert.equal(matrix(100, 'light'), '0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1.500 0 0 0 -0.555');
  assert.equal(matrix(50, 'dark'), '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.750 0 0 0 -0.277');
  assert.match(SpacePalette.from(color([BLUE], { grain: 1 }), false).grain ?? '', /^url\("data:image\/svg\+xml,[^"' ]+"\)$/);
});

test('colors survive the trip to hue, saturation and lightness', () => {
  for (const hex of ['#000000', '#ffffff', '#808080', '#ff0000', '#d8b5dd', '#0f2129', '#8ae3f2', '#00ff40']) {
    assert.equal(ColorMath.hex(ColorMath.hsl(hex)), hex);
  }
});
