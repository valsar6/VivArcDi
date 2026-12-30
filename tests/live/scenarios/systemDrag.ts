import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Driver, Point } from '../../../scripts/live/Driver.js';
import { NotCheckedHere } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { WAIT_MS } from './savedTab.js';

const FAVORITES = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';
const FOLDERS = '[data-vivarcdi-folders]';
const PINNED = '[data-vivarcdi-tile-source="pinned"]';
/** Past the 80 px from the tab list at which Vivaldi starts a native drag. */
const SIDEWAYS = 160;
const STEPS = 20;
const STEP_MS = 30;
const HOLD_MS = 400;

const run = promisify(execFile);
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface DraggedTab {
  id: number;
  url: string;
  row: string;
  windowId: number;
  windows: number;
}

interface DroppedTab {
  windowId: number;
  windows: number;
  pinned: boolean;
  favoriteId: string | null;
  bookmarkId: string | null;
}

/**
 * @param from Where the tab is.
 * @param to Where it is released.
 * @returns The points of a drag that leaves the tab list sideways before it reaches the target.
 */
export function sidewaysPath(from: Point, to: Point): Point[] {
  const corners = [from, { x: from.x + SIDEWAYS, y: from.y }, { x: from.x + SIDEWAYS, y: to.y }, to];
  return corners.slice(1).flatMap((end, index) => {
    const start = corners[index] ?? from;
    return Array.from({ length: STEPS }, (_, step) => ({
      x: start.x + ((end.x - start.x) * (step + 1)) / STEPS,
      y: start.y + ((end.y - start.y) * (step + 1)) / STEPS,
    }));
  });
}

/**
 * Drags with the pointer of the system, because the mouse events of DevTools never start a native drag.
 *
 * @param driver The lab driver.
 * @param from Selector of what is dragged.
 * @param to Selector of where it is released.
 */
async function dragSideways(driver: Driver, from: string, to: string): Promise<void> {
  const origin = await driver.evaluate<Point>('({ x: screenX + (outerWidth - innerWidth) / 2, y: screenY + outerHeight - innerHeight })');
  const move = async (point: Point): Promise<void> => {
    await run('xdotool', ['mousemove', String(Math.round(origin.x + point.x)), String(Math.round(origin.y + point.y))]);
    await pause(STEP_MS);
  };
  const start = await driver.centre(from);
  const end = await driver.centre(to);
  await move(start);
  await pause(HOLD_MS);
  await run('xdotool', ['mousedown', '1']);
  try {
    for (const point of sidewaysPath(start, end)) {
      await move(point);
    }
    await pause(HOLD_MS);
  } finally {
    await run('xdotool', ['mouseup', '1']);
  }
}

/** @throws {NotCheckedHere} Outside Linux, where the lab has no pointer of the system. */
export function needSystemPointer(): void {
  if (process.platform !== 'linux') {
    throw new NotCheckedHere('needs xdotool, which only the Linux lab has');
  }
}

export async function openDraggedTab(driver: Driver, url: string): Promise<DraggedTab> {
  const id = await driver.evaluate<number>(`chrome.tabs.create({ url: ${quoteForJavaScriptSource(url)}, active: false }).then((tab) => tab.id)`);
  const row = `${driver.selector('tabWrapper')}[data-id="tab-${id}"]`;
  await driver.waitForElement(row);
  await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.url === ${quoteForJavaScriptSource(url)})`, WAIT_MS);
  const { windowId, windows } = await droppedTab(driver, id);
  return { id, url, row, windowId, windows };
}

export async function closeDraggedTab(driver: Driver, tab: DraggedTab): Promise<void> {
  await driver.evaluate(`(async () => {
    await chrome.tabs.remove(${tab.id}).catch(() => undefined);
    const found = await chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(tab.url)} });
    await Promise.all(found.map((node) => chrome.bookmarks.remove(node.id).catch(() => undefined)));
  })()`);
}

function droppedTab(driver: Driver, id: number): Promise<DroppedTab> {
  return driver.evaluate<DroppedTab>(`(async () => {
    const tab = await chrome.tabs.get(${id});
    const own = JSON.parse(tab.vivExtData || '{}').vivarcdi ?? {};
    return { windowId: tab.windowId, windows: (await chrome.windows.getAll()).length, pinned: tab.pinned === true, favoriteId: own.favoriteId ?? null, bookmarkId: own.bookmarkId ?? null };
  })()`);
}

async function afterDrop(driver: Driver, tab: DraggedTab): Promise<DroppedTab> {
  await driver.waitFor(`chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(tab.url)} }).then((found) => found.length > 0)`, WAIT_MS);
  const dropped = await droppedTab(driver, tab.id);
  if (dropped.windowId !== tab.windowId || dropped.windows !== tab.windows) {
    throw new Error(`the dropped tab ${tab.id} left its window: ${JSON.stringify(dropped)}`);
  }
  return dropped;
}

/**
 * Drags a tab sideways into the Favorites and checks that it stays in its window, pinned and linked, and
 * that its page shows once.
 *
 * @param driver The lab driver.
 * @param tab The tab to drag.
 */
export async function dropIntoFavorites(driver: Driver, tab: DraggedTab): Promise<void> {
  await dragSideways(driver, tab.row, FAVORITES);
  await afterDrop(driver, tab);
  await driver.waitFor(`chrome.tabs.get(${tab.id}).then((tab) => tab.pinned === true && JSON.parse(tab.vivExtData || '{}').vivarcdi?.favoriteId !== undefined)`, WAIT_MS);
  const { favoriteId } = await afterDrop(driver, tab);
  await driver.waitForElement(`${FAVORITES} [data-vivarcdi-tile="${favoriteId}"]`);
  await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(`${PINNED} [data-vivarcdi-tile="${tab.id}"]`)}) === null`, WAIT_MS);
}

/**
 * Drags a tab sideways into the folders and checks that it stays in its window and becomes a link there.
 *
 * @param driver The lab driver.
 * @param tab The tab to drag.
 */
export async function dropIntoFolders(driver: Driver, tab: DraggedTab): Promise<void> {
  await dragSideways(driver, tab.row, FOLDERS);
  await afterDrop(driver, tab);
  await driver.waitFor(`chrome.tabs.get(${tab.id}).then((tab) => JSON.parse(tab.vivExtData || '{}').vivarcdi?.bookmarkId !== undefined)`, WAIT_MS);
  const { bookmarkId } = await afterDrop(driver, tab);
  await driver.waitForElement(`${FOLDERS} [data-vivarcdi-link-id="${bookmarkId}"]`);
}
