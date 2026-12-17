import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { NarrowBar } from './narrowBar.js';

const scenario: Scenario = {
  name: 'the narrow bar shows the space icon and a chevron centered on the space header',
  spec: '032',
  run: (driver) =>
    NarrowBar.run(driver, async (bar) => {
      const problems = await bar.headerProblems();
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
