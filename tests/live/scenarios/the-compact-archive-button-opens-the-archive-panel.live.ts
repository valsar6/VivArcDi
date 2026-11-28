import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ARCHIVE_PANEL, CompactBar } from './compactBar.js';

const scenario: Scenario = {
  name: 'the compact archive button opens the archive panel',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      await bar.expectOneRow();
      try {
        await driver.click('[data-vivarcdi-archive-footer] button');
        await driver.waitForElement(ARCHIVE_PANEL);
      } finally {
        await driver.press('Escape');
      }
    }),
};

export default scenario;
