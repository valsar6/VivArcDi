import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { OPEN_FRESH_TAB, START_PAGE, keepOnlyTabSource } from '../../scripts/live/FreshTab.js';

interface FakeTab {
  id: number;
  active: boolean;
  url?: string;
  vivExtData: string;
}

const inWorkspace = (id: number, workspaceId?: number): FakeTab => ({ id, active: false, vivExtData: JSON.stringify({ workspaceId }) });

const workspaces = (tabs: FakeTab[]): unknown[] => tabs.map((tab): unknown => JSON.parse(tab.vivExtData));

async function resetTabs(tabs: FakeTab[], landsIn?: number): Promise<{ id: number; opened: unknown[]; closed: string | null; left: FakeTab[] }> {
  let left = tabs;
  const find = (id: number): FakeTab => left.find((tab) => tab.id === id) as FakeTab;
  const update = async (id: number, changes: Partial<FakeTab>): Promise<FakeTab> => {
    if (changes.active) {
      left.forEach((tab) => (tab.active = false));
    }
    return Object.assign(find(id), changes);
  };
  const create = async (changes: Partial<FakeTab>): Promise<FakeTab> => {
    left = [...left, inWorkspace(99, landsIn)];
    return update(99, changes);
  };
  const remove = async (ids: number[]): Promise<void> => {
    left = left.filter((tab) => !ids.includes(tab.id));
  };
  const chrome = { tabs: { query: async (): Promise<FakeTab[]> => [...left], get: async (id: number): Promise<FakeTab> => find(id), update, create, remove } };
  const id = (await runInNewContext(OPEN_FRESH_TAB, { chrome })) as number;
  const opened = left.map((tab) => [tab.id, tab.active]);
  const closed = (await runInNewContext(keepOnlyTabSource(id), { chrome })) as string | null;
  return { id, opened, closed, left };
}

test('the reset keeps no tab of the scenario before and leaves one new active tab on the start page', async () => {
  const { id, left } = await resetTabs([inWorkspace(7, 1), inWorkspace(3, 1)], 1);

  assert.deepEqual(left.map((tab) => [tab.id, tab.active, tab.url]), [[id, true, START_PAGE]]);
});

test('the new tab of the reset opens in the background while the oldest tab is shown', async () => {
  const { id, opened } = await resetTabs([inWorkspace(7, 1), inWorkspace(3, 1)], 1);

  assert.deepEqual(opened, [[7, false], [3, true], [id, false]]);
});

test('the reset names the rows of the tabs it closed', async () => {
  const { closed } = await resetTabs([inWorkspace(7, 1), inWorkspace(3, 1)], 1);

  assert.equal(closed, '[data-id="tab-7"], [data-id="tab-3"]');
});

test('the new tab of the reset is in the workspace of the oldest tab', async () => {
  const { left } = await resetTabs([inWorkspace(7, 2), inWorkspace(3, 1)], 2);

  assert.deepEqual(workspaces(left), [{ workspaceId: 1 }]);
});

test('the new tab of the reset is outside every workspace when the oldest tab is', async () => {
  const { left } = await resetTabs([inWorkspace(3)], 2);

  assert.deepEqual(workspaces(left), [{}]);
});
