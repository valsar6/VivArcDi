import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BookmarkNode } from '../../../../src/core/browser/bookmarks/BookmarkNode.js';
import { LabelKeys, LinkLabels } from '../../../../src/core/browser/LinkLabels.js';
import { Logger } from '../../../../src/core/support/Logger.js';
import { FolderLabelSweep } from '../../../../src/modules/folders/editing/FolderLabelSweep.js';
import { MemoryStorage, silentLogger } from '../../reopen/fakes.js';
import { folder, link } from '../fakes.js';

const TREE: BookmarkNode[] = [
  folder('0', '', [
    folder('1', 'Bar', [folder('10', 'Hobbies', [folder('12', 'Nix', [link('13', 'Manual', 'https://nixos.org/manual')])])]),
    folder('2', 'Other', []),
    folder('3', 'Trash', [folder('30', 'Deleted', [folder('31', 'Inner')])]),
  ]),
];

const STAR = { icon: { symbol: 'star' } };

async function labelled(...ids: string[]): Promise<LinkLabels> {
  const labels = LinkLabels.of(new MemoryStorage(), silentLogger());
  for (const id of ids) {
    await labels.set(LabelKeys.bookmark(id), STAR);
  }
  await labels.set('page:example.com', STAR);
  return labels;
}

const keysOf = (labels: LinkLabels): string[] => [...labels.all().keys()].sort();

test('clears the icon labels of folders missing from the tree and keeps those in the Trash', async () => {
  const labels = await labelled('10', '12', '30', '31', '99', '98');
  await new FolderLabelSweep({ labels, tree: async (): Promise<BookmarkNode[]> => TREE, logger: silentLogger() }).run();
  assert.deepEqual(keysOf(labels), ['bookmark:10', 'bookmark:12', 'bookmark:30', 'bookmark:31', 'page:example.com']);
});

test('keeps every label when the tree is empty', async () => {
  const labels = await labelled('99');
  await new FolderLabelSweep({ labels, tree: async (): Promise<BookmarkNode[]> => [], logger: silentLogger() }).run();
  assert.deepEqual(keysOf(labels), ['bookmark:99', 'page:example.com']);
});

test('keeps every label and logs once when the tree cannot be read', async () => {
  const warnings: unknown[][] = [];
  const logger = new Logger('test', { info: (): void => undefined, error: (): void => undefined, warn: (...message: unknown[]): void => void warnings.push(message) });
  const labels = await labelled('99');
  await new FolderLabelSweep({ labels, tree: (): Promise<BookmarkNode[]> => Promise.reject(new Error('no bookmarks')), logger }).run();
  assert.deepEqual(keysOf(labels), ['bookmark:99', 'page:example.com']);
  assert.equal(warnings.length, 1);
});

test('does nothing when no label belongs to a missing folder', async () => {
  const labels = await labelled('10');
  const events: string[] = [];
  labels.onChange(({ key }) => void events.push(key));
  await new FolderLabelSweep({ labels, tree: async (): Promise<BookmarkNode[]> => TREE, logger: silentLogger() }).run();
  assert.deepEqual(events, []);
});
