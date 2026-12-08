import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PanelKeys } from '../../../../src/modules/addressactions/panel/PanelKeys.js';
import { handle, PanelDocument, PanelNode } from './fakes.js';

function built(): { document: PanelDocument; grid: PanelNode; tiles: PanelNode[]; other: PanelNode; keys: PanelKeys } {
  const document = new PanelDocument();
  const grid = new PanelNode('section', document);
  const tiles = Array.from({ length: 6 }, () => document.createElement('button'));
  tiles.forEach((tile) => tile.setAttribute('data-tile', ''));
  const other = document.createElement('button');
  grid.append(...tiles, other);
  const keys = new PanelKeys(handle(grid), '[data-tile]');
  keys.start();
  return { document, grid, tiles, other, keys };
}

test('arrow keys move among the tiles by one and by a row and stop at the ends', () => {
  const { document, tiles } = built();
  const steps: Array<[number, string, number]> = [
    [0, 'ArrowRight', 1],
    [1, 'ArrowLeft', 0],
    [1, 'ArrowDown', 5],
    [5, 'ArrowUp', 1],
    [0, 'ArrowLeft', 0],
    [5, 'ArrowRight', 5],
    [3, 'ArrowDown', 3],
    [2, 'ArrowUp', 2],
  ];
  for (const [from, key, to] of steps) {
    tiles[from]?.focus();
    const fired = tiles[from]?.fire('keydown', { key });
    assert.equal(document.activeElement, tiles[to], `${key} from ${from}`);
    assert.equal(fired?.prevented, true);
  }
});

test('arrow keys leave other controls and other keys alone', () => {
  const { tiles, other, keys, grid } = built();
  assert.equal(other.fire('keydown', { key: 'ArrowRight' }).prevented, false);
  assert.equal(tiles[0]?.fire('keydown', { key: 'Tab' }).prevented, false);
  keys.stop();
  assert.equal(grid.listenerCount(), 0);
});
