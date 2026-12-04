import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { choose, waitForSite, withAppearancePage } from './websiteAppearance.js';

const scenario: Scenario = {
  name: 'websites follow the chosen appearance',
  spec: '089',
  run: async (driver) => {
    await withAppearancePage(driver, async () => {
      await choose(driver, 'dark', 2);
      await waitForSite(driver, true);
      await choose(driver, 'light', 1);
      await waitForSite(driver, false);
    });
  },
};

export default scenario;
