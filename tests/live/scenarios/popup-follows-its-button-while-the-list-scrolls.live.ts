import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, PLACEMENTS, rectOf, scrollColumn, scrollState, settle, withLongList } from './addressPopups.js';
import { afterOpen, anchorCss, closeWindow, followProblems, KINDS, openWindow, popupCss, START, windowSize } from './popupWindows.js';
import type { How, Kind } from './popupWindows.js';
import { withPinnedFixture } from './siteControls.js';

const OFFSET = 30;
const STEP = 5;
const AT_END: How = { end: true, above: false };

async function check(driver: Driver, kind: Kind, how: How): Promise<void> {
  await scrollColumn(driver, OFFSET);
  try {
    await openWindow(driver, kind);
    await afterOpen(driver);
    await scrollColumn(driver, OFFSET + STEP);
    await settle(driver);
    const after = {
      popup: await rectOf(driver, popupCss(driver, kind)),
      anchor: await rectOf(driver, anchorCss(kind)),
      scrollTop: (await scrollState(driver)).scrollTop,
    };
    const problems = followProblems(after, OFFSET + STEP, await windowSize(driver), how);
    if (problems.length > 0) {
      throw new Error(`${kind} window after the list scrolled: ${problems.join('; ')}`);
    }
  } finally {
    await closeWindow(driver, kind);
  }
}

async function everyCase(driver: Driver): Promise<string[]> {
  const failures: string[] = [];
  for (const placement of PLACEMENTS) {
    for (const kind of KINDS) {
      const how = placement === 'right' ? AT_END : START;
      await inPlacement(driver, placement, () => check(driver, kind, how)).catch((error: unknown) => {
        failures.push(error instanceof Error ? error.message : String(error));
      });
    }
  }
  return failures;
}

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 081`.
 */
const scenario: Scenario = {
  name: 'popup follows its button while the list scrolls',
  spec: '081',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await withPinnedFixture(driver, async () => {
          const failures = await everyCase(driver);
          if (failures.length > 0) {
            throw new Error(failures.join(' | '));
          }
        });
      });
    });
  },
};

export default scenario;
