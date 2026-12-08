import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { afterOpen, atPosition, closeWindow, KINDS, openWindow, START, windowProblems } from './popupWindows.js';
import type { How, Kind } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

async function check(driver: Driver, kind: Kind, how: How, compact: boolean): Promise<void> {
  try {
    await openWindow(driver, kind);
    await afterOpen(driver);
    const problems = await windowProblems(driver, kind, how);
    const collapsed = compact && (await driver.evaluate<boolean>(`document.querySelector(${JSON.stringify(driver.selector('tabBar'))}).classList.contains('narrow')`));
    if (collapsed) {
      problems.push('the compact bar collapsed while the window was open');
    }
    if (problems.length > 0) {
      throw new Error(`${kind} window: ${problems.join('; ')}`);
    }
  } finally {
    await closeWindow(driver, kind);
  }
}

async function inSidebar(driver: Driver, placement: Placement, how: How): Promise<void> {
  for (const kind of KINDS) {
    await inPlacement(driver, placement, () => check(driver, kind, how, placement === 'compact'));
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup window is placed for the right, compact and bottom bars',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        await inSidebar(driver, 'right', { end: true, above: false });
        await inSidebar(driver, 'compact', START);
        for (const kind of KINDS) {
          await atPosition(driver, 'bottom', () => check(driver, kind, { end: false, above: true }, false));
        }
      });
    });
  },
};

export default scenario;
