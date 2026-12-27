import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TilingGroups } from '../../../src/shared/tabs/TilingGroup.js';

function tab(id: number, tiling: unknown): chrome.tabs.Tab {
  return { id, vivExtData: JSON.stringify(tiling === undefined ? {} : { tiling }) } as unknown as chrome.tabs.Tab;
}

function tiled(id: number, index: unknown, layout = 'row', group = 'g'): chrome.tabs.Tab {
  return tab(id, { id: group, index, layout, type: 'selection' });
}

function windowWith(tree: unknown): string {
  return JSON.stringify({ tiles: { g: tree } });
}

test('tiling groups find the members in the order of their index', () => {
  const tabs = [tiled(3, 2), tiled(1, 0), tab(5, undefined), tiled(2, 1), tiled(8, 0, 'row', 'other')];
  const group = TilingGroups.of(tabs[0] as chrome.tabs.Tab, tabs);
  assert.equal(group?.id, 'g');
  assert.deepEqual(group?.tabs, [1, 2, 3]);
  assert.equal(group?.layout, 'row');
  assert.equal(group?.plain, true);
  assert.deepEqual(group?.template, { id: 'g', layout: 'row', type: 'selection' });
});

test('tiling groups give no group to a tab without tiling or with a null one', () => {
  const plain = tab(1, undefined);
  assert.equal(TilingGroups.of(plain, [plain]), null);
  const cleared = tab(2, null);
  assert.equal(TilingGroups.of(cleared, [cleared]), null);
});

test('tiling groups are not plain when the members disagree on the layout', () => {
  const tabs = [tiled(1, 0, 'row'), tiled(2, 1, 'column')];
  assert.equal(TilingGroups.of(tabs[0] as chrome.tabs.Tab, tabs)?.plain, false);
});

test('tiling groups are not plain when indexes repeat or are not integers', () => {
  const repeated = [tiled(1, 0), tiled(2, 0)];
  assert.equal(TilingGroups.of(repeated[0] as chrome.tabs.Tab, repeated)?.plain, false);
  const broken = [tiled(1, 0), tiled(2, 1.5)];
  assert.equal(TilingGroups.of(broken[0] as chrome.tabs.Tab, broken)?.plain, false);
  const missing = [tiled(1, 0), tiled(2, undefined)];
  assert.equal(TilingGroups.of(missing[0] as chrome.tabs.Tab, missing)?.plain, false);
});

test('tiling groups ignore a tab left alone in its group', () => {
  const alone = tiled(1, 0);
  assert.equal(TilingGroups.of(alone, [alone, tab(2, null), tiled(3, 0, 'row', 'other')]), null);
});

test('tiling groups are plain when the window keeps the same direction or no tree', () => {
  const tabs = [tiled(1, 0, 'column'), tiled(2, 1, 'column')];
  const first = tabs[0] as chrome.tabs.Tab;
  const same = windowWith({ direction: 'column', first: 0, second: 1 });
  assert.equal(TilingGroups.of(first, tabs, same)?.plain, true);
  assert.equal(TilingGroups.of(first, tabs, '{"tiles":{}}')?.plain, true);
  assert.equal(TilingGroups.of(first, tabs, undefined)?.plain, true);
});

test('tiling groups are not plain when the window holds another direction', () => {
  const tabs = [tiled(1, 0), tiled(2, 1), tiled(3, 2)];
  const first = tabs[0] as chrome.tabs.Tab;
  const mixed = windowWith({ direction: 'row', first: 0, second: { direction: 'column', first: 1, second: 2 } });
  assert.equal(TilingGroups.of(first, tabs, mixed)?.plain, false);
});

test('tiling groups are not plain when the tree of the window cannot be read', () => {
  const tabs = [tiled(1, 0), tiled(2, 1)];
  const first = tabs[0] as chrome.tabs.Tab;
  assert.equal(TilingGroups.of(first, tabs, windowWith({ direction: 'row', first: 0, second: 'x' }))?.plain, false);
  assert.equal(TilingGroups.of(first, tabs, windowWith('nonsense'))?.plain, false);
  assert.equal(TilingGroups.of(first, tabs, 'not json')?.plain, false);
});
