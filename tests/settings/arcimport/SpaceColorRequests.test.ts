import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import { COLOR_ENTRY, ColorSync } from '../../../src/modules/workspacesync/ColorSync.js';
import { WorkspaceSettings } from '../../../src/modules/workspacesync/WorkspaceSettings.js';
import { ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import { SpaceColorRequests } from '../../../src/settings/arcimport/SpaceColorRequests.js';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import { SpaceColorStore } from '../../../src/shared/look/SpaceColorStore.js';
import { world as syncWorld } from '../../modules/workspacesync/fakes.js';
import { arcGradient, arcTheme, holder, sidebarFile, space, world } from './fakes.js';

const GREEN: SpaceColor = { v: 1, scheme: 'auto', handles: [{ x: 1 / 3, y: 0 }], intensity: 60, grain: 20 };
const OWN: SpaceColor = { ...GREEN, handles: [{ x: 0.9, y: 0 }] };

interface Setup {
  colors: SpaceColorStore;
  settings: WorkspaceSettings;
  sync: ColorSync;
  requests: (syncOn?: boolean) => SpaceColorRequests;
}

function setUp(): Setup {
  const setup = syncWorld({ workspaces: { '7': 'Home', '8': 'Work' } });
  const logger = new Logger('test', setup.sink);
  const colors = SpaceColorStore.of(setup.storage, logger);
  const settings = new WorkspaceSettings(setup.store, logger);
  const names = { refresh: (): Promise<void> => Promise.resolve(), idOf: (name: string): string | null => setup.names.idOf(name) };
  const requests = (syncOn = true): SpaceColorRequests => new SpaceColorRequests({ names, settings: syncOn ? settings : null, chosen: () => SpaceColorStore.saved(setup.storage) });
  return { colors, settings, sync: new ColorSync({ colors, settings, names: setup.names, logger }), requests };
}

test('gives a workspace the color of its Arc space', async () => {
  const custom = arcTheme({ single: { _0: arcGradient([{ red: 0, green: 1, blue: 0 }], { intensityFactor: 0.6, noiseFactor: 0.2 }) } });
  const file = sidebarFile([holder('p'), holder('o')], [{ ...space('Home', 'p', 'o'), customInfo: custom }, space('Work', 'p', 'o')]);
  const { importing, colored } = world();
  await importing.run(ArcSidebarReader.read(file), { favorites: false, spaces: new Set([0, 1]), openTabs: false }, () => undefined);
  assert.deepEqual(colored, [{ workspace: 'Home', color: GREEN }]);
  const { colors, sync, requests } = setUp();
  assert.deepEqual(await requests().give(colored), { colored: 1, colorsLeftOut: 0 });
  await sync.apply();
  assert.deepEqual([colors.get('7'), colors.get('8')], [GREEN, undefined]);
});

test('a workspace with a color of its own keeps it', async () => {
  const { colors, settings, sync, requests } = setUp();
  await colors.set('7', OWN);
  await settings.set('Work', COLOR_ENTRY, OWN);
  const wanted = ['Home', 'Work'].map((workspace) => ({ workspace, color: GREEN }));
  assert.deepEqual(await requests().give(wanted), { colored: 0, colorsLeftOut: 0 });
  await sync.apply();
  assert.deepEqual([colors.get('7'), colors.get('8')], [OWN, OWN]);
});

test('counts the colors that a missing workspace or a sync that is off cannot take', async () => {
  const { requests, settings } = setUp();
  assert.deepEqual(await requests().give([{ workspace: 'Gone', color: GREEN }]), { colored: 0, colorsLeftOut: 1 });
  assert.deepEqual(await requests(false).give([{ workspace: 'Home', color: GREEN }]), { colored: 0, colorsLeftOut: 1 });
  assert.deepEqual([await settings.get('Gone', COLOR_ENTRY), await settings.get('Home', COLOR_ENTRY)], [undefined, undefined]);
});
