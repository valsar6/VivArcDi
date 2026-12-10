import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { openTabs } from './column.js';
import { readBounds, writeBounds } from './popupWindows.js';
import { transitionsDuring } from './sidebarTransitions.js';

const WIDTH = 1200;
const HEIGHTS = [900, 700];

const scenario: Scenario = {
  name: 'no sidebar transition runs during a window resize',
  spec: '101',
  run: async (driver) => {
    const bounds = await readBounds(driver);
    await openTabs(driver, 12);
    try {
      const seen: string[] = [];
      for (const height of HEIGHTS) {
        seen.push(...await transitionsDuring(driver, () => writeBounds(driver, { state: 'normal', width: WIDTH, height })));
      }
      if (seen.length > 0) {
        throw new Error(`transitions ran in the tab bar during a resize: ${[...new Set(seen)].join('; ')}`);
      }
    } finally {
      await writeBounds(driver, bounds);
    }
  },
};

export default scenario;
