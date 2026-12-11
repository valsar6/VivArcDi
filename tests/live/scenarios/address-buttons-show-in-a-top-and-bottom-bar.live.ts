import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { buttonProblems, inHorizontalBars, readButtons } from './horizontalAddress.js';

/**
 * Needs the fixture extension in the lab Vivaldi: run it with
 * `npm run live -- --extension tests/live/fixtures/extension --only 080`.
 */
const scenario: Scenario = {
  name: 'address buttons show in a top and bottom bar',
  spec: '080',
  run: async (driver) => {
    await inHorizontalBars(driver, async () => {
      const problems = buttonProblems(await readButtons(driver));
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    });
  },
};

export default scenario;
