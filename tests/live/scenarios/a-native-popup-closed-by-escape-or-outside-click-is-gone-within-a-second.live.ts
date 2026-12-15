import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement } from './addressPopups.js';
import type { Placement } from './addressPopups.js';
import { startAppearTiming, stopAppearTiming } from './appearTiming.js';
import { CLOSINGS, expectGoneWithin } from './popupGone.js';
import type { Closing } from './popupGone.js';
import type { Target } from './popupGone.js';
import { popupsIn } from './siteInfo.js';

const BARS: Placement[] = ['left', 'right', 'compact', 'top', 'bottom'];

function targetOf(driver: Driver, name: string): Target {
  return { what: name, popupCss: driver.selector(name === 'site info' ? 'siteInfoPopup' : 'bookmarkPopup') };
}

interface Round {
  name: string;
  open: (driver: Driver) => Promise<void>;
  closing: Closing;
  placement: Placement;
}

async function openAndClose(driver: Driver, { name, open, closing, placement }: Round): Promise<void> {
  const target = targetOf(driver, name);
  const timed = name === 'site info';
  if (timed) await startAppearTiming(driver, target.popupCss);
  try {
    await open(driver);
  } catch (error) {
    throw new Error(`the ${name} popup did not open before ${closing}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  try {
    await expectGoneWithin(driver, target, closing);
  } finally {
    if (timed) driver.note(`appear timing, ${placement}, before ${closing}: ${await stopAppearTiming(driver)}`);
  }
}

const scenario: Scenario = {
  name: 'a native popup closed by Escape or outside click is gone within a second',
  spec: '080',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      for (const placement of BARS) {
        await inPlacement(driver, placement, async () => {
          for (const [name, open] of popupsIn(placement)) {
            for (const closing of CLOSINGS) {
              await openAndClose(driver, { name, open, closing, placement });
            }
          }
        });
      }
    });
  },
};

export default scenario;
