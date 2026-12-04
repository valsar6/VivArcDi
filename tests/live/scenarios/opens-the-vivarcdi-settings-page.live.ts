import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, waitForSettingsContent, waitForSettingsTab, waitForTitle } from './settingsPage.js';

const PAGE_TITLE = 'VivArcDi Settings';

const scenario: Scenario = {
  name: 'opens the VivArcDi Settings page',
  spec: '075',
  run: async (driver) => {
    try {
      await pressSettingsShortcut(driver);
      const tab = await waitForSettingsTab(driver);
      await waitForTitle(driver, tab.id, PAGE_TITLE);
      await waitForSettingsContent(driver, tab);
    } finally {
      await closeSettingsTabs(driver);
    }
  },
};

export default scenario;
