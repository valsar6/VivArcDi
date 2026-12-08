import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { SITE_INFO_POPUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { closePopup, floatReason, hiddenReason, inPlacement, PLACEMENTS, rectOf } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const POPUP = `${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`;

const scenario: Scenario = {
  name: 'site info popup floats above the page',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          try {
            await openSiteInfo(driver);
            const reason = await hiddenReason(driver, POPUP);
            if (reason) {
              throw new Error(reason);
            }
            const popup = await rectOf(driver, POPUP);
            const window = await driver.evaluate<{ width: number; height: number }>('({ width: innerWidth, height: innerHeight })');
            if (popup.top < 0 || popup.left < 0 || popup.bottom > window.height || popup.right > window.width) {
              throw new Error(`the popup ${JSON.stringify(popup)} is outside the window ${JSON.stringify(window)}`);
            }
            const floating = await floatReason(driver);
            if (floating) {
              throw new Error(floating);
            }
          } finally {
            await closePopup(driver);
          }
        });
      }
    });
  },
};

export default scenario;
