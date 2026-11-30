import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { afterOpen, closeWindow, openWindow, popupCss, sidebarAncestor, START, windowProblems } from './popupWindows.js';

const scenario: Scenario = {
  name: 'site settings window opens under its button outside the sidebar',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      try {
        await openWindow(driver, 'site');
        await afterOpen(driver);
        const problems = await windowProblems(driver, 'site', START);
        const ancestor = await sidebarAncestor(driver, popupCss(driver, 'site'));
        if (ancestor) {
          problems.push(`the window is a descendant of the sidebar (${ancestor})`);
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
