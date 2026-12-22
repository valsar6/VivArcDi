import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { chooseSplitView, createSavedTab, markAsTile, removeSavedTab, sideBySide, tiledTabs, waitForSplit, waitForTiledWebviews, WAIT_MS, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

async function checkSplitWithNewTab(driver: Driver, saved: SavedTab, tileTab: number): Promise<void> {
  await chooseSplitView(driver, saved);
  await waitForSplit(driver, saved);
  const tabs = await tiledTabs(driver);
  const row = tabs.find((tab) => tab.bookmarkId === saved.bookmarkId);
  const blank = tabs.find((tab) => tab.group !== null && tab.id !== row?.id);
  if (row === undefined || blank === undefined) {
    throw new Error(`the saved tab or the new tab is missing after the command: ${JSON.stringify(tabs)}`);
  }
  if (blank.id === tileTab) {
    throw new Error('the row was tiled with the Favorites tile tab that was selected, not with a new tab: ' + JSON.stringify(tabs));
  }
  if (row.group !== blank.group || row.index !== 0 || blank.index !== 1) {
    throw new Error(`expected the row at index 0 and the new tab at index 1 of one group, found ${JSON.stringify([row, blank])}`);
  }
  await waitForTiledWebviews(driver, [row.id, blank.id]);
  if (!(await sideBySide(driver, row.id, blank.id))) {
    throw new Error('the row and the new tab are tiled but not side by side');
  }
  await driver.waitFor(`document.activeElement?.matches(${quoteForJavaScriptSource(driver.selector('addressField'))})`, WAIT_MS);
}

async function withTileTabSelected(driver: Driver, tile: SavedTab, check: (tileTab: number) => Promise<void>): Promise<void> {
  const tileTab = await driver.evaluate<number>(`chrome.tabs.create({ url: 'about:blank#tile-tab', active: true }).then((tab) => tab.id)`);
  try {
    await markAsTile(driver, tileTab, tile.bookmarkId);
    await check(tileTab);
  } finally {
    await driver.evaluate(`chrome.tabs.remove(${tileTab})`);
  }
}

const scenario: Scenario = {
  name: 'opens a saved tab in split view with a new tab',
  spec: '056',
  run: async (driver) => {
    const tile = await createTile(driver, 'https://example.com/#056-tile');
    try {
      await withTileTabSelected(driver, tile, async (tileTab) => {
        const saved = await createSavedTab(driver, 'https://example.com/#056-split-blank');
        try {
          await checkSplitWithNewTab(driver, saved, tileTab);
        } finally {
          await removeSavedTab(driver, saved);
        }
      });
    } finally {
      await removeSavedTab(driver, tile);
    }
  },
};

export default scenario;
