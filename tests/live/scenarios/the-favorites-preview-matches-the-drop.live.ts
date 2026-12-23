import type { Driver, Point } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const PAGE = 'https://example.com/#379-preview';
const TILE_URLS = ['https://example.com/#379-tile-one', 'https://example.com/#379-tile-two', 'https://example.com/#379-tile-three'];
const COLUMNS = '--vivarcdi-favorites-columns';
const GRID = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';
const GAP = `${GRID} [data-vivarcdi-drop-gap]`;
const PREVIEW = '2';
const FRAMES = 'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))';

function columnsExpression(): string {
  return `getComputedStyle(document.querySelector(${JSON.stringify(GRID)})).getPropertyValue(${JSON.stringify(COLUMNS)}).trim()`;
}

function gapExpression(): string {
  return `document.querySelector(${JSON.stringify(GAP)}) !== null`;
}

async function mouseEvent(driver: Driver, type: 'mousedown' | 'mousemove' | 'mouseup', point: Point, target?: string): Promise<void> {
  const element = target === undefined ? `document.elementFromPoint(${point.x}, ${point.y})` : `document.querySelector(${JSON.stringify(target)})`;
  const buttons = type === 'mouseup' ? 0 : 1;
  await driver.evaluate(`(() => {
    const element = ${element};
    if (element === null) {
      throw new Error(${JSON.stringify(`nothing is under the ${type} at ${point.x},${point.y}`)});
    }
    element.dispatchEvent(new MouseEvent(${JSON.stringify(type)}, { bubbles: true, cancelable: true, view: window, button: 0, buttons: ${buttons}, clientX: ${point.x}, clientY: ${point.y} }));
  })()`);
}

async function removePageBookmarks(driver: Driver): Promise<void> {
  await driver.evaluate(`chrome.bookmarks.search({ url: ${JSON.stringify(PAGE)} }).then((found) => Promise.all(found.map((node) => chrome.bookmarks.remove(node.id))))`);
}

async function settledPreview(driver: Driver): Promise<string> {
  await driver.waitFor(`${columnsExpression()} === ${quoteForJavaScriptSource(PREVIEW)}`);
  await driver.waitFor(gapExpression());
  const preview = await driver.evaluate<string>(columnsExpression());
  if (preview !== PREVIEW) {
    throw new Error(`the preview of the drop has ${preview} columns, expected ${PREVIEW}`);
  }
  return preview;
}

async function crossTiles(driver: Driver, points: Point[], preview: string): Promise<void> {
  for (const point of points) {
    await mouseEvent(driver, 'mousemove', point);
    await driver.evaluate(FRAMES);
    const columns = await driver.evaluate<string>(columnsExpression());
    if (columns !== preview) {
      throw new Error(`the preview changed to ${columns} columns while the pointer crossed the tiles`);
    }
    if (!(await driver.evaluate<boolean>(gapExpression()))) {
      throw new Error('the gap left the grid while the pointer crossed the tiles');
    }
  }
}

async function dropAndCompare(driver: Driver, point: Point, preview: string): Promise<void> {
  await mouseEvent(driver, 'mouseup', point);
  await driver.waitFor(`chrome.bookmarks.search({ url: ${quoteForJavaScriptSource(PAGE)} }).then((found) => found.length === 1)`);
  const added = await driver.evaluate<string>(`chrome.bookmarks.search({ url: ${JSON.stringify(PAGE)} }).then((found) => found[0].id)`);
  await driver.waitForElement(`[data-vivarcdi-tile="${added}"]`);
  await driver.evaluate(FRAMES);
  const dropped = await driver.evaluate<string>(columnsExpression());
  if (dropped !== preview) {
    throw new Error(`the drop left ${dropped} columns, the preview showed ${preview}`);
  }
}

const scenario: Scenario = {
  name: 'the Favorites preview matches the drop',
  spec: '020',
  run: async (driver) => {
    const tiles: SavedTab[] = [];
    let tabId: number | null = null;
    try {
      for (const url of TILE_URLS) {
        tiles.push(await createTile(driver, url));
      }
      const [first, second, third] = tiles;
      if (first === undefined || second === undefined || third === undefined) {
        throw new Error('the Favorites has fewer than three tiles');
      }
      const id = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(PAGE)}, active: true }).then((tab) => tab.id)`);
      tabId = id;
      await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.url === ${quoteForJavaScriptSource(PAGE)})`);
      const wrapper = `${driver.selector('tabWrapper')}[data-id="tab-${id}"]`;
      await driver.waitForElement(wrapper);
      const start = await driver.centre(wrapper);
      const thirdTile = await driver.centre(third.row);
      await mouseEvent(driver, 'mousedown', start, wrapper);
      await mouseEvent(driver, 'mousemove', thirdTile);
      const preview = await settledPreview(driver);
      const crossings = [await driver.centre(first.row), await driver.centre(second.row), thirdTile];
      await crossTiles(driver, crossings, preview);
      await dropAndCompare(driver, thirdTile, preview);
    } finally {
      await removePageBookmarks(driver);
      for (const tile of tiles) {
        await driver.evaluate(`chrome.bookmarks.remove(${JSON.stringify(tile.bookmarkId)})`);
      }
      if (tabId !== null) {
        await driver.evaluate(`chrome.tabs.remove(${tabId})`);
      }
    }
  },
};

export default scenario;
