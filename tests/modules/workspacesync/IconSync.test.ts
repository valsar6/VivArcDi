import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import { LabelKeys, LinkLabels } from '../../../src/core/browser/LinkLabels.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { LabelSync } from '../../../src/modules/workspacesync/LabelSync.js';
import { WorkspaceSettings } from '../../../src/modules/workspacesync/WorkspaceSettings.js';
import { folder, link } from '../folders/fakes.js';
import { pinnedTab, world } from './fakes.js';
import type { World } from './fakes.js';

const KEY = 'icon:uuid:f-11';

interface Setup {
  setup: World;
  labels: LinkLabels;
  settings: WorkspaceSettings;
  sync: LabelSync;
}

const nodeOf = (nodes: BookmarkNode[], id: string): BookmarkNode | undefined =>
  nodes.flatMap((node) => (node.id === id ? [node] : (nodeOf(node.children ?? [], id) ?? []))).at(0);

const withUuid = (node: BookmarkNode, uuid: string): BookmarkNode => ({ ...node, uuid });

function setupOf(): Setup {
  const setup = world({ tabs: [pinnedTab(1, 'mail')] });
  setup.chrome.tree.push(
    folder('70', 'VivArcDi', [
      folder('71', 'Casetta', [
        withUuid(folder('11', 'Outer', [withUuid(folder('15', 'Inner'), 'f-15')]), 'f-11'),
        withUuid(link('12', 'row', 'https://row.example/'), 'u-12'),
        folder('13', 'NoUuid'),
      ]),
    ]),
    folder('72', 'Favorites', [withUuid(folder('21', 'Tiles'), 'f-21')]),
    folder('74', 'Elsewhere', [withUuid(folder('31', 'Away'), 'f-31')]),
  );
  const logger = new Logger('test', setup.sink);
  const labels = LinkLabels.of(setup.storage, logger);
  const settings = new WorkspaceSettings(setup.store, logger);
  const sync = new LabelSync({ labels, settings, bookmarks: setup.chrome.reader, tabs: setup.tabs, names: setup.names, folders: { base: ['VivArcDi'], favorites: ['Favorites'] }, logger });
  sync.start();
  return { setup, labels, settings, sync };
}

test('carries the icon of a folder through the sync by uuid', async () => {
  const { labels, settings, sync } = setupOf();
  await labels.set(LabelKeys.bookmark('11'), { icon: { symbol: 'star' } });
  await labels.set(LabelKeys.bookmark('15'), { icon: { symbol: 'moon' } });
  await sync.settled();
  assert.deepEqual(await settings.get('Casetta', KEY), { v: 1, symbol: 'star' });
  assert.deepEqual(await settings.get('Casetta', 'icon:uuid:f-15'), { v: 1, symbol: 'moon' });
  await labels.set(LabelKeys.bookmark('11'), { icon: null });
  await sync.settled();
  assert.equal(await settings.get('Casetta', KEY), null);
  await settings.set('Casetta', 'icon:uuid:f-15', { v: 1, symbol: 'bolt' });
  await settings.set(null, 'icon:uuid:f-21', { v: 1, symbol: 'heart' });
  await sync.apply();
  assert.deepEqual(labels.get(LabelKeys.bookmark('15'))?.icon, { symbol: 'bolt' });
  assert.deepEqual(labels.get(LabelKeys.bookmark('21'))?.icon, { symbol: 'heart' });
});

test('stores and syncs a sea symbol like any other', async () => {
  const { labels, settings, sync } = setupOf();
  await labels.set(LabelKeys.bookmark('11'), { icon: { symbol: 'anchor' } });
  await sync.settled();
  assert.deepEqual(await settings.get('Casetta', KEY), { v: 1, symbol: 'anchor' });
  await settings.set('Casetta', 'icon:uuid:f-15', { v: 1, symbol: 'treasure-map' });
  await sync.apply();
  assert.deepEqual(labels.get(LabelKeys.bookmark('15'))?.icon, { symbol: 'treasure-map' });
});

