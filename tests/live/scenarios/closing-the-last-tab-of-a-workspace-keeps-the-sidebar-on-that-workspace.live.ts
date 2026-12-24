import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { EMPTIED, withEmptiedWorkspace } from './emptiedWorkspace.js';
import { HEADER } from './narrowBar.js';

const scenario: Scenario = {
  name: 'closing the last tab of a workspace keeps the sidebar on that workspace',
  spec: '117',
  run: (driver) =>
    withEmptiedWorkspace(driver, async () => {
      const header = await driver.evaluate<string>(`document.querySelector(${quoteForJavaScriptSource(HEADER)})?.textContent ?? ''`);
      if (!header.includes(EMPTIED)) {
        throw new Error(`the header reads "${header}" instead of "${EMPTIED}"`);
      }
    }),
};

export default scenario;
