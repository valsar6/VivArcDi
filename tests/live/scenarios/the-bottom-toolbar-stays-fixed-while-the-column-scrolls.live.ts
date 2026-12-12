import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withLongList } from './addressPopups.js';
import { expectBottomFixed, inEachWave } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the bottom toolbar stays fixed while the column scrolls',
  spec: '105',
  run: async (driver) => {
    await withLongList(driver, () => inEachWave(driver, () => expectBottomFixed(driver, true)));
  },
};

export default scenario;
