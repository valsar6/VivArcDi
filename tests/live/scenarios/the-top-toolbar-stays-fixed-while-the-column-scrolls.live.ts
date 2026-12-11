import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { withLongList } from './addressPopups.js';
import { expectTopFixed, inEachWave } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the top toolbar stays fixed while the column scrolls',
  spec: '105',
  run: async (driver) => {
    await withLongList(driver, async () => {
      await inEachWave(driver, () => expectTopFixed(driver));
      await withAddressInTabBar(driver, () => expectTopFixed(driver, ['topBar', 'address']));
    });
  },
};

export default scenario;
