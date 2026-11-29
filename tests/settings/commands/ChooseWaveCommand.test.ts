import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChooseWaveCommand } from '../../../src/settings/commands/ChooseWaveCommand.js';

function wavesRejecting(error: Error | undefined, calls: unknown[][] = []): { choose: (id: string, choice: { readonly confirmed: boolean }) => Promise<void> } {
  return {
    choose: async (id, choice): Promise<void> => {
      calls.push([id, choice.confirmed]);
      if (error !== undefined) {
        throw error;
      }
      await Promise.resolve();
    },
  };
}

test('chooses the wave with the confirmation flag and reports done', async () => {
  const calls: unknown[][] = [];
  const outcome = await new ChooseWaveCommand(wavesRejecting(undefined, calls), 'still-water', true).execute();
  assert.deepEqual(outcome, { kind: 'done' });
  assert.deepEqual(calls, [['still-water', true]]);
});

test('reports failed with the message of the error', async () => {
  const outcome = await new ChooseWaveCommand(wavesRejecting(new Error('Needs a confirmation')), 'still-water', false).execute();
  assert.deepEqual(outcome, { kind: 'failed', message: 'Needs a confirmation' });
});

test('reports failed with the text of a thrown value that is no error', async () => {
  const outcome = await new ChooseWaveCommand(wavesRejecting('refused' as unknown as Error), 'still-water', false).execute();
  assert.deepEqual(outcome, { kind: 'failed', message: 'refused' });
});
