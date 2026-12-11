import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { afterOpen, closeWindow, openWindow } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

/**
 * The root check of the extension popup scenarios: the first check of the run. Needs the fixture extension in
 * the lab Vivaldi: run it with `npm run live -- --extension tests/live/fixtures/extension --only 046`.
 */
const scenario: Scenario = {
  name: 'extension popup opens',
  spec: '046',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        try {
          await openWindow(driver, 'extension');
          await afterOpen(driver);
        } finally {
          await closeWindow(driver, 'extension');
        }
      });
    });
  },
};

export default scenario;
