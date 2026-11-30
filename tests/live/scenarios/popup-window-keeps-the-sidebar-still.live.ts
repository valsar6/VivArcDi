import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { hoverNarrowBar, inPlacement, movedRects, PLACEMENTS, scrollColumn, scrollDiffers, scrollState, settle, sidebarRects, withLongList } from './addressPopups.js';
import { afterOpen, closeWindow, KINDS, openWindow } from './popupWindows.js';

const OFFSET = 30;

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup window keeps the sidebar still',
  spec: '081',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          for (const kind of KINDS) {
            await inPlacement(driver, placement, async () => {
              await scrollColumn(driver, OFFSET);
              await hoverNarrowBar(driver);
              const before = await sidebarRects(driver);
              const scrollBefore = await scrollState(driver);
              try {
                await openWindow(driver, kind);
                await afterOpen(driver);
                await settle(driver);
                const problems = [...movedRects(before, await sidebarRects(driver)), ...scrollDiffers(scrollBefore, await scrollState(driver))];
                if (problems.length > 0) {
                  throw new Error(`with the ${kind} window open: ${problems.join('; ')}`);
                }
              } finally {
                await closeWindow(driver, kind);
              }
            });
          }
        }
      });
    });
  },
};

export default scenario;
