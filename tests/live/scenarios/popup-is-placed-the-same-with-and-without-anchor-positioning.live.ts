import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { SITE_INFO_POPUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { TOLERANCE } from './column.js';
import { ANY_POPUP, closePopup, HAS_BOOKMARK_POPUP, inPlacement, openBookmark, PLACEMENTS, rectOf, settle } from './addressPopups.js';
import type { Rect } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const SITE_INFO = `${TAB_BAR_FIELD} ${SITE_INFO_POPUP}`;
const SITE_INFO_WIDTH = 330;

async function expectInsideWindow(driver: Parameters<Scenario['run']>[0], popup: Rect, what: string): Promise<void> {
  const window = await driver.evaluate<{ width: number; height: number }>('({ width: innerWidth, height: innerHeight })');
  if (popup.top < 0 || popup.left < 0 || popup.bottom > window.height || popup.right > window.width) {
    throw new Error(`the ${what} popup ${JSON.stringify(popup)} is outside the window ${JSON.stringify(window)}`);
  }
}

const scenario: Scenario = {
  name: 'popup is placed the same with and without anchor positioning',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          try {
            await openSiteInfo(driver);
            await settle(driver);
            const popup = await rectOf(driver, SITE_INFO);
            await expectInsideWindow(driver, popup, 'site info');
            const width = popup.right - popup.left;
            await settle(driver);
            const later = await rectOf(driver, SITE_INFO);
            const height = popup.bottom - popup.top;
            const laterHeight = later.bottom - later.top;
            if (Math.abs(width - SITE_INFO_WIDTH) > TOLERANCE || Math.abs(height - laterHeight) > TOLERANCE) {
              throw new Error(`the site info popup is ${width} x ${height}, then ${later.right - later.left} x ${laterHeight} after the layout settled; it must be ${SITE_INFO_WIDTH} wide and keep its height within ${TOLERANCE} px`);
            }
          } finally {
            await closePopup(driver);
          }
          if (HAS_BOOKMARK_POPUP[placement]) {
            try {
              await openBookmark(driver);
              await settle(driver);
              await expectInsideWindow(driver, await rectOf(driver, ANY_POPUP), 'bookmark');
            } finally {
              await closePopup(driver);
            }
          }
        });
      }
    });
  },
};

export default scenario;
