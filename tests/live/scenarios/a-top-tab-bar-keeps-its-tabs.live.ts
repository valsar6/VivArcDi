import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { keepsItsTabsAt } from './horizontalBar.js';

const scenario: Scenario = {
  name: 'a top tab bar keeps its tabs',
  spec: '103',
  run: (driver) => keepsItsTabsAt(driver, 'top'),
};

export default scenario;
