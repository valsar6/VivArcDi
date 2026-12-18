import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeLinkTabs, openLinkTab, shownTabs, tabsOfBookmark } from './linkTabs.js';
import { startLinkSite } from './linkSite.js';
import { createSavedTab, removeSavedTab } from './savedTab.js';

const scenario: Scenario = {
  name: 'a login redirect in the tab of a link adds no tab and the link row shows the active page',
  spec: '009',
  run: async (driver) => {
    const site = await startLinkSite();
    const before = await shownTabs(driver);
    const saved = await createSavedTab(driver, `${site.origin}/redirect`);
    try {
      await openLinkTab(driver, saved, `${site.elsewhere}/login`);
      const tabs = await tabsOfBookmark(driver, saved.bookmarkId);
      if (tabs.length !== 1) {
        throw new Error(`the link has ${tabs.length} tabs after the redirect: ${JSON.stringify(tabs)}`);
      }
      const shown = await shownTabs(driver);
      if (shown !== before) {
        throw new Error(`the tab list shows ${shown} tabs after the redirect, it showed ${before} before`);
      }
      if (!(await driver.exists(`${saved.row}[data-vivarcdi-link-active]`))) {
        throw new Error('the link row does not show the page that is active after the redirect');
      }
    } finally {
      await closeLinkTabs(driver, saved.bookmarkId);
      await removeSavedTab(driver, saved);
      await site.close();
    }
  },
};

export default scenario;
