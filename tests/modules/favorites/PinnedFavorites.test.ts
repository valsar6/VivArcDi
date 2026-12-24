import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { LinkLabels } from '../../../src/core/browser/LinkLabels.js';
import { HiddenTabs } from '../../../src/shared/tabs/HiddenTabs.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { PinnedFavorites, TILE_SOURCE_ATTRIBUTE } from '../../../src/modules/favorites/PinnedFavorites.js';
import { TILE_ATTRIBUTE, CURRENT_ATTRIBUTE, DIMMED_ATTRIBUTE } from '../../../src/modules/favorites/FavoritesView.js';
import { TILE_MINUS_ATTRIBUTE } from '../../../src/modules/favorites/PinnedTileMinus.js';
import { asDocument, DomDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { SilentSink } from '../../loader/fakes.js';
import { FolderTabs, workspaceOfActiveTab } from '../folders/fakes.js';
import type { FolderTab } from '../folders/fakes.js';
import { MemoryStorage, settle } from '../reopen/fakes.js';

const catalog = new SelectorCatalog({ browser: '#browser', tabListHost: '.list' }, 'test');
const inWorkspace = (id: number): string => JSON.stringify({ workspaceId: id });

class PinnedTabs extends FolderTabs {}

interface Setup {
  dom: DomDocument;
  tabs: PinnedTabs;
  hidden: HiddenTabs;
  favorites: PinnedFavorites;
  changes: number[];
}

function setup(t: TestContext, tabs: FolderTab[], maxTiles = 12, shown?: () => string | null): Setup {
  const frames = globalThis as unknown as Record<string, unknown>;
  frames['MutationObserver'] = class {
    public observe(): void {}
    public disconnect(): void {}
  };
  t.after(() => delete frames['MutationObserver']);
  const dom = new DomDocument();
  const fake = new PinnedTabs(tabs);
  const hidden = new HiddenTabs();
  const changes: number[] = [];
  const favorites = new PinnedFavorites({
    document: asDocument(dom),
    selectors: catalog,
    tabs: fake,
    logger: new Logger('test', new SilentSink()),
    labels: LinkLabels.of(new MemoryStorage(), new Logger('test', new SilentSink())),
    maxTiles,
    hiddenTabs: hidden,
    shown: shown ?? workspaceOfActiveTab(fake),
    onChange: (): void => void changes.push(1),
  });
  return { dom, tabs: fake, hidden, favorites, changes };
}

const pinned = (id: number, workspace = 7, extra: Partial<FolderTab> = {}): FolderTab => ({
  id,
  index: id,
  pinned: true,
  url: `https://site${id}.example/`,
  title: `Site ${id}`,
  vivExtData: inWorkspace(workspace),
  ...extra,
});

const press = (tile: DomNode | undefined): void =>
  tile?.bubble({ type: 'click', target: tile, button: 0, preventDefault: (): void => undefined, stopPropagation: (): void => undefined } as unknown as Event);

const tilesOf = (favorites: PinnedFavorites): DomNode[] => (favorites as unknown as { place(visible: boolean): DomNode }).place(true).children;

const minusOf = (tile: DomNode | undefined): DomNode | undefined =>
  tile?.children.find((child) => child.hasAttribute(TILE_MINUS_ATTRIBUTE));

const pressMinus = (dom: DomDocument, type: string, target: DomNode): { prevented: boolean; stopped: boolean } => {
  let prevented = false;
  let stopped = false;
  dom.emit(type, {
    target,
    preventDefault: (): void => void (prevented = true),
    stopImmediatePropagation: (): void => void (stopped = true),
  });
  return { prevented, stopped };
};

test('the first pinned tabs of the active workspace become the tiles, by position', () => {
  const tabs = [
    pinned(3),
    pinned(1),
    pinned(2, 8),
    pinned(4),
    { id: 5, index: 5, active: true, vivExtData: inWorkspace(7) },
    { id: 6, index: 6, vivExtData: inWorkspace(7) },
  ] as chrome.tabs.Tab[];
  assert.deepEqual(PinnedFavorites.tilesOf(tabs, 12, '7').map(({ id }) => id), [1, 3, 4]);
  assert.deepEqual(PinnedFavorites.tilesOf(tabs, 2, '7').map(({ id }) => id), [1, 3]);
});

test('the grid shows the pinned tabs of the new workspace when the workspace changes', async (t) => {
  const { favorites, tabs } = setup(t, [pinned(1, 7, { active: true }), pinned(2, 8), { id: 5, index: 5, vivExtData: inWorkspace(8) }]);
  await favorites.start();
  assert.deepEqual(tilesOf(favorites).map((tile) => tile.getAttribute(TILE_ATTRIBUTE)), ['1']);
  tabs.tabs.set(1, { ...pinned(1, 7), windowId: 1, active: false });
  tabs.tabs.set(5, { id: 5, index: 5, windowId: 1, active: true, vivExtData: inWorkspace(8) });
  tabs.activated.forEach((listener) => listener({ tabId: 5, windowId: 1 }));
  await settle();
  await settle();
  assert.deepEqual(tilesOf(favorites).map((tile) => tile.getAttribute(TILE_ATTRIBUTE)), ['2']);
  favorites.stop();
});

test('the pinned tiles follow the shown workspace', async (t) => {
  let shown: string | null = '8';
  const { favorites, hidden } = setup(t, [pinned(1, 7), pinned(2, 8), { id: 5, index: 5, active: true, url: 'vivaldi://startpage/' }], 12, () => shown);
  await favorites.start();
  const ids = (): Array<string | null> => tilesOf(favorites).map((tile) => tile.getAttribute(TILE_ATTRIBUTE));
  assert.deepEqual(ids(), ['2']);
  assert.deepEqual([hidden.has(1), hidden.has(2)], [false, true]);
  shown = '7';
  favorites.refresh();
  await settle();
  await settle();
  assert.deepEqual(ids(), ['1']);
  favorites.stop();
});

test('pinned tabs linked to a favorite do not become tiles', () => {
  const linked = JSON.stringify({ workspaceId: 7, vivarcdi: { favoriteId: 'b1', pinnedUrl: 'https://site1.example/' } });
  const tabs = [pinned(1, 7, { vivExtData: linked }), pinned(2), { id: 5, index: 5, active: true, vivExtData: inWorkspace(7) }] as chrome.tabs.Tab[];
  assert.deepEqual(PinnedFavorites.tilesOf(tabs, 12, '7').map(({ id }) => id), [2]);
});

test('draws one tile per pinned tab, hides their slots and marks the source', async (t) => {
  const { favorites, hidden, changes } = setup(t, [pinned(1, 7, { active: true }), pinned(2, 7, { discarded: true }), pinned(3, 8), { id: 4, index: 4, vivExtData: inWorkspace(7) }]);
  await favorites.start();
  assert.equal(favorites.count, 2);
  assert.ok(changes.length > 0);
  const grid = favorites.place(true);
  assert.equal(grid?.getAttribute(TILE_SOURCE_ATTRIBUTE), 'pinned');
  const tiles = tilesOf(favorites);
  assert.deepEqual(tiles.map((tile) => tile.getAttribute(TILE_ATTRIBUTE)), ['1', '2']);
  assert.deepEqual([tiles[0]?.hasAttribute(CURRENT_ATTRIBUTE), tiles[0]?.hasAttribute(DIMMED_ATTRIBUTE)], [true, false]);
  assert.deepEqual([tiles[1]?.hasAttribute(CURRENT_ATTRIBUTE), tiles[1]?.hasAttribute(DIMMED_ATTRIBUTE)], [false, true]);
  assert.deepEqual([1, 2, 3, 4].map((id) => hidden.has(id)), [true, true, false, false]);
  favorites.stop();
});

test('a tile that is not placed hides nothing', async (t) => {
  const { favorites, hidden } = setup(t, [pinned(1, 7, { active: true }), pinned(2)]);
  await favorites.start();
  assert.equal(hidden.has(1), false);
  favorites.place(true);
  assert.equal(hidden.has(1), true);
  assert.equal(favorites.place(false), null);
  assert.equal(hidden.has(1), false);
});

test('a click on a tile activates its tab, and reloads it when unloaded', async (t) => {
  const { favorites, tabs } = setup(t, [pinned(1, 7, { active: true }), pinned(2, 7, { discarded: true })]);
  await favorites.start();
  const [first, second] = tilesOf(favorites);
  press(first);
  await settle();
  press(second);
  await settle();
  assert.deepEqual(tabs.calls.filter(([call]) => call !== 'query'), [['activate', 1], ['activate', 2], ['reload', 2]]);
});

test('loads the own page of an unloaded pinned tile', async (t) => {
  const ownPage = 'https://site2.example/own';
  const data = JSON.stringify({ workspaceId: 7, vivarcdi: { pinnedUrl: ownPage } });
  const { favorites, tabs } = setup(t, [
    pinned(1, 7, { active: true }),
    pinned(2, 7, { discarded: true, url: 'https://site2.example/away', vivExtData: data }),
  ]);
  await favorites.start();
  press(tilesOf(favorites)[1]);
  await settle();
  assert.deepEqual(tabs.calls.filter(([call]) => call !== 'query'), [['activate', 2], ['update', 2, { url: ownPage }]]);
});

test('puts the minus back after the tiles are drawn again', async (t) => {
  const { favorites, tabs } = setup(t, [pinned(1, 7, { active: true })]);
  await favorites.start();
  assert.ok(minusOf(tilesOf(favorites)[0]) !== undefined);
  tabs.open(pinned(2));
  await settle();
  await settle();
  const tiles = tilesOf(favorites);
  assert.equal(tiles.length, 2);
  tiles.forEach((tile) => assert.ok(minusOf(tile) !== undefined));
  favorites.stop();
});

test('shows a minus on the tile of a pinned tab', async (t) => {
  const { favorites } = setup(t, [pinned(1, 7, { active: true }), pinned(2)]);
  await favorites.start();
  const tiles = tilesOf(favorites);
  assert.equal(tiles.length, 2);
  tiles.forEach((tile) => {
    const minus = minusOf(tile);
    assert.ok(minus !== undefined);
    assert.equal(minus.getAttribute('type'), 'button');
    assert.equal(minus.getAttribute('aria-label'), 'Unload tab');
  });
  favorites.stop();
});

test('unloads a pinned tab from its tile minus', async (t) => {
  const { dom, favorites, tabs } = setup(t, [pinned(1, 7, { active: true }), pinned(2)]);
  await favorites.start();
  const minus = minusOf(tilesOf(favorites)[1]);
  assert.ok(minus !== undefined);
  const pressed = ['pointerdown', 'mousedown', 'click'].map((type) => pressMinus(dom, type, minus));
  await settle();
  assert.ok(pressed.every(({ prevented, stopped }) => prevented && stopped));
  assert.deepEqual(tabs.calls.filter(([name]) => name !== 'query'), [['discard', 2]]);
  favorites.stop();
});

test('does not drag or open a pinned tile from its minus', async (t) => {
  const { dom, favorites, tabs } = setup(t, [pinned(1, 7, { active: true }), pinned(2)]);
  await favorites.start();
  const minus = minusOf(tilesOf(favorites)[1]);
  assert.ok(minus !== undefined);
  const pressed = ['pointerdown', 'mousedown', 'click'].map((type) => pressMinus(dom, type, minus));
  await settle();
  assert.ok(pressed.every(({ prevented, stopped }) => prevented && stopped));
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'activate'), []);
  favorites.stop();
});

