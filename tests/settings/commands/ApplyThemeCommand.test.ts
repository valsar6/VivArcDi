import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApplyThemeCommand, CURRENT_THEME_KEY, THEME_COMMAND, THEME_SCHEDULE_KEY, THEME_SCHEDULE_OFF } from '../../../src/settings/commands/ApplyThemeCommand.js';
import { quietLogger } from './fakes.js';

const INSTALLER_TEXT = `To select this theme, run: ${THEME_COMMAND} vivarcdi-dark`;

function prefs(canSet: boolean, writes: unknown[][] = [], fail = false): { canSet: boolean; set: (key: string, value: unknown) => void } {
  return {
    canSet,
    set: (key, value): void => {
      writes.push([key, value]);
      if (fail) {
        throw new Error('refused');
      }
    },
  };
}

test('turns the theme schedule off before it writes the current theme', async () => {
  const writes: unknown[][] = [];
  const command = new ApplyThemeCommand(prefs(true, writes), false, 'vivarcdi-dark', quietLogger().logger);
  assert.equal(command.unavailableReason(), null);
  assert.deepEqual(await command.execute(), { kind: 'done' });
  assert.deepEqual(writes, [[THEME_SCHEDULE_KEY, THEME_SCHEDULE_OFF], [CURRENT_THEME_KEY, 'vivarcdi-dark']]);
});

test('names the installer command in a private window', () => {
  const command = new ApplyThemeCommand(prefs(true), true, 'vivarcdi-dark', quietLogger().logger);
  assert.equal(command.unavailableReason(), INSTALLER_TEXT);
});

test('names the installer command when Vivaldi cannot write preferences', () => {
  const command = new ApplyThemeCommand(prefs(false), false, 'vivarcdi-dark', quietLogger().logger);
  assert.equal(command.unavailableReason(), INSTALLER_TEXT);
});

test('reports failed with the installer command and logs a warning when the write throws', async () => {
  const { logger, sink } = quietLogger();
  const outcome = await new ApplyThemeCommand(prefs(true, [], true), false, 'vivarcdi-dark', logger).execute();
  assert.deepEqual(outcome, { kind: 'failed', message: INSTALLER_TEXT });
  assert.equal(sink.lines.filter((line) => line[0] === 'warn').length, 1);
});
