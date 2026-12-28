import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Rgba } from './vivaldiSkin.js';
import { contrast, DARK_THEME, hex, LIGHT_THEME, MIN_CONTRAST, opaque, overBackground, parseComputed, withTheme } from './vivaldiSkin.js';

const BAR = '.vivarcdi-command-bar';
const SELECTED = `${BAR}-row[aria-selected="true"]`;
const TITLE = `${BAR}-title`;
const HOST = `${BAR}-host`;
const PAGE_TITLE = 'VivArcDi selection page';
const WAIT_MS = 15_000;

interface Reading {
  fill: string;
  titleColor: string;
  hostColor: string;
}

interface Page {
  address: string;
  close: () => Promise<void>;
}

async function servePage(): Promise<Page> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end(`<!doctype html><title>${PAGE_TITLE}</title><p>Live check</p>`);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    address: `http://127.0.0.1:${port}/selection`,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}

async function addToHistory(driver: Driver, address: string): Promise<void> {
  const url = quoteForJavaScriptSource(address);
  const recorded = await driver.evaluate<boolean>(`(async () => {
    const tab = await chrome.tabs.create({ url: ${url}, active: false });
    let found = false;
    for (let attempt = 0; attempt < 100 && !found; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const items = await new Promise((resolve) => chrome.history.search({ text: ${url}, maxResults: 5, startTime: 0 }, resolve));
      found = Array.isArray(items) && items.some((entry) => entry.url === ${url});
    }
    await chrome.tabs.remove(tab.id).catch(() => undefined);
    return found;
  })()`);
  if (!recorded) {
    throw new Error(`the page ${address} never reached the history of the lab`);
  }
}

async function openBar(driver: Driver): Promise<void> {
  await driver.evaluate(`document.querySelector(${quoteForJavaScriptSource(driver.selector('addressField'))})?.focus()`);
  await driver.press('n', ['Meta', 'Alt']);
  await driver.waitFor(
    `(() => { const host = document.querySelector(${quoteForJavaScriptSource(`${SELECTED} ${HOST}`)}); return host !== null && (host.textContent ?? '').trim() !== ''; })()`,
    WAIT_MS,
  );
}

async function closeBar(driver: Driver): Promise<void> {
  await driver.press('Escape');
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(BAR)}) === null`, WAIT_MS);
}

function readRow(driver: Driver): Promise<Reading> {
  return driver.evaluate<Reading>(`(() => {
    const row = document.querySelector(${quoteForJavaScriptSource(SELECTED)});
    const title = row?.querySelector(${quoteForJavaScriptSource(TITLE)});
    const host = row?.querySelector(${quoteForJavaScriptSource(HOST)});
    if (row === null || row === undefined || title === null || title === undefined || host === null || host === undefined) {
      return { fill: '', titleColor: '', hostColor: '' };
    }
    return {
      fill: getComputedStyle(row).backgroundColor,
      titleColor: getComputedStyle(title).color,
      hostColor: getComputedStyle(host).color,
    };
  })()`);
}

function ratioOf(ink: string, surface: Rgba): number {
  const parsed = parseComputed(ink);
  if (parsed === null) {
    throw new Error(`cannot read the ink color ${JSON.stringify(ink)}`);
  }
  return contrast(overBackground(parsed, surface), surface);
}

function checkReading(theme: string, reading: Reading): void {
  const fill = parseComputed(reading.fill);
  if (fill === null) {
    throw new Error(`${theme}: the command bar shows no selected row with a host to read`);
  }
  const surface = opaque(fill);
  const title = ratioOf(reading.titleColor, surface);
  const host = ratioOf(reading.hostColor, surface);
  if (title < MIN_CONTRAST || host < MIN_CONTRAST) {
    throw new Error(`${theme}: the selected row has title ${reading.titleColor} and host ${reading.hostColor} on ${hex(surface)}: ${title.toFixed(2)}:1 and ${host.toFixed(2)}:1, under ${MIN_CONTRAST}:1`);
  }
}

const scenario: Scenario = {
  name: 'the selected row of the command bar is readable in light and dark mode',
  spec: '005',
  run: async (driver) => {
    const page = await servePage();
    try {
      await addToHistory(driver, page.address);
      for (const theme of [LIGHT_THEME, DARK_THEME]) {
        await withTheme(driver, theme, async () => {
          await openBar(driver);
          try {
            checkReading(theme, await readRow(driver));
          } finally {
            await closeBar(driver);
          }
        });
      }
    } finally {
      await driver.evaluate(`chrome.history.deleteUrl({ url: ${quoteForJavaScriptSource(page.address)} })`).catch(() => undefined);
      await page.close();
    }
  },
};

export default scenario;
