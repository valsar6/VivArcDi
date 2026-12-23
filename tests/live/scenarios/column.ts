import type { Driver } from '../../../scripts/live/Driver.js';
import { LONG_LIST } from '../fixtures/40-tabs.js';
import { settleLayout } from './waits.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const TOLERANCE = 1;
export const SETTLE_MS = 1500;

export function column(driver: Driver): string {
  return quoteForJavaScriptSource(driver.selector('tabsContainer'));
}

export async function openTabs(driver: Driver, count = LONG_LIST.length): Promise<void> {
  await driver.evaluate(`(async () => {
    for (const url of ${JSON.stringify(LONG_LIST.slice(0, count))}) {
      await chrome.tabs.create({ url, active: false });
    }
  })()`);
  await driver.waitFor(`document.querySelectorAll(${quoteForJavaScriptSource(driver.selector('tabStrip'))} + ' .tab-position').length >= ${count}`);
  await settleLayout(driver);
}

export async function pinOneTab(driver: Driver): Promise<void> {
  await driver.evaluate(`(async () => {
    const tab = await chrome.tabs.create({ url: 'about:blank#pinned', active: false });
    await chrome.tabs.update(tab.id, { pinned: true });
  })()`);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(driver.selector('pinnedTab'))}) !== null`);
}

export async function openLongFolder(driver: Driver, rows = LONG_LIST.length): Promise<void> {
  await driver.evaluate(`(() => {
    const section = document.querySelector('[data-vivarcdi-folders]');
    section.removeAttribute('data-vivarcdi-empty');
    section.removeAttribute('hidden');
    for (let index = 0; index < ${rows}; index += 1) {
      const row = document.createElement('div');
      row.setAttribute('role', 'treeitem');
      row.setAttribute('data-live-row', '');
      row.textContent = 'Row ' + index;
      section.append(row);
    }
  })()`);
  await settleLayout(driver);
}

export function scrollers(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`(() => [...document.querySelectorAll(${quoteForJavaScriptSource(driver.selector('tabBar') + ' *')})]
    .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + ${TOLERANCE})
    .map((element) => element.id || (element.hasAttribute('data-vivarcdi-folders') ? 'folders' : element.className)))()`);
}

export async function removeLongFolder(driver: Driver): Promise<void> {
  await driver.evaluate(`document.querySelectorAll('[data-live-row]').forEach((row) => row.remove())`);
}
