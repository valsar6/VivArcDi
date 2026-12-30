import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { GridLayout } from '../../src/modules/favorites/GridLayout.js';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const css = (): string => sass.compile(`${STYLES}favorites.scss`).css;
const NARROW_BAR = 220;
const TILE = '\\[data-vivarcdi-tile\\]';

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const block = (selector: string): string => new RegExp(`${escaped(selector)} \\{([^}]*)\\}`).exec(css())?.[1] ?? '';
const tint = (name: string): number => Number(new RegExp(`--vivarcdi-tile-bg${name}: color-mix\\(in srgb, var\\(--colorFg, #212121\\) (\\d+)%`).exec(block('[data-vivarcdi-tiles]'))?.[1]);

test('the tiles show the favicon only, three per row in a narrow tab bar', () => {
  const grid = block('[data-vivarcdi-tiles]');
  assert.match(grid, /grid-template-columns: repeat\(var\(--vivarcdi-favorites-columns, 3\), minmax\(0, 1fr\)\)/);
  assert.equal(GridLayout.columnsFor(NARROW_BAR, 12, { maxColumns: 3, tileMinWidth: 64, gap: 8 }), 3);
  assert.match(css(), new RegExp(`${TILE} > span:has\\(\\+ img\\) \\{[^}]*visibility: hidden`));
  assert.match(css(), /\[data-vivarcdi-favorite\] :is\([^)]*\) \{[^}]*display: none !important/);
});

test('the active tile is lighter than the others and unloaded tiles look faded', () => {
  assert.ok(tint('-active') > tint('-hover'));
  assert.ok(tint('-hover') > tint(''));
  assert.match(block('[data-vivarcdi-tile][data-vivarcdi-current]'), /background-color: var\(--vivarcdi-tile-bg-active\)/);
  assert.match(block('[data-vivarcdi-tile]'), /background-color: var\(--vivarcdi-tile-bg\)/);
  const faded = block('[data-vivarcdi-tile][data-vivarcdi-unloaded] > *');
  assert.match(faded, /opacity: 0\.55/);
  assert.match(faded, /filter: saturate\(0\.4\)/);
});
