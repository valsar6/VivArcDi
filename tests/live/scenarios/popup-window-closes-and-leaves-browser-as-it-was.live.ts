import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, PLACEMENTS } from './addressPopups.js';
import { browserChildren, clickOutside, closeWindow, expectGone, KINDS, openWindow, afterOpen } from './popupWindows.js';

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
        for (const kind of KINDS) {
          await inPlacement(driver, placement, async () => {
            const before = await browserChildren(driver);
            try {
              await openWindow(driver, kind);
              await afterOpen(driver);
              await clickOutside(driver, 'page');
              await expectGone(driver, kind, 'a click on the page');
              const after = await browserChildren(driver);
              if (after !== before) {
                throw new Error(`#browser had ${before} children and has ${after} after the ${kind} window closed`);
              }
            } finally {
              await closeWindow(driver, kind);
            }
          });
        }
      }
    });
  },
};

export default scenario;
