import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const HEADER = '[data-vivarcdi-space-header]';
const PINNED_TILES = '[data-vivarcdi-tile-source="pinned"] > [data-vivarcdi-tile]';
const FIRST = 'Lab Two';
const SECOND = 'Lab One';

async function switchTo(driver: Driver, name: string): Promise<void> {
  await driver.click(driver.selector('workspaceButton'));
  await driver.waitForElement(driver.selector('workspacePopup'));
  await driver.click(driver.selector('workspaceRow'), name);
  await driver.waitFor(`document.querySelector('${HEADER}')?.textContent.includes(${quoteForJavaScriptSource(name)})`);
}

function tileExpression(id: number, present: boolean): string {
  return `document.querySelector(${JSON.stringify(`${PINNED_TILES}[data-vivarcdi-tile="${id}"]`)}) ${present ? '!==' : '==='} null`;
}

const scenario: Scenario = {
  name: 'the grid shows the pinned tabs of the workspace you switch to',
  spec: '001',
  run: async (driver) => {
    await switchTo(driver, FIRST);
    const id = await driver.evaluate<number>(`(async () => {
      const tab = await chrome.tabs.create({ url: 'about:blank#001-workspace-tile', active: false });
      await chrome.tabs.update(tab.id, { pinned: true });
      return tab.id;
    })()`);
    try {
      await driver.waitFor(tileExpression(id, true));
      await switchTo(driver, SECOND);
      await driver.waitFor(tileExpression(id, false));
      await switchTo(driver, FIRST);
      await driver.waitFor(tileExpression(id, true));
    } finally {
      await driver.evaluate(`chrome.tabs.remove(${id})`);
    }
  },
};

export default scenario;
