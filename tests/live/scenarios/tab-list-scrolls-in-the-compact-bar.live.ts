import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { inPlacement, scrollColumn } from './addressPopups.js';
import { column, openTabs } from './column.js';

const OFFSET = 120;

const scenario: Scenario = {
  name: 'tab list scrolls in the compact bar',
  spec: '080',
  run: async (driver) => {
    await openTabs(driver);
    try {
      await withAddressInTabBar(driver, async () => {
        await inPlacement(driver, 'compact', async () => {
          try {
            await scrollColumn(driver, OFFSET);
          } finally {
            await driver.evaluate(`document.querySelector(${column(driver)}).scrollTop = 0`);
          }
        });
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
