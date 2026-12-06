import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../../src/core/browser/bookmarks/BookmarkNode.js';
import { BookmarkCopier } from '../../../../src/shared/linkmenu/BookmarkCopier.js';
import type { ToastKind } from '../../../../src/core/dom/Toast.js';
import { LabelKeys, LinkLabels } from '../../../../src/core/browser/LinkLabels.js';
import { FolderDuplication } from '../../../../src/modules/folders/editing/FolderDuplication.js';
import { MemoryStorage, silentLogger } from '../../reopen/fakes.js';
import { WritableChrome, folder, link } from '../fakes.js';

const tree = (): BookmarkNode[] => [
  folder('0', '', [folder('1', 'Bar', [folder('9', 'First'), folder('10', 'Hobbies', [link('11', 'A', 'https://a.example/'), folder('12', 'Deep', [link('13', 'B', 'https://b.example/')])]), link('14', 'C', 'https://c.example/')])]),
];

function setup(): { chrome: WritableChrome; toasts: Array<[string, ToastKind | undefined]>; duplication: FolderDuplication; labels: LinkLabels } {
  const chrome = new WritableChrome(tree());
  const toasts: Array<[string, ToastKind | undefined]> = [];
  const writer = chrome.writer;
  const labels = LinkLabels.of(new MemoryStorage(), silentLogger());
  const duplication = new FolderDuplication({ writer, copier: new BookmarkCopier(writer), labels, notify: (text, kind): void => void toasts.push([text, kind]), logger: silentLogger() });
  return { chrome, toasts, duplication, labels };
}

const titles = (nodes: BookmarkNode[] | undefined): string[] => (nodes ?? []).map((node) => node.title);

const barOf = (chrome: WritableChrome): BookmarkNode[] => chrome.tree[0]?.children?.[0]?.children ?? [];

test('duplicates a folder right below it', async () => {
  const { chrome, toasts, duplication } = setup();
  await duplication.duplicate('10');
  const bar = barOf(chrome);
  const copy = bar[2] as BookmarkNode;
  assert.deepEqual(titles(bar), ['First', 'Hobbies', 'Hobbies', 'C']);
  assert.equal(bar[1]?.id, '10');
  assert.notEqual(copy.id, '10');
  assert.deepEqual(titles(copy.children), ['A', 'Deep']);
  assert.deepEqual(titles(copy.children?.[1]?.children), ['B']);
  assert.deepEqual(toasts, []);
});

test('keeps the original when duplicating a folder fails', async () => {
  const { chrome, toasts, duplication } = setup();
  chrome.failing.add('create');
  await duplication.duplicate('10');
  assert.deepEqual(barOf(chrome).map((child) => child.id), ['9', '10', '14']);
  assert.deepEqual(toasts, [['Could not duplicate "Hobbies"', 'error']]);
});

test('copies the icons of a folder when it is duplicated', async () => {
  const { chrome, toasts, duplication, labels } = setup();
  await labels.set(LabelKeys.bookmark('10'), { name: 'Mine', icon: { symbol: 'star' } });
  await labels.set(LabelKeys.bookmark('12'), { icon: { symbol: 'moon' } });
  await labels.set(LabelKeys.bookmark('11'), { icon: { symbol: 'bolt' } });
  await duplication.duplicate('10');
  const copy = barOf(chrome)[2] as BookmarkNode;
  const deep = copy.children?.[1] as BookmarkNode;
  assert.deepEqual(labels.get(LabelKeys.bookmark(copy.id)), { name: 'Mine', icon: { symbol: 'star' } });
  assert.deepEqual(labels.get(LabelKeys.bookmark(deep.id)), { icon: { symbol: 'moon' } });
  assert.equal(labels.get(LabelKeys.bookmark(copy.children?.[0]?.id ?? '')), undefined);
  assert.deepEqual(labels.get(LabelKeys.bookmark('10')), { name: 'Mine', icon: { symbol: 'star' } });
  assert.deepEqual(toasts, []);
});

test('leaves a copy without a label when the folder had none', async () => {
  const { chrome, duplication, labels } = setup();
  await duplication.duplicate('10');
  assert.deepEqual([...labels.all().keys()], []);
  assert.equal(barOf(chrome).length, 4);
});
