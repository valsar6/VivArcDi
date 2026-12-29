import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { LabControl } from '../../../scripts/live/LabRestart.js';

const SETTINGS_KEY = 'vivarcdi.settings';
const MODULE_ID = 'unread-dot';
const DEFAULT_WAVES = 'still-water';
const MARK = 'data-vivarcdi-unread';
const DATA_MEMBER = 'vivarcdi:data';
export const MINUS = '[data-vivarcdi-tile-minus]';
const POLL_MS = 100;
export const COUNT_TITLE = '(3) Lab';
export const PLAIN_TITLE = 'Lab';
export const FAVORITE_TILES = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';
export const PINNED_TILES = '[data-vivarcdi-tile-source="pinned"]';
export const TILE_WAIT_MS = 15_000;

export interface TitleSite {
  /** The address of the page whose title the lab sets. */
  page: string;
  /** Sets the title that the page takes within a moment. */
  setTitle(text: string): void;
  close(): Promise<void>;
}

interface Kept {
  waves: string;
  modules: Record<string, unknown>;
}

function keptChoices(stored: string | undefined): Kept {
  const fallback: Kept = { waves: DEFAULT_WAVES, modules: {} };
  if (typeof stored !== 'string') {
    return fallback;
  }
  try {
    const parsed = JSON.parse(stored) as Record<string, unknown>;
    const data = (DATA_MEMBER in parsed ? parsed[DATA_MEMBER] : parsed) as Partial<Kept>;
    return { waves: typeof data.waves === 'string' ? data.waves : DEFAULT_WAVES, modules: data.modules ?? {} };
  } catch {
    return fallback;
  }
}

/**
 * Turns the unread dot on in the stored settings, restarts Vivaldi, runs the body on the new driver and
 * writes the stored settings back.
 *
 * @param driver The lab driver before the restart.
 * @param lab What the scenario may ask of the lab.
 * @param body The check, run on the driver of the restarted Vivaldi.
 */
export async function withUnreadDot(driver: Driver, lab: LabControl, body: (driver: Driver) => Promise<void>): Promise<void> {
  const key = quoteForJavaScriptSource(SETTINGS_KEY);
  const stored = await driver.storage<string>(SETTINGS_KEY);
  const kept = keptChoices(stored);
  const text = JSON.stringify({ waves: kept.waves, modules: { ...kept.modules, [MODULE_ID]: true } });
  await driver.evaluate(`chrome.storage.local.set({ [${key}]: ${quoteForJavaScriptSource(text)} })`);
  let current = driver;
  try {
    current = await lab.restart();
    await body(current);
  } finally {
    const restore = stored === undefined ? `chrome.storage.local.remove(${key})` : `chrome.storage.local.set({ [${key}]: ${quoteForJavaScriptSource(stored)} })`;
    await current.evaluate(restore).catch(() => undefined);
  }
}

/**
 * Serves, on the loopback address, `/page`, whose script polls `/title` and sets `document.title` to the answer.
 *
 * @returns The address of the page, a way to change the title and a way to stop the server.
 */
