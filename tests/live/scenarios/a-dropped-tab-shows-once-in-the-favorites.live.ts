import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab, WAIT_MS, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const ADDRESS = 'https://example.com/#087-dropped';
const EXISTING_TILE = 'https://example.com/#087-favorites';
const FAVORITES = '[data-vivarcdi-tiles]:not([data-vivarcdi-tile-source="pinned"])';
const PINNED = '[data-vivarcdi-tile-source="pinned"]';
const TILE = '[data-vivarcdi-tile]';
const DRAG_STEPS = 8;

interface DroppedTab {
  pinned: boolean;
  favoriteId: string | null;
}

function tileCount(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`document.querySelector(${JSON.stringify(FAVORITES)})?.querySelectorAll(${JSON.stringify(TILE)}).length ?? 0`);
}

function droppedTab(driver: Driver, id: number): Promise<DroppedTab> {
  return driver.evaluate<DroppedTab>(`chrome.tabs.get(${id}).then((tab) => ({
    pinned: tab.pinned === true,
    favoriteId: JSON.parse(tab.vivExtData || '{}').vivarcdi?.favoriteId ?? null,
  }))`);
}

function tabRow(driver: Driver, id: number): string {
  return `${driver.selector('tabWrapper')}[data-id="tab-${id}"]`;
}

function dragTabToFavorites(driver: Driver, id: number): Promise<void> {
  return driver.evaluate(`(() => {
    const tab = document.querySelector(${JSON.stringify(tabRow(driver, id))});
    const grid = document.querySelector(${JSON.stringify(FAVORITES)});
    if (!tab || !grid) {
      throw new Error('the tab or the Favorites grid is missing');
    }
    const from = tab.getBoundingClientRect();
    const to = grid.getBoundingClientRect();
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
    tab.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1, clientX: start.x, clientY: start.y }));
    for (let step = 1; step <= ${DRAG_STEPS}; step += 1) {
      const ratio = step / ${DRAG_STEPS};
      document.dispatchEvent(new MouseEvent('mousemove', { ...init, buttons: 1, clientX: start.x + (end.x - start.x) * ratio, clientY: start.y + (end.y - start.y) * ratio }));
    }
    document.dispatchEvent(new MouseEvent('mouseup', { ...init, buttons: 0, clientX: end.x, clientY: end.y }));
  })()`);
}

function removeFavorites(driver: Driver, url: string): Promise<void> {
  return driver.evaluate(`(async () => {
    const found = await chrome.bookmarks.search({ url: ${JSON.stringify(url)} });
    await Promise.all(found.map((node) => chrome.bookmarks.remove(node.id).catch(() => undefined)));
  })()`);
}

const scenario: Scenario = {
  name: 'a dropped tab shows once in the favorites',
  spec: '087',
  run: async (driver) => {
    let tile: SavedTab | null = null;
    let id: number | null = null;
    try {
      tile = await createTile(driver, EXISTING_TILE);
      id = await driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(ADDRESS)}, active: false }).then((tab) => tab.id)`);
      await driver.waitForElement(tabRow(driver, id));
      await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.url === ${quoteForJavaScriptSource(ADDRESS)})`, WAIT_MS);
      const before = await tileCount(driver);
      await dragTabToFavorites(driver, id);
      await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(FAVORITES)})?.querySelectorAll(${quoteForJavaScriptSource(TILE)}).length > ${before}`, WAIT_MS);
      await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.pinned === true)`, WAIT_MS);
      const dropped = await droppedTab(driver, id);
      if (!dropped.pinned) {
        throw new Error(`the dropped tab ${id} is not pinned: ${JSON.stringify(dropped)}`);
      }
      if (dropped.favoriteId === null) {
        throw new Error(`the dropped tab ${id} has no Favorite link and would show a second time: ${JSON.stringify(dropped)}`);
      }
      await driver.waitForElement(`${FAVORITES} [data-vivarcdi-tile="${dropped.favoriteId}"]`);
      const pinnedAgain = await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(`${PINNED} [data-vivarcdi-tile="${id}"]`)}) !== null`);
      if (pinnedAgain) {
        throw new Error(`the dropped tab ${id} is a pinned tile again under the Favorites`);
      }
    } finally {
      if (id !== null) {
        await driver.evaluate(`chrome.tabs.remove(${id}).catch(() => undefined)`);
      }
      await removeFavorites(driver, ADDRESS);
      if (tile !== null) {
        await removeSavedTab(driver, tile);
      }
    }
  },
};

export default scenario;
