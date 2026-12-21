import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { NarrowBar, NEW_TAB_ROW } from './narrowBar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const TABS = 'chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.map((tab) => tab.id))';

const scenario: Scenario = {
  name: 'the narrow bar shows only the plus on the new tab row and a click opens a new tab',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      const problems = await bar.newTabProblems();
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
      const before = await driver.evaluate<number[]>(TABS);
      await driver.click(NEW_TAB_ROW);
      try {
        await driver.waitFor(`${TABS}.then((ids) => ids.length > ${before.length})`);
      } finally {
        await driver.evaluate(`${TABS}.then((ids) => chrome.tabs.remove(ids.filter((id) => !JSON.parse(${quoteForJavaScriptSource(JSON.stringify(before))}).includes(id))))`);
      }
    }),
};

export default scenario;
