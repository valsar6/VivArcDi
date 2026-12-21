import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { waitUntil, WAIT_MS } from './savedTab.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export const PEEK_SPEC = '002';
const SOURCE_PATH = '/peek-source.html';
const LINK_PATH = '/peek-link.html';
const ATTEMPTS = 40;
const ATTEMPT_PAUSE_MS = 500;

export interface OpenPeek {
  sourceId: number;
  tabsBefore: number[];
  linkAddress: string;
}

export const containerSelector = (driver: Driver): string => driver.selector('webviewContainer');
export const openSelector = (driver: Driver): string => `${containerSelector(driver)}[data-vivarcdi-peek]`;
export const webviewOf = (driver: Driver, tabId: number): string => driver.selector('tabWebview').replace('[tab_id]', `[tab_id="${tabId}"]`);

const shiftClick = (linkAddress: string): string => `(() => {
  const link = document.createElement('a');
  link.href = ${JSON.stringify(linkAddress)};
  link.textContent = 'peek link';
  link.addEventListener('click', (event) => event.preventDefault());
  document.body.append(link);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, shiftKey: true, button: 0 }));
  link.remove();
})()`;

export function windowTabIds(driver: Driver): Promise<number[]> {
  return driver.evaluate<number[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => tab.id))`);
}

async function shiftClickUntilOpen(driver: Driver, linkAddress: string): Promise<void> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    await driver.evaluateInTab<void>(SOURCE_PATH, shiftClick(linkAddress));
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
 * Opens a local page in a tab, opens a Peek on it with a Shift+click on a cross-site link, runs a check
 * and closes every tab the check left behind. `localhost` and `127.0.0.1` are two sites for Peek.
 *
 * @param driver The lab driver.
 * @param check What to read or press while the Peek is open.
 */
export async function withPeek(driver: Driver, check: (peek: OpenPeek) => Promise<void>): Promise<void> {
  const server = createServer((request, response) => {
    const title = request.url === SOURCE_PATH ? 'Peek source' : 'Peek link';
    response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><title>${title}</title><p>${title}</p>`);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  const sourceAddress = `http://127.0.0.1:${port}${SOURCE_PATH}`;
  const linkAddress = `http://localhost:${port}${LINK_PATH}`;
  const tabsBefore = await windowTabIds(driver);
  const sourceId = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(sourceAddress)}, active: true }).then((tab) => tab.id)`);
  try {
    await driver.waitFor(`chrome.tabs.get(${sourceId}).then((tab) => tab.status === 'complete' && tab.url.startsWith(${quoteForJavaScriptSource(sourceAddress)}))`, WAIT_MS);
    await shiftClickUntilOpen(driver, linkAddress);
    await driver.waitForElement('.vivarcdi-peek-panel');
    await check({ sourceId, tabsBefore, linkAddress });
  } finally {
    await cleanUp(driver, tabsBefore);
    server.closeAllConnections();
    server.close();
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
