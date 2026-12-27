import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ToolbarLists } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import {
  ADDRESS_FIELD,
  AFTER_KEY,
  BEFORE_KEY,
  CUSTOM,
  RIPPLE,
  USER_LISTS,
  VIVALDI_DEFAULTS,
  controllerSetUp,
  settle,
} from './fakes.js';
import type { ControllerSetup } from './fakes.js';

const CONFIRMED = { confirmed: true };
const UNCONFIRMED = { confirmed: false };
const EXTRA = 'ReadingList';
const EDITED: ToolbarLists = { before: ['WorkspaceButton', 'TabButton'], after: ['NewTab'] };

async function editTo({ prefs }: ControllerSetup, lists: ToolbarLists): Promise<void> {
  prefs.edit(BEFORE_KEY, [...lists.before]);
  prefs.edit(AFTER_KEY, [...lists.after]);
  await settle();
}

async function started(lists: ToolbarLists): Promise<ControllerSetup> {
  const setup = controllerSetUp(lists);
  await setup.controller.start();
  return setup;
}

async function onRipple(lists: ToolbarLists): Promise<ControllerSetup> {
  const setup = await started(lists);
  await setup.controller.choose('ripple', CONFIRMED);
  return setup;
}

const withExtra = (lists: ToolbarLists): ToolbarLists => ({ before: [...lists.before, EXTRA], after: lists.after });

const asks = ({ controller }: ControllerSetup): boolean => controller.needsConfirmation('still-water');

test('still water asks before it loses an edit made after a wave', async () => {
  for (const edited of [EDITED, VIVALDI_DEFAULTS]) {
    const setup = await onRipple(CUSTOM);
    await editTo(setup, edited);
    assert.equal(asks(setup), true, JSON.stringify(edited));
    await setup.controller.choose('still-water', CONFIRMED);
    assert.deepEqual(setup.prefs.lists(), CUSTOM);
    setup.controller.stop();
  }
});

test('still water asks before it loses an added button', async () => {
  const backed = await onRipple(CUSTOM);
  await editTo(backed, withExtra(RIPPLE));
  assert.equal(backed.controller.current(), 'ripple');
  assert.equal(asks(backed), true, 'with a backup');
  backed.controller.stop();

  const without = await started(withExtra(RIPPLE));
  assert.equal(without.controller.current(), 'ripple');
  assert.equal(asks(without), true, 'without a backup');
  await without.controller.choose('still-water', CONFIRMED);
  assert.deepEqual(without.prefs.lists(), VIVALDI_DEFAULTS);
  without.controller.stop();

  const lone = await onRipple(CUSTOM);
  await editTo(lone, { before: [...RIPPLE.before, 'Reload'], after: [] });
  assert.equal(asks(lone), true, 'a navigation button that no wave put there');
  lone.controller.stop();
});

test('still water writes nothing without the confirmation it needs', async () => {
  for (const edited of [withExtra(RIPPLE), VIVALDI_DEFAULTS]) {
    const setup = await onRipple(CUSTOM);
    await editTo(setup, edited);
    const stored = setup.store.read();
    const shown = setup.controller.current();
    const writes = setup.prefs.writes.length;
    await assert.rejects(setup.controller.choose('still-water', UNCONFIRMED), /confirmation/);
    assert.equal(setup.prefs.writes.length, writes);
    assert.deepEqual(setup.prefs.lists(), edited);
    assert.deepEqual(setup.store.read(), stored);
    assert.equal(setup.controller.current(), shown);
    setup.controller.stop();
  }
});

test('still water does not ask after a wave the user left alone', async () => {
  for (const own of [CUSTOM, USER_LISTS, VIVALDI_DEFAULTS]) {
    const setup = await onRipple(own);
    assert.equal(asks(setup), false, JSON.stringify(own));
    await setup.controller.choose('still-water', UNCONFIRMED);
    assert.deepEqual(setup.prefs.lists(), own);
    setup.controller.stop();
  }
  const undone = await onRipple(CUSTOM);
  await editTo(undone, EDITED);
  await editTo(undone, RIPPLE);
  assert.equal(asks(undone), false, 'an edit that the user undid');
  undone.controller.stop();
});

test('still water does not ask when it changes nothing', async () => {
  const first = await started(CUSTOM);
  assert.equal(asks(first), false, 'chosen first');
  await first.controller.choose('still-water', UNCONFIRMED);
  assert.equal(first.controller.current(), 'still-water');
  assert.deepEqual(first.prefs.writes, []);
  await editTo(first, withExtra(CUSTOM));
  assert.equal(asks(first), false, 'while it is chosen');
  first.controller.stop();

  const back = await onRipple(CUSTOM);
  await editTo(back, CUSTOM);
  assert.equal(asks(back), false, 'the stored lists put back by hand');
  await back.controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(back.prefs.lists(), CUSTOM);
  back.controller.stop();
});

test('still water is refused without a question when the address field would be lost', async () => {
  const setup = await onRipple(CUSTOM);
  await editTo(setup, { before: [...RIPPLE.before, ADDRESS_FIELD], after: [] });
  const lists = setup.prefs.lists();
  assert.equal(asks(setup), false);
  await assert.rejects(setup.controller.choose('still-water', UNCONFIRMED), /address field/);
  assert.deepEqual(setup.prefs.lists(), lists);
  setup.controller.stop();
});

test('a preset wave still asks and keeps a copy', async () => {
  const setup = await onRipple(VIVALDI_DEFAULTS);
  await editTo(setup, CUSTOM);
  assert.equal(setup.controller.needsConfirmation('swell'), true);
  await assert.rejects(setup.controller.choose('swell', UNCONFIRMED), /confirmation/);
  await setup.controller.choose('swell', CONFIRMED);
  assert.deepEqual(setup.store.read().backup, CUSTOM);
  await setup.controller.choose('still-water', UNCONFIRMED);
  assert.deepEqual(setup.prefs.lists(), CUSTOM);
  setup.controller.stop();
});
