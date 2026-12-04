import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GridDropZone } from '../../../src/modules/favorites/GridDropZone.js';
import { TILE_ATTRIBUTE } from '../../../src/modules/favorites/FavoritesView.js';
import { asDocument, asElement, DomDocument } from '../../core/dom.js';

const TILE_WIDTH = 100;
const ROW_BOTTOM = 44;

function setup(): GridDropZone {
  const dom = new DomDocument();
  const grid = dom.createElement('div');
  grid.rect = { left: 0, right: TILE_WIDTH * 3, top: 0, bottom: 100 };
  ['a', 'b', 'c'].forEach((id, index) => {
    const tile = dom.createElement('div');
    tile.setAttribute(TILE_ATTRIBUTE, id);
    tile.rect = { left: index * TILE_WIDTH, right: (index + 1) * TILE_WIDTH, top: 0, bottom: ROW_BOTTOM };
    grid.append(tile);
  });
  dom.parent.append(grid);
  return new GridDropZone({
    document: asDocument(dom),
    grid: (): HTMLElement => asElement(grid),
    below: (): null => null,
    empty: (): null => null,
    redraw: (): void => undefined,
  });
}

test('keeps the gap while the pointer stays near the last tile', () => {
  const zone = setup();
  assert.deepEqual(zone.at(95, 20), { beforeId: 'a' });
  assert.deepEqual(zone.at(105, 20), { beforeId: 'a' });
  zone.clear();
  assert.deepEqual(zone.at(105, 20), { beforeId: 'b' });
  assert.deepEqual(zone.at(80, 20), { beforeId: 'a' });
});
