import type { Driver, Point } from '../../../scripts/live/Driver.js';
import { createSavedTab, removeSavedTab, WAIT_MS } from './savedTab.js';
import type { SavedTab } from './savedTab.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const SECTION = '[data-vivarcdi-folders]';
const LINK = '[data-vivarcdi-link-id]';
const HIDDEN = '[data-vivarcdi-hidden]';
const ROW_URLS = ['https://example.com/012/area-one', 'https://example.com/012/area-two', 'https://example.com/012/area-three'];
const DROPPED_URL = 'https://example.com/012/area-dropped';
const OUTSIDE: Point = { x: 1, y: 1 };

/** A tab of today, the rows of the area and what a check must clean afterwards. */
export interface AreaDrop {
  rows: SavedTab[];
  tabId: number;
  wrapper: string;
}

export interface Mark {
  id: string | null;
  edge: string | null;
}

export async function seedAreaDrop(driver: Driver): Promise<AreaDrop> {
  const rows: SavedTab[] = [];
  for (const url of ROW_URLS) {
    rows.push(await createSavedTab(driver, url));
  }
  const tabId = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(DROPPED_URL)}, active: false }).then((tab) => tab.id)`);
  const wrapper = `${driver.selector('tabWrapper')}[data-id="tab-${tabId}"]`;
  await driver.waitForElement(wrapper);
  await driver.waitFor(`chrome.tabs.get(${tabId}).then((tab) => tab.url === ${quoteForJavaScriptSource(DROPPED_URL)})`, WAIT_MS);
  return { rows, tabId, wrapper };
}

export async function clearAreaDrop(driver: Driver, seeded: AreaDrop | null): Promise<void> {
  if (seeded === null) {
    return;
  }
  await driver.evaluate(`(async () => {
    const found = await chrome.bookmarks.search({ url: ${JSON.stringify(DROPPED_URL)} });
    await Promise.all(found.map((node) => chrome.bookmarks.remove(node.id).catch(() => undefined)));
    await chrome.tabs.remove(${seeded.tabId}).catch(() => undefined);
  })()`);
  for (const row of seeded.rows) {
    await removeSavedTab(driver, row);
  }
}

async function mouseEvent(driver: Driver, type: 'mousedown' | 'mousemove' | 'mouseup', point: Point, target: string | null): Promise<void> {
  const element = target === null ? 'document' : `document.querySelector(${JSON.stringify(target)})`;
  await driver.evaluate(`(() => {
    const element = ${element};
    if (element === null) {
      throw new Error('the target of the ${type} is missing');
    }
    element.dispatchEvent(new MouseEvent(${JSON.stringify(type)}, { bubbles: true, cancelable: true, composed: true, button: 0, buttons: ${type === 'mouseup' ? 0 : 1}, clientX: ${point.x}, clientY: ${point.y} }));
  })()`);
}

export async function pressTab(driver: Driver, seeded: AreaDrop): Promise<void> {
  await mouseEvent(driver, 'mousedown', await driver.centre(seeded.wrapper), seeded.wrapper);
}

export async function moveTo(driver: Driver, point: Point): Promise<void> {
  await mouseEvent(driver, 'mousemove', point, null);
}

export async function releaseAt(driver: Driver, point: Point): Promise<void> {
  await mouseEvent(driver, 'mouseup', point, null);
}

export function releaseOutside(driver: Driver): Promise<void> {
  return releaseAt(driver, OUTSIDE);
}

export async function lowerHalf(driver: Driver, row: SavedTab): Promise<Point> {
  const point = await driver.centre(row.row);
  const height = await driver.evaluate<number>(`document.querySelector(${JSON.stringify(row.row)}).getBoundingClientRect().height`);
  return { x: point.x, y: point.y + height / 4 };
}

export function marks(driver: Driver): Promise<Mark[]> {
  return driver.evaluate<Mark[]>(`[...document.querySelectorAll('[data-vivarcdi-drop]')].map((element) => ({ id: element.getAttribute('data-vivarcdi-link-id'), edge: element.getAttribute('data-vivarcdi-drop') }))`);
}

export function areaOrder(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`[...document.querySelectorAll(${JSON.stringify(`${SECTION} ${LINK}`)})].map((row) => row.getAttribute('data-vivarcdi-link-id'))`);
}

export function droppedLink(driver: Driver, seeded: AreaDrop): Promise<string | null> {
  return driver.evaluate<string | null>(`chrome.tabs.get(${seeded.tabId}).then((tab) => JSON.parse(tab.vivExtData || '{}').vivarcdi?.bookmarkId ?? null)`);
}

export function inTodaysList(driver: Driver, seeded: AreaDrop): Promise<boolean> {
  return driver.evaluate<boolean>(`(() => {
    const wrapper = document.querySelector(${JSON.stringify(seeded.wrapper)});
    return wrapper !== null && wrapper.closest(${JSON.stringify(HIDDEN)}) === null;
  })()`);
}

export async function dropBetweenFirstTwoRows(driver: Driver, seeded: AreaDrop): Promise<void> {
  const [first] = seeded.rows;
  if (first === undefined) {
    throw new Error('the area has no row');
  }
  await pressTab(driver, seeded);
  await moveTo(driver, await lowerHalf(driver, first));
  await releaseAt(driver, await lowerHalf(driver, first));
}
