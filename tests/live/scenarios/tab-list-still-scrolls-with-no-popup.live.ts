import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, PLACEMENTS, scrollColumn } from './addressPopups.js';
import { column, openTabs } from './column.js';

const OFFSET = 120;

const scenario: Scenario = {
  name: 'tab list still scrolls with no popup',
  spec: '080',
  run: async (driver) => {
    await openTabs(driver);
    try {
      await withAddressInTabBar(driver, async () => {
        for (const placement of PLACEMENTS) {
          await inPlacement(driver, placement, async () => {
            try {
              await scrollColumn(driver, OFFSET);
            } finally {
              await driver.evaluate(`document.querySelector(${column(driver)}).scrollTop = 0`);
            }
          });
        }
      });
    } finally {
      await driver.evaluate(`(async () => {
        const tabs = await chrome.tabs.query({ currentWindow: true, url: 'about:blank*' });
        await chrome.tabs.remove(tabs.map((tab) => tab.id));
        return true;
      })()`);
    }
  },
};

export default scenario;
