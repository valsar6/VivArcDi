import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { PEEK_SPEC, withPeek } from './peekLab.js';
import { sideBySide, tiledTabs, waitForTiledWebviews, WAIT_MS } from './savedTab.js';

const scenario: Scenario = {
  name: 'split tiles the peek page with the current tab',
  spec: PEEK_SPEC,
  run: (driver) =>
    withPeek(driver, async ({ sourceId, tabsBefore }) => {
      await driver.click('.vivarcdi-peek-split');
      await driver.waitFor(
        `chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs.filter((tab) => JSON.parse(tab.vivExtData || '{}').tiling).length === 2)`,
        WAIT_MS,
      );
      const tabs = await tiledTabs(driver);
      const source = tabs.find((tab) => tab.id === sourceId);
      const peeked = tabs.find((tab) => tab.id !== sourceId && !tabsBefore.includes(tab.id) && tab.group !== null);
      if (source === undefined || peeked === undefined || source.group === null || source.group !== peeked.group) {
        throw new Error(`the current tab and the Peek page are not in one tiling group: ${JSON.stringify(tabs)}`);
      }
      if (source.index !== 0 || peeked.index !== 1) {
        throw new Error(`expected the current tab at index 0 and the Peek page at index 1, found ${JSON.stringify([source, peeked])}`);
      }
      await waitForTiledWebviews(driver, [source.id, peeked.id]);
      if (!(await sideBySide(driver, source.id, peeked.id))) {
        throw new Error('the current tab and the Peek page are tiled but not side by side');
      }
    }),
};

export default scenario;
