import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { SpaceColorStore } from '../../../src/shared/look/SpaceColorStore.js';
import { COLOR_ENTRY, ColorSync } from '../../../src/modules/workspacesync/ColorSync.js';
import { WorkspaceSettings } from '../../../src/modules/workspacesync/WorkspaceSettings.js';
import { world } from './fakes.js';
import type { World } from './fakes.js';

const BLUE: SpaceColor = { v: 1, scheme: 'auto', handles: [{ x: 0.6, y: 0 }], intensity: 80, grain: 10 };
const PINK: SpaceColor = { ...BLUE, handles: [{ x: 0.9, y: 0 }], preset: 'arcpink' };

interface Setup {
  setup: World;
  colors: SpaceColorStore;
  settings: WorkspaceSettings;
  sync: ColorSync;
}

function setUp(workspaces: Record<string, string> = { '7': 'Casetta', '8': 'Work' }): Setup {
  const setup = world({ workspaces });
  const logger = new Logger('test', setup.sink);
  const colors = SpaceColorStore.of(setup.storage, logger);
  const settings = new WorkspaceSettings(setup.store, logger);
  const sync = new ColorSync({ colors, settings, names: setup.names, logger });
  sync.start();
  return { setup, colors, settings, sync };
}

const writes = ({ chrome }: World): string[] => chrome.calls.filter((call) => !call.startsWith('getTree'));

test('carries the color of a workspace both ways', async () => {
  const { colors, settings, sync } = setUp();
  await colors.set('7', BLUE);
  await colors.set(null, PINK);
  await sync.settled();
  assert.deepEqual([await settings.get('Casetta', COLOR_ENTRY), await settings.get(null, COLOR_ENTRY)], [BLUE, PINK]);
  await settings.set('Work', COLOR_ENTRY, PINK);
  await sync.apply();
  assert.deepEqual([colors.get('7'), colors.get('8'), colors.get(null)], [BLUE, PINK, PINK]);
});

test('a removed color is removed on the other side, and a missing one changes nothing', async () => {
  const { colors, settings, sync } = setUp();
  await colors.set('7', BLUE);
  await colors.set('8', BLUE, { fromSync: true });
  await sync.settled();
  await colors.clear('7');
  await sync.settled();
  assert.equal(await settings.get('Casetta', COLOR_ENTRY), null);
  await colors.set('7', PINK, { fromSync: true });
  await sync.apply();
  assert.equal(colors.get('7'), undefined);
  assert.equal(await settings.get('Work', COLOR_ENTRY), undefined);
  assert.deepEqual(colors.get('8'), BLUE);
});

test('does not write back a color applied by the sync', async () => {
  const { setup, colors, settings, sync } = setUp();
  await settings.set('Casetta', COLOR_ENTRY, BLUE);
  const before = writes(setup);
  await sync.apply();
  await sync.settled();
  assert.deepEqual(colors.get('7'), BLUE);
  assert.deepEqual(writes(setup), before);
});

test('a rename keeps the color and the next change goes to the new name', async () => {
  const { setup, colors, settings, sync } = setUp();
  await colors.set('7', BLUE);
  await sync.settled();
  setup.names.workspaces['7'] = 'Home';
  assert.deepEqual(colors.get('7'), BLUE);
  await colors.set('7', PINK);
  await sync.settled();
  assert.deepEqual([await settings.get('Home', COLOR_ENTRY), await settings.get('Casetta', COLOR_ENTRY)], [PINK, BLUE]);
});

test('a color of a newer version is neither applied nor overwritten', async () => {
  const { colors, settings, sync } = setUp();
  const newer = { ...BLUE, v: 2 };
  await settings.set('Casetta', COLOR_ENTRY, newer);
  await colors.set('7', PINK);
  await sync.settled();
  await sync.apply();
  assert.deepEqual(colors.get('7'), PINK);
  assert.deepEqual(await settings.get('Casetta', COLOR_ENTRY), newer);
});

test('the color of a workspace not listed yet waits for the next pass', async () => {
  const { setup, colors, settings, sync } = setUp({ '7': 'Casetta' });
  await colors.set('9', BLUE);
  await sync.settled();
  setup.names.workspaces['9'] = 'New';
  await sync.apply();
  assert.deepEqual(await settings.get('New', COLOR_ENTRY), BLUE);
  assert.deepEqual(colors.get('9'), BLUE);
});

test('a color chosen while a pass reads the store is not replaced by the older one', async () => {
  const { colors, settings, sync } = setUp();
  await settings.set('Casetta', COLOR_ENTRY, BLUE);
  const pass = sync.apply();
  await colors.set('7', PINK);
  await pass;
  await sync.settled();
  await sync.apply();
  assert.deepEqual(colors.get('7'), PINK);
  assert.deepEqual(await settings.get('Casetta', COLOR_ENTRY), PINK);
});

test('a store that cannot be read is reported once and never throws', async () => {
  const { setup, colors, sync } = setUp();
  setup.store.spaces = (): Promise<never> => Promise.reject(new Error('gone'));
  await colors.set('7', BLUE);
  await sync.apply();
  await sync.apply();
  assert.equal(setup.sink.warnings.length, 1);
  assert.deepEqual(colors.get('7'), BLUE);
});

test('stops following the colors', async () => {
  const { colors, settings, sync } = setUp();
  sync.stop();
  await colors.set('7', BLUE);
  await sync.settled();
  assert.equal(await settings.get('Casetta', COLOR_ENTRY), undefined);
});
