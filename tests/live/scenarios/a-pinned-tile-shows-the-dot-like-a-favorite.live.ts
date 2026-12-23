import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closePageTabs, COUNT_TITLE, PINNED_TILES, PLAIN_TITLE, pinPage, startTitleSite, waitForDot, withUnreadDot } from './unreadDot.js';

const scenario: Scenario = {
  name: 'a pinned tile shows the dot like a Favorite',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      try {
        const id = await pinPage(driver, site.page);
        const tile = `${PINNED_TILES} [data-vivarcdi-tile="${id}"]`;
        await waitForDot(driver, tile, false);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile, true);
        site.setTitle(PLAIN_TITLE);
        await waitForDot(driver, tile, false);
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        await site.close();
      }
    }),
};

export default scenario;
