import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldOpen } from '../../scripts/live/checks/HeldState.js';
import type { Driver } from '../../scripts/live/Driver.js';

const DRIVER = {} as Driver;

test('held state cleans up only when it is left', async () => {
  const calls: string[] = [];
  const state = heldOpen(async (_driver, inside) => {
    calls.push('set up');
    await inside();
    calls.push('clean up');
  });

  await state.enter(DRIVER);
  calls.push('probe');
  await state.leave(DRIVER);

  assert.deepEqual(calls, ['set up', 'probe', 'clean up']);
});

test('held state reports why it could not be entered', async () => {
  const state = heldOpen(() => Promise.reject(new Error('no popup')));

  await assert.rejects(state.enter(DRIVER), /no popup/);
});

test('held state fails instead of hanging when it is never reached', async () => {
  const state = heldOpen(() => Promise.resolve());

  await assert.rejects(state.enter(DRIVER), /never reached/);
});
