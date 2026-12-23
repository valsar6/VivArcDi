import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { closePageTabs, COUNT_TITLE, PLAIN_TITLE, startTitleSite, waitForDot, waitForPageTab, withUnreadDot } from './unreadDot.js';

const scenario: Scenario = {
  name: 'a tile shows a dot while its page title has a count',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      let tile: SavedTab | null = null;
      try {
        tile = await createTile(driver, site.page);
        await driver.click(tile.row);
        await waitForPageTab(driver, site.page);
        await waitForDot(driver, tile.row, false);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile.row, true);
        site.setTitle(PLAIN_TITLE);
        await waitForDot(driver, tile.row, false);
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        if (tile !== null) {
          await removeSavedTab(driver, tile).catch(() => undefined);
        }
        await site.close();
      }
    }),
};

export default scenario;
