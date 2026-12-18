import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { NO_LAB } from './fakes.js';
import scenario from './scenarios/the-separator-and-the-minus-work-on-the-pinned-group.live.js';

const UNLOADED = 99;

function fakeDriver(calls: string[]): Driver {
  let tabs = 0;
  const answer = (expression: string): unknown => {
    if (expression.includes('chrome.tabs.create')) return ++tabs;
    if (expression.includes('discarded')) return expression.includes('filter') ? [UNLOADED] : [];
    return undefined;
  };
  return {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => answer(expression),
    waitFor: async (): Promise<void> => undefined,
    waitForElement: async (): Promise<void> => undefined,
    press: async (): Promise<void> => undefined,
    hover: async (css: string): Promise<void> => void calls.push(`hover ${css}`),
    click: async (css: string): Promise<void> => void calls.push(`click ${css}`),
  } as unknown as Driver;
}

test('the pinned group scenario hovers the minus before it clicks it', async () => {
  const calls: string[] = [];
  const minus = '.pinnedGroup [data-vivarcdi-pinned-last] [data-vivarcdi-pinned-minus]';

  await scenario.run(fakeDriver(calls), NO_LAB);

  assert.deepEqual(calls, [`hover ${minus}`, `click ${minus}`]);
});
