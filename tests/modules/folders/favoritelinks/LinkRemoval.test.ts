import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../../src/core/browser/bookmarks/BookmarkNode.js';
import { FavoriteDropZone } from '../../../../src/shared/dragdrop/FavoriteDropZone.js';
import type { TodayTarget } from '../../../../src/shared/tabs/TodayList.js';
import { TabData } from '../../../../src/core/tabs/TabData.js';
import { FavoriteDrop } from '../../../../src/modules/favorites/FavoriteDrop.js';
import { FAVORITES_GRID_OPTIONS } from '../../../../src/modules/favorites/FavoritesGridOptions.js';
import type { GridTarget } from '../../../../src/modules/favorites/GridDropZone.js';
import { GridFavoriteTargets } from '../../../../src/modules/favorites/GridFavoriteTargets.js';
import { LinkedTabs } from '../../../../src/modules/favorites/LinkedTabs.js';
import { CreatedLinks } from '../../../../src/modules/folders/favoritelinks/CreatedLinks.js';
import { KEPT_TEXT } from '../../../../src/modules/folders/favoritelinks/FavoriteShortcut.js';
import { LinkRemoval } from '../../../../src/modules/folders/favoritelinks/LinkRemoval.js';
import { TabLinks } from '../../../../src/modules/folders/links/TabLinks.js';
import { WorkspaceFavorites } from '../../../../src/modules/folders/favoritelinks/WorkspaceFavorites.js';
import { LinkingTabs, silentLogger } from '../../favorites/linked.js';
import { MemoryStorage } from '../../reopen/fakes.js';
import { WritableChrome, bookmarkTree, folder, link, workspaceOfActiveTab } from '../fakes.js';
import type { FolderTab } from '../fakes.js';

const PAGE = 'https://example.com/page';
const OTHER = 'https://other.example/';

class MovingTabs extends LinkingTabs {
  public async move(tabId: number, properties: chrome.tabs.MoveProperties): Promise<chrome.tabs.Tab> {
    this.calls.push(['move', tabId, properties]);
    return this.update(tabId, { index: properties.index });
  }
}

interface Setup {
  chrome: WritableChrome;
  tabs: MovingTabs;
  notes: string[];
  where: { grid: GridTarget | null; today: TodayTarget | null };
  zone: FavoriteDropZone;
  removal: LinkRemoval;
}

const BASE = ['VivArcDi'];

function setup(tabs: FolderTab[], createdByVivArcDi: boolean, inBase = false, shown?: () => string | null): Setup {
  const casetta = folder('31', 'Casetta', [link('33', 'Mine', PAGE)]);
  const chrome = new WritableChrome(bookmarkTree([folder('30', 'Favorites'), inBase ? folder('40', 'VivArcDi', [casetta]) : casetta]));
  const folderTabs = new MovingTabs(tabs);
  const created = new CreatedLinks(new MemoryStorage());
  if (createdByVivArcDi) {
    created.add('33');
  }
  const tabLinks = new TabLinks(folderTabs);
  const root = inBase ? [...BASE, 'Casetta'] : ['Casetta'];
  const favorites = new WorkspaceFavorites({ writer: chrome.writer, links: tabLinks, created, root: (): string[] => root, ...(inBase ? { base: (): string[] => BASE } : {}), logger: silentLogger });
  const where: Setup['where'] = { grid: null, today: null };
  const zone = FavoriteDropZone.of({});
  zone.register(
    new GridFavoriteTargets({
      zone: { at: (): GridTarget | null => where.grid, mark: (): void => undefined, clear: (): void => undefined },
      drop: new FavoriteDrop({ tabs: folderTabs, writer: chrome.writer, links: new LinkedTabs(folderTabs, workspaceOfActiveTab(folderTabs)), folder: 'Favorites', maxTiles: FAVORITES_GRID_OPTIONS.defaults.maxTiles, logger: silentLogger }),
    }),
  );
  const notes: string[] = [];
  const removal = new LinkRemoval({
    shown: shown ?? workspaceOfActiveTab(folderTabs),
    tabs: folderTabs,
    writer: chrome.writer,
    links: tabLinks,
    favorites,
    grid: zone,
    today: { at: (): TodayTarget | null => where.today, mark: (): void => undefined, clear: (): void => undefined, first: (): TodayTarget => ({ rowTabId: 4 }) },
    notify: (text): void => void notes.push(text),
    logger: silentLogger,
  });
  return { chrome, tabs: folderTabs, notes, where, zone, removal };
}

