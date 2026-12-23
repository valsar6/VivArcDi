import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UnreadTiles } from '../../../src/modules/unreaddot/UnreadTiles.js';

const UNREAD = '(3) Lab';

function tab(id: number, fields: Partial<chrome.tabs.Tab> = {}, workspace = 1, favoriteId?: string): chrome.tabs.Tab {
  const own = favoriteId === undefined ? {} : { vivarcdi: { favoriteId } };
  return { id, title: UNREAD, active: false, pinned: false, vivExtData: JSON.stringify({ workspaceId: workspace, ...own }), ...fields } as chrome.tabs.Tab;
}

const active = (id = 1): chrome.tabs.Tab => tab(id, { title: 'Home', active: true });

test('a tile with no loaded tab shows no dot', () => {
  const linked = (fields: Partial<chrome.tabs.Tab>): chrome.tabs.Tab => tab(2, fields, 1, 'bm');
  assert.deepEqual([...UnreadTiles.of([active()], true).favorites], []);
  assert.deepEqual([...UnreadTiles.of([active(), linked({})], true).favorites], ['bm']);
  assert.deepEqual([...UnreadTiles.of([active(), linked({ discarded: true })], true).favorites], []);
  assert.deepEqual([...UnreadTiles.of([active(), linked({ status: 'unloaded' })], true).favorites], []);
  assert.deepEqual([...UnreadTiles.of([active(), tab(3, { pinned: true, discarded: true })], true).pinned], []);
  assert.deepEqual([...UnreadTiles.of([active(), tab(3, { pinned: true })], true).pinned], ['3']);
});

test('a tab of another workspace gives no dot', () => {
  const tabs = [active(), tab(2, {}, 2, 'bm'), tab(3, { pinned: true }, 2)];
  assert.deepEqual([...UnreadTiles.of(tabs, true).favorites], []);
  assert.deepEqual([...UnreadTiles.of(tabs, true).pinned], []);
});

test('the dot follows the tab a tile opens and not a bookmark linked tab that is not unread', () => {
  const quiet = tab(2, { title: 'Lab', active: true, lastAccessed: 9 }, 1, 'bm');
  const unread = tab(3, { lastAccessed: 1 }, 1, 'bm');
  assert.deepEqual([...UnreadTiles.of([quiet, unread], true).favorites], []);
  const latest = tab(4, { lastAccessed: 5 }, 1, 'bm');
  assert.deepEqual([...UnreadTiles.of([active(), unread, latest], true).favorites], ['bm']);
});

test('a linked tab is no pinned tile and a window with no active tab gives no dot', () => {
  const linkedPinned = tab(2, { pinned: true }, 1, 'bm');
  assert.deepEqual([...UnreadTiles.of([active(), linkedPinned], true).pinned], []);
  assert.deepEqual([...UnreadTiles.of([tab(2, { pinned: true })], true).pinned], []);
});

test('no detection gives no dot', () => {
  assert.equal(UnreadTiles.of([active(), tab(2, { pinned: true })], false), UnreadTiles.none);
});
