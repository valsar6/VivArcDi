import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { sideBySide, tiledTabs, waitForTiledWebviews, WAIT_MS } from './savedTab.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const LINK = '#peek-link';
const OPEN_PEEK = '#webview-container[data-vivarcdi-peek]';
const SPLIT_BUTTON = '[data-vivarcdi-peek] .vivarcdi-peek-split';
const CLICK_ATTEMPTS = 5;
const PEEK_WAIT_MS = 3_000;

function pageOn(host: string, port: number, path: string): string {
  return `http://${host}:${port}${path}`;
}

async function opened(driver: Driver): Promise<boolean> {
  try {
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(OPEN_PEEK)}) !== null`, PEEK_WAIT_MS);
    return true;
  } catch {
    return false;
  }
}

async function openPeekFromLink(driver: Driver, start: string): Promise<void> {
  for (let attempt = 0; attempt < CLICK_ATTEMPTS; attempt += 1) {
    await driver.clickInTab(start.slice(start.lastIndexOf('/')), LINK);
    if (await opened(driver)) {
      return;
    }
  }
  throw new Error('the link of the pinned page never opened the Peek');
}

const scenario: Scenario = {
  name: 'peek split view tiles the page with the pinned page',
  spec: '015',
  run: async (driver) => {
    const server = createServer((request, response) => {
      const next = pageOn('localhost', (server.address() as AddressInfo).port, '/next.html');
      const body = request.url === '/start.html' ? `<a id="peek-link" target="_blank" href="${next}">next</a>` : '<p>next</p>';
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><title>015</title>${body}`);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const start = pageOn('127.0.0.1', (server.address() as AddressInfo).port, '/start.html');
    const created = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(start)}, active: true }).then((tab) => tab.id)`);
    try {
      await driver.evaluate(`chrome.tabs.update(${created}, { pinned: true })`);
      await driver.waitFor(`chrome.tabs.get(${created}).then((tab) => tab.status === 'complete' && tab.pinned)`, WAIT_MS);
      await openPeekFromLink(driver, start);
      await driver.click(SPLIT_BUTTON);
      await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(OPEN_PEEK)}) === null`);
      await driver.waitFor(`chrome.tabs.get(${created}).then((tab) => JSON.parse(tab.vivExtData || '{}').tiling?.id)`, WAIT_MS);
      const tabs = await tiledTabs(driver);
      const source = tabs.find((tab) => tab.id === created);
      const peeked = tabs.find((tab) => tab.id !== created && tab.group !== null && tab.group === source?.group);
      if (source === undefined || peeked === undefined) {
        throw new Error(`the pinned page and the Peek page were not tiled together: ${JSON.stringify(tabs)}`);
      }
      await waitForTiledWebviews(driver, [source.id, peeked.id]);
      if (!(await sideBySide(driver, source.id, peeked.id))) {
        throw new Error('the pinned page and the Peek page are tiled but not side by side');
      }
    } finally {
      await driver.evaluate(`chrome.tabs.query({ url: 'http://localhost/*' }).then((tabs) => chrome.tabs.remove(tabs.map((tab) => tab.id)))`);
      await driver.evaluate(`chrome.tabs.remove(${created}).catch(() => undefined)`);
      server.closeAllConnections();
      server.close();
    }
  },
};

export default scenario;
