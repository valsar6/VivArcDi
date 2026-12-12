import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { GROUP, TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { inPlacement, openBookmark } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { CLOSINGS, expectGoneWithin, withModuleOff } from './popupGone.js';
import { popupsIn } from './siteInfo.js';

const BARS: Placement[] = ['left', 'right', 'compact', 'top', 'bottom'];

const scenario: Scenario = {
  name: 'a native popup closed by Escape or outside click is gone within a second',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of BARS) {
        await inPlacement(driver, placement, async () => {
          for (const [name, open] of popupsIn(placement)) {
            for (const closing of CLOSINGS) {
              try {
                await open(driver);
              } catch (error) {
                throw new Error(`the ${name} popup did not open before ${closing}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
              }
              await expectGoneWithin(driver, name, closing, true);
            }
          }
        });
      }
    });
    await withModuleOff(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await inPlacement(driver, 'left', async () => {
          if (await driver.exists(`${TAB_BAR_FIELD} ${GROUP}`)) {
            throw new Error('the address-actions module is still on after it was switched off');
          }
          for (const closing of CLOSINGS) {
            await openBookmark(driver);
            await expectGoneWithin(driver, 'bookmark with the module off', closing, false);
          }
        });
      });
    });
  },
};

export default scenario;
