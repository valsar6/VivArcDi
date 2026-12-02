import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectButtonSurvivesRebuild } from './settingsButton.js';

const scenario: Scenario = {
  name: 'the settings button survives a panel bar rebuild',
  spec: '085',
  run: async (driver) => {
    await expectButtonSurvivesRebuild(driver);
  },
};

export default scenario;
