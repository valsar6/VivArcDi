import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { WaveId } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import { WaveFactory } from '../../../src/modules/toolbarwaves/WaveFactory.js';
import { WaveStrategy } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import type { PreviewShape, ToolbarLists, WaveContext } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import {
  AFTER_KEY,
  BEFORE_KEY,
  CUSTOM,
  RIPPLE,
  NAVIGATION,
  SWELL,
  USER_LISTS,
  VIVALDI_DEFAULTS,
  bodyMark,
  controllerSetUp,
  settle,
} from './fakes.js';

const CONFIRMED = { confirmed: true };
const UNCONFIRMED = { confirmed: false };

const KEPT_BEFORE = [...NAVIGATION, 'AddressField'];

const writesOf = (lists: ToolbarLists): Array<{ path: string; value: unknown }> => [
  { path: BEFORE_KEY, value: lists.before },
  { path: AFTER_KEY, value: lists.after },
];

test('shows the wave the lists already equal', async () => {
  const { controller, prefs, document, store } = controllerSetUp(RIPPLE);
  await controller.start();
  assert.equal(controller.current(), 'ripple');
  assert.equal(bodyMark(document), 'ripple');
  assert.deepEqual(prefs.writes, []);
  assert.equal(store.read().wave, null);
  controller.stop();
});

test('starts with no wave when the lists equal no preset', async () => {
  const { controller, prefs, document } = controllerSetUp(CUSTOM);
  await controller.start();
  assert.equal(controller.current(), null);
  assert.equal(document.body.hasAttribute('data-vivarcdi-wave'), false);
  assert.deepEqual(prefs.writes, []);
  controller.stop();
});

test('keeps the stored wave when the lists still agree with it', async () => {
  const first = controllerSetUp(VIVALDI_DEFAULTS);
  await first.controller.start();
  await first.controller.choose('swell', UNCONFIRMED);
  first.controller.stop();
  const again = controllerSetUp(SWELL);
  again.storage.items = new Map(first.storage.items);
  await again.controller.start();
  assert.equal(again.controller.current(), 'swell');
  assert.deepEqual(again.prefs.writes, []);
  again.controller.stop();
});

test('drops a stored wave whose lists were edited while Vivaldi was closed', async () => {
  const first = controllerSetUp(VIVALDI_DEFAULTS);
  await first.controller.start();
  await first.controller.choose('swell', UNCONFIRMED);
  first.controller.stop();
  const again = controllerSetUp(CUSTOM);
  again.storage.items = new Map(first.storage.items);
  await again.controller.start();
  assert.equal(again.controller.current(), null);
  assert.equal(again.document.body.hasAttribute('data-vivarcdi-wave'), false);
  assert.deepEqual(again.store.read().backup, VIVALDI_DEFAULTS);
  assert.deepEqual(again.prefs.writes, []);
  again.controller.stop();
});

test('writes the lists of the chosen wave', async () => {
  const { controller, prefs, document, store } = controllerSetUp(VIVALDI_DEFAULTS);
  await controller.start();
  await controller.choose('swell', UNCONFIRMED);
  assert.deepEqual(prefs.writes, writesOf(SWELL));
  assert.equal(controller.current(), 'swell');
  assert.equal(bodyMark(document), 'swell');
  assert.equal(store.read().wave, 'swell');
  controller.stop();
});

