import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { dropOnEdge, expectOnEdge, waitForDroppedSplit, withDragged } from './dragSplit.js';
import type { Edge } from './dragSplit.js';

const EDGES: Edge[] = ['left', 'right'];

const scenario: Scenario = {
  name: 'a link dropped on a side edge splits the page side by side',
  spec: '022',
  run: async (driver) => {
    for (const edge of EDGES) {
      await driver.reset();
      await withDragged(driver, 'link', async (dragged) => {
        await dropOnEdge(driver, dragged, edge);
        await expectOnEdge(driver, edge, await waitForDroppedSplit(driver, dragged, edge));
      });
    }
  },
};

export default scenario;
