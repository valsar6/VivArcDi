import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Driver } from '../../../scripts/live/Driver.js';
import { TILES_ATTRIBUTE } from '../../../src/shared/tabs/TabBarMarks.js';
import { column, openTabs, TOLERANCE } from './column.js';
import { BOTTOM_FOOTER } from './compactBar.js';
import { withTile } from './fixedEnds.js';

interface Positions {
  tiles: number | null;
  footer: number;
}

async function positionsOf(driver: Driver): Promise<Positions> {
  return driver.evaluate<Positions>(`(() => {
    const tiles = document.querySelector('[${TILES_ATTRIBUTE}]')?.getBoundingClientRect();
    return {
      tiles: tiles && tiles.height > 0 ? tiles.top : null,
      footer: document.querySelector('${BOTTOM_FOOTER}').getBoundingClientRect().bottom,
    };
  })()`);
}

const scenario: Scenario = {
  name: 'favorites and footer stay fixed while the column scrolls',
  spec: '053',
  run: async (driver) => {
    await withTile(driver, async () => {
      await openTabs(driver);
      const before = await positionsOf(driver);
      if (before.tiles === null) {
        throw new Error('the Favorites tiles are missing or 0 px high');
      }
      await driver.evaluate(`document.querySelector(${column(driver)}).scrollTop = 1e6`);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const after = await positionsOf(driver);
      if (after.tiles === null || Math.abs(after.tiles - before.tiles) > TOLERANCE) {
        throw new Error(`the Favorites moved from ${before.tiles}px to ${String(after.tiles)}px`);
      }
      if (Math.abs(after.footer - before.footer) > TOLERANCE) {
        throw new Error(`the bottom footer moved from ${before.footer}px to ${after.footer}px`);
      }
    });
  },
};

export default scenario;
