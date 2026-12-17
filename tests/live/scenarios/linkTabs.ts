import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { settleLayout } from './waits.js';
import type { SavedTab } from './savedTab.js';

export interface LinkTab {
  id: number;
  url: string;
}

const tabsOfLink = (bookmarkId: string): string => `chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs
  .filter((tab) => { try { return JSON.parse(tab.vivExtData || '{}').vivarcdi?.bookmarkId === ${quoteForJavaScriptSource(bookmarkId)}; } catch { return false; } })
  .map((tab) => ({ id: tab.id, url: tab.url || tab.pendingUrl || '' })))`;

/**
 * @param driver The lab driver.
 * @param bookmarkId The bookmark of a link.
 * @returns The tabs of the window that are the tab of that link.
 */
export function tabsOfBookmark(driver: Driver, bookmarkId: string): Promise<LinkTab[]> {
  return driver.evaluate<LinkTab[]>(tabsOfLink(bookmarkId));
}

/**
 * @param driver The lab driver.
 * @returns How many tabs of the tab list have a height, that is, how many the list shows.
 */
export function shownTabs(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`[...document.querySelectorAll(${JSON.stringify(`${driver.selector('tabStrip')} .tab-position`)})]
    .filter((slot) => slot.getBoundingClientRect().height > 0).length`);
}

/**
 * Presses the row of a link and waits until its tab exists and shows the address.
 *
 * @param driver The lab driver.
 * @param saved The saved link.
 * @param address The address the tab shows once it is loaded; a prefix is enough.
 */
export async function openLinkTab(driver: Driver, saved: SavedTab, address: string): Promise<void> {
  await driver.click(saved.row);
  await driver.waitFor(`${tabsOfLink(saved.bookmarkId)}.then((found) => found.some((tab) => tab.url.startsWith(${quoteForJavaScriptSource(address)})))`);
  await settleLayout(driver);
}

/**
 * Closes the tab of a link, so that nothing is left in the window.
 *
 * @param driver The lab driver.
 * @param bookmarkId The bookmark of the link.
 */
export async function closeLinkTabs(driver: Driver, bookmarkId: string): Promise<void> {
  await driver.evaluate(`${tabsOfLink(bookmarkId)}.then((found) => chrome.tabs.remove(found.map((tab) => tab.id))).then(() => true)`);
}
