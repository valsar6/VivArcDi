import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { SITE_INFO_POPUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { openSiteInfo } from './addressPopups.js';

const POPUP_WAIT_MS = 3000;
const POPUP = JSON.stringify(`${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`);

const scenario: Scenario = {
  name: 'site controls opens the site info popup',
  spec: '078',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      try {
        await openSiteInfo(driver);
        const text = await driver.evaluate<string>(`document.querySelector(${POPUP}).textContent.trim()`);
        if (text === '') {
          throw new Error('the site info popup opened with no text');
        }
      } finally {
        await driver.press('Escape').catch(() => undefined);
        await driver.waitFor(`!document.querySelector(${POPUP})`, POPUP_WAIT_MS).catch(() => undefined);
      }
    });
  },
};

export default scenario;
