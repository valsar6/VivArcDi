import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { clearAreaDrop, lowerHalf, marks, moveTo, pressTab, releaseOutside, seedAreaDrop } from './areaDrop.js';
import type { AreaDrop } from './areaDrop.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const scenario: Scenario = {
  name: 'the line follows the pointer between two rows of the area',
  spec: '012',
  run: async (driver) => {
    let seeded: AreaDrop | null = null;
    try {
      seeded = await seedAreaDrop(driver);
      const [first, second] = seeded.rows;
      if (first === undefined || second === undefined) {
        throw new Error('the area has fewer than two rows');
      }
      await pressTab(driver, seeded);
      for (const row of [first, second]) {
        const expected = JSON.stringify([{ id: row.bookmarkId, edge: 'after' }]);
        await moveTo(driver, await lowerHalf(driver, row));
        await driver.waitFor(`JSON.stringify([...document.querySelectorAll('[data-vivarcdi-drop]')].map((element) => ({ id: element.getAttribute('data-vivarcdi-link-id'), edge: element.getAttribute('data-vivarcdi-drop') }))) === ${quoteForJavaScriptSource(expected)}`);
      }
      const drawn = await marks(driver);
      if (drawn.length !== 1) {
        throw new Error(`the line is drawn on ${drawn.length} rows: ${JSON.stringify(drawn)}`);
      }
    } finally {
      await releaseOutside(driver).catch(() => undefined);
      await clearAreaDrop(driver, seeded);
    }
  },
};

export default scenario;