const linkTab = (id: number, extra: Partial<FolderTab> = {}): FolderTab => ({ id, url: PAGE, title: 'Mine', index: id, vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: '33' } }), ...extra });

const find = (nodes: BookmarkNode[], id: string): BookmarkNode | undefined => nodes.flatMap((node) => (node.id === id ? [node] : find(node.children ?? [], id) ?? [])).at(0);
const titlesIn = (chrome: WritableChrome, id: string): string[] => find(chrome.tree, id)?.children?.map((child) => child.title) ?? [];

test('turns a link dragged below the separator into a today tab', async () => {
  const { chrome, tabs, notes, where, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], true);
  where.today = { rowTabId: 4 };
  await removal.release('33', 5, 5);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'move'), [['move', 1, { index: 7 }]]);
  assert.deepEqual(titlesIn(chrome, '31'), []);
  assert.deepEqual(notes, []);
});

test('opens a tab on the address of a link that has none', async () => {
  const { chrome, tabs, where, removal } = setup([{ id: 4, url: OTHER, index: 7 }], true);
  where.today = { rowTabId: 4 };
  await removal.release('33', 5, 5);
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'create'), [['create', { url: PAGE, active: false }]]);
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'move'), [['move', 100, { index: 7 }]]);
  assert.deepEqual(titlesIn(chrome, '31'), []);
});

test('turns a link dragged onto the grid into a favorite', async () => {
  const { chrome, tabs, where, removal } = setup([linkTab(1)], true);
  where.grid = { beforeId: null };
  await removal.release('33', 5, 5);
  assert.deepEqual(titlesIn(chrome, '30'), ['Mine']);
  assert.deepEqual(titlesIn(chrome, '31'), []);
  const tab = await tabs.get(1);
  assert.equal(tab.pinned, true);
  assert.deepEqual(TabData.ownOf(tab), { favoriteId: '500', pinnedUrl: PAGE });
});

test('adds a favorite from the address of a link that has no tab', async () => {
  const { chrome, where, removal } = setup([], true);
  where.grid = { beforeId: null };
  await removal.release('33', 5, 5);
  assert.deepEqual(titlesIn(chrome, '30'), ['Mine']);
  assert.deepEqual(titlesIn(chrome, '31'), []);
});

test('keeps a bookmark that existed before when its link is dragged out', async () => {
  const { chrome, tabs, notes, where, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], false);
  where.today = { rowTabId: 4 };
  await removal.release('33', 5, 5);
  assert.deepEqual(titlesIn(chrome, '31'), ['Mine']);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(notes, [KEPT_TEXT]);
});

test('keeps the link and its tab when the page cannot become a favorite', async () => {
  const { chrome, tabs, notes, where, removal } = setup([linkTab(1)], true);
  where.grid = { beforeId: null };
  chrome.failing.add('create');
  await removal.release('33', 5, 5);
  assert.deepEqual(titlesIn(chrome, '31'), ['Mine']);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), { bookmarkId: '33' });
  assert.deepEqual(notes, []);
});

test('uses the tab of the link in the active workspace', async () => {
  const other = linkTab(2, { vivExtData: JSON.stringify({ workspaceId: 2, vivarcdi: { bookmarkId: '33' } }) });
  const { tabs, where, removal } = setup([linkTab(1, { active: true, vivExtData: JSON.stringify({ workspaceId: 1, vivarcdi: { bookmarkId: '33' } }) }), other], true);
  where.today = { rowTabId: null };
  await removal.release('33', 5, 5);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(TabData.ownOf(await tabs.get(2)), { bookmarkId: '33' });
});

