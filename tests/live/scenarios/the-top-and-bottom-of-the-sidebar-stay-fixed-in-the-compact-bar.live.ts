import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { hoverNarrowBar, inPlacement, withLongList } from './addressPopups.js';
import { expectFixedEnds } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the top and bottom of the sidebar stay fixed in the compact bar',
  spec: '105',
  run: async (driver) => {
    await withLongList(driver, () =>
      inPlacement(driver, 'compact', async () => {
        await expectFixedEnds(driver, ['topBar'], true);
        await hoverNarrowBar(driver);
        try {
          await expectFixedEnds(driver, ['topBar'], true);
        } catch (error) {
          throw new Error(`with the bar expanded by hover: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
        }
      }),
    );
  },
};

export default scenario;
