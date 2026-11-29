import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { column, openTabs, TOLERANCE } from './column.js';

const OFFSET = 120;

const scenario: Scenario = {
  name: 'tab list still scrolls with no popup',
  spec: '080',
  run: async (driver) => {
    await openTabs(driver);
    try {
      const result = await driver.evaluate<{ scrollHeight: number; clientHeight: number; top: number }>(`(() => {
        const box = document.querySelector(${column(driver)});
        box.scrollTop = ${OFFSET};
        return { scrollHeight: box.scrollHeight, clientHeight: box.clientHeight, top: box.scrollTop };
      })()`);
      if (result.scrollHeight <= result.clientHeight + TOLERANCE) {
        throw new Error(`the tab list does not overflow: ${result.scrollHeight} high in ${result.clientHeight}`);
      }
      if (Math.abs(result.top - OFFSET) > TOLERANCE) {
        throw new Error(`the tab list did not scroll to ${OFFSET}, it reads ${result.top}`);
      }
    } finally {
      await driver.evaluate(`document.querySelector(${column(driver)}).scrollTop = 0`);
      await driver.evaluate(`(async () => {
        const tabs = await chrome.tabs.query({ currentWindow: true, url: 'about:blank*' });
        await chrome.tabs.remove(tabs.map((tab) => tab.id));
        return true;
      })()`);
    }
  },
};

export default scenario;
