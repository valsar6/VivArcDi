import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { expectClosed } from './closeOutcome.js';
import type { CloseOutcome } from './closeOutcome.js';
import { settledStripReading, stripDiffers, stripReading } from './stripReading.js';
import { ANY_POPUP, HAS_BOOKMARK_POPUP, closePopup, floatReason, hiddenReason, inPlacement, movedRects, openBookmark, PLACEMENTS, reachesPage, rectOf, scrollColumn, scrollDiffers, scrollState, settle, sidebarRects, withLongList } from './addressPopups.js';

const OFFSET = 30;

const scenario: Scenario = {
  name: 'bookmark popup floats above the page',
  spec: '080',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS.filter((entry) => HAS_BOOKMARK_POPUP[entry])) {
          await inPlacement(driver, placement, async () => {
            await scrollColumn(driver, OFFSET);
            await settle(driver);
            const reference = await settledStripReading(driver);
            const before = await sidebarRects(driver);
            const scrollBefore = await scrollState(driver);
            let closed: CloseOutcome;
            try {
              await openBookmark(driver);
              await settle(driver);
              const reason = await hiddenReason(driver, ANY_POPUP);
              if (reason) {
                throw new Error(reason);
              }
              const floating = await floatReason(driver);
              if (floating) {
                throw new Error(floating);
              }
              const popup = await rectOf(driver, ANY_POPUP);
              const after = await sidebarRects(driver);
              if (!reachesPage(popup, after.column, placement)) {
                throw new Error(`the popup ${JSON.stringify(popup)} does not go past the edge of the sidebar ${JSON.stringify(after.column)}`);
              }
              const problems = [...movedRects(before, after), ...scrollDiffers(scrollBefore, await scrollState(driver)), ...stripDiffers(reference, await stripReading(driver))];
              if (problems.length > 0) {
                throw new Error(problems.join('; '));
              }
            } finally {
              closed = await closePopup(driver);
            }
            expectClosed(closed, 'bookmark popup');
          });
        }
      });
    });
  },
};

export default scenario;
