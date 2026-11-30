import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { barWidth, dragBarTo } from './compactBar.js';
import { afterOpen, closeWindow, openWindow, START, windowProblems } from './popupWindows.js';

const WIDTHS = [360, 480, 680];
const WIDTH_TOLERANCE = 4;

async function checkAt(driver: Driver, width: number): Promise<void> {
  try {
    await openWindow(driver, 'site');
    await afterOpen(driver);
    const problems = await windowProblems(driver, 'site', START);
    if (problems.length > 0) {
      throw new Error(`with a bar ${width} px wide: ${problems.join('; ')}`);
    }
  } finally {
    await closeWindow(driver, 'site');
  }
}

const scenario: Scenario = {
  name: 'site settings window is visible with a narrow bar',
  spec: '081',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      const original = await barWidth(driver);
      try {
        for (const width of WIDTHS) {
          const got = await dragBarTo(driver, width);
          if (Math.abs(got - width) > WIDTH_TOLERANCE) {
            throw new Error(`dragging the bar to ${width} px left it ${Math.round(got)} px wide`);
          }
          await checkAt(driver, width);
        }
      } finally {
        await dragBarTo(driver, Math.round(original)).catch(() => 0);
      }
    });
  },
};

export default scenario;
