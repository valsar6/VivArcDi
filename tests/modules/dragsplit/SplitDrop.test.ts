import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BrowserTabs } from '../../../src/core/browser/BrowserTabs.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SavedPageTab } from '../../../src/modules/dragsplit/SavedPageTab.js';
import type { SavedPage } from '../../../src/modules/dragsplit/SavedPageTab.js';
import { SplitDrop } from '../../../src/modules/dragsplit/SplitDrop.js';
import { SplitState } from '../../../src/modules/dragsplit/SplitState.js';
import type { Edge } from '../../../src/modules/dragsplit/PageEdges.js';
import { SPLIT_FAILED_TEXT } from '../../../src/shared/linkmenu/SplitView.js';
import { TabTiler } from '../../../src/shared/tabs/TabTiler.js';
import { SilentSink } from '../../loader/fakes.js';
import { bookmarkAt, FakeWindowTabs, tab, tilingOf } from './fakes.js';
import type { TabInit } from './fakes.js';

const LINK: SavedPage = { kind: 'link', id: 'b1' };
const TILE: SavedPage = { kind: 'tile', id: 'f1' };
const ADDRESS = 'https://secret.example/private-path';
const TITLE = 'A private title';

interface Setup {
  fake: FakeWindowTabs;
  sink: SilentSink;
  notices: Array<[string, string | undefined]>;
  drop: SplitDrop;
}

function inGroup(id: string, index: number, layout: 'row' | 'column' = 'row'): Pick<TabInit, 'tiling'> {
  return { tiling: { id, index, layout } };
}

function setUp(tabs: chrome.tabs.Tab[], windowData?: string): Setup {
  const fake = new FakeWindowTabs(tabs);
  const api = fake as unknown as BrowserTabs;
  const sink = new SilentSink();
  const logger = new Logger('test', sink);
  const notices: Setup['notices'] = [];
  const saved = new SavedPageTab({
    tabs: api,
    shown: (): string | null => null,
    bookmarks: { get: bookmarkAt(ADDRESS) },
    logger,
  });
  const drop = new SplitDrop({
    state: new SplitState({ tabs: api, runtime: { currentWindowData: async (): Promise<string | undefined> => windowData }, saved }),
    saved,
    tiler: new TabTiler(api, () => 'new-group'),
    tabs: api,
    notices: { show: (text: string, kind?: string): number => notices.push([text, kind]) },
    logger,
  });
  return { fake, sink, notices, drop };
}

const indexes = (fake: FakeWindowTabs, ids: number[]): Array<number | undefined> => ids.map((id) => tilingOf(fake.find(id))?.index);
const activeId = (fake: FakeWindowTabs): number | undefined => fake.tabs.find((candidate) => candidate.active)?.id;
const writes = (fake: FakeWindowTabs): string[] => fake.calls.filter((call) => call.startsWith('update') || call === 'create');

async function dropped(page: SavedPage, edge: Edge, tabs: chrome.tabs.Tab[]): Promise<Setup> {
  const setup = setUp(tabs);
  await setup.drop.run(page, edge);
  return setup;
}

test('a link or tile joins a split at the end where it is dropped', async () => {
  const link = await dropped(LINK, 'left', [tab(1, { active: true }), tab(2, { bookmarkId: 'b1' })]);
  assert.deepEqual(indexes(link.fake, [2, 1]), [0, 1]);
  assert.equal(tilingOf(link.fake.find(2))?.layout, 'row');
  assert.equal(tilingOf(link.fake.find(1))?.id, tilingOf(link.fake.find(2))?.id);
  assert.equal(activeId(link.fake), 2);

  const tile = await dropped(TILE, 'bottom', [tab(1, { active: true }), tab(3, { favoriteId: 'f1' })]);
  assert.deepEqual(indexes(tile.fake, [1, 3]), [0, 1]);
  assert.equal(tilingOf(tile.fake.find(3))?.layout, 'column');
  assert.equal(activeId(tile.fake), 3);

  const members = (): chrome.tabs.Tab[] => [
    tab(1, { active: true, ...inGroup('g', 0) }),
    tab(2, inGroup('g', 1)),
    tab(3, { bookmarkId: 'b1' }),
  ];
  const after = await dropped(LINK, 'right', members());
  assert.deepEqual(indexes(after.fake, [1, 2, 3]), [0, 1, 2]);
  assert.equal(tilingOf(after.fake.find(3))?.id, 'g');
  assert.equal(activeId(after.fake), 3);
  const before = await dropped(LINK, 'left', members());
  assert.deepEqual(indexes(before.fake, [3, 1, 2]), [0, 1, 2]);
  assert.equal(tilingOf(before.fake.find(3))?.id, 'g');
  assert.ok(before.fake.calls.lastIndexOf('update 3 vivExtData') > before.fake.calls.lastIndexOf('update 2 vivExtData'));
});

