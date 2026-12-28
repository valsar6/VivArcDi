import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../src/core/browser/bookmarks/BookmarkNode.js';
import type { SpaceEntry } from '../../../src/modules/workspacesync/SpaceEntry.js';
import { SpaceList } from '../../../src/modules/workspacesync/SpaceList.js';
import type { WritableChrome } from '../folders/fakes.js';
import { FOLDER, listIn, world } from './fakes.js';

const entry = (syncId: string, name: string): SpaceEntry => ({ syncId, name, icon: null, iconId: null });

const findFolder = (nodes: BookmarkNode[], title: string): BookmarkNode | undefined =>
  nodes.flatMap((node) => (node.title === title && node.children !== undefined ? [node] : (findFolder(node.children ?? [], title) ?? []))).at(0);

const listIds = (chrome: WritableChrome): string[] =>
  (findFolder(chrome.tree, FOLDER)?.children?.find((node) => node.title === 'Spaces')?.children ?? []).map(({ id }) => id);

const writesOf = (calls: string[]): string[] => calls.filter((call) => /^(create|update|remove|removeTree) /.test(call));

const movesOf = (calls: string[]): string[] => calls.filter((call) => call.startsWith('move '));

test('reorders the workspace list without new ids', async () => {
  const agreed = [entry('s-7', 'Casetta'), entry('s-8', 'Work')];
  const { pass, chrome } = world({
    workspaces: { work: 'Work', casetta: 'Casetta' },
    links: { work: 's-8', casetta: 's-7' },
    spaces: agreed,
    spaceBase: agreed,
  });
  const before = listIds(chrome);
  await pass.run();
  assert.deepEqual(listIn(chrome).map(({ syncId }) => syncId), ['s-8', 's-7']);
  assert.deepEqual([...listIds(chrome)].sort(), [...before].sort());
  assert.deepEqual(movesOf(chrome.calls), ['move 611 60 0']);
  assert.deepEqual(writesOf(chrome.calls), []);
});

test('keeps the list ids after creating a workspace', async () => {
  const { pass, chrome, creator } = world({
    workspaces: { '7': 'Casetta' },
    links: { '7': 's-7' },
    spaces: [entry('s-x', 'Work'), entry('s-7', 'Casetta')],
  });
  const before = listIds(chrome);
  await pass.run();
  assert.deepEqual(creator.calls, ['Work']);
  assert.deepEqual(listIn(chrome).map(({ name }) => name), ['Work', 'Casetta']);
  assert.deepEqual([...listIds(chrome)].sort(), [...before].sort());
  const writes = chrome.calls.length;
  await pass.run();
  assert.deepEqual(listIn(chrome).map(({ name }) => name), ['Casetta', 'Work']);
  assert.deepEqual([...listIds(chrome)].sort(), [...before].sort());
  assert.deepEqual(movesOf(chrome.calls.slice(writes)), ['move 611 60 0']);
  assert.deepEqual(writesOf(chrome.calls.slice(writes)), []);
});

test('adds one workspace at the end of the list and touches no other', async () => {
  const { chrome } = world({ spaces: [entry('s-7', 'Casetta')] });
  await new SpaceList(chrome.reader, chrome.writer, FOLDER).append(entry('s-8', 'Work'));
  assert.deepEqual(listIn(chrome), [entry('s-7', 'Casetta'), entry('s-8', 'Work')]);
  assert.deepEqual(writesOf(chrome.calls).map((call) => call.split(' ')[0]), ['create', 'update']);
});
