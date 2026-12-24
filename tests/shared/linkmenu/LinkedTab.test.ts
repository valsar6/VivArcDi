import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LinkedTab } from '../../../src/shared/linkmenu/LinkedTab.js';
import { FolderTabs, workspaceOfActiveTab } from '../../modules/folders/fakes.js';

const linkedTo = (bookmarkId: string, workspaceId?: number): string => JSON.stringify({ ...(workspaceId === undefined ? {} : { workspaceId }), vivarcdi: { bookmarkId } });

test('picks the most recent tab of the row in the active workspace', async () => {
  const tabs = new FolderTabs([
    { id: 1, active: true, vivExtData: JSON.stringify({ workspaceId: 7 }) },
    { id: 2, lastAccessed: 10, vivExtData: linkedTo('11', 7) },
    { id: 3, lastAccessed: 30, vivExtData: linkedTo('11', 7) },
    { id: 4, lastAccessed: 99, vivExtData: linkedTo('11', 8) },
    { id: 5, lastAccessed: 50, vivExtData: linkedTo('12', 7) },
  ]);
  assert.equal((await new LinkedTab(tabs, workspaceOfActiveTab(tabs)).of('11'))?.id, 3);
});

test('ignores the tabs of another window', async () => {
  const tabs = new FolderTabs([
    { id: 1, active: true },
    { id: 2, windowId: 2, vivExtData: linkedTo('11') },
  ]);
  assert.equal(await new LinkedTab(tabs, workspaceOfActiveTab(tabs)).of('11'), undefined);
});

test('finds no tab for a row that is not open', async () => {
  const tabs = new FolderTabs([{ id: 1, active: true }]);
  assert.equal(await new LinkedTab(tabs, workspaceOfActiveTab(tabs)).of('11'), undefined);
});

test('a saved link finds its tab in the shown workspace', async () => {
  const tabs = new FolderTabs([
    { id: 1, active: true, url: 'vivaldi://startpage/' },
    { id: 2, lastAccessed: 10, vivExtData: linkedTo('11', 7) },
    { id: 3, lastAccessed: 30, vivExtData: linkedTo('11', 8) },
    { id: 4, lastAccessed: 5, vivExtData: linkedTo('13') },
  ]);
  const links = new LinkedTab(tabs, () => '7');
  assert.equal((await links.of('11'))?.id, 2);
  assert.equal((await links.of('13'))?.id, 4, 'a tab outside any workspace is shared');
});
