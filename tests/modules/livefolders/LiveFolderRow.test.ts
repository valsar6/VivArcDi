import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FolderRowElement } from '../../../src/modules/folders/view/FolderRowElement.js';
import { FolderRows } from '../../../src/modules/folders/view/FolderRows.js';
import { LiveEntries } from '../../../src/modules/livefolders/LiveEntries.js';
import type { LiveFolder } from '../../../src/modules/livefolders/LiveFolderStore.js';
import { PullRequestFilters } from '../../../src/modules/livefolders/PullRequestFilters.js';
import type { TreeEntry } from '../../../src/shared/links/FolderEntries.js';
import { asDocument, DomDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';

const LABEL = 'data-vivarcdi-live-label';
const WARNING = 'data-vivarcdi-live-warning';

const stored: LiveFolder = {
  id: 'f1',
  name: 'Pull Requests',
  filters: PullRequestFilters.defaults(),
  rows: [],
  warning: 'GitHub did not answer',
  needsReconnect: false,
  archived: {},
  refreshedAt: null,
};

const drawn = (entry: TreeEntry, editing = false): DomNode => {
  const document = asDocument(new DomDocument());
  const editor = { isEditing: (): boolean => editing, field: (): HTMLElement => document.createElement('input') };
  const [row] = FolderRows.build([entry], { isOpen: () => false, tabFor: () => undefined });
  assert.ok(row);
  return new FolderRowElement(document, editor).create(row) as unknown as DomNode;
};

const labelsOf = (element: DomNode): DomNode[] => element.children.filter((child) => child.hasAttribute(LABEL));

test('a live folder row shows the live label', () => {
  const entry = LiveEntries.folder(stored, { configured: true, connected: true });
  const element = drawn(entry);
  const [, name, label, warning] = element.children;
  assert.equal(name?.textContent, 'Pull Requests');
  assert.deepEqual([label?.hasAttribute(LABEL), label?.textContent, label?.getAttribute('aria-hidden')], [true, 'LIVE', 'true']);
  assert.equal(warning?.hasAttribute(WARNING), true);
  assert.equal(element.getAttribute('aria-label'), 'Pull Requests, live folder');
  assert.equal(element.getAttribute('title'), 'Pull Requests');

  const edited = drawn(entry, true);
  assert.equal(edited.children[1]?.tagName, 'INPUT');
  assert.equal(edited.children[2]?.hasAttribute(LABEL), true);

  const plain = drawn({ kind: 'folder', id: '10', title: 'Docs', depth: 0, children: [] });
  assert.deepEqual(labelsOf(plain), []);
  assert.equal(plain.getAttribute('aria-label'), null);
});
