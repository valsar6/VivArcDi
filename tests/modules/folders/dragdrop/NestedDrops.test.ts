import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../../src/core/browser/bookmarks/BookmarkNode.js';
import { DropTargets } from '../../../../src/modules/folders/dragdrop/DropTargets.js';
import { OpeningFavorites } from '../../../../src/modules/folders/dragdrop/OpeningFavorites.js';
import { OpenFolders } from '../../../../src/modules/folders/tree/OpenFolders.js';
import { TabDrops } from '../../../../src/modules/folders/dragdrop/TabDrops.js';
import { CreatedLinks } from '../../../../src/modules/folders/favoritelinks/CreatedLinks.js';
import { WorkspaceFavorites } from '../../../../src/modules/folders/favoritelinks/WorkspaceFavorites.js';
import { TabLinks } from '../../../../src/modules/folders/links/TabLinks.js';
import { FolderRows } from '../../../../src/modules/folders/view/FolderRows.js';
import { FolderTree } from '../../../../src/shared/links/FolderTree.js';
import { DomDocument, asElement } from '../../../core/dom.js';
import { MemoryStorage, silentLogger } from '../../reopen/fakes.js';
import { FolderTabs, WritableChrome, bookmarkTree, folder, link } from '../fakes.js';

const PAGE = 'https://example.com/page';
const ROOT = [folder('32', 'Hobbies', [link('33', 'Chess', 'https://chess.com/'), folder('34', 'Nix', [link('35', 'Manual', 'https://nixos.org/manual')])])];
const ROW_HEIGHT = 30;

const find = (nodes: BookmarkNode[], id: string): BookmarkNode | undefined => nodes.flatMap((node) => (node.id === id ? [node] : find(node.children ?? [], id) ?? [])).at(0);

function nestedRowTarget(): ReturnType<DropTargets['at']> {
  const dom = new DomDocument();
  const section = dom.createElement('div');
  const header = dom.createElement('div');
  header.rect = { left: 0, right: 200, top: -40, bottom: -10 };
  [['32', 0], ['34', 1]].forEach(([id, depth], index) => {
    const row = dom.createElement('div');
    row.setAttribute('data-vivarcdi-folder-id', String(id));
    row.setAttribute('data-vivarcdi-depth', String(depth));
    row.rect = { left: 0, right: 200, top: index * ROW_HEIGHT, bottom: (index + 1) * ROW_HEIGHT };
    section.append(row);
  });
  section.rect = { left: 0, right: 200, top: 0, bottom: 2 * ROW_HEIGHT };
  return new DropTargets(() => asElement(section), () => asElement(header)).at(50, ROW_HEIGHT + ROW_HEIGHT / 2);
}

test('drops a tab on a nested folder and opens it', async () => {
  const target = nestedRowTarget();
  assert.deepEqual(target, { kind: 'folder', id: '34' });
  const chrome = new WritableChrome(bookmarkTree([folder('30', 'VivArcDi', [folder('31', 'Casetta', ROOT)])]));
  const tabs = new FolderTabs([{ id: 1, url: PAGE, title: 'A page' }]);
  const favorites = new WorkspaceFavorites({ writer: chrome.writer, links: new TabLinks(tabs), created: new CreatedLinks(new MemoryStorage()), root: (): string[] => ['VivArcDi', 'Casetta'], logger: silentLogger() });
  const openFolders = new OpenFolders(new MemoryStorage(), silentLogger());
  openFolders.load();
  const redraws: string[] = [];
  const opening = new OpeningFavorites({ favorites, openFolders, redraw: (): void => void redraws.push('redraw') });
  await new TabDrops({ tabs, favorites: opening, indexBefore: (): undefined => undefined, logger: silentLogger() }).drop(1, target);
  assert.deepEqual(find(chrome.tree, '34')?.children?.map((child) => child.title), ['Manual', 'A page']);
  assert.equal(openFolders.has('34'), true);
  assert.deepEqual(redraws, ['redraw']);
  const tree = FolderTree.build(find(chrome.tree, '31')?.children ?? [], 3);
  const rows = FolderRows.build(tree, { isOpen: (id) => openFolders.has(id) || id === '32', tabFor: (entry) => (entry.id === '500' ? { tabId: 1, title: 'A page', key: entry.key, favIconUrl: undefined, active: false, unloaded: false } : undefined) });
  assert.deepEqual(rows.map((row) => `${row.depth}:${row.title}`), ['0:Hobbies', '1:Chess', '1:Nix', '2:Manual', '2:A page']);
});

test('leaves the folder closed when the drop writes nothing', async () => {
  const chrome = new WritableChrome(bookmarkTree([folder('30', 'VivArcDi', [folder('31', 'Casetta', ROOT)])]));
  const tabs = new FolderTabs([{ id: 1, url: PAGE, title: 'A page' }]);
  const favorites = new WorkspaceFavorites({ writer: chrome.writer, links: new TabLinks(tabs), created: new CreatedLinks(new MemoryStorage()), root: (): string[] => ['VivArcDi', 'Casetta'], logger: silentLogger() });
  const openFolders = new OpenFolders(new MemoryStorage(), silentLogger());
  openFolders.load();
  chrome.failing.add('create');
  const opening = new OpeningFavorites({ favorites, openFolders, redraw: (): void => undefined });
  await new TabDrops({ tabs, favorites: opening, indexBefore: (): undefined => undefined, logger: silentLogger() }).drop(1, { kind: 'folder', id: '34' });
  assert.equal(openFolders.has('34'), false);
});
