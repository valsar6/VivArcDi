import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { rectOf } from './addressPopups.js';
import { afterOpen, closeWindow, insideProblems, openWindow, popupCss, readBounds, windowSize, writeBounds } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const SMALL = { width: 760, height: 520, state: 'normal' };

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`; its popup is 380 by 560.
 */
const scenario: Scenario = {
  name: 'large extension popup stays inside the window',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        const original = await readBounds(driver);
        try {
          await writeBounds(driver, SMALL);
          await openWindow(driver, 'extension');
          await afterOpen(driver);
          const problems = insideProblems(await rectOf(driver, popupCss(driver, 'extension')), await windowSize(driver));
          if (problems.length > 0) {
            throw new Error(problems.join('; '));
          }
        } finally {
          await closeWindow(driver, 'extension');
          await writeBounds(driver, original);
        }
      });
    });
  },
};

export default scenario;
