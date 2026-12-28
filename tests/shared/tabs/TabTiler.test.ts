import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TabTiler } from '../../../src/shared/tabs/TabTiler.js';
import type { TilingGroup, TilingLayout } from '../../../src/shared/tabs/TilingGroup.js';

function fakeTabs(vivExtData = '{"group":"g1"}'): { calls: unknown[][]; tabs: ConstructorParameters<typeof TabTiler>[0] } {
  const calls: unknown[][] = [];
  return {
    calls,
    tabs: {
      get: async (tabId: number): Promise<chrome.tabs.Tab> => ({ id: tabId, vivExtData }) as unknown as chrome.tabs.Tab,
      update: async (tabId: number, properties: Record<string, unknown>): Promise<chrome.tabs.Tab> => {
        calls.push(['update', tabId, properties]);
        return { id: tabId } as chrome.tabs.Tab;
      },
    },
  };
}

test('tab tiler writes one tiling group into each tab and keeps other data', async () => {
  const { calls, tabs } = fakeTabs();
  await new TabTiler(tabs, () => 'tile-1').tile([7, 50]);
  assert.deepEqual(
    calls.map((call): unknown => JSON.parse(String((call[2] as { vivExtData: string }).vivExtData))),
    [
      { group: 'g1', tiling: { id: 'tile-1', index: 0, layout: 'row', type: 'selection' } },
      { group: 'g1', tiling: { id: 'tile-1', index: 1, layout: 'row', type: 'selection' } },
    ],
  );
});

test('tab tiler ignores unreadable extension data', async () => {
  const { calls, tabs } = fakeTabs('not json');
  await new TabTiler(tabs, () => 'tile-1').tile([7]);
  assert.deepEqual(JSON.parse(String((calls[0]?.[2] as { vivExtData: string }).vivExtData)), {
    tiling: { id: 'tile-1', index: 0, layout: 'row', type: 'selection' },
  });
});

test('tab tiler removes the tiling group from the tabs and keeps other data', async () => {
  const { calls, tabs } = fakeTabs('{"group":"g1","tiling":{"id":"tile-1","index":0,"layout":"row","type":"selection"}}');
  await new TabTiler(tabs).untile([7, 50]);
  assert.deepEqual(
    calls.map((call): unknown => JSON.parse(String((call[2] as { vivExtData: string }).vivExtData))),
    [{ group: 'g1', tiling: null }, { group: 'g1', tiling: null }],
  );
});

interface MergingTabs {
  readonly order: number[];
  readonly data: Map<number, Record<string, unknown>>;
  readonly tabs: ConstructorParameters<typeof TabTiler>[0];
}

function mergingTabs(initial: Record<number, Record<string, unknown>>): MergingTabs {
  const data = new Map<number, Record<string, unknown>>(Object.entries(initial).map(([id, value]) => [Number(id), value]));
  const order: number[] = [];
  return {
    order,
    data,
    tabs: {
      get: async (tabId: number): Promise<chrome.tabs.Tab> =>
        ({ id: tabId, vivExtData: JSON.stringify(data.get(tabId) ?? {}) }) as unknown as chrome.tabs.Tab,
      update: async (tabId: number, properties: Record<string, unknown>): Promise<chrome.tabs.Tab> => {
        order.push(tabId);
        const next = { ...(data.get(tabId) ?? {}) };
        for (const [key, value] of Object.entries(JSON.parse(String(properties['vivExtData'])) as Record<string, unknown>)) {
          if (value === null) {
            delete next[key];
          } else {
            next[key] = value;
          }
        }
        data.set(tabId, next);
        return { id: tabId } as chrome.tabs.Tab;
      },
    },
  };
}

function member(index: number, layout = 'row'): Record<string, unknown> {
  return { other: index, tiling: { id: 'g', index, layout, type: 'selection', extra: true } };
}

function groupOf(tabs: number[], layout: TilingLayout = 'row'): TilingGroup {
  return { id: 'g', layout, tabs, template: { id: 'g', layout, type: 'selection', extra: true }, plain: true };
}

test('tab tiler tiles in columns when asked and in a row by default', async () => {
  const { calls, tabs } = fakeTabs('{}');
  await new TabTiler(tabs, () => 'tile-1').tile([7, 50], 'column');
  assert.deepEqual(
    calls.map((call): unknown => JSON.parse(String((call[2] as { vivExtData: string }).vivExtData))),
    [
      { tiling: { id: 'tile-1', index: 0, layout: 'column', type: 'selection' } },
      { tiling: { id: 'tile-1', index: 1, layout: 'column', type: 'selection' } },
    ],
  );
});

test('tab tiler really untiles a tab when the update merges the top-level keys', async () => {
  const { data, tabs } = mergingTabs({ 7: member(0), 50: member(1) });
  await new TabTiler(tabs).untile([7, 50]);
  assert.deepEqual(data.get(7), { other: 0 });
  assert.deepEqual(data.get(50), { other: 1 });
});

test('tab tiler joins a split at the front and writes the new tab last', async () => {
  const { data, order, tabs } = mergingTabs({ 1: member(0), 2: member(1), 9: { keep: 1 } });
  await new TabTiler(tabs).join(groupOf([1, 2]), 9, 'before');
  assert.equal(order[order.length - 1], 9);
  assert.deepEqual(data.get(1), { other: 0, tiling: { id: 'g', index: 1, layout: 'row', type: 'selection', extra: true } });
  assert.deepEqual(data.get(2), { other: 1, tiling: { id: 'g', index: 2, layout: 'row', type: 'selection', extra: true } });
  assert.deepEqual(data.get(9), { keep: 1, tiling: { id: 'g', index: 0, layout: 'row', type: 'selection', extra: true } });
});

test('tab tiler joins a split at the end and keeps the members in place', async () => {
  const { data, order, tabs } = mergingTabs({ 1: member(0, 'column'), 2: member(1, 'column'), 9: {} });
  await new TabTiler(tabs).join(groupOf([1, 2], 'column'), 9, 'after');
  assert.deepEqual(order.slice(0, 2).sort(), [1, 2]);
  assert.equal(order[2], 9);
  assert.deepEqual(data.get(9), { tiling: { id: 'g', index: 2, layout: 'column', type: 'selection', extra: true } });
  assert.equal((data.get(1)?.['tiling'] as { index: number }).index, 0);
});

test('tab tiler refuses a fifth tab before any write', async () => {
  const { order, tabs } = mergingTabs({});
  await assert.rejects(new TabTiler(tabs).join(groupOf([1, 2, 3, 4]), 9, 'after'));
  assert.deepEqual(order, []);
});

test('tab tiler leaves a group of three and renumbers the others', async () => {
  const { data, tabs } = mergingTabs({ 1: member(0), 2: member(1), 3: member(2) });
  await new TabTiler(tabs).leave(groupOf([1, 2, 3]), 1);
  assert.deepEqual(data.get(1), { other: 0 });
  assert.equal((data.get(2)?.['tiling'] as { index: number }).index, 0);
  assert.equal((data.get(3)?.['tiling'] as { index: number }).index, 1);
  assert.equal((data.get(3)?.['tiling'] as { extra: boolean }).extra, true);
});

test('tab tiler clears both tabs when a group of two is left', async () => {
  const { data, tabs } = mergingTabs({ 1: member(0), 2: member(1) });
  await new TabTiler(tabs).leave(groupOf([1, 2]), 2);
  assert.deepEqual(data.get(1), { other: 0 });
  assert.deepEqual(data.get(2), { other: 1 });
});
