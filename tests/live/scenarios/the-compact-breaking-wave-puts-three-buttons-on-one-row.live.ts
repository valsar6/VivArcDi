import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { CompactBar } from './compactBar.js';

const scenario: Scenario = {
  name: 'the compact breaking wave puts three buttons on one row',
  spec: '076',
  run: (driver) => CompactBar.run(driver, (bar) => bar.expectOneRow()),
};

export default scenario;
