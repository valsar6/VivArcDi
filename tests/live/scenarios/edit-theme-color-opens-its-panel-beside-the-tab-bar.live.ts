import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { atPosition } from './popupWindows.js';
import { closeThemePanel, openThemePanel, PANEL } from './spaceTheme.js';

const TOLERANCE = 2;

interface Boxes {
  panel: { left: number; right: number; top: number; bottom: number };
  bar: { left: number; right: number };
  width: number;
  height: number;
}

const scenario: Scenario = {
  name: 'edit theme color opens its panel beside the tab bar',
  spec: '019',
  run: async (driver) => {
    for (const side of ['left', 'right'] as const) {
      await atPosition(driver, side, async () => {
        await openThemePanel(driver);
        const { panel, bar, width, height } = await driver.evaluate<Boxes>(`(() => {
          const box = (css) => { const { left, right, top, bottom } = document.querySelector(css).getBoundingClientRect(); return { left, right, top, bottom }; };
          return { panel: box(${JSON.stringify(PANEL)}), bar: box(${JSON.stringify(driver.selector('tabBar'))}), width: innerWidth, height: innerHeight };
        })()`);
        await closeThemePanel(driver);
        const beside = side === 'left' ? panel.left >= bar.right - TOLERANCE : panel.right <= bar.left + TOLERANCE;
        const inside = panel.left >= 0 && panel.top >= 0 && panel.right <= width && panel.bottom <= height;
        if (!beside || !inside) {
          throw new Error(`with the tab bar at the ${side} the panel is at ${JSON.stringify(panel)}, the bar at ${JSON.stringify(bar)} in a window of ${width} by ${height}`);
        }
      });
    }
  },
};

export default scenario;
