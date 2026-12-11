import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { inPlacement, withLongList } from './addressPopups.js';
import { expectFixedEnds } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the top and bottom of the sidebar stay fixed after the tab bar changes side',
  spec: '105',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await inPlacement(driver, 'right', () => expectFixedEnds(driver));
      await inPlacement(driver, 'left', () => expectFixedEnds(driver));
    });
  },
};

export default scenario;
