import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { rectOf } from './addressPopups.js';
import { afterOpen, closeWindow, EXTENSION_SHORTCUT, openWindow, popupCss, START, windowProblems } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const FAR = 40;

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'extension popup opens under its shortcut',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        try {
          await openWindow(driver, 'extension');
          await afterOpen(driver);
          const problems = await windowProblems(driver, 'extension', START);
          const toolbar = driver.selector('extensionButtons');
          if (await driver.exists(toolbar)) {
            const [popup, shortcut, button] = await Promise.all([rectOf(driver, popupCss(driver, 'extension')), rectOf(driver, EXTENSION_SHORTCUT), rectOf(driver, toolbar)]);
            if (Math.abs(button.left - shortcut.left) > FAR && Math.abs(popup.left - button.left) <= Math.abs(popup.left - shortcut.left)) {
              problems.push('the popup is under the toolbar Extensions button, not under the shortcut');
            }
          }
          if (problems.length > 0) {
            throw new Error(problems.join('; '));
          }
        } finally {
          await closeWindow(driver, 'extension');
        }
      });
    });
  },
};

export default scenario;
