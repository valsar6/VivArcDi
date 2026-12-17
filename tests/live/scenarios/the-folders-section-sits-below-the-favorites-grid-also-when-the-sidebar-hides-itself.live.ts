import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAutoHide } from './autoHide.js';
import { columnProblems, expectNoProblems, readPlacement, SECTION, withFolderSection } from './folderPlacement.js';

const scenario: Scenario = {
  name: 'the folders section sits below the Favorites grid also when the sidebar hides itself',
  spec: '009',
  run: async (driver) => {
    await withFolderSection(driver, async () => {
      expectNoProblems(columnProblems(await readPlacement(driver)), 'with the sidebar shown');
      await withAutoHide(driver, async () => {
        const wrapper = JSON.stringify(driver.selector('autoHideWrapper'));
        const inside = await driver.evaluate<boolean>(`document.querySelector(${wrapper})?.contains(document.querySelector(${JSON.stringify(SECTION)})) === true`);
        if (!inside) {
          throw new Error('with the sidebar set to auto-hide the folders section is not inside the auto-hide wrapper');
        }
        expectNoProblems(columnProblems(await readPlacement(driver)), 'with the sidebar set to auto-hide');
      });
    });
  },
};

export default scenario;