test('removes the icon of a folder when the store holds null', async () => {
  const { labels, settings, sync } = setupOf();
  await labels.set(LabelKeys.bookmark('11'), { name: 'Keep', icon: { symbol: 'star' } });
  await sync.settled();
  await settings.set('Casetta', KEY, null);
  await sync.apply();
  assert.deepEqual(labels.get(LabelKeys.bookmark('11')), { name: 'Keep' });
});

test('does not write back an icon applied by the sync', async () => {
  const { setup, labels, settings, sync } = setupOf();
  await settings.set('Casetta', KEY, { v: 1, symbol: 'star' });
  const before = setup.chrome.calls.filter((call) => call.startsWith('update')).length;
  await sync.apply();
  await sync.settled();
  assert.deepEqual(labels.get(LabelKeys.bookmark('11'))?.icon, { symbol: 'star' });
  assert.equal(setup.chrome.calls.filter((call) => call.startsWith('update')).length, before);
});

test('keeps a value it cannot read', async () => {
  const { labels, settings, sync } = setupOf();
  const values = [{ v: 2, symbol: 'star' }, { v: 1, emoji: '📧' }, { v: 1, symbol: 3 }, 'star', [], { symbol: 'star' }];
  for (const value of values) {
    await settings.set('Casetta', KEY, value);
    await sync.apply();
    assert.equal(labels.get(LabelKeys.bookmark('11')), undefined);
    assert.deepEqual(await settings.get('Casetta', KEY), value);
  }
  assert.deepEqual(await settings.get('Casetta', KEY), { symbol: 'star' });
});

test('keeps a symbol this version does not know in the label and in the store', async () => {
  const { labels, settings, sync } = setupOf();
  await settings.set('Casetta', KEY, { v: 1, symbol: 'future' });
  await sync.apply();
  await sync.settled();
  assert.deepEqual(labels.get(LabelKeys.bookmark('11'))?.icon, { symbol: 'future' });
  assert.deepEqual(await settings.get('Casetta', KEY), { v: 1, symbol: 'future' });
});

test('syncs only the icons of folders, in the areas of the workspaces', async () => {
  const { labels, settings, sync } = setupOf();
  await labels.set(LabelKeys.bookmark('12'), { icon: { symbol: 'star' } });
  await labels.set(LabelKeys.bookmark('31'), { icon: { symbol: 'star' } });
  await labels.set(LabelKeys.bookmark('13'), { icon: { symbol: 'star' } });
  await sync.settled();
  assert.deepEqual(await settings.all('Casetta'), {});
  await settings.set('Casetta', 'icon:uuid:u-12', { v: 1, symbol: 'moon' });
  await settings.set(null, KEY, { v: 1, symbol: 'moon' });
  await sync.apply();
  assert.deepEqual(labels.get(LabelKeys.bookmark('12'))?.icon, { symbol: 'star' });
  assert.equal(labels.get(LabelKeys.bookmark('11')), undefined);
});

test('writes the icon of a folder without a uuid at the next pass', async () => {
  const { setup, labels, settings, sync } = setupOf();
  await labels.set(LabelKeys.bookmark('13'), { icon: { symbol: 'star' } });
  await sync.settled();
  const node = nodeOf(setup.chrome.tree, '13') as BookmarkNode;
  node.uuid = 'f-13';
  await sync.apply();
  assert.deepEqual(await settings.get('Casetta', 'icon:uuid:f-13'), { v: 1, symbol: 'star' });
});

test('logs once when the icon cannot be written', async () => {
  const failing = { all: async (): Promise<Record<string, unknown>> => ({}), set: async (): Promise<void> => Promise.reject(new Error('no store')) };
  const { setup, labels } = setupOf();
  const sync = new LabelSync({ labels, settings: failing, bookmarks: setup.chrome.reader, tabs: setup.tabs, names: setup.names, folders: { base: ['VivArcDi'], favorites: ['Favorites'] }, logger: new Logger('test', setup.sink) });
  sync.start();
  await labels.set(LabelKeys.bookmark('11'), { icon: { symbol: 'star' } });
  await labels.set(LabelKeys.bookmark('15'), { icon: { symbol: 'moon' } });
  await sync.settled();
  assert.equal(setup.sink.warnings.length, 1);
});