export async function startTitleSite(): Promise<TitleSite> {
  let title = PLAIN_TITLE;
  const script = `const follow = async () => { document.title = await (await fetch('/title', { cache: 'no-store' })).text(); setTimeout(follow, ${POLL_MS}); }; follow();`;
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    if (path === '/title') {
      response.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end(title);
    } else if (path === '/page') {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><title>${title}</title><p>Title site</p><script>${script}</script>`);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    page: `http://127.0.0.1:${port}/page`,
    setTitle: (text: string): void => {
      title = text;
    },
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}

/**
 * @param driver The lab driver.
 * @param page The address of the title site page.
 * @returns The id of a loaded tab of that page, which a click on its Favorite tile opened.
 */
export async function waitForPageTab(driver: Driver, page: string): Promise<number> {
  const found = `chrome.tabs.query({}).then((all) => all.find((tab) => (tab.url || '') === ${quoteForJavaScriptSource(page)} && tab.status === 'complete')?.id ?? null)`;
  await driver.waitFor(`${found}.then((id) => id !== null)`, TILE_WAIT_MS);
  return driver.evaluate<number>(found);
}

/**
 * Opens the page in a pinned tab and waits for its tile under the Favorites.
 *
 * @param driver The lab driver.
 * @param page The address of the title site page.
 * @returns The id of the tab, which is the id of its tile.
 */
export async function pinPage(driver: Driver, page: string): Promise<number> {
  const id = await driver.evaluate<number>(`(async () => {
    const tab = await chrome.tabs.create({ url: ${quoteForJavaScriptSource(page)}, active: true });
    await chrome.tabs.update(tab.id, { pinned: true });
    return tab.id;
  })()`);
  await driver.waitForElement(`${PINNED_TILES} [data-vivarcdi-tile="${id}"]`);
  await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.status === 'complete')`, TILE_WAIT_MS);
  return id;
}

/**
 * Closes every tab of the page.
 *
 * @param driver The lab driver.
 * @param page The address of the title site page.
 */
export function closePageTabs(driver: Driver, page: string): Promise<void> {
  return driver.evaluate(`chrome.tabs.query({}).then((all) => Promise.all(all.filter((tab) => (tab.url || tab.pendingUrl || '') === ${quoteForJavaScriptSource(page)}).map((tab) => chrome.tabs.remove(tab.id).catch(() => undefined))))`);
}

/**
 * @param driver The lab driver.
 * @param tile The selector of the tile.
 * @param shown Whether the tile is to carry the dot.
 * @throws {Error} When the tile does not follow in time.
 */
export function waitForDot(driver: Driver, tile: string, shown: boolean): Promise<void> {
  const expression = `document.querySelector(${quoteForJavaScriptSource(tile)})?.hasAttribute('${MARK}') === ${shown}`;
  return driver.waitFor(expression, TILE_WAIT_MS).catch(() => Promise.reject(new Error(`the tile ${tile} ${shown ? 'shows no dot' : 'still shows the dot'} while its page title is "${shown ? COUNT_TITLE : PLAIN_TITLE}"`)));
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Layout {
  tile: { width: number; height: number };
  dot: Box;
  others: Array<{ name: string; box: Box }>;
}

/**
 * @param driver The lab driver.
 * @param tile The selector of the tile.
 * @returns The size of the tile, the box of the dot and the boxes of the icon and the minus, relative to the tile.
 */
export function layoutOf(driver: Driver, tile: string): Promise<Layout> {
  return driver.evaluate<Layout>(`(() => {
    const tile = document.querySelector(${JSON.stringify(tile)});
    const style = getComputedStyle(tile, '::after');
    const width = tile.clientWidth;
    const height = tile.clientHeight;
    const size = { width: parseFloat(style.width), height: parseFloat(style.height) };
    const right = parseFloat(style.right);
    const bottom = parseFloat(style.bottom);
    const dot = { left: width - right - size.width, top: height - bottom - size.height, right: width - right, bottom: height - bottom };
    const origin = tile.getBoundingClientRect();
    const relative = (element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left - origin.left - tile.clientLeft, top: box.top - origin.top - tile.clientTop, right: box.right - origin.left - tile.clientLeft, bottom: box.bottom - origin.top - tile.clientTop };
    };
    const others = [...tile.querySelectorAll(${JSON.stringify(`img, span, ${MINUS}`)})]
      .filter((element) => element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0)
      .map((element) => ({ name: element.matches(${JSON.stringify(MINUS)}) ? 'the pinned minus' : 'the icon', box: relative(element) }));
    return { tile: { width, height }, dot, others };
  })()`);
}

/**
 * @param box A box.
 * @returns Its corners in words.
 */
export function describe(box: Box): string {
  return `${box.left},${box.top} to ${box.right},${box.bottom}`;
}

/**
 * @param first A box.
 * @param second Another box.
 * @returns Whether they share an area.
 */
export function overlaps(first: Box, second: Box): boolean {
  return first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top;
}
