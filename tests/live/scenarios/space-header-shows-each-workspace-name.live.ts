import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { ACTIVE_WORKSPACE, selectWorkspace } from './narrowBar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const HEADER = '[data-vivarcdi-space-header]';
const WORKSPACES = ['Lab Two', 'Lab One'];

async function switchTo(driver: Driver, name: string): Promise<void> {
  await driver.click(driver.selector('workspaceButton'));
  await driver.waitForElement(driver.selector('workspacePopup'));
  await driver.click(driver.selector('workspaceRow'), name);
  await driver.waitFor(`document.querySelector('${HEADER}')?.textContent.includes(${quoteForJavaScriptSource(name)})`);
}

const scenario: Scenario = {
  name: 'space header shows each workspace name',
  spec: '011',
  run: async (driver) => {
    const previous = await driver.evaluate<string | null>(ACTIVE_WORKSPACE);
    try {
      for (const name of WORKSPACES) {
        await switchTo(driver, name);
      }
    } finally {
      await selectWorkspace(driver, previous).catch((error: unknown) => driver.note(`could not put the workspace back: ${String(error)}`));
    }
  },
};

export default scenario;
