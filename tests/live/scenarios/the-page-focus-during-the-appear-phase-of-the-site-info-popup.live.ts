import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { FOCUS_MOMENTS, OPENERS, focusCell } from './focusProbe.js';

const BARS: Placement[] = ['bottom', 'top', 'compact', 'right', 'left'];

const scenario: Scenario = {
  name: 'the page focus during the appear phase of the site info popup',
  spec: '080',
  run: async (driver: Driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of BARS) {
        await inPlacement(driver, placement, async () => {
          const popupCss = driver.selector('siteInfoPopup');
          for (const opener of OPENERS) {
            for (const moment of FOCUS_MOMENTS) {
              await focusCell(driver, { popupCss, opener, moment, label: placement });
            }
          }
        });
      }
    });
  },
};

export default scenario;
