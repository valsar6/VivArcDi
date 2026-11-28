import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';

const BUTTON = '[data-vivarcdi-archive-footer] button';
const PANEL = '[data-vivarcdi-archive]';

const scenario: Scenario = {
  name: 'the archive icon opens the archive panel',
  spec: '077',
  run: async (driver) => {
    await driver.waitForElement(BUTTON);
    await driver.click(BUTTON);
    try {
      await driver.waitForElement(PANEL);
    } finally {
      await driver.press('Escape');
    }
  },
};

export default scenario;
