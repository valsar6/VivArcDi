import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SaveOutcome } from '../../../src/core/browser/SavingStorage.js';
import { ToggleModuleCommand } from '../../../src/settings/commands/ToggleModuleCommand.js';
import type { ChoicesPatch } from '../../../src/settings/SettingsChoices.js';

function commandSaving(outcome: SaveOutcome, patches: ChoicesPatch[] = []): ToggleModuleCommand {
  const choices = { set: (patch: ChoicesPatch): Promise<SaveOutcome> => Promise.resolve((patches.push(patch), outcome)) };
  return new ToggleModuleCommand(choices, 'copy-url', false);
}

test('writes the module switch and reports done when it is saved', async () => {
  const patches: ChoicesPatch[] = [];
  assert.deepEqual(await commandSaving('saved', patches).execute(), { kind: 'done' });
  assert.deepEqual(patches, [{ modules: { 'copy-url': false } }]);
});

test('reports done when the switch is kept in memory only', async () => {
  assert.deepEqual(await commandSaving('memory').execute(), { kind: 'done' });
});

test('reports failed with no message when the save fails', async () => {
  assert.deepEqual(await commandSaving('failed').execute(), { kind: 'failed', message: '' });
});
