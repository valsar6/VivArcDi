import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { removeSavedTab, type SavedTab } from './savedTab.js';
import { createTile } from './tile.js';
import { closePageTabs, COUNT_TITLE, startTitleSite, waitForDot, waitForPageTab, withUnreadDot } from './unreadDot.js';

const SIZE = 8;

interface Shape {
  width: string;
  height: string;
  radius: string;
}

function problemOf({ width, height, radius }: Shape): string | null {
  const wide = parseFloat(width);
  const round = radius.endsWith('%') ? parseFloat(radius) >= 50 : parseFloat(radius) >= wide / 2;
  if (width !== `${SIZE}px` || height !== `${SIZE}px`) {
    return `the dot is ${width} wide and ${height} high, not ${SIZE}px by ${SIZE}px`;
  }
  return round ? null : `the dot has a border-radius of ${radius}, under half its width of ${width}`;
}

const scenario: Scenario = {
  name: 'the dot is a small round mark',
  spec: '116',
  run: (first, lab) =>
    withUnreadDot(first, lab, async (driver) => {
      const site = await startTitleSite();
      let tile: SavedTab | null = null;
      try {
        tile = await createTile(driver, site.page);
        await driver.click(tile.row);
        await waitForPageTab(driver, site.page);
        site.setTitle(COUNT_TITLE);
        await waitForDot(driver, tile.row, true);
        const shape = await driver.evaluate<Shape>(`(() => {
          const style = getComputedStyle(document.querySelector(${JSON.stringify(tile.row)}), '::after');
          return { width: style.width, height: style.height, radius: style.borderRadius };
        })()`);
        const problem = problemOf(shape);
        if (problem !== null) {
          throw new Error(`the Favorite tile: ${problem}`);
        }
      } finally {
        await closePageTabs(driver, site.page).catch(() => undefined);
        if (tile !== null) {
          await removeSavedTab(driver, tile).catch(() => undefined);
        }
        await site.close();
      }
    }),
};

export default scenario;
