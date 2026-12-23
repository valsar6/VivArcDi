import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GestureLog } from './gestureLog.js';
import type { SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const URLS = ['https://example.com/#001-order-one', 'https://example.com/#001-order-two', 'https://example.com/#001-order-three'];
const GRID = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';

function drawnOrder(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`[...document.querySelectorAll(${JSON.stringify(`${GRID} > [data-vivarcdi-tile]`)})].map((tile) => tile.getAttribute('data-vivarcdi-tile'))`);
}

function savedOrder(driver: Driver, bookmarkId: string): Promise<string[]> {
  return driver.evaluate<string[]>(`(async () => {
    const [node] = await chrome.bookmarks.get(${JSON.stringify(bookmarkId)});
    return (await chrome.bookmarks.getChildren(node.parentId)).map((child) => child.id);
  })()`);
}

const scenario: Scenario = {
  name: 'dragging a tile makes the grid follow the new order',
  spec: '001',
  run: async (driver) => {
    const tiles: SavedTab[] = [];
    try {
      for (const url of URLS) {
        tiles.push(await createTile(driver, url));
      }
      const first = tiles[0];
      const last = tiles[tiles.length - 1];
      if (first === undefined || last === undefined) {
        throw new Error('the Favorites has no tiles');
      }
      const log = new GestureLog(driver);
      await log.explain(async () => {
        await driver.waitFor(`new Set([...document.querySelectorAll(${quoteForJavaScriptSource(`${GRID} > [data-vivarcdi-tile]`)})].map((tile) => tile.getBoundingClientRect().top)).size === 1`);
        const before = await drawnOrder(driver);
        await log.before('drag last tile onto first', last.row, first.row);
        await driver.drag(last.row, first.row);
        await driver.waitFor(`chrome.bookmarks.get(${quoteForJavaScriptSource(last.bookmarkId)}).then(([node]) => chrome.bookmarks.getChildren(node.parentId)).then((children) => children.map((child) => child.id).join() !== ${quoteForJavaScriptSource(before.join())})`);
        const saved = await savedOrder(driver, last.bookmarkId);
        await driver.waitFor(`[...document.querySelectorAll(${quoteForJavaScriptSource(`${GRID} > [data-vivarcdi-tile]`)})].map((tile) => tile.getAttribute('data-vivarcdi-tile')).join() === ${quoteForJavaScriptSource(saved.join())}`);
        const drawn = await drawnOrder(driver);
        if (drawn.indexOf(last.bookmarkId) >= before.indexOf(last.bookmarkId)) {
          throw new Error(`the dragged tile is still at place ${drawn.indexOf(last.bookmarkId)}, it was at ${before.indexOf(last.bookmarkId)}`);
        }
      });
    } finally {
      for (const tile of tiles) {
        await driver.evaluate(`chrome.bookmarks.remove(${JSON.stringify(tile.bookmarkId)})`);
      }
    }
  },
};

export default scenario;
