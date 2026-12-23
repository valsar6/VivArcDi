import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { closePageTabs, COUNT_TITLE, startTitleSite, TILE_WAIT_MS, waitForDot, waitForPageTab, withUnreadDot } from './unreadDot.js';

const STORED = '__vivarcdiUnreadTile';

const scenario: Scenario = {
  name: 'the dot stays after the favorites are rebuilt',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      let tile: SavedTab | null = null;
      let added: SavedTab | null = null;
      try {
        tile = await createTile(driver, site.page);
        await driver.click(tile.row);
        await waitForPageTab(driver, site.page);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile.row, true);
        await driver.evaluate(`globalThis.${STORED} = document.querySelector(${JSON.stringify(tile.row)})`);
        added = await createTile(driver, `${site.page}#second`);
        await driver.waitFor(`!document.contains(globalThis.${STORED})`, TILE_WAIT_MS).catch(() => Promise.reject(new Error('the Favorites were not rebuilt: the first tile element is still in the page')));
        await waitForDot(driver, tile.row, true);
      } finally {
        await driver.evaluate(`delete globalThis.${STORED}`).catch(() => undefined);
        await closePageTabs(driver, site.page).catch(() => undefined);
        for (const saved of [tile, added]) {
          if (saved !== null) {
            await removeSavedTab(driver, saved).catch(() => undefined);
          }
        }
        await site.close();
      }
    }),
};

export default scenario;
