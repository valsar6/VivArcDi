import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withLongList } from './addressPopups.js';
import { failOn, inEachWave, scrolledReadings, trackProblems } from './fixedEnds.js';

const scenario: Scenario = {
  name: 'the scroll bar stays between the top and bottom of the sidebar',
  spec: '105',
  run: async (driver) => {
    await withLongList(driver, () => inEachWave(driver, async () => failOn((await scrolledReadings(driver)).flatMap(trackProblems))));
  },
};

export default scenario;
