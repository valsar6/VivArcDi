import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { GESTURES, MOMENTS, probeCell } from './appearProbe.js';
import { openSiteInfo } from './siteInfo.js';

const BARS: Placement[] = ['bottom', 'top', 'compact', 'right', 'left'];

const scenario: Scenario = {
  name: 'the appear phase of the site info popup and a close press',
  spec: '080',
  run: async (driver: Driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of BARS) {
        await inPlacement(driver, placement, async () => {
          const popupCss = driver.selector('siteInfoPopup');
          for (const gesture of GESTURES) {
            for (const moment of MOMENTS) {
              await probeCell(driver, { popupCss, open: openSiteInfo, gesture, moment, label: placement });
            }
          }
        });
      }
    });
  },
};

export default scenario;
