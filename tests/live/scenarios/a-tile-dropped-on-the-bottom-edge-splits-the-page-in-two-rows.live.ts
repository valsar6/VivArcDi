import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { dropOnEdge, expectOnEdge, waitForDroppedSplit, withDragged } from './dragSplit.js';

const scenario: Scenario = {
  name: 'a tile dropped on the bottom edge splits the page in two rows',
  spec: '022',
  run: async (driver) => {
    await withDragged(driver, 'tile', async (dragged) => {
      await dropOnEdge(driver, dragged, 'bottom');
      await expectOnEdge(driver, 'bottom', await waitForDroppedSplit(driver, dragged, 'bottom'));
    });
  },
};

export default scenario;
