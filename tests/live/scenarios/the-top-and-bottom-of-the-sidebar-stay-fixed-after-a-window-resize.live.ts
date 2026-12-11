import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withLongList } from './addressPopups.js';
import { expectFixedEnds, failOn, outsideColumn, readEnds } from './fixedEnds.js';
import { readBounds, writeBounds } from './popupWindows.js';

const WIDTH = 1200;
const HEIGHTS = [700, 900];

const scenario: Scenario = {
  name: 'the top and bottom of the sidebar stay fixed after a window resize',
  spec: '105',
  run: async (driver) => {
    const bounds = await readBounds(driver);
    try {
      await withLongList(driver, async () => {
        for (const height of HEIGHTS) {
          await writeBounds(driver, { state: 'normal', width: WIDTH, height });
          try {
            failOn(outsideColumn(await readEnds(driver)));
            await expectFixedEnds(driver);
          } catch (error) {
            throw new Error(`at ${WIDTH}x${height}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
          }
        }
      });
    } finally {
      await writeBounds(driver, bounds);
    }
  },
};

export default scenario;
