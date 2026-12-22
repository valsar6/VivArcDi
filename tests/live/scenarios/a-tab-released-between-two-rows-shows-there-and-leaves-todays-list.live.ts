import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { areaOrder, clearAreaDrop, droppedLink, dropBetweenFirstTwoRows, inTodaysList, releaseOutside, seedAreaDrop } from './areaDrop.js';
import type { AreaDrop } from './areaDrop.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const SAMPLE_MS = 250;
const SAMPLES = 4;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const scenario: Scenario = {
  name: "a tab released between two rows shows there and leaves today's list",
  spec: '012',
  run: async (driver) => {
    let seeded: AreaDrop | null = null;
    try {
      seeded = await seedAreaDrop(driver);
      const [first, second, third] = seeded.rows;
      if (first === undefined || second === undefined || third === undefined) {
        throw new Error('the area has fewer than three rows');
      }
      await dropBetweenFirstTwoRows(driver, seeded);
      await driver.waitFor(`chrome.tabs.get(${seeded.tabId}).then((tab) => (JSON.parse(tab.vivExtData || '{}').vivarcdi?.bookmarkId ?? null) !== null)`);
      const added = await droppedLink(driver, seeded);
      if (added === null) {
        throw new Error('the dropped tab has no link');
      }
      const expected = [first.bookmarkId, added, second.bookmarkId, third.bookmarkId];
      await driver.waitFor(`JSON.stringify([...document.querySelectorAll('[data-vivarcdi-folders] [data-vivarcdi-link-id]')].map((row) => row.getAttribute('data-vivarcdi-link-id'))) === ${quoteForJavaScriptSource(JSON.stringify(expected))}`);
      await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(seeded.wrapper)})?.closest('[data-vivarcdi-hidden]') !== null`);
      for (let sample = 0; sample < SAMPLES; sample++) {
        await pause(SAMPLE_MS);
        const order = await areaOrder(driver);
        if (JSON.stringify(order) !== JSON.stringify(expected)) {
          throw new Error(`the rows of the area are ${JSON.stringify(order)} after ${SAMPLE_MS * (sample + 1)} ms, expected ${JSON.stringify(expected)}`);
        }
      }
      if (await inTodaysList(driver, seeded)) {
        throw new Error('the dropped tab is still in the list of today');
      }
    } finally {
      await releaseOutside(driver).catch(() => undefined);
      await clearAreaDrop(driver, seeded);
    }
  },
};

export default scenario;
