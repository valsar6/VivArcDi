import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs } from './settingsPage.js';
import { expectSettingsButton, openPageFromButton, withPanelBarShown } from './settingsButton.js';

const scenario: Scenario = {
  name: 'the panel bar button opens the VivArcDi Settings page',
  spec: '085',
  run: (driver) =>
    withPanelBarShown(driver, async () => {
      try {
        await expectSettingsButton(driver);
        await openPageFromButton(driver);
      } finally {
        await closeSettingsTabs(driver);
      }
    }),
};

export default scenario;
