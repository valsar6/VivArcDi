import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { keepsItsTabsAt } from './horizontalBar.js';

const scenario: Scenario = {
  name: 'a bottom tab bar keeps its tabs',
  spec: '103',
  run: (driver) => keepsItsTabsAt(driver, 'bottom'),
};

export default scenario;
