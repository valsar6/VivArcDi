import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { WORKSPACE_OF_TAB, withEmptiedWorkspace } from './emptiedWorkspace.js';
import { BLANK_PAGE, SECOND_BLANK_PAGE } from './fixturePages.js';

const CLEAR = '[data-vivarcdi-clear]';

interface Open {
  id: number;
  active: boolean;
  workspace: unknown;
}

const openTabs = (driver: Driver): Promise<Open[]> =>
  driver.evaluate<Open[]>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs
    .map((tab) => ({ id: tab.id, active: tab.active, workspace: (${WORKSPACE_OF_TAB})(tab) })))`);

const scenario: Scenario = {
  name: 'Clear in an emptied workspace keeps the tabs outside it',
  spec: '117',
  run: (driver) =>
    withEmptiedWorkspace(driver, async ({ open, outside }) => {
      const { id, wrapper } = await open(BLANK_PAGE, false);
      await driver.waitForElement(wrapper);
      const expected = (await openTabs(driver)).filter((tab) => tab.id !== id);
      if (!expected.some((tab) => tab.id === outside && tab.workspace === null)) {
        throw new Error(`the tab ${outside} is not outside every workspace: ${JSON.stringify(expected)}`);
      }
      await driver.click(CLEAR);
      await driver.waitFor(`chrome.tabs.query({}).then((tabs) => tabs.every((tab) => tab.id !== ${id}))`);
      const left = await openTabs(driver);
      if (JSON.stringify(left) !== JSON.stringify(expected)) {
        throw new Error(`Clear changed the tabs outside the workspace: ${JSON.stringify(expected)} became ${JSON.stringify(left)}`);
      }
    }, SECOND_BLANK_PAGE),
};

export default scenario;
