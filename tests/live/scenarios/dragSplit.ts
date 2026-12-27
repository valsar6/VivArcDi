import type { Driver, Point } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { startLinkSite } from './linkSite.js';
import type { LinkSite } from './linkSite.js';
import { createSavedTab, removeSavedTab, waitForTiledWebviews, waitUntil } from './savedTab.js';
import type { SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { settleLayout } from './waits.js';

export type Edge = 'left' | 'right' | 'top' | 'bottom';
export type Source = 'link' | 'tile';

export const AREA = '[data-vivarcdi-drop-area]';
export const GRID = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';
export const FOLDERS = '[data-vivarcdi-folders]';
const PAGE_PATH = '/links';
const DROPPED_PATH = '/login';
const SIDE_SHARE = 1 / 6;
const MIDDLE = 1 / 2;

export interface SplitTab {
  id: number;
  url: string;
  pinned: boolean;
  group: string | null;
  index: number | null;
  bookmarkId: string | null;
  favoriteId: string | null;
}

export interface Dragged {
  site: LinkSite;
  pageId: number;
  saved: SavedTab;
  kind: Source;
}

/**
 * @param driver The lab driver.
 * @returns The tabs of the window with what the split and the link of each one say.
 */
export function readTabs(driver: Driver): Promise<SplitTab[]> {
  return driver.evaluate<SplitTab[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => {
    const data = JSON.parse(tab.vivExtData || '{}');
    return { id: tab.id, url: tab.url || tab.pendingUrl || '', pinned: tab.pinned === true, group: data.tiling?.id ?? null, index: data.tiling?.index ?? null, bookmarkId: data.vivarcdi?.bookmarkId ?? null, favoriteId: data.vivarcdi?.favoriteId ?? null };
  }))`);
}

/**
 * @param tabs The tabs of the window.
 * @param dragged What was dragged.
 * @returns The tab that belongs to the link or tile, if there is one.
 */
export function tabOfDragged(tabs: SplitTab[], dragged: Pick<Dragged, 'kind' | 'saved'>): SplitTab | undefined {
  return tabs.find((tab) => (dragged.kind === 'link' ? tab.bookmarkId : tab.favoriteId) === dragged.saved.bookmarkId);
}

/**
 * @param driver The lab driver.
 * @param edge The edge of the page.
 * @returns A point of the outer third of `#webview-container` on that edge, near the middle of the side, so that no corner decides.
 */
export async function pointOnEdge(driver: Driver, edge: Edge): Promise<Point> {
  const box = await driver.evaluate<{ x: number; y: number; width: number; height: number } | null>(
    `(() => { const box = document.querySelector(${quoteForJavaScriptSource(driver.selector('webviewContainer'))})?.getBoundingClientRect();
      return box ? { x: box.x, y: box.y, width: box.width, height: box.height } : null; })()`,
  );
  if (box === null || box.width <= 0 || box.height <= 0) {
    throw new Error(`the page area has no size: ${JSON.stringify(box)}`);
  }
  const along = { x: box.x + box.width * MIDDLE, y: box.y + box.height * MIDDLE };
  const points: Record<Edge, Point> = {
    left: { x: box.x + box.width * SIDE_SHARE, y: along.y },
    right: { x: box.x + box.width * (1 - SIDE_SHARE), y: along.y },
    top: { x: along.x, y: box.y + box.height * SIDE_SHARE },
    bottom: { x: along.x, y: box.y + box.height * (1 - SIDE_SHARE) },
  };
  return points[edge];
}

async function describeArea(driver: Driver): Promise<string> {
  return driver.evaluate<string>(`(() => {
    const overlay = document.querySelector('[data-vivarcdi-drop-overlay]');
    const area = document.querySelector(${quoteForJavaScriptSource(AREA)});
    return 'overlay ' + (overlay ? 'present' : 'absent') + ', area ' + (area ? 'present' : 'absent') + (area ? ', hidden ' + area.hasAttribute('hidden') + ', data-edge ' + area.getAttribute('data-edge') : '');
  })()`);
}

/**
 * @param driver The lab driver.
 * @param edge The edge the area must show.
 * @returns A wait for the drop area to be visible on that edge, to run while the button is held.
 */
export function areaShown(driver: Driver, edge: Edge): () => Promise<void> {
  return async () => {
    try {
      await waitUntil(driver, `(() => { const area = document.querySelector(${quoteForJavaScriptSource(AREA)}); return area !== null && !area.hasAttribute('hidden') && area.getAttribute('data-edge') === ${quoteForJavaScriptSource(edge)}; })()`);
    } catch (error) {
      throw new Error(`the ${edge} drop area did not show while the button was held (${await describeArea(driver)})`, { cause: error });
    }
  };
}

async function removeTabs(driver: Driver, dragged: Dragged): Promise<void> {
  const tabs = await readTabs(driver);
  const own = tabs.filter((tab) => tab.id === dragged.pageId || tab.bookmarkId === dragged.saved.bookmarkId || tab.favoriteId === dragged.saved.bookmarkId);
  await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(own.map((tab) => tab.id))}).then(() => true, () => true)`);
}

/**
 * Gives the window an http page on screen and a link or a tile with no tab, runs a check, and takes everything away.
 *
 * @param driver The lab driver.
 * @param kind Whether to seed a link of a folder or a Favorites tile.
 * @param check What to look at.
 */
export async function withDragged(driver: Driver, kind: Source, check: (dragged: Dragged) => Promise<void>): Promise<void> {
  const site = await startLinkSite();
  let dragged: Dragged | null = null;
  let pageId: number | null = null;
  try {
    const address = `${site.origin}${PAGE_PATH}`;
    pageId = await driver.evaluate<number>(`chrome.tabs.create({ url: ${quoteForJavaScriptSource(address)}, active: true }).then((tab) => tab.id)`);
    await waitUntil(driver, `chrome.tabs.get(${pageId}).then((tab) => tab.status === 'complete' && tab.url === ${quoteForJavaScriptSource(address)})`);
    const url = `${site.origin}${DROPPED_PATH}`;
    const saved = kind === 'link' ? await createSavedTab(driver, url) : await createTile(driver, url);
    dragged = { site, pageId, saved, kind };
    await settleLayout(driver);
    await check(dragged);
  } finally {
    if (dragged !== null) {
      await removeTabs(driver, dragged).catch(() => undefined);
      await removeSavedTab(driver, dragged.saved).catch(() => undefined);
    } else if (pageId !== null) {
      await driver.evaluate(`chrome.tabs.remove(${pageId}).then(() => true, () => true)`).catch(() => undefined);
    }
    await site.close();
  }
}

/**
 * Drags the link or tile to the edge, waits for the area while the button is held, and releases.
 *
 * @param driver The lab driver.
 * @param dragged What to drag.
 * @param edge Where to drop it.
 */
export async function dropOnEdge(driver: Driver, dragged: Dragged, edge: Edge): Promise<void> {
  await driver.dragToPoint(dragged.saved.row, await pointOnEdge(driver, edge), areaShown(driver, edge));
}

/**
 * Waits until the page on screen and the dropped one are in one tiling group with their webviews tiled.
 *
 * @param driver The lab driver.
 * @param dragged What was dropped.
 * @param edge The edge it was dropped on, for the message.
 * @returns The tab on screen before the drop and the dropped tab.
 * @throws {Error} When they are not tiled in time, with the tabs that were read.
 */
export async function waitForDroppedSplit(driver: Driver, dragged: Dragged, edge: Edge): Promise<{ page: SplitTab; dropped: SplitTab }> {
  const both = (tabs: SplitTab[]): { page: SplitTab; dropped: SplitTab } | null => {
    const page = tabs.find((tab) => tab.id === dragged.pageId);
    const dropped = tabOfDragged(tabs, dragged);
    return page !== undefined && dropped !== undefined && page.group !== null && page.group === dropped.group ? { page, dropped } : null;
  };
  try {
    await waitUntil(driver, `chrome.tabs.query({ currentWindow: true }).then((tabs) => {
      const groups = tabs.map((tab) => ({ id: tab.id, group: JSON.parse(tab.vivExtData || '{}').tiling?.id ?? null }));
      const page = groups.find((tab) => tab.id === ${dragged.pageId});
      return page !== undefined && page.group !== null && groups.some((tab) => tab.id !== page.id && tab.group === page.group);
    })`);
    const found = both(await readTabs(driver));
    if (found === null) {
      throw new Error('the tab of the dropped page is not in the group of the page on screen');
    }
    await waitForTiledWebviews(driver, [found.page.id, found.dropped.id]);
    return found;
  } catch (error) {
    throw new Error(`after the drop on the ${edge} edge the pages are not tiled; the tabs read were ${JSON.stringify(await readTabs(driver))}`, { cause: error });
  }
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function webviewRect(driver: Driver, id: number): Promise<Rect | null> {
  const css = driver.selector('tabWebview').replace('[tab_id]', `[tab_id="${id}"]`);
  return driver.evaluate<Rect | null>(`(() => { const box = document.querySelector(${quoteForJavaScriptSource(css)})?.getBoundingClientRect();
    return box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : null; })()`);
}

const TOLERANCE = 1;
const leading: Record<Edge, boolean> = { left: true, top: true, right: false, bottom: false };

const near = (a: number, b: number): boolean => Math.abs(a - b) <= TOLERANCE;

function placed(sideways: boolean, first: Rect, second: Rect): boolean {
  return sideways
    ? first.right <= second.left + TOLERANCE && near(first.top, second.top) && near(first.bottom, second.bottom)
    : first.bottom <= second.top + TOLERANCE && near(first.left, second.left) && near(first.right, second.right);
}

/**
 * Checks, from the webviews on screen and the tiling indexes, that the dropped page lies on the edge it was dropped on.
 *
 * @param driver The lab driver.
 * @param edge The edge of the drop.
 * @param pair The page that was on screen and the dropped one, tiled.
 * @throws {Error} When the layout or the order is not that of the edge, naming what was read.
 */
export async function expectOnEdge(driver: Driver, edge: Edge, pair: { page: SplitTab; dropped: SplitTab }): Promise<void> {
  const page = await webviewRect(driver, pair.page.id);
  const dropped = await webviewRect(driver, pair.dropped.id);
  const read = `page ${JSON.stringify(page)} (index ${pair.page.index}), dropped ${JSON.stringify(dropped)} (index ${pair.dropped.index})`;
  if (page === null || dropped === null) {
    throw new Error(`a webview of the split is missing: ${read}`);
  }
  const [first, second] = leading[edge] ? [dropped, page] : [page, dropped];
  if (!placed(edge === 'left' || edge === 'right', first, second)) {
    throw new Error(`expected the dropped page on the ${edge} side of the page on screen: ${read}`);
  }
  const expected = leading[edge] ? 0 : 1;
  if (pair.dropped.index !== expected) {
    throw new Error(`expected the dropped page at tiling index ${expected} for the ${edge} edge: ${read}`);
  }
}
