import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { SavedPageTab } from '../../../src/modules/dragsplit/SavedPageTab.js';
import type { SavedPage } from '../../../src/modules/dragsplit/SavedPageTab.js';
import { SilentSink } from '../../loader/fakes.js';
import { bookmarkAt, dataOf, FakeWindowTabs, tab } from './fakes.js';

const LINK: SavedPage = { kind: 'link', id: 'b1' };
const TILE: SavedPage = { kind: 'tile', id: 'f1' };
const URL = 'https://example.org/page';

function setUp(tabs: chrome.tabs.Tab[], shown: string | null = null, url: string | null = URL): { fake: FakeWindowTabs; saved: SavedPageTab } {
  const fake = new FakeWindowTabs(tabs);
  const saved = new SavedPageTab({
    tabs: fake,
    shown: (): string | null => shown,
    bookmarks: { get: bookmarkAt(url) },
    logger: new Logger('test', new SilentSink()),
  });
  return { fake, saved };
}

test('finds the tab of a link in the shown workspace, the most recent first', async () => {
  const { saved } = setUp(
    [
      tab(1, { bookmarkId: 'b1', workspaceId: 7, lastAccessed: 10 }),
      tab(2, { bookmarkId: 'b1', workspaceId: 7, lastAccessed: 30 }),
      tab(3, { bookmarkId: 'b1', workspaceId: 8, lastAccessed: 50 }),
      tab(4, { bookmarkId: 'other', workspaceId: 7, lastAccessed: 90 }),
    ],
    '7',
  );
  assert.equal((await saved.find(LINK))?.id, 2);
});

test('finds no tab for a link that has none in the shown workspace', async () => {
  const { saved } = setUp([tab(3, { bookmarkId: 'b1', workspaceId: 8 }), tab(4)], '7');
  assert.equal(await saved.find(LINK), undefined);
});

test('finds the tab of a tile only in exactly the shown workspace and prefers the active one', async () => {
  const { saved } = setUp(
    [
      tab(1, { favoriteId: 'f1', workspaceId: 7, lastAccessed: 90 }),
      tab(2, { favoriteId: 'f1', workspaceId: 7, active: true, lastAccessed: 10 }),
      tab(3, { favoriteId: 'f1', lastAccessed: 99 }),
      tab(4, { favoriteId: 'f1', workspaceId: 8 }),
    ],
    '7',
  );
  assert.equal((await saved.find(TILE))?.id, 2);
  const outside = setUp([tab(3, { favoriteId: 'f1' }), tab(4, { favoriteId: 'f1', workspaceId: 8 })], '7');
  assert.equal(await outside.saved.find(TILE), undefined);
});

test('opens a link in the shown workspace and stores which link it stands for', async () => {
  const { fake, saved } = setUp([tab(1, { active: true })], '7');
  const opened = await saved.open(LINK);
  assert.deepEqual(fake.creates, [{ url: URL, active: true }]);
  assert.deepEqual(dataOf(fake.find(opened.id as number)), { workspaceId: 7, vivarcdi: { bookmarkId: 'b1' } });
});

test('opens a tile as a pinned tab linked to its favorite', async () => {
  const { fake, saved } = setUp([tab(1, { active: true })], '7');
  const opened = await saved.open(TILE);
  const id = opened.id as number;
  assert.deepEqual(fake.creates, [{ url: URL, active: true }]);
  assert.equal(fake.find(id)?.pinned, true);
  assert.deepEqual(dataOf(fake.find(id)), { workspaceId: 7, vivarcdi: { favoriteId: 'f1', pinnedUrl: URL } });
  assert.ok(fake.calls.indexOf(`update ${id} pinned`) < fake.calls.indexOf(`update ${id} vivExtData`));
});

test('writes the link of a tile again when the pin dropped it', async () => {
  const { fake, saved } = setUp([tab(1, { active: true })]);
  fake.losesNextLinkWrite = true;
  const opened = await saved.open(TILE);
  const id = opened.id as number;
  assert.deepEqual(dataOf(fake.find(id)), { vivarcdi: { favoriteId: 'f1', pinnedUrl: URL } });
  assert.equal(fake.calls.filter((call) => call === `update ${id} vivExtData`).length, 2);
});

test('does not open a page whose bookmark has no address', async () => {
  const { fake, saved } = setUp([tab(1, { active: true })], null, null);
  await assert.rejects(saved.open(TILE), /no address/);
  await assert.rejects(saved.open(LINK), /no address/);
  assert.deepEqual(fake.creates, []);
});
