import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { areaOrder, clearAreaDrop, droppedLink, dropBetweenFirstTwoRows, inTodaysList, releaseOutside, seedAreaDrop } from './areaDrop.js';
import type { AreaDrop } from './areaDrop.js';

const APPEAR_MS = 1_000;
const WATCH_MS = 3_000;
const POLL_MS = 100;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function rowShows(driver: Driver, seeded: AreaDrop): Promise<boolean> {
  const added = await droppedLink(driver, seeded);
  return added !== null && (await areaOrder(driver)).includes(added);
}

async function watchRelease(driver: Driver, seeded: AreaDrop, released: number): Promise<number | null> {
  let shownAt: number | null = null;
  while (Date.now() - released < WATCH_MS) {
    const shown = await rowShows(driver, seeded);
    const elapsed = Date.now() - released;
    shownAt ??= shown ? elapsed : null;
    if (shownAt !== null && !shown && !(await inTodaysList(driver, seeded))) {
      throw new Error(`the dropped tab was in neither the area nor the list of today ${elapsed} ms after the release`);
    }
    await pause(POLL_MS);
  }
  return shownAt;
}

const scenario: Scenario = {
  name: 'a dropped tab does not vanish for seconds',
  spec: '012',
  run: async (driver) => {
    let seeded: AreaDrop | null = null;
    try {
      seeded = await seedAreaDrop(driver);
      const released = Date.now();
      await dropBetweenFirstTwoRows(driver, seeded);
      const shownAt = await watchRelease(driver, seeded, released);
      if (shownAt === null || shownAt > APPEAR_MS) {
        throw new Error(`the row showed ${shownAt === null ? `never within ${WATCH_MS}` : shownAt} ms after the release, the limit is ${APPEAR_MS} ms`);
      }
    } finally {
      await releaseOutside(driver).catch(() => undefined);
      await clearAreaDrop(driver, seeded);
    }
  },
};

export default scenario;
