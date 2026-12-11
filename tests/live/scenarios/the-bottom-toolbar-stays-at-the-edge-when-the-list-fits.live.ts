import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TOLERANCE } from './column.js';
import { bottomGap, failOn, inEachWave, readEnds } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the bottom toolbar stays at the edge when the list fits',
  spec: '105',
  run: async (driver) => {
    await inEachWave(driver, async () => {
      const reading = await readEnds(driver);
      const scrolls = reading.room > TOLERANCE ? [`the column scrolls by ${reading.room}px with one tab`] : [];
      failOn([...scrolls, ...bottomGap(reading)]);
    });
  },
};

export default scenario;
