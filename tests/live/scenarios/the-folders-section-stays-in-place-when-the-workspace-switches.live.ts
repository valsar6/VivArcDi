import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { columnProblems, expectNoProblems, LINK_ADDRESS, movedProblems, readPlacement, withFolderSection } from './folderPlacement.js';
import { createSavedTab } from './savedTab.js';

const HEADER = '[data-vivarcdi-space-header]';
const WORKSPACES = ['Lab Two', 'Lab One'];

async function switchTo(driver: Driver, name: string): Promise<void> {
  await driver.click(driver.selector('workspaceButton'));
  await driver.waitForElement(driver.selector('workspacePopup'));
  await driver.click(driver.selector('workspaceRow'), name);
  await driver.waitFor(`document.querySelector('${HEADER}')?.textContent.includes(${JSON.stringify(name)})`);
}

const scenario: Scenario = {
  name: 'the folders section stays in place when the workspace switches',
  spec: '009',
  run: async (driver) => {
    await withFolderSection(driver, async (links) => {
      const before = await readPlacement(driver);
      for (const name of WORKSPACES) {
        await switchTo(driver, name);
        links.push(await createSavedTab(driver, LINK_ADDRESS));
        const after = await readPlacement(driver);
        expectNoProblems([...columnProblems(after), ...movedProblems(before, after, `in ${name}`)], `after the switch to ${name}`);
      }
    });
  },
};

export default scenario;