test('removes the pin of a link from the menu', async () => {
  const { chrome, tabs, notes, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], true);
  await removal.removePin('33');
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'move'), [['move', 1, { index: 7 }]]);
  assert.deepEqual(titlesIn(chrome, '31'), []);
  assert.deepEqual(notes, []);
});

test('moves a page between the grid and the workspace favorites from the menu', async () => {
  const { chrome, tabs, removal } = setup([linkTab(1)], true);
  await removal.tile('33');
  assert.deepEqual(titlesIn(chrome, '30'), ['Mine']);
  assert.deepEqual(titlesIn(chrome, '31'), []);
  const tab = await tabs.get(1);
  assert.equal(tab.pinned, true);
  assert.deepEqual(TabData.ownOf(tab), { favoriteId: '500', pinnedUrl: PAGE });
});

test('keeps a bookmark that existed before on remove pin', async () => {
  const { chrome, tabs, notes, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], false);
  await removal.removePin('33');
  assert.deepEqual(titlesIn(chrome, '31'), ['Mine']);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(notes, [KEPT_TEXT]);
});

test('leaves a row of a live folder alone, as it is not a bookmark', async () => {
  const { chrome, tabs, notes, where, removal } = setup([linkTab(1, { vivExtData: JSON.stringify({ vivarcdi: { bookmarkId: 'live:f1:7' } }) }), { id: 4, url: OTHER, index: 7 }], true);
  where.today = { rowTabId: 4 };
  where.grid = { beforeId: null };
  await removal.release('live:f1:7', 5, 5);
  await removal.removePin('live:f1:7');
  await removal.tile('live:f1:7');
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), { bookmarkId: 'live:f1:7' });
  assert.deepEqual(tabs.calls.filter(([name]) => name !== 'query' && name !== 'get'), []);
  assert.deepEqual(chrome.calls, []);
  assert.deepEqual(notes, []);
});

test('takes a link of the workspace out of the area when its pin is removed and shows its page first in today', async () => {
  const { chrome, tabs, notes, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], false, true);
  await removal.removePin('33');
  assert.deepEqual(titlesIn(chrome, '31'), []);
  assert.deepEqual(TabData.ownOf(await tabs.get(1)), {});
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'move'), [['move', 1, { index: 7 }]]);
  assert.equal((await tabs.get(1)).url, PAGE);
  assert.deepEqual(notes, []);
});

test('shows a link dragged out as a tab of today and then as a tile and never loses the page', async () => {
  const { chrome, tabs, where, zone, removal } = setup([linkTab(1), { id: 4, url: OTHER, index: 7 }], true);
  where.today = { rowTabId: 4 };
  await removal.release('33', 5, 5);
  const today = await tabs.get(1);
  assert.deepEqual(TabData.ownOf(today), {});
  assert.equal(today.pinned ?? false, false);
  assert.equal(today.url, PAGE);
  assert.deepEqual(titlesIn(chrome, '31'), []);
  assert.equal(await zone.drop({ beforeId: null }, { tab: today }), true);
  const tile = await tabs.get(1);
  assert.equal(tile.pinned, true);
  assert.equal(tile.url, PAGE);
  assert.deepEqual(TabData.ownOf(tile), { favoriteId: '500', pinnedUrl: PAGE });
  assert.deepEqual(titlesIn(chrome, '30'), ['Mine']);
});

test('moves the tab of the link in the shown workspace, not the one of the active tab', async () => {
  const inWorkspace = (id: number, workspace: number): FolderTab => linkTab(id, { vivExtData: JSON.stringify({ workspaceId: workspace, vivarcdi: { bookmarkId: '33' } }), lastAccessed: id });
  const { tabs, where, removal } = setup([inWorkspace(1, 7), inWorkspace(2, 8), { id: 4, url: OTHER, index: 7, active: true }], true, false, () => '7');
  where.today = { rowTabId: 4 };
  await removal.release('33', 5, 5);
  assert.deepEqual(tabs.calls.filter(([name]) => name === 'move').map(([, id]) => id), [1]);
});
