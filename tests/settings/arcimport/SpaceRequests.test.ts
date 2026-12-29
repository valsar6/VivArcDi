import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SpaceEntry } from '../../../src/modules/workspacesync/SpaceEntry.js';
import { IDLE_LIMIT_MS, POLL_MS, SpaceRequests } from '../../../src/settings/arcimport/SpaceRequests.js';

interface Setup {
  requests: SpaceRequests;
  appended: string[];
  waits: number[];
  /** How many entries were asked for each time the page gave up the focus. */
  released: number[];
}

/** `tick` runs on each wait and may change the workspaces and the list. */
function setUp(workspaces: string[], list: SpaceEntry[] | null, tick: (turn: number) => void = (): void => undefined, on = true): Setup {
  const appended: string[] = [];
  const waits: number[] = [];
  const released: number[] = [];
  let ids = 0;
  const requests = new SpaceRequests({
    names: { refresh: (): Promise<void> => Promise.resolve(), get names(): string[] { return workspaces; } },
    list: on
      ? { read: (): Promise<SpaceEntry[] | null> => Promise.resolve(list === null ? null : [...list]), append: (entry): Promise<void> => (appended.push(`${entry.syncId} ${entry.name}`), list?.push(entry), Promise.resolve()) }
      : null,
    releaseFocus: (): Promise<void> => (released.push(appended.length), Promise.resolve()),
    wait: (milliseconds): Promise<void> => (waits.push(milliseconds), tick(waits.length), Promise.resolve()),
    newId: (): string => `new-${++ids}`,
  });
  return { requests, appended, waits, released };
}

const entry = (syncId: string, name: string): SpaceEntry => ({ syncId, name, icon: null, iconId: null });

test('asks the workspace sync for the missing workspaces and waits for them', async () => {
  const workspaces = ['Home'];
  const { requests, appended } = setUp(workspaces, [entry('s-1', 'Home')], (turn) => void (turn === 2 ? workspaces.push('Work') : turn === 5 && workspaces.push('Play')));
  assert.deepEqual(await requests.ask(['Home', 'Work', 'Play']), { created: 2, missing: [] });
  assert.deepEqual(appended, ['new-1 Work', 'new-2 Play']);
});

test('writes nothing to a list that does not exist or while the sync is off', async () => {
  for (const { requests, appended, waits } of [setUp([], null), setUp([], [], undefined, false)]) {
    assert.deepEqual(await requests.ask(['Work']), { created: 0, missing: ['Work'] });
    assert.deepEqual([appended, waits], [[], []]);
  }
});

test('gives up when no workspace arrives for thirty seconds', async () => {
  const { requests, waits } = setUp([], [entry('s-9', 'Work')]);
  assert.deepEqual(await requests.ask(['Work']), { created: 0, missing: ['Work'] });
  assert.equal(waits.length * POLL_MS, IDLE_LIMIT_MS);
});

test('asks again once for a workspace that a running merge dropped from the list', async () => {
  const list: SpaceEntry[] = [];
  const { requests, appended } = setUp([], list, () => void list.splice(0));
  await requests.ask(['Work']);
  assert.deepEqual(appended, ['new-1 Work', 'new-1 Work']);
});

test('gives the focus back to the window before it waits for a missing workspace', async () => {
  const missing = setUp([], []);
  await missing.requests.ask(['Work', 'Play']);
  assert.deepEqual(missing.released, [2]);
  const present = setUp(['Work'], [entry('s-1', 'Work')]);
  await present.requests.ask(['Work']);
  assert.deepEqual(present.released, []);
});
