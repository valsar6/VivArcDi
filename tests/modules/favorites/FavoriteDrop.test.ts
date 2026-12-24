import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { TabData } from '../../../src/core/tabs/TabData.js';
import { FavoriteDrop } from '../../../src/modules/favorites/FavoriteDrop.js';
import { FAVORITES_GRID_OPTIONS } from '../../../src/modules/favorites/FavoritesGridOptions.js';
import { LinkedTabs } from '../../../src/modules/favorites/LinkedTabs.js';
import { PinnedFavorites } from '../../../src/modules/favorites/PinnedFavorites.js';
import { SilentSink } from '../../loader/fakes.js';
import { WritableChrome, bookmarkTree, folder, link, workspaceOfActiveTab } from '../folders/fakes.js';
import type { FolderTab } from '../folders/fakes.js';
import { LinkingTabs, PinDroppingTabs, silentLogger } from './linked.js';

const PAGE = 'https://example.com/page';
const FOLDER = 'Favorites';
const MAX_TILES = 12;

const standard = (): ReturnType<typeof bookmarkTree> => bookmarkTree([folder('30', FOLDER, [link('31', 'First', 'https://first.example/'), link('32', 'Second', 'https://second.example/')])]);

interface Setup<T extends LinkingTabs> {
  chrome: WritableChrome;
  tabs: T;
  drop: FavoriteDrop;
}

function setup<T extends LinkingTabs = LinkingTabs>(
  tabs: FolderTab[],
  Tabs: new (tabs: FolderTab[]) => T = LinkingTabs as new (tabs: FolderTab[]) => T,
  logger: Logger = silentLogger,
  tree: BookmarkNode[] = standard(),
): Setup<T> {
  const chrome = new WritableChrome(tree);
  const linking = new Tabs(tabs);
  const drop = new FavoriteDrop({ tabs: linking, writer: chrome.writer, links: new LinkedTabs(linking, workspaceOfActiveTab(linking), logger), folder: FOLDER, maxTiles: FAVORITES_GRID_OPTIONS.defaults.maxTiles, logger });
  return { chrome, tabs: linking, drop };
}

const find = (nodes: BookmarkNode[], id: string): BookmarkNode | undefined => nodes.flatMap((node) => (node.id === id ? [node] : find(node.children ?? [], id) ?? [])).at(0);
const titlesIn = (chrome: WritableChrome, id: string): string[] => find(chrome.tree, id)?.children?.map((child) => child.title) ?? [];

test('creates a favorite from a tab', async () => {
  const { chrome, tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }]);
  assert.equal(await drop.add(1, '32'), 'added');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'A page', 'Second']);
  const created = find(chrome.tree, '500');
  assert.equal(created?.title, 'A page');
  assert.equal(created?.url, PAGE);
  const tab = await tabs.get(1);
  assert.deepEqual(TabData.ownOf(tab), { favoriteId: '500', pinnedUrl: PAGE });
  assert.equal(tab.pinned, true);
});

test('ignores a page that is already a favorite', async () => {
  const { chrome, tabs, drop } = setup([{ id: 1, url: 'https://first.example/', title: 'First' }]);
  assert.equal(await drop.add(1, null), 'ignored');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'Second']);
  assert.deepEqual(chrome.created, []);
  assert.deepEqual(tabs.calls, []);
});

test('adds at the end of the folder when no tile is under the pointer', async () => {
  const { chrome, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }]);
  assert.equal(await drop.add(1, null), 'added');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'Second', 'A page']);
});

test('uses the address as the title of a tab without one', async () => {
  const { chrome, drop } = setup([{ id: 1, url: PAGE, title: '' }]);
  await drop.add(1, null);
  assert.equal(find(chrome.tree, '500')?.title, PAGE);
});

test('creates the favorites folder when it is missing', async () => {
  const { chrome, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }], LinkingTabs, silentLogger, bookmarkTree([]));
  assert.equal(await drop.add(1, null), 'added');
  assert.deepEqual(chrome.created, [FOLDER, 'A page']);
});

test('ignores pages that are not web pages and tabs already linked to a favorite', async () => {
  const { chrome, drop } = setup([
    { id: 1, url: 'vivaldi://settings' },
    { id: 2, url: PAGE, vivExtData: JSON.stringify({ vivarcdi: { favoriteId: '31' } }) },
  ]);
  assert.equal(await drop.add(1, null), 'ignored');
  assert.equal(await drop.add(2, null), 'ignored');
  assert.deepEqual(chrome.created, []);
});

test('removes the new bookmark when the tab cannot be pinned', async () => {
  const { chrome, tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }]);
  tabs.failing.add('update');
  assert.equal(await drop.add(1, null), 'failed');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'Second']);
});

