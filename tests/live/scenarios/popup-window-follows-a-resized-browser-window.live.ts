import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { rectOf } from './addressPopups.js';
import { afterOpen, closeWindow, insideProblems, KINDS, openWindow, popupCss, readBounds, windowSize, writeBounds } from './popupWindows.js';
import type { Kind } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const SIZES = [
  { width: 1000, height: 700, state: 'normal' },
  { width: 760, height: 560, state: 'normal' },
  { width: 900, height: 620, state: 'normal' },
];

async function followsSizes(driver: Driver, kind: Kind): Promise<void> {
  for (const size of SIZES) {
    await writeBounds(driver, size);
    const problems = insideProblems(await rectOf(driver, popupCss(driver, kind)), await windowSize(driver));
    if (problems.length > 0) {
      throw new Error(`the ${kind} window after a resize to ${size.width}x${size.height}: ${problems.join('; ')}`);
    }
  }
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup window follows a resized browser window',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        const original = await readBounds(driver);
        for (const kind of KINDS) {
          try {
            await writeBounds(driver, SIZES[0] ?? original);
            await openWindow(driver, kind);
            await afterOpen(driver);
            await followsSizes(driver, kind);
          } finally {
            await closeWindow(driver, kind);
            await writeBounds(driver, original);
          }
        }
      });
    });
  },
};

export default scenario;
