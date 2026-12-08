import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { openSiteInfo } from './scenarios/siteInfo.js';

const MOVING_READINGS = 2;

function fakeDriver(calls: string[]): Driver {
  let moving = MOVING_READINGS;
  const answer = (expression: string): unknown => {
    if (expression.includes('const first = read()')) {
      const still = moving === 0;
      moving = Math.max(0, moving - 1);
      calls.push(still ? 'field still' : 'field moving');
      return still;
    }
    if (expression.includes('classList')) return false;
    return { left: 0, top: 0, right: 0, bottom: 0 };
  };
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
    click: async (css: string): Promise<void> => void calls.push(css.includes('info') ? 'click info' : 'click address'),
  } as unknown as Driver;
}

test('the site info opens through the info icon once the address field stops moving', async () => {
  const calls: string[] = [];

  await openSiteInfo(fakeDriver(calls));

  assert.deepEqual(calls, ['field moving', 'field moving', 'field still', 'click address', 'click info']);
});

test('a site info popup that does not open is reported as the known issue 478', async () => {
  const driver = fakeDriver([]);
  driver.waitFor = async (expression: string): Promise<void> => {
    if (expression.includes('siteInfoPopup')) throw new Error('Timed out');
  };

  await assert.rejects(openSiteInfo(driver), /product defect.*known failure, issue #478/);
});

test('an info icon that cannot be clicked is reported as the known issue 478', async () => {
  const driver = fakeDriver([]);
  driver.click = async (css: string): Promise<void> => {
    if (css.includes('info')) throw new Error('nothing to click');
  };

  await assert.rejects(openSiteInfo(driver), /known failure, issue #478.*nothing to click/);
});
