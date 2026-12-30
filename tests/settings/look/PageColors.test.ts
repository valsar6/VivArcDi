import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CssColor } from '../../../src/settings/look/CssColor.js';
import { NEUTRAL_COLORS, PageColors } from '../../../src/settings/look/PageColors.js';
import type { PageStyle } from '../../../src/settings/look/PageColors.js';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import { MEASURED_COLORS } from './measuredColors.js';

const TEXT = 4.5;
const MARK = 3;
const CASES = [...MEASURED_COLORS, { name: 'neutral light', ...NEUTRAL_COLORS.light }, { name: 'neutral dark', ...NEUTRAL_COLORS.dark }];

const styleOf = (colors: (typeof CASES)[number]): PageStyle => {
  const style = PageColors.of(colors);
  assert.ok(style !== null, colors.name);
  return style;
};

test('keeps the text of the page readable on every measured theme', () => {
  assert.equal(CASES.length, 34);
  for (const colors of CASES) {
    const { properties } = styleOf(colors);
    const on = (front: `--page-${string}`, back: string): number => Palettes.contrast(properties[front] ?? '', back);
    const panel = properties['--page-panel'] ?? '';
    const grounds = colors.gradient.match(/#[\da-f]{6}/g) ?? [colors.space];
    assert.ok(on('--page-ink', panel) >= TEXT, colors.name);
    assert.ok(on('--page-soft', panel) >= TEXT, colors.name);
    assert.ok(on('--page-ink', properties['--page-tint'] ?? '') >= TEXT, colors.name);
    grounds.forEach((ground) => assert.ok(on('--page-ground-ink', ground) >= TEXT, `${colors.name} on ${ground}`));
  }
});

test('keeps the marks of the page visible on every measured theme', () => {
  for (const colors of CASES) {
    const { properties } = styleOf(colors);
    const panel = properties['--page-panel'] ?? '';
    assert.ok(Palettes.contrast(properties['--page-highlight'] ?? '', panel) >= MARK, colors.name);
    assert.ok(Palettes.contrast(properties['--page-off'] ?? '', panel) >= MARK, colors.name);
  }
});

test('takes light or dark from the ink of the window', () => {
  const light = MEASURED_COLORS.find(({ name }) => name === 'vivarcdi look, Vivaldi2');
  const dark = MEASURED_COLORS.find(({ name }) => name === 'vivarcdi look, vivarcdi-dark');
  assert.ok(light !== undefined && dark !== undefined);
  assert.equal(styleOf(light).dark, false);
  assert.equal(styleOf(dark).dark, true);
});

test('paints the gradient of the window, or its space without one', () => {
  const [withGradient] = MEASURED_COLORS;
  assert.ok(withGradient !== undefined);
  assert.equal(styleOf(withGradient).properties['--page-ground'], withGradient.gradient);
  assert.equal(styleOf({ ...withGradient, gradient: '' }).properties['--page-ground'], withGradient.space);
  assert.equal(styleOf({ ...withGradient, gradient: 'none' }).properties['--page-ground'], withGradient.space);
});

test('reads the forms a theme writes its colors in', () => {
  assert.equal(CssColor.hex('#FFF'), '#ffffff');
  assert.equal(CssColor.hex(' #1E1224'), '#1e1224');
  assert.equal(CssColor.hex('rgb(30, 18, 36)'), '#1e1224');
  assert.equal(CssColor.hex('rgba(30, 18, 36, 1)'), '#1e1224');
  for (const text of ['', 'red', '#12', 'rgba(30, 18, 36, 0.5)', 'rgb(300, 0, 0)', 'var(--colorBg)']) {
    assert.equal(CssColor.hex(text), null, text);
  }
  assert.equal(PageColors.of({ ...NEUTRAL_COLORS.light, ink: 'oklch(1 0 0)' }), null);
});