test('adds a page that no tab stands for as a favorite before a tile', async () => {
  const { chrome, tabs, drop } = setup([]);
  assert.equal(await drop.addPage({ title: 'A page', url: PAGE }, '32'), 'added');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'A page', 'Second']);
  assert.equal(find(chrome.tree, '500')?.url, PAGE);
  assert.deepEqual(tabs.calls, []);
});

test('ignores a page that is not a web page or already a favorite when adding by address', async () => {
  const { chrome, drop } = setup([]);
  assert.equal(await drop.addPage({ title: 'Settings', url: 'vivaldi://settings' }, null), 'ignored');
  assert.equal(await drop.addPage({ title: 'First', url: 'https://first.example/' }, null), 'ignored');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'Second']);
});

test('tells whether a drop of a tab would add a tile', async () => {
  const { tabs, drop } = setup([
    { id: 1, url: PAGE, title: 'A page' },
    { id: 2, url: 'https://first.example/', title: 'First' },
    { id: 3, url: 'vivaldi://settings' },
    { id: 4, url: PAGE, vivExtData: JSON.stringify({ vivarcdi: { favoriteId: '31' } }) },
  ]);
  assert.equal(await drop.willAdd(await tabs.get(1)), true);
  assert.equal(await drop.willAdd(await tabs.get(2)), false);
  assert.equal(await drop.willAdd(await tabs.get(3)), false);
  assert.equal(await drop.willAdd(await tabs.get(4)), false);
});

test('tells that a drop would add no tile when the folder is full', async () => {
  const full = Array.from({ length: FAVORITES_GRID_OPTIONS.defaults.maxTiles }, (_, index) => link(`t${index}`, `Tile ${index}`, `https://tile${index}.example/`));
  const { tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }], LinkingTabs, silentLogger, bookmarkTree([folder('30', FOLDER, full)]));
  assert.equal(await drop.willAdd(await tabs.get(1)), false);
});

test('keeps the link to the favorite after the tab is pinned', async () => {
  const { tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }], PinDroppingTabs);
  assert.equal(await drop.add(1, null), 'added');
  const tab = await tabs.get(1);
  assert.equal(TabData.ownOf(tab).favoriteId, '500');
});

test('restores the link dropped by the pin', async () => {
  const sink = new SilentSink();
  const { tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }], PinDroppingTabs, new Logger('test', sink));
  assert.equal(await drop.add(1, null), 'added');
  const warnings = sink.lines.filter(([level]) => level === 'warn');
  assert.equal(warnings.length, 1);
  assert.match(String(warnings[0]?.[2]), /tab 1\b/);
  assert.match(String(warnings[0]?.[2]), /"A page"/);
  const tab = await tabs.get(1);
  assert.equal(TabData.ownOf(tab).favoriteId, '500');
});

test('a pinned tab of a favorite never becomes a pinned tile', async () => {
  const workspace = JSON.stringify({ workspaceId: 7 });
  const { tabs, drop } = setup(
    [
      { id: 1, url: PAGE, title: 'A page', vivExtData: workspace },
      { id: 2, index: 2, active: true, url: 'https://other.example/', vivExtData: workspace },
    ],
    PinDroppingTabs,
  );
  assert.equal(await drop.add(1, null), 'added');
  const windowTabs = await tabs.query({ currentWindow: true });
  assert.equal(PinnedFavorites.tilesOf(windowTabs, MAX_TILES, '7').some(({ id }) => id === 1), false);
});

test('logs the link it could not restore', async () => {
  const sink = new SilentSink();
  const { chrome, tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page' }], PinDroppingTabs, new Logger('test', sink));
  tabs.failRepair = true;
  assert.equal(await drop.add(1, null), 'added');
  assert.deepEqual(titlesIn(chrome, '30'), ['First', 'Second', 'A page']);
  const tab = await tabs.get(1);
  assert.equal(tab.pinned, true);
  assert.equal(TabData.ownOf(tab).favoriteId, undefined);
  const errors = sink.lines.filter(([level]) => level === 'error');
  assert.equal(errors.length, 1);
  assert.match(String(errors[0]?.[2]), /tab 1\b/);
  assert.match(String(errors[0]?.[2]), /"A page"/);
});

test('keeps the tiling group when it restores the link', async () => {
  const tiling = { id: 'tile-1', index: 0, layout: 'row', type: 'selection' };
  const { tabs, drop } = setup([{ id: 1, url: PAGE, title: 'A page', vivExtData: JSON.stringify({ tiling }) }], PinDroppingTabs);
  assert.equal(await drop.add(1, null), 'added');
  const tab = await tabs.get(1);
  assert.deepEqual(TabData.extDataOf(tab)['tiling'], tiling);
  assert.equal(TabData.ownOf(tab).favoriteId, '500');
});
