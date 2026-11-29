import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIVATE } from '../../../src/modules/settingspage/bridge/WindowPrefsProtocol.js';
import type { WindowPrefsApi } from '../../../src/modules/settingspage/bridge/WindowPrefsProtocol.js';
import { BridgeCallError } from '../../../src/settings/BridgeCaller.js';
import { SAVE_FAILED_TEXT, WriteWindowPrefCommand } from '../../../src/settings/commands/WriteWindowPrefCommand.js';

function prefsRejecting(error: Error | undefined, writes: unknown[][] = []): WindowPrefsApi {
  return {
    get: (): Promise<unknown> => Promise.resolve(undefined),
    set: async (key: string, value: unknown): Promise<void> => {
      writes.push([key, value]);
      if (error !== undefined) {
        throw error;
      }
      await Promise.resolve();
    },
  };
}

test('writes the preference and reports done', async () => {
  const writes: unknown[][] = [];
  const outcome = await new WriteWindowPrefCommand(prefsRejecting(undefined, writes), 'show_name', false).execute();
  assert.deepEqual(outcome, { kind: 'done' });
  assert.deepEqual(writes, [['show_name', false]]);
});

test('reports failed with the message of the error', async () => {
  const outcome = await new WriteWindowPrefCommand(prefsRejecting(new Error('Vivaldi said no')), 'show_name', false).execute();
  assert.deepEqual(outcome, { kind: 'failed', message: 'Vivaldi said no' });
});

test('reports failed with the fixed text when the error has no message', async () => {
  const empty = await new WriteWindowPrefCommand(prefsRejecting(new Error('')), 'show_name', false).execute();
  const bare = await new WriteWindowPrefCommand(prefsRejecting('nope' as unknown as Error), 'show_name', false).execute();
  assert.deepEqual(empty, { kind: 'failed', message: SAVE_FAILED_TEXT });
  assert.deepEqual(bare, { kind: 'failed', message: SAVE_FAILED_TEXT });
});

test('reports private when the window answers private', async () => {
  const error = new BridgeCallError(PRIVATE, 'Not in a private window.');
  const outcome = await new WriteWindowPrefCommand(prefsRejecting(error), 'show_name', false).execute();
  assert.deepEqual(outcome, { kind: 'private', message: 'Not in a private window.' });
});
