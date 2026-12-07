import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import scenario from './scenarios/site-controls-opens-the-site-info-popup.live.js';
import { ADDRESS_IN_TAB_BAR, ADDRESS_URL } from './scenarios/addressActions.js';

const MOVING_READINGS = 2;

function fakeDriver(calls: string[]): Driver {
  let moving = MOVING_READINGS;
  const answer = (expression: string): unknown => {
    if (expression.includes('requestAnimationFrame')) {
      const still = moving === 0;
      moving = Math.max(0, moving - 1);
      calls.push(still ? 'button still' : 'button moving');
      return still;
    }
    if (expression.includes('chrome.tabs.query')) return ADDRESS_URL;
    if (expression.includes('textContent')) return 'Connection is secure';
    if (expression.includes('classList')) return false;
    return ADDRESS_IN_TAB_BAR.before;
  };
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
    click: async (): Promise<void> => void calls.push('click'),
    press: async (key: string): Promise<void> => void calls.push(`press ${key}`),
  } as unknown as Driver;
}

test('the site controls scenario clicks only after the button stops moving', async () => {
  const calls: string[] = [];

  await scenario.run(fakeDriver(calls));

  assert.deepEqual(calls, ['button moving', 'button moving', 'button still', 'click', 'press Escape']);
});
