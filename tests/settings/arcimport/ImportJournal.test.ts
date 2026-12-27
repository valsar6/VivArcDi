import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import { EXAMPLE, TREE, outline, world } from './fakes.js';

const sidebar = ArcSidebarReader.read(EXAMPLE);
const ALL = { favorites: true, spaces: new Set([0, 1]), openTabs: false };
const nothing = (): void => undefined;

const idOf = (nodes: BookmarkNode[], title: string): string => {
  const find = (list: BookmarkNode[]): string | undefined => list.map((node) => (node.title === title ? node.id : find(node.children ?? []))).find((id) => id !== undefined);
  return find(nodes) ?? '';
};

test('undo removes only what the import added', async () => {
  const { importing, chrome } = world();
  await importing.run(sidebar, ALL, nothing);
  await chrome.writer.update(idOf(chrome.tree, 'Calendar'), 'My calendar');
  await chrome.writer.create({ parentId: idOf(chrome.tree, 'Hotels'), title: 'Added later', url: 'https://later.example/' });
  await importing.undo();
  assert.deepEqual(outline(chrome, 'Favorites'), ['My mail https://mail.example/', 'My calendar https://calendar.example/']);
  assert.deepEqual(outline(chrome, 'VivArcDi'), ['Home/', '  Trips/', '    Mine https://mine.example/', '    Hotels/', '      Added later https://later.example/']);
  assert.equal(importing.undoable, false);
  assert.equal(await importing.undo(), 0);
});

test('undo gives back the bookmarks as they were and never removes a whole folder', async () => {
  const { importing, chrome } = world();
  await importing.run(sidebar, ALL, nothing);
  assert.equal(await importing.undo(), 10);
  assert.deepEqual(JSON.parse(JSON.stringify(chrome.tree)), TREE);
  assert.equal(chrome.calls.some((call) => call.startsWith('removeTree')), false);
});

test('undo goes on after a refused removal', async () => {
  const { importing, chrome } = world();
  await importing.run(sidebar, ALL, nothing);
  chrome.failing.add('remove');
  await assert.rejects(importing.undo());
  assert.equal(importing.undoable, true);
  chrome.failing.clear();
  await importing.undo();
  assert.deepEqual(JSON.parse(JSON.stringify(chrome.tree)), TREE);
});