test('a page leaves its split before it joins another', async () => {
  const { fake } = await dropped(LINK, 'right', [
    tab(1, { active: true }),
    tab(2, { bookmarkId: 'b1', ...inGroup('old', 0) }),
    tab(3, inGroup('old', 1)),
    tab(4, inGroup('old', 2)),
  ]);
  assert.equal(fake.calls.filter((call) => call.startsWith('update'))[0], 'update 2 vivExtData');
  assert.deepEqual(indexes(fake, [3, 4]), [0, 1]);
  assert.equal(tilingOf(fake.find(3))?.id, 'old');
  assert.equal(tilingOf(fake.find(4))?.id, 'old');
  assert.deepEqual(indexes(fake, [1, 2]), [0, 1]);
  assert.equal(tilingOf(fake.find(2))?.id, 'new-group');
  assert.equal(activeId(fake), 2);
});

test('a tab that leaves a split of two takes the other one out of the split', async () => {
  const { fake } = await dropped(TILE, 'left', [
    tab(1, { active: true }),
    tab(2, { favoriteId: 'f1', ...inGroup('old', 0, 'column') }),
    tab(3, inGroup('old', 1, 'column')),
  ]);
  assert.equal(tilingOf(fake.find(3)), null);
  assert.deepEqual(indexes(fake, [2, 1]), [0, 1]);
  assert.equal(tilingOf(fake.find(2))?.layout, 'row');
});

test('a link with no tab tiles the page that was on screen before the drop', async () => {
  const { fake } = await dropped(LINK, 'left', [tab(1, { active: true }), tab(2)]);
  assert.deepEqual(fake.creates, [{ url: ADDRESS, active: true }]);
  assert.equal(tilingOf(fake.find(100))?.index, 0);
  assert.equal(tilingOf(fake.find(1))?.index, 1);
  assert.equal(tilingOf(fake.find(2)), null);
  assert.equal(activeId(fake), 100);
});

test('a tile with no tab opens pinned and tiles with the page that was on screen', async () => {
  const { fake } = await dropped(TILE, 'right', [tab(1, { active: true })]);
  assert.equal(fake.find(100)?.pinned, true);
  assert.deepEqual(indexes(fake, [1, 100]), [0, 1]);
  assert.equal(activeId(fake), 100);
});

test('a drop on an edge that is no longer allowed changes no tab', async () => {
  const { fake, notices } = await dropped(LINK, 'right', [
    tab(1, { active: true, ...inGroup('g', 0) }),
    tab(2, inGroup('g', 1)),
    tab(3, inGroup('g', 2)),
    tab(4, inGroup('g', 3)),
    tab(5, { bookmarkId: 'b1' }),
  ]);
  assert.deepEqual(writes(fake), []);
  assert.equal(fake.calls.some((call) => call.startsWith('activate')), false);
  assert.deepEqual(notices, []);
});

test('a failed tiling is logged, shown and undone, without titles or addresses', async () => {
  const setup = setUp([tab(1, { active: true, url: ADDRESS, title: TITLE }), tab(2, { bookmarkId: 'b1', url: ADDRESS, title: TITLE })]);
  let failures = 1;
  setup.fake.fails = (method, id): boolean => method === 'update' && id === 1 && failures-- > 0;
  await setup.drop.run(LINK, 'left');
  assert.deepEqual(setup.notices, [[SPLIT_FAILED_TEXT, 'error']]);
  assert.equal(setup.sink.lines.filter((line) => line[0] === 'warn').length, 1);
  assert.equal(JSON.stringify(setup.sink.lines).includes('private'), false);
  assert.equal(tilingOf(setup.fake.find(2)), null);
  assert.equal(setup.fake.calls.some((call) => call.startsWith('activate')), false);
});

test('a failed join takes out only the joining tab and keeps the split on screen', async () => {
  const setup = setUp([
    tab(1, { active: true, ...inGroup('g', 0) }),
    tab(2, inGroup('g', 1)),
    tab(3, { bookmarkId: 'b1' }),
  ]);
  let failures = 1;
  setup.fake.fails = (method, id): boolean => method === 'update' && id === 3 && failures-- > 0;
  await setup.drop.run(LINK, 'right');
  assert.deepEqual(setup.notices, [[SPLIT_FAILED_TEXT, 'error']]);
  assert.equal(tilingOf(setup.fake.find(3)), null);
  assert.deepEqual(indexes(setup.fake, [1, 2]), [0, 1]);
  assert.equal(tilingOf(setup.fake.find(1))?.id, 'g');
  assert.equal(tilingOf(setup.fake.find(2))?.id, 'g');
});

test('a failure to open the page is shown and changes no tab', async () => {
  const setup = setUp([tab(1, { active: true })]);
  setup.fake.fails = (method): boolean => method === 'create';
  await setup.drop.run(LINK, 'left');
  assert.deepEqual(setup.notices, [[SPLIT_FAILED_TEXT, 'error']]);
  assert.deepEqual(writes(setup.fake), ['create']);
});
