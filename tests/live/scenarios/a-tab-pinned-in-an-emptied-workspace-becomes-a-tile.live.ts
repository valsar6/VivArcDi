import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { pinnedTile, withEmptiedWorkspace } from './emptiedWorkspace.js';

const scenario: Scenario = {
  name: 'a tab pinned in an emptied workspace becomes a tile',
  spec: '117',
  run: (driver) =>
    withEmptiedWorkspace(driver, async ({ open }) => {
      const { id, wrapper } = await open('about:blank#117-pinned', true);
      await driver.waitForElement(pinnedTile(id));
      await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(wrapper)})?.getBoundingClientRect().height === 0`);
    }),
};

export default scenario;
