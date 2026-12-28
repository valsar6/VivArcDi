import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ArcNode } from '../../../src/settings/arcimport/ArcSidebar.js';
import { ArcFormatError, ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import { EXAMPLE, holder, list, sidebarFile, space, split, tab } from './fakes.js';

const names = (nodes: readonly ArcNode[]): unknown[] => nodes.map((node) => (node.kind === 'link' ? node.title : { [node.title]: names(node.children) }));

test('keeps the order, nesting and names of an Arc space', () => {
  const { spaces } = ArcSidebarReader.read(EXAMPLE);
  assert.deepEqual(spaces.map(({ name }) => name), ['Home', 'Work']);
  assert.deepEqual(names(spaces[0]?.pinned ?? []), ['Page news', { Trips: ['Rome', { Hotels: ['Inn'] }] }]);
});

test('tells pinned items from open tabs in either order', () => {
  const items = [holder('p', 'a'), holder('o', 'b'), tab('a', 'https://a.example/', 'A'), tab('b', 'https://b.example/', 'B')];
  const orders: unknown[][] = [
    [{ pinned: {} }, 'p', { unpinned: {} }, 'o'],
    [{ unpinned: {} }, 'o', { pinned: {} }, 'p'],
    [{ unpinned: {} }, 'o', 'p'],
    ['o', { pinned: {} }, 'p'],
    ['p', 'o'],
  ];
  for (const newContainerIDs of orders) {
    const [only] = ArcSidebarReader.read(sidebarFile(items, [{ title: 'S', newContainerIDs }])).spaces;
    assert.deepEqual([names(only?.pinned ?? []), names(only?.open ?? [])], [['A'], ['B']], JSON.stringify(newContainerIDs));
  }
});

test('turns a split view into a folder of its links', () => {
  const work = ArcSidebarReader.read(EXAMPLE).spaces[1];
  assert.deepEqual(names(work?.pinned ?? []), [{ 'Code + Docs': ['Code', 'Docs'] }, 'Boost']);
  const empty = ArcSidebarReader.read(sidebarFile([holder('p', 's'), holder('o'), split('s')], [space('S', 'p', 'o')]));
  assert.deepEqual(empty.spaces[0]?.pinned, []);
});

test('reads the items inside an unknown item', () => {
  const items = [holder('p', 'x', 'gone', 'last'), holder('o'), { id: 'x', childrenIds: ['a'], data: { easel: {} } }, tab('a', 'https://a.example/', 'A'), list('last', '')];
  assert.deepEqual(names(ArcSidebarReader.read(sidebarFile(items, [space('S', 'p', 'o')])).spaces[0]?.pinned ?? []), ['A', { Untitled: [] }]);
});

test('reads a file whose folders refer to each other', () => {
  const items = [holder('p', 'a'), holder('o'), list('a', 'A', 'b'), list('b', 'B', 'a')];
  assert.deepEqual(names(ArcSidebarReader.read(sidebarFile(items, [space('S', 'p', 'o')])).spaces[0]?.pinned ?? []), [{ A: [{ B: [] }] }]);
});

test('refuses a text that is not JSON or holds no spaces', () => {
  for (const text of ['', 'not json', 'null', '[]', '{}', '{"sidebar":{"containers":[{"spaces":[]}]}}', '{"sidebar":{"containers":[{"spaces":["id",{"title":"S"}]}]}}']) {
    assert.throws(() => ArcSidebarReader.read(text), ArcFormatError, text);
  }
});