test('stores the user\'s lists before the first write', async () => {
  const { controller, prefs, storage, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  assert.deepEqual(store.read().backup, CUSTOM);
  assert.equal(storage.log[0], 'save');
  assert.ok(storage.log.indexOf('save') < storage.log.indexOf('write'), storage.log.join(','));
  assert.deepEqual(prefs.writes, writesOf(RIPPLE));
  controller.stop();
});

test('keeps the first backup when waves change', async () => {
  const { controller, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  await controller.choose('swell', UNCONFIRMED);
  await controller.choose('breaking-wave', UNCONFIRMED);
  await controller.choose('ripple', UNCONFIRMED);
  assert.deepEqual(store.read().backup, CUSTOM);
  assert.equal(controller.current(), 'ripple');
  controller.stop();
});

test('still water writes the stored lists', async () => {
  const { controller, prefs, document, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  prefs.writes = [];
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.writes, writesOf(CUSTOM));
  assert.deepEqual(prefs.lists(), CUSTOM);
  assert.equal(controller.current(), 'still-water');
  assert.equal(bodyMark(document), 'still-water');
  assert.equal(store.read().wave, 'still-water');
  controller.stop();
});

test('still water writes the defaults without a backup', async () => {
  const { controller, prefs, store } = controllerSetUp(RIPPLE);
  await controller.start();
  assert.equal(store.read().backup, null);
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.writes, writesOf(VIVALDI_DEFAULTS));
  assert.equal(controller.current(), 'still-water');
  controller.stop();
});

test('still water chosen first leaves the user\'s own buttons', async () => {
  const { controller, prefs, document, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('still-water', CONFIRMED);
  assert.deepEqual(prefs.writes, []);
  assert.deepEqual(prefs.lists(), CUSTOM);
  assert.equal(controller.current(), 'still-water');
  assert.equal(bodyMark(document), 'still-water');
  assert.deepEqual(store.read(), { wave: 'still-water', backup: null });
  await controller.choose('ripple', CONFIRMED);
  assert.deepEqual(store.read().backup, CUSTOM);
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.lists(), CUSTOM);
  controller.stop();
});

test('choosing still water again keeps the buttons edited after it', async () => {
  const { controller, prefs, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  await controller.choose('still-water', CONFIRMED);
  prefs.edit(BEFORE_KEY, ['TabsTrash', 'WorkspaceButton']);
  prefs.edit(AFTER_KEY, ['SyncedTabs', 'NewTab']);
  await settle();
  const edited = prefs.lists();
  prefs.writes = [];
  await controller.choose('still-water', UNCONFIRMED);
  await controller.choose('still-water', CONFIRMED);
  assert.deepEqual(prefs.writes, []);
  assert.deepEqual(prefs.lists(), edited);
  assert.equal(controller.current(), 'still-water');
  await controller.choose('swell', CONFIRMED);
  assert.deepEqual(store.read().backup, edited);
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.lists(), edited);
  controller.stop();
});

test('the backup holds the current lists after an edit is undone', async () => {
  const { controller, prefs, store } = controllerSetUp(CUSTOM);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  await controller.choose('still-water', CONFIRMED);
  prefs.edit(BEFORE_KEY, ['TabsTrash', 'WorkspaceButton']);
  await settle();
  prefs.edit(BEFORE_KEY, CUSTOM.before);
  await settle();
  await controller.choose('swell', CONFIRMED);
  assert.deepEqual(store.read().backup, CUSTOM);
  await controller.choose('still-water', CONFIRMED);
  assert.deepEqual(prefs.lists(), CUSTOM);
  controller.stop();
});

test('drops the choice after a manual edit', async () => {
  const { controller, prefs, document, store } = controllerSetUp(CUSTOM);
  const seen: Array<WaveId | null> = [];
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  controller.onChange((current) => seen.push(current));
  const written = prefs.writes.length;
  prefs.edit(BEFORE_KEY, ['NewTab', 'WorkspaceButton']);
  await settle();
  assert.equal(controller.current(), null);
  assert.equal(document.body.hasAttribute('data-vivarcdi-wave'), false);
  assert.deepEqual(store.read(), { wave: null, backup: CUSTOM });
  assert.equal(prefs.writes.length, written);
  assert.deepEqual(seen, [null]);
  controller.stop();
});

test('keeps the choice while its own write is announced', async () => {
  const { controller, document } = controllerSetUp(VIVALDI_DEFAULTS);
  const seen: Array<WaveId | null> = [];
  await controller.start();
  controller.onChange((current) => seen.push(current));
  await controller.choose('breaking-wave', UNCONFIRMED);
  await settle();
  assert.equal(controller.current(), 'breaking-wave');
  assert.equal(bodyMark(document), 'breaking-wave');
  assert.ok(!seen.includes(null));
  controller.stop();
});

test('never adopts a wave from a write it did not make', async () => {
  const { controller, prefs, document } = controllerSetUp(CUSTOM);
  await controller.start();
  prefs.edit(BEFORE_KEY, [...RIPPLE.before]);
  prefs.edit(AFTER_KEY, [...RIPPLE.after]);
  await settle();
  assert.equal(controller.current(), null);
  assert.equal(document.body.hasAttribute('data-vivarcdi-wave'), false);
  assert.deepEqual(prefs.writes, []);
  controller.stop();
});

test('stops following the preferences after stop', async () => {
  const { controller, prefs } = controllerSetUp(CUSTOM);
  await controller.start();
  assert.ok(prefs.listeners.size > 0);
  controller.stop();
  assert.equal(prefs.listeners.size, 0);
});

test('asks before replacing custom lists', async () => {
  const custom = controllerSetUp(CUSTOM);
  await custom.controller.start();
  assert.equal(custom.controller.needsConfirmation('ripple'), true);
  await assert.rejects(custom.controller.choose('ripple', UNCONFIRMED), /confirmation/);
  assert.deepEqual(custom.prefs.writes, []);
  assert.equal(custom.controller.current(), null);
  await custom.controller.choose('ripple', CONFIRMED);
  assert.deepEqual(custom.prefs.writes, writesOf(RIPPLE));
  custom.controller.stop();
  const defaults = controllerSetUp(VIVALDI_DEFAULTS);
  await defaults.controller.start();
  assert.equal(defaults.controller.needsConfirmation('ripple'), false);
  defaults.controller.stop();
  const preset = controllerSetUp(SWELL);
  await preset.controller.start();
  assert.equal(preset.controller.needsConfirmation('ripple'), false);
  preset.controller.stop();
});

test('reports a failed choice with a readable message', async () => {
  const { controller, prefs, store } = controllerSetUp(VIVALDI_DEFAULTS, new WaveFactory(VIVALDI_DEFAULTS), false);
  await controller.start();
  await assert.rejects(controller.choose('ripple', UNCONFIRMED), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.ok(error.message.trim().length > 0);
    assert.doesNotMatch(error.message, /\[object/);
    return true;
  });
  assert.deepEqual(prefs.writes, []);
  assert.equal(controller.current(), null);
  assert.equal(store.read().wave, null);
  controller.stop();
});

const FAKE_LISTS: ToolbarLists = { before: ['Divider'], after: ['PanelWidthSpacer', 'Divider'] };
const FAKE_PREVIEW: PreviewShape = { before: [], after: [] };

class TidalWave extends WaveStrategy {
  public readonly id: WaveId = 'breaking-wave';
  public readonly name = 'Tidal';
  public readonly italianName = 'Marea';
  public readonly icon = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor"></svg>';
  public readonly preview = FAKE_PREVIEW;

  public lists(_context: WaveContext): ToolbarLists {
    return FAKE_LISTS;
  }

  public readonly replacesUserLists = true;
}

class TidalFactory extends WaveFactory {
  public readonly tidal = new TidalWave();

  constructor() {
    super(VIVALDI_DEFAULTS);
  }

  public override all(): readonly WaveStrategy[] {
    return [this.tidal];
  }

  public override byId(): WaveStrategy {
    return this.tidal;
  }

  public override matching(lists: ToolbarLists): WaveStrategy | null {
    return this.tidal.matches(lists) ? this.tidal : null;
  }
}

test('chooses a wave it has no special case for', async () => {
  const { controller, prefs, document, store } = controllerSetUp(CUSTOM, new TidalFactory());
  await controller.start();
  await controller.choose('breaking-wave', CONFIRMED);
  assert.deepEqual(prefs.writes, writesOf(FAKE_LISTS));
  assert.equal(controller.current(), 'breaking-wave');
  assert.equal(bodyMark(document), 'breaking-wave');
  assert.deepEqual(store.read(), { wave: 'breaking-wave', backup: CUSTOM });
  controller.stop();
});

test('composes the written lists with the buttons the wave does not manage', async () => {
  const { controller, prefs, store, document } = controllerSetUp(USER_LISTS);
  await controller.start();
  assert.equal(controller.needsConfirmation('ripple'), true);
  await controller.choose('swell', CONFIRMED);
  const written = { before: [...SWELL.before, 'FlexibleSpacer', ...KEPT_BEFORE], after: [...SWELL.after, 'UpdateButton'] };
  assert.deepEqual(prefs.writes, writesOf(written));
  assert.deepEqual(store.read(), { wave: 'swell', backup: USER_LISTS });
  assert.equal(bodyMark(document), 'swell');
  await settle();
  assert.equal(controller.current(), 'swell');
  controller.stop();
});

test('recognizes the chosen wave among core buttons on start', async () => {
  const { controller, prefs } = controllerSetUp({ before: [...RIPPLE.before, ...KEPT_BEFORE], after: ['UpdateButton'] });
  await controller.start();
  assert.equal(controller.current(), 'ripple');
  assert.equal(controller.needsConfirmation('ripple'), false);
  assert.deepEqual(prefs.writes, []);
  controller.stop();
});

test('does not ask when only core buttons differ from the defaults', async () => {
  const { controller } = controllerSetUp({ before: [...VIVALDI_DEFAULTS.before, ...KEPT_BEFORE], after: [...VIVALDI_DEFAULTS.after, 'UpdateButton'] });
  await controller.start();
  assert.equal(controller.needsConfirmation('ripple'), false);
  controller.stop();
});

test('still water restores the full backup', async () => {
  const { controller, prefs, store } = controllerSetUp(USER_LISTS);
  await controller.start();
  for (const id of ['ripple', 'swell', 'breaking-wave'] as const) {
    await controller.choose(id, CONFIRMED);
    assert.ok([...prefs.lists().before, ...prefs.lists().after].includes('AddressField'), id);
  }
  prefs.writes = [];
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.writes, writesOf(USER_LISTS));
  assert.deepEqual(prefs.lists(), USER_LISTS);
  assert.deepEqual(store.read(), { wave: 'still-water', backup: USER_LISTS });
  controller.stop();
});

