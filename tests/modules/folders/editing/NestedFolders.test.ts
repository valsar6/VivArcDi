import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../../src/core/browser/bookmarks/BookmarkNode.js';
import type { ToastKind } from '../../../../src/core/dom/Toast.js';
import { NestedFolders } from '../../../../src/modules/folders/editing/NestedFolders.js';
import { CreatedLinks } from '../../../../src/modules/folders/favoritelinks/CreatedLinks.js';
import { WorkspaceFavorites } from '../../../../src/modules/folders/favoritelinks/WorkspaceFavorites.js';
import { TabLinks } from '../../../../src/modules/folders/links/TabLinks.js';
import { MemoryStorage, silentLogger } from '../../reopen/fakes.js';
import { FolderTabs, WritableChrome, bookmarkTree, folder, link } from '../fakes.js';

const TREE = (): BookmarkNode[] =>
  bookmarkTree([
    folder('30', 'VivArcDi', [
      folder('31', 'Casetta', [folder('32', 'Hobbies', [link('33', 'Chess', 'https://chess.com/'), folder('34', 'Nix', [link('35', 'Manual', 'https://nixos.org/manual')])]), link('36', 'Mine', 'https://mine.example/')]),
    ]),
  ]);

function setup(): { chrome: WritableChrome; nested: NestedFolders; steps: string[]; toasts: Array<[string, ToastKind | undefined]> } {
  const chrome = new WritableChrome(TREE());
  const steps: string[] = [];
  const toasts: Array<[string, ToastKind | undefined]> = [];
  const favorites = new WorkspaceFavorites({
    writer: chrome.writer,
    links: new TabLinks(new FolderTabs([])),
    created: new CreatedLinks(new MemoryStorage()),
    root: (): string[] => ['VivArcDi', 'Casetta'],
    logger: silentLogger(),
  });
  const nested = new NestedFolders({
    favorites,
    openFolders: { open: (id): void => void steps.push(`open ${id}`) },
    redraw: (): void => void steps.push('redraw'),
    view: { edit: (id): void => void steps.push(`edit ${id}`) },
    notify: (text, kind): void => void toasts.push([text, kind]),
  });
  return { chrome, nested, steps, toasts };
}

const find = (nodes: BookmarkNode[], id: string): BookmarkNode | undefined => nodes.flatMap((node) => (node.id === id ? [node] : find(node.children ?? [], id) ?? [])).at(0);
const titlesIn = (chrome: WritableChrome, id: string): string[] => find(chrome.tree, id)?.children?.map((child) => child.title) ?? [];

test('creates a nested folder as the last child of the folder', async () => {
  const { chrome, nested } = setup();
  await nested.create('32');
  assert.deepEqual(titlesIn(chrome, '32'), ['Chess', 'Nix', 'Untitled']);
  await nested.create('34');
  assert.deepEqual(titlesIn(chrome, '34'), ['Manual', 'Untitled']);
  assert.deepEqual(titlesIn(chrome, '31'), ['Hobbies', 'Mine']);
});

test('opens the parent and edits the name of a new nested folder', async () => {
  const { chrome, nested, steps, toasts } = setup();
  await nested.create('34');
  const created = find(chrome.tree, '34')?.children?.at(-1);
  assert.equal(created?.title, 'Untitled');
  assert.deepEqual(steps, ['open 34', 'redraw', `edit ${created?.id}`]);
  assert.deepEqual(toasts, []);
});

test('keeps the rows when a nested folder cannot be created', async () => {
  const { chrome, nested, steps, toasts } = setup();
  chrome.failing.add('create');
  await nested.create('32');
  assert.deepEqual(titlesIn(chrome, '32'), ['Chess', 'Nix']);
  assert.deepEqual(steps, []);
  assert.deepEqual(toasts, [['Could not create the folder', 'error']]);
});
