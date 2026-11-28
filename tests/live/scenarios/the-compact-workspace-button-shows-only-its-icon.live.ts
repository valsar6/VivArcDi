import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { CompactBar } from './compactBar.js';

const scenario: Scenario = {
  name: 'the compact workspace button shows only its icon',
  spec: '076',
  run: (driver) => CompactBar.run(driver, (bar) => bar.expectOnlyTheIcon()),
};

export default scenario;