test('refuses a pair without the address field', async () => {
  const { controller, prefs, store } = controllerSetUp({ before: [...SWELL.before, ...KEPT_BEFORE], after: SWELL.after });
  await store.save({ wave: 'swell', backup: CUSTOM });
  await controller.start();
  assert.equal(controller.current(), 'swell');
  await assert.rejects(controller.choose('still-water', UNCONFIRMED), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /address field would be lost/);
    return true;
  });
  assert.deepEqual(prefs.writes, []);
  assert.equal(controller.current(), 'swell');
  assert.deepEqual(store.read(), { wave: 'swell', backup: CUSTOM });
  controller.stop();
});

test('keeps the navigation buttons out of the backup', async () => {
  const { controller, store } = controllerSetUp(USER_LISTS);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  await controller.choose('swell', CONFIRMED);
  assert.deepEqual(store.read().backup, USER_LISTS);
  controller.stop();
});

test('still water restores the backup without the navigation buttons', async () => {
  const { controller, prefs } = controllerSetUp(USER_LISTS);
  await controller.start();
  await controller.choose('breaking-wave', CONFIRMED);
  assert.ok(prefs.lists().before.includes('Back'));
  prefs.writes = [];
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.lists(), USER_LISTS);
  for (const { value } of prefs.writes) {
    assert.ok(Array.isArray(value));
    assert.equal(NAVIGATION.some((id) => value.includes(id)), false);
  }
  controller.stop();
});

test('recognizes the wave after the navigation buttons were added', async () => {
  const { controller, prefs } = controllerSetUp(USER_LISTS);
  await controller.start();
  await controller.choose('ripple', CONFIRMED);
  controller.stop();
  const again = controllerSetUp(prefs.lists());
  await again.controller.start();
  assert.equal(again.controller.current(), 'ripple');
  assert.equal(again.controller.needsConfirmation('ripple'), false);
  again.controller.stop();
});

test('still water restores the extensions button from the backup', async () => {
  const { controller, prefs, store } = controllerSetUp(USER_LISTS);
  await controller.start();
  for (const id of ['ripple', 'swell', 'breaking-wave'] as const) {
    await controller.choose(id, CONFIRMED);
    assert.ok(![...prefs.lists().before, ...prefs.lists().after].includes('Extensions'), id);
    assert.ok([...(store.read().backup?.before ?? [])].includes('Extensions'), id);
  }
  await controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(prefs.lists(), USER_LISTS);
  assert.ok(prefs.lists().before.includes('Extensions'));
  controller.stop();
});
