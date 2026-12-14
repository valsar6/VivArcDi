import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { clickOutsidePopup } from './scenarios/outsideClick.js';

interface Fake {
  driver: Driver;
  calls: string[];
  expressions: string[];
}

function fakeDriver(answer: unknown): Fake {
  const calls: string[] = [];
  const expressions: string[] = [];
  const driver = {
    selector: (name: string): string => (name === 'tabStrip' ? '.tab-strip' : name),
    evaluate: async (expression: string): Promise<unknown> => {
      expressions.push(expression);
      return answer;
    },
    clickAt: async (point: { x: number; y: number }): Promise<void> => void calls.push(`click ${point.x},${point.y}`),
  } as unknown as Driver;
  return { driver, calls, expressions };
}

test('the outside click lands on the clear point of the chrome', async () => {
  const { driver, calls, expressions } = fakeDriver({ x: 11, y: 276, hit: 'div.tab-strip' });

  await clickOutsidePopup(driver, '.button-popup');

  assert.deepEqual(calls, ['click 11,276']);
  assert.equal(expressions.length, 1);
  assert.match(expressions[0] ?? '', /\.tab-strip/);
  assert.match(expressions[0] ?? '', /button-popup/);
});

test('the outside click says when no clear point is in the window', async () => {
  const { driver, calls } = fakeDriver({ x: -1, y: -1, hit: 'no clear point outside the popup' });

  await assert.rejects(clickOutsidePopup(driver, '.button-popup'), /no clear point outside the popup/);
  assert.deepEqual(calls, []);
});
