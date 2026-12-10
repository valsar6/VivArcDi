import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { openTabs, TOLERANCE } from './column.js';
import { readBounds, writeBounds } from './popupWindows.js';
import { settledStripReading } from './stripReading.js';

const HEIGHTS = [900, 700];
const WIDTH = 1200;

async function overflowOfStrip(driver: Driver): Promise<number> {
  return driver.evaluate<number>(`(() => {
    const strip = document.querySelector(${JSON.stringify(driver.selector('tabStrip'))});
    return Math.max(0, strip.scrollHeight - strip.clientHeight);
  })()`);
}

const scenario: Scenario = {
  name: 'the reserved height follows a window resize',
  spec: '100',
  run: async (driver) => {
    const bounds = await readBounds(driver);
    await openTabs(driver);
    try {
      const problems: string[] = [];
      for (const height of HEIGHTS) {
        await writeBounds(driver, { state: 'normal', width: WIDTH, height });
        const { overflow } = await settledStripReading(driver);
        const expected = await overflowOfStrip(driver);
        if (overflow === null || Math.abs(overflow - expected) > TOLERANCE) {
          problems.push(`at ${WIDTH}x${height} the reserved height is ${String(overflow)} and the strip overflows by ${expected}`);
        }
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    } finally {
      await writeBounds(driver, bounds);
    }
  },
};

export default scenario;
