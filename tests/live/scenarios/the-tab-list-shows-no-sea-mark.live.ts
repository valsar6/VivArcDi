import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { settleLayout } from './waits.js';

const scenario: Scenario = {
  name: 'the tab list shows no sea mark',
  spec: '121',
  run: async (driver) => {
    const ids = await driver.evaluate<number[]>(`(async () => {
      const pinned = await chrome.tabs.create({ url: 'about:blank#mark-pinned' });
      await chrome.tabs.update(pinned.id, { pinned: true });
      const today = await chrome.tabs.create({ url: 'about:blank#mark-today' });
      return [pinned.id, today.id];
    })()`);
    try {
      await driver.waitForElement('[data-vivarcdi-tile]');
      await driver.waitForElement('[data-vivarcdi-new-tab-row]');
      await settleLayout(driver);
      const marks = await driver.evaluate<number>(`document.querySelectorAll('[data-vivarcdi-chart-mark]').length`);
      if (marks !== 0) {
        throw new Error(`the tab list shows ${marks} sea marks`);
      }
    } finally {
      await driver.evaluate(`chrome.tabs.remove(${JSON.stringify(ids)})`);
    }
  },
};

export default scenario;
