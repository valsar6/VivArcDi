import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { pressSettingsShortcut } from './scenarios/settingsPage.js';

const ADDRESS_FIELD = 'input.address';

function fakeDriver(calls: string[]): Driver {
  return {
    selector: (): string => ADDRESS_FIELD,
    evaluate: async (expression: string): Promise<boolean> => {
      calls.push(expression);
      return false;
    },
    press: async (key: string, modifiers: string[]): Promise<void> => {
      calls.push(`press ${modifiers.join('+')}+${key}`);
    },
  } as unknown as Driver;
}

test('presses the settings shortcut with the focus on the interface', async () => {
  const calls: string[] = [];

  await pressSettingsShortcut(fakeDriver(calls));

  const focus = calls.indexOf(`document.querySelector(${JSON.stringify(ADDRESS_FIELD)})?.focus()`);
  assert.notEqual(focus, -1);
  assert.ok(focus < calls.indexOf('press Control+Alt+,'));
  assert.deepEqual(calls.filter((call) => call.includes('blur')), []);
});
