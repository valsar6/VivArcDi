import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { CompactBar } from './compactBar.js';

const scenario: Scenario = {
  name: 'the compact new-tab button opens a tab',
  spec: '076',
  run: (driver) =>
    CompactBar.run(driver, async (bar) => {
      await bar.expectOneRow();
      const tabs = `document.querySelectorAll(${JSON.stringify(`${driver.selector('tabStrip')} .tab-position`)}).length`;
      const before = await driver.evaluate<number>(tabs);
      try {
        await driver.click(`${driver.selector('toolbarAfter')} ${driver.selector('newTabButton')} button`);
        await driver.waitFor(`${tabs} === ${before + 1}`);
      } finally {
        await driver.reset();
      }
    }),
};

export default scenario;
