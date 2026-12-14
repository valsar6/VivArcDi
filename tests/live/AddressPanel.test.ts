import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { openPanelByFocus } from './scenarios/addressEdit.js';

interface Fake {
  driver: Driver;
  actions: string[];
}

const PILL = { left: 0, top: 0, right: 10, bottom: 10 };

function fakeDriver(opensOnFocus: boolean[]): Fake {
  const actions: string[] = [];
  let attempt = 0;
  const driver = {
    evaluate: async (expression: string): Promise<unknown> => {
      if (!expression.includes('getBoundingClientRect')) {
        actions.push(expression.includes('blur') ? 'blur' : 'focus');
        return undefined;
      }
      return PILL;
    },
    waitFor: async (expression: string): Promise<void> => {
      if (!expression.includes('data-vivarcdi-popup')) return;
      const opens = opensOnFocus[attempt] ?? true;
      attempt += 1;
      if (!opens) throw new Error(`Timed out waiting for ${expression}`);
    },
    waitForElement: async (): Promise<void> => undefined,
  } as unknown as Driver;
  return { driver, actions };
}

test('the panel opens on the first focus when the field answers it', async () => {
  const { driver, actions } = fakeDriver([true]);

  const pill = await openPanelByFocus(driver);

  assert.deepEqual(actions, ['focus']);
  assert.deepEqual(pill, PILL);
});

test('a first focus that does not open the panel is given back and tried once more', async () => {
  const { driver, actions } = fakeDriver([false, true]);

  const pill = await openPanelByFocus(driver);

  assert.deepEqual(actions, ['focus', 'blur', 'focus']);
  assert.deepEqual(pill, PILL);
});

test('the panel reports the focused field when the second focus does not open it either', async () => {
  const { driver } = fakeDriver([false, false]);

  await assert.rejects(openPanelByFocus(driver), /the address edit panel did not open on the focused address field/);
});
