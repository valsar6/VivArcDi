import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { withLongList } from './addressPopups.js';
import { coveredParts, failOn, scrolledReadings, withTile } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the list never covers the top and bottom of the sidebar',
  spec: '105',
  run: async (driver) => {
    await withAddressInTabBar(driver, () =>
      withTile(driver, () =>
        withLongList(driver, async () => {
          const [, middle, end] = await scrolledReadings(driver);
          failOn(coveredParts([middle, end].flatMap((reading) => (reading ? [reading] : [])), ['address', 'tile', 'library']));
        }),
      ),
    );
  },
};

export default scenario;
