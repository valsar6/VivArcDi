import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { dropOnEdge, expectOnEdge, waitForDroppedSplit, withDragged } from './dragSplit.js';

const scenario: Scenario = {
  name: 'a link dropped on the top edge splits the page in two rows',
  spec: '022',
  run: async (driver) => {
    await withDragged(driver, 'link', async (dragged) => {
      await dropOnEdge(driver, dragged, 'top');
      await expectOnEdge(driver, 'top', await waitForDroppedSplit(driver, dragged, 'top'));
    });
  },
};

export default scenario;
