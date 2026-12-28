import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { dropOnEdge, expectOnEdge, GRID, readTabs, tabOfDragged, waitForDroppedSplit, withDragged } from './dragSplit.js';
import { waitUntil } from './savedTab.js';

function tilesDrawn(driver: Driver, bookmarkId: string): Promise<{ all: number; inGrid: number }> {
  const css = `[data-vivarcdi-tile=${quoteForJavaScriptSource(bookmarkId)}]`;
  return driver.evaluate<{ all: number; inGrid: number }>(`({
    all: document.querySelectorAll(${quoteForJavaScriptSource(css)}).length,
    inGrid: document.querySelectorAll(${quoteForJavaScriptSource(`${GRID} ${css}`)}).length,
  })`);
}

const scenario: Scenario = {
  name: 'a tile dropped on an edge opens in the split and stays in the grid',
  spec: '022',
  run: async (driver) => {
    await withDragged(driver, 'tile', async (dragged) => {
      const { bookmarkId } = dragged.saved;
      const before = (await readTabs(driver)).filter((tab) => tab.favoriteId === bookmarkId);
      if (before.length !== 0) {
        throw new Error(`the tile had ${before.length} tabs before the drop: ${JSON.stringify(before)}`);
      }
      await dropOnEdge(driver, dragged, 'right');
      const pair = await waitForDroppedSplit(driver, dragged, 'right');
      await expectOnEdge(driver, 'right', pair);
      await waitUntil(driver, `chrome.tabs.get(${pair.dropped.id}).then((tab) => tab.pinned === true)`).catch(async () => {
        throw new Error(`the tab of the tile did not become pinned; the tabs read were ${JSON.stringify(await readTabs(driver))}`);
      });
      const tab = tabOfDragged(await readTabs(driver), dragged);
      if (tab === undefined || tab.favoriteId !== bookmarkId || !tab.pinned) {
        throw new Error(`expected the tab of the tile pinned and linked to the Favorite ${bookmarkId}, found ${JSON.stringify(tab)}`);
      }
      const drawn = await tilesDrawn(driver, bookmarkId);
      if (drawn.inGrid !== 1 || drawn.all !== 1) {
        throw new Error(`expected the tile once, in the Favorites grid, after the drop; it is drawn ${drawn.all} times, ${drawn.inGrid} in the grid`);
      }
    });
  },
};

export default scenario;
