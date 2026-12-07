import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Driver } from '../../scripts/live/Driver.js';
import { clickInPage } from './scenarios/popupWindows.js';

const PAGE_AREA = '#webview-container';

test('a click on the page is sent inside the tab after the pointer moves over it', async () => {
  const calls: string[] = [];
  const driver = {
    selector: (): string => PAGE_AREA,
    evaluate: async (expression: string): Promise<string> => {
      assert.doesNotMatch(expression, /focus\(/);
      return 'file:///';
    },
    hover: async (css: string): Promise<void> => void calls.push(`hover ${css}`),
    click: async (css: string): Promise<void> => void calls.push(`click ${css}`),
    clickInTab: async (url: string, css: string): Promise<void> => void calls.push(`click in ${url} ${css}`),
  } as unknown as Driver;

  await clickInPage(driver);

  assert.deepEqual(calls, [`hover ${PAGE_AREA}`, 'click in file:/// h1']);
});