test('follows tab changes and never shows more than the maximum', async (t) => {
  const { favorites, tabs } = setup(t, [pinned(1, 7, { active: true })], 2);
  await favorites.start();
  tabs.open(pinned(2));
  tabs.open(pinned(3));
  await settle();
  await settle();
  assert.equal(favorites.count, 2);
  tabs.close(2);
  await settle();
  await settle();
  assert.equal(favorites.count, 2);
  tabs.close(3);
  await settle();
  await settle();
  assert.equal(favorites.count, 1);
});

test('drops the tile of a tab that is unpinned or closed', async (t) => {
  const { favorites, hidden, tabs } = setup(t, [pinned(1, 7, { active: true }), pinned(2), pinned(3)]);
  await favorites.start();
  favorites.place(true);
  const shown = (): Array<string | null> => tilesOf(favorites).map((tile) => tile.getAttribute(TILE_ATTRIBUTE));
  await tabs.update(2, { pinned: false });
  tabs.updated.forEach((listener) => listener(2, { pinned: false }, {} as chrome.tabs.Tab));
  await settle();
  await settle();
  assert.deepEqual(shown(), ['1', '3']);
  assert.equal(hidden.has(2), false);
  tabs.close(3);
  await settle();
  await settle();
  assert.deepEqual(shown(), ['1']);
  assert.deepEqual([1, 3].map((id) => hidden.has(id)), [true, false]);
  favorites.stop();
});

test('stop removes the tiles, the hiding and the listeners', async (t) => {
  const { favorites, hidden, tabs } = setup(t, [pinned(1, 7, { active: true })]);
  await favorites.start();
  favorites.place(true);
  favorites.stop();
  assert.equal(hidden.has(1), false);
  assert.equal(tabs.listenerCount(), 0);
});
