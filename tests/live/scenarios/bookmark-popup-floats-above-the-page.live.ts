import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { ANY_POPUP, HAS_BOOKMARK_POPUP, closePopup, hiddenReason, inPlacement, movedRects, openBookmark, PLACEMENTS, reachesPage, rectOf, settle, sidebarRects } from './addressPopups.js';

const scenario: Scenario = {
  name: 'bookmark popup floats above the page',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of PLACEMENTS.filter((entry) => HAS_BOOKMARK_POPUP[entry])) {
        await inPlacement(driver, placement, async () => {
          const before = await sidebarRects(driver);
          try {
            await openBookmark(driver);
            await settle(driver);
            const reason = await hiddenReason(driver, ANY_POPUP);
            if (reason) {
              throw new Error(reason);
            }
            const popup = await rectOf(driver, ANY_POPUP);
            const after = await sidebarRects(driver);
            if (!reachesPage(popup, after.column, placement)) {
              throw new Error(`the popup ${JSON.stringify(popup)} does not go past the edge of the sidebar ${JSON.stringify(after.column)}`);
            }
            const moved = movedRects(before, after);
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
