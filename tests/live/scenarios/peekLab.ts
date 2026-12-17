import type { Driver } from '../../../scripts/live/Driver.js';
import { waitUntil } from './savedTab.js';

export const PEEK_SPEC = '002';
export const LINK_ADDRESS = 'https://example.org/#peek-link';
const SOURCE_ADDRESS = 'https://example.com/#peek-source';
const SOURCE_SUFFIX = '#peek-source';
const ATTEMPTS = 40;
const ATTEMPT_PAUSE_MS = 500;

export interface OpenPeek {
  sourceId: number;
  tabsBefore: number[];
}

export const containerSelector = (driver: Driver): string => driver.selector('webviewContainer');
export const openSelector = (driver: Driver): string => `${containerSelector(driver)}[data-vivarcdi-peek]`;
export const webviewOf = (driver: Driver, tabId: number): string => driver.selector('tabWebview').replace('[tab_id]', `[tab_id="${tabId}"]`);

const SHIFT_CLICK = `(() => {
  const link = document.createElement('a');
  link.href = ${JSON.stringify(LINK_ADDRESS)};
  link.textContent = 'peek link';
  link.addEventListener('click', (event) => event.preventDefault());
  document.body.append(link);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, shiftKey: true, button: 0 }));
  link.remove();
})()`;

export function windowTabIds(driver: Driver): Promise<number[]> {
  return driver.evaluate<number[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => tab.id))`);
}

async function shiftClickUntilOpen(driver: Driver): Promise<void> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    await driver.evaluateInTab<void>(SOURCE_SUFFIX, SHIFT_CLICK);
    if (await driver.exists(openSelector(driver))) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, ATTEMPT_PAUSE_MS));
  }
  throw new Error('a Shift+click on a link did not open a Peek');
}

async function cleanUp(driver: Driver, tabsBefore: number[]): Promise<void> {
  await driver.evaluate(`(async () => {
    document.querySelector('.vivarcdi-peek-close')?.click();
    const keep = ${JSON.stringify(tabsBefore)};
    const extra = (await chrome.tabs.query({ currentWindow: true })).filter((tab) => !keep.includes(tab.id));
    await chrome.tabs.remove(extra.map((tab) => tab.id));
  })()`);
}

/**
 * Opens a page in a tab, opens a Peek on it with a Shift+click on a link, runs a check and closes
 * every tab the check left behind.
 *
 * @param driver The lab driver.
 * @param check What to read or press while the Peek is open.
 */
export async function withPeek(driver: Driver, check: (peek: OpenPeek) => Promise<void>): Promise<void> {
  const tabsBefore = await windowTabIds(driver);
  const sourceId = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(SOURCE_ADDRESS)}, active: true }).then((tab) => tab.id)`);
  try {
    await shiftClickUntilOpen(driver);
    await driver.waitForElement('.vivarcdi-peek-panel');
    await check({ sourceId, tabsBefore });
  } finally {
    await cleanUp(driver, tabsBefore);
  }
}

/**
 * @param driver The lab driver.
 * @param expectedTabs The ids of the tabs the window must still have.
 * @throws {Error} When the Peek is still open, or a tab was opened or closed.
 */
export async function expectClosedWithTabs(driver: Driver, expectedTabs: number[]): Promise<void> {
  await waitUntil(driver, `!document.querySelector(${JSON.stringify(openSelector(driver))}) && !document.querySelector('.vivarcdi-peek-panel')`);
  const ids = await windowTabIds(driver);
  const wanted = [...expectedTabs].sort((a, b) => a - b);
  if (JSON.stringify([...ids].sort((a, b) => a - b)) !== JSON.stringify(wanted)) {
    throw new Error(`the Peek closed but the tabs changed: expected ${JSON.stringify(wanted)}, found ${JSON.stringify(ids)}`);
  }
}
