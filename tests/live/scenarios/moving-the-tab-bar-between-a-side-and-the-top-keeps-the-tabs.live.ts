import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { expectNoHostSpace, expectTabsKept, hostShown, openExtraTabs } from './horizontalBar.js';
import { atPosition, movePosition } from './popupWindows.js';

const HOST_WAIT_MS = 5000;

async function expectHost(driver: Driver, wanted: boolean, position: string): Promise<void> {
  const deadline = Date.now() + HOST_WAIT_MS;
  while ((await hostShown(driver)) !== wanted && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if ((await hostShown(driver)) !== wanted) {
    throw new Error(`at ${position} the anchor host is ${wanted ? 'missing, so the sections did not return' : 'still in the document'}`);
  }
}

const scenario: Scenario = {
  name: 'moving the tab bar between a side and the top keeps the tabs',
  spec: '103',
  run: async (driver) => {
    await openExtraTabs(driver);
    await atPosition(driver, 'left', async () => {
      await expectHost(driver, true, 'left');
      await expectTabsKept(driver, 'left');
      await movePosition(driver, 'top');
      await expectTabsKept(driver, 'top');
      await expectHost(driver, false, 'top');
      await expectNoHostSpace(driver, 'top');
      await movePosition(driver, 'left');
      await expectHost(driver, true, 'left again');
      await expectTabsKept(driver, 'left again');
    });
  },
};

export default scenario;
