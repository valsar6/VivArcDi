import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { openTabs } from './column.js';
import { transitionsDuring } from './sidebarTransitions.js';

const URL = 'about:blank#vivarcdi-transitions';

const scenario: Scenario = {
  name: 'no sidebar transition runs when tabs change',
  spec: '101',
  run: async (driver) => {
    await openTabs(driver, 4);
    const steps: Array<[string, string]> = [
      ['open', `chrome.tabs.create({ url: ${JSON.stringify(URL)}, active: false }).then(() => true)`],
      ['activate', `chrome.tabs.query({ currentWindow: true }).then((tabs) => chrome.tabs.update(tabs[1].id, { active: true })).then(() => true)`],
      ['close', `chrome.tabs.query({ url: ${JSON.stringify(URL)} }).then((tabs) => chrome.tabs.remove(tabs.map((tab) => tab.id))).then(() => true)`],
    ];
    const problems: string[] = [];
    for (const [name, expression] of steps) {
      const seen = await transitionsDuring(driver, async () => void await driver.evaluate(expression));
      if (seen.length > 0) {
        problems.push(`${name}: ${seen.join('; ')}`);
      }
    }
    if (problems.length > 0) {
      throw new Error(`transitions ran in the tab bar when tabs changed: ${problems.join(' | ')}`);
    }
  },
};

export default scenario;
