import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, hoverNarrowBar, inPlacement, movedRects, openSiteInfo, PLACEMENTS, settle, sidebarRects } from './addressPopups.js';

const scenario: Scenario = {
  name: 'site info popup keeps the sidebar still',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS) {
        await inPlacement(driver, placement, async () => {
          await hoverNarrowBar(driver);
          const before = await sidebarRects(driver);
          try {
            await openSiteInfo(driver);
            await settle(driver);
            const moved = movedRects(before, await sidebarRects(driver));
            if (moved.length > 0) {
              throw new Error(moved.join('; '));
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
