import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeLinkTabs, openLinkTab } from './linkTabs.js';
import { startLinkSite } from './linkSite.js';
import { createSavedTab, removeSavedTab } from './savedTab.js';
import { nextFrames } from './vivaldiSkin.js';

const ROW = '.tab-wrapper';
const TILE = '[data-vivarcdi-favorite]';
const ACTIVE_LINK = '[data-vivarcdi-link-active]';

interface Look {
  background: string;
  shadow: string;
}

function activeTodayRow(driver: Driver): Promise<Look> {
  const strip = driver.selector('tabStrip');
  const pinned = driver.selector('pinnedTab');
  return driver.evaluate<Look>(`(() => {
    const rows = [...document.querySelectorAll(${quoteForJavaScriptSource(`${strip} ${ROW}`)})]
      .filter((row) => row.closest(${JSON.stringify(TILE)}) === null && row.closest(${JSON.stringify(pinned)}) === null && row.getBoundingClientRect().height > 0);
    const active = rows.find((row) => row.querySelector('.tab.active') !== null);
    if (active === undefined) {
      throw new Error('the strip shows no active Today row');
    }
    const style = getComputedStyle(active);
    return { background: style.backgroundColor, shadow: style.boxShadow };
  })()`);
}

function activeFolderRow(driver: Driver): Promise<Look> {
  return driver.evaluate<Look>(`(() => {
    const row = document.querySelector(${JSON.stringify(ACTIVE_LINK)});
    if (row === null) {
      throw new Error('the folder list shows no active row');
    }
    const style = getComputedStyle(row);
    return { background: style.backgroundColor, shadow: style.boxShadow };
  })()`);
}

const scenario: Scenario = {
  name: 'the active folder row looks like an active today row',
  spec: '120',
  run: async (driver) => {
    const today = await activeTodayRow(driver);
    const site = await startLinkSite();
    const saved = await createSavedTab(driver, `${site.origin}/login`);
    try {
      await openLinkTab(driver, saved, `${site.origin}/login`);
      await driver.waitForElement(`${saved.row}${ACTIVE_LINK}`);
      await nextFrames(driver);
      const folder = await activeFolderRow(driver);
      if (folder.background !== today.background || folder.shadow !== today.shadow) {
        throw new Error(`the active folder row has background ${folder.background} and shadow ${folder.shadow}, the active Today row ${today.background} and ${today.shadow}`);
      }
      if (folder.shadow === 'none' || folder.background === 'rgba(0, 0, 0, 0)') {
        throw new Error(`the active folder row shows no pill: background ${folder.background}, shadow ${folder.shadow}`);
      }
    } finally {
      await closeLinkTabs(driver, saved.bookmarkId).catch(() => undefined);
      await removeSavedTab(driver, saved).catch(() => undefined);
      await site.close();
    }
  },
};

export default scenario;
