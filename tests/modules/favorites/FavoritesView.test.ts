import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FavoritesView, TILE_ATTRIBUTE } from '../../../src/modules/favorites/FavoritesView.js';
import type { Favorite } from '../../../src/modules/favorites/FavoritesFolder.js';
import { ROWS_DRAWN_EVENT } from '../../../src/shared/links/InPlaceEditor.js';
import { DomDocument, asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';

const favorite = (id: string): Favorite => ({ id, title: `Site ${id}`, url: `https://site-${id}.test/` });

test('tells an open field that the tiles were drawn again', () => {
  const document = new DomDocument();
  const view = new FavoritesView(asDocument(document), { open: (): void => undefined, unload: (): void => undefined });
  let drawn = 0;
  document.addEventListener(ROWS_DRAWN_EVENT, () => void (drawn += 1));
  view.show([favorite('1')]);
  assert.equal(drawn, 1);
});

test('the tiles follow the new order of the Favorites after a reorder', () => {
  const document = new DomDocument();
  const view = new FavoritesView(asDocument(document), { open: (): void => undefined, unload: (): void => undefined });
  const order = (): Array<string | null> => (view.element as unknown as DomNode).children.map((tile) => tile.getAttribute(TILE_ATTRIBUTE));
  view.show([favorite('1'), favorite('2'), favorite('3')]);
  assert.deepEqual(order(), ['1', '2', '3']);
  view.show([favorite('3'), favorite('1'), favorite('2')]);
  assert.deepEqual(order(), ['3', '1', '2']);
  view.destroy();
});
