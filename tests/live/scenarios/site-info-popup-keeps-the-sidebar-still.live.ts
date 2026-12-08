import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePopup, hoverNarrowBar, inPlacement, movedRects, PLACEMENTS, scrollColumn, scrollDiffers, scrollState, settle, sidebarRects, withLongList } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const OFFSET = 30;

const scenario: Scenario = {
  name: 'site info popup keeps the sidebar still',
  spec: '080',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          await inPlacement(driver, placement, async () => {
            await scrollColumn(driver, OFFSET);
            await hoverNarrowBar(driver);
            const before = await sidebarRects(driver);
            const scrollBefore = await scrollState(driver);
            try {
              await openSiteInfo(driver);
              await settle(driver);
              const problems = [...movedRects(before, await sidebarRects(driver)), ...scrollDiffers(scrollBefore, await scrollState(driver))];
              if (problems.length > 0) {
                throw new Error(problems.join('; '));
              }
            } finally {
              await closePopup(driver);
            }
          });
        }
      });
    });
  },
};

export default scenario;
