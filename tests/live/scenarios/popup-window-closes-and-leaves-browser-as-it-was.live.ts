import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, PLACEMENTS } from './addressPopups.js';
import { browserChildren, clickInPage, closeWindow, expectGone, openWindow, afterOpen } from './popupWindows.js';
import { diagState, diagTabs } from './diagState.js';

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup window closes and leaves #browser as it was',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          const before = await browserChildren(driver);
          driver.note(`diag 081 placement ${placement} begin: ${await diagState(driver)}`);
          try {
            await openWindow(driver, 'site');
            driver.note(`diag 081 placement ${placement} opened: ${await diagState(driver)}`);
            await afterOpen(driver);
            driver.note(`diag 081 placement ${placement} afterOpen: ${await diagState(driver)}`);
            await clickInPage(driver);
            await diagTabs(driver, `081 ${placement} after clickInPage`);
            await expectGone(driver, 'site', 'a click on the page');
            await diagTabs(driver, `081 ${placement} after expectGone`);
            const after = await browserChildren(driver);
            if (after !== before) {
              throw new Error(`#browser had ${before} children and has ${after} after the site window closed`);
            }
          } finally {
            await closeWindow(driver, 'site');
            await diagTabs(driver, `081 ${placement} after closeWindow`);
          }
        });
      }
    });
  },
};

export default scenario;
