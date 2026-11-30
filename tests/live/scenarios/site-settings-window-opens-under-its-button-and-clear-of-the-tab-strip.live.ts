import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { afterOpen, closeWindow, openWindow, popupCss, tabStripOverlap, START, windowProblems } from './popupWindows.js';

const scenario: Scenario = {
  name: 'site settings window opens under its button and clear of the tab strip',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      try {
        await openWindow(driver, 'site');
        await afterOpen(driver);
        const problems = await windowProblems(driver, 'site', START);
        const overlap = await tabStripOverlap(driver, popupCss(driver, 'site'));
        if (overlap) {
          problems.push(`the window overlaps the tab strip (${overlap})`);
        }
        if (problems.length > 0) {
          throw new Error(problems.join('; '));
        }
      } finally {
        await closeWindow(driver, 'site');
      }
    });
  },
};

export default scenario;
